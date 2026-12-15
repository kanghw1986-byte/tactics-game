// 장애물 그림 (위에서 내려다본 모습)
// 부딪히는 범위(판정)는 maps.js의 모양 그대로이고, 여기서는 보이는 그림만 바꿈.
(function () {
  const LINE = 'rgba(0,0,0,.38)';

  // ---------- 작은 도구 ----------
  function rgb(c) {
    c = c.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    const n = parseInt(c, 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  // a < 0 이면 어둡게, a > 0 이면 밝게
  function tone(c, a) {
    const t = a < 0 ? 0 : 255, p = Math.abs(a);
    const [r, g, b] = rgb(c).map(v => Math.round(v + (t - v) * p));
    return `rgb(${r},${g},${b})`;
  }
  // 물체마다 늘 같은 "무작위" 값 (나무 모양, 타이어 색 등)
  function rnd(o, i = 0) {
    const v = Math.sin(o.x * 12.9898 + o.y * 78.233 + i * 37.719) * 43758.5453;
    return v - Math.floor(v);
  }
  function box(ctx, x, y, w, h, r, fill, line = LINE, lw = 2) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function dot(ctx, x, y, r, fill, line = LINE, lw = 2) {
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function seg(ctx, x1, y1, x2, y2, color, w) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
  }
  // 긴 물체: 긴 쪽이 가로가 되도록 돌려서 가운데(0,0) 기준으로 그림
  function along(ctx, o, fn) {
    ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
    let L = o.w, S = o.h;
    if (o.h > o.w) { ctx.rotate(Math.PI / 2); L = o.h; S = o.w; }
    fn(L, S); ctx.restore();
  }
  function mid(ctx, o, fn) { ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); fn(o.w, o.h); ctx.restore(); }
  function at(ctx, o, fn) { ctx.save(); ctx.translate(o.x, o.y); fn(o.r); ctx.restore(); }

  // ---------- 장애물 종류 ----------
  const BY_LABEL = {
    '구령대': 'stage', '철봉': 'bar', '정글짐': 'jungle', '미끄럼틀': 'slide', '스탠드': 'stand',
    '평행봉': 'pbars', '타이어': 'tire', '벤치': 'bench', '화단': 'flowers', '농구대': 'hoop',
    '뜀틀': 'vault', '기둥': 'pillar', '평균대': 'beam', '공바구니': 'balls', '더미': 'dummy',
    '허들': 'hurdle', '네트': 'net', '심판대': 'ref', '의자': 'chair', '골대': 'goal',
  };
  function kindOf(o) {
    if (o.g && o.g.startsWith('goal')) return 'goal';
    if (o.g === 'net') return o.shape === 'circle' ? 'post' : 'net';
    if (BY_LABEL[o.label]) return BY_LABEL[o.label];
    if (o.shape === 'circle') return o.r <= 12 ? 'cone' : 'tree';
    return 'crate';
  }

  const DRAW = {
    // 구령대: 회색 단상 + 앞쪽 계단 + 연단
    stage(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 6, '#a9a397');
        const top = h * 0.66;
        box(ctx, -w / 2, -h / 2, w, top, 6, '#d6d0c4');
        for (let i = 0; i < 3; i++) {
          const y = -h / 2 + top + i * (h - top) / 3;
          box(ctx, -w / 2 + 6 + i * 6, y, w - 12 - i * 12, (h - top) / 3, 2, i % 2 ? '#c4beb2' : '#b5afa3', LINE, 1);
        }
        box(ctx, -15, -h / 2 + 6, 30, 16, 3, '#8d5a2b');
        dot(ctx, 0, -h / 2 + 11, 3, '#333', false);
        seg(ctx, -w / 2 + 10, -h / 2 + 4, w / 2 - 10, -h / 2 + 4, 'rgba(255,255,255,.5)', 2);
      });
    },
    // 철봉: 높이가 다른 봉 3개
    bar(ctx, o) {
      along(ctx, o, (L, S) => {
        const xs = [-L / 2 + S / 2, -L / 6, L / 6, L / 2 - S / 2];
        for (let i = 0; i < 3; i++) {
          seg(ctx, xs[i], 1.5, xs[i + 1], 1.5, 'rgba(0,0,0,.3)', Math.max(3, S * 0.3));
          seg(ctx, xs[i], 0, xs[i + 1], 0, ['#dfe6ec', '#f1c40f', '#e74c3c'][i], Math.max(3, S * 0.3));
        }
        for (const x of xs) dot(ctx, x, 0, S * 0.5, '#6d7b8a');
      });
    },
    // 평행봉: 나란한 봉 2개
    pbars(ctx, o) {
      along(ctx, o, (L, S) => {
        for (const y of [-S * 0.28, S * 0.28]) {
          seg(ctx, -L / 2 + 4, y + 1.5, L / 2 - 4, y + 1.5, 'rgba(0,0,0,.3)', 4);
          seg(ctx, -L / 2 + 4, y, L / 2 - 4, y, '#e8d4a8', 4);
          for (const x of [-L / 2 + S * 0.5, L / 2 - S * 0.5]) dot(ctx, x, y, S * 0.22, '#6d7b8a');
        }
      });
    },
    // 정글짐: 알록달록한 쇠파이프 격자 (두 겹으로 입체감)
    jungle(ctx, o) {
      mid(ctx, o, (w, h) => {
        const n = 4, colors = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6'];
        const grid = (off, alpha) => {
          ctx.globalAlpha = alpha;
          for (let i = 0; i <= n; i++) {
            const x = -w / 2 + 6 + i * (w - 12) / n + off, y = -h / 2 + 6 + i * (h - 12) / n + off;
            seg(ctx, x, -h / 2 + 6 + off, x, h / 2 - 6 + off, colors[i % 5], 5);
            seg(ctx, -w / 2 + 6 + off, y, w / 2 - 6 + off, y, colors[(i + 2) % 5], 5);
          }
          ctx.globalAlpha = 1;
        };
        grid(7, 0.45);
        grid(0, 1);
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
          dot(ctx, -w / 2 + 6 + i * (w - 12) / n, -h / 2 + 6 + j * (h - 12) / n, 3.2, '#eeeeee', LINE, 1);
        }
      });
    },
    // 미끄럼틀: 사다리 → 발판 → 파란 미끄럼판
    slide(ctx, o) {
      along(ctx, o, (L, S) => {
        const lx = -L / 2, lw = L * 0.2;
        for (const y of [-S * 0.34, S * 0.34]) seg(ctx, lx, y, lx + lw, y, '#7f8c8d', 4);
        for (let x = lx + 4; x < lx + lw; x += 7) seg(ctx, x, -S * 0.34, x, S * 0.34, '#95a5a6', 3);
        const px = lx + lw;
        box(ctx, px, -S / 2, S * 0.9, S, 5, '#f39c12');
        box(ctx, px + 4, -S / 2 + 4, S * 0.9 - 8, S - 8, 3, '#f8b84e', false);
        const cx = px + S * 0.9, cw = L / 2 - cx;
        box(ctx, cx, -S * 0.4, cw, S * 0.8, S * 0.4, '#2e86de');
        box(ctx, cx + 2, -S * 0.2, cw - 8, S * 0.4, S * 0.2, '#74b9ff', false);
        seg(ctx, cx + 6, -S * 0.08, cx + cw * 0.7, -S * 0.08, 'rgba(255,255,255,.6)', 2);
      });
    },
    // 스탠드(관람석): 계단식 줄 + 색깔 의자
    stand(ctx, o) {
      along(ctx, o, (L, S) => {
        const n = 4, rh = S / n;
        for (let i = 0; i < n; i++) {
          const y = -S / 2 + i * rh;
          box(ctx, -L / 2, y, L, rh, 0, i % 2 ? '#b8b8b8' : '#cdcdcd', LINE, 1);
          const seat = ['#2e86de', '#27ae60', '#2e86de', '#27ae60'][i];
          for (let x = -L / 2 + 4; x + 10 < L / 2; x += 14) box(ctx, x, y + 3, 10, rh * 0.5, 2, seat, false);
        }
      });
    },
    // 타이어: 색칠한 반쯤 묻힌 타이어
    tire(ctx, o) {
      at(ctx, o, (r) => {
        const color = ['#f1c40f', '#e74c3c', '#3498db', '#2ecc71', '#2d2d2d'][Math.floor(rnd(o) * 5)];
        dot(ctx, 0, 0, r, color);
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * Math.PI * 2;
          seg(ctx, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 'rgba(0,0,0,.22)', 1.5);
        }
        dot(ctx, 0, 0, r * 0.48, '#6b5035');
        dot(ctx, -r * 0.1, -r * 0.1, r * 0.3, 'rgba(0,0,0,.18)', false);
      });
    },
    // 나무: 초록 잎 뭉치 (가끔 꽃나무)
    tree(ctx, o) {
      at(ctx, o, (r) => {
        const greens = ['#3f8a3a', '#4c9a3f', '#367a32', '#5aa547'];
        const base = greens[Math.floor(rnd(o) * greens.length)];
        dot(ctx, 0, 0, r, tone(base, -0.25));
        const n = 6, rot = rnd(o, 1) * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = rot + i / n * Math.PI * 2;
          dot(ctx, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.5, i % 2 ? base : tone(base, 0.08), 'rgba(0,0,0,.15)', 1);
        }
        dot(ctx, 0, 0, r * 0.5, tone(base, 0.12), false);
        dot(ctx, -r * 0.3, -r * 0.32, r * 0.28, 'rgba(255,255,255,.18)', false);
        if (rnd(o, 2) < 0.25) {
          for (let i = 0; i < 9; i++) {
            const a = rnd(o, i + 3) * Math.PI * 2, d = rnd(o, i + 13) * r * 0.8;
            dot(ctx, Math.cos(a) * d, Math.sin(a) * d, 2.4, '#f8a5c2', false);
          }
        }
      });
    },
    // 벤치: 나무 판자 3장 + 쇠 받침
    bench(ctx, o) {
      along(ctx, o, (L, S) => {
        box(ctx, -L / 2, -S / 2, L, S, 4, '#5b4636');
        const n = 3, gap = 2, ph = (S - gap * (n + 1)) / n;
        for (let i = 0; i < n; i++) {
          const y = -S / 2 + gap + i * (ph + gap);
          box(ctx, -L / 2 + 2, y, L - 4, ph, 2, '#c58f5a', false);
          seg(ctx, -L / 2 + 10, y + ph * 0.5, L / 2 - 30, y + ph * 0.5, 'rgba(90,55,25,.35)', 1);
        }
        for (const x of [-L / 2 + 10, L / 2 - 16]) box(ctx, x, -S / 2 - 2, 6, S + 4, 2, '#3d3d3d');
      });
    },
    // 화단: 벽돌 테두리 + 흙 + 꽃
    flowers(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 6, '#b4553a');
        for (let x = -w / 2 + 12; x < w / 2; x += 14) {
          seg(ctx, x, -h / 2 + 1, x, -h / 2 + 6, 'rgba(0,0,0,.25)', 1);
          seg(ctx, x, h / 2 - 6, x, h / 2 - 1, 'rgba(0,0,0,.25)', 1);
        }
        box(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 4, '#6b4a2b', false);
        const petals = ['#ff6b81', '#feca57', '#ffffff', '#a29bfe', '#ff9f43'];
        const n = Math.max(4, Math.round(w * h / 420));
        for (let i = 0; i < n; i++) {
          const x = -w / 2 + 14 + rnd(o, i) * (w - 28), y = -h / 2 + 14 + rnd(o, i + 50) * (h - 28);
          dot(ctx, x + 3, y + 3, 4, '#3f8a3a', false);
          const c = petals[Math.floor(rnd(o, i + 99) * petals.length)];
          for (let k = 0; k < 5; k++) {
            const a = k / 5 * Math.PI * 2;
            dot(ctx, x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, c, false);
          }
          dot(ctx, x, y, 1.8, '#f1c40f', false);
        }
      });
    },
    // 농구대: 벽쪽 받침 + 백보드 + 주황 링과 그물
    hoop(ctx, o, map) {
      mid(ctx, o, (w, h) => {
        if (o.x + o.w / 2 > map.W / 2) ctx.scale(-1, 1);
        box(ctx, -w / 2, -h * 0.14, w * 0.4, h * 0.28, 3, '#4a4a4a');
        seg(ctx, -w / 2 + w * 0.35, 0, -2, 0, '#7a7a7a', 5);
        box(ctx, -3, -h * 0.36, 6, h * 0.72, 1, '#ffffff', '#333', 1.5);
        dot(ctx, 15, 0, 10, 'rgba(255,255,255,.25)', '#e8590c', 3);
        ctx.save(); ctx.setLineDash([2, 2]);
        dot(ctx, 15, 0, 6.5, null, 'rgba(255,255,255,.9)', 1.5);
        ctx.restore();
      });
    },
    // 뜀틀: 나무 단 + 흰 가죽 윗면
    vault(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 8, '#a35d30');
        box(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 7, '#b86b3a', 'rgba(0,0,0,.25)', 1);
        box(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 8, '#f4ecdc');
        ctx.save(); ctx.setLineDash([3, 3]);
        box(ctx, -w / 2 + 11, -h / 2 + 11, w - 22, h - 22, 6, null, 'rgba(120,90,60,.45)', 1);
        ctx.restore();
      });
    },
    // 기둥: 보호 매트를 두른 사각 기둥
    pillar(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 10, '#2f5fa7');
        box(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 8, '#3c73c4', false);
        box(ctx, -w * 0.28, -h * 0.28, w * 0.56, h * 0.56, 3, '#a9b3b5');
        seg(ctx, -w * 0.22, -h * 0.22, w * 0.05, -h * 0.22, 'rgba(255,255,255,.5)', 2);
      });
    },
    // 평균대: 양쪽 다리 + 긴 나무 봉
    beam(ctx, o) {
      along(ctx, o, (L, S) => {
        for (const x of [-L / 2 + 6, L / 2 - 24]) box(ctx, x, -S / 2, 18, S, 3, '#5d5d5d');
        box(ctx, -L / 2, -S * 0.2, L, S * 0.4, S * 0.2, '#ddbf8e');
        seg(ctx, -L / 2 + 6, -S * 0.07, L / 2 - 6, -S * 0.07, 'rgba(255,255,255,.5)', 2);
      });
    },
    // 공바구니: 철망 바구니에 공이 가득
    balls(ctx, o) {
      at(ctx, o, (r) => {
        const volley = o.color && o.color.toLowerCase() === '#f1c40f';
        dot(ctx, 0, 0, r, '#3a3a3a');
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.clip();
        const spots = [[0, 0]];
        for (let i = 0; i < 6; i++) spots.push([Math.cos(i / 6 * Math.PI * 2 + 0.3) * r * 0.58, Math.sin(i / 6 * Math.PI * 2 + 0.3) * r * 0.58]);
        const br = r * 0.32;
        for (const [x, y] of spots) {
          if (volley) {
            dot(ctx, x, y, br, '#f7f7f7', LINE, 1);
            ctx.beginPath(); ctx.arc(x - br * 0.4, y, br * 0.9, -0.9, 0.9); ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.beginPath(); ctx.arc(x + br * 0.5, y + br * 0.3, br * 0.8, 2.2, 4); ctx.strokeStyle = '#2e86de'; ctx.stroke();
          } else {
            dot(ctx, x, y, br, '#e67e22', LINE, 1);
            seg(ctx, x - br, y, x + br, y, 'rgba(0,0,0,.5)', 1);
            seg(ctx, x, y - br, x, y + br, 'rgba(0,0,0,.5)', 1);
            ctx.beginPath(); ctx.arc(x - br * 1.1, y, br * 0.8, -0.8, 0.8); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.stroke();
          }
        }
        ctx.restore();
        dot(ctx, 0, 0, r * 0.95, null, '#9aa0a6', 3);
      });
    },
    // 훈련용 더미(마네킹): 받침 + 어깨 + 머리
    dummy(ctx, o) {
      at(ctx, o, (r) => {
        dot(ctx, 0, 0, r * 0.95, '#2d2d2d');
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fillStyle = o.color || '#d35400'; ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
        dot(ctx, 0, 0, r * 0.38, tone(o.color || '#d35400', -0.15));
        dot(ctx, -r * 0.1, -r * 0.12, r * 0.14, 'rgba(255,255,255,.35)', false);
      });
    },
    // 허들: 양쪽 받침 + 빨강·흰 줄무늬 가로대
    hurdle(ctx, o) {
      along(ctx, o, (L, S) => {
        for (const x of [-L / 2, L / 2 - 6]) box(ctx, x, -S / 2, 6, S, 2, '#333');
        const n = Math.max(4, Math.round(L / 16)), sw = (L - 12) / n;
        for (let i = 0; i < n; i++) box(ctx, -L / 2 + 6 + i * sw, -S * 0.2, sw, S * 0.4, 0, i % 2 ? '#ffffff' : '#e74c3c', false);
        box(ctx, -L / 2 + 6, -S * 0.2, L - 12, S * 0.4, 1, null, LINE, 1.5);
      });
    },
    // 배구 네트: 그물 띠 + 흰 윗줄
    net(ctx, o) {
      along(ctx, o, (L, S) => {
        box(ctx, -L / 2, -S * 0.38, L, S * 0.76, 2, 'rgba(20,20,20,.6)', false);
        for (let x = -L / 2 + 4; x < L / 2; x += 7) seg(ctx, x, -S * 0.38, x, S * 0.38, 'rgba(255,255,255,.28)', 1);
        seg(ctx, -L / 2, -S * 0.15, L / 2, -S * 0.15, 'rgba(255,255,255,.28)', 1);
        seg(ctx, -L / 2, S * 0.15, L / 2, S * 0.15, 'rgba(255,255,255,.28)', 1);
        seg(ctx, -L / 2, 0, L / 2, 0, '#ffffff', 3);
      });
    },
    // 네트 기둥: 파란 보호대
    post(ctx, o) {
      at(ctx, o, (r) => {
        dot(ctx, 0, 0, r, '#2f5fa7');
        dot(ctx, 0, 0, r * 0.55, '#c7ced4');
        dot(ctx, -r * 0.15, -r * 0.15, r * 0.18, 'rgba(255,255,255,.6)', false);
      });
    },
    // 심판대: 쇠 틀 + 의자 + 발판 사다리
    ref(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 4, '#6f7c7d');
        box(ctx, -w * 0.38, -h * 0.42, w * 0.76, h * 0.48, 3, '#aab5b6');
        box(ctx, -w * 0.2, -h * 0.38, w * 0.4, h * 0.2, 4, '#2c3e50');
        for (const x of [-w * 0.26, w * 0.26]) seg(ctx, x, h * 0.08, x, h * 0.46, '#4d5758', 3);
        for (let y = h * 0.14; y < h * 0.46; y += 7) seg(ctx, -w * 0.26, y, w * 0.26, y, '#5f6b6c', 2.5);
      });
    },
    // 의자
    chair(ctx, o) {
      mid(ctx, o, (w, h) => {
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) dot(ctx, x * w * 0.36, y * h * 0.38, 3, '#444', false);
        box(ctx, -w * 0.38, -h * 0.3, w * 0.76, h * 0.66, 7, '#e67e22');
        box(ctx, -w * 0.3, -h * 0.22, w * 0.6, h * 0.5, 5, '#f0a04b', false);
        box(ctx, -w * 0.42, -h / 2, w * 0.84, h * 0.18, 5, '#b35a10');
      });
    },
    // 나무 상자
    crate(ctx, o) {
      mid(ctx, o, (w, h) => {
        box(ctx, -w / 2, -h / 2, w, h, 3, '#b98b56');
        box(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 2, '#c99c66', 'rgba(90,55,25,.4)', 1);
        seg(ctx, -w / 2 + 5, -h / 2 + 5, w / 2 - 5, h / 2 - 5, '#a8763f', 4);
        seg(ctx, w / 2 - 5, -h / 2 + 5, -w / 2 + 5, h / 2 - 5, '#a8763f', 4);
      });
    },
    // 고깔(콘): 위에서 본 원뿔
    cone(ctx, o) {
      at(ctx, o, (r) => {
        const c = o.color || '#f07a1a';
        box(ctx, -r, -r, r * 2, r * 2, r * 0.45, tone(c, -0.25));
        dot(ctx, 0, 0, r * 0.8, c, LINE, 1);
        dot(ctx, 0, 0, r * 0.56, '#ffffff', false);
        dot(ctx, 0, 0, r * 0.4, c, false);
        dot(ctx, -r * 0.08, -r * 0.08, r * 0.15, tone(c, 0.5), false);
      });
    },
    // 골대 기둥 (그물은 drawAll에서 묶음째 그림)
    goal(ctx, o) {
      box(ctx, o.x, o.y, o.w, o.h, Math.min(o.w, o.h) / 2, '#f4f4f4', 'rgba(0,0,0,.45)', 1.5);
    },
  };

  // 골대 그물: 같은 묶음 기둥들이 둘러싼 칸에 그물 무늬
  function goalNets(ctx, obstacles) {
    const groups = {};
    for (const o of obstacles) if (o.g && o.g.startsWith('goal')) (groups[o.g] = groups[o.g] || []).push(o);
    for (const list of Object.values(groups)) {
      const x0 = Math.min(...list.map(o => o.x)), y0 = Math.min(...list.map(o => o.y));
      const x1 = Math.max(...list.map(o => o.x + o.w)), y1 = Math.max(...list.map(o => o.y + o.h));
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 6) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
      for (let y = y0; y <= y1; y += 6) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke(); ctx.restore();
    }
  }

  function drawAll(ctx, obstacles, map) {
    goalNets(ctx, obstacles);
    for (const o of obstacles) {
      const fn = DRAW[o.kind || (o.kind = kindOf(o))];
      ctx.save();
      try { if(fn)fn(ctx,o,map);else if(o.shape==="circle")dot(ctx,o.x,o.y,o.r,o.color);else box(ctx,o.x,o.y,o.w,o.h,3,o.color,"#51493c",1.5); } finally { ctx.restore(); }
    }
  }

  // 바닥 그림 중 이름 있는 것(모래밭, 매트)
  function drawDeco(ctx, d) {
    if (d.shape !== 'rect' || !d.label) return false;
    if (d.label === '모래밭') {
      box(ctx, d.x, d.y, d.w, d.h, 6, '#9c7a4a', false);
      box(ctx, d.x + 5, d.y + 5, d.w - 10, d.h - 10, 4, '#ecd6a6', false);
      for (let i = 0; i < Math.round(d.w * d.h / 90); i++) {
        dot(ctx, d.x + 8 + rnd(d, i) * (d.w - 16), d.y + 8 + rnd(d, i + 500) * (d.h - 16), 1.2, i % 3 ? 'rgba(150,110,60,.35)' : 'rgba(255,255,255,.5)', false);
      }
      const bx = d.x + d.w * 0.75, by = d.y + d.h * 0.35;
      dot(ctx, bx, by, 9, '#e74c3c');
      dot(ctx, bx, by, 6, '#c0392b', false);
      return true;
    }
    if (d.label === '매트') {
      box(ctx, d.x, d.y, d.w, d.h, 6, d.color || '#3d6fb6', 'rgba(0,0,0,.3)');
      box(ctx, d.x + 4, d.y + 4, d.w - 8, d.h - 8, 4, null, 'rgba(255,255,255,.35)', 1.5);
      for (let i = 1; i < 3; i++) seg(ctx, d.x + d.w * i / 3, d.y + 4, d.x + d.w * i / 3, d.y + d.h - 4, 'rgba(0,0,0,.28)', 2);
      return true;
    }
    return false;
  }

  window.Props = { drawAll, drawDeco, kindOf };
})();

