// 시상식은 중계 및 학생 화면에서 사용. WebGL이 없으면 같은 외형 설정으로 2D 캐릭터를 그린다.
function Ceremony(feed){
  const root=document.getElementById('ceremony'),canvas=document.getElementById('festival');
  const ctx=canvas.getContext('2d'),button=document.getElementById('replay');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fallback=false,start=0,key='',cast=[],show=null,winner=null,token=0,active=false;
  function stop(){
    if(!active)return;
    active=false;token++;root.hidden=true;show?.dispose();show=null;
    feed.stop();button.textContent='시상식 다시 보기';
  }
  function begin(){
    if(!cast.length)return;
    fallback=false;active=true;start=performance.now();root.hidden=false;button.textContent='기록 보기';
    const old=document.getElementById('victors'),fresh=document.createElement('canvas');
    fresh.id='victors';old.replaceWith(fresh);
    const ticket=++token;
    feed.celebrate();
    View3D.podium(fresh,cast).then(v=>{
      if(ticket!==token||fallback)v.dispose();else {show=v;start=performance.now()}
    }).catch(()=>{if(ticket===token){fresh.hidden=true;fallback=true;start=performance.now()}});
  }
  button.onclick=()=>active?stop():begin();
  function sync(room){
    const end=room?.phase==='ended';
    button.hidden=!end;
    if(!end){stop();key='';return}
    const id=room.round+'-'+room.winner;
    if(key===id)return;
    stop();key=id;winner=room.winner;
    const rows=room.result?.rows||[];
    cast=room.players.map((p,index)=>({...p,index,team:rows.find(r=>r.id===p.id)?.team??p.team}))
      .filter(p=>p.team<2&&(winner==null||p.team===winner));
    begin();
  }
  function fireworks(t,w,h){
    if(reduced)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let i=0;i<5;i++){
      const u=(t+i*.53)%2.6;
      const x=w*[.11,.88,.29,.72,.5][i],y=h*[.29,.25,.13,.14,.32][i];
      const color=['#ffae49','#60bafa','#ff739c','#a093ff','#ffdb76'][i];
      ctx.strokeStyle=color;ctx.lineWidth=1.8;
      if(u<.52){
        ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(x,y+h*(.52-u));ctx.lineTo(x,y+h*(.59-u));ctx.stroke();
        continue;
      }
      const a=u-.52;if(a>1.45)continue;
      ctx.globalAlpha=Math.pow(1-a/1.45,1.4);
      for(let j=0;j<56;j++){
        const theta=j*2.4+i,R=h*(.12+.14*((j*17)%31)/31),dx=R*Math.cos(theta),dy=R*Math.sin(theta);
        ctx.beginPath();
        for(const b of [Math.max(0,a-.055),a]){
          const distance=1-Math.exp(-2.5*b);
          ctx.lineTo(x+dx*distance,y+dy*distance+h*.13*b*b);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function paint(){
    if(!active)return false;
    if(!show&&!fallback&&performance.now()-start>3000){fallback=true;start=performance.now();document.getElementById('victors').hidden=true}
    const age=show||fallback?(performance.now()-start)/1000:0;
    if(age>=12){stop();return false}
    const t=reduced?.28:age;
    const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return true;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#070e29');g.addColorStop(.72,winner===1?'#6a193c':'#164683');g.addColorStop(1,'#070e23');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let i=0;i<115;i++){
      ctx.fillStyle=i%2?'#ffffff98':'#ffdf8990';
      ctx.fillRect((i*173.31)%w,((i*i*17.4)+t*13)%h,2,2);
    }
    fireworks(t,w,h);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='900 '+Math.min(h*.089,w*.065)+'px sans-serif';ctx.fillStyle='#ffdf86';
    ctx.shadowColor='#080f20';ctx.shadowBlur=10;
    ctx.fillText(winner==null?'무승부  ·  두 팀 모두 수고했어요!':(winner?'빨강':'파랑')+' 팀 승리!',w/2,h*.075,w*.88);
    ctx.shadowBlur=0;
    const n=cast.length;
    let rows=1,unit=0;
    for(let r=1;r<=Math.min(n,5);r++){
      const k=Math.min(w*.94/Math.ceil(n/r)/76,h*.84/r/122);
      if(k>unit){unit=k;rows=r}
    }
    const spots=[],pitch=h*.84/rows;
    for(let r=0;r<rows;r++){
      const first=Math.floor(n*r/rows),count=Math.floor(n*(r+1)/rows)-first;
      const step=Math.min(w*.94/count,unit*115),y=h*.135+pitch*(r+1)-unit*24;
      const x0=(w-count*step)/2;
      const base=ctx.createLinearGradient(0,y,0,y+unit*27);
      base.addColorStop(0,'#395278');base.addColorStop(1,'#101a37');
      ctx.fillStyle=base;ctx.fillRect(x0,y-3,step*count,unit*26);
      ctx.fillStyle='#ffde86';ctx.fillRect(x0,y-3,step*count,3);
      for(let j=0;j<count;j++){
        const i=first+j,p=cast[i],x=x0+step*(j+.5);
        const u=(t*(1.05+i%3*.08)+i*.37)%1;
        const lift=reduced?0:unit*11*Math.max(0,1-((u-.38)/.35)**2);
        spots.push({x,y:y-3,lift,unit});
        ctx.fillStyle='#03061888';ctx.beginPath();ctx.ellipse(x,y-4,unit*17,unit*3,0,0,Math.PI*2);ctx.fill();
        if(fallback)Render.drawCharacter(ctx,x,y-lift-unit*24,p.look,{team:p.team,scale:unit*1.35});
        ctx.fillStyle=p.team?'#902239':'#154baa';ctx.fillRect(x-step*.48,y+1,step*.96,unit*20);
        ctx.fillStyle='white';ctx.font='bold '+Math.min(unit*14,step*.25,26)+'px sans-serif';
        ctx.fillText(p.name,x,y+unit*11,step*.91);
      }
    }
    if(!show&&!fallback){ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 18px sans-serif';ctx.fillText('선수 입장 준비 중…',w/2,h*.56)}
    if(show)show.paint(w,h,spots,t);
    return true;
  }
  window.addEventListener('pagehide',stop);
  return {sync,paint};
}
