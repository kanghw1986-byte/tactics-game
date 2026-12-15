// 3D 경기 화면 – 학생 화면에서 [화면] 버튼으로 켬
// 'tilt': 비스듬히 위에서 내려다보기 / 'fps': 1인칭 (내 눈으로 보기)
// 게임 규칙·판정은 그대로 서버가 하고, 이 파일은 그리기만 함. 게임 좌표 (x, y) → 3D 좌표 (x, 높이, y)
(function () {
  const TEAM = ['#2d6cdf', '#e0413a', '#888888'];
  const HAT_COLOR = ['', '#e53935', '#5c6bc0', '#ff80ab', '#424242', '#e6c27a', '#ff9800', '#fafafa'];
  const EYE = 52;           // 1인칭 눈 높이
  const P = {};
  for (const part of window.Looks.PARTS) P[part.key] = part;
  let Campus, THREE = null, loading = null;

  function supported() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  }
  // 3D 도구(Three.js)는 3D를 켤 때만 내려받음 (2D만 쓰면 느려지지 않게)
  function load() {
    if (THREE) return Promise.resolve(THREE);
    if (!loading) loading = Promise.all([import('/vendor/three.module.js'),import('/campus.js')]).then(([m,world])=>{Campus=world;return THREE=m});
    return loading;
  }
  function create(stage) { return load().then(() => new View(stage)); }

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
    const skin = P.skin.colors[look.skin || 0], hc = P.hairColor.colors[look.hairColor || 0], oc = P.outfit.colors[look.outfit || 0];
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const add = (geo, color, sx, sy, sz, x, y, z) => { const m = mesh(geo, color, sx, sy, sz, x, y, z, true); body.add(m); return m; };
    const athlete=Campus.runner(index,team,look)
    const base=new THREE.Group();base.scale.setScalar(44);base.add(athlete.model);body.add(base)
    const hat=look.hat||0,acc=look.acc||0
    const parts=[]
    function wear(bone,geo,color,w,h,d,x,y,z){
      const m=add(geo,color,w,h,d,x,y,z);parts.push(m)
      athlete.attach(bone,m)
      return m
    }
    const head=(...args)=>wear('Head',...args),back=(...args)=>wear('spine_03',...args)
    // Coordinates relative to eye level in the model's reference pose.
    const color=HAT_COLOR[hat], sides=[-1,1], navy='#17243b'
    if(hat===8){
      head(CYL,'#f2a824',.115,.046,.126,0,.145,-.024)
      for(const i of [-1,0,1])head(CONE,'#ffcd38',.039,.079,.033,i*.067,.193,i? .065:.09)
      head(BALL,'#f13651',.018,.021,.012,0,.148,.101)
    }
    if(hat===9)for(const i of sides){
      head(BALL,'#98502e',.057,.058,.032,i*.104,.146,-.02)
      head(BALL,'#ffba89',.034,.036,.012,i*.104,.147,.006)
    }
    if(hat===10)head(COLLAR,'#ffdc55',.092,.024,.101,0,.245,-.022)
    if(hat===11){
      head(CYL,'#318638',.008,.085,.008,0,.198,-.018)
      for(const i of sides)head(BALL,'#65cf45',.052,.022,.034,i*.042,.237,-.02)
    }
    if(acc===7){
      for(const i of sides)back(BALL,'#cd2447',.036,.027,.018,i*.036,-.219,.119)
      back(BALL,'#761539',.016,.018,.022,0,-.219,.126)
    }
    if(acc===8){
      back(BOX,navy,.041,.18,.014,0,-.304,.12)
      back(BALL,'#f7ab23',.027,.024,.019,0,-.216,.12)
    }
    if(acc===9){
      for(const i of sides)back(CYL,'#ffd041',.004,.105,.005,i*.031,-.239,.118)
      back(BALL,'#ffcc26',.039,.038,.012,0,-.298,.125)
      back(BOX,'#fffbea',.012,.052,.006,0,-.298,.137)
      back(BOX,'#fffbea',.052,.012,.006,0,-.298,.137)
    }
    if(acc===10)for(const i of sides){
      head(BALL,'#ffffff',.021,.021,.018,i*.117,-.028,.001)
      head(CYL,'#ffffff',.009,.046,.009,i*.127,-.049,.005)
    }
    if(hat===6||hat===7)for(const side of sides){
      const cat=hat===6
      head(cat?CONE:BALL,cat?hc:color,.046,cat?.114:.099,.038,side*.078,cat?.179:.215,-.024)
      head(cat?CONE:BALL,'#ffabb9',.026,cat?.071:.073,.013,side*.078,cat?.176:.222,.004)
    }
    if(hat===3)head(CYL,color,.15,.034,.177,0,.055,-.024)
    if(hat===4){
      head(ARC,navy,.151,.168,.29,0,.012,-.028)
      for(const side of sides){
        head(BALL,navy,.042,.066,.061,side*.137,-.006,-.023)
        head(BALL,oc,.018,.049,.045,side*.17,-.006,-.023)
      }
    }
    if([1,2,5].includes(hat)){
      head(DOME,color,.145,hat===2?.149:.125,.172,0,.054,-.024)
      head(CYL,hat===5?'#a44f2f':color,.147,.024,.174,0,.049,-.024)
      if(hat===1){
        head(BALL,color,.122,.009,.092,0,.044,.14)
        head(BALL,color,.015,.01,.015,0,.178,-.024)
      }
      if(hat===2)head(CYL,'#414597',.152,.038,.179,0,.052,-.024)
      if(hat===5)head(CYL,color,.226,.012,.243,0,.039,-.024)
    }
    if(acc===1||acc===2){
      for(const side of sides){
        head(acc===1?RIM:BALL,navy,.036,.027,acc===1?.032:.009,side*.042,.001,.106)
        head(BOX,navy,.006,.007,.132,side*.084,.004,.042)
      }
      head(BOX,navy,.022,.006,.007,0,.005,.106)
    }
    if(look.top===2){
      const fabric=team===0?'#105ae1':'#dc3025'
      back(BALL,fabric,.163,.124,.093,0,-.246,-.143)
      back(COLLAR,fabric,.112,.118,.114,0,-.18,-.041)
      for(const side of sides)back(CYL,oc,.005,.143,.005,side*.044,-.25,.11)
    }
    if(acc===3)back(BOX,'#bc3d39',.36,.505,.014,0,-.459,-.198)
    if(acc===4)back(BALL,'#986340',.159,.208,.105,0,-.406,-.175)
    if(acc===5)back(COLLAR,'#d53e31',.107,.127,.102,0,-.155,-.033)
    if(acc===6)for(const side of sides)back(BALL,'#fffdf9',.156,.116,.04,side*.188,-.315,-.192)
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
    stage.insertBefore(this.canvas, stage.firstChild);
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); // 느린 크롬북을 위해 해상도를 조금 낮춤
    this.scene = new T.Scene();
    this.scene.background = Campus.sky;
    this.camera = new T.PerspectiveCamera(55, 1, 4, 9000);
    this.scene.add(new T.HemisphereLight('#ffffff', '#5b6b4a', 2.2));
    const sun = new T.DirectionalLight('#ffffff', 1.6);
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
      this.scene.remove(this.mapGroup);this.mapGroup.userData.grain?.dispose()
      this.mapGroup.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.isSprite||m===this.mapGroup.children[0]){m.material.map?.dispose();m.material.dispose();if(!m.isSprite)m.geometry.dispose()}})
    }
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
      c.g.scale.setScalar(k);
      // 걷는 모습: 움직인 거리만큼 팔다리를 흔듦
      const moved = c.px === null ? 0 : Math.hypot(p.x - c.px, p.y - c.py);
      c.px = p.x; c.py = p.y;
      const near=!!fps&&Math.hypot(mine.x-p.x,mine.y-p.y)<(this.quality===0?300:540)
      if(c.g.visible)c.athlete.update(moved,dt,near,p.a)
      c.jy += ((p.j ? 34 : 0) - c.jy) * 0.35;
      c.g.position.set(p.x, 0, p.y);
      c.body.position.y = c.jy;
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
      c.tag.visible = !d.air && !(hidden && enemyView);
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
  async function fitting(canvas){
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
      cam.position.set(0,close?51:32,close?64:124)
      renderer.render(scene,cam)
    }
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
    canvas.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.018;drag=e.clientX;paint()}
    canvas.onlostpointercapture=()=>drag=null
    return {turn(){angle+=Math.PI;paint()},zoom(){close=!close;paint();return close},show(look,team,num){
      let next=JSON.stringify([look,team,num]);if(key===next)return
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
