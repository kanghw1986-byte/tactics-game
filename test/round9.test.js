// Load the production match logic in an isolated process with a controllable clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const file=require.resolve('../server'),code=fs.readFileSync(file,'utf8')
let now=1000000
const api=new Function('__dirname','require','Date',code.slice(0,code.indexOf('let last = Date.now();'))+
 'return {tick,startGame,attack,freeze,resume,cleanSettings,judgeBySurvivors,checkEnd}')(path.dirname(file),require('module').createRequire(file),{now:()=>now})
function room(mode){
 const players=new Map()
 for(let i=0;i<4;i++)players.set(i,{id:i,name:'n'+i,team:i%2,type:'normal',connected:true})
 const r={settings:api.cleanSettings({strategySec:0,mode,fair:true}),code:'round9',players,log:[],chat:[]}
 api.startGame(r)
 for(const p of players.values())Object.assign(p,{x:100+p.id*28,y:100,card:{type:'star',stars:8-p.id}})
 return r
}
for(const mode of ['revive','flag','hill']){
 const r=room(mode),[a,b,c]=r.players.values()
 api.attack(r,a,null)
 assert(!b.alive&&b.respawn)
 assert.equal(r.objective.score[0],mode==='revive'?1:0)
 r.players.get(3).x=a.x+29;const prev=a.catches
 now+=1500;api.attack(r,a,null);assert.equal(a.catches,prev)
 api.freeze(r);now+=30000;api.resume(r);api.tick(r,.05);assert(!b.alive)
 now+=6600;api.tick(r,.05);assert(b.alive&&b.safeUntil>now)
 assert.equal(r.phase,'play')
}
const s=room('survival');now+=32000;api.tick(s,.05);assert(s.zoneStart)
const king=s.players.get(0);king.card.type='king';king.alive=false
assert.equal(api.checkEnd(s,[king]),false)
const c=room('classic'),k=c.players.get(0);k.card.type='king';k.alive=false;api.checkEnd(c,[k])
assert.equal(c.winner,1)
console.log('Respawn, pause clock, survivor mode, score and classic king OK')
