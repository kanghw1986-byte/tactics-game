// Compare concurrent legacy and compact recipients of the SAME server ticks.
// Counts WebSocket payload bytes (including Engine.IO / Socket.IO). No TLS headers.
const {io}=require('socket.io-client');
const {spawn}=require('node:child_process'),path=require('node:path');
const assert=require('node:assert/strict'),Wire=require('../public/shared/state-wire');
const port=43985,sockets=[];
const server=spawn(process.execPath,[path.join(__dirname,'../server.js')],{
  env:{...process.env,PORT:String(port),TACTICS_DATABASE_URL:'',SKILL_FIRST_SEC:'1',TEST_LAG_MS:'0'}
});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){
  for(let n=0;n<2500;n++){if(fn())return;await wait(25)}
  throw Error('timeout '+fn);
}
async function client(legacy=false){
 const s=io('http://127.0.0.1:'+port,{forceNew:true,transports:['websocket'],auth:legacy?{}:{wire:Wire.version}});
 sockets.push(s);s.frames=[];s.bytes=[];s.times=[];
 s.on('room',r=>s.room=r);s.on('teacher:ok',info=>s.info=info);
 s.on('you',p=>s.me=p);
 const receive=st=>{s.frames.push(st);s.times.push(performance.now())};
 if(legacy)s.on('state',receive);else Wire.listen(s,receive);
 s.io.engine.transport.ws.on('message',buf=>{
   const start=buf.toString('utf8',0,12);
   if(start.startsWith('42["state",')||start.startsWith('42["d83",'))s.bytes.push(buf.length);
 });
 await until(()=>s.connected);return s;
}
const sum=a=>a.reduce((x,y)=>x+y,0);
async function trial(n){
 const teacher=await client(),ref=await client(true);
 teacher.emit('teacher:create',{mapId:'playground',mapSize:'large',strategySec:120,durationMin:10,maxPlayers:30});
 await until(()=>teacher.info);
 const {code,token}=teacher.info;
 ref.emit('teacher:rejoin',{code,token});await until(()=>ref.info);
 const students=await Promise.all(Array.from({length:n},()=>client()));
 const types=['guard','sprinter','normal','squirrel','jumper','marathon'];
 await Promise.all(students.map(async(s,i)=>{
   s.testName='학생'+(i+1);
   const res=await s.timeout(4000).emitWithAck('student:join',{name:s.testName,code});
   assert(res.ok);s.token=res.token;s.emit('student:type',types[i%6]);
 }));
 await until(()=>teacher.room.players.filter(p=>p.type!=='normal').length===n-Math.floor((n+3)/6));
 let moves=0;
 function inputs(){
   students.forEach((s,i)=>{
     const a=i*2.38+moves*.34;
     s.emit('student:input',{x:Math.cos(a),y:Math.sin(a),run:(moves+i)%17<10});
     if((moves+3*i)%53===7)s.emit('student:jump');
     if(moves===16)s.emit('student:skill');
   });moves++;
 }
 teacher.emit('teacher:start');
 await until(()=>teacher.frames.length>=100);
 teacher.emit('teacher:skipStrategy');
 await until(()=>teacher.room.phase==='play');
 inputs();const interval=setInterval(inputs,120);
 try{
   await until(()=>teacher.frames.filter(s=>s.phase==='play').length>=600);
 }finally{clearInterval(interval)}
 teacher.emit('teacher:pause');
 await until(()=>teacher.room.paused&&ref.room.paused&&students.every(s=>s.room.paused));
 await wait(160);
 const first=ref.frames.findIndex(s=>s.phase==='play');
 assert(first>=100);
 const end=first+600;
 assert(ref.frames.slice(first,end).some(s=>s.walls.length),'skill wall');
 const samples=[teacher,...students];
 const base=[],next=[];
 for(const [a,b,mult] of [[0,100,24],[first,end,20]]){
   const legacy=sum(ref.bytes.slice(a,b))*(n+1);
   const compact=sum(samples.map(s=>sum(s.bytes.slice(a,b))));
   base.push(legacy*mult);next.push(compact*mult);
 }
 const lag=teacher.times.slice(first+1,end).map((t,i)=>t-teacher.times[first+i]).sort((a,b)=>a-b);
 const hz=599000/(teacher.times[end-1]-teacher.times[first]);
 for(const s of samples){
   assert.equal(s.bytes.length,s.frames.length);
   assert.equal(s.frames.length,ref.frames.length);
   for(let i=0;i<end;i++)assert.deepStrictEqual(s.frames[i],ref.frames[i]);
 }
 const old=students[0];old.disconnect();
 const back=await client();
 const res=await back.timeout(3000).emitWithAck('student:join',{code,name:old.testName,token:old.token});
 assert(res.ok);await until(()=>back.frames.length===1);
 assert.deepStrictEqual(back.frames[0],ref.frames.at(-1));
 teacher.emit('teacher:pause');await until(()=>back.frames.length>=6);
 teacher.emit('teacher:end');await until(()=>back.room.phase==='ended');
 assert.equal(back.room.result.rows.length,n);
 console.log(JSON.stringify({students:n,frames:end,receivers:n+1,
   strategy100Frames:[base[0]/24,next[0]/24],play600Frames:[base[1]/20,next[1]/20],
   estimated12min:[sum(base),sum(next)],savingPct:+(100*(1-sum(next)/sum(base))).toFixed(2),
   updatesPerSec:+hz.toFixed(2),p95IntervalMs:+lag[Math.floor(lag.length*.95)].toFixed(2)}));
 for(const s of [...samples,ref,back])s.disconnect();
}
async function run(){
 await new Promise((yes,no)=>{server.stdout.once('data',yes);server.once('exit',()=>no(Error('server failed')))});
 for(const n of [20,21,25])await trial(n);
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{sockets.forEach(s=>s.disconnect());server.kill()});
