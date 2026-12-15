const wire=require('../public/shared/state-wire')
const {io}=require('socket.io-client'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path')
const {MAPS,SIZES,buildMap}=require('../public/shared/maps')
const server=spawn(process.execPath,[path.join(__dirname,'../server.js')],{env:{...process.env,PORT:'43986',TACTICS_DATABASE_URL:''}})
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const sockets=[]
function connect(){let s=io('http://127.0.0.1:43986',{forceNew:true,auth:{wire:wire.version}});sockets.push(s);return s}
async function until(f){for(let k=0;k<150;k++){if(f())return;await wait(30)}throw Error('timeout '+f)}
async function run(){
 await new Promise((yes,no)=>{server.stdout.once('data',yes);server.once('exit',()=>no(Error('server stopped')))})
 for(const mapId of Object.keys(MAPS)){
  const teacher=connect()
  let code,room
  teacher.on('teacher:ok',m=>code=m.code)
  teacher.on('room',m=>room=m)
  teacher.emit('teacher:create',{mapId,mapSize:'large',maxPlayers:30,strategySec:0})
  await until(()=>code)
  const frames=Array(25).fill(0)
  const students=frames.map((_,i)=>{
   const s=connect()
   wire.listen(s,()=>frames[i]++)
   return s
  })
  try{
   await Promise.all(students.map(async(s,i)=>{
    const result=await s.timeout(6000).emitWithAck('student:join',{code,name:'Test'+(i+1)})
    assert(result.ok,JSON.stringify(result))
   }))
   await until(()=>room.players.length===25)
   assert.equal(room.settings.mapId,mapId)
   teacher.emit('teacher:start')
   await until(()=>room.phase==='play' && frames.every(n=>n>=20))
   teacher.emit('teacher:end')
   await until(()=>room.phase==='ended')
   assert.equal(room.result.rows.length,25)
   console.log(mapId,'25 clients, 20+ updates each, 25 results OK')
  }finally{
   students.forEach(s=>s.disconnect())
   teacher.disconnect()
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{sockets.forEach(s=>s.disconnect());server.kill()})
