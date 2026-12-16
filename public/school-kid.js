import * as T from '/vendor/three.module.js'
const group=(parent,x=0,y=0,z=0)=>{let g=new T.Bone;parent.add(g);g.position.set(x,y,z);return g}
const oval=new T.SphereGeometry(1,18,12),tiny=new T.SphereGeometry(1,10,7),mid=new T.SphereGeometry(1,14,10)
const palette=Object.fromEntries(Looks.PARTS.map(p=>[p.key,p.colors]))
export function runner(index,team,input,v=0){
const L=Looks.clean(input),girl=Looks.female(L),red=team===1
const {hair:style,hat,top,acc,mood,cheek,pants,shoes}=L
const pick=k=>palette[k][L[k]],trim=pick('outfit'),accent=pick('accent'),iris=pick('eye')
const cap=[1,2,5,13,14,17].includes(hat)

const root=new T.Group,body=group(root,0,1.13),head=group(body,0,1.28,.02),limbs=[],eyes=[],ties=[]
const hair=pick('hairColor'),hair2=new T.Color(hair).lerp(new T.Color('#fff0cf'),.039),skin=pick('skin'),blush='#f97f76',ink='#38252c',blue=team===2?'#517282':red?'#ed4843':'#2466df',dark=red?'#b32436':'#184297',shorts=top===5?'#f4eee6':top===4?trim:pants===4?'#285890':'#233351',cream='#fff9ec',gold=accent
const mats=new Map
function add(g,geo,color,x,y,z){
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.76}))
 const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);g.add(m);return m
}
function ball(g,color,x,y,z,w,h=w,d=w){const m=add(g,Math.max(w,h,d)<.12?tiny:Math.max(w,h,d)<.31?mid:oval,color,x,y,z);m.scale.set(w,h,d);return m}
function band(g,c,x,y,z,r,bot,h,d=1){
 const m=add(g,new T.CylinderGeometry(r,bot,h,14),c,x,y,z);m.scale.z=d;return m
}
function line(g,c,r,...pts){return add(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a))),8,r,6,false),c,0,0,0)}
// Soft, rounded cheek silhouette
const [fw,fh,jaw]=[[1,1,0],[1.08,.94,.02],[.94,1.04,-.09],[1.03,1,.115],[1.02,.97,.155],[.94,1.09,-.03],[1,1,-.18],[1.049,.99,.125]][L.face]
const H=[1.05,.76,.52][v],Y=[1,1.18,1.37][v],W=[1,.93,.84][v],legs=[1,1.22,1.54][v],baseY=1.075*legs
head.scale.set(H*fw,H*fh,H)
head.position.y=.71*Y+H*.548+[0,.032,.073][v]
let face=new T.SphereGeometry(1,36,24),p=face.attributes.position
for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i)
p.setX(i,x*(1+(.11+jaw-v*.091)*Math.max(0,-y)+.074*Math.exp(-((y+.42)**2)/.105)))
if(z>0)p.setZ(i,z+v*(.046*Math.exp(-((y+.62)**2)/.065)*Math.exp(-x*x*8)+.042*Math.exp(-((y+.21)**2)/.052-x*x*85)-.017*Math.exp(-((y+.1)**2)/.02-((Math.abs(x)-.37)**2)/.02)))
}
face.computeVertexNormals();const skinMesh=add(head,face,skin,0,0,0).scale.set(.608,.606,.564)
ball(head,hair,0,.096,-.123,.654,.647,.562)
if(style!==10)ball(head,hair,0,.335,.001,.646,style===4?.32:.438,.585)
for(const s of [-1,1]){
 ball(head,skin,s*.596,-.095,0,.109,.134,.088)
 ball(head,'#ed8e70',s*.631,-.092,.064,.055,.08,.026)
let eye=group(head,s*[.229,.226,.209][v],[-.082,-.084,-.072][v],[.534,.531,.531][v]);eye.rotation.y=s*.35;eyes.push(eye)
 if(mood===5||mood===8||mood===2&&s===1){
   line(eye,ink,.019,[-.076,-.017,.026],[0,.037,.045],[.076,-.017,.026])
 }else{
 if(mood===9)eye.scale.y=.46
 if(mood===3)eye.scale.set(1.18,1.22,1)
const ew=[.077,.112,.103][v],eh=[.1,.092,.056][v],ir=[.066,.076,.048][v]
ball(eye,ink,0,.012,0,ew+.002,eh+.002,.033)
ball(eye,'#fff8ed',0,-.003,.008,ew,eh,.038)
line(eye,ink,v===2?.007:.011,[-ew,0,.012],[-ew*.55,eh*.81,.022],[0,eh,.024],[ew*.6,eh*.84,.02],[ew,.01,.01])
ball(eye,'#331e19',-s*.009,.003,.03,ir,ir*1.09,.023)
ball(eye,iris,-s*.009,-ir*.19,.041,ir*.85,ir*.84,.018)
ball(eye,'#23171b',-s*.009,.011,.053,ir*.69,ir*.77,.014)
ball(eye,'#fff',-.026,.026,.066,v===2?.009:.017)
ball(eye,cream,.012,-.019,.062,.007)

 if(girl)line(eye,ink,.012,[s*.023,.069,.019],[s*.057,.065,.016],[s*.087,.084,.011])
 }
line(head,hair,.016,[s*.131,mood===4?.035:.08,.56],[s*.224,.112,.528],[s*.305,.089,.491])
 const patch=group(head,s*.342,-.196,.459);patch.rotation.y=s*.56;patch.rotation.x=.3
if(cheek<=1)ball(patch,'#ff9a89',0,0,0,cheek?.106:.076,cheek?.048:.029,.018)
 if(cheek===2)for(const [x,y] of [[-.05,0],[0,.023],[.049,-.014]])ball(patch,'#96462c',x,y,.014,.014)
 if(cheek===3)for(let j=0;j<2;j++)ball(patch,j?cream:blue,0,-j*.038,.017,.095,.016,.01)
 if(cheek===4)heart(patch,0,0,.016,.062,'#fa3964')
 if(cheek===5)star(patch,0,0,.022,.084,'#ffbd15')
 if(cheek===6&&s===1){ball(patch,'#f3994c',0,0,.016,.111,.043,.02).rotation.z=.32;ball(patch,cream,0,0,.036,.034,.032,.008)}
 if(cheek===7)ball(patch,'#aa5348',-s*.08,-.072,.023,.019,.024,.009)
 if(style!==4)ball(head,hair,s*.542,.12,.223,.08,.247,.123).rotation.z=s*.22
 if(style===3){ const tie=group(head,s*.559,.01,-.225);ties.push(tie)
 ball(tie,gold,s*.064,0,0,.128)
 ball(tie,hair,s*.14,-.2,-.012,.193,.274,.21).rotation.z=s*.36
 ball(tie,hair2,s*.177,-.35,.016,.145,.173,.164).rotation.z=-s*.45
 }
}
ball(head,skin,0,-.186,.535+v*.019,.043,.035+v*.007,.039+v*.008)
if(v===2){for(let s of [-1,1])ball(head,'#ae624e',.025*s,-.215,.605,.01,.006,.009)}
if([1,3,6,8].includes(mood)){
 ball(head,'#7b2837',0,-.283,.518,mood===3?.053:.109,.066,.027)
 if(mood===6)ball(head,'#ff6f86',0,-.356,.533,.073,.064,.025)
 if(mood!==3)ball(head,mood===1?cream:'#ff7484',0,mood===1?-.257:-.315,.54,.072,mood===1?.016:.033,.014)
}else if(mood===4||mood===7){
 line(head,ink,.014,[-.069,-.298,.508],[0,-.272,.534],[.07,mood===7?-.305:-.269,.53])
}else {
let z=.5+v*.023
line(head,'#8a3c38',.012,[-.106,-.277,z+.008],[-.05,-.305,z],[0,-.309,z],[.05,-.305,z],[.106,-.277,z+.008])
if(v)ball(head,'#e18171',0,-.318,z-.003,.065,.014,.011)
}
if(style===10){
 // A swept 7:3 part. The hairline follows the forehead, with a notch
 // above the right eyebrow and a deeper wave over the opposite temple.
 const v=[],tri=[],cols=64,rows=14
 const gauss=x=>Math.exp(-x*x)
 for(let j=0;j<=rows;j++){
  const t=j/rows
  for(let i=0;i<=cols;i++){
   const theta=(i/cols*2-1)*Math.PI
   const edge=.16+.278*gauss((theta-.34)/.37)+.084*gauss((theta+.1)/.44)-.37*Math.min(1,Math.max(0,(Math.abs(theta)-.94)/.81))
   const q=Math.acos((edge-.14)/.65)*t
   const seam=.34+.23*(1-t)
   const w=theta-seam
   const volume=Math.sin(q)*(.035*gauss((w+.74)/.67)-.065*gauss(w/.082))
   const r=Math.sin(q)*(.656+volume)
   v.push(r*Math.sin(theta),.14+(.65+volume)*Math.cos(q),r*Math.cos(theta)-.035)
   const k=j*(cols+1)+i
   if(i&&j)tri.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(tri);geo.computeVertexNormals()
 add(head,geo,hair,0,0,0)
 // Tapered locks curve around the skull. Width and thickness vary separately.
 function sweep(color,width,depth,...path){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
  const xyz=[],indices=[]
  for(let j=0;j<=16;j++){
   const u=j/16,p=curve.getPoint(u),d=curve.getTangent(u)
   const side=new T.Vector3(-d.y,d.x,0).normalize()
   const normal=new T.Vector3().crossVectors(d,side).normalize()
   const f=.045+.955*Math.pow(Math.sin(Math.PI*u),.57)
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5,k=j*10+i,l=j*10+(i+1)%10
    const pt=p.clone().addScaledVector(side,width*f*Math.cos(a)).addScaledVector(normal,depth*f*Math.sin(a))
    xyz.push(pt.x,pt.y,pt.z)
    if(j)indices.push(k-10,l-10,k,k,l-10,l)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(indices);g.computeVertexNormals()
  add(head,g,color,0,0,0)
 }
 const sheen=new T.Color(hair).lerp(new T.Color('#ffe0b4'),.019)
 sweep(hair,.155,.102,[.19,.498,.393],[.033,.425,.54],[-.218,.322,.539],[-.45,.231,.4],[-.566,.122,.262])
 sweep(sheen,.122,.081,[.193,.503,.403],[-.058,.534,.509],[-.342,.436,.45],[-.546,.299,.285],[-.62,.155,.132])
 sweep(hair,.117,.106,[.207,.461,.411],[.345,.342,.489],[.497,.236,.356],[.58,.092,.213])
 sweep(sheen,.091,.082,[.226,.472,.396],[.404,.415,.404],[.57,.278,.247],[.61,.177,.131])
for(let j=0;j<7+v*5;j++){
let k=j/(7+v*5),color=new T.Color(hair).lerp(new T.Color('#e39651'),.036+.046*(j%3))
sweep(color,.009,.008,[.185,.475+.053*k,.432],[.032-.05*k,.34+.18*k,.655-.05*k],[-.226,.239+.166*k,.653-.088*k],[-.45,.161+.141*k,.493-.055*k],[-.556,.115+.072*k,.28])
}
for(let j=0;j<6;j++)sweep(new T.Color(hair).multiplyScalar(1.3+j*.12),.008,.006,[.211,.469,.415],[.348,.295+j*.024,.585-j*.018],[.493,.177+j*.027,.427-j*.019],[.575,.085+j*.017,.239])

}

else if(style!==4)for(let i=-2;i<=2;i++){
 let x=i*.193,cur=Math.abs(i),off=style===1?.088:girl?.02:.055
 let b=ball(head,i%2?hair:hair2,x,.355+cur*.019,.482-cur*cur*.03,.16,.222+off,.111)
 b.rotation.z=style===7?0:girl?(i<0?-.5:.48):-.48
 b.rotation.y=x*.98
}
if(!cap&&![4,6,10,12].includes(style)){ball(head,hair2,.081,.723,-.022,.061,.16,.057).rotation.z=-.86
ball(head,hair,-.034,.71,-.018,.048,.123,.045).rotation.z=.72}
if(girl&&!hat&&style!==10&&style!==4){for(let i=0;i<2;i++)ball(head,i?cream:gold,.454,.274+i*.07,.436,.098,.022,.025).rotation.z=-.43}


function heart(g,x,y,z,size,c){
 for(const s of [-1,1])ball(g,c,x+s*size*.37,y,z,size*.6,size,size*.27).rotation.z=-s*.61
}
function star(g,x,y,z,size,c){
 for(let j=0;j<5;j++){
 let a=j*2*Math.PI/5
 ball(g,c,x+size*.4*Math.sin(a),y+size*.4*Math.cos(a),z,size*.272,size*.64,size*.164).rotation.z=-a
 }
}
function hoop(g,c,x,y,z,r,w){return add(g,new T.TorusGeometry(r,w,6,24),c,x,y,z)}
function spike(g,c,x,y,z,r,h){return add(g,new T.ConeGeometry(r,h,12),c,x,y,z)}
function bow(g,x,y,z,r,col){
 for(let s of [-1,1])ball(g,col,x+s*r*.76,y,z,r*.75,r*.77,r*.38).rotation.z=-s*.34
 ball(g,cream,x,y,z+.036,r*.39)
}
const brown='#a3592e',rose='#ff5f82',leaf='#69c637'
if(style===1)for(let i=-2;i<=2;i++)ball(head,i%2?hair:hair2,i*.18,.55-Math.abs(i)*.048,.29,.195,.219,.215)
if(style===2||style===7){
 const long=style===2
 ball(head,hair,0,long?-.307:-.079,-.389,.603,long?.77:.49,.287)
 for(const s of [-1,1])ball(head,hair,s*.527,long?-.255:-.129,-.012,.14,long?.574:.35,.292)
}
if(style===5&&!cap)for(let i=-2;i<=2;i++)spike(head,hair,i*.198,.687-Math.abs(i)*.062,.071,.203,.483).rotation.z=-i*.28
if(style===6){
 const tie=group(head,.06,cap?.17:.574,-.488);ties.push(tie)
 ball(tie,accent,0,0,0,.175)
 ball(tie,hair,.213,.012,-.175,.292,.233,.266).rotation.z=-.3
 ball(tie,hair,.394,-.242,-.25,.219,.414,.216).rotation.z=.43
 ball(tie,hair2,.526,-.508,-.233,.147,.253,.165).rotation.z=.58
}
if(style===12){
 const knot=group(head,0,cap?.238:.779,cap?-.615:-.185)
 ball(knot,accent,0,0,0,.227,.078,.222)
 ball(knot,hair,0,.151,0,.273,.22,.259)
 ball(knot,hair2,.055,.196,.023,.176,.164,.232)
}
if(style===8&&!cap)for(let s of [-1,1]){
 ball(head,accent,s*.483,.418,-.148,.218);ball(head,hair,s*.562,.539,-.155,.247)
}
if(style===9&&!cap)for(let i=0;i<12;i++){
 let a=i*Math.PI/6;ball(head,i%2?hair:hair2,.506*Math.cos(a),.413,.432*Math.sin(a),.196)
}
if(style===11)for(let s of [-1,1]){
 let plait=group(head,s*.556,-.117,-.185);ties.push(plait)
 for(let j=0;j<5;j++)ball(plait,hair,(j%2)*s*.057,-.128*j,0,.132-j*.009)
 ball(plait,accent,0,-.622,0,.098,.063,.109)
}
if([1,2,5,13,14,17].includes(hat)){
 const col=hat===5?'#ffcf71':hat===14?leaf:accent
 ball(head,col,0,.52,-.007,.711,.412,.698)
 band(head,hat===5?rose:col,0,.404,-.005,.726,.729,.16,1)
 if(hat===1||hat===17){ball(head,col,0,.349,.517,.573,.046,.404);star(head,0,.553,.665,.106,blue)}
 if(hat===2){ball(head,cream,0,.925,0,.134);band(head,cream,0,.418,0,.733,.737,.064)}
 if(hat===5)ball(head,col,0,.343,0,.918,.048,.905)
 if(hat===13){ball(head,col,.12,.667,0,.638,.245,.63).rotation.z=.21;ball(head,brown,.07,.887,0,.067)}
 if(hat===14){
   for(let i=-1;i<=2;i++)spike(head,gold,0,.926-.041*i*i,-i*.185,.121,.263)
   for(let s of [-1,1]){ball(head,cream,s*.219,.623,.6,.088);ball(head,ink,s*.219,.615,.673,.039)}
 }
 if(hat===17){band(head,dark,0,.951,0,.025,.025,.17);ball(head,rose,0,1.047,0,.395,.028,.084);ball(head,blue,0,1.047,0,.082,.028,.398);ball(head,cream,0,1.076,0,.057)}
}
if(hat===3)band(head,accent,0,.261,0,.672,.671,.117,.956)
if(hat===4)line(head,ink,.043,[-.693,0,0],[-.56,.534,0],[0,.794,0],[.56,.534,0],[.693,0,0])
if(hat===8){
 band(head,'#ffc72e',0,.764,0,.354,.315,.175)
 for(let i=0;i<7;i++){const a=i*6.283/7;spike(head,'#ffd13c',.303*Math.sin(a),.898,.303*Math.cos(a),.112,.207)}
 ball(head,rose,0,.775,.351,.058)
}
if(hat===10)hoop(head,'#ffdc42',0,.981,0,.381,.041).rotation.x=Math.PI/2
if(hat===11)band(head,leaf,0,.9,0,.026,.033,.344)
if(hat===12){
 for(let i=0;i<6;i++)ball(head,cream,.43+.111*Math.sin(i*1.047),.37+.111*Math.cos(i*1.047),.459,.078)
 ball(head,'#ffb719',.43,.37,.533,.076)
}
if(hat===15)bow(head,.272,.738,.195,.211,accent)
if(hat===16)hoop(head,accent,0,.076,-.036,.675,.028)
for(const s of [-1,1]){
 if(hat===4){ball(head,accent,s*.698,-.014,0,.123,.214,.209);ball(head,cream,s*.803,-.014,0,.032,.118,.119)}
 if(hat===6){for(const j of [0,1])spike(head,j?blush:hair,s*.421,.686,j?.288:.18,j?.114:.195,j?.299:.453).rotation.z=-s*.349}
 if(hat===7)for(const j of [0,1])ball(head,j?blush:cream,s*.284,.873,.105+j*.083,j?.058:.109,j?.209:.301,.066).rotation.z=-s*.204
 if(hat===9){ball(head,brown,s*.447,.615,.11,.181);ball(head,'#ffc990',s*.447,.615,.24,.113)}
 if(hat===11)ball(head,leaf,s*.108,1.039,0,.158,.069,.086).rotation.z=s*.5
 if(hat===16){band(head,ink,s*.318,.812,0,.013,.013,.309);star(head,s*.318,.972,0,.145,accent)}
 if([1,2,11,14].includes(acc)){
  const col=acc===14?accent:ink
  if(acc===11)heart(head,s*.243,-.079,.601,.149,rose)
  else {
   hoop(head,col,s*.239,-.082,.595,.16,acc===14?.031:.017)
   if(acc!==1)ball(head,acc===14?'#269bc5':'#23263a',s*.239,-.082,.59,.159,.163,.025)
   if(acc!==1)ball(head,cream,s*.239-.059,-.029,.617,.017,.043,.006).rotation.z=-.594
  }
  line(head,col,.015,[s*.388,-.079,.59],[s*.54,-.036,.387],[s*.623,-.013,0])
 }
 if(acc===6)for(let i=0;i<3;i++)ball(body,cream,s*(.574-i*.042),.434-i*.12,-.286,.36,.109,.073).rotation.z=s*(.711-i*.195)
 if(acc===10){ball(head,cream,s*.657,-.078,.128,.068);band(head,cream,s*.656,-.179,.142,.03,.03,.179)}
 if(acc===15){band(body,'#aebfd1',s*.398,.308,-.354,.098,.098,.437);ball(body,accent,s*.398,.556,-.354,.099);spike(body,'#ff9a20',s*.398,.039,-.354,.088,.198).rotation.z=Math.PI}
}
if([1,2,11,14].includes(acc))line(head,ink,.015,[-.077,-.077,.603],[0,-.048,.633],[.077,-.077,.603])
if(acc===3){const cape=band(body,accent,0,.122,-.408,.321,.592,.998,.164);cape.rotation.x=.34}
if(acc===4||acc===15){
 ball(body,accent,0,.325,-.304,.369,.431,.245);ball(body,dark,0,.197,-.493,.266,.156,.089)
 for(let s of [-1,1])line(body,accent,.042,[s*.264,.112,.212],[s*.259,.537,.236],[s*.228,.676,0],[s*.231,.573,-.248])
}
if(acc===5){band(body,accent,0,.645,0,.343,.374,.139,.94);ball(body,accent,-.204,.463,.287,.078,.22,.049).rotation.z=-.28}
if(acc===7)bow(body,0,.574,.314,.099,accent)
if(acc===8){spike(body,accent,0,.434,.319,.069,.374);ball(body,accent,0,.591,.317,.05)}
if(acc===9||acc===16){line(body,cream,.013,[-.21,.636,.177],[0,.347,.342],[.21,.636,.177]);if(acc===9)star(body,0,.353,.352,.106,gold)}
if(acc===12){line(body,accent,.041,[-.27,.594,.145],[0,.354,.317],[.326,.136,.238]);ball(body,accent,.296,.12,.193,.184,.138,.131)}
if(acc===16){ball(body,ink,0,.3,.336,.182,.121,.081);ball(body,cream,0,.3,.407,.082);ball(body,'#36527c',0,.3,.446,.057)}


ball(body,skin,0,.758,0,.133,.235,.131)
ball(body,blue,0,.388,0,.401,.35,.283)
band(body,blue,0,.298,0,.378,.414,.422,.73)
band(body,dark,0,.096,0,.416,.415,.061,.74)
band(body,trim,0,.134,0,.415,.413,.026,.74)
ball(body,cream,0,.682,0,.223,.069,.196)
ball(body,dark,0,.701,0,.18,.066,.171)
ball(body,shorts,0,.003,0,.393,.114,.251)

const badge=document.createElement('canvas');badge.width=256;badge.height=128
const ctx=badge.getContext('2d')
ctx.fillStyle=blue;ctx.fillRect(0,0,256,128)
ctx.fillStyle=trim;ctx.strokeStyle=trim;ctx.lineWidth=12
for(let i=0;i<256;i++){ctx.fillStyle='rgba(4,15,60,'+(.045+.04*Math.sin(i*.19)+.022*Math.cos(i*.53))+')';ctx.fillRect(i,0,1,128)}
for(let i=0;i<128;i+=4){ctx.fillStyle='#ffffff14';ctx.fillRect(0,i,256,1)}
for(let i of [0,128,256]){ctx.fillStyle=dark;ctx.fillRect(i-11,0,22,128);ctx.fillStyle=cream;ctx.fillRect(i-5,0,2,128);ctx.fillRect(i+3,0,2,128)}

function stroke(...points){ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.stroke()}
for(let x of [64,192]){
 ctx.save();ctx.translate(x,0)
 if(top===1)for(let y=12;y<128;y+=32)ctx.fillRect(-64,y,128,13)
 if(top===2){ctx.fillRect(-21,83,42,31);ctx.lineWidth=3;stroke([-12,0],[-12,47]);stroke([12,0],[12,47])}
 if(top===3)for(const s of [-1,1])ctx.fillRect(s*38-5,0,10,128)
 if(top===4){ctx.fillRect(-64,58,128,70);for(const s of [-1,1]){ctx.fillRect(s*20-5,0,10,78);ctx.fillStyle=gold;ctx.fillRect(s*20-3,56,6,10);ctx.fillStyle=trim}}
 if(top===5){stroke([-29,0],[0,69],[28,0]);ctx.fillStyle=ink;ctx.fillRect(-64,94,128,22)}
 if(top===6){ctx.globalAlpha=.65;for(let y=-64;y<128;y+=21){ctx.fillRect(y,0,7,128);ctx.fillRect(-64,y+64,128,8)}}
 if(top===7){ctx.lineWidth=22;stroke([-47,0],[41,133])}
 if(top===8||top===11){ctx.fillRect(-3,0,6,128);if(top===11)for(let y=13;y<128;y+=28){ctx.fillStyle=cream;ctx.fillRect(-2,y,4,9)}}
 if(top===9)for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(i*16,j*32+15,4,8,0,0,6.283);ctx.fill()}
 if(top===10){ctx.beginPath();for(let i=0;i<10;i++){let a=i*Math.PI/5,r=i%2?13:29;ctx.lineTo(r*Math.sin(a),59-1.85*r*Math.cos(a))}ctx.fill()}
 if(top===12){ctx.lineWidth=11;stroke([-34,0],[0,74],[34,0]);ctx.lineWidth=3;ctx.strokeStyle=cream;stroke([-43,0],[0,91],[43,0])}
 if(top===13)for(let j=0;j<4;j++){ctx.fillStyle=['#ff9a49','#ffea58','#3fe8ae',trim][j];ctx.fillRect(-64,28+16*j,128,16)}
 if(top===14){ctx.lineWidth=15;stroke([17,0],[-11,65],[11,65],[-14,130])}
 if(x===192||top===3||top===0){
 ctx.globalAlpha=1;ctx.scale(.57,1);ctx.font='900 78px Arial';ctx.textAlign='center';ctx.strokeStyle=dark;ctx.lineWidth=6;ctx.fillStyle=cream
 ctx.strokeText(String(1+index%99),0,89);ctx.fillText(String(1+index%99),0,89)
 }
 ctx.restore()
}
const tex=new T.CanvasTexture(badge);tex.colorSpace=T.SRGBColorSpace
const jersey=new T.Mesh(new T.CylinderGeometry(.393,.419,.438,24,1,true,-Math.PI/2),new T.MeshLambertMaterial({map:tex}))
jersey.scale.z=.756;jersey.position.y=.311;body.add(jersey)
if(top===2)ball(body,trim,0,.604,-.232,.409,.245,.183)
if(top===12)bow(body,0,.516,.302,.079,trim)

for(const s of [-1,1]){
 let arm=group(body,.372*s,.561,0),fore=group(arm,0,-.342,0)
 ball(arm,top===11?trim:blue,0,-.08,0,.146,.189,.169)
 band(arm,top===11?trim:blue,0,-.161,0,.145,.15,.143,1.11)
 band(arm,trim,0,-.215,0,.152,.153,.036,1.11)
 band(arm,gold,0,-.249,0,.153,.151,.032,1.11)
 ball(arm,skin,0,-.299,0,.093,.154,.1)
 ball(fore,skin,0,-.093,0,.094,.173,.101)
 if([2,5,8,11].includes(top)){
 band(arm,top===11?trim:blue,0,-.311,0,.136,.117,.157)
 band(fore,top===11?trim:blue,0,-.078,0,.121,.109,.214)
 }
 
 band(fore,cream,0,-.193,0,.103,.105,.071)
 ball(fore,skin,0,-.304,0,.109,.122,.123)
 ball(fore,skin,-s*.046,-.282,.086,.061,.067,.069)
 
 
 if(acc===13)for(let j=0;j<8;j++){
 const a=j*Math.PI/4
 ball(fore,j%2?accent:blue,.114*Math.cos(a),-.386,.114*Math.sin(a),.088,.175,.088).rotation.z=-.6*Math.cos(a)
 }
 let thigh=group(body,s*.19,0,0),shin=group(thigh,0,-.441,0)
 band(thigh,shorts,0,-.141,0,.19,.186,.31,1.21)
 band(thigh,blue,0,-.285,0,.187,.186,.044,1.21)
 ball(thigh,skin,0,-.37,0,.123,.205,.129)
 ball(shin,skin,0,-.055,0,.119,.162,.123)
 band(shin,cream,0,-.25,0,.12,.106,.253)
 band(shin,blue,0,-.154,0,.123,.123,.034)
 if([1,2,4,5].includes(pants)||top===5){
 const pc=pants===2?'#303349':shorts
 band(thigh,pc,0,-.377,0,.149,.146,.192)
 ball(shin,pc,0,-.046,0,.145,.147,.145)
 band(shin,pc,0,-.194,0,.145,.131,.341)
 if(pants===5)for(let j=0;j<3;j++)band(shin,trim,0,-.12-j*.081,0,.146,.145,.033)
 if(pants===1)band(shin,trim,0,-.339,0,.133,.134,.046)
 }
 if(pants===3)ball(thigh,trim,s*.17,-.155,0,.056,.099,.132)
 let shoe=group(shin,0,-.38,.034)
 ball(shoe,shoes===3?cream:shoes===4?trim:cream,0,-.087,.051,.156,.158,.241)
 ball(shoe,shoes===3?cream:blue,0,-.054,-.05,.155,.128,.155)
 ball(shoe,shoes===4?blue:shoes===5?accent:cream,0,-.123,.168,.158,.106,.169)
 ball(shoe,dark,0,-.195,.074,.169,.059,.27)
 ball(shoe,'#fffbef',0,-.169,.074,.173,.068,.273)
 ball(shoe,gold,s*.144,-.079,.013,.018,.036,.097).rotation.x=.33
for(let j=0;j<3;j++)line(shoe,blue,.01,[-.075,.031-j*.023,.107+j*.033],[0,.061-j*.024,.116+j*.034],[.075,.031-j*.023,.125+j*.033])
for(let j=0;j<3;j++)line(shoe,cream,.01,[s*.145,-.068,-.07+j*.04],[s*.16,-.086,-.04+j*.04],[s*.157,-.119,.01+j*.04])
if(v){for(let j=0;j<4;j++)ball(fore,skin,s*.024,-.379,-.071+j*.046,.063,.077-j*.007,.03)}

 if(shoes===1)band(shoe,blue,0,.049,-.044,.133,.16,.143)
 if(shoes===2)star(shoe,0,-.075,.333,.066,gold)
 if(shoes===3)ball(shoe,blue,0,-.061,.209,.162,.053,.083)
 if(shoes===4)for(let j=0;j<3;j++)ball(shoe,trim,s*.106,-.251,.182-j*.114,.031)
 if(shoes===5)for(let j=0;j<2;j++)for(const d of [-1,1])ball(shoe,ink,d*.11,-.214,.231-j*.304,.056,.072,.077)
 limbs.push({s,arm,fore,thigh,shin,shoe})
}
body.position.y=baseY
for(const q of body.children){
 if(q===head)continue
 if(q.isBone){
  const leg=q.position.y===0
  q.position.x*=W;q.position.y*=Y
  q.scale.set(W,leg?legs:Y*1.07,W)
 }else{q.position.y*=Y;q.scale.multiply(new T.Vector3(W,Y,W))}
}
for(const {s,arm,fore,thigh,shin,shoe} of limbs){
 band(shin,cream,0,-.367,.012,.113,.099,.22,1.03);shoe.scale.y=W/legs;shoe.position.y-=.237*(1-W/legs)
 line(thigh,cream,.012,[s*.189,-.02,.03],[s*.187,-.13,.03],[s*.184,-.29,.03])
}

// Bake the rigid pieces into one mesh. Every vertex follows its own joint;
// the shirt print is the only separate draw call on the model.
const joints=[],pieces=[]
root.updateMatrixWorld(true)
root.traverse(node=>{if(node.isBone)joints.push(node);if(node.isMesh&&node!==jersey)pieces.push(node)})
const pos=[],norm=[],col=[],ids=[],weights=[],idx=[],distant=[],tmp=new T.Vector3(),nm=new T.Matrix3()
for(const m of pieces){
 const geo=m.geometry,a=geo.attributes,c=m.material.color,bone=joints.indexOf(m.parent),offset=pos.length/3
 nm.getNormalMatrix(m.matrixWorld)
 for(let j=0;j<a.position.count;j++){
   tmp.fromBufferAttribute(a.position,j).applyMatrix4(m.matrixWorld);pos.push(tmp.x,tmp.y,tmp.z)
   tmp.fromBufferAttribute(a.normal,j).applyNormalMatrix(nm);norm.push(tmp.x,tmp.y,tmp.z)
   const shade=m===skinMesh?Math.max(0,Math.min(1,(a.position.getZ(j)-.4)*1.95))*Math.exp(-((Math.abs(a.position.getX(j))-.52)**2)/.057-((a.position.getY(j)+.34)**2)/.035):0
    const ao=m===skinMesh?1-.18*Math.max(0,(a.position.getY(j)-.04)*2):1
    col.push(c.r*ao,c.g*(1-shade*.39)*ao,c.b*(1-shade*.25)*ao);ids.push(bone,0,0,0);weights.push(1,0,0,0)
 }
 for(const j of geo.index.array)idx.push(j+offset)

 // At a distance use fewer latitude and longitude bands, keeping the same
 // joint bindings, clothing colours and accessory silhouettes.
 if(geo.type==="SphereGeometry"){
   const {widthSegments:w,heightSegments:h}=geo.parameters
   const [u,v]=geo===tiny?[5,3]:geo===mid?[6,4]:[9,6]
   const at=(i,j)=>offset+Math.round(j*h/v)*(w+1)+Math.round(i*w/u)
   for(let j=0;j<v;j++)for(let i=0;i<u;i++){
     const a=at(i+1,j),b=at(i,j),c=at(i,j+1),d=at(i+1,j+1)
     if(j>0)distant.push(a,b,d)
     if(j<v-1)distant.push(b,c,d)
   }
 }else for(const j of geo.index.array)distant.push(j+offset)
 m.removeFromParent()
 if(geo!==oval&&geo!==mid&&geo!==tiny)geo.dispose()
}
for(const m of mats.values())m.dispose()
const geo=new T.BufferGeometry()
for(const [key,values,n] of [['position',pos,3],['normal',norm,3],['color',col,3],['skinWeight',weights,4]])geo.setAttribute(key,new T.Float32BufferAttribute(values,n))
geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geo.setIndex(idx)
const reduced=new T.BufferGeometry()
for(const [key,attribute] of Object.entries(geo.attributes))reduced.setAttribute(key,attribute)
reduced.setIndex(distant)
const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.8}))
const sk=new T.Skeleton(joints)
root.add(mesh);mesh.bind(sk);mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.7,0),2.44)
root.scale.setScalar(60.45/(baseY+head.position.y+H*.8))
let clock=0,stridePhase=0,runBlend=0
return {model:root,show(t,speed){stridePhase=t*(speed===1?6.4:10.2);pose(t,speed===1?.5:speed===2?1:0,0,false)},update(dist,dt,near,alive,lift=0){
 mesh.geometry=near?geo:reduced
 clock+=dt
 const running=alive&&dist>.04&&dist<80
 runBlend+=((running?1:0)-runBlend)*Math.min(1,dt*15)
 if(running)stridePhase+=Math.min(dist,16)*.061
 pose(clock,runBlend,Math.min(1,Math.max(0,lift)/32),false)
},cheer(t){pose(t,0,0,true)},dispose(){sk.dispose();geo.dispose();reduced.dispose();mesh.material.dispose();tex.dispose();jersey.material.dispose();jersey.geometry.dispose()}}
function pose(t,run,jump,cheer){

 const stride=run*Math.sin(stridePhase),breathe=Math.sin(t*2.6)
 body.position.y=baseY+Math.abs(stride)*.099+breathe*.007
 body.rotation.x=run*.13;body.rotation.y=stride*.11
 head.rotation.y=-body.rotation.y*.88;head.rotation.x=-body.rotation.x*.84+breathe*.023
 for(let e of eyes)e.scale.y=(mood===9?.46:mood===3?1.22:1)*(1-.955*Math.exp(-1*((((t+.9)%3.5)-2.9)/.063)**2))
 ties.forEach((g,i)=>g.rotation.z=(i?1:-1)*(.06+.14*Math.abs(stride)+breathe*.065))
 for(let {s,arm,fore,thigh,shin,shoe} of limbs){
 let a=stride*s;arm.rotation.z=s*(cheer?2.54+.29*Math.sin(t*7):.147+jump*.72);arm.rotation.x=-a*.85-.08
 fore.rotation.x=- .09-1.12*run
 thigh.rotation.x=a*.83-(run*.38)-jump*(s===1?.73:.12)
 shin.rotation.x=.07+(run*(.24+.9*Math.max(0,-s*Math.cos(stridePhase))))+jump*.71
 shoe.rotation.x=-.07+(run*.15)
 }

}
}

