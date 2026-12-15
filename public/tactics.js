function Tactics9(socket,btn,modal,dialog,el,stage,teacher){
 let r,me,obj,plan=[],signals=[],redraw=()=>{},canvas,role='공격',tool=0,start
 const labels=['도와줘','집결','적 발견','왕 보호','후퇴'],colors=['#fff','#4ff6cf','#ff6853','#ffd65c','#97c7ff']
 const info=el('div','','goal9'),notice=el('div','','ping9')
 stage.append(info,notice)
 function refresh(){
  info.textContent=r&&['play','strategy'].includes(r.phase)&&r.settings.mode!=='classic'?Goals9.info(r.settings.mode,obj,r.players):''
 }
 socket.on('goal9',o=>{obj=o;refresh()})
 socket.on('you',p=>me=p)
 function board(){
   if(document.pointerLockElement)document.exitPointerLock()
   dialog('우리 팀 작전판')
   const map=Maps.buildMap(r.settings.mapId,r.settings.mapSize)
   const row=el('div','','plan9'),legend=el('p','드래그로 경로를 긋거나 지점을 누르세요. 우리 팀만 볼 수 있습니다.')
   modal.append(legend,row)
   const tools=['경로','집결','위험','왕 은신','역할']
   const select=el('select')
   for(const name of ['공격','수비','정찰','호위'])select.add(new Option(name))
   select.value=role;select.onchange=()=>{role=select.value;buttons[4].click()}
   const buttons=tools.map((t,i)=>btn(t,()=>{tool=i;buttons.forEach((b,n)=>b.style.background=n===i?'#206bc6':'#33445f')},row))
   row.append(select);buttons[tool].click();btn('내 표시 취소',()=>socket.emit('plan9','undo'),row)
   canvas=el('canvas');modal.append(canvas)
   const thumb=Render.mapThumb(map,900)
   canvas.width=thumb.width;canvas.height=thumb.height
   canvas.style.cssText='width:min(82vw,900px,81vh);height:auto;touch-action:none;display:block;cursor:crosshair'
   const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
   function mark({name,coords,tool,role}){
    const [x,y,u,v]=coords.map((n,i)=>n*(i%2?h:w)/1000)
    c.save();c.strokeStyle=c.fillStyle=colors[tool];c.shadowColor='#06101b';c.shadowBlur=4;c.lineWidth=4
    if(!tool){
     c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
     const a=Math.atan2(v-y,u-x)
     c.beginPath();c.moveTo(u,v);for(const n of [-.52,.52])c.lineTo(u-16*Math.cos(a+n),v-16*Math.sin(a+n));c.fill()
    }else{c.beginPath();c.arc(u,v,9,0,7);c.fill()}
    c.font='bold 16px sans-serif';c.textAlign=u>w*.7?'right':'left'
    c.fillText(name+' '+(tool===4?role:tools[tool]),u,Math.max(20,v-13));c.restore()
   }
   redraw=tmp=>{
     if(!canvas.isConnected)return
     c.drawImage(thumb,0,0);Goals9.draw(c,obj,p=>[p.x*w/map.W,p.y*h/map.H],w/map.W)
     plan.forEach(mark);if(tmp)mark(tmp)
   }
   const pos=e=>{const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*1000/b.width,(e.clientY-b.top)*1000/b.height]}
   canvas.setAttribute("aria-label","팀 작전 지도");canvas.onpointerdown=e=>{start=pos(e);canvas.setPointerCapture(e.pointerId)}
   canvas.onpointermove=e=>{if(start)redraw({name:me.name,coords:[...start,...pos(e)],tool,role})}
   canvas.onpointerup=e=>{if(start)socket.emit('plan9',[...start,...pos(e),tool,select.selectedIndex]);start=null;redraw()}
   canvas.onpointercancel=()=>{start=null;redraw()};redraw()
 }
 const b=teacher?null:btn('작전판',board)
 if(b)b.hidden=true
 const send=i=>{if(r?.phase==='play'&&me?.alive&&me.team<2&&r.settings.tactics&&!r.paused)socket.emit('ping9',i)}
 if(!teacher)window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea')||modal.open)return
  if(/^Digit[1-5]$/.test(e.code))send(Number(e.code.at(-1))-1)
 })
 const group=el('div','','radio9');group.hidden=true
 if(!teacher){b.after(group);labels.forEach((t,i)=>btn((i+1)+' '+t,()=>send(i),group))}
 socket.on('room',v=>{
  if(v.phase==='lobby'||r?.phase==='ended'&&v.phase!=='ended'){plan=[];obj=null;signals=[];notice.textContent=''}
  r=v;refresh()
  if(b){
   b.hidden=!v.settings.tactics||v.phase!=='strategy'||me?.team===2
   group.hidden=!v.settings.tactics||v.phase!=='play'||!me?.alive
   if(canvas?.isConnected&&modal.open&&b.hidden)modal.close()
  }
 })
 socket.on('plan9',list=>{plan=list;redraw()})
 let timer
 socket.on('ping9',p=>{
   notice.textContent=p.name+' · '+labels[p.i]
   clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',3500)
   signals.push({...p,end:performance.now()+3500})
 })
 return {mini(c,map,x,y,w){
  const sc=w/map.W,now=performance.now()
  Goals9.draw(c,obj,p=>[x+p.x*sc,y+p.y*sc],sc)
  while(signals.length&&signals[0].end<now)signals.shift()
  c.save()
  for(const p of signals){
    c.strokeStyle=colors[p.i];c.lineWidth=3;c.beginPath();c.arc(x+p.x*sc,y+p.y*sc,10+4*Math.sin(now/100),0,7);c.stroke()
  }
  c.restore()
 },get objective(){return obj}}
}
