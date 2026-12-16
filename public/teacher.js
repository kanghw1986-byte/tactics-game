(function () {
  const $ = (id) => document.getElementById(id);
  const socket = io({auth:{wire:StateWire.version}});const classroom=Classroom(socket,true);
  const tv = BroadcastFeed(socket,StateWire.listen);
  const TEAM = ['파랑 팀', '빨강 팀', '관전·심판'];
  const FIELDS = ['mode','protect','fair','tactics','highlights','maxPlayers', 'mapId', 'mapSize', 'durationMin', 'strategySec', 'backOnly', 'bodyBlock', 'abilityMode', 'radar', 'shrink', 'skills'];

  let room = null, state = null, cards = {}, session = null;
  let pending = null, swapSel = null; // 시작 전에 미리 나눈 카드, 바꾸려고 고른 학생
  const smoother = Render.Smoother();

  for (const sel of [$('mapId'), $('s_mapId')]) {
    for (const [id, m] of Object.entries(Maps.MAPS)) {
      const o = document.createElement('option'); o.value = id; o.textContent = m.name; sel.appendChild(o);
    }
  }
  for (const sel of [$('mapSize'), $('s_mapSize')]) {
    for (const [id, s] of Object.entries(Maps.SIZES)) {
      const o = document.createElement('option'); o.value = id;
      o.textContent = `${s.name} (${Math.round(Maps.W * s.s)}×${Math.round(Maps.H * s.s)})`;
      sel.appendChild(o);
    }
  }
  $('mapId').value='playground';$('mapSize').value = 'large';
  for (const sel of [$('abilityMode'), $('s_abilityMode')]) {
    for (const [id, name] of Object.entries(Abilities.MODES)) {
      const o = document.createElement('option'); o.value = id; o.textContent = name; sel.appendChild(o);
    }
  }
  $('abilityMode').value = 'choose';

  function explainMode(){
    const mode=$('mode').value,points=['flag','revive','hill'].includes(mode)
    $('explain9').textContent=Goals9.info(mode,null)+(points?' · 아웃 8초 후 부활 · 시간 종료 시 점수 비교':' · 시간 종료 시 생존율 비교')
    $('shrink').closest('label').hidden=!['classic','fog'].includes(mode)
  }
  $('mode').addEventListener('change',explainMode);explainMode()
  const readSettings = (prefix) => {
    const s = {};
    for (const f of FIELDS) {
      const el = $(prefix + f);
      s[f] = el.type === 'checkbox' ? el.checked : el.value;
    }
    return s;
  };

  $('createBtn').onclick = () => socket.emit('teacher:create', readSettings(''));

  // 새로고침해도 같은 방으로 돌아오기
  socket.on('connect', () => {
    const saved = JSON.parse(localStorage.getItem('tactics:teacher') || 'null');
    if (saved) socket.emit('teacher:rejoin', saved);
  });
  socket.on('teacher:gone', () => localStorage.removeItem('tactics:teacher'));

  socket.on('teacher:ok', (info) => {
    session = { code: info.code, token: info.token };
    localStorage.setItem('tactics:teacher', JSON.stringify(session));
    $('setup').classList.add('hidden'); $('dash').classList.remove('hidden');
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    const urls = local && info.addresses.length
      ? info.addresses.map(a => `http://${a}:${info.port}`)
      : [location.origin];
    $('url').innerHTML = urls.map((u, i) => i === 0 ? u : `<div class="muted">${u}</div>`).join('');
    $('codeBig').textContent = info.code;
    $('feed').innerHTML = '';
  });

  // 카드 숨기기: 아웃된 학생들이 선생님 화면(TV)을 볼 때 카드가 보이지 않게
  let hideCards = localStorage.getItem('tactics:hideCards') === '1';
  function applyHide() {
    document.body.classList.toggle('hidecards', hideCards);
    $('hideBtn').textContent = hideCards ? '👁 카드 보이기' : '🙈 카드 숨기기';
    $('hideBtn').classList.toggle('on', hideCards);
  }
  $('hideBtn').onclick = () => { hideCards = !hideCards; localStorage.setItem('tactics:hideCards', hideCards ? '1' : '0'); applyHide(); updateUI(); };
  applyHide();

  socket.on('room', (r) => { room = r; updateUI(); });
  socket.on('cards', (c) => { cards = c; updateUI(); });
  socket.on('pending', (c, note) => { pending = c; if (!c) swapSel = null; updateUI(); if (note) alert(note); });
  StateWire.listen(socket, (s) => { state = s; });
  const bursts = [];
  socket.on('skill', (b) => { bursts.push({ ...b, t0: performance.now() }); while (bursts.length > 12) bursts.shift(); });
  socket.on('reset', () => { cards = {}; state = null; galleryDone = false; });
  let lastDuelAt = 0;
  socket.on('duel', (d) => { lastDuelAt = Date.now(); Cards.duelToast($('toasts'), d); });

  // 경기 끝: 모든 카드 크게 보기
  let galleryDone = false, galleryTimer = null;
  function openGallery() {
    if (!room || room.phase !== 'ended') return;
    Cards.gallery($('gallery'), {
      players: room.players, cards, winner: room.winner, reason: room.result && room.result.reason,
      onClose: () => { $('gallery').classList.add('hidden'); $('revealBtn').classList.remove('hidden'); },
    });
    $('gallery').classList.remove('hidden'); $('revealBtn').classList.add('hidden');
  }
  $('revealBtn').onclick = openGallery;
  function updateGallery() {
    if (!room || room.phase !== 'ended') {
      galleryDone = false; clearTimeout(galleryTimer);
      $('gallery').classList.add('hidden'); $('revealBtn').classList.add('hidden');
      return;
    }
    if (!galleryDone) { galleryDone = true; galleryTimer = setTimeout(openGallery, Math.max(600, lastDuelAt + 3000 - Date.now())); }
  }
  socket.on('toast', (t) => alert(t));
  socket.on('log', (items) => items.forEach(addEvent));
  socket.on('event', addEvent);
  socket.on('chatlog', (items) => items.forEach(addChat));
  socket.on('chat', addChat);

  function addLine(cls, text) {
    const feed = $('feed');
    const div = document.createElement('div');
    div.className = cls; div.textContent = text;
    feed.appendChild(div);
    while (feed.children.length > 300) feed.firstChild.remove();
    feed.scrollTop = feed.scrollHeight;
  }
  function addEvent(it) { addLine(it.team !== null ? 'intel' : 'ev', (it.team !== null ? `[${TEAM[it.team]}] ` : '') + it.text); }
  function addChat(m) {
    if (m.teacher) addLine('tch', '📢 선생님: ' + m.text);
    else addLine('chat', `[${TEAM[m.team]}] ${m.from}${m.out ? '(아웃)' : ''}: ${m.text}`);
  }

  for (const f of FIELDS) {
    $('s_' + f).addEventListener('change', () => socket.emit('teacher:settings', readSettings('s_')));
  }

  $('dealBtn').onclick = () => { swapSel = null; socket.emit('teacher:deal'); };
  $('clearDealBtn').onclick = () => { swapSel = null; socket.emit('teacher:clearDeal'); };
  // 카드 칩을 누르면 고르고, 같은 팀의 다른 학생 칩을 누르면 두 카드를 바꿈
  function pickSwap(p) {
    if (!pending) return;
    if (!swapSel) { swapSel = p.id; return updateUI(); }
    if (swapSel === p.id) { swapSel = null; return updateUI(); }
    const a = room.players.find(x => x.id === swapSel);
    if (!a || a.team !== p.team) { alert('같은 팀끼리만 카드를 바꿀 수 있어요. 먼저 고른 학생과 같은 팀 학생을 눌러 주세요.'); return; }
    socket.emit('teacher:swap', swapSel, p.id);
    swapSel = null;
  }

  $('startBtn').onclick = () => {
    if (room && room.players.length < 2) return alert('학생이 2명 이상 들어와야 시작할 수 있어요.');
    socket.emit('teacher:start');
  };
  $('skipBtn').onclick = () => socket.emit('teacher:skipStrategy');
  $('endBtn').onclick = () => { if (confirm(['flag','hill','revive'].includes(room.settings.mode)?'지금까지의 목표 점수로 경기를 끝낼까요?':'지금 경기를 끝낼까요? 살아남은 비율이 높은 팀이 이깁니다.')) socket.emit('teacher:end'); };
  $('lobbyBtn').onclick = () => socket.emit('teacher:lobby');
  $('shuffleBtn').onclick = () => socket.emit('teacher:shuffleTeams');
  // 선생님도 새 탭에서 학생으로 들어가 직접 뛰어 보기 (방 코드·이름을 미리 채워 둠)
  $('playSelfBtn').onclick = () => { if (room) window.open('/?code=' + room.code + '&name=' + encodeURIComponent('선생님'), '_blank', 'noopener'); };
  $('botAddBtn').onclick = () => socket.emit('teacher:addBots', 4);
  $('botClearBtn').onclick = () => socket.emit('teacher:clearBots');
  $('rotateBtn').onclick = () => socket.emit('teacher:rotateSpectator');
  $('newRoomBtn').onclick = () => {
    if (!confirm('지금 방을 닫고 새 방을 만들까요? 학생들은 새 코드로 다시 들어와야 해요.')) return;
    localStorage.removeItem('tactics:teacher');
    location.reload();
  };

  function fmt(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function updateUI() {
    if (!room) return;
    const editable = room.phase === 'lobby' || room.phase === 'ended';
    for (const f of FIELDS) {
      const el = $('s_' + f);
      if (document.activeElement !== el) {
        if (el.type === 'checkbox') el.checked = room.settings[f]; else el.value = room.settings[f];
      }
      el.disabled = !editable;
    }
    $('s_shrink').closest('label').hidden=!['classic','fog'].includes(room.settings.mode)
    const labels = { lobby: '대기 중', strategy: '작전 회의', play: '경기 중', ended: '경기 종료' };
    $('phaseLabel').textContent = labels[room.phase];
    $('startBtn').classList.toggle('hidden', !editable);
    const dealing = !!pending && editable;
    $('startBtn').textContent = dealing ? '▶ 이 카드로 시작' : room.phase === 'ended' ? '▶ 새 카드로 다시 시작' : '▶ 카드 나눠주고 시작';
    $('dealBtn').classList.toggle('hidden', !editable);
    $('dealBtn').textContent = dealing ? '🔀 카드 다시 섞기' : '🃏 카드 미리 나누기';
    $('clearDealBtn').classList.toggle('hidden', !dealing);
    const hint = $('dealHint');
    hint.classList.toggle('hidden', !dealing);
    if (dealing) {
      const sel = swapSel && room.players.find(x => x.id === swapSel);
      hint.textContent = hideCards ? '🙈 카드 숨기기 중이라 카드가 안 보여요. [👁 카드 보이기]를 눌러야 보고 바꿀 수 있어요.'
        : sel ? `🔁 ${sel.name}의 카드를 골랐어요. 바꿀 같은 팀 학생의 카드를 누르세요. (다시 누르면 취소)`
        : '🃏 학생들은 아직 카드를 몰라요. 아래 목록에서 카드 두 장(같은 팀)을 차례로 누르면 서로 바뀌어요.';
    }
    $('skipBtn').classList.toggle('hidden', room.phase !== 'strategy');
    $('endBtn').classList.toggle('hidden', room.phase !== 'play' && room.phase !== 'strategy');
    $('lobbyBtn').classList.toggle('hidden', room.phase !== 'ended');
    $('shuffleBtn').disabled = !editable;
    $('botAddBtn').disabled = !editable;
    $('botClearBtn').classList.toggle('hidden', !editable || !room.players.some(p => p.name.startsWith('🤖봇')));
    $('rotateBtn').disabled = !editable;

    $('count').textContent = `${room.players.length} / ${room.settings.maxPlayers}명`;
    for (const t of [0, 1, 2]) {
      const ul = $('list' + t); ul.innerHTML = '';
      const members = room.players.filter(p => p.team === t);
      $('c' + t).textContent = `(${members.length})`;
      for (const p of members) {
        const li = document.createElement('li');
        if (!p.connected) li.classList.add('off');
        if (t !== 2 && !p.alive && room.phase !== 'lobby') li.classList.add('dead');
        const name = document.createElement('span');
        const tp = p.type && p.type !== 'normal' && room.settings.abilityMode !== 'same' ? Abilities.get(p.type).icon + ' ' : '';
        name.textContent = tp + p.name + (p.connected ? '' : ' (접속 끊김)');
        li.appendChild(name);
        const right = document.createElement('span');
        const pc = pending && editable ? pending[p.id] : null;
        const shownCard = pc || (room.phase !== 'lobby' ? cards[p.id] : null);
        if (shownCard && !hideCards) {
          const chip = document.createElement(pc ? 'button' : 'span'); chip.className = 'chip';
          chip.textContent = Rules.cardName(shownCard);
          if (pc) {
            chip.classList.add('swap'); if (swapSel === p.id) chip.classList.add('sel');
            chip.title = '눌러서 고르고, 같은 팀 다른 학생 카드를 누르면 서로 바뀌어요';
            chip.onclick = () => pickSwap(p);
          }
          right.appendChild(chip);
        }
        if (editable) {
          const mv = document.createElement('button'); mv.className = 'ghost'; mv.textContent = '⇄'; mv.title = '팀 바꾸기 (파랑 → 빨강 → 관전)';
          mv.onclick = () => socket.emit('teacher:moveTeam', p.id);
          const kick = document.createElement('button'); kick.className = 'danger'; kick.textContent = '✕'; kick.title = '내보내기';
          kick.onclick = () => { if (confirm(p.name + ' 학생을 내보낼까요?')) socket.emit('teacher:kick', p.id); };
          right.append(' ', mv, ' ', kick);
        }
        li.appendChild(right);
        ul.appendChild(li);
      }
    }
    const n0 = room.players.filter(p => p.team === 0).length, n1 = room.players.filter(p => p.team === 1).length;
    $('oddHint').textContent = n0 !== n1
      ? `팀 인원이 ${n0} : ${n1}로 달라요. 인원을 맞추려면 관전·심판을 활용하세요.`
      : '';

    updateGallery();
    const o = $('ovl');o.parentElement.classList.toggle('lineup91',room.phase==='lobby');
    if (room.phase === 'lobby') {
      o.innerHTML = `학생들이 들어오는 중… (${room.players.length}명)<small>모두 들어오면 [카드 나눠주고 시작]을 누르세요.</small>`;
      o.classList.remove('hidden');
    } else if (room.phase === 'ended') {
      o.innerHTML = (room.winner === null ? '🤝 무승부' : `🏆 ${TEAM[room.winner]} 승리!`) + `<small>${room.result ? room.result.reason : ''}</small>`;
      o.classList.remove('hidden');
    } else o.classList.add('hidden');
  }

  const cv = $('cv'), ctx = cv.getContext('2d');
  let world=null,unavailable=false,lastOverview=-Infinity
  function flatMap(e){
    console.warn('3D 지도 사용 불가',e)
    world?.show(false);unavailable=true
  }
  View3D.create(cv.parentElement).then(v=>{
    world=v;v.auto=false;v.quality=1
    v.canvas.addEventListener('webglcontextlost',flatMap)
  }).catch(flatMap)
  function overview(map,players,looks,types,cards){
    const w=cv.clientWidth,h=cv.clientHeight
    if(!w||!h)return
    const now=performance.now()
    if(now-lastOverview<(room.phase==='lobby'||room.paused?100:32))return
    lastOverview=now
    ctx.setTransform(cv.width/w,0,0,cv.height/h,0,0);ctx.clearRect(0,0,w,h)
    if(!world){
      ctx.fillStyle='#ccdef2';ctx.textAlign='center';ctx.font='bold 16px sans-serif'
      ctx.fillText('3D 경기장 준비 중…',w/2,h/2);return
    }
    world.place(cv,w,h)
    const live=['play','strategy'].includes(room.phase)
    if(room.phase==='lobby'){
      // Arrange both teams in screen-space lanes, independent of map scale.
      const count=[0,0,0]
      players=players.map(p=>{
        const i=count[p.t]++,spec=p.t===2
        const nx=spec?(i%8-3.5)*.18:(p.t===0?-.71:.29)+i%3*.21
        const ny=spec?-.84+Math.floor(i/8)*.13:.56-Math.floor(i/3)*.285
        const offset=world.groundOffset(map,1,nx,ny)
        return {...p,x:map.W/2+offset.x,y:map.H/2+offset.z}
      })
    }
    const actorScale=room.phase==='lobby'?Math.max(1.4,map.H/850):1.15
    world.render({map,players,looks,types,numbers:Object.fromEntries(room.players.map((p,i)=>[p.id,i])),
      air:{x:map.W/2,y:map.H/2,zoom:1},actorScale,mode:'air',myTeam:2,
      state:live?state:null,objective:live?play9.objective:null})
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px sans-serif'
    for(const p of players){
      const [x,y]=world.screenPoint(p.x,p.y,78*actorScale+(p.lift||0))
      const label=p.n+(cards[p.id]?' · '+Rules.cardName(cards[p.id]):'')
      const width=Math.max(12,Math.min(room.phase==="lobby"?w*.098:102,ctx.measureText(label).width+10))
      ctx.fillStyle=!p.a?'#303442bc':['#10499bed','#ac2638ed','#394b60ed'][p.t]
      ctx.beginPath();ctx.roundRect(x-width/2,y-9,width,17,5);ctx.fill()
      ctx.fillStyle='white';ctx.fillText(label,x,y,width-6)
    }
    if(room.phase==='play'){
      const pos={}
      for(const p of players)if(p.a){const [x,y]=world.screenPoint(p.x,p.y,40);pos[p.id]={x,y}}
      Render.drawBursts(ctx,bursts,pos,.75)
    }
    ctx.restore()
  }
  let scale = 1, sizedFor = '';
  window.addEventListener('resize', () => { sizedFor = ''; });

  function frame() {
    requestAnimationFrame(frame);
    if (!room || tv.embedded()) return;
    const map = Maps.buildMap(room.settings.mapId, room.settings.mapSize);
    const key = map.id + map.W;
    if (key !== sizedFor) { scale = Render.fitCanvas(cv, map); sizedFor = key; }
    const looks = {}, types = {};
    for (const p of room.players) { looks[p.id] = p.look; types[p.id] = p.type; }
    const charScale = Math.min(4, Math.max(1, 0.75 * (window.devicePixelRatio || 1) / scale));
    let players;
    if (state && room.phase !== 'lobby') {
      $('timer').textContent = fmt(state.timeLeft);
      $('s0').textContent = state.alive[0]; $('s1').textContent = state.alive[1];
      players = smoother.update(state.players);
    } else {
      $('timer').textContent = '--:--';
      players = Render.lobbyPositions(map, room.players);
    }
    const mapCards = hideCards ? {} : pending && (room.phase === 'lobby' || room.phase === 'ended') ? pending : room.phase === 'lobby' ? {} : cards;
    Render.jumpHeights(players,room.paused,room.phase)
    if(!unavailable)try{return overview(map,players,looks,types,mapCards)}catch(e){flatMap(e)}
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    Render.drawMap(ctx, map);if(['play','strategy'].includes(room.phase))Goals9.draw(ctx,play9.objective,p=>[p.x,p.y],1);
    if (state && (room.phase === 'play' || room.phase === 'strategy')) Render.drawArena(ctx, map, state);
    Render.drawPlayers(ctx, players, { cards: mapCards, cardName: Rules.cardName, looks, types, charScale });
    if (room.phase === 'play') { const pos = {}; for (const p of players) if (p.a) pos[p.id] = p; Render.drawBursts(ctx, bursts, pos, charScale); }
  }
  requestAnimationFrame(frame);

  function sendChat() {
    const t = $('chatIn').value.trim();
    if (!t) return;
    socket.emit('chat', t); $('chatIn').value = '';
  }
  $('chatBtn').onclick = sendChat;
  $('chatIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
  // ---------- 배경음악 (교실 스피커용, 기본 켜짐) ----------
  function setMusicBtn() { $('musicBtn').textContent = Music.isOn() ? '🔊 음악' : '🔇 음악'; $('musicBtn').classList.toggle('on', Music.isOn()); }
  Music.init('teacher', true);
  setMusicBtn();
  $('musicBtn').onclick = () => { Music.toggle(); setMusicBtn(); if (room) Music.update(room.paused?"lobby":room.phase, state ? state.timeLeft : null); };
  setInterval(() => { if (tv.active()) { const f=tv.read(); if(f?.room.phase!=='ended')Music.update(!f || f.room.paused ? 'lobby':f.room.phase,f?.state?.timeLeft); return; } if (room) Music.update(room.paused?"lobby":room.phase, state ? state.timeLeft : null); }, 250);
})();
