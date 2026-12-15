// Authoritative objectives. No per-frame changes to the compact movement protocol.
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r
const points=mode=>['hill','flag','revive'].includes(mode)
function create(map,blocked){
 const {W,H}=map
 function clear(x,y){
  for(let r=0;r<Math.max(W,H);r+=24)for(let i=0;i<24;i++){
    const a=x+r*Math.cos(i*Math.PI/12),b=y+r*Math.sin(i*Math.PI/12)
    if(a>40&&b>40&&a<W-40&&b<H-40&&!blocked(a,b,map.obstacles,32))return {x:a,y:b}
  }
  return {x,y}
 }
 return {score:[0,0],bases:[clear(map.zone/2,H/2),clear(W-map.zone/2,H/2)],hill:clear(W/2,H/2),carrier:[null,null]}
}
function snapshot(r){
 const o=r.objective
 return {...o,score:o.score.map(Math.floor),carrier:o.carrier.slice(),mode:r.settings.mode}
}
function goal(r,p){
 const o=r.objective,m=r.settings.mode,t=p.team
 if(!o)return
 if(m==='hill')return o.hill
 if(m==='escort')return o.bases[1-t]
 if(m==='flag')return o.bases[o.carrier[t]===p.id?t:1-t]
}
function step(r,dt){
 const o=r.objective,m=r.settings.mode
 if(!o||!['hill','flag','escort'].includes(m))return
 const list=[...r.players.values()].filter(p=>p.alive&&p.team<2&&p.card)
 if(m==='hill'){
   const inside=list.filter(p=>!p.jumping&&near(p,o.hill,125))
   const teams=new Set(inside.map(p=>p.team))
   if(teams.size===1){
     const t=inside[0].team
     o.score[t]+=Math.min(dt,.25)
     if(o.score[t]>=45)return [t,'거점 단독 점령 누적 45초']
   }
 }else{
   for(const t of [0,1]){
    const own=list.filter(p=>p.team===t&&!p.jumping)
    if(m==='escort'){
      if(own.some(p=>p.card.type==='king'&&near(p,o.bases[1-t],100)))o.score[t]=1
    }else{
      let p=r.players.get(o.carrier[t])
      if(!p?.alive){o.carrier[t]=null;p=own.find(v=>near(v,o.bases[1-t],80));if(p)o.carrier[t]=p.id}
      if(p&&!p.jumping&&near(p,o.bases[t],80)){o.score[t]++;o.carrier[t]=null}
    }
   }
   const win=o.score.map(n=>n>=(m==='flag'?3:1))
   if(win.some(Boolean))return [win[0]===win[1]?null:win[0]?0:1,m==='flag'?'깃발 3회 귀환':'왕이 상대 진영에 도착']
 }
}
module.exports={create,step,points,goal,snapshot}
