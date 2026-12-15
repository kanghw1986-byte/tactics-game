// 3D 화면 (시험판) – 학생 화면에서 [화면] 버튼으로 켬
// 'tilt': 비스듬히 위에서 내려다보기 / 'fps': 1인칭 (내 눈으로 보기)
// 게임 규칙·판정은 그대로 서버가 하고, 이 파일은 그리기만 함. 게임 좌표 (x, y) → 3D 좌표 (x, 높이, y)
(function () {
  const TEAM = ['#2d6cdf', '#e0413a', '#888888'];
  const HAT_COLOR = ['', '#e53935', '#5c6bc0', '#ff80ab', '#424242', '#e6c27a', '#ff9800', '#fafafa'];
  const EYE = 52;           // 1인칭 눈 높이
  const P = {};
  for (const part of window.Looks.PARTS) P[part.key] = part;
  let THREE = null, loading = null;

  function supported() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  }
  // 3D 도구(Three.js)는 3D를 켤 때만 내려받음 (2D만 쓰면 느려지지 않게)
  function load() {
    if (THREE) return Promise.resolve(THREE);
    if (!loading) loading = import('/vendor/three.module.js').then((m) => (THREE = m));
    return loading;
  }
  function create(stage) { return load().then(() => new View(stage)); }

  // ---------- 재료(색) 모음: 같은 색은 한 번만 만듦 ----------
  const mats = {};
  function mat(color) {
    return mats[color] || (mats[color] = new THREE.MeshLambertMaterial({ color }));
  }
  let BOX = null, CYL = null, CONE = null, BALL = null;
  function shapes() {
    if (BOX) return;
    BOX = new THREE.BoxGeometry(1, 1, 1);
    CYL = new THREE.CylinderGeometry(1, 1, 1, 18);
    CONE = new THREE.ConeGeometry(1, 1, 14);
    BALL = new THREE.SphereGeometry(1, 14, 10);
  }
  function mesh(geo, color, sx, sy, sz, x, y, z, own) {
    const m = new THREE.Mesh(geo, own ? new THREE.MeshLambertMaterial({ color }) : mat(color));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    return m;
  }

  // ---------- 장애물 ----------
  function obstacleMesh(o) {
    const g = new THREE.Group();
    const color = o.color || '#8a8a8a';
    if (o.kind === 'tree') {
      g.add(mesh(CYL, '#6d4c2f', o.r * 0.32, 70, o.r * 0.32, o.x, 35, o.y));
      g.add(mesh(BALL, '#3f7d3a', o.r * 1.5, o.r * 1.3, o.r * 1.5, o.x, 95, o.y));
      return g;
    }
    if (o.kind === 'cone') { g.add(mesh(CONE, color, o.r, 26, o.r, o.x, 13, o.y)); return g; }
    const h = o.low ? 20 : o.shape === 'circle' ? 48 : Math.min(80, 40 + Math.min(o.w, o.h) * 0.35);
    if (o.shape === 'circle') g.add(mesh(CYL, color, o.r, h, o.r, o.x, h / 2, o.y));
    else if (o.shape === 'rect') g.add(mesh(BOX, color, o.w, h, o.h, o.x + o.w / 2, h / 2, o.y + o.h / 2));
    // 낮은 장애물(점프로 넘을 수 있음)은 하얀 띠로 표시
    if (o.low && o.shape === 'rect') g.add(mesh(BOX, '#ffffff', o.w + 2, 3, o.h + 2, o.x + o.w / 2, h + 1, o.y + o.h / 2));
    return g;
  }

  // ---------- 캐릭터 (블록 장난감 모양) ----------
  function makeChar(look) {
    look = look || {};
    const skin = P.skin.colors[look.skin || 0], hc = P.hairColor.colors[look.hairColor || 0], oc = P.outfit.colors[look.outfit || 0];
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const add = (geo, color, sx, sy, sz, x, y, z) => { const m = mesh(geo, color, sx, sy, sz, x, y, z, true); body.add(m); return m; };
    const legL = add(BOX, '#3a3f55', 9, 22, 10, -6, 11, 0), legR = add(BOX, '#3a3f55', 9, 22, 10, 6, 11, 0);
    add(BOX, oc, 26, 26, 16, 0, 35, 0);
    const armL = add(BOX, oc, 7, 22, 8, -17, 36, 0), armR = add(BOX, oc, 7, 22, 8, 17, 36, 0);
    add(BOX, skin, 22, 22, 22, 0, 59, 0);
    add(BOX, '#222222', 4, 4, 1, -5, 61, 11.2); add(BOX, '#222222', 4, 4, 1, 5, 61, 11.2);
    const hair = look.hair || 0;
    if (hair !== 4) { // 까까머리는 머리카락 없음
      add(BOX, hc, 24, 7, 24, 0, 72, 0);
      add(BOX, hc, 24, hair === 2 || hair === 6 ? 26 : 14, 6, 0, hair === 2 || hair === 6 ? 57 : 64, -10);
      if (hair === 3) { add(BOX, hc, 6, 14, 6, -15, 62, -4); add(BOX, hc, 6, 14, 6, 15, 62, -4); }
      if (hair === 5) add(CONE, hc, 8, 12, 8, 0, 81, 0);
    }
    const hat = look.hat || 0;
    if (hat === 6 || hat === 7) { // 고양이 귀 / 토끼 귀
      const eh = hat === 7 ? 18 : 8;
      add(BOX, hc, 5, eh, 4, -7, 76 + eh / 2, 0); add(BOX, hc, 5, eh, 4, 7, 76 + eh / 2, 0);
    } else if (hat === 3) add(BOX, HAT_COLOR[hat], 25, 4, 25, 0, 70, 0);
    else if (hat === 4) { add(BOX, HAT_COLOR[hat], 4, 12, 12, -13, 62, 0); add(BOX, HAT_COLOR[hat], 4, 12, 12, 13, 62, 0); }
    else if (hat > 0) {
      add(BOX, HAT_COLOR[hat], 26, 8, 26, 0, 78, 0);
      if (hat === 1) add(BOX, HAT_COLOR[hat], 22, 2, 12, 0, 74, 16);
      if (hat === 5) add(CYL, HAT_COLOR[hat], 22, 2, 22, 0, 75, 0);
    }
    const acc = look.acc || 0;
    if (acc === 1 || acc === 2) add(BOX, acc === 2 ? '#111111' : '#90a4ae', 20, 4, 2, 0, 61, 11.8);
    if (acc === 3) add(BOX, '#c62828', 24, 30, 2, 0, 36, -9);
    if (acc === 4) add(BOX, '#8d5a2b', 18, 20, 8, 0, 38, -12);
    if (acc === 5) add(BOX, '#e53935', 26, 5, 20, 0, 48, 0);
    if (acc === 6) { add(BOX, '#ffffff', 22, 16, 2, -14, 44, -10); add(BOX, '#ffffff', 22, 16, 2, 14, 44, -10); }
    // 발밑 팀 고리
    const ring = new THREE.Mesh(new THREE.RingGeometry(19, 26, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 1.5;
    g.add(ring);
    // 이름표 (그림 한 장으로 만든 팻말, 늘 화면을 바라봄)
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    g.add(tag);
    return { g, body, legL, legR, armL, armR, ring, tag, tagKey: '', jy: 0, walk: 0, px: null, py: null, alpha: 1 };
  }
  function setAlpha(c, a) {
    if (c.alpha === a) return;
    c.alpha = a;
    c.body.traverse((m) => { if (m.material) { m.material.transparent = a < 1; m.material.opacity = a; m.material.depthWrite = a >= 1; } });
    c.ring.material.opacity = a;
    c.tag.material.opacity = a < 0.2 ? 0 : a;
  }

  // 이름표 그림: 팀 색 이름표 + (보이면) 머리 위 카드 + (끝나면) 카드 이름
  function tagCanvas(text, color, im, below) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const W = 256, H = 160;
    c.width = W; c.height = H;
    x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tw = Math.min(W - 4, x.measureText(text).width + 20);
    const ty = below ? 82 : 120;
    x.fillStyle = color; x.beginPath(); x.roundRect(W / 2 - tw / 2, ty - 17, tw, 34, 14); x.fill();
    x.fillStyle = '#fff'; x.fillText(text, W / 2, ty + 1, W - 24);
    if (im) x.drawImage(im, W / 2 - 30, ty - 17 - 84 - 4, 60, 84);
    if (below) {
      x.font = 'bold 24px sans-serif'; const bw = x.measureText(below).width + 18;
      x.fillStyle = 'rgba(0,0,0,.75)'; x.beginPath(); x.roundRect(W / 2 - bw / 2, ty + 22, bw, 32, 10); x.fill();
      x.fillStyle = '#ffd54f'; x.fillText(below, W / 2, ty + 39);
    }
    return c;
  }

  // ---------- 화면 ----------
  function View(stage) {
    shapes();
    const T = THREE;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'cv3d';
    stage.insertBefore(this.canvas, stage.firstChild);
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); // 느린 크롬북을 위해 해상도를 조금 낮춤
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#9fd3ff');
    this.camera = new T.PerspectiveCamera(55, 1, 4, 9000);
    this.scene.add(new T.HemisphereLight('#ffffff', '#5b6b4a', 2.2));
    const sun = new T.DirectionalLight('#ffffff', 1.6);
    sun.position.set(-0.4, 1, 0.55);
    this.scene.add(sun);
    this.mapKey = ''; this.mapGroup = null;
    this.chars = new Map();
    this.wallGroup = new T.Group(); this.scene.add(this.wallGroup);
    this.zoneGroup = null; this.zoneKey = '';
    this.yaw = 0;                    // 1인칭에서 보는 방향 (0 = 지도 위쪽)
    this.camPos = null;
    this.fps = 0; this.frames = 0; this.fpsT = performance.now(); this.lastT = performance.now();
    this.size = { w: 0, h: 0 };
  }
  View.prototype.show = function (on) { this.canvas.style.display = on ? '' : 'none'; };
  // 1인칭에서 앞·오른쪽 방향 (게임 좌표)
  View.prototype.forward = function () { return { x: Math.sin(this.yaw), y: -Math.cos(this.yaw) }; };
  View.prototype.faceTo = function (fx, fy) { if (fx || fy) this.yaw = Math.atan2(fx, -fy); };

  View.prototype.setMap = function (map) {
    const key = map.id + ':' + map.W + 'x' + map.H;
    if (this.mapKey === key) return;
    this.mapKey = key;
    if (this.mapGroup) this.scene.remove(this.mapGroup);
    const T = THREE, g = new T.Group();
    // 바닥: 2D 지도 그림을 그대로 바닥 무늬로 씀 (선, 모래밭, 팀 구역 등)
    const tex = new T.CanvasTexture(Render.mapThumb(map, Math.min(2048, map.W)));
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const ground = new T.Mesh(new T.PlaneGeometry(map.W, map.H), new T.MeshLambertMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(map.W / 2, 0, map.H / 2);
    g.add(ground);
    const outside = new T.Mesh(new T.PlaneGeometry(map.W + 6000, map.H + 6000), mat('#6c8f55'));
    outside.rotation.x = -Math.PI / 2; outside.position.set(map.W / 2, -2, map.H / 2);
    g.add(outside);
    // 경기장 테두리 (낮은 울타리)
    const t = 10, fh = 24;
    g.add(mesh(BOX, '#e8e8e8', map.W + t * 2, fh, t, map.W / 2, fh / 2, -t / 2));
    g.add(mesh(BOX, '#e8e8e8', map.W + t * 2, fh, t, map.W / 2, fh / 2, map.H + t / 2));
    g.add(mesh(BOX, '#e8e8e8', t, fh, map.H, -t / 2, fh / 2, map.H / 2));
    g.add(mesh(BOX, '#e8e8e8', t, fh, map.H, map.W + t / 2, fh / 2, map.H / 2));
    for (const o of map.obstacles) g.add(obstacleMesh(o));
    // 장애물 이름 (정글짐, 구령대 …)
    for (const o of map.obstacles) {
      if (!o.label) continue;
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = 256; c.height = 48;
      x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeText(o.label, 128, 24); x.fillStyle = '#fff'; x.fillText(o.label, 128, 24);
      const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
      const cx = o.shape === 'circle' ? o.x : o.x + o.w / 2, cy = o.shape === 'circle' ? o.y : o.y + o.h / 2;
      s.position.set(cx, o.low ? 40 : 100, cy); s.scale.set(110, 21, 1);
      g.add(s);
    }
    this.scene.add(g);
    this.mapGroup = g;
  };

  // 경기장이 좁아질 때: 빨간 구역 바닥 + 경계에 빨간 반투명 벽
  View.prototype.setZone = function (map, z) {
    const key = z ? [z.x0, z.y0, z.x1, z.y1].map(Math.round).join(',') : '';
    if (key === this.zoneKey) return;
    this.zoneKey = key;
    if (this.zoneGroup) this.scene.remove(this.zoneGroup);
    this.zoneGroup = null;
    if (!z) return;
    const T = THREE, g = new T.Group();
    const red = new T.MeshBasicMaterial({ color: '#e53935', transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide });
    const floor = (x0, y0, x1, y1) => {
      if (x1 - x0 < 1 || y1 - y0 < 1) return;
      const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), red);
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 2, (y0 + y1) / 2); g.add(m);
    };
    floor(0, 0, map.W, z.y0); floor(0, z.y1, map.W, map.H); floor(0, z.y0, z.x0, z.y1); floor(z.x1, z.y0, map.W, z.y1);
    const wall = new T.MeshBasicMaterial({ color: '#ff1744', transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide });
    const H = 70, w = z.x1 - z.x0, h = z.y1 - z.y0;
    const side = (len, x, y, rot) => { const m = new T.Mesh(new T.PlaneGeometry(len, H), wall); m.position.set(x, H / 2, y); m.rotation.y = rot; g.add(m); };
    side(w, z.x0 + w / 2, z.y0, 0); side(w, z.x0 + w / 2, z.y1, 0);
    side(h, z.x0, z.y0 + h / 2, Math.PI / 2); side(h, z.x1, z.y0 + h / 2, Math.PI / 2);
    this.scene.add(g);
    this.zoneGroup = g;
  };

  View.prototype.setWalls = function (walls) {
    const g = this.wallGroup;
    while (g.children.length > walls.length) g.remove(g.children[g.children.length - 1]);
    walls.forEach((w, i) => {
      let m = g.children[i];
      if (!m) { m = new THREE.Mesh(BOX, mat('#b5532f')); g.add(m); }
      m.scale.set(w.w, 56, w.h); m.position.set(w.x + w.w / 2, 28, w.y + w.h / 2);
    });
  };

  // 2D 캔버스(위에 미니맵·안내를 그림) 바로 아래에 같은 크기로 놓음
  View.prototype.place = function (cv, w, h) {
    this.canvas.style.left = cv.offsetLeft + 'px'; this.canvas.style.top = cv.offsetTop + 'px';
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  };

  // d: { map, players, meId, myTeam, looks, heads, cards, state, mode, follow, turn }
  View.prototype.render = function (d) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.frames++;
    if (now - this.fpsT >= 1000) { this.fps = Math.round(this.frames * 1000 / (now - this.fpsT)); this.frames = 0; this.fpsT = now; }
    const { map } = d;
    this.setMap(map);
    this.setZone(map, d.state && d.state.zone);
    this.setWalls((d.state && d.state.walls) || []);
    const mine = d.players.find((p) => p.id === d.meId);
    const fps = d.mode === 'fps' && d.follow && mine;
    if (d.turn) this.yaw += d.turn * 2.4 * dt;

    // 캐릭터
    const seen = new Set();
    for (const p of d.players) {
      seen.add(p.id);
      let c = this.chars.get(p.id);
      const lookKey = JSON.stringify(d.looks[p.id] || {});
      if (c && c.lookKey !== lookKey) { this.scene.remove(c.g); c = null; }
      if (!c) { c = makeChar(d.looks[p.id]); c.lookKey = lookKey; this.chars.set(p.id, c); this.scene.add(c.g); }
      const ty = p.ty || (d.types && d.types[p.id]) || 'normal';
      const A = window.Abilities ? Abilities.get(ty) : { radius: 14 };
      const k = A.radius / 14 * 0.9;
      c.g.visible = !(fps && p.id === d.meId);
      c.g.scale.setScalar(k);
      // 걷는 모습: 움직인 거리만큼 팔다리를 흔듦
      const moved = c.px === null ? 0 : Math.hypot(p.x - c.px, p.y - c.py);
      c.px = p.x; c.py = p.y;
      c.walk = moved > 0.3 ? c.walk + moved * 0.12 : c.walk * 0.8;
      const sw = moved > 0.3 ? Math.sin(c.walk) * 0.7 : 0;
      c.legL.rotation.x = sw; c.legR.rotation.x = -sw; c.armL.rotation.x = -sw; c.armR.rotation.x = sw;
      c.jy += ((p.j ? 34 : 0) - c.jy) * 0.35;
      c.g.position.set(p.x, 0, p.y);
      c.body.position.y = c.jy;
      if (p.fx || p.fy) c.body.rotation.y = Math.atan2(p.fx, p.fy);
      c.body.rotation.z = p.a ? 0 : 1.2; // 아웃되면 옆으로 누움
      const enemyView = d.myTeam === 0 || d.myTeam === 1 ? p.t !== d.myTeam : false;
      const hidden = p.a && p.e === 'hide';
      setAlpha(c, !p.a ? 0.45 : hidden ? (enemyView ? 0.13 : 0.45) : 1);
      c.ring.material.color.set(p.id === d.meId ? '#ffd54f' : TEAM[p.t] || TEAM[2]);
      // 이름표 (숨은 상대는 이름표 없음)
      const sk = p.a && p.e && window.Abilities ? Object.values(Abilities.SKILLS).find((s) => s.id === p.e) : null;
      const icon = sk ? sk.icon + ' ' : ty !== 'normal' && A.icon ? A.icon + ' ' : '';
      const text = icon + (p.a ? p.n : p.n + ' (아웃)');
      const head = d.heads && d.heads[p.id], im = head ? Render.cardImage(head) : null;
      const card = d.cards && d.cards[p.id];
      const below = card ? Rules.cardName(card) : '';
      const key = text + '|' + p.t + '|' + (im ? head.id || JSON.stringify(head) : '') + '|' + below;
      if (key !== c.tagKey) {
        c.tagKey = key;
        if (c.tag.material.map) c.tag.material.map.dispose();
        const tex = new THREE.CanvasTexture(tagCanvas(text, TEAM[p.t] || TEAM[2], im, below));
        tex.colorSpace = THREE.SRGBColorSpace;
        c.tag.material.map = tex; c.tag.material.needsUpdate = true;
      }
      c.tag.visible = !(hidden && enemyView);
      c.tag.scale.set(80 / k, 50 / k, 1);
      c.tag.position.set(0, (below ? 104 : 92) + c.jy / k, 0);
    }
    for (const [id, c] of this.chars) if (!seen.has(id)) { this.scene.remove(c.g); this.chars.delete(id); }

    // 카메라
    const cam = this.camera;
    if (fps) {
      if (cam.fov !== 72) { cam.fov = 72; cam.updateProjectionMatrix(); }
      const f = this.forward();
      const jy = this.chars.get(d.meId) ? this.chars.get(d.meId).jy : 0;
      cam.position.set(mine.x, EYE + jy, mine.y);
      cam.lookAt(mine.x + f.x * 100, EYE + jy - 12, mine.y + f.y * 100);
      this.camPos = null;
    } else {
      if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
      let tx, tz, height, back;
      if (d.follow && mine) { tx = mine.x; tz = mine.y; height = 560; back = 470; }
      else { // 전체 지도가 보이게
        tx = map.W / 2; tz = map.H / 2;
        height = Math.max(map.H * 0.95, map.W / cam.aspect * 0.9); back = height * 0.62;
      }
      const want = { x: tx, y: height, z: tz + back, tz };
      const c = this.camPos;
      if (!c || Math.abs(c.y - want.y) > 1) this.camPos = want;
      else { c.x += (want.x - c.x) * 0.2; c.z += (want.z - c.z) * 0.2; c.tz += (want.tz - c.tz) * 0.2; }
      const p = this.camPos;
      cam.position.set(p.x, p.y, p.z);
      cam.lookAt(p.x, 0, p.tz);
    }
    this.renderer.render(this.scene, cam);
  };

  window.View3D = { supported, create, load };
})();
