// 맵, 캐릭터, 미니맵 그리기 (학생·교사 화면 공용)
(function () {
  // 오래된 크롬(업데이트가 끝난 크롬북 등)에는 roundRect가 없어서 직접 만들어 줌
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
    };
  }

  const TEAM_COLOR = ['#2d6cdf', '#e0413a', '#888888'];
  const P = {};
  for (const part of window.Looks.PARTS) P[part.key] = part;

  // ---------- 캔버스 크기 ----------
  // 부모 영역에 꽉 차게 (학생: 카메라 화면)
  function fillCanvas(canvas) {
    const box = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = box.width + 'px';
    canvas.style.height = box.height + 'px';
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    return { dpr, w: box.width, h: box.height };
  }
  // 맵 비율에 맞춰 (교사: 전체 지도)
  function fitCanvas(canvas, map) {
    const box = canvas.parentElement.getBoundingClientRect();
    const scale = Math.min(box.width / map.W, box.height / map.H);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = map.W * scale + 'px';
    canvas.style.height = map.H * scale + 'px';
    canvas.width = Math.round(map.W * scale * dpr);
    canvas.height = Math.round(map.H * scale * dpr);
    return scale * dpr;
  }

  // ---------- 맵 ----------
  function shapePath(ctx, s) {
    ctx.beginPath();
    if (s.shape === 'rect') ctx.rect(s.x, s.y, s.w, s.h);
    else if (s.shape === 'circle') ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    else if (s.shape === 'oval') ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
    else if (s.shape === 'line') { ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); }
  }
  function drawShape(ctx, s) {
    shapePath(ctx, s);
    if (s.color) { ctx.fillStyle = s.color; ctx.fill(); }
    if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.width || 2; ctx.stroke(); }
  }
  function label(ctx, s) {
    if (!s.label) return;
    // 그림을 가리지 않도록 물체 아래쪽에 작게
    const cx = s.shape === 'circle' ? s.x : s.x + s.w / 2;
    const cy = s.shape === 'circle' ? s.y + s.r + 10 : s.y + s.h + 10;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.strokeText(s.label, cx, cy);
    ctx.fillStyle = '#fff'; ctx.fillText(s.label, cx, cy);
  }
  function bounds(s) {
    if (s.shape === 'circle') return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    if (s.shape === 'rect') return [s.x, s.y, s.x + s.w, s.y + s.h];
    return null;
  }
  // 지금 화면에 보이는 영역 (화면 밖 물체는 그리지 않아 느린 크롬북에서도 부드럽게)
  function viewRect(ctx) {
    try {
      const inv = ctx.getTransform().inverse();
      const a = inv.transformPoint(new DOMPoint(0, 0));
      const b = inv.transformPoint(new DOMPoint(ctx.canvas.width, ctx.canvas.height));
      return [Math.min(a.x, b.x) - 80, Math.min(a.y, b.y) - 80, Math.max(a.x, b.x) + 80, Math.max(a.y, b.y) + 80];
    } catch (e) { return null; }
  }

  function drawMap(ctx, map, opts = {}) {
    const v = viewRect(ctx);
    const seen = (s) => { const b = bounds(s); return !v || !b || (b[2] > v[0] && b[0] < v[2] && b[3] > v[1] && b[1] < v[3]); };
    ctx.fillStyle = map.ground; ctx.fillRect(0, 0, map.W, map.H);
    // 잔디/바닥 무늬
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let x = 0; x < map.W; x += 160) ctx.fillRect(x, 0, 80, map.H);
    ctx.fillStyle = 'rgba(45,108,223,.14)'; ctx.fillRect(0, 0, map.zone, map.H);
    ctx.fillStyle = 'rgba(224,65,58,.14)'; ctx.fillRect(map.W - map.zone, 0, map.zone, map.H);
    const deco = map.deco.filter(seen), obs = map.obstacles.filter(seen);
    for (const d of deco) if (!(window.Props && Props.drawDeco(ctx, d))) drawShape(ctx, d);
    for (const o of obs) { // 그림자
      ctx.save(); ctx.translate(4, 6); ctx.globalAlpha = 0.22;
      shapePath(ctx, o); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    }
    if (window.Props) Props.drawAll(ctx, obs, map);
    else for (const o of obs) drawShape(ctx, o);
    // 낮은 장애물(점프로 넘을 수 있음)은 점선 테두리
    ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
    for (const o of obs) if (o.low) {
      const b = bounds(o);
      ctx.beginPath();
      if (o.shape === 'circle') ctx.arc(o.x, o.y, o.r + 3, 0, Math.PI * 2);
      else ctx.rect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6);
      ctx.stroke();
    }
    ctx.restore();
    if (opts.labels !== false) {
      for (const d of deco) label(ctx, d);
      for (const o of obs) label(ctx, o);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 6; ctx.strokeRect(0, 0, map.W, map.H);
  }
  const thumbs = {};
  function mapThumb(map, w) {
    const key = map.id + ':' + map.W + ':' + w;
    if (thumbs[key]) return thumbs[key];
    const c = document.createElement('canvas');
    const sc = w / map.W;
    c.width = Math.round(w); c.height = Math.round(map.H * sc);
    const x = c.getContext('2d');
    x.scale(sc, sc);
    drawMap(x, map, { labels: false });
    return (thumbs[key] = c);
  }

  // ---------- 캐릭터 ----------
  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  }
  function circle(ctx, x, y, r, fill) { ellipse(ctx, x, y, r, r, fill); }
  function rrect(ctx, x, y, w, h, r, fill) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  }

  // look: {skin,hair,hairColor,top,outfit,hat,acc}, (x,y): 발밑 원의 중심
  function drawCharacter(ctx, x, y, look, o = {}) {
    look = look || {};
    const sc = o.scale || 1;
    const fx = o.fx || 0, fy = o.fy || 0;
    const skin = P.skin.colors[look.skin || 0];
    const hc = P.hairColor.colors[look.hairColor || 0];
    const oc = P.outfit.colors[look.outfit || 0];
    const team = TEAM_COLOR[o.team ?? 2];
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc*(Looks.female(look)?.94:1), sc);
    if (o.alive === false) { ctx.globalAlpha = 0.35; ctx.filter = 'grayscale(1)'; }

    // 팀 표시: 발밑 원
    ellipse(ctx, 0, 14, 17, 6.5, 'rgba(0,0,0,.3)');
    ctx.beginPath(); ctx.ellipse(0, 14, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = team; ctx.lineWidth = 3.5; ctx.stroke();
    if (o.me) { ctx.beginPath(); ctx.ellipse(0, 14, 22, 9, 0, 0, Math.PI * 2); ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.5; ctx.stroke(); }
    if (o.lift) ctx.translate(0, -o.lift);

    const tile=window.Render?.sprite92?.(look,o.team??2,o.num??0)
    if(tile){
      if(fx||fy){
        ctx.fillStyle=o.me?'#ffdf54':team
        ctx.save();ctx.translate(0,13);ctx.rotate(Math.atan2(fy,fx))
        ctx.beginPath();ctx.moveTo(24,0);ctx.lineTo(16,-4);ctx.lineTo(16,4);ctx.fill();ctx.restore()
      }
      ctx.drawImage(tile,-26,-37,52,52);ctx.restore();return
    }
    // 뒤쪽 소품
    if (look.acc === 6) { // 날개
      ellipse(ctx, -14, -2, 9, 13, '#ffffff'); ellipse(ctx, 14, -2, 9, 13, '#ffffff');
      ellipse(ctx, -14, -2, 5, 9, '#e8f1ff'); ellipse(ctx, 14, -2, 5, 9, '#e8f1ff');
    }
    if (look.acc === 3) { // 망토
      ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(10, -5); ctx.lineTo(15, 13); ctx.lineTo(-15, 13); ctx.closePath();
      ctx.fillStyle = '#6c3483'; ctx.fill();
    }
    if (look.acc === 4) rrect(ctx, -13, -3, 26, 13, 4, '#8d6e63'); // 배낭
    if (look.top === 2) circle(ctx, 0, -13, 13.5, oc); // 후드
    if (look.hair === 2) ellipse(ctx, 0, -9, 13, 12, hc); // 긴 머리 뒤
    if (look.hair === 6) ellipse(ctx, 0, -2, 5, 8, hc); // 포니테일

    // 다리
    const pants = look.top === 4 ? oc : look.top === 5 ? '#f4f4f4' : '#34495e';
    rrect(ctx, -7.5, 7, 6, 8, 2, pants); rrect(ctx, 1.5, 7, 6, 8, 2, pants);
    // 팔
    circle(ctx, -12, 2, 3.6, skin); circle(ctx, 12, 2, 3.6, skin);
    // 몸통
    const shirt = (look.top === 4 || look.top === 5) ? '#f7f7f7' : oc;
    rrect(ctx, -10.5, -5, 21, 15, 5, shirt);
    ctx.save(); ctx.beginPath(); ctx.roundRect(-10.5, -5, 21, 15, 5); ctx.clip();
    if(look.top>=6){
      ctx.fillStyle='#ffffffaa'
      if(look.top===6)for(let i=-10;i<11;i+=5){ctx.fillRect(i,-5,2,15);ctx.fillRect(-11,i,22,2)}
      if(look.top===7){ctx.save();ctx.rotate(-.65);ctx.fillRect(-16,0,32,4);ctx.restore()}
      if(look.top===8)for(const x of [-9,-.6,8])ctx.fillRect(x,-5,1.4,15)
      if(look.top===9)for(let x=-8;x<=8;x+=4)for(let y=-3;y<10;y+=4)circle(ctx,x,y,1,'white')
    }
    if (look.top === 1) { // 줄무늬
      ctx.fillStyle = oc === '#f4f4f4' ? '#2d3436' : 'rgba(255,255,255,.75)';
      ctx.fillRect(-11, -1, 22, 2.5); ctx.fillRect(-11, 4.5, 22, 2.5);
    } else if (look.top === 2) { // 후드티 주머니
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-6, 4, 12, 5);
    } else if (look.top === 3) { // 운동복
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-10.5, -5, 2.5, 15); ctx.fillRect(8, -5, 2.5, 15);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-0.6, -5, 1.2, 15);
    } else if (look.top === 4) { // 멜빵
      ctx.fillStyle = oc; ctx.fillRect(-7, -5, 3, 15); ctx.fillRect(4, -5, 3, 15); ctx.fillRect(-10.5, 4, 21, 6);
    } else if (look.top === 5) { // 도복
      ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(1, 4); ctx.moveTo(5, -5); ctx.lineTo(-1, 4); ctx.stroke();
      ctx.fillStyle = oc === '#f4f4f4' ? '#2d3436' : oc; ctx.fillRect(-10.5, 4, 21, 2.6);
    }
    ctx.restore();
    if (look.acc === 4) { ctx.fillStyle = '#5d4037'; ctx.fillRect(-7, -5, 2.2, 10); ctx.fillRect(4.8, -5, 2.2, 10); }
    if (look.acc === 5) rrect(ctx, -9, -6.5, 18, 4.5, 2, '#f5b041'); // 목도리

    // 머리
    if(look.acc===7)for(const side of [-1,1])ellipse(ctx,side*2,0,2.4,1.8,'#d22449')
    if(look.acc===8)rrect(ctx,-1.7,-2,3.4,10,1,'#19243a')
    if(look.acc===9)circle(ctx,0,2,2.8,'#ffd141')
    if(look.face===3)rrect(ctx,-10.8,-22,21.6,20,6,skin)
    else ellipse(ctx,0,-13,look.face===1?12:look.face===2?9.5:11,11,skin);
    const top = () => { ctx.beginPath(); ctx.arc(0, -13.5, 11.6, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fillStyle = hc; ctx.fill(); };
    switch (look.hair) {
      case 0: top(); ellipse(ctx, -5, -19, 6, 3.4, hc); break;
      case 1: top(); for (const [a, b] of [[-9, -20], [-4, -24], [2, -24], [8, -20], [0, -21]]) circle(ctx, a, b, 4.2, hc); break;
      case 2: top(); rrect(ctx, -12.5, -16, 4.5, 15, 2, hc); rrect(ctx, 8, -16, 4.5, 15, 2, hc); break;
      case 3: top(); circle(ctx, -13, -9, 5, hc); circle(ctx, 13, -9, 5, hc); break;
      case 4: ctx.globalAlpha *= 0.55; top(); ctx.globalAlpha /= 0.55; break;
      case 5: top(); ctx.beginPath();
        for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 4.5 - 3, -21); ctx.lineTo(i * 4.5, -29 + Math.abs(i) * 2); ctx.lineTo(i * 4.5 + 3, -21); }
        ctx.fillStyle = hc; ctx.fill(); break;
      case 6: top();ellipse(ctx,10,-20,5,8,hc);circle(ctx,7,-23,2,oc);break;
      case 7: top();for(const d of [-1,1])rrect(ctx,d*10-2,-17,4,11,1.5,hc);break;
      case 8: top();for(const d of [-1,1])circle(ctx,d*10,-23,5,hc);break;
      case 9: top();for(let j=-3;j<=3;j++)circle(ctx,j*3.2,-22+j*j*.6,3.5,hc);break;
      case 11: top();for(const d of [-1,1]){for(let j=0;j<4;j++)circle(ctx,d*(11+j%2),-13+j*3,2.5,hc);circle(ctx,d*12,-1,1.5,oc)}break;
      case 12: top();circle(ctx,0,-25,5,hc);rrect(ctx,-4,-23,8,1.5,.6,oc);break;
      case 10:
        ctx.beginPath();ctx.moveTo(-11,-12);ctx.bezierCurveTo(-14,-30,13,-32,11,-12)
        ctx.quadraticCurveTo(7,-14,4,-21);ctx.quadraticCurveTo(-1,-15,-11,-12)
        ctx.closePath();ctx.fillStyle=hc;ctx.fill();break
      default: top();break;
    }

    // 눈
    const ex = fx * 2.2, ey = fy * 1.5;
    if (o.alive === false) {
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (const cx of [-4, 4]) { ctx.moveTo(cx - 1.8, -13.8); ctx.lineTo(cx + 1.8, -10.2); ctx.moveTo(cx + 1.8, -13.8); ctx.lineTo(cx - 1.8, -10.2); }
      ctx.stroke();
    } else {
      circle(ctx, -4 + ex, -12 + ey, 1.7, '#222'); circle(ctx, 4 + ex, -12 + ey, 1.7, '#222');
      ellipse(ctx, -7 + ex * 0.5, -8.5, 2, 1.2, 'rgba(255,120,120,.45)'); ellipse(ctx, 7 + ex * 0.5, -8.5, 2, 1.2, 'rgba(255,120,120,.45)');
    }
    for(const i of [-1,1]){
      if(look.cheek===1)ellipse(ctx,i*7,-8,2.6,1.6,'#fa7979')
      if(look.cheek===2)for(const j of [-1,0,1])circle(ctx,i*7+j*1.3,-8-Math.abs(j),.45,'#7e4730')
      if(look.cheek===3)rrect(ctx,i*7-2,-9,4,1.6,.4,team)
      if(look.acc===10)rrect(ctx,i*11-1,-12,2,5,1,'white')
    }
    if (look.acc === 1) {
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.arc(-4 + ex, -12 + ey, 3.3, 0, Math.PI * 2); ctx.moveTo(7.3 + ex, -12 + ey); ctx.arc(4 + ex, -12 + ey, 3.3, 0, Math.PI * 2);
      ctx.moveTo(-0.7 + ex, -12 + ey); ctx.lineTo(0.7 + ex, -12 + ey); ctx.stroke();
    }
    if (look.acc === 2) {
      rrect(ctx, -8 + ex, -14.5 + ey, 7, 4.6, 2, '#111'); rrect(ctx, 1 + ex, -14.5 + ey, 7, 4.6, 2, '#111');
      ctx.fillStyle = '#111'; ctx.fillRect(-1 + ex, -13 + ey, 2, 1.2);
    }

    // 모자
    switch (look.hat) {
      case 8:rrect(ctx,-8,-26,16,4,1,'#ffbe28');for(const x of [-6,0,6])circle(ctx,x,-27,2.4,'#ffbe28');break
      case 9:for(const i of [-1,1])circle(ctx,i*9,-23,4,'#995433');break
      case 10:ctx.beginPath();ctx.ellipse(0,-29,10,2.6,0,0,Math.PI*2);ctx.strokeStyle='#ffd141';ctx.lineWidth=2;ctx.stroke();break
      case 11:rrect(ctx,-.7,-29,1.4,6,.5,'green');for(const i of [-1,1])ellipse(ctx,i*3,-29,3.5,1.9,'#69c545');break
      case 1: // 야구모자
        ctx.beginPath(); ctx.arc(0, -15, 11.5, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#34495e'; ctx.fill();
        ellipse(ctx, fx * 7, -15.5 + Math.max(0, fy) * 2, 10, 3, '#2c3e50'); circle(ctx, 0, -26, 1.8, '#fff'); break;
      case 2: // 비니
        ctx.beginPath(); ctx.arc(0, -15, 11.8, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#9b59b6'; ctx.fill();
        rrect(ctx, -12, -17, 24, 4, 2, '#7d3c98'); circle(ctx, 0, -27.5, 3.5, '#f5eef8'); break;
      case 3: // 머리띠
        ctx.beginPath(); ctx.arc(0, -13, 11.8, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = '#ff6b81'; ctx.lineWidth = 3; ctx.stroke(); break;
      case 4: // 헤드폰
        ctx.beginPath(); ctx.arc(0, -13, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.strokeStyle = '#222'; ctx.lineWidth = 2.6; ctx.stroke();
        rrect(ctx, -15, -16, 5, 8, 2, '#e74c3c'); rrect(ctx, 10, -16, 5, 8, 2, '#e74c3c'); break;
      case 5: // 밀짚모자
        ellipse(ctx, 0, -19, 18, 5, '#e3bf6b');
        ctx.beginPath(); ctx.arc(0, -19, 9, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#d9ad4f'; ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(-9, -21, 18, 2.2); break;
      case 6: // 고양이 귀
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(s * 3, -22); ctx.lineTo(s * 9, -30); ctx.lineTo(s * 11, -19); ctx.closePath(); ctx.fillStyle = hc; ctx.fill();
          ctx.beginPath(); ctx.moveTo(s * 5, -22); ctx.lineTo(s * 8.6, -27); ctx.lineTo(s * 9.6, -20.5); ctx.closePath(); ctx.fillStyle = '#ffb6c1'; ctx.fill();
        }
        break;
      case 7: // 토끼 귀
        for (const s of [-1, 1]) { ellipse(ctx, s * 5, -30, 3.6, 9, '#ffffff'); ellipse(ctx, s * 5, -30, 1.8, 6.5, '#ffb6c1'); }
        break;
    }
    ctx.restore();
  }

  // 카드 그림(SVG)을 캔버스용 이미지로 (한 번 만들어 두고 계속 씀)
  const cardImgs = {};
  function cardImage(card) {
    if (!window.Cards || !card) return null;
    const key = card.type + (card.stars || '');
    let im = cardImgs[key];
    if (!im) {
      im = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Cards.svg(card));
      cardImgs[key] = im;
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  // players: [{id,n,t,x,y,fx,fy,a,s,ty,j,st,tr}], opts: {meId, cards, cardName, looks, types, charScale, heads}
  // heads: {id: card} 머리 위에 카드 그림을 띄울 사람 (같은 팀원, 첩보원이 알아낸 상대)
  function drawPlayers(ctx, players, opts = {}) {
    const k0 = opts.charScale || 1;
    const sorted = players.slice().sort((a, b) => (a.a !== b.a ? (a.a ? 1 : -1) : a.y - b.y));
    for (const p of sorted) {
      const look = opts.looks && opts.looks[p.id];
      const type = p.ty || (opts.types && opts.types[p.id]) || 'normal';
      const A = window.Abilities ? Abilities.get(type) : { radius: 14 };
      const k = k0 * (A.radius / 14);       // 몸 크기에 맞춰 캐릭터 크기 조절
      const lift = (p.lift ?? (p.j ? 34 : 0)) * .48;            // 점프 중이면 공중에 떠 보이게
      // 숨기 스킬: 상대 팀 화면에서는 아주 흐릿하고 이름표가 없음 (같은 팀·선생님은 반투명)
      const hidden = p.a && p.e === 'hide';
      const enemyView = opts.myTeam !== undefined && opts.myTeam !== null && opts.myTeam !== 2 && p.t !== opts.myTeam;
      if (hidden && enemyView) {
        ctx.save(); ctx.globalAlpha = 0.13;
        drawCharacter(ctx, p.x, p.y, look, { num:opts.numbers?.[p.id],team: p.t, fx: p.fx, fy: p.fy, alive: true, scale: k, lift });
        ctx.restore();
        continue;
      }
      if (p.s && p.a) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 24 * k, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      }
      if (p.a && p.e === 'dash') { // 질주: 뒤로 바람 줄
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5 * k; ctx.lineCap = 'round';
        for (const off of [-8, 0, 8]) {
          const sx = p.x - p.fx * 20 * k - p.fy * off * k, sy = p.y - p.fy * 20 * k + p.fx * off * k;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - p.fx * 22 * k, sy - p.fy * 22 * k); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      if (hidden) ctx.globalAlpha = 0.45;
      drawCharacter(ctx, p.x, p.y, look, { num:opts.numbers?.[p.id],team: p.t, fx: p.fx, fy: p.fy, alive: p.a, me: p.id === opts.meId, scale: k, lift });
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = p.a ? 1 : 0.5;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // 이름표 (팀 색) + 능력 아이콘 (스킬을 쓰는 중이면 스킬 아이콘)
      ctx.font = `bold ${Math.round(13 * k0)}px sans-serif`;
      const sk = p.a && p.e && window.Abilities ? Object.values(Abilities.SKILLS).find(s => s.id === p.e) : null;
      const icon = sk ? sk.icon + ' ' : type !== 'normal' && A.icon ? A.icon + ' ' : '';
      const text = icon + (p.a ? p.n : p.n + ' (아웃)');
      const tw = ctx.measureText(text).width + 10 * k0, th = 18 * k0, ty = p.y - 40 * k - lift * k;
      ctx.beginPath(); ctx.roundRect(p.x - tw / 2, ty - th / 2, tw, th, 8 * k0);
      ctx.fillStyle = TEAM_COLOR[p.t]; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(text, p.x, ty + 1);
      // 머리 위 카드 그림
      const head = opts.heads && opts.heads[p.id];
      const im = head && cardImage(head);
      if (im) {
        const cw = 30 * k0, ch = 42 * k0, cx = p.x - cw / 2, cy = ty - th / 2 - ch - 3 * k0;
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(cx + 2 * k0, cy + 3 * k0, cw, ch);
        ctx.drawImage(im, cx, cy, cw, ch);
        if (head.seen) { // 첩보원이 알아낸 상대 카드 표시
          ctx.font = `bold ${Math.round(14 * k0)}px sans-serif`; ctx.fillText('🕵️', cx + cw, cy + 4 * k0);
        }
      }
      let below = p.y + 24 * k;
      // 내 체력 막대
      if (p.id === opts.meId && p.a && typeof p.st === 'number') {
        const bw = 34 * k0, bh = 5 * k0, bx = p.x - bw / 2, by = below - 2 * k0;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        const blink = p.tr && Math.floor(Date.now() / 250) % 2;
        ctx.fillStyle = p.tr ? (blink ? '#ff5252' : '#b71c1c') : p.st > 50 ? '#4caf50' : p.st > 25 ? '#ffc107' : '#ff7043';
        ctx.fillRect(bx, by, bw * Math.max(0, Math.min(100, p.st)) / 100, bh);
        below += 8 * k0;
      }
      const card = opts.cards && opts.cards[p.id];
      if (card) {
        const c = opts.cardName(card);
        ctx.font = `bold ${Math.round(12 * k0)}px sans-serif`;
        const w = ctx.measureText(c).width + 8 * k0, cy = below + 4 * k0;
        ctx.fillStyle = card.type === 'king' ? '#ffd54f' : 'rgba(0,0,0,.75)';
        ctx.beginPath(); ctx.roundRect(p.x - w / 2, cy - 8 * k0, w, 16 * k0, 4 * k0); ctx.fill();
        ctx.fillStyle = card.type === 'king' ? '#000' : '#fff';
        ctx.fillText(c, p.x, cy + 1);
      }
      ctx.restore();
    }
  }
  // 미니맵: 우리 팀은 항상, 상대 팀은 레이더가 켜졌을 때(opts.enemies)나 추적 스킬(opts.track)일 때만
  // 숨기 스킬을 쓴 상대는 미니맵에도 안 보임
  function drawMinimap(ctx, map, x, y, w, players, meId, myTeam, opts = {}) {
    const th = mapThumb(map, w), sc = w / map.W, h = th.height;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.drawImage(th, x, y, w, h);
    window.play9?.mini(ctx,map,x,y,w);
    ctx.globalAlpha = 1;
    const z = opts.zone;
    if (z) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + z.x0 * sc, y + z.y0 * sc, (z.x1 - z.x0) * sc, (z.y1 - z.y0) * sc);
      ctx.fillStyle = 'rgba(229,57,53,.35)'; ctx.fill('evenodd');
      ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 1.5; ctx.strokeRect(x + z.x0 * sc, y + z.y0 * sc, (z.x1 - z.x0) * sc, (z.y1 - z.y0) * sc);
      ctx.restore();
    }
    const track = opts.track || null;
    for (const p of players) {
      if (!p.a) continue;
      const mine = p.t === myTeam || p.id === meId;
      const tracked = track && track.has(p.id);
      if (!mine && !(opts.enemies || tracked)) continue;
      if (!mine && p.e === 'hide') continue;
      const px = x + p.x * sc, py = y + p.y * sc;
      ctx.beginPath(); ctx.arc(px, py, p.id === meId ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = p.id === meId ? '#ffeb3b' : TEAM_COLOR[p.t]; ctx.fill();
      ctx.strokeStyle = mine ? '#fff' : '#000'; ctx.lineWidth = 1; ctx.stroke();
      if (tracked) { ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    if (opts.label) {
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,.7)'; const tw = ctx.measureText(opts.label).width;
      ctx.fillRect(x, y + h + 4, tw + 8, 16); ctx.fillStyle = '#ffeb3b'; ctx.fillText(opts.label, x + 4, y + h + 6);
    }
    ctx.restore();
    return h;
  }

  // 경기장 좁혀지기(빨간 구역)와 바리케이드 벽 – 지도 좌표로 그림
  function drawArena(ctx, map, st) {
    if (!st) return;
    const z = st.zone;
    if (z) {
      ctx.save();
      ctx.beginPath(); ctx.rect(-50, -50, map.W + 100, map.H + 100); ctx.rect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
      const pulse = 0.28 + 0.07 * Math.sin(Date.now() / 300);
      ctx.fillStyle = `rgba(229,57,53,${pulse})`; ctx.fill('evenodd');
      ctx.setLineDash([16, 10]); ctx.lineDashOffset = -Date.now() / 40;
      ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 6; ctx.strokeRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
      ctx.restore();
    }
    for (const w of st.walls || []) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(w.x + 4, w.y + 5, w.w, w.h);
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = TEAM_COLOR[w.t] || '#5d4037'; ctx.lineWidth = 3; ctx.strokeRect(w.x, w.y, w.w, w.h);
      // 벽돌 줄무늬
      ctx.strokeStyle = 'rgba(62,39,35,.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
      const long = w.w > w.h;
      for (let i = 14; i < (long ? w.w : w.h); i += 14) {
        if (long) { ctx.moveTo(w.x + i, w.y); ctx.lineTo(w.x + i, w.y + w.h); }
        else { ctx.moveTo(w.x, w.y + i); ctx.lineTo(w.x + w.w, w.y + i); }
      }
      ctx.stroke(); ctx.restore();
    }
  }

  // 스킬을 쓴 순간 보이는 효과: 퍼지는 고리 + 스킬 이름
  // bursts: [{id, s, t0}] , pos: {id: {x,y}}
  function drawBursts(ctx, bursts, pos, k = 1) {
    const now = performance.now();
    for (const b of bursts) {
      const p = pos[b.id]; if (!p) continue;
      const u = (now - b.t0) / 1300; if (u >= 1) continue;
      const S = window.Abilities && Object.values(Abilities.SKILLS).find(s => s.id === b.s);
      const big = b.s === 'cheer' ? Abilities.CHEER_RANGE : 60 * k;
      ctx.save();
      ctx.globalAlpha = 1 - u;
      ctx.beginPath(); ctx.arc(p.x, p.y, 10 * k + big * Math.min(1, u * 1.6), 0, Math.PI * 2);
      ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 4 * k; ctx.stroke();
      if (S && !b.quiet) {
        ctx.font = `900 ${Math.round(17 * k)}px sans-serif`; ctx.textAlign = 'center';
        const ty = p.y - 70 * k - u * 24 * k, text = S.icon + ' ' + S.name + '!';
        ctx.lineWidth = 4 * k; ctx.strokeStyle = '#000'; ctx.strokeText(text, p.x, ty);
        ctx.fillStyle = '#ffeb3b'; ctx.fillText(text, p.x, ty);
      }
      ctx.restore();
    }
  }

  // 서버 상태를 부드럽게 보간
  function Smoother() {
    const shown = new Map();
    return {
      update(players, k = 0.35) {
        const out = [];
        for (const p of players) {
          const s = shown.get(p.id);
          if (!s || Math.hypot(s.x - p.x, s.y - p.y) > 150) shown.set(p.id, { x: p.x, y: p.y });
          else { s.x += (p.x - s.x) * k; s.y += (p.y - s.y) * k; }
          const v = shown.get(p.id);
          out.push({ ...p, x: v.x, y: v.y });
        }
        return out;
      },
    };
  }

  // 대기실: 팀별로 진영에 줄 세워 보여주기
  function lobbyPositions(map, players) {
    const out = [];
    for (const t of [0, 1, 2]) {
      const list = players.filter(p => p.team === t);
      const cols = t === 2 ? 8 : 3, gap = 70;
      const x0 = t === 0 ? 70 : t === 1 ? map.W - 70 - (cols - 1) * gap : map.W / 2 - (cols - 1) * gap / 2;
      const rows = Math.ceil(list.length / cols);
      const y0 = t === 2 ? map.H - 60 - (rows - 1) * 80 : map.H / 2 - (rows - 1) * 40;
      list.forEach((p, i) => out.push({
        id: p.id, n: p.name, t, x: x0 + (i % cols) * gap, y: y0 + Math.floor(i / cols) * 80,
        fx: t === 0 ? 0.5 : t === 1 ? -0.5 : 0, fy: 0.5, a: true, s: false,
      }));
    }
    return out;
  }


  // Track takeoff once, including the local prediction and its later server echo.
  const flights=new Map()
  function jumpHeights(players,paused,phase,now=performance.now()){
    if(phase!=='play'){flights.clear();return}
    const ids=new Set()
    for(const p of players){
      ids.add(p.id)
      let f=flights.get(p.id)
      if(!f&&p.j&&p.a){
        const high=p.spring||p.e==='super'||(p.ty==='jumper'&&p.kc>=59)
        f={last:now,age:0,duration:1000*(high?Abilities.SUPER_JUMP.time:Abilities.JUMP_TIME),height:high?50:33}
        flights.set(p.id,f)
      }
      if(!f){p.lift=0;continue}
      if(!paused)f.age+=Math.min(100,Math.max(0,now-f.last))
      f.last=now
      const u=Math.min(1,f.age/f.duration)
      // Smooth the last part of descent and absorb impact over 110 ms.
      const v=u<.72?u:.72+.28*(1-((1-u)/.28)**2*(2-(1-u)/.28))
      const settle=Math.max(0,Math.min(1,(f.age-f.duration)/110))
      p.lift=p.a&&settle<1?4*f.height*v*(1-v)-1.35*Math.sin(Math.PI*settle)**2:0
      if(!p.a||(!p.j&&settle===1))flights.delete(p.id)
    }
    for(const id of flights.keys())if(!ids.has(id))flights.delete(id)
  }
  window.Render = { jumpHeights, TEAM_COLOR, fillCanvas, fitCanvas, drawMap, drawCharacter, drawPlayers, drawMinimap, drawArena, drawBursts, lobbyPositions, Smoother, cardImage, mapThumb };
})();
