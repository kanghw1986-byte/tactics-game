const fs=require('node:fs'),assert=require('node:assert/strict')
global.Looks=require('../public/shared/looks')
const ctx=new Proxy({},{get:(t,k)=>t[k]||(()=>{})})
global.document={createElement:()=>({getContext:()=>ctx})}
async function main(){
 const source=fs.readFileSync(require.resolve('../public/school-kid.js'),'utf8')
 const T=await import(require('url').pathToFileURL(require('path').join(require.resolve('three'),'../three.module.js')).href)
 const runner=new Function('T',source.slice(source.indexOf('const group=')).replace('export function','function')+';return runner')(T)

 // Vary one slot at a time. Include the printed jersey artwork in the fingerprint.
 const crypto=require('node:crypto')
 let ops=[]
 global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>(...args)=>ops.push([k,...args]),set:(t,k,v)=>{ops.push([k,v]);return true}})})}
 for(const part of Looks.PARTS){
  const seen=new Map()
  for(let i=0;i<part.names.length;i++){
   ops=[]
   const l=Looks.clean({top:3,[part.key]:i})
   const avatar=runner(0,0,l)
   const h=crypto.createHash('sha256')
   avatar.model.traverse(m=>{if(m.isSkinnedMesh)for(const a of ['position','color'])h.update(m.geometry.attributes[a].array)})
   const digest=h.update(JSON.stringify(ops)).digest('hex')
   assert(!seen.has(digest),part.key+' duplicate '+part.names[i]+' / '+seen.get(digest))
   seen.set(digest,part.names[i]);avatar.dispose()
  }
  console.log(part.key,seen.size,'unique')
 }
 let max=0
 for(let i=0;i<36;i++){
  const l=Looks.clean(Object.fromEntries(Looks.PARTS.map(p=>[p.key,i%p.names.length])))
  for(const p of Looks.PARTS)assert.equal(l[p.key],i%p.names.length)
  const a=runner(i,i%2,l)
  a.update(4,.04,true,true,24);a.cheer(.87);a.model.updateMatrixWorld(true)
  let count=0
  a.model.traverse(m=>{
    if(m.isMesh)count++
    if(!m.isSkinnedMesh)return
    m.skeleton.update()
    assert(m.skeleton.boneMatrices.every(Number.isFinite))
    assert(m.geometry.attributes.position.array.every(Number.isFinite))
    assert(m.geometry.attributes.skinIndex.array.every(i=>i<m.skeleton.bones.length))
    const fullSize=m.geometry.index.count
    a.update(2,.05,false,true)
    assert(m.geometry.index.count<fullSize)
    assert(m.geometry.index.array.every(n=>n<m.geometry.attributes.position.count))
    a.update(0,.05,true,true)
    max=Math.max(max,m.geometry.index.count/3)
  })
  assert.equal(count,2);a.dispose()
 }
 console.log('36 avatars, all selections, finite geometry and animation OK. Peak triangles',max)
}
main().catch(e=>{console.error(e);process.exitCode=1})

