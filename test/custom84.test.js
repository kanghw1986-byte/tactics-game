const assert=require('node:assert/strict'),fs=require('node:fs')
const Physics=require('../public/shared/physics'),Looks=require('../public/shared/looks')
for(let hair=0;hair<7;hair++){
 assert.equal(Looks.clean({hair}).gender,+[2,3,6].includes(hair))
 for(const gender of [0,1])assert.equal(+Looks.female(Looks.clean({hair,gender})),gender)
}
const code=fs.readFileSync(require.resolve('../server.js'),'utf8')
const resolve=new Function('Physics','SPEC',code.slice(code.indexOf('const obstaclesOf ='),code.indexOf('function blocked('))+';return separatePlayers')(Physics,2)
function test(xs,ends){
 const list=xs.map((fromX,i)=>({fromX,fromY:200,x:ends[i],y:200,alive:true,team:i%2,card:{},jumping:i%2===0,moving:true,mass:1,r:14}))
 resolve({map:{W:1000,H:500,obstacles:[]},players:new Map(list.entries())})
 for(let i=1;i<list.length;i++)assert.ok(list[i].x-list[i-1].x>27.8,JSON.stringify(list.map(p=>p.x)))
}
test([200,240],[245,195])
test([200,232,264,296],[218,240,256,278])
test([200,230],[215,215])
console.log('Avatar compatibility, jump, high-speed crossing, crowd, overlap OK')
