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
const Physics = require('./public/shared/physics.js');
const { MAPS, SIZES, buildMap } = require('./public/shared/maps.js');
const RADARS = { off: '안 보임', radar: '레이더 (15초마다 2초)', always: '항상 보임' };
// 테스트용으로만 바꾸는 값 (평소에는 환경 변수가 없어서 기본값)
const SKILL_FIRST_MS = process.env.SKILL_FIRST_SEC !== undefined ? Number(process.env.SKILL_FIRST_SEC) * 1000 : Abilities.SKILL_FIRST * 1000;
// 인터넷이 느린 상황 흉내 (테스트할 때만): 서버로 오고 가는 신호를 늦춤
const TEST_LAG_MS = Number(process.env.TEST_LAG_MS || 0);
const ZONE_LATE_MS = process.env.ZONE_LATE_SEC !== undefined ? Number(process.env.ZONE_LATE_SEC) * 1000 : 60000;

const PORT = process.env.PORT || 3000;
const TICK_MS = 50;            // 1초에 20번 갱신
const RADIUS = 14;             // 캐릭터 반지름
const ATTACK_REACH = 14;       // 몸이 닿은 뒤 더 뻗을 수 있는 거리
const ATTACK_COOLDOWN = Physics.ATTACK_COOLDOWN;
const SAFE_AFTER_FIGHT = 3000; // 대결 후 살아남은 사람의 보호 시간 (대결 장면을 보는 동안)
const SPEC = 2;                // 관전·심판 자리

const app = express();
const modelZip=require('zlib').gzipSync(require('fs').readFileSync(path.join(__dirname,'public/art/runners.json')))
app.get('/art/runners.json',(req,res,next)=>{
 res.vary('Accept-Encoding')
 if(!req.acceptsEncodings('gzip'))return next()
 res.type('json').set('Content-Encoding','gzip').send(modelZip)
})
app.use(express.static(path.join(__dirname, 'public')));
// 3D 화면용 무료 도구(Three.js) – 3D를 켠 학생만 내려받음
app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'three', 'build'), { maxAge: '7d' }));
app.get('/teacher', (req, res) => res.sendFile(path.join(__dirname, 'public', 'teacher.html')));

const server = http.createServer(app);
const io = new Server(server);
const Modes=require('./modes');
const Wire = require('./public/shared/state-wire');
const baselines = new WeakMap(); // transport only, never written to the database
const compactGroup = code => code + ':wire83';
function subscribeState(socket, room) {
  socket.join(room.code);
  if(socket.handshake.auth?.wire !== Wire.version)return;
  socket.join(compactGroup(room.code));
  baselines.delete(room); // new recipients need the next frame in full
}
function broadcastState(room,state,force=false) {
  const group=compactGroup(room.code);
  const members=io.sockets.adapter.rooms;
  const count=members.get(group)?.size||0;
  const old=baselines.get(room);
  const seq=old?old.seq+1:0;
  const data=!force && count && old ? Wire.encode(old.state,state,seq) : null;
  if(!data)io.to(room.code).emit('state',state);
  else {
    io.to(group).emit('d83',data);
    // Old browser tabs and test clients still receive V8.2 JSON.
    if((members.get(room.code)?.size||0)>count)io.to(room.code).except(group).emit('state',state);
  }
  if(count)baselines.set(room,{state,seq:data?seq:0});
  else baselines.delete(room);
}

const rooms = new Map();

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

const diagnostics=new WeakMap(), handovers=new WeakMap(), totals=new WeakMap()
setInterval(()=>{
 for(const r of rooms.values()){
  if(!io.sockets.adapter.rooms.has(r.code+':teacher'))continue
  const rows=[...r.players.values()].filter(p=>!p.bot).map(p=>({id:p.id,...(p.connected?diagnostics.get(p):{})}))
  io.to(r.code+':teacher').emit('health9',{rows,bytes:totals.get(r)||0,storage:storeOK})
 }
},3000).unref()
function newCode() {
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
  return code;
}
const newToken = () => crypto.randomBytes(12).toString('hex');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const teamName = t => (t === 0 ? '파랑 팀' : t === 1 ? '빨강 팀' : '관전·심판');

function cleanSettings(s = {}, prev = {}) {
  const base = { maxPlayers: 30, mapId: 'playground', mapSize: 'large', durationMin: 15, strategySec: 120, backOnly: false, bodyBlock: true, abilityMode: 'choose',
    shrink: true, radar: 'radar', skills: true, ...prev };
  return {
    mode:['classic','escort','hill','flag','revive','fog','survival'].includes(s.mode)?s.mode:base.mode||'classic',
    fair:s.fair??base.fair??false,protect:!!(s.protect??base.protect), tactics:s.tactics??base.tactics??true,
    highlights:s.highlights??base.highlights??true,
    maxPlayers: clamp(parseInt(s.maxPlayers ?? base.maxPlayers, 10) || 30, 2, 60),
    mapId: MAPS[s.mapId] ? s.mapId : base.mapId,
    mapSize: SIZES[s.mapSize] ? s.mapSize : base.mapSize,
    durationMin: clamp(parseInt(s.durationMin ?? base.durationMin, 10) || 15, 1, 40),
    strategySec: clamp(parseInt(s.strategySec ?? base.strategySec, 10) || 0, 0, 600),
    backOnly: s.backOnly !== undefined ? !!s.backOnly : base.backOnly,
    bodyBlock: s.bodyBlock !== undefined ? !!s.bodyBlock : base.bodyBlock,
    abilityMode: Abilities.MODES[s.abilityMode] ? s.abilityMode : base.abilityMode,
    shrink: s.shrink !== undefined ? !!s.shrink : base.shrink,
    radar: RADARS[s.radar] ? s.radar : base.radar,
    skills: s.skills !== undefined ? !!s.skills : base.skills,
  };
}

// ---------- 충돌 처리 ----------
// 지도 장애물 + 수비수가 세운 바리케이드
const obstaclesOf = (room) => (room.walls && room.walls.length ? room.map.obstacles.concat(room.walls) : room.map.obstacles);
// skip: 'low'면 점프 중이라 낮은 장애물(벤치, 콘, 허들 등) 무시, 'all'이면 슈퍼 점프라 모두 무시
function pushOut(p, room, skip) { Physics.pushOut(p, obstaclesOf(room), room.map.W, room.map.H, skip); }

// 몸으로 길 막기: 살아 있는 캐릭터끼리는 겹치지 않음.
// 가만히 서 있는 사람은 밀리지 않음. 단, 덩치가 2배 이상 큰 사람(수비수)은 작은 사람을 밀 수 있음
function separatePlayers(room) {
  const list = [...room.players.values()].filter(p => p.alive && p.team !== SPEC && p.card);
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const hit=Physics.contact(a,b)
        if(!hit||hit.overlap<.0001)continue
        const {nx,ny,overlap}=hit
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
        for(const p of [a,b])pushOut(p,room,p.jumping?(p.superJ?'all':'low'):undefined);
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

// ---------- 시작 전에 카드 미리 나누기 (선생님만 봄, 같은 팀끼리 바꿀 수 있음) ----------
// room.pending = { cards: {id: 카드}, teams: {id: 팀} } – 학생에게는 경기를 시작할 때 보냄
function dealPending(room) {
  const cards = {}, teams = {};
  for (const t of [0, 1]) {
    const list = members(room, t);
    const deck = Rules.shuffle(Rules.buildDeck(list.length));
    list.forEach((p, i) => { cards[p.id] = deck[i]; teams[p.id] = t; });
  }
  room.pending = { cards, teams };
  sendPending(room);
}
// 미리 나눈 뒤 참가자나 팀이 바뀌지 않았는지
function pendingValid(room) {
  const pd = room.pending;
  if (!pd) return false;
  let n = 0;
  for (const p of room.players.values()) {
    if (p.team === SPEC) { if (p.id in pd.teams) return false; continue; }
    if (pd.teams[p.id] !== p.team) return false;
    n++;
  }
  return n === Object.keys(pd.teams).length;
}
function sendPending(room, note) {
  io.to(room.code + ':teacher').emit('pending', room.pending ? room.pending.cards : null, note || null);
}

function sendLobby(room) {
  if (room.pending && !pendingValid(room)) {
    room.pending = null;
    sendPending(room, '참가자나 팀이 바뀌어서 미리 나눈 카드를 지웠어요. 다시 [🃏 카드 미리 나누기]를 눌러 주세요.');
  }
  io.to(room.code + ':teacher').emit('broadcastStats', {
    fights:room.fightCount || 0, first:room.firstCatch || '',
    catches:Object.fromEntries([...room.players.values()].map(p=>[p.id,p.catches || 0]))
  });
  io.to(room.code).emit('room', {
    code: room.code, phase: room.phase, settings: room.settings,
    paused:!!room.pausedAt,wins:room.wins||[0,0],round:room.round||0,players: playerList(room), winner: room.winner, result: room.result,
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
function freeze(r){
 if(r.pausedAt)return
 r.pausedAt=Date.now()
 for(const p of r.players.values())p.input={x:0,y:0,run:false}
}
function resume(r){
 if(!r.pausedAt)return
 const delta=Date.now()-r.pausedAt
 function shift(o,keys){for(const k of keys)if(o[k])o[k]+=delta}
 shift(r,['phaseEndsAt','zoneStart','playStart'])
 for(const w of r.walls||[])shift(w,['until'])
 for(const p of r.players.values()){
   shift(p,['lastAttack','safeUntil','jumpReady','jumpEnd','effectUntil','skillReady','outAt','respawn','lastSignal'])
   if(p.bot)shift(p.bot,['next','chaseEnd','restUntil','wUntil'])
   p.hist=[]
 }
 r.pausedAt=0
}
function results(r,winner){
 const now=Date.now()
 const rows=[...r.players.values()].filter(p=>p.card).map(p=>{
   const time=Math.max(0,Math.floor(((p.outAt||now)-(r.playStart||now)-(p.deadMs||0))/1000))
   const catches=p.catches||0,score=catches*3+(p.alive?1:0)
   p.points=(p.points||0)+score
   return {defenses:p.defenses||0,reports:p.reports||0,assists:p.assists||0,comeback:p.comeback||0,name:p.name,id:p.id,team:p.team,catches,time,meters:Math.round((p.distance||0)/44),alive:p.alive,score,total:p.points}
 }).sort((a,b)=>b.score-a.score||b.time-a.time||b.meters-a.meters)
 r.wins=r.wins||[0,0];if(winner!==null)r.wins[winner]++
 r.round=(r.round||0)+1
 return rows
}
function balance(r){
 const players=[...r.players.values()].filter(p=>p.team!==SPEC).sort((a,b)=>(b.points||0)-(a.points||0))
 let sum=[0,0],n=[0,0]
 for(const p of players){let t=n[0]!==n[1]?+(n[0]>n[1]):+(sum[0]>sum[1])
   setTeam(r,p,t);n[t]++;sum[t]+=p.points||0;sendCard(r,p)}
 sendLobby(r)
}
function expireLobby(r,p){
 if(p.bot||p.connected)return
 const sid=p.socketId
 setTimeout(()=>{if(r.phase==='lobby'&&!p.connected&&p.socketId===sid&&r.players.get(p.id)===p){r.players.delete(p.id);sendLobby(r)}},30000).unref()
}
function checkpoint(r){
 const {map,players,...rest}=r
 return JSON.stringify({...rest,chat:[],log:[],specHistory:[...(r.specHistory||[])],players:[...players],saved:Date.now()})
}
let pool,writing=false,storeOK=false
async function recover(){
 if(process.env.npm_lifecycle_event==="test"||!process.env.TACTICS_DATABASE_URL)return
 pool=new (require('pg').Pool)({connectionString:process.env.TACTICS_DATABASE_URL,max:2,connectionTimeoutMillis:4500})
 pool.on('error',()=>console.warn('저장소 연결 확인 필요'))
 await pool.query('CREATE TABLE IF NOT EXISTS tactics_rooms(code text primary key, stamp bigint, data jsonb)')
 const now=Date.now()
 const {rows}=await pool.query('SELECT data FROM tactics_rooms WHERE stamp>$1',[now-10800000])
 for(const {data:r} of rows){
   if(!r||!r.players||!r.settings)continue
   r.specHistory=new Set(Array.isArray(r.specHistory)?r.specHistory:[]);r.players=new Map(r.players);r.map=buildMap(r.settings.mapId,r.settings.mapSize)
   r.touched=now;r.settings=cleanSettings(r.settings);r.plans||=[[],[]];r.objective||=Modes.create(r.map,blocked)
   for(const p of r.players.values()){p.connected=!!p.bot;p.socketId=null;p.input={x:0,y:0};if(r.phase==='lobby')expireLobby(r,p)}
   if(['play','strategy'].includes(r.phase))r.pausedAt=r.pausedAt||r.saved
   rooms.set(r.code,r)
 }
 storeOK=true
}
async function saveRooms(){
 if(!pool||writing)return
 writing=true
 try{
  for(const r of rooms.values())await pool.query('INSERT INTO tactics_rooms VALUES ($1,$2,$3) ON CONFLICT(code) DO UPDATE SET data=EXCLUDED.data, stamp=EXCLUDED.stamp',[r.code,r.touched,checkpoint(r)])
  await pool.query('DELETE FROM tactics_rooms WHERE stamp<$1',[Date.now()-10800000])
  storeOK=true
 }catch{storeOK=false;console.warn('경기 자동 저장 실패')}finally{writing=false}
}

function startGame(room) {
 baselines.delete(room);
 room.plans=[[],[]];room.lastObjective='';room.fightCount=0;room.firstCatch='';
 room.playStart=0;room.pausedAt=0;room.snapshot=null
 for(const p of room.players.values()){p.deadMs=0;p.defenses=0;p.reports=0;p.assists=0;p.comeback=0;p.lastSignal=0;p.respawn=0;p.outAt=0;p.catches=0;p.distance=0;p.lastPos=null;p.input={x:0,y:0}}

  room.map = buildMap(room.settings.mapId, room.settings.mapSize);
  room.objective=Modes.create(room.map,blocked);
  room.intel = { 0: [], 1: [], 2: [] };
  room.exposed = { 0: {}, 1: {} };
  room.log = [];
  room.winner = null;
  room.result = null;
  const taken = [];
  // 선생님이 미리 나눈(바꾼) 카드가 있으면 그대로 씀
  const pre = pendingValid(room) ? room.pending.cards : null;
  room.pending = null;
  sendPending(room);
  for (const team of [0, 1]) {
    const list = members(room, team);
    const deck = Rules.shuffle(Rules.buildDeck(list.length));
    list.forEach((p, i) => {
      p.card = pre ? pre[p.id] : deck[i];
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
      p.effect = null; p.effectUntil = 0; p.skillReady = 0; p.outside = 0; p.hist = []; p.zoneOut = false; p.superJ = false;
    });
  }
  for (const p of members(room, SPEC)) { p.card = null; p.alive = false; }
  room.size = [members(room, 0).length, members(room, 1).length];
  room.walls = []; room.zoneStart = null;
  if (room.settings.strategySec > 0) {
    room.phase = 'strategy';
    room.phaseEndsAt = Date.now() + room.settings.strategySec * 1000;
  } else beginPlay(room, Date.now());
  for (const p of room.players.values()) sendCard(room, p);
  sendTeam(room);
  sendTeacherCards(room);
  sendLobby(room);
  addLog(room, room.phase === 'strategy' ? '🗣️ 작전 회의 시간입니다. 팀 채팅으로 작전을 세우세요!' : '🏁 경기 시작!');
}

// 경기 시작 (작전 회의가 끝났을 때 또는 바로 시작할 때)
function beginPlay(room, now) {
  room.phase = 'play';
  room.playStart = now;
  room.phaseEndsAt = now + room.settings.durationMin * 60000;
  for (const p of room.players.values()) p.skillReady = now + SKILL_FIRST_MS;
}

// 대결이 아닌 이유로 아웃 (경기장 밖에 너무 오래 있음)
function eliminate(room, p, why) {
  p.outAt=Date.now();p.alive = false; p.effect = null;
  addLog(room, `🔴 ${p.name}(${teamName(p.team)})이(가) ${why}`);
  sendCard(room, p);
  sendTeam(room);
  sendLobby(room);
  return checkEnd(room, [p]);
}

// 왕이 아웃됐거나 한 팀이 모두 아웃되면 경기 끝
function checkEnd(room, outs) {
  if(Modes.points(room.settings.mode)){
    for(const p of outs)p.respawn=Date.now()+8000
    return false
  }
  if(room.settings.mode==='survival'&&!aliveCount(room,0)&&!aliveCount(room,1)){endGame(room,null,'양 팀 동시 전멸');return true}
  if(room.settings.mode!=='survival'){
  const kingOut = outs.find(p => p.card && p.card.type === 'king');
  if (kingOut) { endGame(room, 1 - kingOut.team, `${teamName(kingOut.team)}의 왕이 ${kingOut.zoneOut ? '경기장 밖에서 아웃되었습니다' : '잡혔습니다'}.`); return true; }
  }
  for (const t of [0, 1]) {
    if (aliveCount(room, t) === 0) { endGame(room, 1 - t, `${teamName(t)}이 모두 아웃되었습니다.`); return true; }
  }
  return false;
}

function sendTeacherCards(room) {
  const cards = {};
  for (const p of room.players.values()) if (p.card) cards[p.id] = p.card;
  io.to(room.code + ':teacher').emit('cards', cards);
}

function endGame(room, winner, reason) {
  resume(room);room.phase = 'ended';
  room.winner = winner;
  room.result = { id:newToken(),reason,rows:results(room,winner) };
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
  if(Modes.points(room.settings.mode)&&room.objective){
    const [a,b]=room.objective.score.map(Math.floor)
    return endGame(room,a===b?null:a>b?0:1,prefix+' · 목표 점수 '+a+' : '+b)
  }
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

// 잠깐 전(ms) 그 사람이 있던 자리 (화면에 조금 늦게 보이는 만큼 되돌려 봄)
function posAt(p, t) {
  const h = p.hist;
  if (!h || !h.length) return p;
  for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) return { x: h[i][1], y: h[i][2] };
  return { x: h[0][1], y: h[0][2] };
}

// v: 학생 화면이 보낸 {x, y, lag} – 내 화면 속 내 위치와, 상대가 화면에 늦게 보이는 시간
// 학생 화면에서 "닿았는데" 못 잡는 일이 없도록, 서버 위치와 화면 속 위치 중 가까운 쪽으로 판정 (조금 넉넉하게)
function attack(room, a, v) {
  const now = Date.now();
  if (room.phase !== 'play' || !a.alive || !a.card || !Rules.canAttack(a.card) || a.jumping) return;
  if (room.settings.fair && a.safeUntil>now) return;
  if (now - a.lastAttack < ATTACK_COOLDOWN) { if(a.socketId)io.to(a.socketId).emit('catchWait',ATTACK_COOLDOWN-(now-a.lastAttack)); return; }
  a.lastAttack = now;
  if (a.effect === 'hide') a.effect = null; // 숨기 중에 잡기를 하면 숨기가 풀림
  const from = [{ x: a.x, y: a.y }];
  if (v && Number.isFinite(v.x) && Number.isFinite(v.y) && Math.hypot(v.x - a.x, v.y - a.y) < 90) from.push({ x: v.x, y: v.y });
  const lag = clamp(Number(v && v.lag) || 0, 0, 300);
  let target = null, best = Infinity;
  for (const d of room.players.values()) {
    if (d.team === a.team || d.team === SPEC || !d.alive || d.safeUntil > now || d.jumping) continue;
    const seen = [d, posAt(d, now - lag)];
    let dist = Infinity;
    for (const f of from) for (const s of seen) dist = Math.min(dist, Math.hypot(s.x - f.x, s.y - f.y));
    if (dist > a.r + d.r + ATTACK_REACH || dist >= best) continue;
    if (room.settings.backOnly) {
      // 상대가 바라보는 방향의 반대쪽(등 뒤)에서만 잡을 수 있음
      const dot = (a.x - d.x) * d.fx + (a.y - d.y) * d.fy;
      if (dot > 0) continue;
    }
    target = d; best = dist;
  }
  if (!target) { if (a.socketId) io.to(a.socketId).emit('miss'); return; }

  const counts=[aliveCount(room,0),aliveCount(room,1)]
  const r = Rules.resolve(a.card, target.card);
  const outs = [];
  if (r.attackerOut) { a.outAt=now;target.catches++;a.alive = false; outs.push(a); }
  if (r.defenderOut) {target.outAt=now;a.catches++; target.alive = false; outs.push(target); }
  for(const victim of outs){
    const w=victim===a?target:a
    if(room.settings.mode==='revive')room.objective.score[w.team]++
    if(counts[w.team]<counts[victim.team])w.comeback++
    const mates=members(room,w.team).filter(p=>p.alive&&p!==w&&Math.hypot(p.x-w.x,p.y-w.y)<165)
    if(mates.some(p=>p.card?.type==='king'))w.defenses++
    for(const p of mates)p.assists++
  }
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
  room.fightCount=(room.fightCount||0)+1;
  if (!room.firstCatch && outs.length) room.firstCatch=[target.alive?'':a.name,a.alive?'':target.name].filter(Boolean).join(' · ');
  io.to(room.code).emit('fight', { a: pub(a), d: pub(target), exposed: duel.exposed });

  const outText = outs.length ? outs.map(p => p.name).join(', ') + ' 아웃' : '아무도 아웃되지 않음';
  addLog(room, `⚔️ ${a.name}(${teamName(a.team)})이(가) ${target.name}(${teamName(target.team)})을(를) 잡았습니다 → ${outText}`);

  // 첩보원: 상대 계급을 우리 팀에게 알려줌 (지도에서도 그 상대 머리 위에 카드가 보임)
  for (const [spy, other] of [[a, target], [target, a]]) {
    if (spy.card.type === 'spy' && other.card.type !== 'spy') {
      spy.reports++;const info = `🕵️ 첩보원 ${spy.name}의 보고: ${other.name}의 계급은 [${Rules.cardName(other.card)}] 입니다. 이제 지도에서 ${other.name} 머리 위에 카드가 보여요.`;
      room.intel[spy.team].push(info);
      addLog(room, info, spy.team);
    }
  }
  for (const p of [a, target]) sendCard(room, p);
  sendTeam(room);
  sendLobby(room);
  checkEnd(room, outs);
}

// ---------- 스킬 (K) ----------
function startJump(p, superJ, now) {
  const A = Abilities.get(p.type);
  const len = Math.hypot(p.input.x, p.input.y);
  p.jdx = len > 0.05 ? p.input.x / len : p.fx;
  p.jdy = len > 0.05 ? p.input.y / len : p.fy;
  const time = superJ ? Abilities.SUPER_JUMP.time : Abilities.JUMP_TIME;
  const dist = A.jump * (superJ ? Abilities.SUPER_JUMP.dist : 1);
  p.jumpV = dist / time;
  p.superJ = superJ;
  p.jumping = true;
  p.jumpEnd = now + time * 1000;
}

function useSkill(room, p) {
  const now = Date.now();
  if (room.phase !== 'play' || !room.settings.skills || !p.alive || !p.card || p.team === SPEC) return;
  if (now < p.skillReady) {
    if (p.socketId) io.to(p.socketId).emit('skillwait', Math.ceil((p.skillReady - now) / 1000));
    return;
  }
  const S = Abilities.skillOf(p.type);
  if (p.jumping) return;
  p.skillReady = now + Abilities.SKILL_CD * 1000;
  let n = 0;
  if (S.id === 'cheer') {
    for (const q of members(room, p.team)) {
      if (!q.alive || Math.hypot(q.x - p.x, q.y - p.y) > Abilities.CHEER_RANGE) continue;
      q.st = Abilities.get(q.type).stamina; q.tired = false; n++;
    }
  } else if (S.id === 'wall') {
    // 바라보는 쪽에 바라보는 방향과 가로로 벽 세우기
    const horiz = Math.abs(p.fx) >= Math.abs(p.fy);
    const L = 130, T = 22, gap = p.r + 34;
    const w = horiz ? T : L, h = horiz ? L : T;
    const cx = p.x + (horiz ? Math.sign(p.fx || 1) * gap : 0), cy = p.y + (horiz ? 0 : Math.sign(p.fy || 1) * gap);
    const wall = { shape: 'rect', x: clamp(cx - w / 2, 0, room.map.W - w), y: clamp(cy - h / 2, 0, room.map.H - h), w, h,
      until: now + S.dur * 1000, team: p.team, color: '#8d6e63', label: '' };
    room.walls.push(wall);
    for (const q of room.players.values()) if (q.alive && q.card && q.team !== SPEC) pushOut(q, room);
  } else if (S.id === 'super') {
    startJump(p, true, now);
    p.jumpReady = Math.max(p.jumpReady || 0, p.jumpEnd);
  } else {
    p.effect = S.id; p.effectUntil = now + S.dur * 1000; // dash, hide, track
  }
  io.to(room.code).emit('skill', { id: p.id, s: S.id, t: p.team, n });
}

// ---------- 연습 봇: 선생님이 넣으면 혼자서도 체험할 수 있음 ----------
// 봇은 자기 카드만 알고(상대 카드는 모름) 돌아다니다가, 가까운 상대를 쫓거나 피함
function addBots(room, n) {
  let added = 0;
  for (let i = 0; i < n; i++) {
    if (room.players.size >= room.settings.maxPlayers) break;
    let k = 1;
    while ([...room.players.values()].some(x => x.name === '🤖봇' + k)) k++;
    const n0 = members(room, 0).length, n1 = members(room, 1).length;
    const p = {
      id: newToken().slice(0, 8), token: newToken(), name: '🤖봇' + k, team: n0 <= n1 ? 0 : 1,
      card: null, alive: true, x: 0, y: 0, fx: 1, fy: 0, input: { x: 0, y: 0 }, lastAttack: 0, safeUntil: 0,
      type: room.settings.abilityMode === 'choose' ? Abilities.CHOOSABLE[Math.floor(Math.random() * Abilities.CHOOSABLE.length)] : 'normal',
      r: RADIUS, mass: 1, look: Looks.random(), connected: true,
      bot: { brave: Math.random(), next: 0, wx: null, wy: null, wUntil: 0, stuck: 0, lx: 0, ly: 0 },
    };
    room.players.set(p.id, p);
    added++;
  }
  sendLobby(room);
  return added;
}
function botThink(room, p, now) {
  const b = p.bot;
  if (room.phase !== 'play') { p.input = { x: 0, y: 0 }; return; }
  if (now < b.next) return;
  b.next = now + 150 + Math.random() * 150; // 사람처럼 조금씩 늦게 반응
  const map = room.map, A = Abilities.get(p.type);
  const st = p.st / A.stamina;
  let foe = null, fd = Infinity;
  for (const d of room.players.values()) {
    if (d.team === p.team || d.team === SPEC || !d.alive) continue;
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    if(room.settings.mode==='fog'&&dist>310)continue
    if (d.effect === 'hide' && dist > 120) continue; // 숨은 상대는 가까이 와야 알아챔
    if (dist < fd) { fd = dist; foe = d; }
  }
  const z = room.zoneStart ? Physics.zoneRect(map, room.zoneStart, now) : null;
  const area = z || { x0: 60, y0: 60, x1: map.W - 60, y1: map.H - 60 };
  const king = p.card.type === 'king';
  const careful = king || p.card.type === 'mine' || b.brave < 0.3;
  let tx, ty, run = false;
  // 쫓기는 한 사람을 4초까지만 쫓고, 그다음 3초는 쉼 (사람처럼 지치고 포기함)
  if (b.chase && (b.chase !== (foe && foe.id) || now > b.chaseEnd)) { if (now > b.chaseEnd) b.restUntil = now + 3000; b.chase = null; }
  const canChase = foe && fd < 280 && !careful && now > (b.restUntil || 0);
  if (foe && fd < (king ? 480 : 300) && careful) { // 도망 (왕은 더 일찍 피함): 8방향 중 상대에게서 가장 멀어지는 열린 곳으로
    let best = -Infinity;
    for (let i = 0; i < 8; i++) {
      const ang = i * Math.PI / 4, cx = p.x + Math.cos(ang) * 220, cy = p.y + Math.sin(ang) * 220;
      let score = Math.hypot(cx - foe.x, cy - foe.y);
      if (cx < area.x0 || cx > area.x1 || cy < area.y0 || cy > area.y1) score -= 400;   // 벽·빨간 구역 쪽은 피함
      if (blocked(p.x + Math.cos(ang) * 60, p.y + Math.sin(ang) * 60, obstaclesOf(room), p.r)) score -= 300;
      if (score > best) { best = score; tx = cx; ty = cy; }
    }
    run = st > 0.15;
  } else if (canChase) { // 쫓아가서 잡기
    if (!b.chase) { b.chase = foe.id; b.chaseEnd = now + 4000; }
    tx = foe.x; ty = foe.y; run = b.brave > 0.75 && st > 0.5; // 대부분은 걸어서 쫓음 (도망가는 쪽이 달리면 빠져나갈 수 있게)
    if (fd < p.r + foe.r + ATTACK_REACH && Math.random() < 0.3) attack(room, p, null);
  } else { // 돌아다니기
    if (b.wx === null || Math.hypot(b.wx - p.x, b.wy - p.y) < 40 || now > b.wUntil) {
      // 왕 봇은 우리 편 쪽 1/3 안에서만 돌아다님
      const x0 = king && !z ? (p.team === 0 ? area.x0 : area.x1 - (area.x1 - area.x0) / 3) : area.x0;
      const x1 = king && !z ? (p.team === 0 ? area.x0 + (area.x1 - area.x0) / 3 : area.x1) : area.x1;
      b.wx = x0 + Math.random() * (x1 - x0); b.wy = area.y0 + Math.random() * (area.y1 - area.y0);
      b.wUntil = now + 4000 + Math.random() * 5000;
    }
    tx = b.wx; ty = b.wy; run = st > 0.8 && Math.random() < 0.3;
  }
  const goal=Modes.goal(room,p)
  if(goal&&fd>60){tx=goal.x;ty=goal.y;run=true}
  // 장애물에 막혀 못 움직이면 다른 쪽으로
  const movedLittle = Math.hypot(p.x - b.lx, p.y - b.ly) < 3 && (p.input.x || p.input.y);
  b.stuck = movedLittle ? b.stuck + 1 : 0;
  b.lx = p.x; b.ly = p.y;
  if (b.stuck >= 3) {
    b.stuck = 0;
    const ang = Math.random() * Math.PI * 2;
    b.wx = p.x + Math.cos(ang) * 300; b.wy = p.y + Math.sin(ang) * 300; b.wUntil = now + 1500;
    tx = b.wx; ty = b.wy;
  }
  if (z && Physics.outsideZone(p, z)) { tx = (z.x0 + z.x1) / 2; ty = (z.y0 + z.y1) / 2; run = true; }
  tx = clamp(tx, 30, map.W - 30); ty = clamp(ty, 30, map.H - 30);
  const dx = tx - p.x, dy = ty - p.y, l = Math.hypot(dx, dy);
  p.input = l < 5 ? { x: 0, y: 0, run: false } : { x: dx / l, y: dy / l, run };
  // 가끔 스킬
  if (room.settings.skills && foe && fd < 300 && now >= p.skillReady && Math.random() < 0.15) useSkill(room, p);
}

function tick(room, dt) {if(room.pausedAt)return;
  const now = Date.now();
  if (room.phase === 'strategy' && now >= room.phaseEndsAt) {
    beginPlay(room, now);
    sendLobby(room);
    addLog(room,'🏁 경기 시작! '+({escort:'우리 왕을 상대 기지까지 호송하세요.',hill:'중앙 거점을 단독으로 45초 점령하세요.',flag:'상대 깃발을 우리 기지에 세 번 가져오세요.',revive:'잡기 횟수가 많은 팀이 이깁니다.',survival:'경기장 안에서 끝까지 살아남으세요.'}[room.settings.mode]||'상대 팀의 왕을 찾아 잡으세요.'));
  }
  if (room.phase === 'play' && now >= room.phaseEndsAt) return judgeBySurvivors(room, '시간 종료');
  if (room.phase !== 'play' && room.phase !== 'strategy') return;

  let zone = null;
  if (room.phase === 'play') {
    // 경기장 좁혀지기: 마지막 1분이 되거나, 한 팀이 2명 이하로 남으면 시작
    if(room.settings.mode==='survival'&&!room.zoneStart&&now-room.playStart>=Math.min(30000,room.settings.durationMin*15000))room.zoneStart=now
    if (room.settings.shrink && !['escort','flag','hill','revive','survival'].includes(room.settings.mode) && !room.zoneStart) {
      const total = room.settings.durationMin * 60000;
      // 경기 시간이 2분보다 짧으면 마지막 절반부터
      const late = room.phaseEndsAt - now <= (total >= 120000 ? ZONE_LATE_MS : total / 2);
      const few = [0, 1].some(t => room.size[t] >= 4 && aliveCount(room, t) <= 2);
      if (late || few) {
        room.zoneStart = now;
        addLog(room, '🔴 경기장이 좁아지기 시작해요! 빨간 구역 밖에 8초 넘게 있으면 아웃돼요. 미니맵에 상대 위치도 보여요.');
      }
    }
    zone = room.zoneStart ? Physics.zoneRect(room.map, room.zoneStart, now) : null;
    room.walls = room.walls.filter(w => w.until > now);
    const zoneOuts = [];
    for(const p of room.players.values())if(!p.alive&&p.respawn&&now>=p.respawn){
      const pos=spawnPoint(p.team,room.map,[...room.players.values()].filter(x=>x.alive))
      p.deadMs=(p.deadMs||0)+Math.max(0,now-p.outAt)
      Object.assign(p,pos,{alive:true,respawn:0,outAt:0,safeUntil:now+2500,outside:0,zoneOut:false,jumping:false,superJ:false,st:Abilities.get(p.type).stamina,tired:false,effect:null,hist:[],lastPos:null,input:{x:0,y:0}})
      sendCard(room,p);sendLobby(room)
    }

    for (const p of room.players.values()) {
      if (!p.alive || p.team === SPEC || !p.card) continue;
      const A = Abilities.get(p.type);
      p.fromX=p.x;p.fromY=p.y;
      if (p.effect && now >= p.effectUntil) p.effect = null;
      if (p.bot) botThink(room, p, now);
      if(room.phase!=='play')return;
      if(!p.alive)continue;
      if (p.jumping) { // 점프 중: 정해진 방향으로 빠르게 날아감, 낮은 장애물(슈퍼 점프는 모든 장애물)은 넘어감
        p.x += p.jdx * p.jumpV * dt; p.y += p.jdy * p.jumpV * dt;
        pushOut(p, room, p.superJ ? 'all' : 'low');
        if (now >= p.jumpEnd) {
          // 착지할 곳이 장애물 위라면 조금 더 날아가서 내려옴
          if (Physics.overlaps(p, obstaclesOf(room), !p.superJ) && now < p.jumpEnd + (p.superJ ? 500 : 300)) continue;
          p.jumping = false; p.superJ = false;
          pushOut(p, room);
        }
        p.moving = true;
      } else {
        const { x, y } = p.input;
        const len = Math.hypot(x, y);
        p.moving = len > 0.05;
        const dash = p.effect === 'dash';
        const running = p.moving && p.input.run && !p.tired;
        if (dash) { /* 질주: 체력이 줄지도 늘지도 않음 */ }
        else if (running) {
          p.st -= A.drain * dt;
          if (p.st <= 0) { p.st = 0; p.tired = true; }
        } else {
          p.st = Math.min(A.stamina, p.st + A.regen * dt);
          if (p.tired && p.st >= A.stamina * Abilities.TIRED_UNTIL) p.tired = false;
        }
        if (p.moving) {
          const speed = Physics.speedOf(A, { running, tired: p.tired, dash, outside: Physics.outsideZone(p, zone) });
          const k = Math.min(1, len) / len;
          p.x += x * k * speed * dt; p.y += y * k * speed * dt;
          p.fx = x / len; p.fy = y / len;
          pushOut(p, room);
        }
      }
      // 빨간 구역: 체력이 줄고, 계속 있으면 아웃
      if (Physics.outsideZone(p, zone)) {
        p.st = Math.max(0, p.st - Physics.OUTSIDE_DRAIN * dt);
        if (p.st <= 0) p.tired = true;
        p.outside += dt;
        if (p.outside >= Physics.OUTSIDE_LIMIT) zoneOuts.push(p);
      } else p.outside = 0;
    }
    if (room.settings.bodyBlock) separatePlayers(room);
    for (const p of room.players.values()) {
      if (!p.alive || !p.card) continue;
      if(p.lastPos)p.distance+=Math.hypot(p.x-p.lastPos.x,p.y-p.lastPos.y);p.lastPos={x:p.x,y:p.y};(p.hist = p.hist || []).push([now, p.x, p.y]);
      if (p.hist.length > 16) p.hist.shift();
    }
    for (const p of zoneOuts) {
      p.zoneOut = true;
      if (eliminate(room, p, '경기장 밖에 너무 오래 있어서 아웃되었습니다.')) return;
    }
  }
  if(room.objective&&room.settings.mode!=='classic'){
    const win=room.phase==='play'&&Modes.step(room,dt)
    const obj=Modes.snapshot(room),key=JSON.stringify(obj)
    if(key!==room.lastObjective){room.lastObjective=key;io.to(room.code).emit('goal9',obj)}
    if(win)return endGame(room,...win)
  }
  const sinceStart = room.playStart ? (now - room.playStart) / 1000 : 0;
  const radarMode = room.settings.radar;
  const radar = room.phase === 'play' && radarMode !== 'off' &&
    (radarMode === 'always' || !!zone || sinceStart % Abilities.RADAR_EVERY < Abilities.RADAR_SHOW);
  const state = {
    phase: room.phase,
    timeLeft: Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000)),
    players: [...room.players.values()].filter(p => p.team !== SPEC && p.card).map(p => ({
      id: p.id, n: p.name, t: p.team, x: Math.round(p.x), y: Math.round(p.y),
      fx: +p.fx.toFixed(2), fy: +p.fy.toFixed(2), a: p.alive, s: p.safeUntil > now,
      ty: p.type, j: !!p.jumping, tr: !!p.tired,
      st: Math.round((p.st || 0) / Abilities.get(p.type).stamina * 100),
      jc: Math.max(0, Math.ceil(((p.jumpReady || 0) - now) / 100)) / 10,
      kc: room.settings.skills ? Math.max(0, Math.ceil(((p.skillReady || 0) - now) / 1000)) : -1,
      e: p.alive && p.effect ? p.effect : 0,
      ou: p.outside > 0 ? Math.max(0, Math.ceil(Physics.OUTSIDE_LIMIT - p.outside)) : 0,
    })),
    alive: [aliveCount(room, 0), aliveCount(room, 1)],
    zone: zone && { x0: Math.round(zone.x0), y0: Math.round(zone.y0), x1: Math.round(zone.x1), y1: Math.round(zone.y1) },
    walls: (room.walls || []).map(w => ({ x: Math.round(w.x), y: Math.round(w.y), w: w.w, h: w.h, t: w.team })),
    rv: radar,
  };
  room.snapshot=state; if (TEST_LAG_MS) setTimeout(() => broadcastState(room,state), TEST_LAG_MS / 2);
  else broadcastState(room,state);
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
  let syncAfter=0;
  socket.on('state:sync',()=>{
    if(!room||!socket.rooms.has(compactGroup(room.code))||Date.now()<syncAfter)return;
    syncAfter=Date.now()+2000;
    baselines.delete(room);
    if(room.pausedAt && room.snapshot)socket.emit('state',room.snapshot);
  });
  let lastChat = 0;
  if (TEST_LAG_MS) socket.use((packet, next) => setTimeout(next, TEST_LAG_MS / 2));

  socket.conn.on('packetCreate',packet=>{
    if(room&&typeof packet.data==='string')totals.set(room,(totals.get(room)||0)+Buffer.byteLength(packet.data))
  })
  socket.on('health9',d=>{
    if(!player||!d)return
    const num=v=>clamp(Math.round(+v||0),0,9999)
    diagnostics.set(player,{ms:num(d.ms),fps:num(d.fps),gpu:!!d.gpu,hidden:!!d.hidden,at:Date.now()})
  })
  const touch = () => { if (room) room.touched = Date.now(); };
  const teacherOnly = (fn) => (...args) => { if (room && isTeacher) { touch(); fn(...args); } };
  const editable = () => room.phase === 'lobby' || room.phase === 'ended';

  function joinTeacher(r) {
    room = r; isTeacher = true;
    if(r.objective)socket.emit("goal9",Modes.snapshot(r));
    subscribeState(socket,r); socket.join(r.code + ':teacher');
    if(r.snapshot&&r.pausedAt)socket.emit('state',r.snapshot);socket.emit('teacher:ok', { storage:storeOK,code: r.code, token: r.teacherToken, addresses: lanAddresses(), port: PORT });
    sendLobby(r);
    if (r.phase !== 'lobby') sendTeacherCards(r);
    if (r.pending) socket.emit('pending', r.pending.cards, null);
    socket.emit('log', r.log);
    socket.emit('chatlog', r.chat);
  }

  socket.on('transfer9',teacherOnly((id,ack)=>{
    const p=room.players.get(id)
    if(!room.pausedAt||!p||p.connected||p.bot||typeof ack!=='function')return
    const key=crypto.randomBytes(5).toString('hex')
    handovers.set(p,{key,until:Date.now()+120000})
    ack(key)
  }))
  socket.on('teacher:qr',teacherOnly((url,ack)=>{
   if(typeof ack==='function'&&typeof url==='string'&&url.length<450&&/^https?:/.test(url))require('qrcode').toDataURL(url,{width:300,margin:2}).then(ack).catch(()=>ack(null))
 }))
 socket.on('teacher:pause',teacherOnly(()=>{
   if(!['play','strategy'].includes(room.phase))return
   if(room.pausedAt)resume(room);else freeze(room)
   sendLobby(room);if(room.snapshot)broadcastState(room,room.snapshot,true)
 }))
 socket.on('teacher:balance',teacherOnly(()=>{if(editable())balance(room)}))
 socket.on('teacher:clean',teacherOnly(()=>{if(!editable())return;for(const p of room.players.values())if(!p.connected&&!p.bot)room.players.delete(p.id);sendLobby(room)}))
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

  // 시작 전에 카드 미리 나누기 / 다시 섞기
  socket.on('teacher:deal', teacherOnly(() => {
    if (!editable()) return;
    if (members(room, 0).length < 1 || members(room, 1).length < 1) {
      return socket.emit('toast', '두 팀 모두 1명 이상 있어야 카드를 나눌 수 있어요.');
    }
    dealPending(room);
  }));
  // 미리 나눈 카드 두 장 바꾸기 (같은 팀끼리만: 팀마다 카드 구성이 정해져 있어서)
  socket.on('teacher:swap', teacherOnly((a, b) => {
    if (!editable() || !pendingValid(room)) return;
    const pd = room.pending;
    if (!(a in pd.cards) || !(b in pd.cards) || a === b) return;
    if (pd.teams[a] !== pd.teams[b]) return socket.emit('toast', '같은 팀끼리만 카드를 바꿀 수 있어요.');
    [pd.cards[a], pd.cards[b]] = [pd.cards[b], pd.cards[a]];
    sendPending(room);
  }));
  socket.on('teacher:addBots', teacherOnly((n) => {
    if (!editable()) return;
    const added = addBots(room, clamp(Number(n) || 4, 1, 10));
    if (!added) socket.emit('toast', '방 인원이 가득 차서 봇을 더 넣을 수 없어요.');
  }));
  socket.on('teacher:clearBots', teacherOnly(() => {
    if (!editable()) return;
    for (const p of [...room.players.values()]) if (p.bot) room.players.delete(p.id);
    sendLobby(room);
  }));
  socket.on('teacher:clearDeal', teacherOnly(() => { room.pending = null; sendPending(room); }));

  socket.on('teacher:start', teacherOnly(() => {
    if([...room.players.values()].some(p=>!p.connected&&!p.bot&&p.team!==SPEC))return socket.emit('toast','미접속 학생이 있습니다. 재접속을 기다리거나 미접속 정리를 눌러 주세요.')
    if (!editable()) return;
    if (members(room, 0).length < 1 || members(room, 1).length < 1) {
      return socket.emit('toast', '두 팀 모두 1명 이상 있어야 시작할 수 있어요.');
    }
    startGame(room);
  }));

  socket.on('teacher:skipStrategy', teacherOnly(() => {
    if(!room.pausedAt&&room.phase==='strategy') room.phaseEndsAt = Date.now();
  }));

  socket.on('teacher:end', teacherOnly(() => {
    if (room.phase !== 'play' && room.phase !== 'strategy') return;
    judgeBySurvivors(room, '선생님이 경기를 끝냈습니다');
  }));

  socket.on('teacher:lobby', teacherOnly(() => {
    room.pausedAt=0;room.snapshot=null;room.phase = 'lobby';for(const p of room.players.values())expireLobby(room,p);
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
    if(!p&&r.pausedAt&&token){
      p=[...r.players.values()].find(x=>!x.connected&&handovers.get(x)?.key===token&&handovers.get(x).until>Date.now())
      if(p){p.token=newToken();look=null}
    }
    if(p)handovers.delete(p)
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
    subscribeState(socket,r); socket.join(r.code + ':t' + p.team);
    if(r.objective)socket.emit('goal9',Modes.snapshot(r))
    if(r.phase==='strategy'&&p.team<2)socket.emit('plan9',r.plans?.[p.team]||[])
    reply({ ok: true, token: p.token });
    sendCard(r, p);if(r.snapshot&&r.pausedAt)socket.emit('state',r.snapshot);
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

  socket.on('student:input', (v) => { if(room?.pausedAt)return;
    if (!player || !v) return;
    const x = Number(v.x) || 0, y = Number(v.y) || 0;
    player.input = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), run: !!v.run };
  });

  // 점프: 움직이는 방향(서 있으면 바라보는 방향)으로 짧게 뛰어오름
  socket.on('student:jump', () => { if(room?.pausedAt)return;
    const p = player;
    if (!p || !room || room.phase !== 'play' || !p.alive || !p.card || p.jumping) return;
    const now = Date.now();
    if (now < p.jumpReady || p.st < Abilities.JUMP_COST) return;
    p.st -= Abilities.JUMP_COST;
    startJump(p, false, now);
    p.jumpReady = now + Abilities.get(p.type).jumpCd * 1000;
    touch();
  });

  // 유형별 스킬 (K)
  socket.on('student:skill', () => { if(room?.pausedAt)return; if (room && player) { touch(); useSkill(room, player); } });

  // 학생 화면이 서버까지 걸리는 시간을 재기 위한 신호
  socket.on('ping2', (ack) => { if (typeof ack === 'function') setTimeout(ack, TEST_LAG_MS / 2); });

  // 능력 유형 고르기 ("학생이 직접 고르기" 모드일 때)
  // 대기실에서 미리 고르고, 카드를 받은 뒤 작전 회의 시간에 다시 바꿀 수 있음. 경기가 시작되면 고정.
  socket.on('student:type', (type) => { if(room?.pausedAt)return;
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

  socket.on('plan9',data=>{
    if(!player?.alive||player.team>1||room.phase!=='strategy'||room.pausedAt||!room.settings.tactics)return
    const list=room.plans[player.team],now=Date.now()
    if(now-player.lastPlan<150)return
    player.lastPlan=now
    if(data==='undo'){
      const i=list.map(v=>v.id).lastIndexOf(player.id);if(i<0)return
      list.splice(i,1)
    }else{
      if(!Array.isArray(data)||data.length!==6||!data.every(Number.isFinite))return
      list.push({id:player.id,name:player.name,role:['공격','수비','정찰','호위'][data[5]]||'공격',coords:data.slice(0,4).map(x=>clamp(Math.round(x),0,1000)),tool:clamp(Math.floor(data[4]),0,4)})
      if(list.length>60)list.shift()
    }
    io.to(room.code+':t'+player.team).emit('plan9',list)
  })
  socket.on('ping9',i=>{
    if(!player?.alive||player.team>1||room.phase!=='play'||room.pausedAt||!room.settings.tactics||!Number.isInteger(i)||i<0||i>4||Date.now()-player.lastSignal<3000)return
    player.lastSignal=Date.now()
    io.to(room.code+':t'+player.team).emit('ping9',{i,x:player.x,y:player.y,name:player.name})
  })
  socket.on('student:attack', (v) => { if(room?.pausedAt)return; if (room && player) { touch(); attack(room, player, v); } });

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
      diagnostics.delete(player)
      if(room.settings.protect&&(player.alive||Modes.points(room.settings.mode))&&player.team!==SPEC&&['strategy','play'].includes(room.phase)){
        freeze(room)
        io.to(room.code+':teacher').emit('toast',player.name+' 연결 끊김 · 일시정지')
      }
      player.input = { x: 0, y: 0 };
      // 대기실에서 나가면 명단에서 뺌 (같은 탭에서 다시 들어오면 새로 등록)
      if (room.phase === 'lobby') expireLobby(room,player);
      sendLobby(room);
    }
  });
});

recover().then(()=>{setInterval(saveRooms,5000).unref();server.listen(PORT, () => {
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

}).catch(e=>{console.error('저장소 초기화 실패',e.code);process.exit(1)})
