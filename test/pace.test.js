// Optional regression comparison with an extracted V8.2 copy. No production URL used.
const path=require('node:path'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const {io}=require('socket.io-client'),wire=require('../public/shared/state-wire');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){
 for(let i=0;i<1500;i++){if(fn())return;await wait(30)}
 throw Error('timeout '+fn);
}
async function run(dir,port,compact){
 const env={...process.env,PORT:String(port),NODE_PATH:path.resolve(__dirname,'../node_modules'),TACTICS_DATABASE_URL:'',TEST_LAG_MS:'0'};
 const proc=spawn(process.execPath,[path.resolve(dir,'server.js')],{env});
 const sockets=[];let timer,bytes=0,states=0,delta=0;
 function connect(){
  const s=io('http://127.0.0.1:'+port,{forceNew:true,transports:['websocket'],auth:compact?{wire:wire.version}:{}});
  sockets.push(s);s.times=[];
  s.on('room',r=>s.room=r);
  s.io.engine.transport.ws.on('message',buf=>{
    bytes+=buf.length;
    const head=buf.toString('utf8',0,12);
    if(head.startsWith('42["d83",'))delta++;
    if(head.startsWith('42["state",')||head.startsWith('42["d83",'))states+=buf.length;
  });
  wire.listen(s,()=>s.times.push(performance.now()));
  return s;
 }
 try{
  await new Promise((yes,no)=>{proc.stdout.once('data',yes);proc.once('exit',()=>no(Error('server startup failed')))});
  const teacher=connect();let code;
  teacher.on('teacher:ok',m=>code=m.code);
  teacher.emit('teacher:create',{strategySec:0,durationMin:10,mapId:'playground',mapSize:'large'});
  await until(()=>code);
  const group=Array.from({length:21},connect);
  await Promise.all(group.map(async(s,i)=>assert((await s.timeout(4000).emitWithAck('student:join',{name:'학생'+(i+1),code})).ok)));
  teacher.emit('teacher:start');
  let tick=0;
  timer=setInterval(()=>{
    group.forEach((s,i)=>s.emit('student:input',{x:Math.cos(i+tick*.21),y:Math.sin(i+tick*.21),run:(tick+i)%15<10}));tick++;
  },120);
  await until(()=>teacher.times.length>=400);
  teacher.emit('teacher:end');
  await until(()=>sockets.every(s=>s.room.phase==='ended'));await wait(100);
  assert.equal(delta>0,compact);
  const times=teacher.times.slice(0,400);
  const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
  return {version:compact?'8.3':'8.2',clients:sockets.length,frameCounts:[...new Set(sockets.map(s=>s.times.length))],bytes,states,delta,
    hz:+(399000/(times.at(-1)-times[0])).toFixed(3),p95:+gaps[379].toFixed(2),max:+gaps.at(-1).toFixed(2)};
 }finally{clearInterval(timer);sockets.forEach(s=>s.close());proc.kill()}
}
if(!process.argv[2])throw Error('Provide extracted V8.2 directory');
Promise.all([run(process.argv[2],43987,false),run(path.resolve(__dirname,'..'),43988,true)]).then(a=>console.log(JSON.stringify(a))).catch(e=>{console.error(e);process.exitCode=1});
