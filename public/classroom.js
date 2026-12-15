window.Classroom=(socket,teacher)=>{
 const el=(tag,text,cls)=>{let e=document.createElement(tag);e.textContent=text||'';e.className=cls||'';return e}
 const stage=document.querySelector('.stage'),banner=el('div','','signal'),tools=el('section','','tools8'),bar=el('div','','actions8'),status=el('div','','summary8')
 document.body.append(banner);document.querySelector('.side .topbar').after(tools);tools.append(status,bar)
 const modal=el('dialog','','modal8');document.body.append(modal)
 function btn(label,fn,parent=bar){let b=el('button',label,'ghost');b.onclick=()=>{b.blur();fn()};parent.append(b);return b}
 function dialog(title){modal.replaceChildren();btn('닫기',()=>modal.close(),modal);modal.append(el('h2',title));modal.showModal()}
 let r,notice='',url,qr='',watch='',gone=false
 function notify(){banner.textContent=notice||(!socket.connected?'연결 끊김 · 재접속 중…':r?.paused?'일시정지 · 선생님이 재개할 때까지 기다려 주세요':'');banner.hidden=!banner.textContent}
 socket.on('connect',()=>{notice='';notify()});socket.on('disconnect',notify);socket.on('connect_error',notify);notify()
 socket.on('teacher:gone',()=>{notice='이전 방을 찾을 수 없습니다. 새 방을 만들어 주세요.';notify();setTimeout(()=>{notice='';notify()},7000);document.getElementById('setup')?.classList.remove('hidden');document.getElementById('dash')?.classList.add('hidden')})
 const stats=btn('경기 기록',()=>{
   const rows=r.result?.rows;if(!rows)return
   dialog(r.round+'번째 경기 · '+(r.winner===null?'무승부':(r.winner?'빨강':'파랑')+' 팀 승리'))
   const mvp=rows.filter(x=>x.score===rows[0]?.score&&x.catches>0)
   modal.append(el('p',mvp.length?'🏅 MVP  '+mvp.map(x=>x.name).join(', '):'이번 경기 MVP 없음'))
   const award=(key,title)=>{let v=Math.max(...rows.map(x=>x[key]));if(v>0){let names=rows.filter(x=>x[key]===v);modal.append(el('div',title+' · '+names[0].name+(names.length>1?' 외 '+(names.length-1)+'명':'')))}}
   award('catches','최다 잡기');award('meters','최장 거리');award('time','최장 생존')
   const table=el('table');modal.append(table)
   for(let row of [['이름','잡기','생존','거리','점수','누적'],...rows.map(x=>[x.name,x.catches,x.time+'초',x.meters+'m',x.score,x.total])]){
     let tr=el('tr');for(let v of row)tr.append(el('td',String(v)));table.append(tr)
   }
   modal.append(el('p','상대 아웃 3점 · 생존 1점 · 거리는 추정치입니다.','muted'))
 })
 let pause,clean,balance,showQR,watchBtn,store=false
 if(teacher){
  socket.on('teacher:ok',info=>{
    store=info.storage;qr=''
    const base=['localhost','127.0.0.1'].includes(location.hostname)&&info.addresses.length?'http://'+info.addresses[0]+':'+info.port:location.origin
    url=base+'/?code='+info.code
    socket.emit('teacher:qr',url,data=>{qr=data;showQR.disabled=!qr})
  })
  showQR=btn('입장 QR',()=>{dialog('방 코드  '+r.code);let img=el('img');img.src=qr;img.alt='학생 입장 QR';modal.append(img,el('p',url))});showQR.disabled=true
  pause=btn('일시정지',()=>socket.emit('teacher:pause'))
  balance=btn('전력 균형',()=>socket.emit('teacher:balance'))
  clean=btn('미접속 정리',()=>{if(confirm('연결이 끊긴 참가자를 명단에서 제외할까요?'))socket.emit('teacher:clean')})
  const big=btn('전자칠판',()=>{document.body.classList.add('board8');document.getElementById('hideBtn').classList.contains('on')||document.getElementById('hideBtn').click();window.dispatchEvent(new Event('resize'))})
  btn('관리 화면',()=>{document.body.classList.remove('board8');window.dispatchEvent(new Event('resize'))},stage).classList.add('exit8')
  const pres=el('div','','actions8');document.getElementById('createBtn').before(pres)
  for(let [label,duration,meet] of [['연습 3분',3,0],['짧게 7분',7,30],['기본 15분',15,120]])btn(label,()=>{document.getElementById('durationMin').value=duration;document.getElementById('strategySec').value=meet},pres)
 }else{
  watchBtn=btn('관전 전환',()=>{let next=targets.findIndex(x=>x.id===watch)+1;watch=targets[next]?.id||'';watchBtn.textContent=watch?'관전 · '+targets[next].n:'관전 · 전체'})
  watchBtn.hidden=true
  btn('상세',()=>document.getElementById('game').classList.toggle('detail8'))
  const chat=btn('채팅',()=>document.querySelector('.side').classList.toggle('chatOpen'))
  btn('전체화면',()=>{if(document.fullscreenElement)document.exitFullscreen();else document.getElementById('game').requestFullscreen?.().catch(()=>{})})
 }
 let targets=[]
 socket.on('room',room=>{
  r=room;notice='';notify()
  const live=['play','strategy'].includes(r.phase),off=r.players.filter(p=>!p.connected).length
  status.textContent=(teacher?'접속 '+(r.players.length-off)+'/'+r.players.length+' · ':'')+'누적 승리  파랑 '+r.wins[0]+' : '+r.wins[1]+' 빨강'
  stats.hidden=!r.result?.rows||r.phase!=='ended'
  if(!stats.hidden){let a=r.result.rows;status.textContent+=a[0]?.catches?' · MVP '+a[0].name+(a.filter(x=>x.score===a[0].score).length>1?' 외 동점자':''):''}
  if(teacher){
    pause.hidden=!live;pause.textContent=r.paused?'경기 재개':'일시정지'
    balance.hidden=live;clean.hidden=live||!off;showQR.hidden=live
    if(!live)status.textContent+=store?' · DB 연결':' · 메모리 저장'
    document.getElementById('skipBtn').disabled=r.paused
  }else if(!live){watch='';watchBtn.hidden=true}
 })
 return {follow(mine,players,team){
  if(!watchBtn||!r)return null
  const can=r.phase==='play'&&(!mine||!mine.a)
  watchBtn.hidden=!can
  if(!can){watch='';return null}
  targets=players.filter(p=>p.a&&(team===2||p.t===team))
  let target=targets.find(p=>p.id===watch)
  if(!target){watch='';watchBtn.textContent='관전 · 전체'}
  return target
 }}
}
