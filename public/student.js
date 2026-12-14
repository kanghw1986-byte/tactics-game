(function () {
  const $ = (id) => document.getElementById(id);
  const socket = io();
  const TEAM = ['파랑 팀', '빨강 팀', '관전·심판'];
  const SPEC = 2;
  const VIEW = 850; // 카메라가 보여주는 넓이(게임 속 거리)

  let room = null, me = null, state = null, reveal = null;
  let joined = null; // {code, name}
  let editing = false; // 대기실에서 꾸미기 다시 열었는지
  const smoother = Render.Smoother();

  // ---------- 캐릭터 꾸미기 ----------
  let look = (() => {
    try { const l = JSON.parse(localStorage.getItem('tactics:look')); if (l) return Looks.clean(l); } catch (e) {}
    return Looks.random();
  })();
  const pv = $('pv'), pctx = pv.getContext('2d');
  function drawPreview() {
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.clearRect(0, 0, pv.width, pv.height);
    Render.drawCharacter(pctx, 100, 165, look, { team: me ? me.team : 0, scale: 3.6, fx: 0, fy: 0.3 });
  }
  function buildParts() {
    const box = $('parts'); box.innerHTML = '';
    for (const part of Looks.PARTS) {
      const row = document.createElement('div'); row.className = 'part';
      const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = part.label;
      const prev = document.createElement('button'); prev.textContent = '◀';
      const val = document.createElement('span'); val.className = 'val';
      const next = document.createElement('button'); next.textContent = '▶';
      const show = () => {
        val.innerHTML = '';
        if (part.colors) { const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = part.colors[look[part.key]]; val.appendChild(sw); }
        val.appendChild(document.createTextNode(part.names[look[part.key]]));
      };
      const step = (d) => { look[part.key] = (look[part.key] + d + part.names.length) % part.names.length; show(); changed(); };
      prev.onclick = () => step(-1); next.onclick = () => step(1);
      show();
      row.append(lbl, prev, val, next);
      box.appendChild(row);
    }
  }
  function changed() {
    localStorage.setItem('tactics:look', JSON.stringify(look));
    drawPreview();
  }
  $('rand').onclick = () => { look = Looks.random(); buildParts(); changed(); };
  buildParts(); drawPreview();

  // ---------- 입장 ----------
  const params = new URLSearchParams(location.search);
  $('code').value = params.get('code') || localStorage.getItem('tactics:lastCode') || '';
  $('name').value = localStorage.getItem('tactics:name') || '';

  function showGame() {
    $('join').classList.add('hidden'); $('game').classList.remove('hidden');
    resize();
  }

  function join(code, name) {
    const token = sessionStorage.getItem('tactics:token:' + code) || '';
    socket.emit('student:join', { code, name, token, look }, (res) => {
      if (res.error) {
        $('joinErr').textContent = res.error;
        sessionStorage.removeItem('tactics:me');
        joined = null;
        $('join').classList.remove('hidden'); $('game').classList.add('hidden');
        return;
      }
      sessionStorage.setItem('tactics:token:' + code, res.token);
      localStorage.setItem('tactics:lastCode', code);
      localStorage.setItem('tactics:name', name);
      sessionStorage.setItem('tactics:me', JSON.stringify({ code, name }));
      joined = { code, name };
      if (!editing) showGame();
    });
  }
  $('joinBtn').onclick = () => {
    if (editing) { // 대기실에서 꾸미기 저장
      socket.emit('student:look', look);
      editing = false; setJoinMode(); showGame();
      return;
    }
    $('joinErr').textContent = '';
    join($('code').value.trim(), $('name').value.trim());
  };
  $('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });

  function setJoinMode() {
    $('idFields').classList.toggle('hidden', editing);
    $('joinBtn').textContent = editing ? '저장하고 돌아가기' : '입장하기';
    $('joinSub').textContent = editing ? '캐릭터를 바꾸면 모두의 화면에 바로 보여요.' : '선생님이 알려준 방 코드와 내 이름을 입력하고, 내 캐릭터를 꾸며 보세요.';
  }
  $('dressBtn').onclick = () => {
    if (!room || (room.phase !== 'lobby' && room.phase !== 'ended')) return;
    editing = true; setJoinMode(); drawPreview();
    $('game').classList.add('hidden'); $('join').classList.remove('hidden');
  };

  // 새로고침하면 같은 탭에서는 자동으로 다시 입장
  const saved = JSON.parse(sessionStorage.getItem('tactics:me') || 'null');
  const urlCode = params.get('code');
  if (saved && (!urlCode || urlCode === saved.code) && sessionStorage.getItem('tactics:token:' + saved.code)) {
    $('code').value = saved.code; $('name').value = saved.name;
    join(saved.code, saved.name);
  }

  // 연결이 끊겼다 다시 붙으면 자동으로 재입장
  socket.on('connect', () => { if (joined) join(joined.code, joined.name); });
  socket.on('kicked', () => {
    joined = null;
    sessionStorage.removeItem('tactics:me');
    alert('선생님이 방에서 내보냈어요.');
    location.reload();
  });

  // ---------- 서버 메시지 ----------
  socket.on('room', (r) => { room = r; updateUI(); });
  socket.on('you', (y) => { me = y; updateCard(); updateUI(); drawPreview(); });
  socket.on('state', (s) => { state = s; });
  socket.on('reveal', (list) => { reveal = {}; for (const p of list) reveal[p.id] = p.card; });
  socket.on('reset', () => { reveal = null; state = null; $('feed').innerHTML = ''; });
  socket.on('log', (items) => { for (const it of items) addEvent(it); });
  socket.on('event', addEvent);
  socket.on('chatlog', (items) => { for (const m of items) addChat(m); });
  socket.on('chat', addChat);
  socket.on('miss', () => flash('가까이에 잡을 수 있는 상대가 없어요'));

  function addLine(cls, text) {
    const feed = $('feed');
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
    const div = document.createElement('div');
    div.className = cls; div.textContent = text;
    feed.appendChild(div);
    while (feed.children.length > 150) feed.firstChild.remove();
    if (nearBottom) feed.scrollTop = feed.scrollHeight;
  }
  function addEvent(it) { addLine(it.team !== null ? 'intel' : 'ev', it.text); }
  function addChat(m) {
    if (m.teacher) addLine('tch', '📢 선생님: ' + m.text);
    else addLine('', `${m.from}${m.out ? '(아웃)' : ''}: ${m.text}`);
  }

  let flashTimer = null, flashUntil = 0;
  function flash(text) {
    const o = $('ovl');
    o.classList.remove('hidden'); o.textContent = text;
    flashUntil = Date.now() + 1200;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(updateUI, 1250);
  }

  let hadCard = false;
  function updateCard() {
    const card = me && me.card;
    const el = $('card');
    if (me && me.team === SPEC) {
      $('cardName').textContent = '👀 관전·심판';
      $('cardDesc').textContent = '이번 경기는 쉬면서 전체 지도를 보며 경기를 지켜봐요. 다음 경기에는 선수로 뛰어요.';
      $('cardAvoid').textContent = '메시지는 선생님에게만 전달돼요.';
      el.className = 'card'; hadCard = false;
      return;
    }
    if (!card) {
      $('cardName').textContent = '카드 대기 중';
      $('cardDesc').textContent = '선생님이 게임을 시작하면 카드가 나와요.';
      $('cardAvoid').textContent = '';
      el.className = 'card'; hadCard = false;
      return;
    }
    if (!hadCard) { el.classList.add('hide'); hadCard = true; }
    const info = Rules.cardInfo(card);
    $('cardName').textContent = info.name;
    $('cardDesc').textContent = info.desc;
    $('cardAvoid').textContent = '피해야 할 상대: ' + info.avoid;
    el.classList.toggle('special', info.special);
    el.classList.toggle('out', !me.alive);
  }
  $('card').onclick = () => { if (me && me.card) $('card').classList.toggle('hide'); };

  function fmt(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function updateUI() {
    if (!room || !me) return;
    const spec = me.team === SPEC;
    $('meName').textContent = me.name;
    $('meTeam').textContent = TEAM[me.team];
    $('meTeam').className = 't' + me.team;
    $('chatIn').placeholder = spec ? '선생님에게 보내는 메시지' : TEAM[me.team] + '에게만 보내는 메시지';
    $('dressBtn').classList.toggle('hidden', room.phase !== 'lobby' && room.phase !== 'ended');
    const mates = room.players.filter(p => p.team === me.team);
    $('mates').innerHTML = '';
    for (const p of mates) {
      const span = document.createElement('span');
      const dead = !p.alive && room.phase !== 'lobby' && !spec;
      span.textContent = p.name + (dead ? '(아웃)' : '');
      if (dead) span.style.textDecoration = 'line-through';
      $('mates').appendChild(span);
      $('mates').appendChild(document.createTextNode('  '));
    }
    const labels = { lobby: '대기 중', strategy: '작전 회의', play: '경기 중', ended: '경기 종료' };
    $('phaseLabel').textContent = labels[room.phase];

    const o = $('ovl');
    let html = null;
    if (room.phase === 'lobby') html = spec
      ? '👀 이번 경기는 관전·심판이에요<small>전체 지도를 보며 경기를 지켜봐요.</small>'
      : `${TEAM[me.team]}으로 들어왔어요!<small>선생님이 시작하면 카드가 배분돼요. (현재 ${room.players.length}명 접속)<br>🎨 꾸미기 버튼으로 캐릭터를 바꿀 수 있어요.</small>`;
    else if (room.phase === 'strategy') html = spec ? null : '🗣️ 작전 회의 시간<small>카드를 확인하고 팀 채팅으로 작전을 세우세요.<br>상대 팀은 우리 채팅을 볼 수 없어요.</small>';
    else if (room.phase === 'play' && !me.alive && !spec) html = '아웃되었어요 😢<small>전체 지도를 볼 수 있어요. 팀 채팅으로 우리 팀을 도와주세요.</small>';
    else if (room.phase === 'ended') {
      const w = room.winner;
      html = (w === null ? '🤝 무승부!' : `🏆 ${TEAM[w]} 승리!`) + `<small>${room.result ? room.result.reason : ''}<br>지도에 모든 카드가 공개되었어요.</small>`;
    }
    if (Date.now() < flashUntil) { /* 잠깐 뜬 안내 메시지 유지 */ }
    else if (html) { o.innerHTML = html; o.classList.remove('hidden'); }
    else o.classList.add('hidden');

    const canAtk = room.phase === 'play' && me.alive && me.card && Rules.canAttack(me.card);
    const showCtl = touch && !spec;
    $('joy').classList.toggle('hidden', !showCtl); $('atk').classList.toggle('hidden', !showCtl);
    $('atk').classList.toggle('no', !canAtk);
    $('atk').textContent = me.card && me.card.type === 'mine' ? '공격 불가' : '잡기!';
  }

  // ---------- 그리기 (카메라) ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  let view = { dpr: 1, w: 1, h: 1 };
  function resize() { view = Render.fillCanvas(cv); }
  window.addEventListener('resize', resize);
  let cam = null;

  function frame() {
    requestAnimationFrame(frame);
    if (!room || !me) return;
    const map = Maps.buildMap(room.settings.mapId, room.settings.mapSize);
    const looks = {};
    for (const p of room.players) looks[p.id] = p.look;

    let players, mine = null;
    if (state && room.phase !== 'lobby') {
      players = smoother.update(state.players);
      mine = players.find(p => p.id === me.id);
      $('timer').textContent = fmt(state.timeLeft);
      $('s0').textContent = state.alive[0]; $('s1').textContent = state.alive[1];
    } else {
      players = Render.lobbyPositions(map, room.players);
      $('timer').textContent = '--:--';
    }

    const { dpr, w, h } = view;
    const fit = Math.min(w / map.W, h / map.H);
    const follow = mine && mine.a && room.phase !== 'ended';
    let zoom, cx, cy;
    if (follow) {
      zoom = Math.max(fit, Math.max(w, h) / VIEW);
      const hw = w / 2 / zoom, hh = h / 2 / zoom;
      const tx = map.W <= hw * 2 ? map.W / 2 : Math.min(Math.max(mine.x, hw), map.W - hw);
      const ty = map.H <= hh * 2 ? map.H / 2 : Math.min(Math.max(mine.y, hh), map.H - hh);
      if (!cam || cam.zoom !== zoom) cam = { x: tx, y: ty, zoom };
      cam.x += (tx - cam.x) * 0.25; cam.y += (ty - cam.y) * 0.25;
      cx = cam.x; cy = cam.y;
    } else {
      zoom = fit; cx = map.W / 2; cy = map.H / 2; cam = null;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d2330'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cx * zoom), dpr * (h / 2 - cy * zoom));
    Render.drawMap(ctx, map);

    const cards = {};
    if (reveal) Object.assign(cards, reveal); // 내 계급은 지도에 표시하지 않음 (옆 친구가 볼 수 있어서)
    const charScale = follow ? 1 : Math.min(4, Math.max(1, 0.6 / zoom));
    Render.drawPlayers(ctx, players, { meId: me.id, cards, cardName: Rules.cardName, looks, charScale });

    // 미니맵 (내 위치와 우리 팀만 표시)
    if (follow && map.W > VIEW) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mw = Math.min(180, w * 0.32);
      Render.drawMinimap(ctx, map, w - mw - 12, 12, mw, players, me.id, me.team);
      // 미니맵에 지금 보이는 영역 표시
      const sc = mw / map.W;
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(w - mw - 12 + (cx - w / 2 / zoom) * sc, 12 + (cy - h / 2 / zoom) * sc, w / zoom * sc, h / zoom * sc);
    }
  }
  requestAnimationFrame(frame);

  // ---------- 조작 ----------
  const keys = new Set();
  let joyVec = { x: 0, y: 0 };
  const typing = () => document.activeElement && document.activeElement.tagName === 'INPUT';
  window.addEventListener('keydown', (e) => {
    if (typing() || !joined || editing) return;
    if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); socket.emit('student:attack'); return; }
    keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function inputVec() {
    let x = 0, y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; }
    return joyVec;
  }
  let lastSent = '';
  setInterval(() => {
    if (!joined) return;
    const v = inputVec();
    const key = v.x.toFixed(2) + ',' + v.y.toFixed(2);
    if (key !== lastSent) { socket.emit('student:input', v); lastSent = key; }
  }, 50);

  // 터치 기기: 가상 조이스틱 + 잡기 버튼
  const touch = 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches;
  $('cardHint').textContent = touch
    ? '카드를 누르면 보이고, 다시 누르면 가려져요. 왼쪽 원으로 움직이고 잡기 버튼으로 잡아요.'
    : '카드를 누르면 보이고/가려져요. 이동: 방향키 또는 WASD · 잡기: 스페이스바';
  const joy = $('joy'), knob = $('knob');
  let joyId = null;
  function joyMove(e) {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec = d < 8 ? { x: 0, y: 0 } : { x: dx / max, y: dy / max };
  }
  joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; joyVec = { x: 0, y: 0 }; knob.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  $('atk').addEventListener('pointerdown', (e) => { e.preventDefault(); socket.emit('student:attack'); });

  // ---------- 채팅 ----------
  function sendChat() {
    const t = $('chatIn').value.trim();
    if (!t) return;
    socket.emit('chat', t); $('chatIn').value = '';
  }
  $('chatBtn').onclick = sendChat;
  $('chatIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChat();
    if (e.key === 'Escape') $('chatIn').blur();
  });
})();
