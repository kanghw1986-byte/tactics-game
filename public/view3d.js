// 3D 경기 화면 – 학생 화면에서 [화면] 버튼으로 켬
// 'tilt': 비스듬히 위에서 내려다보기 / 'fps': 1인칭 (내 눈으로 보기)
// 게임 규칙·판정은 그대로 서버가 하고, 이 파일은 그리기만 함. 게임 좌표 (x, y) → 3D 좌표 (x, 높이, y)
(function () {
  const TEAM = ['#2d6cdf', '#e0413a', '#888888'];
  const HAT_COLOR = ['', '#e53935', '#5c6bc0', '#ff80ab', '#424242', '#e6c27a', '#ff9800', '#fafafa'];
  const EYE = 46;           // 1인칭 눈 높이
  const P = {};
  for (const part of window.Looks.PARTS) P[part.key] = part;
  let Campus, Kid, THREE = null, loading = null;

  function supported() {
    try { const c = document.createElement('canvas'); return !!window.WebGL2RenderingContext; }
    catch (e) { return false; }
  }
  // 3D 도구(Three.js)는 3D를 켤 때만 내려받음 (2D만 쓰면 느려지지 않게)
  function load(retry=0) {
    if (THREE) return Promise.resolve(THREE);
    if (!loading) loading = Promise.all([import('/vendor/three.module.js'),import('/school-kid.js?v=1003'+(retry?'&retry='+retry:''))]).then(([m,model])=>{Kid=model;return THREE=m}).catch(err=>{loading=null;throw err});
    return loading;
  }
  async function create(stage,retry=0) {
    const [,world]=await Promise.all([load(retry),import('/campus.js?v=1003'+(retry?'&retry='+retry:''))])
    Campus=world;return new View(stage)
  }

  // ---------- 재료(색) 모음: 같은 색은 한 번만 만듦 ----------
  const mats = {};
  function mat(color) {
    return mats[color] || (mats[color] = new THREE.MeshLambertMaterial({ color }));
  }
  let DOME,ARC,RIM,COLLAR,BOX = null, CYL = null, CONE = null, BALL = null;
  function shapes() {
    if (BOX) return;
    DOME=new THREE.SphereGeometry(1,32,14,0,Math.PI*2,0,Math.PI/2)
    ARC=new THREE.TorusGeometry(1,.077,8,32,Math.PI)
    RIM=new THREE.TorusGeometry(1,.095,8,28)
    COLLAR=new THREE.TorusGeometry(1,.29,10,28).rotateX(Math.PI/2)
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

  // ---------- 선수와 착용 소품 ----------
  function makeChar(look,team,index) {
    look = look || {};
    const g=new THREE.Group(),body=new THREE.Group(),parts=[]
    g.add(body)
    const athlete=Kid.runner(index,team,look)
    body.add(athlete.model)
    // 발밑 팀 고리
    const ring = new THREE.Mesh(new THREE.RingGeometry(14, 17, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 1.5;
    g.add(ring);
    // 이름표 (그림 한 장으로 만든 팻말, 늘 화면을 바라봄)
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    g.add(tag);
    return { g, body, athlete, parts, ring, tag, tagKey: '', jy: 0, walk: 0, px: null, py: null, alpha: 1 };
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
    
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'low-power' });
    stage.insertBefore(this.canvas,stage.firstChild);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); // 느린 크롬북을 위해 해상도를 조금 낮춤
    this.scene = new T.Scene();
    this.scene.background = Campus.sky;
    this.camera = new T.PerspectiveCamera(55, 1, 4, 9000);
    this.scene.add(new T.HemisphereLight('#ffffff', '#d9c6a9', 1.85));
    const sun = new T.DirectionalLight('#fff1dc', 1.65);
    sun.position.set(-0.4, 1, 0.55);
    this.scene.add(sun);
    this.mapKey = ''; this.mapGroup = null;
    this.chars = new Map();
    this.wallGroup = new T.Group(); this.scene.add(this.wallGroup);
    this.zoneGroup = null; this.zoneKey = '';
    this.pitch=-.065;this.quality=1;this.auto=true;this.streak=0;this.yaw = 0;                    // 1인칭에서 보는 방향 (0 = 지도 위쪽)
    this.camPos = null;
    this.fps = 0; this.frames = 0; this.fpsT = performance.now(); this.lastT = performance.now();
    this.size = { w: 0, h: 0 };
  }
  View.prototype.groundOffset=function(map,zoom,x,y){
    const c=this.camera.clone(),h=Math.max(map.H*1.17,map.W/c.aspect*1.24)/zoom
    c.position.set(0,h,h*(.32+.12*(zoom-1)))
    c.lookAt(0,0,0);c.updateMatrixWorld()
    const ray=new THREE.Raycaster()
    ray.setFromCamera({x,y},c)
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3())
  }
  View.prototype.screenPoint = function(x,y,h=0){
    const v=new THREE.Vector3(x,h,y).project(this.camera);
    return [(v.x+1)*this.size.w/2,(1-v.y)*this.size.h/2];
  };
  View.prototype.show = function (on) { this.canvas.style.display = on ? '' : 'none'; };
  // 1인칭에서 앞·오른쪽 방향 (게임 좌표)
  View.prototype.forward = function () { return { x: Math.sin(this.yaw), y: -Math.cos(this.yaw) }; };
  View.prototype.faceTo = function (fx, fy) { if (fx || fy) this.yaw = Math.atan2(fx, -fy); };

  View.prototype.setMap = function (map) {
    const key = map.id + ':' + map.W + 'x' + map.H;
    if (this.mapKey === key) return;
    this.mapKey = key;
    if(this.mapGroup){
      this.scene.remove(this.mapGroup);this.mapGroup.userData.outside?.geometry.dispose();this.mapGroup.userData.grain?.dispose()
      this.mapGroup.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.isSprite||m===this.mapGroup.children[0]){m.material.map?.dispose();m.material.dispose();if(!m.isSprite)m.geometry.dispose()}})
    }
    const T = THREE, g = new T.Group();
    // 바닥: 2D 지도 그림을 그대로 바닥 무늬로 씀 (선, 모래밭, 팀 구역 등)
    const tex = new T.CanvasTexture(Campus.floor(map));
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const ground = new T.Mesh(new T.PlaneGeometry(map.W, map.H), new T.MeshLambertMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(map.W / 2, 0, map.H / 2);
    g.add(ground);
    const outside = new T.Mesh(new T.PlaneGeometry(map.W + 6000, map.H + 6000), mat('#6c8f55'));
    outside.rotation.x = -Math.PI / 2; outside.position.set(map.W / 2, -2, map.H / 2);
    g.add(outside);g.userData.outside=outside;
    // 경기장 테두리 (낮은 울타리)
    const t = 10, fh = 24;
    g.add(mesh(BOX, '#e8e8e8', map.W + t * 2, fh, t, map.W / 2, fh / 2, -t / 2));
    g.add(mesh(BOX, '#e8e8e8', map.W + t * 2, fh, t, map.W / 2, fh / 2, map.H + t / 2));
    g.add(mesh(BOX, '#e8e8e8', t, fh, map.H, -t / 2, fh / 2, map.H / 2));
    g.add(mesh(BOX, '#e8e8e8', t, fh, map.H, map.W + t / 2, fh / 2, map.H / 2));
    const handled=Campus.build(g,map,ground);for(const o of map.obstacles)if(!handled.has(o))g.add(obstacleMesh(o));
    // 장애물 이름 (정글짐, 구령대 …)
    for (const o of map.obstacles) {
      if (!o.label||handled.has(o)) continue;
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
    if(this.zoneGroup){this.zoneGroup.children.forEach(m=>{m.geometry.dispose();m.material.dispose()});this.scene.remove(this.zoneGroup)}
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
    this.renderer.setPixelRatio(Math.min(1.35,[850,1280,1664][this.quality]/w));this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  };

  // d: { map, players, meId, myTeam, looks, heads, cards, state, mode, follow, turn }
  View.prototype.render = function (d) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.frames++;
    if (now - this.fpsT >= 1000) { this.fps = Math.round(this.frames * 1000 / (now - this.fpsT)); this.frames = 0; this.fpsT = now;
      if(this.auto){let dir=this.fps<27?-1:this.fps>49?1:0;this.streak=dir*this.streak>0?this.streak+dir:dir
      if(this.streak<=-2||this.streak>=6){this.quality=Math.min(2,Math.max(0,this.quality+dir));this.streak=0;this.size.w=0}} }
    const { map } = d;
    this.setMap(map);
    const o=d.objective
    if(!this.rings9){
      this.rings9=[0,1].map(()=>{
       const m=new THREE.Mesh(new THREE.RingGeometry(.93,1,48),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))
       m.rotation.x=-Math.PI/2;this.scene.add(m);return m
      })
    }
    for(let i=0;i<2;i++){
      const ring=this.rings9[i],hill=o?.mode==='hill'
      ring.visible=!!o&&(hill?i===0:['flag','escort'].includes(o.mode))
      if(!ring.visible)continue
      const p=hill?o.hill:o.bases[i]
      ring.position.set(p.x,2,p.y);ring.scale.setScalar(hill?125:o.mode==='flag'?80:100)
      ring.material.color.set(hill?'#ffda29':i?'#ff342b':'#2584ff')
    }
    this.setZone(map, d.state && d.state.zone);
    this.setWalls((d.state && d.state.walls) || []);
    const mine = d.players.find((p) => p.id === d.meId);
    const fps = d.mode === 'fps' && d.follow && mine;
    if (d.turn) this.yaw += d.turn * 2.4 * dt;

    // 캐릭터
    if(this.mapGroup.userData.roof)this.mapGroup.userData.roof.visible=!!fps
    const seen = new Set();
    for (const p of d.players) {
      seen.add(p.id);
      let c = this.chars.get(p.id);
      const lookKey = p.t+":"+d.numbers[p.id]+":"+JSON.stringify(d.looks[p.id] || {});
      if (c && c.lookKey !== lookKey) { release(c); c = null; }
      if (!c) { c = makeChar(d.looks[p.id],p.t,d.numbers[p.id]||0); c.lookKey = lookKey; this.chars.set(p.id, c); this.scene.add(c.g); }
      const ty = p.ty || (d.types && d.types[p.id]) || 'normal';
      const A = window.Abilities ? Abilities.get(ty) : { radius: 14 };
      const k = A.radius / 14 * 0.9;
      c.g.visible = !(fps && p.id === d.meId);
      c.g.scale.setScalar(k*(d.actorScale||1));
      // 걷는 모습: 움직인 거리만큼 팔다리를 흔듦
      const moved = c.px === null ? 0 : Math.hypot(p.x - c.px, p.y - c.py);
      c.px = p.x; c.py = p.y;
      const near=!!d.labels&&d.players.length<10||!!fps&&Math.hypot(mine.x-p.x,mine.y-p.y)<(this.quality===0?300:540)
      if(c.g.visible)c.athlete.update(moved,dt,near,p.a,p.lift||0)
      c.jy = p.lift ?? 0;
      c.g.position.set(p.x, 0, p.y);
      c.body.position.y = Math.max(0,c.jy)/k;
      if(p.fx||p.fy){
        const angle=Math.atan2(p.fx,p.fy),delta=angle-c.body.rotation.y
        c.body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(c.faced?Math.min(1,dt*16):1);c.faced=true
      }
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
      c.tag.visible = (!d.air||d.labels) && !(hidden && enemyView);
      const ts=fps?Math.min(1,Math.max(.37,Math.hypot(mine.x-p.x,mine.y-p.y)/240)):1
      c.tag.scale.set(78*ts/k,49*ts/k,1);
      c.tag.position.set(0, (below ? 94 : 84) + c.jy / k, 0);
    }
    for (const [id, c] of this.chars) if (!seen.has(id)) { release(c); this.chars.delete(id); }

    // 카메라
    const cam = this.camera;
    if (fps) {
      if (cam.fov !== 72) { cam.fov = 72; cam.updateProjectionMatrix(); }
      const f = this.forward();
      const jy = this.chars.get(d.meId) ? this.chars.get(d.meId).jy : 0;
      const speed=this.previous?Math.hypot(mine.x-this.previous.x,mine.y-this.previous.y):0
      this.previous={x:mine.x,y:mine.y}
      this.stride=(this.stride||0)+Math.min(speed,8)*.062
      const sway=speed>.1&&!mine.j&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(this.stride)*.64:0
      cam.position.set(mine.x,EYE+jy+sway,mine.y);
      cam.rotation.set(this.pitch,-this.yaw,0,'YXZ');
      this.camPos = null;
    } else {
      if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
      let tx, tz, height, back;
      if (d.air) {
        const a=d.air;
        tx=a.x; tz=a.y;
        height=Math.max(map.H*1.17,map.W/cam.aspect*1.24)/a.zoom;
        back=height*(.32+.12*(a.zoom-1));
        if(cam.far<height*3){cam.far=height*3;cam.updateProjectionMatrix();}
      } else if (d.follow && mine) { tx = mine.x; tz = mine.y; height = 560; back = 470; }
      else { // 전체 지도가 보이게
        tx = map.W / 2; tz = map.H / 2;
        height = Math.max(map.H * 0.95, map.W / cam.aspect * 0.9); back = height * 0.62;
      }
      const want = { x: tx, y: height, z: tz + back, tz };
      const c = this.camPos;
      if (d.air || !c || Math.abs(c.y - want.y) > 1) this.camPos = want;
      else { c.x += (want.x - c.x) * 0.2; c.z += (want.z - c.z) * 0.2; c.tz += (want.tz - c.tz) * 0.2; }
      const p = this.camPos;
      cam.position.set(p.x, p.y, p.z);
      cam.lookAt(p.x, 0, p.tz);
    }
    this.renderer.render(this.scene, cam);
  };

    function release(c){
    if(!c)return
    c.g.removeFromParent();c.athlete.dispose();c.tag.material.map?.dispose();c.tag.material.dispose();c.ring.material.dispose();c.ring.geometry.dispose();c.parts.forEach(m=>m.material.dispose())
  }
  // The fitting room can project the same skinned A model without a WebGL context.
  function cpuFitting(canvas,T,kid){
    const W=480,H=552,ctx=canvas.getContext('2d')
    canvas.width=W;canvas.height=H
    const image=ctx.createImageData(W,H),pixels=image.data,depth=new Float32Array(W*H)
    const textures=new WeakMap(),p=new T.Vector3(),n=new T.Vector3(),m=new T.Matrix4()
    const srgb=new Uint8ClampedArray(2049)
    for(let i=0;i<srgb.length;i++)srgb[i]=255*Math.pow(i/2048,1/2.2)
    let actor,key,angle=-.24,close=false,drag=null,frame=0,paintFrame=0
    function draw(mesh){
      const g=mesh.geometry,a=g.attributes,idx=g.index.array,v=new Float32Array(a.position.count*6)
      const source=mesh.material.map?.image
      if(source&&!textures.has(source))textures.set(source,source.getContext('2d').getImageData(0,0,source.width,source.height).data)
      const tex=textures.get(source),scale=close?11.7:6.8
      const transforms=mesh.isSkinnedMesh?mesh.skeleton.bones.map((bone,i)=>new T.Matrix4().multiplyMatrices(bone.matrixWorld,mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix)):null
      for(let i=0,k=0;i<a.position.count;i++,k+=6){
        m.copy(transforms?transforms[a.skinIndex.getX(i)]:mesh.matrixWorld)
        p.fromBufferAttribute(a.position,i).applyMatrix4(m)
        n.fromBufferAttribute(a.normal,i).transformDirection(m)
        v[k]=W/2+p.x*scale;v[k+1]=H/2+((close?46:32)-p.y)*scale;v[k+2]=p.z
        const light=2048*(.59+.55*Math.max(0,.4*n.x+.64*n.y+.65*n.z)+.13*Math.max(0,-n.x))
        if(tex){v[k+3]=a.uv.getX(i);v[k+4]=a.uv.getY(i);v[k+5]=Math.sqrt(light/2048)}
        else for(let j=0;j<3;j++)v[k+3+j]=srgb[Math.min(2048,Math.round(light*a.color.array[i*3+j]))]
      }
      for(let i=0;i<idx.length;i+=3){
        const A=6*idx[i],B=6*idx[i+1],C=6*idx[i+2]
        const x=v[A],y=v[A+1],bx=v[B]-x,by=v[B+1]-y,cx=v[C]-x,cy=v[C+1]-y,det=bx*cy-by*cx
        if(det>=-.00001)continue
        const l=Math.max(0,Math.ceil(x+Math.min(0,bx,cx))),r=Math.min(W-1,Math.floor(x+Math.max(0,bx,cx)))
        const top=Math.max(0,Math.ceil(y+Math.min(0,by,cy))),bottom=Math.min(H-1,Math.floor(y+Math.max(0,by,cy)))
        for(let Y=top;Y<=bottom;Y++)for(let X=l;X<=r;X++){
          const b=((X-x)*cy-(Y-y)*cx)/det,c=((Y-y)*bx-(X-x)*by)/det,a0=1-b-c
          if(a0<0||b<0||c<0)continue
          const k=Y*W+X,z=a0*v[A+2]+b*v[B+2]+c*v[C+2]
          if(depth[k]>=z)continue
          depth[k]=z
          const rr=a0*v[A+3]+b*v[B+3]+c*v[C+3],gg=a0*v[A+4]+b*v[B+4]+c*v[C+4],bb=a0*v[A+5]+b*v[B+5]+c*v[C+5]
          if(tex){
            const u=Math.min(source.width-1,Math.max(0,Math.floor(rr*source.width))),w=Math.min(source.height-1,Math.max(0,Math.floor((1-gg)*source.height))),j=4*(u+w*source.width)
            pixels[4*k]=tex[j]*bb;pixels[4*k+1]=tex[j+1]*bb;pixels[4*k+2]=tex[j+2]*bb
          }else{pixels[4*k]=rr;pixels[4*k+1]=gg;pixels[4*k+2]=bb}
          pixels[4*k+3]=255
        }
      }
    }
    function paint(){
      if(!actor)return
      actor.model.rotation.y=angle;actor.model.updateMatrixWorld(true)
      pixels.fill(0);depth.fill(-Infinity)
      actor.model.traverse(o=>{if(o.isMesh)draw(o)})
      ctx.putImageData(image,0,0)
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
    canvas.onlostpointercapture=()=>drag=null
    canvas.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.018;drag=e.clientX
      if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint()})}
    return {software:true,show(look,team,num){
      const id=JSON.stringify([look,team,num])
      if(key!==id){const next=kid.runner(num,team,look);actor?.dispose();actor=next;key=id}
      paint()
    },turn(){angle+=Math.PI;paint()},zoom(){close=!close;paint();return close},
    animate(action){
      cancelAnimationFrame(frame)
      const start=performance.now();let last=start
      function move(now){
        const dt=(now-last)/1000,t=(now-start)/1000
        if(t>=3||!canvas.offsetWidth){actor.model.position.y=0;actor.update(0,.2,true,true);paint();return}
        if(dt>.06){
          last=now;const u=Math.min(1,(t%1.35)/.58),hop=action===2?4*u*(1-u):0
          actor.model.position.y=hop*7;actor.update(action===1?Math.min(15,dt*165):0,dt,true,true,hop*32);paint()
        }
        frame=requestAnimationFrame(move)
      }
      frame=requestAnimationFrame(move)
    }}
  }

  async function fitting(canvas,software=false){
    if(!software){
      try{
        if(canvas.getContext('webgl2',{alpha:true,antialias:true}))return await hardwareFitting(canvas)
      }catch(err){console.warn('WebGL preview',err);if(canvas.getContext('webgl2'))throw err}
    }
    const [core,kid]=await Promise.all([import('/vendor/three.core.js'),import('/school-kid.js?v=1003')])
    return cpuFitting(canvas,core,kid)
  }
  async function hardwareFitting(canvas){
    await load();shapes()
    const T=THREE,renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
    renderer.setSize(480,552,false)
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,480/552,.1,400)
    const sun=new T.DirectionalLight(0xfff3dc,1.8);sun.position.set(4,6,7)
    const rim=new T.DirectionalLight(0xbce7ff,2);rim.position.set(-4,4,-4)
    scene.add(new T.HemisphereLight(0xffffff,0xf1dbc5,1.85),sun,rim)
    let c,angle=-.24,close=false,drag=null,key=''
    function paint(){
      if(!c)return
      c.body.rotation.y=angle
      cam.position.set(0,close?48:33,close?68:134)
      renderer.render(scene,cam)
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
    canvas.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.018;drag=e.clientX;paint()}
    canvas.onlostpointercapture=()=>drag=null

    // Reuse the fitting renderer for the optional top-down view, once per appearance.
    const sprites=new Map()
    const ortho=new T.OrthographicCamera(-36,36,71,-1,.1,250)
    ortho.position.z=126
    Render.sprite92=(look,team,num)=>{
      const id=JSON.stringify([look,team,num])
      if(sprites.has(id))return sprites.get(id)
      if(!c||canvas.offsetWidth||renderer.getContext().isContextLost())return null
      const temp=makeChar(look,team,num)
      c.g.visible=false;temp.tag.visible=temp.ring.visible=false
      temp.athlete.update(0,0,true,true);scene.add(temp.g)
      const tile=document.createElement('canvas');tile.width=tile.height=112
      try{
        renderer.render(scene,ortho)
        tile.getContext('2d').drawImage(canvas,0,0,112,112)
      }finally{release(temp);c.g.visible=true}
      if(sprites.size>=64)sprites.delete(sprites.keys().next().value)
      sprites.set(id,tile);return tile
    }
    let action=0,start=0,frame=0,previous=0
    function motion(now){
      if(!canvas.offsetWidth||!c){action=0;return}
      const dt=Math.min(.05,(now-previous)/1000),t=(now-start)/1000
      if(dt>=.032){
        const u=Math.min(1,(t%1.35)/.58),hop=action===2?4*u*(1-u):0
        c.g.position.y=hop*7
        c.athlete.update(action===1?dt*165:0,dt,true,true,hop*32)
        paint();previous=now
      }
      if(t<3)frame=requestAnimationFrame(motion)
      else {action=0;c.g.position.y=0;c.athlete.update(0,.15,true,true);paint()}
    }
    return {animate(n){
      cancelAnimationFrame(frame);action=n;start=previous=performance.now()
      frame=requestAnimationFrame(motion)
    },turn(){angle+=Math.PI;paint()},zoom(){close=!close;paint();return close},show(look,team,num){
      let next=JSON.stringify([look,team,num]);if(key===next){c.g.position.y=0;paint();return}
      release(c);c=makeChar(look,team,num);key=next
      c.tag.visible=c.ring.visible=false;c.athlete.update(0,0,true,true)
      scene.add(c.g);paint()
    }}
  }

  // 한 번의 렌더링으로 전원 시상식. 정면 직교 카메라의 단위는 화면 픽셀.
  async function podium(canvas,people){
    await load();shapes();
    const T=THREE,renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    const scene=new T.Scene(),cam=new T.OrthographicCamera(0,1,0,-1,1,2000);
    cam.position.z=900;
    const sun=new T.DirectionalLight(0xfff2d5,2.1);sun.position.set(4,6,7);
    const rim=new T.DirectionalLight(0xdbeaff,2.7);rim.position.set(-4,4,-5);
    scene.add(new T.HemisphereLight(0xffffff,0xffeece,1.9),sun,rim);
    const chars=people.map(p=>{
      const c=makeChar(p.look,p.team,p.index);
      c.tag.visible=c.ring.visible=false;c.athlete.update(0,0,true,true);scene.add(c.g);return c;
    });
    let width,height;
    return {paint(w,h,spots,t){
      if(width!==w||height!==h){
        width=w;height=h;renderer.setSize(w,h,false);cam.right=w;cam.bottom=-h;cam.updateProjectionMatrix();
      }
      chars.forEach((c,i)=>{
        const p=spots[i];c.g.scale.setScalar(p.unit);
        c.g.position.set(p.x,-p.y+p.lift,0);
        c.body.rotation.y=.12*Math.sin(3*t+i);c.body.rotation.z=.04*Math.sin(t*6+i);
        c.athlete.cheer(t+i*.27);
      });
      renderer.render(scene,cam);
    },dispose(){chars.forEach(release);renderer.dispose();renderer.forceContextLoss()}};
  }
  window.View3D = { podium, fitting, supported, create, load };
})();
