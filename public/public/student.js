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
  let lastPhase = null;
  socket.on('room', (r) => {
    // 새 경기가 시작되면 지난 경기 기록 지우기
    if (lastPhase && lastPhase !== r.phase && (r.phase === 'play' || r.phase === 'strategy') && (lastPhase === 'lobby' || lastPhase === 'ended')) clearMatch();
    lastPhase = r.phase;
    room = r; updateUI();
  });
  // 같은 팀 카드 + 우리 첩보원이 알아낸 상대 카드
  let teamCards = {}, exposedCards = {}, known = {};
  socket.on('team', (info) => { teamCards = info.cards || {}; exposedCards = info.exposed || {}; benchKey = '?'; updateUI(); });
  socket.on('fight', (f) => setTimeout(() => addFight(f), 150));
  socket.on('you', (y) => { me = y; updateCard(); updateUI(); drawPreview(); });
  socket.on('state', (s) => { state = s; });
  socket.on('reveal', (list) => { reveal = {}; for (const p of list) reveal[p.id] = p.card; updateUI(); });
  socket.on('reset', () => { reveal = null; state = null; $('feed').innerHTML = ''; galleryDone = false; teamCards = {}; exposedCards = {}; clearMatch(); updateGallery(); });
  let lastDuelAt = 0;
  socket.on('duel', (d) => { if (!me) return; lastDuelAt = Date.now(); known[d.a.id] = d.a.card; known[d.d.id] = d.d.card; Cards.showDuel($('stage'), d, me.id); });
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
      el.className = 'card'; hadCard = false; setCardImg(null);
      return;
    }
    if (!card) {
      $('cardName').textContent = '카드 대기 중';
      $('cardDesc').textContent = '선생님이 게임을 시작하면 카드가 나와요.';
      $('cardAvoid').textContent = '';
      el.className = 'card'; hadCard = false; setCardImg(null);
      return;
    }
    setCardImg(card);
    if (!hadCard) { el.classList.add('hide'); hadCard = true; }
    const info = Rules.cardInfo(card);
    $('cardName').textContent = info.name;
    $('cardDesc').textContent = info.desc;
    $('cardAvoid').textContent = '피해야 할 상대: ' + info.avoid;
    el.classList.toggle('special', info.special);
    el.classList.toggle('out', !me.alive);
  }
  $('card').onclick = () => { if (me && me.card) $('card').classList.toggle('hide'); };
  let imgKey = '';
  function setCardImg(card) {
    const key = card ? JSON.stringify(card) : '';
    if (key === imgKey) return;
    imgKey = key;
    const box = $('cardImg');
    box.classList.toggle('hidden', !card);
    $('card').classList.toggle('withimg', !!card);
    box.innerHTML = card ? '<div class="front">' + Cards.svg(card) + '</div><div class="backside">' + Cards.back() + '</div>' : '';
  }

  // ---------- 경기 끝: 모든 카드 크게 공개 ----------
  let galleryDone = false, galleryTimer = null;
  function openGallery() {
    if (!room || room.phase !== 'ended' || !reveal) return;
    Cards.gallery($('gallery'), {
      players: room.players, cards: reveal, winner: room.winner, reason: room.result && room.result.reason, meId: me && me.id,
      onClose: () => { $('gallery').classList.add('hidden'); $('revealBtn').classList.remove('hidden'); },
    });
    $('gallery').classList.remove('hidden'); $('revealBtn').classList.add('hidden');
  }
  $('revealBtn').onclick = openGallery;
  function updateGallery() {
    const ended = room && room.phase === 'ended' && reveal;
    if (!ended) {
      galleryDone = false; clearTimeout(galleryTimer);
      $('gallery').classList.add('hidden'); $('revealBtn').classList.add('hidden');
      return;
    }
    if (!galleryDone) {
      galleryDone = true;
      // 마지막 대결 장면을 먼저 보여 주고 나서 공개
      galleryTimer = setTimeout(openGallery, Math.max(600, lastDuelAt + 3600 - Date.now()));
    }
  }

  // ---------- 내 능력 ----------
  function abilityHTML(id) {
    const A = Abilities.get(id);
    const div = document.createElement('div'); div.className = 'abil';
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = A.icon;
    const box = document.createElement('span');
    const b = document.createElement('b'); b.textContent = A.name;
    const d = document.createElement('div'); d.textContent = A.desc;
    box.append(b, d); div.append(ic, box);
    return div;
  }
  function updateAbility(spec) {
    $('abilityBox').classList.toggle('hidden', spec);
    if (spec) return;
    const mode = room.settings.abilityMode;
    const mine = room.players.find(p => p.id === me.id);
    const type = (mine && mine.type) || 'normal';
    const editable = room.phase === 'lobby' || room.phase === 'ended';
    const now = $('abilityNow'); now.innerHTML = '';
    const pick = $('abilityPick'); pick.innerHTML = '';
    if (mode === 'same') {
      now.appendChild(abilityHTML('normal'));
      now.lastChild.lastChild.lastChild.textContent = '이번 경기는 모두 같은 능력이에요.';
    } else if (mode === 'random' && editable) {
      now.textContent = '🎲 경기가 시작되면 능력이 무작위로 정해져요.';
    } else {
      now.appendChild(abilityHTML(type));
    }
    const canPick = mode === 'choose' && (editable || room.phase === 'strategy');
    if (mode === 'choose' && room.phase === 'strategy') {
      const tip = document.createElement('div'); tip.className = 'picktip';
      tip.textContent = '🃏 내 카드에 맞는 능력을 골라요! 경기가 시작되면 바꿀 수 없어요.';
      pick.appendChild(tip);
    } else if (mode === 'choose' && room.phase === 'lobby') {
      const tip = document.createElement('div'); tip.className = 'picktip muted';
      tip.textContent = '카드를 받은 뒤 작전 회의 시간에 다시 바꿀 수 있어요.';
      pick.appendChild(tip);
    }
    if (canPick) {
      for (const id of Abilities.CHOOSABLE) {
        const A = Abilities.get(id);
        const btn = document.createElement('button');
        btn.textContent = A.icon + ' ' + A.name;
        btn.title = A.desc;
        if (id === type) btn.classList.add('sel');
        btn.onclick = () => socket.emit('student:type', id);
        pick.appendChild(btn);
      }
    }
  }
  let lastJumpText = '';
  function showJump(mine) {
    let text = '';
    if (mine && mine.a && room.phase === 'play') {
      const jump = mine.jc > 0 ? `점프 ${mine.jc.toFixed(1)}초 뒤` : '점프 준비됨 ✅';
      const stam = mine.tr ? '😮‍💨 지쳤어요! 잠깐 걸으며 쉬세요' : `체력 ${mine.st}%`;
      text = `${stam} · ${jump}`;
    }
    if (text !== lastJumpText) { $('jumpInfo').textContent = text; lastJumpText = text; }
  }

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
    const muted = !spec && !me.alive && (room.phase === 'play' || room.phase === 'strategy');
    $('chatIn').disabled = muted; $('chatBtn').disabled = muted;
    $('chatIn').placeholder = muted ? '🤐 아웃되어서 경기가 끝날 때까지 채팅할 수 없어요' : spec ? '선생님에게 보내는 메시지' : TEAM[me.team] + '에게만 보내는 메시지';
    $('dressBtn').classList.toggle('hidden', room.phase !== 'lobby' && room.phase !== 'ended');
    const mates = room.players.filter(p => p.team === me.team);
    $('mates').innerHTML = '';
    for (const p of mates) {
      const span = document.createElement('span'); span.className = 'mate';
      const dead = !p.alive && room.phase !== 'lobby' && !spec;
      if (dead) span.classList.add('dead');
      const c = teamCards[p.id];
      if (c && room.phase !== 'lobby') { const ic = document.createElement('i'); ic.innerHTML = Cards.svg(c); span.appendChild(ic); }
      span.appendChild(document.createTextNode(p.name + (p.id === me.id ? '(나)' : '') + (dead ? '(아웃)' : '')));
      $('mates').appendChild(span);
    }
    const labels = { lobby: '대기 중', strategy: '작전 회의', play: '경기 중', ended: '경기 종료' };
    $('phaseLabel').textContent = labels[room.phase];
    updateAbility(spec);
    updateGallery();

    const o = $('ovl');
    let html = null;
    if (room.phase === 'lobby') html = spec
      ? '👀 이번 경기는 관전·심판이에요<small>전체 지도를 보며 경기를 지켜봐요.</small>'
      : `${TEAM[me.team]}으로 들어왔어요!<small>선생님이 시작하면 카드가 배분돼요. (현재 ${room.players.length}명 접속)<br>🎨 꾸미기 버튼으로 캐릭터를 바꿀 수 있어요.</small>`;
    else if (room.phase === 'strategy') html = spec ? null : '🗣️ 작전 회의 시간<small>카드를 확인하고 팀 채팅으로 작전을 세우세요.<br>' + (room.settings.abilityMode === 'choose' ? '내 카드에 맞는 <b>능력</b>도 지금 골라요! ' : '') + '상대 팀은 우리 채팅을 볼 수 없어요.</small>';
    else if (room.phase === 'play' && !me.alive && !spec) html = '아웃되었어요 😢<small>전체 지도를 볼 수 있어요. 아웃된 사람은 경기가 끝날 때까지 <b>채팅할 수 없어요.</b> 조용히 응원해 주세요!</small>';
    else if (room.phase === 'ended') {
      const w = room.winner;
      html = (w === null ? '🤝 무승부!' : `🏆 ${TEAM[w]} 승리!`) + `<small>${room.result ? room.result.reason : ''}<br>지도에 모든 카드가 공개되었어요.</small>`;
    }
    if (Date.now() < flashUntil) { /* 잠깐 뜬 안내 메시지 유지 */ }
    else if (html) { o.innerHTML = html; o.classList.remove('hidden'); }
    else o.classList.add('hidden');

    const canAtk = room.phase === 'play' && me.alive && me.card && Rules.canAttack(me.card);
    const showCtl = touch && !spec;
    for (const id of ['joy', 'atk', 'jumpBtn', 'runBtn']) $(id).classList.toggle('hidden', !showCtl);
    $('atk').classList.toggle('no', !canAtk);
    $('atk').textContent = me.card && me.card.type === 'mine' ? '공격 불가' : '잡기!';
  }

  // ---------- 머리 위 카드 · 대결 소식 · 퇴장 장면 · 벤치 ----------
  function headCards() {
    const h = {};
    if (!me || me.team === SPEC) return h;
    for (const id in teamCards) if (id !== me.id) h[id] = teamCards[id]; // 내 카드는 옆 친구가 볼 수 있어서 지도에 안 띄움
    for (const id in exposedCards) h[id] = { ...exposedCards[id], seen: true };
    return h;
  }
  const cardFor = (id) => teamCards[id] || exposedCards[id] || known[id] || null;
  const prevAlive = {}, exits = {};
  let benchKey = '';
  function clearMatch() {
    known = {}; reveal = null; // 지난 경기 카드 공개 지우기
    for (const k in prevAlive) delete prevAlive[k];
    for (const k in exits) delete exits[k];
    $('kfeed').innerHTML = ''; benchKey = '?';
  }
  function trackExits(players) {
    const now = performance.now();
    for (const p of players) {
      if (prevAlive[p.id] === true && !p.a) exits[p.id] = { t0: now, x: p.x, y: p.y, t: p.t };
      prevAlive[p.id] = p.a;
    }
  }
  // 아웃 장면: 상대 팀은 그 자리에서 "아웃!" 하고 사라지고, 우리 팀은 카드를 들고 화면 아래로 빠져나감
  function drawExits(looks, k, v) {
    const now = performance.now();
    const mateExits = [];
    for (const id in exits) {
      const e = exits[id];
      const mate = me && e.t === me.team;
      const u = (now - e.t0) / (mate ? 2000 : 1100);
      if (u >= 1) { e.done = true; continue; }
      if (mate) { mateExits.push([id, e, u]); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      Render.drawCharacter(ctx, e.x, e.y - u * 24, looks[id], { team: e.t, scale: k });
      ctx.globalAlpha = Math.min(1, 2.2 - u * 2);
      ctx.font = `900 ${Math.round(20 * k)}px sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 4 * k; ctx.strokeStyle = '#000'; ctx.strokeText('💥 아웃!', e.x, e.y - 62 * k - u * 30 * k);
      ctx.fillStyle = '#ff5252'; ctx.fillText('💥 아웃!', e.x, e.y - 62 * k - u * 30 * k);
      ctx.restore();
    }
    if (!mateExits.length) return;
    ctx.save();
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    for (const [id, e, u] of mateExits) {
      // 화면 밖에서 아웃돼도 보이도록 화면 가장자리 안쪽에서 시작
      const sx = Math.min(v.w - 50, Math.max(50, v.w / 2 + (e.x - v.cx) * v.zoom));
      const sy = Math.min(v.h - 40, Math.max(150, v.h / 2 + (e.y - v.cy) * v.zoom));
      const hop = u < 0.25 ? Math.sin(u / 0.25 * Math.PI) * 34 : 0;          // 깡충 뛰고
      const fall = u < 0.25 ? 0 : Math.pow((u - 0.25) / 0.75, 2);            // 화면 아래로 쑥
      const x = sx + (v.w / 2 - sx) * fall * 0.6, y = sy - hop + (v.h + 90 - sy) * fall;
      Render.drawCharacter(ctx, x, y, looks[id], { team: e.t, scale: 1.4 });
      const c = teamCards[id], im = c && Render.cardImage(c);
      if (im) {
        const cw = 46, ch = 64;
        ctx.save(); ctx.translate(x, y - 120); ctx.rotate(Math.sin(u * 12) * 0.08);
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-cw / 2 + 3, 4, cw, ch);
        ctx.drawImage(im, -cw / 2, 0, cw, ch); ctx.restore();
      }
      ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
      ctx.strokeText('아웃!', x, y - 128); ctx.fillStyle = '#ff5252'; ctx.fillText('아웃!', x, y - 128);
    }
    ctx.restore();
  }
  // 벤치: 아웃된 우리 팀과 그 카드 (우리 팀에 지금 없는 카드)
  function updateBench(playing) {
    let list = [];
    if (playing && me && me.team !== SPEC) {
      list = room.players.filter(p => p.team === me.team && !p.alive && teamCards[p.id] && (!exits[p.id] || exits[p.id].done));
    }
    const key = list.map(p => p.id).join(',');
    if (key === benchKey) return;
    benchKey = key;
    const b = $('bench');
    b.classList.toggle('hidden', !list.length);
    b.innerHTML = '<div class="btitle">🪑 아웃된 우리 팀</div>';
    for (const p of list) {
      const tile = document.createElement('div'); tile.className = 'btile';
      const c = document.createElement('div'); c.className = 'bcard'; c.innerHTML = Cards.svg(teamCards[p.id]);
      const n = document.createElement('span'); n.textContent = p.name + (p.id === me.id ? '(나)' : '');
      tile.append(c, n); b.appendChild(tile);
    }
  }
  // 대결 소식판: 누가 누구와 대결했고 누가 아웃됐는지 (카드는 내가 알 수 있는 것만)
  function addFight(f) {
    if (!room || room.phase === 'lobby') return;
    const box = $('kfeed');
    const row = document.createElement('div'); row.className = 'krow';
    const side = (p) => {
      const el = document.createElement('div');
      el.className = 'kp' + (p.out ? ' out' : '') + (f.exposed === p.id ? ' seen' : '') + (me && p.id === me.id ? ' me' : '');
      const c = cardFor(p.id);
      const cd = document.createElement('div'); cd.className = 'kc'; cd.innerHTML = c ? Cards.svg(c) : Cards.back();
      const n = document.createElement('span'); n.className = 't' + p.team; n.textContent = p.name;
      el.append(cd, n);
      return el;
    };
    const vs = document.createElement('div'); vs.className = 'kvs'; vs.textContent = '⚔️';
    const res = document.createElement('div'); res.className = 'kres';
    const outs = [f.a, f.d].filter(p => p.out).map(p => p.name);
    const seen = f.exposed ? [f.a, f.d].find(p => p.id === f.exposed) : null;
    res.textContent = (outs.length ? outs.join(', ') + ' 아웃' : '') + (seen ? (outs.length ? ' · ' : '') + seen.name + ' 카드 들킴 🕵️' : '');
    row.append(side(f.a), vs, side(f.d), res);
    box.prepend(row);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { row.classList.add('bye'); setTimeout(() => row.remove(), 400); }, 9000);
  }


  // ---------- 배경음악 ----------
  function setMusicBtn() { $('musicBtn').textContent = Music.isOn() ? '🔊 음악' : '🔇 음악'; $('musicBtn').classList.toggle('on', Music.isOn()); }
  Music.init('student', false);
  setMusicBtn();
  $('musicBtn').onclick = () => { Music.toggle(); setMusicBtn(); if (room) Music.update(room.phase, state ? state.timeLeft : null); };
  setInterval(() => { if (room) Music.update(room.phase, state ? state.timeLeft : null); }, 250);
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
    const looks = {}, types = {};
    for (const p of room.players) { looks[p.id] = p.look; types[p.id] = p.type; }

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
    const playing = room.phase === 'play' || room.phase === 'strategy';
    if (playing) trackExits(players);
    // 경기 중에는 아웃된 사람은 경기장에서 빠짐 (끝나면 다시 보여서 카드 공개)
    const shown = playing ? players.filter(p => p.a) : players;
    Render.drawPlayers(ctx, shown, { meId: me.id, cards, cardName: Rules.cardName, looks, types, charScale, heads: playing ? headCards() : null });
    drawExits(looks, charScale, { dpr, w, h, zoom, cx, cy });
    updateBench(playing);
    showJump(mine);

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
  // 이동: I(위) J(왼쪽) K(아래) L(오른쪽) 또는 방향키 · 달리기: Shift · 점프: 스페이스바 · 잡기: S
  const keys = new Set();
  let joyVec = { x: 0, y: 0 }, runBtn = false;
  const typing = () => document.activeElement && document.activeElement.tagName === 'INPUT';
  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  window.addEventListener('keydown', (e) => {
    if (typing() || !joined || editing) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) socket.emit('student:jump'); return; }
    if (e.code === 'KeyJ') { e.preventDefault(); if (!e.repeat) socket.emit('student:attack'); return; }
    if (MOVE_KEYS.includes(e.code)) { e.preventDefault(); keys.add(e.code); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); runBtn = false; });

  function inputVec() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runBtn;
    if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l, run }; }
    return { x: joyVec.x, y: joyVec.y, run };
  }
  let lastSent = '';
  setInterval(() => {
    if (!joined) return;
    const v = inputVec();
    const key = v.x.toFixed(2) + ',' + v.y.toFixed(2) + ',' + v.run;
    if (key !== lastSent) { socket.emit('student:input', v); lastSent = key; }
  }, 50);

  // 터치 기기: 가상 조이스틱 + 달리기·점프·잡기 버튼
  const touch = 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches;
  $('cardHint').innerHTML = (touch
    ? '카드를 누르면 보이고, 다시 누르면 가려져요.<br>왼쪽 원: 이동 · 달리기 버튼(누르고 있기) · 점프 · 잡기<br>키보드: '
    : '카드를 누르면 보이고/가려져요.<br>') +
    '<b>이동</b> W·A·S·D(또는 방향키) · <b>달리기</b> Shift · <b>점프</b> 스페이스바 · <b>잡기</b> J';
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
  $('jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); socket.emit('student:jump'); });
  const rb = $('runBtn');
  rb.addEventListener('pointerdown', (e) => { e.preventDefault(); rb.setPointerCapture(e.pointerId); runBtn = true; rb.classList.add('on'); });
  const runEnd = () => { runBtn = false; rb.classList.remove('on'); };
  rb.addEventListener('pointerup', runEnd); rb.addEventListener('pointercancel', runEnd);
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
