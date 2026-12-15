(() => {
 const button=document.getElementById('sfx')
 let ctx,master,buf,prev,dist=0,side=1,last=0,on=localStorage.getItem('tactics:fx')!=='0'
 function label(){button.textContent=on?'🔊 효과음':'🔇 효과음';button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on))}
 function start(){
  if(!on||!window.AudioContext)return
  if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=.52;master.connect(ctx.destination)
   buf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);let d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 for(let event of ['keydown','pointerdown'])window.addEventListener(event,start,true)
 button.onclick=()=>{on=!on;localStorage.setItem('tactics:fx',on?'1':'0');label();if(on)start();if(master)master.gain.value=on?.52:0;button.blur()}
 label()
 const profiles={
  playground:[98,1250,.115,.38],forest:[85,3300,.185,.32],school:[163,950,.075,.20],
  gym:[137,580,.11,.27],soccer:[80,2250,.135,.24],volleyball:[158,1850,.08,.24]
 }
 function step(id,strong,run){
  if(!on||!ctx||ctx.state!=='running'||document.hidden)return
  let [freq,grain,len,gain]=profiles[id]||profiles.playground
  let t=ctx.currentTime,level=strong?1.4:run?1:.72
  let pan=ctx.createStereoPanner();pan.pan.value=(side*=-1)*.16;pan.connect(master)
  function note(f,vol,d,delay,noise,end){
   let a=t+delay,g=ctx.createGain(),o
   g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(vol*level,a+.005);g.gain.exponentialRampToValueAtTime(.0001,a+d);g.connect(pan)
   if(noise){o=ctx.createBufferSource();o.buffer=buf;let b=ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=.84;o.connect(b);b.connect(g);o.start(a,Math.random()*.6)}
   else{o=ctx.createOscillator();o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(end||f*.54,a+d);o.connect(g);o.start(a)}
   o.stop(a+d+.01)
  }
  note(freq*(.94+Math.random()*.12),.24,.108,0,false)
  note(grain*(.83+Math.random()*.32),gain,len,.012,true)
  if(id==='playground'||id==='forest'||id==='soccer')for(let i=0;i<(id==='forest'?6:3);i++)note(grain*(.7+Math.random()),gain*.38,.038+i*.009,.023+i*.013,true)
  else{note(freq*1.74,.065,.125,.065,false);if(run&&id!=='school'&&(strong||Math.random()<.15))note(710,.034,.076,.03,false,1170)}
 }
 document.addEventListener('visibilitychange',()=>{prev=null;if(master)master.gain.value=document.hidden||!on?0:.52})
 window.Footsteps={update(id,phase,p){
  if(phase!=='play'||!p?.a||!on||document.hidden){prev=null;dist=0;return}
  let now=performance.now(),a=prev;prev={x:p.x,y:p.y,j:p.j,t:now}
  if(!a||now-a.t>180)return
  let d=Math.hypot(p.x-a.x,p.y-a.y)
  if(p.j||d>45){dist=0;return}
  let run=d*1000/Math.max(1,now-a.t)>182
  dist+=d
  if(a.j||(dist>=54&&now-last>155)){step(id,a.j,run);last=now;dist=0}
 }}
})()
