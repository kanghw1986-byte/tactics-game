// Optional real-time soak. Includes teacher + N compact clients, movement and diagnostic messages.
const path=require('node:path'),{spawn}=require('node:child_process'),{io}=require('socket.io-client')
const assert=require('node:assert/strict'),Wire=require('../public/shared/state-wire')
const port=42029,n=Number(process.argv[2]||21),mode=process.argv[3]||'revive',sockets=[]
const server=spawn(process.execPath,[path.resolve(__dirname,'../server.js')],{env:{...process.env,PORT:port,TACTICS_DATABASE_URL:''}})
server.stderr.pipe(process.stderr)
const wait=ms=>new Promise(res=>setTimeout(res,ms))
let intervals=[]
async function client(){
 const s=io('http://127.0.0.1:'+port,{auth:{wire:Wire.version},transports:['websocket'],forceNew:true,reconnection:false})
 sockets.push(s);s.bytes=0;s.movement=0;s.frames=0;s.gaps=[];s.hits=0
 s.io.engine.transport.ws.on('message',buf=>{
   s.bytes+=buf.length
   if(/^42\["(d83|state)"/.test(buf.toString('utf8',0,14)))s.movement+=buf.length
 })
 s.on('room',r=>s.room=r);s.on('teacher:ok',v=>s.info=v);s.on('you',v=>s.me=v);s.on('fight',()=>s.hits++)
 Wire.listen(s,state=>{
  const t=performance.now()
  if(s.ts)s.gaps.push(t-s.ts)
  s.ts=t;s.frames++;s.state=state
 })
 await new Promise((res,rej)=>{s.once('connect',res);s.once('connect_error',rej)})
 return s
}
async function run(){
 await new Promise((res,rej)=>{server.stdout.once('data',res);server.once('exit',()=>rej(Error('server failed')))})
 const teacher=await client()
 teacher.emit('teacher:create',{mode,protect:true,tactics:true,fair:true,highlights:true,mapId:'playground',mapSize:'large',maxPlayers:n,strategySec:120,durationMin:10})
 await new Promise(res=>teacher.once('teacher:ok',res))
 const students=await Promise.all(Array.from({length:n},()=>client()))
 for(const [i,s] of students.entries()){
  const ok=await s.timeout(3000).emitWithAck('student:join',{code:teacher.info.code,name:'Test'+(i+1)})
  assert(ok.ok)
  s.emit('student:type',['normal','guard','jumper','sprinter','marathon','squirrel'][i%6])
 }
 let k=0
 const start=performance.now()
 teacher.emit('teacher:start')
 intervals.push(setInterval(()=>{
  for(const [i,s] of students.entries()){
   if(!s.state||!s.me?.alive)continue
   if(s.room.phase==='strategy'){
    if(k===i*4+6)s.emit('plan9',[100,200+i,600,500,0,0])
    continue
   }
   const p=s.state.players.find(p=>p.id===s.me.id)
   if(!p?.a)continue
   const t=(k+i*19)/42,x=1200+300*Math.sin(t)-p.x,y=800+200*Math.cos(t*1.3)-p.y,len=Math.max(1,Math.hypot(x,y))
   s.emit('student:input',{x:x/len,y:y/len,run:(k+i)%30<14})
   if((k+i)%90===0)s.emit('student:jump')
   if((k+i)%320===0)s.emit('ping9',i%5)
   if((k+i)%560===0)s.emit('student:skill')
   if((k+i)%11===0&&s.state.players.some(o=>o.t!==p.t&&o.a&&Math.hypot(o.x-p.x,o.y-p.y)<42))s.emit('student:attack',{x:p.x,y:p.y,lag:80})
  }
  k++
 },120))
 intervals.push(setInterval(()=>students.forEach(s=>s.emit('health9',{fps:60,ms:30,gpu:true})),3000))
 let last=-1
 while(teacher.room?.phase!=='ended'){
  const elapsed=(performance.now()-start)/1000
  if(elapsed>742||teacher.room?.paused||sockets.some(s=>!s.connected))throw Error('Unexpected stall')
  if(Math.floor(elapsed/60)!==last){
   last=Math.floor(elapsed/60)
   console.log('minute',last,teacher.room?.phase,teacher.frames,'fights',teacher.hits)
  }
  await wait(250)
 }
 await wait(300)
 const total=k=>sockets.reduce((sum,s)=>sum+s[k],0)
 const span=(performance.now()-start)/1000
 const gaps=teacher.gaps.sort((a,b)=>a-b)
 assert.equal(teacher.room.result.rows.length,n)
 assert(sockets.every(s=>Math.abs(s.frames-teacher.frames)<=1))
 assert(span>=720)
 console.log(JSON.stringify({mode,n,span,frames:teacher.frames,hz:teacher.frames/span,p95:gaps[Math.floor(gaps.length*.95)],max:gaps.at(-1),fights:teacher.hits,bytes:total('bytes'),stateBytes:total('movement'),result:teacher.room.result.reason}))
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{intervals.forEach(clearInterval);sockets.forEach(c=>c.disconnect());server.kill()})
