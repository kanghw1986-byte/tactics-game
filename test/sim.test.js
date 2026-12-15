// 서버를 띄우고 가상 학생 6명으로 경기를 한 판 돌려 보는 검사: node test/sim.test.js
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const { io } = require('socket.io-client');

const PORT = 3999;
const URL = 'http://localhost:' + PORT;
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT } });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const fail = (e) => { console.error('실패:', e.message || e); srv.kill(); process.exit(1); };

(async () => {
  await new Promise((res) => srv.stdout.on('data', d => { if (String(d).includes('켜졌어요')) res(); }));

  const teacher = io(URL);
  const code = await new Promise(res => {
    teacher.on('teacher:ok', (i) => res(i.code));
    teacher.emit('teacher:create', { maxPlayers: 10, mapId: 'soccer', mapSize: 'large', durationMin: 1, strategySec: 0 });
  });
  let teacherCards = null, events = [], ended = null;
  teacher.on('cards', c => { teacherCards = c; });
  teacher.on('event', e => events.push(e.text));
  teacher.on('room', r => { if (r.phase === 'ended') ended = r; });

  const names = ['가', '나', '다', '라', '마', '바', '사']; // 7명: 홀수
  const studs = [];
  for (const n of names) {
    const s = io(URL);
    s.me = null; s.state = null; s.leak = false;
    s.on('you', y => { s.me = y; });
    s.duels = []; s.fights = []; s.team = null;
    s.on('duel', d => s.duels.push(d));
    s.on('fight', f => s.fights.push(f));
    s.on('team', info => { s.team = info; });
    s.on('state', st => { s.state = st; if (st.players.some(p => 'card' in p)) s.leak = true; });
    const res = await new Promise(r => s.emit('student:join', { code, name: n, look: { skin: 2, hair: 99 } }, r));
    assert.ok(res.ok, '입장 실패: ' + JSON.stringify(res));
    studs.push(s);
  }
  const dup = await new Promise(r => io(URL).emit('student:join', { code, name: '가' }, r));
  assert.ok(dup.error, '같은 이름 막기');

  assert.strictEqual(studs[0].me.look.hair, 0, '잘못된 꾸미기 값은 0으로 정리');
  teacher.emit('teacher:rotateSpectator');
  await wait(300);
  const specs = studs.filter(s => s.me.team === 2);
  assert.strictEqual(specs.length, 1, '관전·심판 1명');
  teacher.emit('teacher:start');
  await wait(400);
  assert.ok(teacherCards && Object.keys(teacherCards).length === 6, '선생님은 선수 6명의 카드를 모두 봐야 함');
  assert.ok(!specs[0].me.card, '관전자는 카드 없음');
  assert.ok(!specs[0].state.players.some(p => p.id === specs[0].me.id), '관전자는 경기장에 없음');
  const teamSizes = [0, 1].map(t => studs.filter(s => s.me.team === t).length);
  assert.deepStrictEqual(teamSizes, [3, 3], '관전자를 빼면 3 : 3');
  const playersOnly = studs.filter(s => s.me.team !== 2);
  for (const s of playersOnly) assert.ok(s.me && s.me.card, '학생마다 자기 카드');
  for (const t of [0, 1]) {
    const kings = playersOnly.filter(s => s.me.team === t && s.me.card.type === 'king');
    assert.strictEqual(kings.length, 1, '팀마다 왕 1명');
  }

  // 모두 가장 가까운 상대를 향해 달려가서 잡기 시도
  const deadline = Date.now() + 40000;
  let chatChecked = false;
  while (!ended && Date.now() < deadline) {
    // 아웃된 학생은 경기 중 채팅 금지 (첫 아웃이 나오면 한 번 확인)
    const outStud = !chatChecked && playersOnly.find(s => s.me && !s.me.alive);
    const mateStud = outStud && playersOnly.find(s => s !== outStud && s.me.team === outStud.me.team);
    if (outStud && mateStud) {
      chatChecked = true;
      const got = []; const h = m => got.push(m);
      mateStud.on('chat', h);
      outStud.emit('chat', '상대는 ☆8이야'); await wait(300);
      mateStud.off('chat', h);
      if (!ended) { assert.strictEqual(got.length, 0, '아웃된 학생의 채팅은 전달되지 않아야 함'); console.log('아웃된 학생 채팅 막힘 확인'); }
    }
    for (const s of playersOnly) {
      if (!s.state || !s.me) continue;
      const mine = s.state.players.find(p => p.id === s.me.id);
      if (!mine || !mine.a) continue;
      let best = null, bd = Infinity;
      for (const p of s.state.players) {
        if (p.t === mine.t || !p.a) continue;
        const d = Math.hypot(p.x - mine.x, p.y - mine.y);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) continue;
      // 장애물에 걸리지 않게 약간 흔들어 줌
      const jitter = Math.sin(Date.now() / 300 + names.indexOf(s.me.name)) * 0.6;
      s.emit('student:input', { x: (best.x - mine.x) / bd, y: (best.y - mine.y) / bd + jitter });
      if (bd < 45) s.emit('student:attack');
    }
    await wait(100);
  }
  const fights = events.filter(t => t.startsWith('⚔️'));
  console.log('대결 기록:\n  ' + fights.join('\n  '));
  assert.ok(fights.length > 0, '대결이 한 번도 일어나지 않음');
  assert.ok(!studs.some(s => s.leak), '학생에게 다른 사람 카드가 새어 나감');
  // 대결 장면: 대결한 두 사람만 받고, 이유가 들어 있어야 함
  for (const s of studs) for (const d of s.duels) {
    assert.ok(d.a.id === s.me.id || d.d.id === s.me.id, '대결하지 않은 학생에게 대결 카드가 보임');
    assert.ok(d.reason && d.a.card && d.d.card, '대결 장면에 카드와 이유가 있어야 함');
  }
  assert.strictEqual(specs[0].duels.length, 0, '관전자는 대결 장면을 받지 않음');
  const got = studs.reduce((n, s) => n + s.duels.length, 0);
  assert.strictEqual(got, fights.length * 2, '대결마다 두 사람 모두 장면을 받아야 함');
  // 같은 팀 카드: 우리 팀 카드만, 상대 카드는 첩보원이 알아낸 것만
  for (const s of playersOnly) {
    const mates = playersOnly.filter(o => o.me.team === s.me.team).map(o => o.me.id).sort();
    assert.deepStrictEqual(Object.keys(s.team.cards).sort(), mates, '같은 팀 카드는 팀원 전부 + 우리 팀만');
    for (const id of Object.keys(s.team.exposed)) assert.ok(!mates.includes(id), '노출 카드는 상대 팀만');
  }
  assert.ok(!specs[0].team || Object.keys(specs[0].team.cards).length === 0, '관전자는 팀 카드를 받지 않음');
  for (const s of studs) assert.strictEqual(s.fights.length, fights.length, '대결 소식은 모두에게');
  assert.ok(studs.every(s => s.fights.every(f => !f.a.card && !f.d.card)), '대결 소식에는 카드가 없어야 함');
  console.log('대결 장면 ' + got + '번 전달, 예: ' + studs.flatMap(s => s.duels)[0].reason);
  console.log(ended ? '경기 종료: ' + (ended.result && ended.result.reason) : '40초 안에 경기가 끝나지 않음 (대결은 정상 작동)');
  console.log('시뮬레이션 테스트 통과');
  srv.kill(); process.exit(0);
})().catch(fail);
setTimeout(() => fail(new Error('시간 초과')), 70000);
