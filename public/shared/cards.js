// 카드 그림(SVG)과 카드 화면: 대결 장면, 경기 끝 카드 공개 (학생·교사 화면 공용)
(function () {
  let uid = 0;
  const TEAM = ['파랑 팀', '빨강 팀'];
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- 카드 색 ----------
  function theme(card) {
    if (card.type === 'king') return { bg: ['#d32f2f', '#5f0b0b'], frame: '#ffd54f', name: '왕', corner: '왕' };
    if (card.type === 'raider') return { bg: ['#455a64', '#10181c'], frame: '#ff6e5a', name: '별동대', corner: '동' };
    if (card.type === 'spy') return { bg: ['#303f9f', '#0b1033'], frame: '#9fc8ff', name: '첩보원', corner: '첩' };
    if (card.type === 'mine') return { bg: ['#5d4037', '#160e0c'], frame: '#ffb300', name: '지뢰', corner: '지' };
    const s = card.stars;
    const t = s <= 2 ? { bg: ['#388e3c', '#0f3513'], frame: '#c5e1a5' }
      : s <= 5 ? { bg: ['#1976d2', '#0a2a5c'], frame: '#a9d2ff' }
        : { bg: ['#7b1fa2', '#2a0740'], frame: '#ffd54f' };
    return { ...t, name: `별 ${s}개`, corner: String(s) };
  }

  function star(cx, cy, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return d + 'Z';
  }

  // ---------- 가운데 그림 ----------
  const ART = {
    king: () => `
      <path d="M48 168 L56 96 L80 128 L100 82 L120 128 L144 96 L152 168 Z" fill="#ffd54f" stroke="#9c6b00" stroke-width="4" stroke-linejoin="round"/>
      <path d="M60 104 L78 132 L100 92 L100 160 L58 160 Z" fill="#fff" opacity=".18"/>
      <rect x="46" y="160" width="108" height="26" rx="6" fill="#ffca28" stroke="#9c6b00" stroke-width="4"/>
      <circle cx="56" cy="94" r="8" fill="#fff3c4" stroke="#9c6b00" stroke-width="3"/>
      <circle cx="100" cy="80" r="9" fill="#fff3c4" stroke="#9c6b00" stroke-width="3"/>
      <circle cx="144" cy="94" r="8" fill="#fff3c4" stroke="#9c6b00" stroke-width="3"/>
      <circle cx="74" cy="173" r="6" fill="#1e88e5" stroke="#0d47a1" stroke-width="2"/>
      <path d="M100 164 l9 9 -9 9 -9 -9z" fill="#e53935" stroke="#8e0000" stroke-width="2"/>
      <circle cx="126" cy="173" r="6" fill="#43a047" stroke="#1b5e20" stroke-width="2"/>`,
    raider: () => {
      const sword = (rot) => `
        <g transform="rotate(${rot} 100 140)">
          <path d="M94 58 L100 44 L106 58 L106 158 L94 158 Z" fill="#eceff1" stroke="#455a64" stroke-width="3" stroke-linejoin="round"/>
          <line x1="100" y1="56" x2="100" y2="152" stroke="#b0bec5" stroke-width="2"/>
          <rect x="78" y="156" width="44" height="9" rx="4" fill="#ffc107" stroke="#8d6e00" stroke-width="3"/>
          <rect x="95" y="165" width="10" height="26" rx="3" fill="#6d4c41" stroke="#3e2723" stroke-width="2"/>
          <circle cx="100" cy="196" r="7" fill="#ffc107" stroke="#8d6e00" stroke-width="3"/>
        </g>`;
      return `<path d="${star(100, 132, 58)}" fill="#ff6e5a" opacity=".28"/>` + sword(-38) + sword(38);
    },
    spy: () => `
      <path d="M58 214 L72 178 Q100 168 128 178 L142 214 Z" fill="#8d6e63" stroke="#3e2723" stroke-width="3"/>
      <path d="M92 176 L100 198 L108 176 Z" fill="#f5f5f5"/>
      <ellipse cx="100" cy="140" rx="34" ry="38" fill="#ffd7b0" stroke="#6d4c41" stroke-width="3"/>
      <rect x="66" y="128" width="30" height="17" rx="7" fill="#111"/>
      <rect x="104" y="128" width="30" height="17" rx="7" fill="#111"/>
      <line x1="94" y1="134" x2="106" y2="134" stroke="#111" stroke-width="4"/>
      <rect x="71" y="131" width="9" height="4" rx="2" fill="#fff" opacity=".7"/>
      <rect x="109" y="131" width="9" height="4" rx="2" fill="#fff" opacity=".7"/>
      <path d="M88 162 Q100 168 112 162" stroke="#6d4c41" stroke-width="3" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="112" rx="64" ry="12" fill="#263238" stroke="#000" stroke-width="2"/>
      <path d="M66 112 Q68 70 100 72 Q132 70 134 112 Z" fill="#37474f" stroke="#000" stroke-width="2"/>
      <rect x="67" y="98" width="66" height="10" fill="#c62828"/>
      <circle cx="148" cy="186" r="17" fill="#bbdefb" fill-opacity=".55" stroke="#ffd54f" stroke-width="6"/>
      <line x1="160" y1="198" x2="174" y2="214" stroke="#ffd54f" stroke-width="8" stroke-linecap="round"/>`,
    mine: () => {
      let spikes = '';
      for (let i = 0; i < 8; i++) spikes += `<rect x="94" y="78" width="12" height="22" rx="3" fill="#78909c" stroke="#263238" stroke-width="3" transform="rotate(${i * 45} 100 145)"/>`;
      return spikes + `
        <circle cx="100" cy="145" r="46" fill="#37474f" stroke="#111" stroke-width="4"/>
        <circle cx="84" cy="128" r="14" fill="#fff" opacity=".16"/>
        <circle cx="100" cy="145" r="15" fill="#ff1744" stroke="#7f0000" stroke-width="3"/>
        <circle cx="96" cy="141" r="5" fill="#fff" opacity=".8"/>
        <path d="M68 200 L80 188 M88 204 L100 190 M108 204 L120 190 M128 200 L136 191" stroke="#ffb300" stroke-width="5" stroke-linecap="round"/>`;
    },
    star: (card) => {
      const n = card.stars;
      const rows = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3] }[n];
      const r = n <= 2 ? 27 : n <= 4 ? 21 : n <= 6 ? 18 : 16;
      const gapY = r * 2.15, top = 140 - (rows.length - 1) * gapY / 2;
      let s = `<path d="M100 62 L156 80 L156 138 Q156 190 100 216 Q44 190 44 138 L44 80 Z" fill="#ffffff" fill-opacity=".14" stroke="${theme(card).frame}" stroke-width="5" stroke-linejoin="round"/>`;
      rows.forEach((cnt, ri) => {
        const gapX = r * 2.2, left = 100 - (cnt - 1) * gapX / 2;
        for (let i = 0; i < cnt; i++) {
          s += `<path d="${star(left + i * gapX, top + ri * gapY, r)}" fill="#ffd54f" stroke="#9c6b00" stroke-width="2.5" stroke-linejoin="round"/>`;
        }
      });
      return s;
    },
  };

  function svg(card) {
    const t = theme(card), id = 'cg' + (++uid);
    const art = (ART[card.type] || ART.star)(card);
    return `<svg viewBox="0 0 200 280" width="200" height="280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${t.name}">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient>
        <radialGradient id="${id}g" cx=".5" cy=".48" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="200" height="280" rx="18" fill="${t.frame}"/>
      <rect x="6" y="6" width="188" height="268" rx="13" fill="url(#${id})"/>
      <rect x="13" y="13" width="174" height="254" rx="9" fill="none" stroke="${t.frame}" stroke-opacity=".55" stroke-width="1.5"/>
      <circle cx="100" cy="140" r="92" fill="url(#${id}g)"/>
      ${art}
      <text x="26" y="44" font-size="24" font-weight="900" fill="${t.frame}" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif">${t.corner}</text>
      <rect x="24" y="226" width="152" height="36" rx="18" fill="#000" fill-opacity=".38"/>
      <text x="100" y="251" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif">${t.name}</text>
    </svg>`;
  }

  function back() {
    const id = 'cb' + (++uid);
    return `<svg viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="카드 뒷면">
      <defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="20" height="20" fill="#232b3d"/><rect width="10" height="20" fill="#2a344a"/></pattern></defs>
      <rect width="200" height="280" rx="18" fill="#ffd54f"/>
      <rect x="6" y="6" width="188" height="268" rx="13" fill="url(#${id})"/>
      <rect x="20" y="20" width="160" height="240" rx="10" fill="none" stroke="#ffd54f" stroke-opacity=".6" stroke-width="2" stroke-dasharray="6 5"/>
      <circle cx="100" cy="132" r="50" fill="#1d2330" stroke="#ffd54f" stroke-width="4"/>
      <path d="${star(100, 132, 34)}" fill="#ffd54f"/>
      <text x="100" y="222" text-anchor="middle" font-size="22" font-weight="900" fill="#ffd54f" letter-spacing="3" font-family="Malgun Gothic, Apple SD Gothic Neo, sans-serif">택틱스</text>
    </svg>`;
  }

  // ---------- 대결 장면 ----------
  function flipCard(card, extra = '') {
    return `<div class="flip ${extra}"><div class="inner"><div class="face back">${back()}</div><div class="face front">${svg(card)}</div></div><div class="stamp"></div></div>`;
  }

  // duel: {a:{id,name,team,card,out}, d:{...}, reason}, meId: 내 id (교사는 null)
  function showDuel(host, duel, meId) {
    const mine = duel.d.id === meId ? duel.d : duel.a;
    const other = mine === duel.a ? duel.d : duel.a;
    const [left, right] = meId ? [mine, other] : [duel.a, duel.d];
    let title = '⚔️ 대결!';
    let result;
    const seen = duel.exposed ? (duel.a.id === duel.exposed ? duel.a : duel.d) : null;
    if (meId) {
      result = left.out && right.out ? '💥 둘 다 아웃!'
        : seen ? (seen === left ? '👀 내 카드가 첩보원에게 들켰어요!' : '🕵️ 상대 카드를 알아냈어요! (나는 아웃)')
        : left.out ? '😢 내가 졌어요… 아웃!' : '🎉 내가 이겼어요!';
    } else {
      result = left.out && right.out ? '💥 둘 다 아웃!' : seen ? `🕵️ ${seen.name}의 카드가 들켰어요` : `🏆 ${(left.out ? right : left).name} 승리!`;
    }
    const side = (p, who) => `
      <div class="dside ${p.out ? 'lose' : duel.exposed === p.id ? 'seen' : 'win'}">
        <div class="who t${p.team}">${esc(who)}</div>
        ${flipCard(p.card)}
        <div class="cname">${esc(Rules.cardName(p.card))}</div>
      </div>`;
    const box = document.createElement('div');
    box.className = 'duel';
    box.innerHTML = `
      <div class="dbox">
        <div class="dtitle">${title}</div>
        <div class="drow">
          ${side(left, meId ? '나 · ' + left.name : left.name + ' (잡음)')}
          <div class="vs">VS</div>
          ${side(right, meId ? right.name + (right === duel.a ? ' (잡음)' : '') : right.name)}
        </div>
        <div class="dresult">${result}</div>
        <div class="dreason">${esc(duel.reason)}</div>
        <div class="dtip">화면을 누르면 닫혀요</div>
      </div>`;
    host.appendChild(box);
    const close = () => { box.classList.add('bye'); setTimeout(() => box.remove(), 300); };
    box.addEventListener('pointerdown', close);
    setTimeout(() => box.classList.add('flipped'), 450);
    setTimeout(() => box.classList.add('done'), 1250);
    setTimeout(close, 4200);
    return box;
  }

  // 교사 화면: 작은 대결 알림 (여러 개 쌓임)
  function duelToast(host, duel) {
    const t = document.createElement('div');
    t.className = 'dtoast';
    const mini = (p) => `<div class="mini ${p.out ? 'lose' : ''}">${svg(p.card)}<span class="t${p.team}">${esc(p.name)}</span></div>`;
    t.innerHTML = `${mini(duel.a)}<div class="vs">⚔️</div>${mini(duel.d)}<div class="why">${esc(duel.reason)}</div>`;
    host.appendChild(t);
    while (host.children.length > 3) host.firstChild.remove();
    setTimeout(() => { t.classList.add('bye'); setTimeout(() => t.remove(), 300); }, 5000);
  }

  // ---------- 경기 끝: 모든 카드 공개 ----------
  // players: [{id,name,team,alive}], cards: {id: card}
  function gallery(host, { players, cards, winner, reason, meId, onClose }) {
    host.innerHTML = '';
    const head = document.createElement('div'); head.className = 'ghead';
    head.innerHTML = `<div><div class="gtitle">${winner === null || winner === undefined ? '🤝 무승부' : `🏆 ${TEAM[winner]} 승리!`}</div>
      <div class="muted">${esc(reason || '')}</div></div>`;
    const btn = document.createElement('button'); btn.textContent = '🗺️ 지도 보기'; btn.className = 'ghost';
    btn.onclick = onClose; head.appendChild(btn);
    host.appendChild(head);
    const cols = document.createElement('div'); cols.className = 'gcols';
    for (const t of [0, 1]) {
      const list = players.filter(p => p.team === t && cards[p.id])
        .sort((a, b) => Rules.rankOrder(cards[a.id]) - Rules.rankOrder(cards[b.id]));
      const col = document.createElement('div'); col.className = 'gcol' + (winner === t ? ' won' : '');
      col.innerHTML = `<h3 class="t${t}">${TEAM[t]} ${winner === t ? '🏆' : ''}</h3>`;
      const grid = document.createElement('div'); grid.className = 'ggrid';
      list.forEach((p, i) => {
        const tile = document.createElement('div');
        tile.className = 'gtile' + (p.alive ? '' : ' out') + (p.id === meId ? ' me' : '');
        tile.style.animationDelay = (i * 70) + 'ms';
        tile.innerHTML = `<div class="gcard">${svg(cards[p.id])}${p.alive ? '' : '<div class="gout">아웃</div>'}</div>
          <div class="gname">${p.id === meId ? '⭐ ' : ''}${esc(p.name)}</div>`;
        grid.appendChild(tile);
      });
      col.appendChild(grid);
      cols.appendChild(col);
    }
    host.appendChild(cols);
  }

  window.Cards = { svg, back, showDuel, duelToast, gallery };
})();
