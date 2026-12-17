import * as T from '/vendor/three.module.js'
async function load(name){try{let t=await new T.TextureLoader().loadAsync('/art/'+name+'.png');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}catch{
 window.dispatchEvent(new Event("texture10"));return tex(128,128,c=>{c.fillStyle=name==='leaves'?'#498348':name==='bark'?'#805232':'#b5a890'
 if(name==='leaves'){c.beginPath();c.arc(64,64,61,0,7);c.fill()}else c.fillRect(0,0,128,128)})
}}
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
const turf=tex(512,512,c=>{
 c.fillStyle='#b6b6b6';c.fillRect(0,0,512,512)
 for(let i=0;i<87000;i++){c.fillStyle=['#818570','#f6f7e8','#d9d7c7','#787869'][i%4];c.fillRect(R()*512,R()*512,1+R(),1+R()*4)}
})
export function floor(map){
 const {id,W,H,zone}=map,canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=Math.round(2048*H/W)
 const c=canvas.getContext('2d');c.scale(canvas.width/W,canvas.height/H)
 seed=418
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const oval=(x,y,w,h,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill()}
 const glow=(x,y,r,col)=>{let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');rect(x-r,y-r,2*r,2*r,g)}
 const hall=id==='gym'||id==='volleyball',out=!hall&&id!=='school'
 rect(0,0,W,H,({forest:'#75934b',playground:'#93aa54',soccer:'#559744',gym:'#e9be84',school:'#e3c99c',volleyball:'#188f9b'})[id])
 if(id==='playground'){
  let [a,b]=map.deco
  for(let i=0;i<=4;i++){let rx=a.rx+(b.rx-a.rx)*i/4,ry=a.ry+(b.ry-a.ry)*i/4
   oval(a.x,a.y,rx,ry,'#fff2d8');oval(a.x,a.y,rx-1.9,ry-1.9,i===4?'#7eaa52':'#bb523d')}
  rect(W*.4,a.y+a.ry*.82,3,a.ry*.18,'white')
 }
 if(id==='soccer'||id==='playground')for(let i=0;i<14;i+=2)rect(i*W/14,0,W/14,H,'#ffffff12')
 if(id==='gym'){
  for(let s of [-1,1]){let x=s===1?W*.035:W*.965
   rect(x,H*.34,s*W*.17,H*.32,'#285d84');c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.arc(x,H/2,H*.33,0,7);c.stroke()
   oval(x+s*W*.17,H*.5,H*.086,H*.086,'#d77147')}
 }
 for(let d of map.deco){
  if(d.shape==='oval'&&id==='playground')continue
  c.beginPath()
  if(d.shape==='line'){c.moveTo(d.x1,d.y1);c.lineTo(d.x2,d.y2)}
  else if(d.shape==='oval')c.ellipse(d.x,d.y,d.rx,d.ry,0,0,7)
  else c.rect(d.x,d.y,d.w,d.h)
  if(d.color){c.fillStyle=id==='volleyball'?'#e78953':d.color;c.fill()}
  if(d.stroke){c.strokeStyle=d.stroke;c.lineWidth=d.width||3;c.stroke()}
 }
 if(id==='school'){
  for(let j=0;j<H;j+=40)rect(0,j,W,1,'#57391f24')
  for(let i=0;i<W;i+=40)rect(i,0,1,H,'#57391f24')
  for(let s of [-1,1])rect(0,H*.5+s*H*.087,W,5,'#428f86')
 }
 if(out){
  for(let i=0;i<3400;i++)glow(R()*W,R()*H,R()*53+4,i%2?'#1c391319':'#fff3c414')
  if(id==='forest')for(let i=0;i<2600;i++){c.save();c.translate(R()*W,R()*H);c.rotate(R()*6);oval(0,0,1+R()*3,1,i%2?'#caae58ad':'#4f61297e');c.restore()}
 }else{
  for(let j=20;j<W;j+=160){c.save();c.translate(j,0);c.transform(1,0,.43,1,0,0);for(let k=0;k<4;k++)rect(k*33,0,30,H*.34,'#ffffdb44');c.restore()}
 }
 for(let s of [0,1]){let x=s?W-zone:0;rect(x,0,zone,H,s?'#f93f442d':'#295eda2d');rect(s?x:zone,0,3,H,s?'#ee5c53':'#3f8fea')}
 for(let o of map.obstacles){
  if(o.kind==='tree'){for(let j=0;j<56;j++)glow(o.x+48+R()*112-56,o.y-44+R()*96-48,14+R()*31,'#16281734')}
  if(o.shape==='circle')glow(o.x,o.y,o.r*2,'#1c231cca')
  else {c.save();c.shadowColor='#1a261c80';c.shadowBlur=13;c.shadowOffsetX=6;c.shadowOffsetY=-6;rect(o.x,o.y,o.w,o.h,'#25351b4a');c.restore()}
 }
 return canvas
}
function signTexture(text,bg,fg='#fff7de'){
 return tex(768,144,c=>{c.fillStyle=bg;c.fillRect(0,0,768,144);c.fillStyle=fg;c.font='bold 74px "Malgun Gothic",sans-serif';c.textAlign='center';c.fillText(text,384,98,710)})
}
const signs={school:signTexture('햇 살 초 등 학 교','#174b62'),gym:signTexture('SUNRISE   •   07','#143759'),volleyball:signTexture('VOLLEYBALL','#116368'),soccer:signTexture('TACTICS    /    FC','#1c4261'),forest:signTexture('햇살 숲길','#3e5132')}
const boardTex=tex(512,256,c=>{c.fillStyle='#215950';c.fillRect(0,0,512,256);c.strokeStyle='#faf2cc';c.lineWidth=4;c.strokeRect(34,39,230,165);c.beginPath();c.arc(149,122,39,0,7);c.stroke();c.fillStyle='#ffe577';c.font='bold 35px sans-serif';c.fillText('작전 회의',300,85);c.fillStyle='white';c.fillText('A → B',316,160);for(let i=0;i<12;i++){c.fillStyle=i%2?'#f5e6be':'#ffad97';c.fillRect(50+R()*190,49+R()*135,10,10)}})
const hoop=new T.TorusGeometry(1,.084,6,24),bright=new T.MeshBasicMaterial({color:0xfffdea}),round=new T.SphereGeometry(1,12,9)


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
   put((x+x1)/2,h*.91,(z+z1)/2,7*s,65*s,7*s,bark,log,.79,a)
   for(let k=0;k<2;k++)put(x1,h*(1.39+R()*.25),z1,139*s,121*s,1,foliage[j%3],plane,k?.83:.07,a+k*1.4)
  }
 }
 let grain=(inside?wood:id==='forest'?dirt:turf).clone();grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(W/216,H/216);grain.needsUpdate=true
 ground.material.onBeforeCompile=sh=>{sh.uniforms.grain={value:grain};sh.fragmentShader='uniform sampler2D grain;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=clamp(texture2D(grain,vMapUv*vec2('+ (W/216).toFixed(2)+','+(H/216).toFixed(2)+')).rgb*1.14+.47,.68,1.27);')}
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
  for(let j=60;j<H;j+=148){let light=new T.Mesh(cube,bright);light.position.set(W/2,high-2,j);light.scale.set(W,5,13);ceiling.add(light)}
  for(let j=50;j<W;j+=160){let beam=new T.Mesh(cube,surface(id==='volleyball'?'#176571':'#5a7081'));beam.position.set(j,high-5,H/2);beam.scale.set(8,10,H);ceiling.add(beam)}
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
 const team=id==='volleyball'?'#166e76':'#284b71'
 if(inside){
  let high=id==='school'?140:260
  for(let s of [-1,1]){
   let z=s<0?0:H,x=s<0?0:W
   for(let i=0;i<=W;i+=160){
    put(i,high*.49,z,9,high*.98,9,team)
    put(i+80,high*.64-30,z,146,5,9,'#dadaca')
   }
   put(W/2,high-15,z,W,11,9,team)
   put(x,high-15,H/2,9,11,H,team)
   if(id!=='school'){
    for(let i=85;i<W;i+=165){put(i,41,z,150,66,11,team);put(i,75,z,150,5,12,id==='gym'?'#ffd15d':'#ff9060')}
    put(W/2,high*.66,z,242,68,15,team)
    put(W/2,high*.66,z-s*8,228,46,1,signs[id],plane,0,s<0?0:Math.PI)
    for(let i=75;i<H;i+=146)put(x,39,i,13,76,140,team)
    for(let i=1;i<5;i++)put(x,high*.8,H*i/5,10,61,39,i%2?'#e65a38':'#ffb62e')
   }else{
    put(x,49,H/2,12,98,121,'#915f45')
    for(let k of [-1,1]){put(x,61,H/2+k*30,14,45,48,windowPane);put(x,40,H/2+k*6,17,6,4,'#fbdd81')}
    put(x,116,H/2,1,25,125,signs.school,plane,0,-s*Math.PI/2)
   }
  }
 }else{
  for(let i=0;i<42;i++){
   let a=i*2.399,r=Math.max(W,H)*.88+R()*670
   put(W/2+r*Math.sin(a),-145,H/2+r*Math.cos(a),460,250+R()*280,510,i%2?'#759e89':'#68917c',rock)
  }
  if(id==='playground'){
   put(W/2,191,-54,273,54,1,signs.school,plane)
   for(let j=1;j<=4;j++)put(W/2,j*119,-93,2330,9,26,'#fce3bc')
   for(let i=-6;i<=6;i++)put(W/2+i*155+72,236,-92,7,470,12,'#f2dbc2')
  }
  if(id==='soccer')for(let s of [-1,1]){
   const z=s<0?0:H
   for(let i=0;i<W;i+=60)for(let j=0;j<5;j++)put(i+30,38+j*23,z+s*(45+j*28),54,17,16,(i/60+j)%5<2?'#efeee2':s<0?'#326abb':'#de5b45')
   put(W/2,38,z+s*17,W,30,10,'#1e3652')
   for(let x=110;x<W;x+=240)put(x,38,z+s*11,133,26,1,signs.soccer,plane,0,s<0?0:Math.PI)
   for(let x of [36,W-36]){
    put(x,183,z+s*90,10,366,10,'#5a626a')
    put(x,353,z+s*90,119,58,13,'#364659')
    for(let j=-2;j<=2;j++)for(let k of [-1,1])put(x+j*22,353+k*12,z+s*81,17,18,8,bright)
   }
  }
  if(id==='forest'){
   for(let j=0;j<2;j++)for(let k=0;k<W;k+=104)tree(k,j?H+202:-202,32+R()*18)
   for(let k=0;k<45;k++){let x=R()*W;put(x,10,k%2?-22:H+22,57,22+R()*20,32,k%2?'#528041':'#79a240',rock)}
   put(W/2,86,-40,212,44,1,signs.forest,plane)
   for(let s of [-1,1])put(W/2+s*81,50,-43,9,105,9,bark)
  }
 }


 const handled=new Set()
 for(let o of map.obstacles){
  let {w,h,kind,label}=o,x=o.x+(w||0)/2,z=o.y+(h||0)/2
  if(kind==='tree'){
    tree(x,z,o.r)
    if(id==='forest')for(let k=0;k<12;k++){
      let a=k*2.4,u=x+Math.cos(a)*o.r*.89,v=z+Math.sin(a)*o.r*.89
      put(u,6,v,5,7+R()*7,4,k%2?'#729e38':'#416b2d',rock,.5,a)
      if(!(k%3))put(u,14,v,3,2,3,k%2?'#fff4cc':'#fec32a',rock)
    }
  }
  else if(label==='정글짐'){
   for(let k=0;k<4;k++)for(let j=0;j<4;j++){
    let u=x-w*.46+k*w*.305,v=z-h*.46+j*h*.305
    put(u,50,v,5,100,5,'#ea562c');put(u,31+j*23,z,5,5,h,'#fbc342');put(x,31+k*23,v,w,5,5,'#287db4')
   }
  }else if(label==='미끄럼틀'){
   put(x,40,z,w,6,h*1.09,'#54a8c5',cube,.46)
   for(let s of [-1,1]){put(x+s*w*.46,45,z,5,14,h*1.09,'#1672ab',cube,.46);put(x+s*w*.44,44,z-h*.42,6,88,6,'#ffad22')}
   for(let j=0;j<6;j++)put(x,10+j*12,z-h*.44,w,4,9,'#fd9d32')
  }else if(label==='스탠드'||label==='구령대'){
    for(let j=0;j<4;j++)put(x,6+j*12,z+h*(.37-j*.25),w,12+j*24,h*.25,j%2?wood:'#50687d')
  }else if(label==='뜀틀'){
    for(let j=0;j<4;j++)put(x,3+5*j,z,w-j*4,4.8,h-j*2,j===3?'#fff2ca':wood)
  }else if(label==='기둥'){
    put(x,129,z,w,258,h,'#e9e6d5');put(x,42,z,w+1,84,h+1,team);put(x,85,z,w+2,5,h+2,'#fcb639')
  }else if(label==='공바구니'){
    put(x,20,z,o.r,40,o.r,'#39516a',log)
    for(let i=0;i<6;i++){let a=i*2*Math.PI/6;put(x+Math.cos(a)*o.r*.55,42,z+Math.sin(a)*o.r*.55,9,9,9,id==='gym'?'#ee692a':i%2?'#ffc228':'#fffbef',round)}
  }else if(label==='심판대'){
    for(let s of [-1,1])put(x+w*.42*s,48,z,7,96,h,'#eeece0')
    for(let j=0;j<6;j++)put(x,8+j*14,z+h*.44,w,4,5,team)
    put(x,86,z,w,10,h,team);put(x,100,z-h*.4,w,28,7,'#ec7549')
  }else if(o.g?.startsWith('goal')&&!label){
    put(x,47,z,w,94,1,net,plane);put(x,92,z,w,5,5,'#fff9ed');put(x+(x<W/2?1:-1)*w*.45,46,z,6,92,6,'#fff9ed')
  }else if(kind==='board'){
    put(x,65,z,w,104,h,wood)
    put(x,68,z+(z<H/2?1:-1)*(h/2+1),w*.95,85,1,boardTex,plane,0,z<H/2?0:Math.PI)
  }else if(kind==='locker'){
    put(x,44,z,w,88,h,team)
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
     let f=x<W/2?1:-1,u=x+f*w/2,v=z+(j-1)*h/3
     put(u,24+k*42,v,3,39,h*.31,'#86acb5')
     for(let l=0;l<3;l++)put(u+f*2,32+k*42+l*2,v,1,.8,h*.19,'#364f62')
     put(u+f*2,22+k*42,v+6,2,6,2,'#f3cf6a')
    }
  }else if(kind==='log'){
    put(x,11,z,11,w,11,bark,log,0,0,Math.PI/2)
    for(let s of [-1,1])put(x+w*.501*s,11,z,1,s<0?7:9,s<0?7:9,'#ddb679',round)
  }

  else if(kind==='rock')put(x,14,z,o.r,30,o.r,'#77837b',rock)
  else if(kind==='partition'){
    let high=140
    put(x,high/2,z,w,high,h,kind==='partition'?'#efe2c5':o.color)
    put(x,12,z,w+1,24,h+1,kind==='partition'?'#80a6a1':'#405663')
    if(kind==='partition'&&Math.max(w,h)>75)put(x,80,z,w+1,38,h+1,windowPane)
  }else if(kind==='desk'||label==='벤치'||label==='평균대'){
    put(x,18,z,w,7,h,wood);put(x,21,z,w+1,2,h+1,'#fff3d6')
    for(let a of [-1,1])put(x+(w>h?a*w*.37:0),8,z+(w<=h?a*h*.37:0),w>h?6:w*.85,16,w>h?h*.85:6,'#364753')
  }else if(label==='농구대'){
    let s=x<W/2?1:-1
    put(x,57,z,w*.33,114,h*.12,'#365169');put(x,127,z,8,60,h,'#f7f4ea');put(x+s*18,108,z,16,16,16,'#ea6535',hoop,Math.PI/2)
    for(let j of [-1,1]){put(x+s*5,125,z+j*23,2,30,3,'#df5631');put(x+s*5,125+j*15,z,2,3,49,'#df5631')}
    for(let j=0;j<12;j++)put(x+s*18+14*Math.cos(j*.524),98,z+14*Math.sin(j*.524),1,20,1,'#f4edde')
  }else if(label==='네트'||label==='골대'){
    for(let a of [-1,1])put(x,46,z+a*h/2,w,92,7,'#eeeeea')
    put(x,90,z,w,5,h,'#fcfaf1');put(x,label==='네트'?65:44,z,h,label==='네트'?48:88,1,net,plane,0,Math.PI/2);if(label==='네트')put(x,41,z,w,3,h,'#fff6e6')
  }else if(label==='철봉'||label==='평행봉'){
    for(let a of [-1,1])put(x+(w>h?w*a*.47:0),39,z+(w<h?h*a*.47:0),7,78,7,'#ffa61d')
    put(x,77,z,w,5,h,'#168dd2')
  }else if(id==='volleyball'&&o.shape==='rect'&&!label){
    put(x,28,z,w,56,h,team);put(x,55,z,w,6,h,'#f9b541')
    for(let d of [-1,1])put(x,31,z+d*h*.5,w*.69,5,2,'#fff8ec')
  }else if(label==='화단'){
    put(x,8,z,w,16,h,wood)
    for(let i=0;i<16;i++){let a=x+(R()-.5)*w*.88,b=z+(R()-.5)*h*.88;put(a,16,b,8,6,8,'#67953e',rock);put(a,21,b,4,3,4,i%2?'#ffdc58':'#ff8b70',rock)}
  }else if(label==='타이어'){
    put(x,9,z,o.r*.79,o.r*.79,36,'#36414b',hoop,Math.PI/2)
  }else if(label==='허들'){
    for(let d of [-1,1])put(x+(w>h?d*w*.43:0),10,z+(w>h?0:d*h*.43),6,20,6,team)
    put(x,19,z,w,4,h,'#fff7ed')
  }else continue
  handled.add(o)
 }
 for(let {geo,m,list} of groups.values()){let batch=new T.InstancedMesh(geo,m,list.length);list.forEach((mx,i)=>batch.setMatrixAt(i,mx));g.add(batch)}
 return handled
}
