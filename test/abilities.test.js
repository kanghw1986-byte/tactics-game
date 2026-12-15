// 능력 검사: 유형 고르기, 달리기와 체력, 지침, 점프 – node test/abilities.test.js
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const { io } = require('socket.io-client');

const PORT = 3996;
const URL = 'http://localhost:' + PORT;
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT } });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const fail = (e) => { console.error('실패:', e.message || e); srv.kill(); process.exit(1); };

(async () => {
  await new Promise((res) => srv.stdout.on('data', d => { if (String(d).includes('켜졌어요')) res(); }));
  const teacher = io(URL);
  let room = null;
  teacher.on('room', r => { room = r; });
  const code = await new Promise(res => {
    teacher.on('teacher:ok', (i) => res(i.code));
    teacher.emit('teacher:create', { mapId: 'gym', mapSize: 'huge', durationMin: 3, strategySec: 0, abilityMode: 'choose' });
  });
  const mk = async (name) => {
    const s = io(URL);
    await new Promise(r => s.emit('student:join', { code, name }, r));
    s.on('you', y => { s.me = y; });
    s.on('state', st => { s.state = st; });
    return s;
  };
  const a = await mk('스프린터'), b = await mk('수비수');
  a.emit('student:type', 'sprinter'); b.emit('student:type', 'guard');
  await wait(300);
  assert.strictEqual(room.players.find(p => p.name === '스프린터').type, 'sprinter', '유형 고르기');
  teacher.emit('teacher:start');
  await wait(300);
  const me = () => a.state.players.find(p => p.id === a.me.id);
  assert.strictEqual(me().ty, 'sprinter');
  assert.strictEqual(me().st, 100, '처음 체력은 가득');

  // 위아래로 왔다 갔다 달리기 → 체력이 줄고 결국 지침
  let dir = 1, tiredSeen = false, minSt = 100;
  for (let i = 0; i < 70 && !tiredSeen; i++) {
    if (i % 10 === 0) dir = -dir;
    a.emit('student:input', { x: 0, y: dir, run: true });
    await wait(50);
    minSt = Math.min(minSt, me().st);
    if (me().tr) tiredSeen = true;
  }
  console.log(`달리기: 체력이 ${minSt}%까지 줄어듦, 지침 ${tiredSeen ? '확인' : '안 됨'}`);
  assert.ok(tiredSeen, '스프린터는 3.5초 안에 지쳐야 함');

  // 지친 상태에서 쉬면 회복
  a.emit('student:input', { x: 0, y: 0, run: false });
  await wait(2000);
  assert.ok(me().st > 30 && !me().tr, '쉬면 체력이 회복되고 다시 달릴 수 있음');

  // 점프: 짧은 시간에 멀리 이동하고, 다시 뛰려면 기다려야 함
  const before = { ...me() };
  a.emit('student:input', { x: 0, y: before.y > 1000 ? -1 : 1, run: false });
  await wait(60);
  const p0 = { ...me() };
  a.emit('student:jump');
  await wait(450);
  const p1 = me();
  const moved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  console.log(`점프: 0.45초 동안 ${moved.toFixed(0)}px 이동, 다시 뛰기까지 ${p1.jc}초`);
  assert.ok(moved > 100, '점프하면 멀리 이동');
  assert.ok(p1.jc > 0, '점프 후 대기 시간');
  a.emit('student:input', { x: 0, y: 0, run: false });

  // 수비수는 몸이 큼 (서버가 크기를 다르게 적용하는지: 상태에 유형이 실려 옴)
  assert.strictEqual(b.state.players.find(p => p.id === b.me.id).ty, 'guard');

  // 무작위 모드: 경기 시작 때 유형이 정해짐
  teacher.emit('teacher:end'); await wait(200);
  teacher.emit('teacher:settings', { abilityMode: 'random' }); await wait(200);
  teacher.emit('teacher:start'); await wait(300);
  const types = a.state.players.map(p => p.ty);
  assert.ok(types.every(t => t && t !== 'normal'), '무작위 모드에서는 모두 유형을 받음');
  // 모두 똑같이 모드
  teacher.emit('teacher:end'); await wait(200);
  teacher.emit('teacher:settings', { abilityMode: 'same' }); await wait(200);
  teacher.emit('teacher:start'); await wait(300);
  assert.ok(a.state.players.every(p => p.ty === 'normal'), '같게 모드에서는 모두 보통');

  // 작전 회의 시간: 카드를 본 뒤 능력을 바꿀 수 있고, 경기가 시작되면 고정
  teacher.emit('teacher:end'); await wait(200);
  teacher.emit('teacher:settings', { abilityMode: 'choose', strategySec: 30 }); await wait(200);
  teacher.emit('teacher:start'); await wait(300);
  assert.strictEqual(room.phase, 'strategy');
  assert.ok(a.me.card, '작전 회의 때 이미 카드가 있음');
  a.emit('student:type', 'jumper'); await wait(300);
  assert.strictEqual(room.players.find(p => p.name === '스프린터').type, 'jumper', '작전 회의 때 능력 바꾸기');
  teacher.emit('teacher:skipStrategy'); await wait(400);
  assert.strictEqual(room.phase, 'play');
  assert.strictEqual(me().ty, 'jumper', '바꾼 능력으로 경기 시작');
  a.emit('student:type', 'guard'); await wait(300);
  assert.strictEqual(me().ty, 'jumper', '경기 중에는 능력을 바꿀 수 없음');
  console.log('작전 회의 때 능력 바꾸기 확인');

  console.log('능력 테스트 통과');
  srv.kill(); process.exit(0);
})().catch(fail);
setTimeout(() => fail(new Error('시간 초과')), 60000);
