(()=>{
  const $=id=>document.getElementById(id), cv=$('map'),ctx=cv.getContext('2d');
  const host=window.parent===window?window.opener:window.parent;
  const feed=host?.tacticsTV;
  if(!feed){$('notice').textContent='교사 화면에서 중계 모드를 열어 주세요.';return}
  const ceremony=Ceremony(feed);
  const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
  const fmt=t=>[Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
  const phases={lobby:'입장 중',strategy:'작전 회의',play:'경기 중',ended:'경기 종료'};
  const sides=['파랑','빨강'];
  let auto=true,three=false,view,failed=false,loading=false,prev,prevCards,prevStats,cam,sm=Render.Smoother(),frozen;
  let looks={},numbers={},last=0,shot=null;
  function fallback(){
    failed=true;three=false;view?.show(false);$('mode').disabled=true;text('mode','2D · 3D 사용 불가');
  }
  $('mode').onclick=async()=>{
    if(loading||failed)return;
    if(!view){
      loading=true;text('mode','3D 준비 중');
      try{
        view=await View3D.create($('field'));
        view.canvas.addEventListener('webglcontextlost',fallback);
      }catch{fallback();return}finally{loading=false}
    }
    three=!three;view.show(three);text('mode',three?'2D 지도':'3D 항공');
  };
  $('auto').onclick=()=>{
    auto=!auto;$('auto').setAttribute('aria-pressed',String(auto));text('auto',auto?'자동 확대 켜짐':'자동 확대 꺼짐');
  };
  $('delay').value=feed.delay();
  $('delay').onchange=()=>{feed.setDelay(Number($('delay').value));prev=null;cam=null;shot=null;sm=Render.Smoother()};
  $('pause').onclick=()=>feed.pause();
  $('exit').onclick=()=>feed.close();
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{text('full','브라우저 F11')}
  };
  document.onfullscreenchange=()=>text('full',document.fullscreenElement?'축소 F':'전체화면 F');
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
    const id={KeyB:'exit',Escape:'exit',KeyF:'full',KeyP:'pause',KeyV:'mode',KeyA:'auto'}[e.code];
    if(id){e.preventDefault();$(id).click()}
  });
  const node=(tag,str,cls='')=>{const n=document.createElement(tag);n.textContent=str;n.className=cls;return n};
  function panel(f){
    const {room:r,stats,finalCards}=f, ended=r.phase==='ended', lobby=r.phase==='lobby';
    const rows=r.result?.rows||[],score=p=>lobby?0:stats?.catches[p.id]||0;
    const players=r.players.filter(p=>p.team<2);
    looks={};numbers={};
    r.players.forEach((p,i)=>{looks[p.id]=p.look;numbers[p.id]=i});
    for(const t of [0,1]){
      const list=players.filter(p=>p.team===t),alive=list.filter(p=>lobby||p.alive).length;
      text('score'+t,alive+' / '+list.length);
      text('title'+t,(lobby?'참가 ': '생존 ')+alive+'명  ·  '+(r.wins?.[t]||0)+'승');
      const box=$('team'+t);box.replaceChildren();
      for(const p of list){
        const out=!lobby&&!p.alive;
        const row=node('div','','player'+(out?' out':''));
        const name=node('span',p.name);name.title=p.name;
        row.style.fontSize='min(1.4vw,'+Math.min(2.6,47/list.length)+'vh)';
        const card=ended&&finalCards?.[p.id];
        row.append(name,node('small',card?Rules.cardName(card):out?'아웃':score(p)?score(p)+'잡기':''));
        box.append(row);
      }
    }
    text('venue',Maps.MAPS[r.settings.mapId].name+' · '+(lobby?0:stats?.fights||0)+'번 대결');
    const top=players.filter(score).sort((a,b)=>score(b)-score(a)).slice(0,3);
    text('leaders',top.length?'잡기  '+top.map(p=>p.name+' '+score(p)).join('  ·  '):'양 팀 참가자 '+players.length+'명');
    const awards=$('awards');awards.hidden=!ended;awards.replaceChildren();
    if(ended){
      const winners=rows.filter(p=>p.catches>0&&p.score===rows[0]?.score);
      const max=Math.max(0,...rows.map(p=>p.catches));
      const names=a=>a.map(p=>p.name).join(' · ');
      awards.append(node('h2',r.winner==null?'무승부':sides[r.winner]+' 팀 승리'),node('div',r.result?.reason||''));
      if(winners.length)awards.append(node('div','MVP   '+names(winners)));
      if(max)awards.append(node('div','최다 잡기   '+names(rows.filter(p=>p.catches===max))+'  ('+max+'회)'));
      if(stats?.first)awards.append(node('div','첫 잡기   '+stats.first));
      const kings=players.filter(p=>finalCards?.[p.id]?.type==='king');
      if(kings.length)awards.append(node('div',kings.map(p=>sides[p.team]+' 팀 왕   '+p.name).join('     /     ')));
      awards.append(node('div','끝까지 생존   '+(names(rows.filter(p=>p.alive))||'없음')));
    }
  }
  function paint(f,dt){
    const {room:r,state:s,highlight:h,stats}=f;
    const live=['play','strategy'].includes(r.phase);
    if(prev!==r||prevCards!==f.finalCards||prevStats!==stats){
      if(prev?.phase!==r.phase||prev?.settings.mapId!==r.settings.mapId||prev?.settings.mapSize!==r.settings.mapSize){cam=null;shot=null;sm=Render.Smoother()}
      panel(f);prev=r;prevCards=f.finalCards;prevStats=stats;
    }
    const sec=s?.timeLeft??0;
    text('phase',(r.round+(r.phase==='ended'?0:1))+'경기 · '+phases[r.phase]);
    text('time',live&&s?fmt(sec):r.phase==='ended'?'종료':'--:--');
    document.body.classList.toggle('rush',r.phase==='play'&&sec<=30);
    text('tag',feed.delay()?feed.delay()+'초 지연':'실시간');
    if(r.phase==='ended'){$('focus').hidden=true;text('news','경기 종료  ·  양 팀 카드 공개');return}
    const map=Maps.buildMap(r.settings.mapId,r.settings.mapSize);
    const players=live&&s?sm.update(s.players).filter(p=>p.a):Render.lobbyPositions(map,r.players.filter(p=>p.team<2));
    const age=h?(feed.clock()-h.at)/1000:Infinity;
    const recent=r.phase==='play'&&age>=0&&age<4.2&&Number.isFinite(h.x);
    // 대결이 몰려도 카메라는 한 장면을 유지하고, 문자 중계만 바로 갱신한다.
    const clock=feed.clock();
    if(recent && (!shot || h.at-shot.at>=4400))shot=h;
    const zooming=auto&&r.phase==='play'&&shot&&clock-shot.at<3100;
    const flash=recent&&h.outs.length;
    const streak=h&&stats?.catches[h.scorer];
    const lead=flash?(stats?.fights===1?'첫 대결  ·  ':streak>=2? (h.a===h.outs[0]?h.d:h.a)+' '+streak+'번째 잡기  ·  ':'')+h.outs.join(' · ')+' 아웃':'';
    const solo=s?.alive?.findIndex(n=>n===1);
    text('news',recent?(lead||h.a+' · '+h.d+' 대결'):r.phase==='lobby'?'선수 입장 중  ·  잠시 후 경기가 시작됩니다':r.phase==='strategy'?'작전 회의 중  ·  두 팀의 전략은 무엇일까요?':sec<=30?'마지막 '+sec+'초!  끝까지 집중하세요':solo>=0?sides[solo]+' 팀, 마지막 한 명이 남았습니다!':s?.zone?'경기장 축소 중  ·  안전 구역을 확인하세요':s?.alive[0]===s?.alive[1]?'양 팀 생존 인원이 같습니다':'추격전 진행 중  ·  생존 인원을 확인하세요');
    const spotlight=zooming?shot:recent?h:null;
    $('focus').hidden=!spotlight;
    if(spotlight)text('focus',spotlight.a+'  VS  '+spotlight.d);
    const cx=map.W/2,cy=map.H/2;
    if(!cam)cam={x:cx,y:cy,zoom:1};
    const k=1-Math.exp(-dt*(zooming?4:3));
    cam.zoom+=((zooming?2.35:1)-cam.zoom)*k;
    cam.x+=((zooming?shot.x:cx)-cam.x)*k;cam.y+=((zooming?shot.y:cy)-cam.y)*k;
    const w=cv.parentElement.clientWidth,H=cv.parentElement.clientHeight;
    if(!w||!H)return;
    if(cv.width!==w||cv.height!==H){cv.width=w;cv.height=H}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,H);
    const scale=Math.min(w/map.W,H/map.H)*cam.zoom;
    const offset=(size,span,pos)=>span<=size?(size-span)/2:Math.max(size-span,Math.min(0,size/2-pos*scale));
    const tx=offset(w,map.W*scale,cam.x),ty=offset(H,map.H*scale,cam.y);
    if(three)try{
      view.place(cv,w,H);view.render({map,players,looks,numbers,air:cam,state:live?s:null,mode:'air',myTeam:2});
    }catch{fallback()}
    if(!three){
      ctx.save();ctx.setTransform(scale,0,0,scale,tx,ty);
      Render.drawMap(ctx,map);if(live&&s)Render.drawArena(ctx,map,s);ctx.restore();
    }
    const xy=(p,z=0)=>three?view.screenPoint(p.x,p.y,z):[tx+p.x*scale,ty+p.y*scale];
    if(spotlight){
      const [x,y]=xy(spotlight);
      ctx.strokeStyle='#ffda62';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,18+22*(age%1),0,Math.PI*2);ctx.stroke();
    }
    const font=Math.max(11,Math.min(18,H*.03));
    ctx.font='bold '+font+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const occupied=[];
    for(const p of players){
      const [x,y]=xy(p,three?75:0);
      if(x<0||x>w||y<0||y>H)continue;
      const color=p.t?'#bc293d':'#1458bb';
      ctx.fillStyle=color;ctx.strokeStyle='white';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,three?4:7,0,Math.PI*2);ctx.fill();ctx.stroke();
      const width=ctx.measureText(p.n).width+12,height=font+6;
      const left=Math.max(0,Math.min(w-width,x-width/2));
      let top=y-height-9;
      for(const d of [-1,0,-2,1,-3,2]){
        const v=y+d*height+(d<0?-9:9);
        if(v<0||v+height>H||occupied.some(b=>left<b.r&&left+width>b.l&&Math.abs(v-b.t)<height))continue;
        top=v;break;
      }
      occupied.push({l:left,r:left+width,t:top});
      ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(left,top,width,height,5);ctx.fill();
      ctx.fillStyle='white';ctx.fillText(p.n,left+width/2,top+height/2);
    }
  }
  function loop(t){
    requestAnimationFrame(loop);
    if(t-last<28)return;
    const dt=Math.min(.1,(t-last)/1000);last=t;
    const gone=host.closed||host.tacticsTV!==feed;
    const f=gone?null:feed.read();
    $('pause').disabled=!f||!['play','strategy'].includes(f.room.phase)||feed.offline();
    const msg=gone?'교사 화면에서 다시 열어 주세요':feed.offline()?'연결 복구 중':!f?'중계 준비 중 · '+feed.delay()+'초 지연':f.room.paused?'일시정지':'';
    $('notice').hidden=!msg;text('notice',msg);
    document.body.classList.toggle('waiting',!f||feed.offline());
    if(!f||feed.offline()){ceremony.sync(null);cv.style.visibility='hidden';return}
    ceremony.sync(f.room);
    cv.style.visibility='';
    if(f.room.paused&&frozen===f)return;
    frozen=f.room.paused?f:null;
    paint(f,dt);
    if(ceremony.paint())text('news',f.room.winner==null?'두 팀 모두에게 박수를 보내 주세요!':'승리팀 전원에게 박수를 보내 주세요!');
  }
  requestAnimationFrame(loop);
})();
