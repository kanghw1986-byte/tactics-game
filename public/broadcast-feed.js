// 중계용 과거 프레임만 보관. 교사 인증 정보, 채팅, 대결 사유, 미리 나눈 카드는 제외.
function BroadcastFeed(socket,listen=(s,fn)=>s.on('state',fn)) {
  let goal=null;socket.on("goal9",v=>goal=v);
  let best={},kings=new Set()
  function clip(label,x,y){
    const at=history.at(-1)?.at??now(),frames=[]
    for(const h of history){
      if(h.room!==room&&h.room.round!==room.round||h.room.phase!=='play'||!h.state||at-h.at>2700)continue
      if(frames.length&&h.at-frames.at(-1).at<65)continue
      frames.push({at:h.at,players:h.state.players.filter(p=>p.a).map(({id,x,y,t,n})=>({id,x,y,t,n}))})
    }
    return {label,x,y,at,frames}
  }
  function picks(){
    if(!room?.settings.highlights)return []
    const seen=[]
    for(const entry of Object.values(best).sort((a,b)=>a.at-b.at)){
      if(entry.frames.length>1&&!seen.some(e=>Math.abs(e.at-entry.at)<1400))seen.push(entry)
    }
    return seen
  }
  const history=[];
  let roomKey,room,state,stats,highlight,finalCards={},rejoining=false,popup,frame,delay=5,offline=false;
  const now=()=>performance.now();
  function record(){
    if(!room)return;
    const at=now();
    history.push({at,clips:room.phase==='ended'?picks():null,goal,room,state,stats,highlight,finalCards:room.phase==='ended'?finalCards:null});
    while(history.length>1 && history[1].at<at-11500)history.shift();
  }
  function read(){
    const time=now()-1000*delay;
    for(let i=history.length-1;i>=0;i--)if(history[i].at<=time)return history[i];
    return null;
  }
  socket.on('disconnect',()=>{offline=true});
  socket.on('teacher:gone',()=>{offline=true;history.length=0;room=null});
  socket.on('teacher:ok',()=>{offline=false;rejoining=true});
  socket.on('broadcastStats',s=>stats=s);
  socket.on('cards',c=>{
    kings=new Set(Object.keys(c).filter(id=>c[id]?.type==='king'))
    if(rejoining && room?.phase==='ended'){finalCards=c;record()}
    rejoining=false;
  });
  socket.on('reveal',list=>{finalCards=Object.fromEntries(list.map(p=>[p.id,p.card]))});
  socket.on('room',r=>{
    if(room && roomKey!==r.code){history.length=0;state=null;highlight=null;finalCards={}}
    if(r.phase==='lobby'||roomKey!==r.code||room?.phase==='ended'&&r.phase!=='ended'){best={};goal=null}
    if(r.phase==='ended'&&room?.phase==='play'&&state&&r.settings.highlights){
      const p=state.players.find(p=>p.a&&p.t===r.winner)||state.players[0]
      if(p&&(!best.last||best.last.frames.length<2))best.last=clip('경기 종료 직전',p.x,p.y)
    }
    if(r.phase==='lobby'||(r.phase!=='ended'&&room?.phase==='ended')){
      state=null;highlight=null;finalCards={};
    }
    if(r.phase!=='ended')rejoining=false;
    const {phase,settings,players,paused,wins,round,winner,result}=r;
    roomKey=r.code;
    room={phase,settings,players,paused,wins,round,winner,result:phase==='ended'?result:null};
    record();
  });
  listen(socket,s=>{state=s;record()});
  socket.on('fight',({a,d})=>{
    const points=state?.players.filter(p=>p.id===a.id||p.id===d.id)||[];
    const avg=k=>points.reduce((n,p)=>n+p[k],0)/points.length;
    highlight={at:now(),a:a.name,d:d.name,outs:[a,d].filter(p=>p.out).map(p=>p.name),
      x:avg('x'),y:avg('y'),scorer:a.out===d.out?null:a.out?d.id:a.id};
    if(room?.settings.highlights&&room.phase==='play'&&points.length===2){
      const {x,y}=highlight,caption=' · '+a.name+' vs '+d.name
      const near=state.players.filter(p=>p.a&&Math.hypot(p.x-x,p.y-y)<210).length
      best.first??=clip('첫 대결'+caption,x,y)
      if(near>(best.crowd?.count||0))best.crowd={...clip('최대 접전'+caption,x,y),count:near}
      if([a,d].some(p=>kings.has(String(p.id))&&!p.out))best.save=clip('왕 생존'+caption,x,y)
      if([a,d].some(p=>state.players.filter(q=>q.a&&q.t===p.team).length===1))best.solo=clip('마지막 생존자'+caption,x,y)
      best.last=clip('마지막 대결'+caption,x,y)
    }
    record();
  });
  const bar=document.querySelector('#dash .tools8 .actions8');
  function button(text,fn){
    const b=document.createElement('button');b.textContent=text;b.onclick=()=>{b.blur();fn()};bar.prepend(b);
  }
  function close(){
    if(frame||popup)Music.endFinale();
    if(frame){frame.remove();frame=null;document.getElementById('dash').inert=false;window.dispatchEvent(new Event('resize'))}
    if(popup&&!popup.closed)popup.close();
    popup=null;
  }
  function open(separate=false){
    if(!room)return;
    close();
    if(separate){
      popup=window.open('/broadcast.html','tacticsTV','popup,width=1280,height=720');
      if(popup)return;
    }
    if(!document.getElementById('hideBtn').classList.contains('on'))document.getElementById('hideBtn').click();
    frame=document.createElement('iframe');frame.src='/broadcast.html';frame.title='경기 중계';
    frame.allowFullscreen=true;
    frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;background:#081221;border:0;z-index:2147483647';
    document.getElementById('dash').inert=true;
    document.body.append(frame);frame.focus();
  }
  window.addEventListener('pagehide',close);
  const active=()=>!!frame||!!(popup&&!popup.closed);
  function pause(){if(['play','strategy'].includes(room?.phase))socket.emit('teacher:pause')}
  window.tacticsTV={read,close,pause,celebrate:()=>Music.ceremony(),stop:()=>Music.endFinale(),clock:()=>now()-delay*1000,offline:()=>offline,
    delay:()=>delay,setDelay:v=>{if([0,3,5,10].includes(v))delay=v}};
  button('중계 새 창',()=>open(true));button('📺 중계 모드',()=>open());
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return;
    if(e.code==='KeyB')active()?close():open();
    if(frame&&e.code==='Escape')close();
    if(active()&&e.code==='KeyP')pause();
  });
  return {read,active,embedded:()=>!!frame};
}
