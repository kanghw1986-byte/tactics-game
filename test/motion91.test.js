const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const window={Looks:{PARTS:[]}}
vm.runInNewContext(fs.readFileSync(require.resolve('../public/shared/render'),'utf8'),{window,CanvasRenderingContext2D:class {},Abilities:require('../public/shared/abilities')})
const step=window.Render.jumpHeights
for(const spring of [false,true]){
 const p={id:'p',spring,j:true,a:true},t=spring?500:320
 step([],false,'lobby',0)
 const lift=ms=>{step([p],false,'play',ms);return p.lift}
 let samples=[]
 for(let i=0;i<=t;i+=10)samples.push(lift(i))
 assert.equal(samples[0],0);assert.equal(samples.at(-1),0)
 assert.equal(Math.max(...samples),spring?50:33)
 assert(samples.at(-2)<1)
 assert(samples.every((v,i)=>!i||(i<=t/20?v>samples[i-1]:v<samples[i-1])))
 assert(lift(t+50)<0);p.j=false;assert.equal(lift(t+120),0)
 p.j=true;lift(t+150);const h=lift(t+200);step([p],true,'play',t+500);assert.equal(p.lift,h)
}
console.log('Jump arc, landing, pause and super jump OK')
