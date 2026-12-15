import * as T from '/vendor/three.module.js'
async function load(name){let t=await new T.TextureLoader().loadAsync('/art/'+name+'.png');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const [dirt,bark,leaves,eyes,faceM,faceF,data]=await Promise.all([...'dirt bark leaves eyes faceM faceF'.split(' ').map(load),fetch('/art/runners.json').then(r=>r.json())])
faceM.flipY=faceF.flipY=eyes.flipY=false
const [man,woman,jog]=data
let seed=73,R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function tex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const sky=tex(2048,1024,c=>{let g=c.createLinearGradient(0,190,0,525);g.addColorStop(0,'#2772c9');g.addColorStop(.65,'#75b8fa');g.addColorStop(1,'#fff8e7');c.fillStyle=g;c.fillRect(0,0,2048,1024);for(let i=0;i<32;i++){let x=R()*2048,y=275+R()*200;for(let j=0;j<32;j++){c.fillStyle='#ffffff16';c.beginPath();c.ellipse(x+R()*110,y-R()*17,12+R()*29,3+R()*12,0,0,7);c.fill()}}})
let facade=tex(512,384,c=>{c.fillStyle='#a95f49';c.fillRect(0,0,512,384);for(let y=0;y<384;y+=12)for(let x=-15;x<512;x+=32){c.fillStyle='rgba(75,30,20,'+R()*.25+')';c.fillRect(x+(y%24?16:0),y,30,10)}c.fillStyle='#eedcc0';c.fillRect(0,0,512,38);c.fillRect(0,0,35,384);c.fillStyle='#473c37';c.fillRect(57,60,441,231);for(let i=0;i<5;i++){let x=60+i*87;c.fillStyle='#dbded9';c.fillRect(x,62,87,221);let g=c.createLinearGradient(0,60,0,290);g.addColorStop(0,'#243954');g.addColorStop(.56,'#6292ad');g.addColorStop(1,'#344b5c');c.fillStyle=g;c.fillRect(x+4,68,79,209);c.fillStyle='#d1d7d5';c.fillRect(x,132,87,6);if(R()<.5){c.fillStyle='#ffedcd66';c.fillRect(x+4,138,79,R()*100)}}})
let clock=tex(256,256,c=>{c.fillStyle='#ebdfc9';c.fillRect(0,0,256,256);c.fillStyle='#24384a';c.beginPath();c.arc(128,128,118,0,7);c.fill();c.fillStyle='white';c.beginPath();c.arc(128,128,110,0,7);c.fill();c.translate(128,128);c.fillStyle='#183144';for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillRect(-4,88,8,15)}c.rotate(-1);c.fillRect(-5,-62,10,68);c.rotate(2);c.fillRect(-4,-90,8,95)})
sky.mapping=T.EquirectangularReflectionMapping;export {sky};
const bots=[],models=new Map(),kits=new Map()
const palette=['#ecaf85','#2e201e','#f5f4eb','#192943','#dcdcdc','#50312b','#443631','#e2866e']
function kit(team,num,fem,look){
let key=team+num;if(kits.has(key))return kits.get(key)
let map=tex(512,512,c=>{
c.fillStyle=team;c.fillRect(0,0,512,512)
for(let k=0;k<38;k++){let x=R()*512;c.fillStyle=k%2?'#ffffff0c':'#0b113417';c.beginPath();c.moveTo(x,420);c.lineTo(x+R()*18,420);c.lineTo(x+R()*48-24,420-R()*250);c.fill()}
c.fillStyle='#fff';c.font='bold 158px Arial';c.textAlign='center';c.fillText(num,256,265)
palette.forEach((p,k)=>{c.fillStyle=p;c.fillRect(k*64,448,64,64)})})
let m=new T.MeshLambertMaterial({map,side:T.DoubleSide})
m.onBeforeCompile=shader=>{
shader.uniforms.cheek={value:look.cheek||0};shader.uniforms.pattern={value:look.top||0};shader.uniforms.hairTint={value:new T.Color(Looks.PARTS[2].colors[look.hairColor||0])};shader.uniforms.trimTint={value:new T.Color(Looks.PARTS[4].colors[look.outfit||0])};shader.uniforms.tan={value:[1.2,1,.81,.62,.39][look.skin||0]};shader.uniforms.skinTex={value:fem?faceF:faceM};shader.uniforms.iris={value:eyes};shader.uniforms.fem={value:fem?1:0};shader.vertexShader='attribute vec3 original;attribute vec3 detail;varying vec3 dt;varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=original;dt=detail;')
shader.fragmentShader='uniform float cheek,pattern; uniform vec3 hairTint,trimTint;uniform float tan;uniform sampler2D skinTex,iris;uniform float fem;varying vec3 dt;varying vec3 rest;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
'#include <map_fragment>',
'float y0=rest.y, x0=abs(rest.x);',
'vec4 ink=texture2D(map,vec2(.4375,.063)), trim=texture2D(map,vec2(.3125,.063));',
'if(y0>.16 && y0<1.055){',
'float seam=abs(rest.z+.055+.025*cos(y0*7.));',
'diffuseColor=(x0>.125 && seam<.009 && y0>.21 && y0<.97)?trim:ink;',
'}',
'if(y0>.994 && y0<1.087)diffuseColor=texture2D(map,vec2(.5,.18));',
'if(y0>1.17 && x0>.27 && x0<.365 && rest.z<.18)diffuseColor=x0>.341?trim:texture2D(map,vec2(.06,.35));',
'if(y0>.10 && y0<=.16)diffuseColor=trim;'
, "float h=y0+fem*.044;\nif(dt.z<1.5 && x0<.117 && h>1.557){\n vec3 c=texture2D(skinTex,dt.xy).rgb;c=mix(c,vec3(.52,.275,.17),.34);c+=vec3(.066,.012,.009)*exp(-pow(abs(h-1.652)*37.,2.)-pow(abs(x0-.053)*44.,2.));\n diffuseColor.rgb=mix(vec3(.78,.395,.212),c*vec3(1.52,1.55,1.53)+vec3(.013,.009,.006),smoothstep(1.557,1.60,h));\n}\nif(dt.z>1.5 && dt.z<2.5) diffuseColor.rgb=texture2D(iris,dt.xy).rgb*1.14;\nif(dt.z>2.5 && dt.z<3.5) diffuseColor.rgb=vec3(.108,.057,.034);\nif(dt.z>3.5){\n float w=atan(rest.x,rest.z+.023)+.48*sin(h*16.)+h*2.;\n float strand=.8+.21*sin(w*104.)+.16*sin(w*58.+h*60.)+.1*sin(w*167.);\n diffuseColor.rgb=vec3(.053,.026,.016)*strand*(.54+.74*smoothstep(1.65,1.81,h)) +vec3(.028,.016,.01)*pow(abs(sin(h*19.+.5*rest.x)),12.);\n}\nif(dt.z<1.5 && x0>.376-fem*.045 && y0>1.2)diffuseColor=vec4(.78,.395,.212,1.);\nif(dt.z<1.5 && h>1.01 && h<1.56 && x0<.38-fem*.045){\n float neck=length(vec2(x0,rest.z+.036));\n vec4 team=texture2D(map,vec2(.04,.31));\n if(x0>.18||y0<1.09||rest.z>0.)diffuseColor=team;\n if(h>1.498 && x0<.264 && neck>.113)diffuseColor=trim;\n if(x0>.339-fem*.045)diffuseColor=trim;\n if(h>1.46 && x0<.16){float edge=1.523-.20*rest.z+.035*smoothstep(.0,.115,x0);diffuseColor=h>edge?vec4(.77,.384,.195,1.):h>edge-.021?trim:team;}\n if(rest.z>.04 && h>1.34 && h<1.47 && rest.x>.039 && rest.x<.139)diffuseColor=texture2D(map,vec2((rest.x-.039)*8.+.1,(h-1.34)*5.+.25));\n if(h<1.49 && x0<.22){\n float crease=sin(rest.x*69.+sin(h*14.+rest.z*6.)*1.9)+.64*sin(rest.x*107.+h*27.);\n diffuseColor.rgb*=.95+.085*crease+.035*sin(y0*118.+rest.x*32.);\n }\n}\r\n", "if(pattern==2.0&&dt.z<1.5&&x0>.275&&x0<.713-fem*.04&&h>1.27){diffuseColor.rgb=x0>.654-fem*.04?trimTint:texture2D(map,vec2(.04,.31)).rgb;}if(pattern==2.0&&dt.z<1.5&&rest.z>.025&&x0<.143&&h>1.08&&h<1.235&&x0<.144-.41*(h-1.08)){float edge=.144-.41*(h-1.08)-x0;diffuseColor.rgb=mix(diffuseColor.rgb,trimTint,edge<.009||h>1.226?.92:.28);}if(dt.z>3.5)diffuseColor.rgb*=mix(vec3(0.55),hairTint*15.,0.82);if(dt.z<1.5&&((h>1.557&&x0<.117)||(x0>.38&&h>1.2)))diffuseColor.rgb*=tan;if(h>1.24&&h<1.51&&x0>.305&&x0<.337)diffuseColor.rgb=trimTint;if(dt.z<1.5&&h>1.03&&h<1.46&&x0<.21){if(pattern==1.0&&fract(h*13.)<.24)diffuseColor.rgb=mix(diffuseColor.rgb,trimTint,.58);if(pattern==3.0&&x0>.159)diffuseColor.rgb=trimTint;if(pattern==4.0&&abs(x0-.123)<.017)diffuseColor.rgb=trimTint;if(pattern==5.0&&abs(h-1.11)<.032)diffuseColor.rgb=trimTint;}\nif(dt.z<1.5&&rest.z>.018&&h>1.055&&h<1.486&&x0<.205){\nvec2 grid=vec2(rest.x,h)*16.;\nif(pattern==6.)diffuseColor.rgb=mix(diffuseColor.rgb,trimTint,.39*step(.5,fract(grid.x))+.39*step(.5,fract(grid.y)));\nif(pattern==7.&&abs(h-1.29+rest.x*.85)<.055)diffuseColor.rgb=trimTint;\nif(pattern==8.&&(x0<.009||x0>.15||abs(h-1.16-x0*.45)<.01))diffuseColor.rgb=trimTint;\nif(pattern==9.&&length(fract(grid)-.5)<.196)diffuseColor.rgb=trimTint;\n}\nif(dt.z<1.5&&rest.z>.02&&h>1.605&&h<1.69){\nvec2 q=vec2(x0-.055,h-1.652);\nif(cheek==1.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.08,.105),.65*exp(-dot(q,q)*1900.));\nif(cheek==2.&&length(q)<.027&&length(fract(q*76.+.5)-.5)<.185)diffuseColor.rgb*=.34;\nif(cheek==3.&&abs(q.x)<.021&&abs(abs(q.y)-.008)<.004)diffuseColor.rgb=q.y>0.?trimTint:texture2D(map,vec2(.04,.31)).rgb;\n}"].join('\n'))
}
return m
}
function bodyMesh(d,far,hair,covered,face){
let female=d===woman,key=[female,hair,far,covered,face].join(':');if(models.has(key)){const cached=models.get(key);cached.userData.users++;return cached}
let points=[],detail=[],uv=[],indices=[],weights=[],ids=[],H=female?1.65:1.694
function color(k){uv.push((k+.5)/8,.063)}
for(let part=far?2:0;part<3;part++){
let [p,normal,bi,bw,index,orig]=d.parts[part],lookup=new Map()
for(let j=0;j<index.length;j+=3){
let X=0,Y=0,Z=0
for(let q of index.slice(j,j+3)){X+=p[q*3]/3;Y+=p[q*3+1]/3;Z+=p[q*3+2]/3}
let a=Math.abs(X),h=Y+(female?.044:0),sleeve=female?.316:.369
let zone=part===0?1:part===1?(Math.abs(a-.03)<.007?6:2):h>1.55&&a<.104?0:Y<.034?4:Y<.12?2:Y<.145?3:Y<.184?2:Y<1.003?3:a>sleeve?0:a>sleeve-.027?2:h>1.515&&a>.105?2:8
if(part===2&&Y>H-.06&&Z<-.045)zone=1

if(part===2&&Y>H-.08&&Y<H-.051&&Z>.082&&a<.023)zone=5
for(let q of index.slice(j,j+3)){
let k=q*10+zone;if(lookup.has(k)){indices.push(lookup.get(k));continue}
let x=p[3*q],y=p[3*q+1],z=p[3*q+2],ax=Math.abs(x)
if(part===0)y=H+.026+(y-H-.026)*.61;let ii=points.length/3;lookup.set(k,ii);indices.push(ii)
if(y>H-.125&&ax<.115){let f=Math.min(1,(y-H+.125)*18);x*=1+.14*f;z*=1+.12*f;y+=(y-H)*.11*f}
else if(y<.13){x+=.009*normal[3*q];z+=.016*normal[3*q+2]}
else if(y<1.02){let w=.013+.014*Math.max(0,1-Math.abs(y-.51)*6);x+=normal[q*3]*w;z+=normal[q*3+2]*w}
else if(ax<sleeve+.015&&y<1.54){let f=Math.max(0,1-Math.abs(y-1.14)*4);x+=normal[q*3]*(.015+.025*f);z+=normal[q*3+2]*(.013+.017*f)}
detail.push(orig[q*2],orig[q*2+1],part===1?2:part===0?3:1);if(y>1.01&&y<1.27&&ax<.218){let fold=.004*Math.sin(86*y+x*13+z*16);z+=fold*normal[q*3+2];x+=fold*normal[q*3]}points.push(x,y,z);ids.push(...bi.slice(q*4,q*4+4));weights.push(...bw.slice(q*4,q*4+4))
if(zone===8)uv.push(T.MathUtils.clamp(.5+(Z<0?-x:x)*1.47,.01,.99),T.MathUtils.clamp(.57+(y-(female?1.267:1.298))*1.38,.17,.98));else color(zone)
}
}}
let head=d.bones.indexOf(0)
function lock(x,y,z,w,h,r,tilt,col=1){
let geo=new T.SphereGeometry(1,far?6:10,far?4:7);geo.scale(w,h,r);geo.rotateX(tilt);geo.translate(x,y,z)
let start=points.length/3
for(let a of geo.index.array)indices.push(a+start)
points.push(...geo.attributes.position.array)
for(let j=0;j<geo.attributes.position.count;j++){detail.push(0,0,4);ids.push(head,0,0,0);weights.push(1,0,0,0);color(col)}
}
lock(0,H+.058,-.028,.117,.101,.13,0);lock(0,H-.009,-.071,.101,.096,.066,0)
let count=hair===4?0:far?15:62
for(let j=0;j<count;j++){
let a=j*6.283/count,front=Math.cos(a),len=1.85-.53*front+.265*R()+(female?-.27:.07)+.15*Math.sin(3*a)
let start=points.length/3,N=far?4:9
for(let k=0;k<=N;k++){
let t=k/N,phi=t*len+.11,ang=a+(female?-.74:.88)*(1-t)+.18*Math.sin(t*3+a)+.18*t*t*Math.cos(a),width=(1-t**4)*5/count+.005
for(let side of [-1,0,1]){
let b=ang+side*width,rad=1+.043*(1-Math.abs(side))+.067*t+.023*Math.sin(14*a)
points.push(.118*Math.sin(b)*Math.sin(phi)*rad,H+.047+.116*Math.cos(phi)-.014*t*t+.008*Math.sin(8*a)*Math.sin(phi),-.024+.142*Math.cos(b)*Math.sin(phi)*rad)
uv.push(.18,.06);detail.push(0,0,4);ids.push(head,0,0,0);weights.push(1,0,0,0)
if(k&&side!==-1){let q=points.length/3-1;indices.push(q-4,q-1,q,q-4,q,q-3)}
}}
}
if(hair===2)lock(0,H-.095,-.121,.123,.193,.063,.18);if(hair===3)for(let sign of [-1,1])lock(.127*sign,H-.052,-.098,.054,.134,.065,.28);if(hair===5||hair===1)for(let n=-2;n<=2;n++)lock(.036*n,H+.138,-.026,.037,hair===5?.077:.05,.061,n*.19);if(hair===6){lock(0,H+.065,-.154,.042,.041,.047,0);lock(0,H+.012,-.225,.053,.148,.056,.68);lock(0,H-.105,-.293,.038,.111,.041,.24)}


for(let side of [-1,1]){
let bone=d.bones.findIndex(id=>d.nodes[id].name==='foot_'+(side>0?'l':'r'))
function sneaker(cx,cy,cz,w,h,dz,tone){
let shoe=new T.SphereGeometry(1,16,10),start=points.length/3
for(let a of shoe.index.array)indices.push(a+start)
let p=shoe.attributes.position
for(let k=0;k<p.count;k++){
let q=p.getZ(k),xx=p.getX(k),yy=p.getY(k)
points.push(side*(cx+.016*q)+w*xx,cy+h*yy,cz+dz*q)
detail.push(0,0,0);color(tone);ids.push(bone,0,0,0);weights.push(1,0,0,0)
}}
let c=female?.117:.124
sneaker(c,.021,-.003,.081,.031,.171,4)
sneaker(c,.051,-.006,.079,.061,.166,2)
sneaker(c-.007,.085,-.062,.077,.052,.102,2)
sneaker(c+.074,.06,-.01,.009,.013,.066,3)
}
let geo=new T.BufferGeometry();geo.setIndex(indices)
for(let [k,v,n] of [['position',points,3],['detail',detail,3],['uv',uv,2],['skinWeight',weights,4]])geo.setAttribute(k,new T.Float32BufferAttribute(v,n))
geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
const p=geo.attributes.position
geo.setAttribute('original',p.clone())
const sat=t=>Math.max(0,Math.min(1,t)),bell=t=>Math.exp(-t*t)
for(let k=0;k<p.count;k++){
 let x=p.getX(k),y=p.getY(k),z=p.getZ(k),a=Math.abs(x),dy=y-H,kind=detail[3*k+2]
 if(kind===4){x*=1.065;z*=1.035;y+=.009}
 else if(a<.14&&dy>-.153){
 let face=sat((z-.01)/.055),blend=sat((dy+.153)/.065)
 let eyes=bell((dy-.002)/.025)*bell((a-.037)/.033)*face
 let cheeks=bell((dy+.049)/.038)*bell((a-.056)/.045)*face
 let smile=bell((dy+.078)/.021)*bell((a-.026)/.014)*face
 x*=1+blend*(.066+.045*bell((dy+.054)/.039))
 z+=.009*cheeks-.005*bell((dy+.036)/.03)*bell(a/.021)*face+.002*eyes
 y+=blend*(dy<0?-dy*.109:dy*.064)-.006*face*bell(dy/.034)+.003*smile+.18*dy*eyes
 if(kind===3)y+=.004-.09*(a-.033)
 }else if(y>1.0&&y<1.57&&a<.38){
 let f=sat((y-1.18)/.2)*sat((1.58-y)/.056)
 x*=1-(female?.075:.14)*f*sat((.38-a)/.13)
 if(z>0&&a<.205)y+=.004*bell((y-1.25)/.19)
 if(z>0&&a<.198)z=mixCloth(z,.111-.047*(a/.2)**2,sat((y-1.03)/.11)*sat((1.48-y)/.15)*sat(z/.065)*.81)
 if(y>1.49&&a<.11)x*=.93
 }
 if(y>1.25&&a>.31){let taper=sat((a-.31)/.14)*.22;let center=female?1.401:1.448;y+=(center-y)*taper;z+=(-.065-z)*taper}
 if(y>.56&&y<1.04&&female&&a>.108)x-=Math.sign(x)*.021*bell((y-.825)/.16)*sat((a-.108)/.065)
 if(kind===1&&dy<.015&&dy>-.14&&a<.118){
   const weight=bell((dy+.065)/.044)*sat((.015-dy)/.038)
   if(face===1){x*=1+.165*weight;y+=.011*weight}
   if(face===2){x*=1-.16*weight;y-=.008*weight}
   if(face===3)x*=1+.31*bell((dy+.095)/.027)
 }
 if(covered&&kind===4&&y>H+.034){
   const r=Math.hypot(x/.137,(z+.024)/.161)
   const t=Math.min(1,(y-H-.034)/.132)
   const f=Math.min(1,Math.sqrt(1-t*t)/Math.max(.001,r))
   x*=f;z=(z+.024)*f-.024;y=Math.min(y,H+.166)
 }
 p.setXYZ(k,x,y,z)
}
function mixCloth(a,b,t){return a+(b-a)*t}
geo.computeVertexNormals();geo.userData={key,users:1};models.set(key,geo);return geo
}
const inv=new T.Matrix4(),v3p=new T.Vector3()
export function runner(i,team,look){
let d=Looks.female(look)?woman:man,g=new T.Group(),col=team===0?'#105ae1':'#dc3025'
let nodes=d.nodes.map(a=>{let b=new T.Bone();b.name=a.name;if(a.translation)b.position.fromArray(a.translation);if(a.rotation)b.quaternion.fromArray(a.rotation);return b})
d.nodes.forEach((a,k)=>a.children?.forEach(q=>nodes[k].add(nodes[q])))
g.add(nodes[64]);let sk=new T.Skeleton(d.bones.map(k=>nodes[k]),d.bones.map((k,j)=>new T.Matrix4().fromArray(d.inv,j*16)))
let material=kit(col,1+i%99,d===woman,look)
function player(far){let m=new T.SkinnedMesh(bodyMesh(d,far,look.hair||0,[1,2,5].includes(look.hat),look.face||0),material);m.bind(sk,inv);m.frustumCulled=false;g.add(m);return m}
let near=player(false),far=player(true)
let byName=Object.fromEntries(nodes.map(b=>[b.name,b]))
let tracks=jog.filter(([name,type])=>byName[name]&&type!=='scale').map(([name,type,t,v])=>{let prop=type==='rotation'?'quaternion':'position';let a=type==='rotation'?new T.QuaternionKeyframeTrack(name+'.'+prop,t,v):new T.VectorKeyframeTrack(name+'.'+prop,t,v);return [byName[name][prop],a.createInterpolant(),type]})
let scale=.765+.014*(i%5);g.scale.set(scale*.91,scale,scale*.95)
byName.Head.scale.set(1.19,1.16,1.16)
for(let side of ['l','r']){byName['upperarm_'+side].scale.setScalar(.94);byName['thigh_'+side].scale.setScalar(.958)}
function pose(t){
for(let [obj,track,type] of tracks){obj.fromArray(track.evaluate(t));if(type==='translation')obj.z+=d.nodes[63].translation[2]-.954}
}
const rest=nodes.map(b=>b.quaternion.clone())
for(let side of ['l','r']){
 const b=byName['upperarm_'+side];b.parent.updateWorldMatrix(true,false)
 let axis=new T.Vector3(0,0,1).applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert())
 rest[nodes.indexOf(b)].premultiply(new T.Quaternion().setFromAxisAngle(axis,side==='l'?-1.31:1.31))
}
const arms=['l','r'].map((side,i)=>{
 const b=byName['upperarm_'+side];
 const axis=new T.Vector3(0,0,1).applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert());
 return {b,axis,sign:i?-1:1,base:rest[nodes.indexOf(b)]}
})
let phase=0,blend=0
return {model:g,cheer(t){
 for(const {b,axis,sign,base} of arms){
   const angle=2.28+.31*Math.sin(t*7+sign*.48)+.09*Math.sin(t*12)
   b.quaternion.setFromAxisAngle(axis,sign*angle).multiply(base)
 }
},attach(name,m){
 // Place accessories in the same reference pose as the skinned vertices.
 const b=byName[name]
 m.position.y+=(d===woman?1.65:1.694)
 m.applyMatrix4(sk.boneInverses[d.bones.indexOf(nodes.indexOf(b))])
 b.add(m)
},update(dist,dt,close,alive){
 near.visible=close;far.visible=!close
 let move=alive&&dist>.05&&dist<80
 blend=T.MathUtils.lerp(blend,move?1:0,Math.min(1,dt*14))
 if(move)phase=(phase+dist/116)%.93333
 pose(phase)
 if(blend<.999){
  for(let j=0;j<nodes.length;j++)nodes[j].quaternion.slerp(rest[j],1-blend)
  byName.pelvis.position.lerp(new T.Vector3(0,d.nodes[63].translation[1],d.nodes[63].translation[2]-.038),1-blend)
 }
},dispose(){
 for(const mesh of [near,far]){
   const geo=mesh.geometry
   if(--geo.userData.users===0){models.delete(geo.userData.key);geo.dispose()}
 }
 sk.dispose();material.map.dispose();material.dispose()
}}
}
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
