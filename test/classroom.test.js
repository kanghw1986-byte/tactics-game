const {io}=require('socket.io-client'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path')
const {MAPS,SIZES,buildMap}=require('../public/shared/maps')
const server=spawn(process.execPath,[path.join(__dirname,'../server.js')],{env:{...process.env,PORT:'3986',TACTICS_DATABASE_URL:''}})
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const sockets=[]
function connect(){let s=io('http://127.0.0.1:3986',{forceNew:true});sockets.push(s);return s}
async function until(f){for(let k=0;k<150;k++){if(f())return;await wait(30)}throw Error('timeout '+f)}
async function run(){
 await new Promise((yes,no)=>{server.stdout.once('data',yes);server.once('exit',()=>no(Error('server stopped')))})
 const t=connect();let code,room
 t.on('teacher:ok',m=>code=m.code);t.on('room',m=>room=m)
 t.emit('teacher:create',{maxPlayers:30,strategySec:0});await until(()=>code)

 const qr=await t.timeout(3000).emitWithAck('teacher:qr','http://localhost/?code='+code)
 assert.match(qr,/^data:image\/png/)
 const a=connect(),b=connect(),name='tester'
 const res=await a.timeout(3000).emitWithAck('student:join',{code,name})
 assert(res.ok)
 const look=Object.fromEntries(require('../public/shared/looks').PARTS.map(p=>[p.key,p.names.length-1]))
 look.hair=10; a.emit('student:look',look)
 await until(()=>room.players.some(p=>p.name===name&&p.look.mood===9))
 assert.deepEqual(room.players.find(p=>p.name===name).look,look)
 t.emit('teacher:addBots',4);await until(()=>room.players.length===5)
 a.disconnect();await until(()=>room.players.some(p=>p.name===name&&!p.connected))
 let msg;t.on('toast',v=>msg=v);t.emit('teacher:start');await until(()=>msg);assert.equal(room.phase,'lobby')
 assert((await b.timeout(3000).emitWithAck('student:join',{code,name,token:res.token,look:{hair:0}})).ok)
 await until(()=>room.players.some(p=>p.name===name&&p.connected))
 assert.deepEqual(room.players.find(p=>p.name===name).look,look)
 t.emit('teacher:balance');t.emit('teacher:start');await until(()=>room.phase==='play')
 let frames=0;b.on('state',()=>frames++);await until(()=>frames>0)
 t.emit('teacher:pause');await until(()=>room.paused);await wait(150);let stopped=frames;await wait(250);assert.equal(frames,stopped)
 t.emit('teacher:pause');await until(()=>!room.paused&&frames>stopped)
 t.emit('teacher:end');await until(()=>room.phase==='ended');assert.equal(room.result.rows.length,5);assert.equal(room.round,1)
 t.emit('teacher:lobby');await until(()=>room.phase==='lobby');b.disconnect();await until(()=>room.players.some(p=>p.name===name&&!p.connected))
 t.emit('teacher:clean');await until(()=>room.players.length===4)
 console.log('QR, rejoin, pause, results, cleanup OK')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{sockets.forEach(s=>s.disconnect());server.kill()})
