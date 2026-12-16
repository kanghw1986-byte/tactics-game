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
    frozen=null;three=!three;view.show(three);text('mode',three?'2D 지도':'3D 항공');
  };
  $('mode').onclick()
  let dragPoint=null
  const field=$('field')
  field.addEventListener('pointerdown',e=>{
    if(auto||!cam||cam.zoom<=1||e.button!==0||!fieldMap)return
    e.preventDefault();field.setPointerCapture(e.pointerId)
    dragPoint={id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  field.addEventListener('lostpointercapture',()=>dragPoint=null)
  field.addEventListener('pointermove',e=>{
    if(!dragPoint||e.pointerId!==dragPoint.id||auto||!cam||cam.zoom<=1)return
    const r=field.getBoundingClientRect(),map=fieldMap
    if(three){
      const ground=(x,y)=>view.groundOffset(map,cam.zoom,2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height)
      const a=ground(dragPoint.x,dragPoint.y),b=ground(e.clientX,e.clientY)
      cam.x=Math.max(0,Math.min(map.W,cam.x+a.x-b.x))
      cam.y=Math.max(0,Math.min(map.H,cam.y+a.z-b.z))
    }else{
      const scale=Math.min(r.width/map.W,r.height/map.H)*cam.zoom
      const shift=(pos,delta,size,span)=>{
        const half=Math.min(span/2,size/(2*scale))
        return Math.max(half,Math.min(span-half,pos+delta/scale))
      }
      cam.x=shift(cam.x,dragPoint.x-e.clientX,r.width,map.W)
      cam.y=shift(cam.y,dragPoint.y-e.clientY,r.height,map.H)
    }
    frozen=null;dragPoint.x=e.clientX;dragPoint.y=e.clientY
  })
  field.title='자동 확대 해제 후 휠로 확대 · 드래그로 이동 · 더블클릭으로 전체 보기'
  let fieldMap
  function resetView(){
    if(!auto){frozen=null;cam=null;text('auto','수동 1× · 휠 확대')}
  }
  $('field').addEventListener('dblclick',resetView)
  $('field').addEventListener('wheel',e=>{
    if(auto||!cam||!fieldMap||e.ctrlKey||e.metaKey||!e.deltaY)return
    e.preventDefault()
    const rect=$('field').getBoundingClientRect(),w=rect.width,h=rect.height
    const x=e.clientX-rect.left,y=e.clientY-rect.top,map=fieldMap
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1)
    const z=Math.max(1,Math.min(5,cam.zoom*Math.exp(-Math.max(-250,Math.min(250,delta))*.002)))
    if(z===cam.zoom)return
    if(three){
      const a=view.groundOffset(map,cam.zoom,2*x/w-1,1-2*y/h)
      const b=view.groundOffset(map,z,2*x/w-1,1-2*y/h)
      cam.x=Math.min(map.W,Math.max(0,cam.x+a.x-b.x))
      cam.y=Math.min(map.H,Math.max(0,cam.y+a.z-b.z))
    }else{
      const fit=Math.min(w/map.W,h/map.H)
      const axis=(p,m,size,span)=>{
        const clamp=(c,k)=>Math.max(Math.min(span/2,size/(2*k)),Math.min(c,Math.max(span/2,span-size/(2*k))))
        return clamp(clamp(p,fit*cam.zoom)+(m-size/2)*(1/cam.zoom-1/z)/fit,fit*z)
      }
      cam.x=axis(cam.x,x,w,map.W);cam.y=axis(cam.y,y,h,map.H)
    }
    frozen=null;cam.zoom=z
    if(z===1){cam.x=map.W/2;cam.y=map.H/2}
    text('auto','수동 '+z.toFixed(1)+'× · 더블클릭 초기화')
  },{passive:false})
  $('auto').onclick=()=>{
    frozen=null;auto=!auto;$('auto').setAttribute('aria-pressed',String(auto));text('auto',auto?'자동 확대 켜짐':'자동 확대 꺼짐');resetView();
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
      awards.append(node('h2',r.winner==null?'무승부':sides[r.winner]+' 팀 승리'),node('div',r.result?.reason||''))
      for(const title of Goals9.awards(rows))awards.append(node('div',title))
      if(stats?.first)awards.append(node('div','첫 잡기   '+stats.first));
      const kings=players.filter(p=>finalCards?.[p.id]?.type==='king');
      if(kings.length)awards.append(node('div',kings.map(p=>sides[p.team]+' 팀 왕   '+p.name).join('     /     ')));
      awards.append(node('div','끝까지 생존   '+(rows.filter(p=>p.alive).map(p=>p.name).join(', ')||'없음')));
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
    fieldMap=map;
    const cx=map.W/2,cy=map.H/2;
    if(!cam){cam={x:cx,y:cy,zoom:1};if(!auto)text('auto','수동 1× · 휠 확대')}
    const k=1-Math.exp(-dt*(zooming?4:3));
    if(auto){cam.zoom+=((zooming?2.35:1)-cam.zoom)*k;
    cam.x+=((zooming?shot.x:cx)-cam.x)*k;cam.y+=((zooming?shot.y:cy)-cam.y)*k;}
    const w=cv.parentElement.clientWidth,H=cv.parentElement.clientHeight;
    if(!w||!H)return;
    if(cv.width!==w||cv.height!==H){cv.width=w;cv.height=H}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,H);
    field.style.cursor=!auto&&cam.zoom>1?(dragPoint?'grabbing':'grab'):''
    const scale=Math.min(w/map.W,H/map.H)*cam.zoom;
    const offset=(size,span,pos)=>span<=size?(size-span)/2:Math.max(size-span,Math.min(0,size/2-pos*scale));
    const tx=offset(w,map.W*scale,cam.x),ty=offset(H,map.H*scale,cam.y);
    Render.jumpHeights(players,r.paused,r.phase)
    if(three)try{
      view.place(cv,w,H);view.render({objective:f.goal,map,players,looks,numbers,air:cam,state:live?s:null,mode:'air',myTeam:2});
    }catch{fallback()}
    if(!three){
      ctx.save();ctx.setTransform(scale,0,0,scale,tx,ty);
      Render.drawMap(ctx,map);if(live&&s)Render.drawArena(ctx,map,s);ctx.restore();
    }
    const xy=(p,z=0)=>three?view.screenPoint(p.x,p.y,z):[tx+p.x*scale,ty+p.y*scale];
    if(f.goal&&r.settings.mode!=='classic'){
      if(!three)Goals9.draw(ctx,f.goal,p=>xy(p),scale)
      text('venue',Goals9.info(r.settings.mode,f.goal,r.players))
    }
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
  let lastReel='',playingAt=null
  const film=$('film9'),reel=$('clips9')
  reel.onclick=()=>{playingAt=playingAt==null?performance.now():null}
  function highlights(f,t){
    const end=f.room.phase==='ended',clips=f.clips||[]
    reel.hidden=!end||!clips.length
    if(!end){lastReel='';playingAt=null}
    if(end&&clips.length&&lastReel!==f.room.result?.id){lastReel=f.room.result?.id;playingAt=t}
    if(reel.hidden||playingAt==null||t-playingAt>=clips.length*3800){
      playingAt=null;film.hidden=true;reel.textContent='명장면';return false
    }
    const i=Math.max(0,Math.floor((t-playingAt)/3800)),item=clips[i],frames=item.frames
    const u=Math.max(0,Math.min(1,((t-playingAt)%3800)/3400)),pos=u*(frames.length-1)
    const prev=frames[Math.floor(pos)],next=frames[Math.ceil(pos)],mix=pos%1
    const map=Maps.buildMap(f.room.settings.mapId,f.room.settings.mapSize)
    const w=film.parentElement.clientWidth,h=film.parentElement.clientHeight
    if(!w||!h)return false
    film.hidden=false;reel.textContent='건너뛰기'
    if(film.width!==w||film.height!==h){film.width=w;film.height=h}
    const c=film.getContext('2d'),scale=Math.max(w/map.W,h/map.H,Math.min(w,h)/570)
    const x=Math.max(w-map.W*scale,Math.min(0,w/2-item.x*scale)),y=Math.max(h-map.H*scale,Math.min(0,h/2-item.y*scale))
    if(view&&!failed)try{
      const roster=f.room.players, actors=prev.players.map(p=>{
        const b=next.players.find(q=>q.id===p.id)||p
        return {...p,a:true,x:p.x+(b.x-p.x)*mix,y:p.y+(b.y-p.y)*mix,fx:b.x-p.x,fy:b.y-p.y}
      })
      view.place(cv,w,h)
      view.render({map,players:actors,mode:'air',myTeam:2,labels:true,
        looks:Object.fromEntries(roster.map(p=>[p.id,p.look])),
        numbers:Object.fromEntries(roster.map((p,j)=>[p.id,j])),
        air:{x:item.x,y:item.y,zoom:Math.max(1.65,Math.min(3.5,map.H/640))}})
      c.setTransform(1,0,0,1,0,0);c.drawImage(view.canvas,0,0,w,h)
    }catch(e){console.warn(e);fallback()}
    if(!view||failed){
    c.setTransform(scale,0,0,scale,x,y);c.drawImage(Render.mapThumb(map,1250),0,0,map.W,map.H)
    for(const p of prev.players){
      const b=next.players.find(q=>q.id===p.id)||p
      const px=p.x+(b.x-p.x)*mix,py=p.y+(b.y-p.y)*mix
      const look=f.room.players.find(q=>q.id===p.id)?.look
      Render.drawCharacter(c,px,py,look,{team:p.t,scale:1.35,fx:0,fy:.3})
      c.fillStyle=p.t?'#ad283b':'#1857c2';c.fillRect(px-43,py+23,86,21)
      c.textAlign='center';c.font='bold 15px sans-serif';c.fillStyle='white';c.fillText(p.n,px,py+39,83)
    }
    }
    c.setTransform(1,0,0,1,0,0);c.fillStyle='#071429dc';c.fillRect(0,0,w,50)
    c.fillStyle='#ffda52';c.font='bold 19px sans-serif';c.textAlign='center'
    c.fillText('REPLAY  '+(i+1)+' / '+clips.length+'    '+item.label,w/2,32,w-18)
    c.fillRect(0,h-5,w*u,5)
    return true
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
    if(!f||feed.offline()){film.hidden=true;ceremony.sync(null);cv.style.visibility='hidden';return}
    if(loading){$('notice').hidden=false;text('notice','3D 경기장 준비 중…');return}
    if(highlights(f,t)){ceremony.sync(null);return}
    ceremony.sync(f.room);
    cv.style.visibility='';
    if(f.room.paused&&frozen===f)return;
    frozen=f.room.paused?f:null;
    paint(f,dt);
    if(ceremony.paint())text('news',f.room.winner==null?'두 팀 모두에게 박수를 보내 주세요!':'승리팀 전원에게 박수를 보내 주세요!');
  }
  requestAnimationFrame(loop);
})();
