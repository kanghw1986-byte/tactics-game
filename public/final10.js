function StudentFinal(socket,getView,cv,done){
 const $=id=>document.getElementById(id),root=$('final10'),film=$('film10'),reel=$('skip10'),board=$('board10')
 const ceremony=Ceremony({celebrate:()=>Music.ceremony(),stop:()=>Music.endFinale()})
 let view,failed,lastReel='',playingAt=null,active=false,frame,last=0,phase,until
 function fallback(){failed=true}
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

 let room,state,highlight
 const now=()=>performance.now()
 function sample(s){
   if(room?.phase!=='play'||!room.settings.highlights)return
   state=s
   const at=now()
   if(at-(history.at(-1)?.at??-100)<70)return
   history.push({room,at,state:{players:s.players.map(({id,a,x,y,t,n})=>({id,a,x,y,t,n}))}})
   while(history.length>42)history.shift()
 }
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
    
  });

 function highlights(f,t){
    const end=f.room.phase==='ended',clips=f.clips||[]
    reel.hidden=false
    if(!end){lastReel='';playingAt=null}
    if(end&&clips.length&&lastReel!==f.room.result?.id){lastReel=f.room.result?.id;playingAt=t}
    if(!clips.length||playingAt==null||t-playingAt>=clips.length*3800){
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

 function stop(){
   active=false;cancelAnimationFrame(frame);root.hidden=true;ceremony.sync(null)
 }
 function sync(r){
   if(room?.code!==r.code||room?.round!==r.round||r.phase==='lobby'||(room?.phase==='ended'&&r.phase!=='ended')){
     stop();history.length=0;best={};state=null
   }
   if(r.phase==='ended'&&room?.phase==='play'&&state&&r.settings.highlights){
     const p=state.players.find(p=>p.a&&p.t===r.winner)||state.players[0]
     if(p&&(!best.last||best.last.frames.length<2))best.last=clip('경기 종료 직전',p.x,p.y)
   }
   room=r
 }
 function run(){
   if(active||room?.phase!=='ended')return
   if(document.pointerLockElement)document.exitPointerLock()
   const f={room,clips:picks()}
   root.hidden=false;active=true;board.hidden=film.hidden=true;reel.hidden=false
   phase=0;lastReel=room.result?.id;playingAt=now();last=0;view=getView();failed=!!view?.software
   function next(){
     if(!active)return
     phase++;film.hidden=true;reel.textContent='다음'
     if(phase===1){
       until=now()+15500
       try{ceremony.sync(f.room)}catch(e){console.warn(e);next()}
     }else if(phase===2){
       ceremony.sync(null);board.hidden=false;board.replaceChildren();board.scrollTop=0
       const add=(tag,s)=>{const el=document.createElement(tag);el.textContent=s;board.append(el)}
       const rows=f.room.result?.rows||[]
       add('h1',f.room.winner==null?'무승부':(f.room.winner?'빨강':'파랑')+' 팀 승리!')
       add('div',f.room.result?.reason||'')
       for(const title of Goals9.awards(rows))add('h2',title)
       add('div','끝까지 생존 · '+(rows.filter(p=>p.alive).map(p=>p.name).join(', ')||'없음'))
       until=now()+9000;reel.textContent='카드 공개'
     }else{stop();done()}
   }
   reel.onclick=next
   function tick(t){
     if(!active)return
     frame=requestAnimationFrame(tick)
     if(t-last<32)return
     last=t
     try{
       if(phase===0?!highlights(f,t):t>=until||(phase===1&&!ceremony.paint()))next()
     }catch(e){console.warn(e);if(phase<2)next();else{stop();done()}}
   }
   frame=requestAnimationFrame(tick)
 }
 return {sync,run,sample,stop,get active(){return active}}
}