const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let time=0
const events={},window={addEventListener(){}},document={querySelector:()=>({prepend(){}}),createElement:()=>({})}
const c={window,document,performance:{now:()=>time}}
vm.runInNewContext(fs.readFileSync(require.resolve('../public/broadcast-feed.js'),'utf8'),c)
c.BroadcastFeed({on:(type,listener)=>events[type]=listener})
const tv=window.tacticsTV
const room={code:'demo',settings:{highlights:true},players:[{id:'a',team:0,name:'A'},{id:'b',team:1,name:'B'}],round:0,phase:'play'}
events.room(room)
events.cards({a:{type:'king'}})
for(let i=0;i<100;i++){
 time+=50
 events.state({players:room.players.map(p=>({...p,t:p.team,a:true,n:p.name,x:200+i,y:300}))})
}
events.fight({a:room.players[0],d:{...room.players[1],out:true}})
events.room({...room,phase:'ended',winner:0,round:1,result:{id:'r1'}})
time+=100
assert(!tv.read().clips)
time+=5000
const clips=tv.read().clips
assert.equal(clips.length,1)
assert(clips[0].frames.length>=20)
assert(!JSON.stringify(clips).includes('king'))
events.room({...room,phase:'lobby'});tv.setDelay(0)
assert(!tv.read().clips)
console.log('Delayed highlight capture, deduplication, privacy, reset OK')
