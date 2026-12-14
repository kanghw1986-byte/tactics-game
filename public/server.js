// 택틱스 게임 서버
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const Rules = require('./public/shared/rules.js');
const Looks = require('./public/shared/looks.js');
const Abilities = require('./public/shared/abilities.js');
const { MAPS, SIZES, buildMap } = require('./public/shared/maps.js');

const PORT = process.env.PORT || 3000;
const TICK_MS = 50;            // 1초에 20번 갱신
const RADIUS = 14;             // 캐릭터 반지름
const ATTACK_REACH = 14;       // 몸이 닿은 뒤 더 뻗을 수 있는 거리
const ATTACK_COOLDOWN = 800;
const SAFE_AFTER_FIGHT = 3000; // 대결 후 살아남은 사람의 보호 시간 (대결 장면을 보는 동안)
const SPEC = 2;                // 관전·심판 자리

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/teacher', (req, res) => res.sendFile(path.join(__dirname, 'public', 'teacher.html')));

const server = http.createServer(app);
const io = new Server(server);

const rooms = new Map();

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

function newCode() {
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
  return code;
}
const newToken = () => crypto.randomBytes(12).toString('hex');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const teamName = t => (t === 0 ? '파랑 팀' : t === 1 ? '빨강 팀' : '관전·심판');

function cleanSettings(s = {}, prev = {}) {
  const base = { maxPlayers: 30, mapId: 'playground', mapSize: 'large', durationMin: 15, strategySec: 120, backOnly: false, bodyBlock: true, abilityMode: 'choose', ...prev };
  return {
    maxPlayers: clamp(parseInt(s.maxPlayers ?? base.maxPlayers, 10) || 30, 2, 60),
    mapId: MAPS[s.mapId] ? s.mapId : base.mapId,
    mapSize: SIZES[s.mapSize] ? s.mapSize : base.mapSize,
    durationMin: clamp(parseInt(s.durationMin ?? base.durationMin, 10) || 15, 1, 40),
    strategySec: clamp(parseInt(s.strategySec ?? base.strategySec, 10) || 0, 0, 600),
    backOnly: s.backOnly !== undefined ? !!s.backOnly : base.backOnly,
    bodyBlock: s.bodyBlock !== undefined ? !!s.bodyBlock : base.bodyBlock,
    abilityMode: Abilities.MODES[s.abilityMode] ? s.abilityMode : base.abilityMode,
  };
}

// ---------- 충돌 처리 ----------
// skipLow: 점프 중에는 낮은 장애물(벤치, 콘, 허들 등)을 무시
function pushOut(p, map, skipLow = false) {
  const R = p.r || RADIUS;
  for (let iter = 0; iter < 3; iter++) {
    for (const o of map.obstacles) {
      if (skipLow && o.low) continue;
      if (o.shape === 'circle') {
        const dx = p.x - o.x, dy = p.y - o.y;
        const d = Math.hypot(dx, dy), min = o.r + R;
        if (d < min) {
          const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
          p.x = o.x + nx * min; p.y = o.y + ny * min;
        }
      } else {
        const cx = clamp(p.x, o.x, o.x + o.w), cy = clamp(p.y, o.y, o.y + o.h);
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d < R) {
          if (d > 0) {
            p.x = cx + (dx / d) * R; p.y = cy + (dy / d) * R;
          } else { // 중심이 사각형 안에 들어간 경우: 가장 가까운 변으로 밀어냄
            const left = p.x - o.x, right = o.x + o.w - p.x, top = p.y - o.y, bottom = o.y + o.h - p.y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) p.x = o.x - R; else if (m === right) p.x = o.x + o.w + R;
            else if (m === top) p.y = o.y - R; else p.y = o.y + o.h + R;
          }
        }
      }
    }
    p.x = clamp(p.x, R, map.W - R);
    p.y = clamp(p.y, R, map.H - R);
  }
}

function insideLow(p, map) {
  const R = p.r || RADIUS;
  return map.obstacles.some(o => o.low && (o.shape === 'circle'
    ? Math.hypot(p.x - o.x, p.y - o.y) < o.r + R
    : p.x > o.x - R && p.x < o.x + o.w + R && p.y > o.y - R && p.y < o.y + o.h + R));
}

// 몸으로 길 막기: 살아 있는 캐릭터끼리는 겹치지 않음.
// 가만히 서 있는 사람은 밀리지 않음. 단, 덩치가 2배 이상 큰 사람(수비수)은 작은 사람을 밀 수 있음
function separatePlayers(room) {
  const list = [...room.players.values()].filter(p => p.alive && p.team !== SPEC && p.card && !p.jumping);
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const min = a.r + b.r;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; } // 완전히 겹친 경우
        const nx = dx / d, ny = dy / d, overlap = min - Math.min(d, min);
        let sa, sb; // 각자 밀려나는 비율
        if (a.moving && b.moving) { sa = b.mass / (a.mass + b.mass); sb = 1 - sa; }
        else if (a.moving !== b.moving) {
          const mover = a.moving ? a : b, stander = a.moving ? b : a;
          let sm = 1; // 움직이는 사람이 전부 비켜 감
          if (mover.mass >= stander.mass * 2) sm = stander.mass / (mover.mass + stander.mass);
          sa = a === mover ? sm : 1 - sm; sb = 1 - sa;
        } else { sa = sb = 0.5; }
        a.x -= nx * overlap * sa; a.y -= ny * overlap * sa;
        b.x += nx * overlap * sb; b.y += ny * overlap * sb;
        pushOut(a, room.map); pushOut(b, room.map);
        moved = true;
      }
    }
    if (!moved) break;
  }
}
function blocked(x, y, obstacles, pad) {
  return obstacles.some(o => {
    if (o.shape === 'circle') return Math.hypot(x - o.x, y - o.y) < o.r + pad;
    return x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad;
  });
}

function spawnPoint(team, map, taken) {
  const zw = map.zone - 60;
  for (let i = 0; i < 400; i++) {
    const x = team === 0 ? 40 + Math.random() * zw : map.W - 40 - Math.random() * zw;
    const y = 50 + Math.random() * (map.H - 100);
    if (blocked(x, y, map.obstacles, RADIUS + 6)) continue;
    if (taken.some(t => Math.hypot(t.x - x, t.y - y) < RADIUS * 3) && i < 300) continue;
    return { x, y };
  }
  return { x: team === 0 ? 60 : map.W - 60, y: map.H / 2 };
}

// ---------- 방 정보 보내기 ----------
function playerList(room) {
  return [...room.players.values()].map(p => ({
    id: p.id, name: p.name, team: p.team, connected: p.connected, alive: p.alive, look: p.look, type: p.type,
  }));
}

function sendLobby(room) {
  io.to(room.code).emit('room', {
    code: room.code, phase: room.phase, settings: room.settings,
    players: playerList(room), winner: room.winner, result: room.result,
  });
}

function sendCard(room, p) {
  if (!p.socketId) return;
  io.to(p.socketId).emit('you', {
    id: p.id, name: p.name, team: p.team, card: p.card, alive: p.alive, look: p.look,
    intel: room.intel[p.team] || [],
  });
}

// 같은 팀 카드 + 우리 첩보원이 알아낸 상대 카드 (팀원에게만)
function teamInfo(room, team) {
  const cards = {};
  for (const p of members(room, team)) if (p.card) cards[p.id] = p.card;
  return { cards, exposed: (room.exposed && room.exposed[team]) || {} };
}
function sendTeam(room) {
  for (const t of [0, 1]) io.to(room.code + ':t' + t).emit('team', teamInfo(room, t));
}

function setTeam(room, p, team) {
  const s = io.sockets.sockets.get(p.socketId);
  if (s) { s.leave(room.code + ':t' + p.team); s.join(room.code + ':t' + team); }
  p.team = team;
}

function addLog(room, text, team = null) {
  const item = { t: Date.now(), text, team };
  room.log.push(item);
  if (room.log.length > 200) room.log.shift();
  if (team === null) io.to(room.code).emit('event', item);
  else {
    io.to(room.code + ':t' + team).emit('event', item);
    io.to(room.code + ':teacher').emit('event', item);
  }
}

function sendChat(room, msg) {
  if (msg.team === null) io.to(room.code).emit('chat', msg);
  else {
    io.to(room.code + ':t' + msg.team).emit('chat', msg);
    io.to(room.code + ':teacher').emit('chat', msg);
  }
}

const members = (room, team) => [...room.players.values()].filter(p => p.team === team);

// ---------- 게임 진행 ----------
function startGame(room) {
  room.map = buildMap(room.settings.mapId, room.settings.mapSize);
  room.intel = { 0: [], 1: [], 2: [] };
  room.exposed = { 0: {}, 1: {} };
  room.log = [];
  room.winner = null;
  room.result = null;
  const taken = [];
  for (const team of [0, 1]) {
    const list = members(room, team);
    const deck = Rules.shuffle(Rules.buildDeck(list.length));
    list.forEach((p, i) => {
      p.card = deck[i];
      p.alive = true;
      const pos = spawnPoint(team, room.map, taken);
      taken.push(pos);
      p.x = pos.x; p.y = pos.y;
      p.fx = team === 0 ? 1 : -1; p.fy = 0;
      p.input = { x: 0, y: 0, run: false };
      p.lastAttack = 0; p.safeUntil = 0;
      // 능력 정하기
      const mode = room.settings.abilityMode;
      if (mode === 'same') p.type = 'normal';
      else if (mode === 'random') p.type = Abilities.CHOOSABLE[Math.floor(Math.random() * Abilities.CHOOSABLE.length)];
      else if (!Abilities.TYPES[p.type]) p.type = 'normal';
      const A = Abilities.get(p.type);
      p.r = A.radius; p.mass = A.mass;
      p.st = A.stamina; p.tired = false;
      p.jumping = false; p.jumpReady = 0;
    });
  }
  for (const p of members(room, SPEC)) { p.card = null; p.alive = false; }
  room.size = [members(room, 0).length, members(room, 1).length];
  room.phase = room.settings.strategySec > 0 ? 'strategy' : 'play';
  room.phaseEndsAt = Date.now() + (room.phase === 'strategy'
    ? room.settings.strategySec * 1000 : room.settings.durationMin * 60000);
  for (const p of room.players.values()) sendCard(room, p);
  sendTeam(room);
  sendTeacherCards(room);
  sendLobby(room);
  addLog(room, room.phase === 'strategy' ? '🗣️ 작전 회의 시간입니다. 팀 채팅으로 작전을 세우세요!' : '🏁 경기 시작!');
}

function sendTeacherCards(room) {
  const cards = {};
  for (const p of room.players.values()) if (p.card) cards[p.id] = p.card;
  io.to(room.code + ':teacher').emit('cards', cards);
}

function endGame(room, winner, reason) {
  room.phase = 'ended';
  room.winner = winner;
  room.result = { reason };
  const reveal = [...room.players.values()].filter(p => p.card).map(p => ({ id: p.id, card: p.card }));
  room.reveal = reveal;
  io.to(room.code).emit('reveal', reveal);
  sendLobby(room);
  addLog(room, winner === null ? '🤝 무승부! ' + reason : `🏆 ${teamName(winner)} 승리! ${reason}`);
}

function aliveCount(room, team) {
  let n = 0;
  for (const p of room.players.values()) if (p.team === team && p.alive) n++;
  return n;
}

// 시간이 끝났을 때: 인원이 다르면 "살아남은 비율"로 비교
function judgeBySurvivors(room, prefix) {
  const a = [aliveCount(room, 0), aliveCount(room, 1)];
  const n = room.size || [1, 1];
  const r = [a[0] / Math.max(1, n[0]), a[1] / Math.max(1, n[1])];
  const pct = (i) => Math.round(r[i] * 100) + '%';
  let detail;
  if (n[0] === n[1]) detail = `살아남은 인원 파랑 ${a[0]} : 빨강 ${a[1]}`;
  else detail = `살아남은 비율 파랑 ${a[0]}/${n[0]}명(${pct(0)}) : 빨강 ${a[1]}/${n[1]}명(${pct(1)})`;
  const winner = Math.abs(r[0] - r[1]) < 1e-9 ? null : (r[0] > r[1] ? 0 : 1);
  endGame(room, winner, `${prefix} (${detail})`);
}

function attack(room, a) {
  const now = Date.now();
  if (room.phase !== 'play' || !a.alive || !a.card || !Rules.canAttack(a.card) || a.jumping) return;
  if (now - a.lastAttack < ATTACK_COOLDOWN) return;
  a.lastAttack = now;
  let target = null, best = Infinity;
  for (const d of room.players.values()) {
    if (d.team === a.team || d.team === SPEC || !d.alive || d.safeUntil > now || d.jumping) continue;
    const dist = Math.hypot(d.x - a.x, d.y - a.y);
    if (dist > a.r + d.r + ATTACK_REACH || dist >= best) continue;
    if (room.settings.backOnly) {
      // 상대가 바라보는 방향의 반대쪽(등 뒤)에서만 잡을 수 있음
      const dot = (a.x - d.x) * d.fx + (a.y - d.y) * d.fy;
      if (dot > 0) continue;
    }
    target = d; best = dist;
  }
  if (!target) { io.to(a.socketId).emit('miss'); return; }

  const r = Rules.resolve(a.card, target.card);
  const outs = [];
  if (r.attackerOut) { a.alive = false; outs.push(a); }
  if (r.defenderOut) { target.alive = false; outs.push(target); }
  for (const p of [a, target]) if (p.alive) p.safeUntil = now + SAFE_AFTER_FIGHT;

  // 대결 장면: 두 사람에게 서로의 카드와 이유를 보여 줌 (선생님 화면에도)
  const side = (p) => ({ id: p.id, name: p.name, team: p.team, card: p.card, out: !p.alive });
  // 첩보원과 대결한 상대: 아웃되지 않고 카드가 첩보원 팀에게 공개됨
  const exposed = r.exposeDefender ? target : r.exposeAttacker ? a : null;
  if (exposed) room.exposed[1 - exposed.team][exposed.id] = exposed.card;
  const duel = { a: side(a), d: side(target), exposed: exposed ? exposed.id : null, reason: Rules.explain(a.card, target.card) };
  for (const p of [a, target]) if (p.socketId) io.to(p.socketId).emit('duel', duel);
  io.to(room.code + ':teacher').emit('duel', duel);
  // 모두에게: 누가 누구와 대결했고 누가 아웃됐는지 (카드는 빼고)
  const pub = (p) => ({ id: p.id, name: p.name, team: p.team, out: !p.alive });
  io.to(room.code).emit('fight', { a: pub(a), d: pub(target), exposed: duel.exposed });

  const outText = outs.length ? outs.map(p => p.name).join(', ') + ' 아웃' : '아무도 아웃되지 않음';
  addLog(room, `⚔️ ${a.name}(${teamName(a.team)})이(가) ${target.name}(${teamName(target.team)})을(를) 잡았습니다 → ${outText}`);

  // 첩보원: 상대 계급을 우리 팀에게 알려줌 (지도에서도 그 상대 머리 위에 카드가 보임)
  for (const [spy, other] of [[a, target], [target, a]]) {
    if (spy.card.type === 'spy' && other.card.type !== 'spy') {
      const info = `🕵️ 첩보원 ${spy.name}의 보고: ${other.name}의 계급은 [${Rules.cardName(other.card)}] 입니다. 이제 지도에서 ${other.name} 머리 위에 카드가 보여요.`;
      room.intel[spy.team].push(info);
      addLog(room, info, spy.team);
    }
  }
  for (const p of [a, target]) sendCard(room, p);
  sendTeam(room);
  sendLobby(room);

  const kingOut = outs.find(p => p.card.type === 'king');
  if (kingOut) return endGame(room, 1 - kingOut.team, `${teamName(kingOut.team)}의 왕이 잡혔습니다.`);
  for (const t of [0, 1]) {
    if (aliveCount(room, t) === 0) return endGame(room, 1 - t, `${teamName(t)}이 모두 아웃되었습니다.`);
  }
}

function tick(room, dt) {
  const now = Date.now();
  if (room.phase === 'strategy' && now >= room.phaseEndsAt) {
    room.phase = 'play';
    room.phaseEndsAt = now + room.settings.durationMin * 60000;
    sendLobby(room);
    addLog(room, '🏁 경기 시작! 상대 팀의 왕을 찾아 잡으세요.');
  }
  if (room.phase === 'play' && now >= room.phaseEndsAt) return judgeBySurvivors(room, '시간 종료');
  if (room.phase !== 'play' && room.phase !== 'strategy') return;

  if (room.phase === 'play') {
    for (const p of room.players.values()) {
      if (!p.alive || p.team === SPEC || !p.card) continue;
      const A = Abilities.get(p.type);
      if (p.jumping) { // 점프 중: 정해진 방향으로 빠르게 날아감, 낮은 장애물은 넘어감
        const v = A.jump / Abilities.JUMP_TIME;
        p.x += p.jdx * v * dt; p.y += p.jdy * v * dt;
        pushOut(p, room.map, true);
        if (now >= p.jumpEnd) {
          // 착지할 곳이 낮은 장애물 위라면 조금 더 날아가서 내려옴
          if (insideLow(p, room.map) && now < p.jumpEnd + 300) continue;
          p.jumping = false;
          pushOut(p, room.map);
        }
        p.moving = true;
        continue;
      }
      const { x, y } = p.input;
      const len = Math.hypot(x, y);
      p.moving = len > 0.05;
      const running = p.moving && p.input.run && !p.tired;
      if (running) {
        p.st -= A.drain * dt;
        if (p.st <= 0) { p.st = 0; p.tired = true; }
      } else {
        p.st = Math.min(A.stamina, p.st + A.regen * dt);
        if (p.tired && p.st >= A.stamina * Abilities.TIRED_UNTIL) p.tired = false;
      }
      if (p.moving) {
        const speed = running ? A.run : A.walk * (p.tired ? Abilities.TIRED_SLOW : 1);
        const k = Math.min(1, len) / len;
        p.x += x * k * speed * dt; p.y += y * k * speed * dt;
        p.fx = x / len; p.fy = y / len;
        pushOut(p, room.map);
      }
    }
    if (room.settings.bodyBlock) separatePlayers(room);
  }
  const state = {
    phase: room.phase,
    timeLeft: Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000)),
    players: [...room.players.values()].filter(p => p.team !== SPEC && p.card).map(p => ({
      id: p.id, n: p.name, t: p.team, x: Math.round(p.x), y: Math.round(p.y),
      fx: +p.fx.toFixed(2), fy: +p.fy.toFixed(2), a: p.alive, s: p.safeUntil > now,
      ty: p.type, j: !!p.jumping, tr: !!p.tired,
      st: Math.round((p.st || 0) / Abilities.get(p.type).stamina * 100),
      jc: Math.max(0, Math.ceil(((p.jumpReady || 0) - now) / 100)) / 10,
    })),
    alive: [aliveCount(room, 0), aliveCount(room, 1)],
  };
  io.to(room.code).emit('state', state);
}

let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = (now - last) / 1000; last = now;
  for (const room of rooms.values()) tick(room, dt);
  // 3시간 동안 아무 일 없는 방 정리
  for (const [code, room] of rooms) if (now - room.touched > 3 * 3600 * 1000) rooms.delete(code);
}, TICK_MS);

// ---------- 소켓 이벤트 ----------
io.on('connection', (socket) => {
  let room = null, player = null, isTeacher = false;
  let lastChat = 0;

  const touch = () => { if (room) room.touched = Date.now(); };
  const teacherOnly = (fn) => (...args) => { if (room && isTeacher) { touch(); fn(...args); } };
  const editable = () => room.phase === 'lobby' || room.phase === 'ended';

  function joinTeacher(r) {
    room = r; isTeacher = true;
    socket.join(r.code); socket.join(r.code + ':teacher');
    socket.emit('teacher:ok', { code: r.code, token: r.teacherToken, addresses: lanAddresses(), port: PORT });
    sendLobby(r);
    if (r.phase !== 'lobby') sendTeacherCards(r);
    socket.emit('log', r.log);
    socket.emit('chatlog', r.chat);
  }

  socket.on('teacher:create', (settings) => {
    const code = newCode();
    const r = {
      code, teacherToken: newToken(), settings: cleanSettings(settings), phase: 'lobby',
      players: new Map(), chat: [], log: [], intel: { 0: [], 1: [], 2: [] }, winner: null, result: null,
      map: null, size: [0, 0], phaseEndsAt: 0, touched: Date.now(),
    };
    rooms.set(code, r);
    joinTeacher(r);
  });

  socket.on('teacher:rejoin', ({ code, token } = {}) => {
    const r = rooms.get(String(code));
    if (!r || r.teacherToken !== token) return socket.emit('teacher:gone');
    joinTeacher(r);
  });

  socket.on('teacher:settings', teacherOnly((s) => {
    if (!editable()) return;
    room.settings = cleanSettings(s, room.settings);
    sendLobby(room);
  }));

  // 팀 바꾸기: 파랑 → 빨강 → 관전·심판 → 파랑
  socket.on('teacher:moveTeam', teacherOnly((id, to) => {
    const p = room.players.get(id);
    if (!p || !editable()) return;
    const next = [0, 1, SPEC].includes(to) ? to : (p.team + 1) % 3;
    setTeam(room, p, next);
    sendCard(room, p);
    sendLobby(room);
  }));

  socket.on('teacher:shuffleTeams', teacherOnly(() => {
    if (!editable()) return;
    const list = Rules.shuffle([...room.players.values()].filter(p => p.team !== SPEC));
    list.forEach((p, i) => { setTeam(room, p, i % 2); sendCard(room, p); });
    sendLobby(room);
  }));

  // 관전·심판 자리를 다음 사람에게 넘기기 (홀수 인원일 때 돌아가며 쉬기)
  socket.on('teacher:rotateSpectator', teacherOnly(() => {
    if (!editable()) return;
    const all = [...room.players.values()];
    const spec = all.filter(p => p.team === SPEC);
    const playing = all.filter(p => p.team !== SPEC);
    if (!playing.length) return;
    room.specHistory = room.specHistory || new Set();
    for (const p of spec) room.specHistory.add(p.id);
    // 팀 인원이 다르면 많은 팀에서 뽑아 균형을 맞춤
    const n0 = playing.filter(p => p.team === 0).length, n1 = playing.length - n0;
    const from = spec.length === 0 && n0 !== n1 ? playing.filter(p => p.team === (n0 > n1 ? 0 : 1)) : playing;
    let pool = from.filter(p => !room.specHistory.has(p.id));
    if (!pool.length) { for (const p of from) room.specHistory.delete(p.id); pool = from; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const freedTeam = pick.team;
    setTeam(room, pick, SPEC); sendCard(room, pick);
    // 쉬던 사람은 빈 자리(방금 뺀 사람의 팀)로 들어감
    for (const p of spec) { setTeam(room, p, freedTeam); sendCard(room, p); }
    sendLobby(room);
  }));

  socket.on('teacher:kick', teacherOnly((id) => {
    const p = room.players.get(id);
    if (!p) return;
    room.players.delete(id);
    const s = io.sockets.sockets.get(p.socketId);
    if (s) { s.emit('kicked'); s.disconnect(true); }
    sendLobby(room);
  }));

  socket.on('teacher:start', teacherOnly(() => {
    if (!editable()) return;
    if (members(room, 0).length < 1 || members(room, 1).length < 1) {
      return socket.emit('toast', '두 팀 모두 1명 이상 있어야 시작할 수 있어요.');
    }
    startGame(room);
  }));

  socket.on('teacher:skipStrategy', teacherOnly(() => {
    if (room.phase === 'strategy') room.phaseEndsAt = Date.now();
  }));

  socket.on('teacher:end', teacherOnly(() => {
    if (room.phase !== 'play' && room.phase !== 'strategy') return;
    judgeBySurvivors(room, '선생님이 경기를 끝냈습니다');
  }));

  socket.on('teacher:lobby', teacherOnly(() => {
    room.phase = 'lobby';
    for (const p of room.players.values()) { p.card = null; p.alive = true; }
    room.intel = { 0: [], 1: [], 2: [] };
    room.exposed = { 0: {}, 1: {} };
    room.chat = [];
    io.to(room.code).emit('reset');
    for (const p of room.players.values()) sendCard(room, p);
    sendLobby(room);
  }));

  socket.on('student:join', ({ code, name, token, look } = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const r = rooms.get(String(code || '').trim());
    if (!r) return reply({ error: '방 코드를 찾을 수 없어요. 선생님께 코드를 다시 확인하세요.' });
    name = String(name || '').trim().slice(0, 10);
    if (!name) return reply({ error: '이름을 입력하세요.' });

    let p = [...r.players.values()].find(x => token && x.token === token);
    if (!p) {
      if (r.phase !== 'lobby' && r.phase !== 'ended') return reply({ error: '이미 경기가 진행 중이에요. 다음 경기에 참여하세요.' });
      if (r.players.size >= r.settings.maxPlayers) return reply({ error: '방 인원이 가득 찼어요.' });
      if ([...r.players.values()].some(x => x.name === name)) return reply({ error: '같은 이름이 이미 있어요. 다른 이름(예: 이름+번호)을 써 주세요.' });
      const n0 = members(r, 0).length, n1 = members(r, 1).length;
      p = {
        id: newToken().slice(0, 8), token: newToken(), name, team: n0 <= n1 ? 0 : 1,
        card: null, alive: true, x: 0, y: 0, fx: 1, fy: 0, input: { x: 0, y: 0 }, lastAttack: 0, safeUntil: 0,
        type: 'normal', r: RADIUS, mass: 1,
      };
      r.players.set(p.id, p);
    }
    if (look) p.look = Looks.clean(look);
    if (!p.look) p.look = Looks.random();
    const prev = p.socketId && io.sockets.sockets.get(p.socketId);
    p.socketId = socket.id; p.connected = true;
    if (prev && prev.id !== socket.id) prev.disconnect(true);
    room = r; player = p; touch();
    socket.join(r.code); socket.join(r.code + ':t' + p.team);
    reply({ ok: true, token: p.token });
    sendCard(r, p);
    if (p.team !== SPEC) socket.emit('team', teamInfo(r, p.team));
    sendLobby(r);
    socket.emit('log', r.log.filter(l => l.team === null || l.team === p.team));
    socket.emit('chatlog', r.chat.filter(c => c.team === null || c.team === p.team));
    if (r.phase === 'ended' && r.reveal) socket.emit('reveal', r.reveal);
  });

  socket.on('student:look', (look) => {
    if (!player || !room || !editable()) return;
    player.look = Looks.clean(look);
    sendCard(room, player);
    sendLobby(room);
  });

  socket.on('student:input', (v) => {
    if (!player || !v) return;
    const x = Number(v.x) || 0, y = Number(v.y) || 0;
    player.input = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), run: !!v.run };
  });

  // 점프: 움직이는 방향(서 있으면 바라보는 방향)으로 짧게 뛰어오름
  socket.on('student:jump', () => {
    const p = player;
    if (!p || !room || room.phase !== 'play' || !p.alive || !p.card || p.jumping) return;
    const now = Date.now();
    if (now < p.jumpReady || p.st < Abilities.JUMP_COST) return;
    const A = Abilities.get(p.type);
    const len = Math.hypot(p.input.x, p.input.y);
    p.jdx = len > 0.05 ? p.input.x / len : p.fx;
    p.jdy = len > 0.05 ? p.input.y / len : p.fy;
    p.st -= Abilities.JUMP_COST;
    p.jumping = true;
    p.jumpEnd = now + Abilities.JUMP_TIME * 1000;
    p.jumpReady = now + A.jumpCd * 1000;
    touch();
  });

  // 능력 유형 고르기 ("학생이 직접 고르기" 모드일 때)
  // 대기실에서 미리 고르고, 카드를 받은 뒤 작전 회의 시간에 다시 바꿀 수 있음. 경기가 시작되면 고정.
  socket.on('student:type', (type) => {
    if (!player || !room || room.settings.abilityMode !== 'choose') return;
    const inStrategy = room.phase === 'strategy' && player.team !== SPEC;
    if (!editable() && !inStrategy) return;
    if (!Abilities.TYPES[type]) return;
    player.type = type;
    if (inStrategy) { // 이미 경기장에 서 있으니 크기·무게·체력을 바로 적용
      const A = Abilities.get(type);
      player.r = A.radius; player.mass = A.mass; player.st = A.stamina; player.tired = false;
    }
    sendLobby(room);
  });

  socket.on('student:attack', () => { if (room && player) { touch(); attack(room, player); } });

  socket.on('chat', (text) => {
    if (!room) return;
    const now = Date.now();
    if (now - lastChat < 500) return;
    lastChat = now;
    text = String(text || '').trim().slice(0, 100);
    if (!text) return;
    // 아웃된 학생은 경기 중 채팅 금지 (잡힌 상대의 카드를 알려 줄 수 없게)
    if (!isTeacher && player && player.team !== SPEC && !player.alive && (room.phase === 'play' || room.phase === 'strategy')) return;
    let msg;
    if (isTeacher) msg = { from: '선생님', team: null, text, teacher: true };
    else if (player) msg = { from: player.name, team: player.team, text, out: !player.alive && player.team !== SPEC };
    else return;
    msg.t = now;
    room.chat.push(msg);
    if (room.chat.length > 300) room.chat.shift();
    sendChat(room, msg);
  });

  socket.on('disconnect', () => {
    if (player && room && player.socketId === socket.id) {
      player.connected = false;
      player.input = { x: 0, y: 0 };
      // 대기실에서 나가면 명단에서 뺌 (같은 탭에서 다시 들어오면 새로 등록)
      if (room.phase === 'lobby') room.players.delete(player.id);
      sendLobby(room);
    }
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('==============================================');
  console.log('  택틱스 게임 서버가 켜졌어요!');
  console.log('');
  console.log('  [선생님] 이 PC에서 열기:  http://localhost:' + PORT + '/teacher');
  const addrs = lanAddresses();
  if (addrs.length) {
    console.log('  [학생]   같은 와이파이에서 접속할 주소:');
    for (const a of addrs) console.log('           http://' + a + ':' + PORT);
  }
  console.log('');
  console.log('  끝내려면 이 창을 닫거나 Ctrl+C 를 누르세요.');
  console.log('==============================================');
});
