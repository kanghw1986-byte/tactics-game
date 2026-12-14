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
  [SPY, K, 'both'], [K, SPY, 'both'], [SPY, S(1), 'att'], [S(8), SPY, 'def'], [SPY, SPY, 'both'], [RD, SPY, 'def'],
  [S(1), MN, 'def'], [S(8), MN, 'att'], [K, MN, 'att'], [RD, MN, 'att'], [SPY, MN, 'att'],
  [RD, RD, 'def'], [K, K, 'def'],
];
for (const [a, d, want] of cases) {
  assert.strictEqual(who(a, d), want, `${R.cardName(a)} → ${R.cardName(d)}: ${want} 예상, ${who(a, d)} 나옴`);
}
assert.strictEqual(R.canAttack(MN), false);

for (let n = 1; n <= 30; n++) {
  const deck = R.buildDeck(n);
  assert.strictEqual(deck.length, n);
  assert.strictEqual(deck.filter(c => c.type === 'king').length, 1);
  if (n >= 2) assert.ok(deck.some(c => c.type === 'star' && c.stars === 1), 'n=' + n + ' ☆1 없음');
}
console.log('규칙 테스트 통과 (' + cases.length + '개 판정, 덱 1~30명)');
