// 카드 판정 규칙 검사: node test/rules.test.js
const assert = require('assert');
const R = require('../public/shared/rules.js');

const S = (n) => ({ type: 'star', stars: n });
const K = { type: 'king' }, SPY = { type: 'spy' }, RD = { type: 'raider' }, MN = { type: 'mine' };
const who = (a, d) => {
  const r = R.resolve(a, d);
  return r.attackerOut && r.defenderOut ? 'both' : r.attackerOut ? 'att' : r.defenderOut ? 'def' : 'none';
};

const cases = [
  // [잡은 사람, 잡힌 사람, 아웃되는 쪽]
  [S(8), S(7), 'def'], [S(3), S(5), 'att'], [S(4), S(4), 'def'],
  [S(1), K, 'def'], [K, S(1), 'att'], [K, S(8), 'def'], [S(8), K, 'att'],
  [RD, K, 'def'], [K, RD, 'att'], [RD, S(6), 'def'], [RD, S(5), 'att'], [S(5), RD, 'def'], [S(7), RD, 'att'],
  [SPY, K, 'att'], [K, SPY, 'def'], [SPY, S(1), 'att'], [S(8), SPY, 'def'], [SPY, SPY, 'both'], [RD, SPY, 'def'],
  [S(1), MN, 'def'], [S(8), MN, 'both'], [S(2), MN, 'both'], [K, MN, 'both'], [RD, MN, 'both'], [SPY, MN, 'att'],
  [RD, RD, 'def'], [K, K, 'def'],
];
for (const [a, d, want] of cases) {
  assert.strictEqual(who(a, d), want, `${R.cardName(a)} → ${R.cardName(d)}: ${want} 예상, ${who(a, d)} 나옴`);
}
assert.strictEqual(R.canAttack(MN), false);
// 첩보원: 상대는 아웃되지 않고 카드가 공개됨
assert.ok(R.resolve(SPY, K).exposeDefender && !R.resolve(SPY, K).defenderOut, '첩보원이 왕을 잡으면 왕은 아웃되지 않고 들킴');
assert.ok(R.resolve(S(8), SPY).exposeAttacker, '첩보원을 잡은 사람은 들킴');
assert.ok(!R.resolve(SPY, SPY).exposeAttacker && !R.resolve(SPY, SPY).exposeDefender, '첩보원끼리는 둘 다 아웃');

// 대결 설명: 가능한 모든 조합(지뢰는 먼저 잡지 못함)에 이유가 나와야 함
const ALL = [{ type: 'king' }, { type: 'raider' }, { type: 'spy' }, { type: 'mine' }];
for (let s = 1; s <= 8; s++) ALL.push({ type: 'star', stars: s });
let explained = 0;
for (const a of ALL) for (const d of ALL) {
  if (!R.canAttack(a)) continue;
  const why = R.explain(a, d);
  assert.ok(why && why.length > 5, `${R.cardName(a)} → ${R.cardName(d)} 설명 없음`);
  explained++;
}
assert.strictEqual(R.explain({ type: 'star', stars: 5 }, { type: 'star', stars: 3 }), '☆5의 별이 ☆3보다 많아요.');
assert.strictEqual(R.explain({ type: 'star', stars: 3 }, { type: 'star', stars: 5 }), '☆5의 별이 ☆3보다 많아요.');
console.log('대결 설명 ' + explained + '가지 조합 확인');

for (let n = 1; n <= 30; n++) {
  const deck = R.buildDeck(n);
  assert.strictEqual(deck.length, n);
  assert.strictEqual(deck.filter(c => c.type === 'king').length, 1);
  if (n >= 2) assert.ok(deck.some(c => c.type === 'star' && c.stars === 1), 'n=' + n + ' ☆1 없음');
}
console.log('규칙 테스트 통과 (' + cases.length + '개 판정, 덱 1~30명)');
