const Nine=(()=>{
 let frames=0,reticle,room,me,stage,socket,teacher,modal,el,dialog,btn
 let health={rows:[],bytes:0},refresh=()=>{}
 function diagnostics(){
   const open=btn('접속 점검',()=>{
    dialog('접속 점검 · 3초 간격')
    const root=el('div'),notice=el('p');modal.append(root,notice)
    refresh=()=>{
     if(!root.isConnected||!modal.open||!room)return
     root.replaceChildren(el('p','방 송신량 '+(health.bytes/1e6).toFixed(2)+' MB · 자동 저장 '+(health.storage?'연결됨':'미연결')),
      el('small','게임 메시지 추정치 · 이미지, HTTP 및 통신 부가 데이터 제외. FPS는 화면 그리기 속도입니다.'))
     const table=el('table');root.append(table)
     for(const p of [{id:null},...room.players]){
       const d=health.rows.find(x=>x.id===p.id)
       const tr=el('tr')
       for(const v of !p.id?['학생','상태','응답','FPS','화면 · 최근 오류']:[p.name,!p.connected?'끊김':!d?.at?'측정 중':d.hidden?'다른 탭':d.ms>180||d.fps<25?'주의':'양호',d?.at?d.ms+'ms':'–',d?.at&&!d.hidden?d.fps:'–',d?.at?(({fps:'1인칭',tilt:'3D',flat:'2D 선택',loading:'준비 중',retry:'재시도',lite:'경량',error:'2D 대체'})[d.mode]||(d.gpu?'가능':'미확인'))+(d.fails?' · '+({webgl:'WebGL',texture:'이미지',timeout:'시간 초과',context:'GPU 연결',render:'그리기',load:'로딩'}[d.issue]||'오류')+' '+d.fails+'회':''):'–'])tr.append(el('td',String(v)))
       if(p.id&&!p.connected&&room.paused){
        const td=el('td');tr.append(td)
        btn('기기 변경',()=>socket.emit('transfer9',p.id,key=>notice.textContent=p.name+' · 2분 내 새 기기 입장 화면에 입력 · '+key),td)
       }
       table.append(tr)
     }
    };refresh()
   })
   socket.on('health9',h=>{health=h;refresh()})
   socket.on('room',r=>{
    const n=r.players.filter(p=>!p.connected&&p.team!==2).length
    open.textContent=n?'접속 끊김 '+n+'명':'접속 점검'
    open.style.background=n?'#b43a35':'';refresh()
   })
 }
 function device(){
   reticle=el('div','','aim9');stage.append(reticle)
   const status10=()=>window.graphics10||{}
   let start=performance.now()
   setInterval(()=>{
     const now=performance.now(),fps=Math.round(frames*1000/(now-start))
     start=now;frames=0
     if(!room||!socket.connected)return
     socket.timeout(2800).emit('ping2',err=>{
       if(!err)socket.emit('health9',{ms:performance.now()-now,gpu:['fps','tilt'].includes(status10().mode),...status10(),fps,hidden:document.hidden})
     })
   },3000)
   socket.on('duel',()=>{Music.hit();reticle.animate([{transform:'scale(3)',background:'#fff'},{transform:'scale(1)'}],280)})
 }
 function frame(m,players,r,self,map){
   frames++
   const active=r.phase==='play'&&m?.a&&self.alive&&!r.paused&&self.team<2
   reticle.hidden=!active
   if(!active)return
   let color='#fff',reach=Abilities.get(m.ty).radius+14
   if(m.j||!self.card||!Rules.canAttack(self.card))color='#94a3b8'
   else if(r.settings.fair&&m.s)color='#38bdf8'
   else if(!document.querySelector('.catch-progress').hidden)color='#ffda31'
   else for(const p of players){
     if(!p.a||p.t===self.team||p.j||p.e==='hide'||Math.hypot(m.x-p.x,m.y-p.y)>reach+Abilities.get(p.ty).radius)continue
     if(r.settings.backOnly&&(m.x-p.x)*p.fx+(m.y-p.y)*p.fy>0)continue
     if(!p.s){color='#ff3344';break}
     color='#38bdf8'
   }
   reticle.style.background=color
 }
 function init(...args){
   ;[socket,teacher,btn,modal,dialog,el,stage]=args
   socket.on('room',r=>room=r);socket.on('you',p=>me=p)
   window.play9=Tactics9(socket,btn,modal,dialog,el,stage,teacher)
   if(teacher){diagnostics();Records9(socket,btn,modal,dialog,el)}else device()
 }
 return {init,frame}
})()
