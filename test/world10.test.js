const fs=require('node:fs'),assert=require('node:assert/strict'),T=require('three'),maps=require('../public/shared/maps')
const context=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})
const doc={createElement:()=>({getContext:()=>context})}
const source=fs.readFileSync(require.resolve('../public/campus.js'),'utf8')
const {build,floor}=new Function('T','document','const dirt=new T.Texture,bark=new T.Texture,leaves=new T.Texture;'+source.slice(source.indexOf('let seed=')).replaceAll('export function','function').replace('export {sky};','')+';return {build,floor}')(T,doc)
for(const id in maps.MAPS)for(const size in maps.SIZES){
 const map=maps.buildMap(id,size),snapshot=JSON.stringify(map),g=new T.Group(),ground={material:{}}
 assert.equal(floor(map).width,2048)
 build(g,map,ground);g.updateMatrixWorld(true)
 assert.equal(snapshot,JSON.stringify(map))
 g.traverse(o=>{if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite),id+' '+size)})
}
console.log('24 map/size combinations: finite geometry, unchanged obstacles OK')
