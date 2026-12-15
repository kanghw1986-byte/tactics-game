// 택틱스 카드 규칙 (서버와 브라우저가 함께 사용)
// 카드 종류: king(왕), spy(첩보원), raider(별동대), mine(지뢰), star(별 1~8개)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const SPECIAL = {
    king:   { name: '왕',     desc: '왕이 잡히면 그 팀 전체가 진다. 지뢰, 별동대, 별1개에게만 아웃된다. 첩보원에게 잡히면 정체가 들킨다.', avoid: '지뢰, 별동대, ☆1 (첩보원은 정체가 들킴)' },
    spy:    { name: '첩보원', desc: '대결하면 자신은 무조건 아웃되지만, 상대의 카드가 우리 팀 화면에 계속 보이게 된다. (상대는 아웃되지 않음)', avoid: '대결하면 무조건 아웃' },
    raider: { name: '별동대', desc: '상대 팀의 왕, ☆8, ☆7, ☆6, 첩보원만 잡아서 아웃시킬 수 있다.', avoid: '지뢰, ☆5~☆1' },
    mine:   { name: '지뢰',   desc: '먼저 공격할 수 없다. 나를 잡은 사람은 ☆1이 아니면 나와 함께 아웃된다(같이 터짐). ☆1에게 잡히면 나만 아웃.', avoid: '☆1 (다른 카드에게 잡혀도 같이 아웃)' },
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
  // 반환: { attackerOut, defenderOut, exposeAttacker, exposeDefender }
  function resolve(attacker, defender) {
    const r = { attackerOut: false, defenderOut: false };
    const aSpy = attacker.type === 'spy', dSpy = defender.type === 'spy';
    if (aSpy || dSpy) {
      // 첩보원은 무조건 아웃. 상대는 아웃되지 않고, 카드가 첩보원 팀에게 공개됨. 첩보원끼리는 둘 다 아웃.
      if (aSpy) r.attackerOut = true;
      if (dSpy) r.defenderOut = true;
      if (aSpy && !dSpy) r.exposeDefender = true;
      if (dSpy && !aSpy) r.exposeAttacker = true;
      return r;
    }
    if (defender.type === 'mine') {
      // 지뢰는 먼저 공격할 수 없음. ☆1이 잡으면 지뢰만 아웃, 그 밖의 카드가 잡으면 같이 터져서 둘 다 아웃
      r.defenderOut = true;
      if (!(attacker.type === 'star' && attacker.stars === 1)) r.attackerOut = true;
      return r;
    }
    if (sameRank(attacker, defender)) { r.defenderOut = true; return r; } // 같은 계급이면 잡은 사람 승리
    if (beats(attacker, defender)) r.defenderOut = true;
    else r.attackerOut = true;
    return r;
  }

  // 대결 결과를 학생이 이해할 수 있게 한 문장으로 설명
  function explain(a, d) {
    const n = cardName;
    if (a.type === 'spy' && d.type === 'spy') return '첩보원끼리 만나면 둘 다 아웃돼요.';
    const spy = a.type === 'spy' ? a : d.type === 'spy' ? d : null;
    if (spy) {
      const other = spy === a ? d : a;
      return other.type === 'king'
        ? '첩보원은 아웃되지만, 왕의 정체가 첩보원 팀에게 들켰어요!'
        : '첩보원은 아웃되지만, 상대 카드가 첩보원 팀에게 들켰어요.';
    }
    if (d.type === 'mine') {
      return a.type === 'star' && a.stars === 1 ? '☆1은 지뢰를 이길 수 있는 유일한 카드예요!' : '지뢰가 터졌어요! ☆1이 아니면 잡은 사람도 지뢰와 함께 아웃돼요.';
    }
    if (sameRank(a, d)) return '같은 계급이면 잡은 사람이 이겨요.';
    const aWins = beats(a, d);
    const w = aWins ? a : d, l = aWins ? d : a;
    if (w.type === 'star' && l.type === 'star') return `${n(w)}의 별이 ${n(l)}보다 많아요.`;
    if (w.type === 'king') return '왕은 ☆1을 뺀 별 카드를 모두 이겨요.';
    if (l.type === 'king') return w.type === 'star' ? '☆1은 왕을 이길 수 있어요!' : '별동대는 왕을 잡을 수 있어요!';
    if (w.type === 'raider') return '별동대는 ☆6~☆8을 이겨요.';
    if (l.type === 'raider') return '☆1~☆5는 별동대를 이겨요.';
    return '';
  }

  // 카드 순서 (공개 화면 정렬용): 왕, 별동대, 첩보원, 지뢰, ☆8 … ☆1
  function rankOrder(card) {
    if (!card) return 99;
    return { king: 0, raider: 1, spy: 2, mine: 3 }[card.type] ?? (12 - card.stars);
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

  return { resolve, explain, rankOrder, canAttack, buildDeck, shuffle, cardName, cardInfo };
});
