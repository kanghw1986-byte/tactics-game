// 새 기능 검사: 유형별 스킬(K), 레이더, 잡기 판정 보정, 경기장 좁혀지기 – node test/features.test.js
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const { io } = require('socket.io-client');
const wire=require('../public/shared/state-wire');

const wait = (ms) => new Promise(r => setTimeout(r, ms));
const servers = [];
const fail = (e) => { console.error('실패:', e.stack || e.message || e); servers.forEach(s => s.kill()); process.exit(1); };

async function startServer(port, env) {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: port, ...env } });
  servers.push(srv);
  await new Promise((res) => srv.stdout.on('data', d => { if (String(d).includes('켜졌어요')) res(); }));
  return 'http://localhost:' + port;
}

async function makeRoom(URL, settings) {
  const teacher = io(URL);
  teacher.log = [];
  teacher.on('room', r => { teacher.room = r; });
  teacher.on('event', e => teacher.log.push(e.text));
  const code = await new Promise(res => {
    teacher.on('teacher:ok', (i) => res(i.code));
    teacher.emit('teacher:create', settings);
  });
  const mk = async (name, type) => {
    const s = io(URL,{auth:{wire:wire.version}});
    s.on('you', y => { s.me = y; }); // 들어가자마자 오는 정보를 놓치지 않게 먼저 듣기
    await new Promise(r => s.emit('student:join', { code, name }, r));
    for (let i = 0; i < 40 && !s.me; i++) await wait(25);
    wire.listen(s, st => { s.state = st; });
    s.fights = []; s.on('fight', f => s.fights.push(f));
    s.waits = []; s.on('skillwait', n => s.waits.push(n));
    s.skills = []; s.on('skill', b => s.skills.push(b));
    s.misses = 0; s.on('miss', () => s.misses++);
    s.self = () => s.state.players.find(p => p.id === s.me.id);
    s.find = (id) => s.state.players.find(p => p.id === id);
    if (type) s.emit('student:type', type);
    return s;
  };
  return { teacher, code, mk };
}
// 지도 가운데 쪽(세로)으로 움직이는 방향
const towardMiddle = (p) => (p.y > 1000 ? -1 : 1);

(async () => {
  // ---------- 1. 스킬은 경기 시작 30초 뒤부터 (기본 설정 서버) ----------
  {
    const URL = await startServer(3994, {});
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'large', durationMin: 3, strategySec: 0, abilityMode: 'choose' });
    const a = await mk('가', 'sprinter'), b = await mk('나', 'guard');
    await wait(300);
    teacher.emit('teacher:start'); await wait(400);
    assert.ok(a.self().kc >= 28 && a.self().kc <= 30, '경기 시작 직후 스킬은 30초 뒤에 쓸 수 있음: ' + a.self().kc);
    assert.strictEqual(a.state.rv, true, '경기 시작 직후(0~2초)에는 레이더가 켜짐');
    a.emit('student:skill'); await wait(300);
    assert.strictEqual(a.waits.length, 1, '쿨타임 중에 스킬을 누르면 기다리라는 안내');
    assert.strictEqual(a.self().e, 0, '쿨타임 중에는 스킬이 나가지 않음');
    await wait(2200);
    assert.strictEqual(a.state.rv, false, '2초가 지나면 레이더가 꺼짐');
    console.log('스킬 첫 사용 제한(30초)과 레이더 깜빡임 확인');
    [teacher, a, b].forEach(s => s.close());
  }

  // ---------- 2. 스킬 효과 (테스트용으로 바로 쓸 수 있게) ----------
  const URL = await startServer(3995, { SKILL_FIRST_SEC: '0', ZONE_LATE_SEC: '9999' });
  {
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'huge', durationMin: 3, strategySec: 0, abilityMode: 'choose', shrink: false, radar: 'off' });
    const a = await mk('질주', 'sprinter');   // 파랑
    const b = await mk('벽', 'guard');        // 빨강
    const c = await mk('응원', 'normal');     // 파랑
    const d = await mk('숨기', 'squirrel');   // 빨강
    const e = await mk('점프', 'jumper');     // 파랑
    const g = await mk('추적', 'marathon');   // 빨강
    await wait(300);
    teacher.emit('teacher:start'); await wait(400);
    assert.strictEqual(a.self().kc, 0, '테스트 서버에서는 바로 스킬 사용 가능');
    assert.strictEqual(a.state.rv, false, '레이더 끔이면 상대가 안 보임');

    // 질주: 걷기만 해도 최고 속도보다 빠르고, 체력이 줄지 않음
    a.emit('student:skill'); await wait(150);
    assert.strictEqual(a.self().e, 'dash', '질주 효과');
    const p0 = { ...a.self() };
    a.emit('student:input', { x: 0, y: towardMiddle(p0), run: false });
    await wait(1000);
    const moved = Math.abs(a.self().y - p0.y);
    a.emit('student:input', { x: 0, y: 0, run: false });
    console.log(`질주: 1초에 ${moved}px (보통 걷기 155px), 체력 ${a.self().st}%`);
    assert.ok(moved > 260, '질주 중에는 아주 빠름');
    assert.strictEqual(a.self().st, 100, '질주 중에는 체력이 줄지 않음');
    assert.ok(a.self().kc >= 58, '쓰고 나면 1분 쿨타임');
    a.emit('student:skill'); await wait(200);
    assert.strictEqual(a.waits.length, 1, '쿨타임 중에는 다시 못 씀');
    assert.ok(c.skills.some(s => s.s === 'dash' && s.id === a.me.id), '다른 학생 화면에도 스킬 사용이 알려짐');

    // 바리케이드: 벽이 생기고 5초 뒤 사라짐
    b.emit('student:skill'); await wait(200);
    assert.strictEqual(b.state.walls.length, 1, '바리케이드 벽이 생김');
    assert.strictEqual(b.state.walls[0].t, 1, '벽은 빨강 팀 색');

    // 응원 함성: 달려서 체력이 줄어든 뒤 쓰면 다시 가득
    c.emit('student:input', { x: 0, y: towardMiddle(c.self()), run: true });
    await wait(1500);
    c.emit('student:input', { x: 0, y: 0, run: false });
    const before = c.self().st;
    c.emit('student:skill'); await wait(150);
    console.log(`응원 함성: 체력 ${before}% → ${c.self().st}%`);
    assert.ok(before < 80 && c.self().st === 100, '응원 함성으로 체력이 가득 참');

    // 숨기: 상대 화면에 숨기 상태로 오고, 4초 뒤 풀림
    d.emit('student:skill'); await wait(200);
    assert.strictEqual(a.find(d.me.id).e, 'hide', '상대 화면에 숨기 상태가 전달됨');

    // 슈퍼 점프: 0.7초 만에 아주 멀리
    const j0 = { ...e.self() };
    e.emit('student:input', { x: 0, y: towardMiddle(j0), run: false });
    await wait(60);
    e.emit('student:skill'); await wait(700);
    e.emit('student:input', { x: 0, y: 0, run: false });
    const jumped = Math.hypot(e.self().x - j0.x, e.self().y - j0.y);
    console.log(`슈퍼 점프: ${jumped.toFixed(0)}px (보통 점프 190px)`);
    assert.ok(jumped > 330, '슈퍼 점프는 아주 멀리 감');

    await wait(4200);
    assert.strictEqual(a.find(d.me.id).e, 0, '숨기는 4초 뒤 풀림');
    assert.strictEqual(b.state.walls.length, 0, '바리케이드는 5초 뒤 사라짐');

    // 추적: 5초 동안 추적 상태 (미니맵에 가까운 상대 3명을 그리는 건 학생 화면)
    g.emit('student:skill'); await wait(200);
    assert.strictEqual(g.self().e, 'track', '추적 효과');
    console.log('스킬 6가지(질주·바리케이드·응원·숨기·슈퍼 점프·추적) 확인');
    teacher.emit('teacher:end'); await wait(200);
    [teacher, a, b, c, d, e, g].forEach(s => s.close());
  }

  // ---------- 3. 잡기 판정 보정: 화면 속 내 위치로 판정 ----------
  {
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'small', durationMin: 3, strategySec: 0, abilityMode: 'same', shrink: false });
    const a = await mk('술래'), b = await mk('도망');
    await wait(300);
    teacher.emit('teacher:start'); await wait(400);
    // 서로 다가가서 잡기 거리 조금 밖(55~85px)에 멈춤
    let dist = Infinity;
    for (let i = 0; i < 200; i++) {
      const pa = a.self(), pb = a.find(b.me.id);
      dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      if (dist < 85) break;
      const v = { x: (pb.x - pa.x) / dist, y: (pb.y - pa.y) / dist };
      a.emit('student:input', { x: v.x, y: v.y, run: false });
      b.emit('student:input', { x: -v.x, y: -v.y, run: false });
      await wait(50);
    }
    a.emit('student:input', { x: 0, y: 0 }); b.emit('student:input', { x: 0, y: 0 });
    await wait(300);
    const pa = a.self(), pb = a.find(b.me.id);
    dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    console.log(`잡기 거리 밖 ${dist.toFixed(0)}px에 멈춤 (닿는 거리 42px)`);
    assert.ok(dist > 42 && dist < 115, '잡기 거리 바로 밖에 멈춰야 함: ' + dist); // 장애물에 막혀 조금 멀리 멈출 수도 있음
    a.emit('student:attack', null); await wait(300);
    assert.strictEqual(a.misses, 1, '서버 위치로는 닿지 않아서 못 잡음');
    await wait(700);
    // 학생 화면 속 내 위치가 조금 앞(상대 쪽)에 있음
    const ux = (pb.x - pa.x) / dist, uy = (pb.y - pa.y) / dist, ahead = dist - 30;
    a.emit('student:attack', { x: pa.x + ux * ahead, y: pa.y + uy * ahead, lag: 120 }); await wait(300);
    assert.strictEqual(a.fights.length, 1, '화면 속 위치로는 닿았으므로 잡기 성공');
    console.log('잡기 판정 보정 확인 (화면 속 위치 인정)');
    [teacher, a, b].forEach(s => s.close());
  }

  // ---------- 4. 경기장 좁혀지기: 빨간 구역에 오래 있으면 아웃 ----------
  {
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'small', durationMin: 3, strategySec: 0, abilityMode: 'same', shrink: true, radar: 'radar' });
    const a = await mk('구석'), b = await mk('가운데');
    await wait(300);
    teacher.emit('teacher:start'); await wait(400);
    assert.ok(a.state.zone, '경기장 좁혀지기가 시작됨 (테스트에서는 바로)');
    assert.ok(teacher.log.some(t => t.includes('경기장이 좁아지기')), '선생님 기록에 안내');
    a.emit('student:input', { x: -1, y: 0, run: false }); // 왼쪽 벽으로
    let ouSeen = 0, ended = false;
    for (let i = 0; i < 300 && !ended; i++) {
      const pb = b.self();
      const dx = 600 - pb.x, dy = 400 - pb.y, l = Math.hypot(dx, dy);
      b.emit('student:input', l > 30 ? { x: dx / l, y: dy / l } : { x: 0, y: 0 });
      await wait(50);
      if (a.self().ou > 0) ouSeen = Math.max(ouSeen, a.self().ou);
      assert.strictEqual(a.state.rv, true, '경기장이 좁아질 때는 미니맵에 상대가 계속 보임');
      ended = teacher.room.phase === 'ended';
    }
    console.log(`빨간 구역 남은 시간 표시: 최대 ${ouSeen}초, 결과: ${teacher.room.result && teacher.room.result.reason}`);
    assert.ok(ouSeen >= 7, '빨간 구역에 있으면 남은 시간이 보임');
    assert.ok(ended, '빨간 구역에 8초 넘게 있으면 아웃 → 경기 끝');
    assert.ok(teacher.log.some(t => t.includes('경기장 밖에 너무 오래')), '경기장 밖 아웃이 기록됨');
    assert.strictEqual(teacher.room.winner, 1, '가운데 있던 빨강 팀 승리');
    console.log('경기장 좁혀지기 확인');
    [teacher, a, b].forEach(s => s.close());
  }

  // ---------- 5. 시작 전에 카드 미리 나누고 바꾸기 ----------
  {
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'small', durationMin: 3, strategySec: 30, abilityMode: 'same', shrink: false });
    teacher.pending = undefined; teacher.notes = []; teacher.toasts = [];
    teacher.on('pending', (c, note) => { teacher.pending = c; if (note) teacher.notes.push(note); });
    teacher.on('toast', t => teacher.toasts.push(t));
    const s = [await mk('일'), await mk('이'), await mk('삼'), await mk('사')]; // 파랑: 일·삼, 빨강: 이·사
    await wait(300);
    teacher.emit('teacher:deal'); await wait(300);
    assert.ok(teacher.pending && Object.keys(teacher.pending).length === 4, '선생님이 4명의 카드를 미리 봄');
    assert.ok(s.every(x => !x.me.card), '학생들은 아직 카드를 받지 않음');
    assert.strictEqual(teacher.room.phase, 'lobby', '아직 대기실');
    const [p1, , p3, p2] = [s[0].me.id, s[1].me.id, s[2].me.id, s[1].me.id];
    const c1 = teacher.pending[p1], c3 = teacher.pending[p3];
    teacher.emit('teacher:swap', p1, p3); await wait(300);
    assert.deepStrictEqual(teacher.pending[p1], c3, '같은 팀 카드 바꾸기');
    assert.deepStrictEqual(teacher.pending[p3], c1, '같은 팀 카드 바꾸기');
    teacher.emit('teacher:swap', p1, p2); await wait(300);
    assert.strictEqual(teacher.toasts.length, 1, '다른 팀끼리는 못 바꿈');
    assert.deepStrictEqual(teacher.pending[p1], c3, '다른 팀끼리 바꾸기는 무시');
    const plan = { ...teacher.pending };
    teacher.emit('teacher:start'); await wait(400);
    assert.ok(s.every(x => JSON.stringify(x.me.card) === JSON.stringify(plan[x.me.id])), '시작하면 선생님이 정한 카드 그대로 받음');
    assert.strictEqual(teacher.pending, null, '시작하면 미리 나눈 카드는 지워짐');
    console.log('카드 미리 나누기 · 같은 팀끼리 바꾸기 · 그대로 시작 확인');
    // 미리 나눈 뒤 학생이 새로 들어오면 미리 나눈 카드는 지워짐
    teacher.emit('teacher:end'); await wait(200);
    teacher.emit('teacher:lobby'); await wait(200);
    teacher.emit('teacher:deal'); await wait(300);
    assert.ok(teacher.pending, '다시 미리 나눔');
    const late = await mk('오'); await wait(300);
    assert.strictEqual(teacher.pending, null, '새 학생이 들어오면 미리 나눈 카드가 지워짐');
    assert.ok(teacher.notes.length === 1, '선생님에게 다시 나누라는 안내');
    console.log('참가자가 바뀌면 미리 나눈 카드 지우기 확인');
    [teacher, ...s, late].forEach(x => x.close());
  }

  // ---------- 6. 연습 봇 ----------
  {
    const { teacher, mk } = await makeRoom(URL, { mapId: 'gym', mapSize: 'small', durationMin: 3, strategySec: 0, abilityMode: 'choose', shrink: false });
    const me = await mk('나');
    teacher.emit('teacher:addBots', 4); await wait(300);
    teacher.emit('teacher:addBots', 4); await wait(300);
    const bots = teacher.room.players.filter(p => p.name.startsWith('🤖봇'));
    assert.strictEqual(bots.length, 8, '봇 8명 들어옴');
    assert.strictEqual(new Set(bots.map(b => b.name)).size, 8, '봇 이름이 겹치지 않음');
    teacher.emit('teacher:start'); await wait(500);
    const first = {}; for (const p of me.state.players) first[p.id] = [p.x, p.y];
    await wait(3000);
    const moved = me.state.players.filter(p => p.id !== me.me.id && Math.hypot(p.x - first[p.id][0], p.y - first[p.id][1]) > 60);
    assert.ok(moved.length >= 6, '봇들이 돌아다님: ' + moved.length);
    // 봇끼리도 잡기를 해서 경기가 진행됨
    let fights = 0;
    for (let i = 0; i < 60 && !fights; i++) { await wait(500); fights = me.fights.length; }
    assert.ok(fights > 0, '봇이 잡기를 함');
    console.log(`연습 봇: ${moved.length}명 움직임, 대결 ${fights}번`);
    teacher.emit('teacher:end'); await wait(200);
    teacher.emit('teacher:lobby'); await wait(200);
    teacher.emit('teacher:clearBots'); await wait(300);
    assert.strictEqual(teacher.room.players.length, 1, '봇 빼기');
    [teacher, me].forEach(x => x.close());
  }

  console.log('새 기능 테스트 통과');
  servers.forEach(s => s.kill()); process.exit(0);
})().catch(fail);
setTimeout(() => fail(new Error('시간 초과')), 90000);
