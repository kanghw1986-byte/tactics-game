const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm')
const Modes=require('../modes'),Maps=require('../public/shared/maps'),{spawn}=require('node:child_process'),{io}=require('socket.io-client')
const code=fs.readFileSync(require.resolve('../server'),'utf8')
const blocked=new Function(code.slice(code.indexOf('function blocked('),code.indexOf('function spawnPoint('))+';return blocked')()
for(const id of Object.keys(Maps.MAPS))for(const size of Object.keys(Maps.SIZES)){
 const map=Maps.buildMap(id,size),o=Modes.create(map,blocked)
 for(const p of [...o.bases,o.hill])assert(!blocked(p.x,p.y,map.obstacles,22),id+size)
 const a={id:'a',card:{type:'king'},alive:true,team:0,...o.hill},b={...a,id:'b',team:1}
 const r={objective:o,settings:{mode:'hill'},players:new Map([['a',a],['b',b]])}
 Modes.step(r,.2);assert.equal(o.score[0],0)
 Object.assign(b,o.bases[1]);for(let i=0;i<179;i++)Modes.step(r,.25)
 assert.equal(Modes.step(r,.25)[0],0)
 o.score=[0,0];r.settings.mode='flag'
 Object.assign(a,o.bases[1]);Modes.step(r,.1);assert.equal(o.carrier[0],'a')
 a.alive=false;Modes.step(r,.1);assert.equal(o.carrier[0],null);a.alive=true
 for(let i=1;i<=3;i++){
  Object.assign(a,o.bases[1]);Modes.step(r,.1);Object.assign(a,o.bases[0])
  const result=Modes.step(r,.1);assert.equal(o.score[0],i);if(i===3)assert.equal(result[0],0)
 }
 o.score=[0,0];r.settings.mode='escort';Object.assign(a,o.bases[1]);a.jumping=true
 assert(!Modes.step(r,.1));a.jumping=false;assert.equal(Modes.step(r,.1)[0],0)
}
console.log('Maps, objective placement, contested hill, flag drop/return, escort OK')
const port=41997,clients=[]
const srv=spawn(process.execPath,[require.resolve('../server')],{env:{...process.env,PORT:port,TACTICS_DATABASE_URL:''}})
srv.stderr.pipe(process.stderr)
const wait=ms=>new Promise(res=>setTimeout(res,ms))
async function until(fn){
 for(let i=0;i<300;i++){if(fn())return;await wait(25)}
 throw Error('Timed out: '+fn)
}
async function client(){
 const s=io('http://localhost:'+port,{forceNew:true,transports:['websocket']})
 clients.push(s)
 for(const k of ['room','teacher:ok','state','plan9','ping9','goal9','health9','you'])s.on(k,v=>s[k+'9']=v)
 await until(()=>s.connected)
 return s
}
async function run(){
 await new Promise((res,rej)=>{srv.stdout.once('data',res);srv.once('exit',()=>rej(Error('test server failed')))})
 const t=await client();t.emit('teacher:create',{protect:true,fair:true,strategySec:60,mode:'flag'})
 await until(()=>t['teacher:ok9'])
 const {code}=t['teacher:ok9'],s=[]
 for(let i=0;i<4;i++){
   const x=await client();s.push(x)
   assert((await x.timeout(2000).emitWithAck('student:join',{code,name:'T'+i})).ok)
 }
 t.emit('teacher:start');await until(()=>s.every(x=>x.room9?.phase==='strategy'&&x.you9.card))
 const [a,b,c]=s;assert.equal(a.you9.team,c.you9.team)
 a.emit('plan9',[100,100,800,800,4,1])
 await until(()=>c.plan99?.length===1)
 assert.equal(c.plan99[0].role,'수비');assert(!b.plan99?.length)
 t.emit('teacher:skipStrategy');await until(()=>a.room9.phase==='play'&&a.goal99?.mode==='flag')
 a.emit('ping9',3);await until(()=>c.ping99?.i===3);a.emit('ping9',1)
 await wait(150);assert.equal(c.ping99.i,3);assert(!b.ping99)
 const id=a.you9.id,card=a.you9.card
 a.disconnect();await until(()=>t.room9.paused)
 const token=await t.timeout(2000).emitWithAck('transfer9',id)
 const d=await client()
 assert((await d.timeout(2000).emitWithAck('student:join',{code,token,name:'replacement'})).ok)
 await until(()=>d.you9)
 assert.equal(d.you9.id,id);assert.deepEqual(d.you9.card,card)
 const e=await client()
 assert((await e.timeout(2000).emitWithAck('student:join',{code,token,name:'reuse'})).error)
 d.emit('health9',{ms:32,fps:55,gpu:true})
 await until(()=>t.health99?.rows.some(row=>row.ms===32));assert(t.health99.bytes>0)
 t.emit('teacher:pause');await until(()=>!t.room9.paused)
 t.emit('teacher:end');await until(()=>t.room9.phase==='ended')
 for(const mode of ['classic','fog','escort','survival','revive','hill']){
  t.emit('teacher:lobby');await until(()=>t.room9.phase==='lobby')
  t.emit('teacher:settings',{mode,strategySec:0})
  await until(()=>t.room9.settings.mode===mode)
  t.emit('teacher:start');await until(()=>t.room9.phase==='play'&&t.state9?.players.length===4)
  if(mode!=='classic')await until(()=>t.goal99?.mode===mode)
  t.emit('teacher:end');await until(()=>t.room9.phase==='ended')
  assert.equal(t.room9.result.rows.length,4)
 }
 console.log('Seven modes, private plans, signal cooldown, auto-pause, transfer, health and results OK')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{clients.forEach(c=>c.disconnect());srv.kill()})
