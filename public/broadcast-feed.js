// 중계용 과거 프레임만 보관. 교사 인증 정보, 채팅, 대결 사유, 미리 나눈 카드는 제외.
function BroadcastFeed(socket,listen=(s,fn)=>s.on('state',fn)) {
  const history=[];
  let roomKey,room,state,stats,highlight,finalCards={},rejoining=false,popup,frame,delay=5,offline=false;
  const now=()=>performance.now();
  function record(){
    if(!room)return;
    const at=now();
    history.push({at,room,state,stats,highlight,finalCards:room.phase==='ended'?finalCards:null});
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
    if(rejoining && room?.phase==='ended'){finalCards=c;record()}
    rejoining=false;
  });
  socket.on('reveal',list=>{finalCards=Object.fromEntries(list.map(p=>[p.id,p.card]))});
  socket.on('room',r=>{
    if(room && roomKey!==r.code){history.length=0;state=null;highlight=null;finalCards={}}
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
