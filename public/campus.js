import * as T from '/vendor/three.module.js'
async function load(name){let t=await new T.TextureLoader().loadAsync('/art/'+name+'.png');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const [dirt,bark,leaves]=await Promise.all(['dirt','bark','leaves'].map(load))

let seed=73,R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function tex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const sky=tex(2048,1024,c=>{let g=c.createLinearGradient(0,190,0,525);g.addColorStop(0,'#2772c9');g.addColorStop(.65,'#75b8fa');g.addColorStop(1,'#fff8e7');c.fillStyle=g;c.fillRect(0,0,2048,1024);for(let i=0;i<32;i++){let x=R()*2048,y=275+R()*200;for(let j=0;j<32;j++){c.fillStyle='#ffffff16';c.beginPath();c.ellipse(x+R()*110,y-R()*17,12+R()*29,3+R()*12,0,0,7);c.fill()}}})
let facade=tex(512,384,c=>{c.fillStyle='#a95f49';c.fillRect(0,0,512,384);for(let y=0;y<384;y+=12)for(let x=-15;x<512;x+=32){c.fillStyle='rgba(75,30,20,'+R()*.25+')';c.fillRect(x+(y%24?16:0),y,30,10)}c.fillStyle='#eedcc0';c.fillRect(0,0,512,38);c.fillRect(0,0,35,384);c.fillStyle='#473c37';c.fillRect(57,60,441,231);for(let i=0;i<5;i++){let x=60+i*87;c.fillStyle='#dbded9';c.fillRect(x,62,87,221);let g=c.createLinearGradient(0,60,0,290);g.addColorStop(0,'#243954');g.addColorStop(.56,'#6292ad');g.addColorStop(1,'#344b5c');c.fillStyle=g;c.fillRect(x+4,68,79,209);c.fillStyle='#d1d7d5';c.fillRect(x,132,87,6);if(R()<.5){c.fillStyle='#ffedcd66';c.fillRect(x+4,138,79,R()*100)}}})
let clock=tex(256,256,c=>{c.fillStyle='#ebdfc9';c.fillRect(0,0,256,256);c.fillStyle='#24384a';c.beginPath();c.arc(128,128,118,0,7);c.fill();c.fillStyle='white';c.beginPath();c.arc(128,128,110,0,7);c.fill();c.translate(128,128);c.fillStyle='#183144';for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillRect(-4,88,8,15)}c.rotate(-1);c.fillRect(-5,-62,10,68);c.rotate(2);c.fillRect(-4,-90,8,95)})
sky.mapping=T.EquirectangularReflectionMapping;export {sky};
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),log=new T.CylinderGeometry(.72,1,1,9),rock=new T.IcosahedronGeometry(1,1)
const foliage=[0xffffff,0xd5eeae,0xb5d79e].map(color=>new T.MeshBasicMaterial({map:leaves,color,side:T.DoubleSide,alphaTest:.42}))
const materials=new Map()
function surface(c){if(c.isMaterial)return c;if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial(c.isTexture?{map:c}:{color:c}));return materials.get(c)}
const patch=tex(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#152319a0');g.addColorStop(1,'#15231900');c.fillStyle=g;c.fillRect(0,0,128,128)})
const shadow=new T.MeshBasicMaterial({map:patch,transparent:true,depthWrite:false})
const windowPane=tex(256,128,c=>{c.fillStyle='#bfd0d6';c.fillRect(0,0,256,128);for(let x=4;x<256;x+=64){let g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#75bcef');g.addColorStop(1,'#ebf7ff');c.fillStyle=g;c.fillRect(x,4,57,120)}})
const meshNet=tex(128,128,c=>{c.fillStyle='#344356';for(let x=0;x<128;x+=8){c.fillRect(x,0,1,128);c.fillRect(0,x,128,1)}})
const net=new T.MeshBasicMaterial({map:meshNet,side:T.DoubleSide,alphaTest:.28})
const wood=tex(512,512,c=>{for(let j=0;j<16;j++)for(let k=-1;k<4;k++){c.fillStyle='hsl(33,49%,'+(62+R()*13)+'%)';c.fillRect(160*k+j%2*80,j*32,160,32);c.strokeStyle='#77564455';c.strokeRect(160*k+j%2*80,j*32,160,32)}})
export function build(g,map,ground){
 const {id,W,H}=map,inside=['school','gym','volleyball'].includes(id)
 seed=771
 const groups=new Map()
 function put(x,y,z,w,h,d,c,geo=cube,rx=0,ry=0,rz=0){
  let m=surface(c),key=geo.id+':'+m.id
  if(!groups.has(key))groups.set(key,{geo,m,list:[]})
  let o=new T.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(w,h,d);o.updateMatrix();groups.get(key).list.push(o.matrix)
 }
 function tree(x,z,r){
  let s=r/24,h=93*s
  put(x,h*.5,z,r*.64,h,r*.64,bark,log)
  put(x+10,.72,z,195*s,150*s,1,shadow,plane,-Math.PI/2)
  for(let j=0;j<6;j++){let a=j*2.4,x1=x+Math.sin(a)*43*s,z1=z+Math.cos(a)*43*s
   put((x+x1)/2,h*.91,(z+z1)/2,6*s,65*s,6*s,bark,log,.79,a)
   for(let k=0;k<2;k++)put(x1,h*(1.39+R()*.25),z1,139*s,121*s,1,foliage[j%3],plane,k?.83:.07,a+k*1.4)
  }
 }
 let grain=(inside?wood:dirt).clone();grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(W/216,H/216);grain.needsUpdate=true
 ground.material.onBeforeCompile=sh=>{sh.uniforms.grain={value:grain};sh.fragmentShader='uniform sampler2D grain;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=clamp(texture2D(grain,vMapUv*vec2('+ (W/216).toFixed(2)+','+(H/216).toFixed(2)+')).rgb*1.6+.4,.55,1.36);')}
 g.userData.grain=grain
 if(inside){
  let high=id==='school'?140:260
  for(let a of [0,1]){
   let z=a?H+6:-6,x=a?W+6:-6
   put(W/2,high/2,z,W,high,12,'#f1e9d6');put(x,high/2,H/2,12,high,H,'#ede7d3')
   for(let i=80;i<W;i+=160)put(i,high*.64,z,143,55,14,windowPane)
   for(let i=80;i<H;i+=160)put(x,high*.64,i,14,55,143,windowPane)
   if(id!=='school')for(let j=0;j<3;j++)put(W/2,18+j*19,z,W,14,15,j===1?'#2e6a95':'#c59965')
  }
  const ceiling=new T.Group();g.add(ceiling);g.userData.roof=ceiling
  const roof=new T.Mesh(cube,surface('#f8f6ed'));roof.position.set(W/2,high+4,H/2);roof.scale.set(W,8,H);ceiling.add(roof)
  for(let j=60;j<H;j+=148){let light=new T.Mesh(cube,surface('#c4ced2'));light.position.set(W/2,high-2,j);light.scale.set(W,5,13);ceiling.add(light)}
 }else{
  if(id==='playground'){
   for(let i=-7;i<=7;i++)for(let j=0;j<4;j++)put(W/2+i*155,62+j*119,-224,155,119,256,facade)
   put(W/2,261,-91,241,522,24,'#dfd6bf');put(W/2,433,-75,109,109,12,clock)
   put(W/2,154,-73,198,308,18,'#35536c');put(W/2,118,-54,320,22,103,'#64899c')
   for(let a of [-1,1])put(W/2+135*a,54,-18,13,108,14,'#ddd4c5')
  }
  for(let a of [-1,1]){
   for(let i=0;i<W;i+=132){
    if(id==='soccer'){for(let k=0;k<5;k++)put(i,22+k*23,a<0?-45-k*28:H+45+k*28,132,20,32,k%2?'#476d90':'#c8d1d8')}
    else if(a>0||id==='forest')tree(i,a<0?-110:H+110,30)
   }
   for(let i=0;i<H;i+=150)tree(a<0?-120:W+120,i,31)
  }
 }
 const handled=new Set()
 for(let o of map.obstacles){
  let {w,h,kind,label}=o,x=o.x+(w||0)/2,z=o.y+(h||0)/2
  if(kind==='tree')tree(x,z,o.r)
  else if(kind==='rock')put(x,14,z,o.r,50,o.r,'#77837b',rock)
  else if(kind==='partition'||kind==='board'||kind==='locker'){
    let high=kind==='locker'?87:140
    put(x,high/2,z,w,high,h,kind==='partition'?'#efe2c5':o.color)
    put(x,12,z,w+1,24,h+1,kind==='partition'?'#80a6a1':'#405663')
    if(kind==='partition'&&Math.max(w,h)>75)put(x,80,z,w+1,38,h+1,windowPane)
  }else if(kind==='desk'||label==='벤치'||kind==='log'||label==='평균대'){
    put(x,18,z,w,7,h,kind==='log'?bark:wood)
    for(let a of [-1,1])put(x+(w>h?a*w*.37:0),8,z+(w<=h?a*h*.37:0),w>h?6:w*.85,16,w>h?h*.85:6,'#364753')
  }else if(label==='농구대'){
    put(x,57,z,w*.33,114,h*.12,'#365169');put(x,127,z,8,60,h,'#f7f4ea');put(x+(x<W/2?18:-18),108,z,35,5,34,'#ea6535')
  }else if(label==='네트'||label==='골대'){
    for(let a of [-1,1])put(x,46,z+a*h/2,w,92,7,'#eeeeea')
    put(x,90,z,w,5,h,'#fcfaf1');put(x,44,z,h,88,1,net,plane,0,Math.PI/2)
  }else if(label==='철봉'||label==='평행봉'){
    for(let a of [-1,1])put(x+(w>h?w*a*.47:0),39,z+(w<h?h*a*.47:0),7,78,7,'#ffa61d')
    put(x,77,z,w,5,h,'#168dd2')
  }else continue
  handled.add(o)
 }
 for(let {geo,m,list} of groups.values()){let batch=new T.InstancedMesh(geo,m,list.length);list.forEach((mx,i)=>batch.setMatrixAt(i,mx));g.add(batch)}
 return handled
}
