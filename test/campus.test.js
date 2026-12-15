const {io}=require('socket.io-client'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path')
const {MAPS,SIZES,buildMap}=require('../public/shared/maps')
const server=spawn(process.execPath,[path.join(__dirname,'../server.js')],{env:{...process.env,PORT:'3985'}})
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const sockets=[]
function connect(){let s=io('http://127.0.0.1:3985',{forceNew:true});sockets.push(s);return s}
async function until(f){for(let k=0;k<150;k++){if(f())return;await wait(30)}throw Error('timeout '+f)}
async function run(){
 await new Promise((yes,no)=>{server.stdout.once('data',yes);server.once('exit',()=>no(Error('server stopped')))})
 const t=connect();let code,room
 t.on('teacher:ok',m=>code=m.code);t.on('room',m=>room=m)
 t.emit('teacher:create',{maxPlayers:30,strategySec:0});await until(()=>code)
 let kids=await Promise.all(Array.from({length:25},async(_,i)=>{
 const s=connect();s.on('you',p=>s.player=p);s.on('state',v=>s.snap=v)
 let res=await s.timeout(6000).emitWithAck('student:join',{code,name:'test'+i})
 assert(res.ok);return s}))
 for(let id of Object.keys(MAPS)){
 for(const size in SIZES){let m=buildMap(id,size);assert(m.obstacles.length);for(let o of m.obstacles)assert(Number.isFinite(o.x+o.y))}
 t.emit('teacher:settings',{mapId:id,mapSize:'large',maxPlayers:30,strategySec:0})
 await until(()=>room.settings.mapId===id&&room.phase==='lobby')
 kids.forEach(s=>s.snap=null)
 t.emit('teacher:start');await until(()=>room.phase==='play'&&kids.every(s=>s.snap&&s.player.card))
 kids.forEach(s=>s.emit('student:input',{x:s.player.team?-1:1,y:0,run:true}))
 await wait(400)
 for(let s of kids){assert.equal(s.snap.players.length,25);assert(s.snap.players.every(p=>Number.isFinite(p.x+p.y)&&!('card' in p)))}
 assert(kids[0].snap.players.some(p=>p.st<100))
 t.emit('teacher:end');await until(()=>room.phase==='ended')
 t.emit('teacher:lobby');await until(()=>room.phase==='lobby')
 console.log(id,'25 players OK')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{sockets.forEach(s=>s.disconnect());server.kill()})
