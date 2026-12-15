// 몸으로 길 막기 검사: node test/block.test.js
// 가만히 서 있는 파랑 학생에게 빨강 학생이 계속 달려들어도 겹치지 않고, 서 있는 학생은 밀리지 않아야 함
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const { io } = require('socket.io-client');

const PORT = 3997;
const URL = 'http://localhost:' + PORT;
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT } });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const fail = (e) => { console.error('실패:', e.message || e); srv.kill(); process.exit(1); };

async function run(bodyBlock) {
  const teacher = io(URL);
  const code = await new Promise(res => {
    teacher.on('teacher:ok', (i) => res(i.code));
    teacher.emit('teacher:create', { mapId: 'soccer', mapSize: 'small', durationMin: 2, strategySec: 0, bodyBlock });
  });
  const mk = async (name) => {
    const s = io(URL);
    await new Promise(r => s.emit('student:join', { code, name }, r));
    s.on('you', y => { s.me = y; });
    s.on('state', st => { s.state = st; });
    return s;
  };
  const a = await mk('막는이'), b = await mk('달리는이');
  await wait(200);
  assert.notStrictEqual(a.me.team, b.me.team, '서로 다른 팀');
  teacher.emit('teacher:start');
  await wait(400);

  const pos = (s, id) => s.state.players.find(p => p.id === id);
  let minDist = Infinity, start = null, contactAt = 0;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const A = pos(b, a.me.id), B = pos(b, b.me.id);
    const d = Math.hypot(A.x - B.x, A.y - B.y);
    if (d < 34 && !contactAt) { contactAt = Date.now(); start = { x: A.x, y: A.y }; }
    if (contactAt) minDist = Math.min(minDist, d);
    if (contactAt && Date.now() - contactAt > 2000) break;
    const jitter = contactAt ? 0 : Math.sin(Date.now() / 250) * 0.7;
    b.emit('student:input', { x: (A.x - B.x) / d, y: (A.y - B.y) / d + jitter });
    await wait(50);
  }
  assert.ok(contactAt, '두 학생이 만나지 못함');
  const A = pos(b, a.me.id);
  const shift = Math.hypot(A.x - start.x, A.y - start.y);
  [teacher, a, b].forEach(s => s.close());
  return { minDist, shift };
}

(async () => {
  await new Promise((res) => srv.stdout.on('data', d => { if (String(d).includes('켜졌어요')) res(); }));
  const on = await run(true);
  console.log(`길 막기 켬: 가장 가까울 때 ${on.minDist.toFixed(1)}px, 서 있던 학생이 밀린 거리 ${on.shift.toFixed(1)}px`);
  assert.ok(on.minDist >= 26, '겹치면 안 됨');
  assert.ok(on.shift <= 2, '서 있는 학생은 밀리지 않아야 함');
  const off = await run(false);
  console.log(`길 막기 끔: 가장 가까울 때 ${off.minDist.toFixed(1)}px (통과 가능)`);
  assert.ok(off.minDist < 15, '끄면 통과할 수 있어야 함');
  console.log('길 막기 테스트 통과');
  srv.kill(); process.exit(0);
})().catch(fail);
setTimeout(() => fail(new Error('시간 초과')), 60000);
