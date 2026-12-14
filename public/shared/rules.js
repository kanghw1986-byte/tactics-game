// 택틱스 카드 규칙 (서버와 브라우저가 함께 사용)
// 카드 종류: king(왕), spy(첩보원), raider(별동대), mine(지뢰), star(별 1~8개)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const SPECIAL = {
    king:   { name: '왕',     desc: '왕이 잡히면 그 팀 전체가 진다. 지뢰, 별동대, 첩보원, 별1개에게만 아웃된다.', avoid: '지뢰, 별동대, 첩보원, ☆1' },
    spy:    { name: '첩보원', desc: '잡히거나 잡으면 자신은 무조건 아웃되지만, 상대의 계급을 우리 팀에게 알려준다. 왕도 아웃시킬 수 있다.', avoid: '왕 빼고 모두' },
    raider: { name: '별동대', desc: '상대 팀의 왕, ☆8, ☆7, ☆6, 첩보원만 잡아서 아웃시킬 수 있다.', avoid: '지뢰, ☆5~☆1' },
    mine:   { name: '지뢰',   desc: '별 1개를 빼고 모두 이긴다. 하지만 먼저 공격할 수 없다.', avoid: '☆1' },
  };

  const STAR_DESC = {
    8: ['별 7개 이하와 첩보원을 아웃시킬 수 있지만 별동대와 지뢰, 왕을 만나면 아웃된다.', '별동대, 지뢰, 왕'],
    7: ['별 6개 이하와 첩보원을 아웃시킬 수 있다.', '별동대, 지뢰, ☆8, 왕'],
    6: ['별 5개 이하와 첩보원을 아웃시킬 수 있다.', '별동대, 지뢰, ☆8, ☆7, 왕'],
    5: ['별 4개 이하와 특수카드(별동대, 첩보원)를 아웃시킬 수 있다.', '지뢰, ☆8~☆6, 왕'],
    4: ['별 3개 이하와 특수카드(별동대, 첩보원)를 아웃시킬 수 있다.', '지뢰, ☆8~☆5, 왕'],
    3: ['별 2개 이하와 특수카드(별동대, 첩보원)를 아웃시킬 수 있다.', '지뢰, ☆8~☆4, 왕'],
    2: ['별 1개와 특수카드(별동대, 첩보원)를 아웃시킬 수 있다.', '지뢰, ☆8~☆3, 왕'],
    1: ['지뢰, 왕, 첩보원, 별동대를 아웃시킬 수 있다.', '☆8~☆2'],
  };

  function cardName(card) {
    if (!card) return '?';
    if (card.type === 'star') return '☆' + card.stars;
    return SPECIAL[card.type].name;
  }

  function cardInfo(card) {
    if (card.type === 'star') {
      const [desc, avoid] = STAR_DESC[card.stars];
      return { name: '별 ' + card.stars + '개', desc, avoid, special: false };
    }
    const s = SPECIAL[card.type];
    return { name: s.name, desc: s.desc, avoid: s.avoid, special: true };
  }

  function sameRank(a, b) {
    return a.type === b.type && (a.type !== 'star' || a.stars === b.stars);
  }

  // 서로 다른 계급일 때 a가 b를 이기는가? (첩보원·지뢰는 resolve에서 따로 처리)
  function beats(a, b) {
    const t = a.type, u = b.type;
    if (t === 'star' && u === 'star') return a.stars > b.stars;
    if (t === 'king' && u === 'star') return b.stars !== 1;
    if (t === 'star' && u === 'king') return a.stars === 1;
    if (t === 'raider' && u === 'star') return b.stars >= 6;
    if (t === 'star' && u === 'raider') return a.stars <= 5;
    if (t === 'raider' && u === 'king') return true;
    if (t === 'king' && u === 'raider') return false;
    return false;
  }

  // 잡은 사람(attacker)이 잡힌 사람(defender)을 만났을 때 누가 아웃되는가
  // 반환: { attackerOut, defenderOut, spyReveal: [ {spyRole:'attacker'|'defender'} ] }
  function resolve(attacker, defender) {
    const r = { attackerOut: false, defenderOut: false };
    const aSpy = attacker.type === 'spy', dSpy = defender.type === 'spy';
    if (aSpy || dSpy) {
      // 첩보원은 무조건 아웃. 상대가 왕이면 왕도 아웃. 첩보원끼리는 둘 다 아웃.
      if (aSpy) r.attackerOut = true;
      if (dSpy) r.defenderOut = true;
      if (aSpy && defender.type === 'king') r.defenderOut = true;
      if (dSpy && attacker.type === 'king') r.attackerOut = true;
      return r;
    }
    if (defender.type === 'mine') {
      // 지뢰는 먼저 공격할 수 없고, 지뢰를 잡은 사람은 ☆1이 아니면 아웃
      if (attacker.type === 'star' && attacker.stars === 1) r.defenderOut = true;
      else r.attackerOut = true;
      return r;
    }
    if (sameRank(attacker, defender)) { r.defenderOut = true; return r; } // 같은 계급이면 잡은 사람 승리
    if (beats(attacker, defender)) r.defenderOut = true;
    else r.attackerOut = true;
    return r;
  }

  function canAttack(card) {
    return card && card.type !== 'mine';
  }

  // 한 팀(n명)의 카드 구성 기본값
  function buildDeck(n) {
    const deck = [{ type: 'king' }];
    const priority = [
      { type: 'star', stars: 1 },
      { type: 'raider' },
      { type: 'spy' },
      { type: 'mine' },
      { type: 'star', stars: 8 },
      { type: 'star', stars: 4 },
      { type: 'star', stars: 6 },
      { type: 'star', stars: 2 },
      { type: 'star', stars: 7 },
      { type: 'star', stars: 3 },
      { type: 'star', stars: 5 },
    ];
    for (const c of priority) { if (deck.length >= n) break; deck.push({ ...c }); }
    // 인원이 많으면 별동대·지뢰를 하나씩 더하고, 나머지는 별 카드로 채움
    if (deck.length < n && n >= 14) deck.push({ type: 'raider' });
    if (deck.length < n && n >= 16) deck.push({ type: 'mine' });
    const fill = [5, 3, 7, 2, 6, 4, 8, 1];
    let i = 0;
    while (deck.length < n) { deck.push({ type: 'star', stars: fill[i % fill.length] }); i++; }
    return deck.slice(0, n);
  }

  function shuffle(arr, rand = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return { resolve, canAttack, buildDeck, shuffle, cardName, cardInfo };
});
