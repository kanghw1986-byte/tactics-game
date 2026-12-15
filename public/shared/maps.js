// 장소(맵) 데이터. 크기는 모두 1200 x 800.
// obstacles: 부딪히는 장애물 / deco: 바닥 그림(통과 가능)
// rect: {x,y,w,h}  circle: {x,y,r}
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Maps = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 1200, H = 800;

  const trees = (list) => list.map(([x, y]) => ({ shape: 'circle', x, y, r: 26, color: '#3f7d3a', label: '', kind: 'tree' }));
  const cones = (list) => list.map(([x, y]) => ({ shape: 'circle', x, y, r: 10, color: '#f07a1a', label: '', kind: 'cone' }));

  const MAPS = {
    playground: {
      name: '운동장',
      ground: '#d9b77e',
      deco: [
        { shape: 'oval', x: 600, y: 400, rx: 470, ry: 300, stroke: '#ffffff', width: 6 },
        { shape: 'oval', x: 600, y: 400, rx: 410, ry: 245, stroke: '#ffffff', width: 3 },
        { shape: 'rect', x: 840, y: 610, w: 170, h: 110, color: '#ecd6a6', label: '모래밭' },
      ],
      obstacles: [
        { shape: 'rect', x: 480, y: 20, w: 240, h: 60, color: '#8a8a8a', label: '구령대' },
        { shape: 'rect', x: 250, y: 160, w: 140, h: 14, color: '#5d6a7a', label: '철봉' },
        { shape: 'rect', x: 270, y: 560, w: 120, h: 120, color: '#c0504d', label: '정글짐' },
        { shape: 'rect', x: 820, y: 170, w: 50, h: 150, color: '#2e86de', label: '미끄럼틀' },
        { shape: 'rect', x: 560, y: 330, w: 80, h: 140, color: '#7a5c3a', label: '스탠드' },
        { shape: 'rect', x: 960, y: 420, w: 120, h: 18, color: '#5d6a7a', label: '평행봉' },
        ...trees([[40, 40], [40, 760], [1160, 40], [1160, 760], [600, 770], [150, 400], [1050, 400]]),
      ],
    },
    gym: {
      name: '체육관',
      ground: '#c8935a',
      deco: [
        { shape: 'rect', x: 40, y: 40, w: 1120, h: 720, stroke: '#ffffff', width: 4 },
        { shape: 'line', x1: 600, y1: 40, x2: 600, y2: 760, stroke: '#ffffff', width: 4 },
        { shape: 'oval', x: 600, y: 400, rx: 90, ry: 90, stroke: '#ffffff', width: 4 },
        { shape: 'rect', x: 330, y: 300, w: 140, h: 90, color: '#3d6fb6', label: '매트' },
        { shape: 'rect', x: 730, y: 410, w: 140, h: 90, color: '#3d6fb6', label: '매트' },
      ],
      obstacles: [
        { shape: 'rect', x: 0, y: 340, w: 40, h: 120, color: '#555', label: '농구대' },
        { shape: 'rect', x: 1160, y: 340, w: 40, h: 120, color: '#555', label: '농구대' },
        { shape: 'rect', x: 300, y: 140, w: 110, h: 50, color: '#a0522d', label: '뜀틀' },
        { shape: 'rect', x: 790, y: 610, w: 110, h: 50, color: '#a0522d', label: '뜀틀' },
        { shape: 'rect', x: 560, y: 160, w: 80, h: 80, color: '#7f8c8d', label: '기둥' },
        { shape: 'rect', x: 560, y: 560, w: 80, h: 80, color: '#7f8c8d', label: '기둥' },
        { shape: 'rect', x: 200, y: 580, w: 160, h: 40, color: '#6c4f2c', label: '평균대' },
        { shape: 'rect', x: 840, y: 180, w: 160, h: 40, color: '#6c4f2c', label: '평균대' },
        { shape: 'circle', x: 980, y: 700, r: 30, color: '#e67e22', label: '공바구니' },
        { shape: 'circle', x: 220, y: 100, r: 30, color: '#e67e22', label: '공바구니' },
      ],
    },
    soccer: {
      name: '축구 경기장',
      ground: '#4f9a45',
      deco: [
        { shape: 'rect', x: 60, y: 60, w: 1080, h: 680, stroke: '#ffffff', width: 4 },
        { shape: 'line', x1: 600, y1: 60, x2: 600, y2: 740, stroke: '#ffffff', width: 4 },
        { shape: 'oval', x: 600, y: 400, rx: 100, ry: 100, stroke: '#ffffff', width: 4 },
        { shape: 'rect', x: 60, y: 230, w: 170, h: 340, stroke: '#ffffff', width: 4 },
        { shape: 'rect', x: 970, y: 230, w: 170, h: 340, stroke: '#ffffff', width: 4 },
      ],
      obstacles: [
        { shape: 'rect', x: 20, y: 330, w: 40, h: 10, color: '#eeeeee', label: '', g: 'goalL' },
        { shape: 'rect', x: 20, y: 460, w: 40, h: 10, color: '#eeeeee', label: '', g: 'goalL' },
        { shape: 'rect', x: 10, y: 330, w: 10, h: 140, color: '#eeeeee', label: '골대', g: 'goalL' },
        { shape: 'rect', x: 1140, y: 330, w: 40, h: 10, color: '#eeeeee', label: '', g: 'goalR' },
        { shape: 'rect', x: 1140, y: 460, w: 40, h: 10, color: '#eeeeee', label: '', g: 'goalR' },
        { shape: 'rect', x: 1180, y: 330, w: 10, h: 140, color: '#eeeeee', label: '골대', g: 'goalR' },
        { shape: 'rect', x: 420, y: 0, w: 140, h: 30, color: '#34495e', label: '벤치' },
        { shape: 'rect', x: 640, y: 770, w: 140, h: 30, color: '#34495e', label: '벤치' },
        ...cones([[330, 200], [380, 260], [330, 320], [870, 480], [820, 540], [870, 600],
                  [480, 560], [720, 240], [600, 120], [600, 680]]),
      ],
    },
    volleyball: {
      name: '배구 경기장',
      ground: '#e08a4a',
      deco: [
        { shape: 'rect', x: 150, y: 120, w: 900, h: 560, color: '#2f80c0' },
        { shape: 'rect', x: 150, y: 120, w: 900, h: 560, stroke: '#ffffff', width: 5 },
        { shape: 'line', x1: 450, y1: 120, x2: 450, y2: 680, stroke: '#ffffff', width: 3 },
        { shape: 'line', x1: 750, y1: 120, x2: 750, y2: 680, stroke: '#ffffff', width: 3 },
      ],
      obstacles: [
        { shape: 'rect', x: 592, y: 210, w: 16, h: 380, color: '#222222', label: '네트', g: 'net' },
        { shape: 'circle', x: 600, y: 190, r: 14, color: '#888', label: '', g: 'net' },
        { shape: 'circle', x: 600, y: 610, r: 14, color: '#888', label: '', g: 'net' },
        { shape: 'rect', x: 560, y: 30, w: 80, h: 60, color: '#7f8c8d', label: '심판대' },
        { shape: 'rect', x: 250, y: 720, w: 200, h: 30, color: '#34495e', label: '벤치' },
        { shape: 'rect', x: 750, y: 720, w: 200, h: 30, color: '#34495e', label: '벤치' },
        { shape: 'circle', x: 90, y: 90, r: 28, color: '#f1c40f', label: '공바구니' },
        { shape: 'circle', x: 1110, y: 710, r: 28, color: '#f1c40f', label: '공바구니' },
        { shape: 'rect', x: 320, y: 380, w: 40, h: 40, color: '#95a5a6', label: '' },
        { shape: 'rect', x: 840, y: 380, w: 40, h: 40, color: '#95a5a6', label: '' },
      ],
    },
    school: {
      name:'학교 건물 내부',ground:'#d6c5ae',
      deco:[{shape:'rect',x:0,y:311,w:1200,h:178,color:'#e8e4d8'}, {shape:'rect',x:520,y:0,w:160,h:800,color:'#e8e4d8'}],
      obstacles:[0,1].flatMap(side=>[0,1].flatMap(row=>{
        const list=[], put=(x,y,w,h,kind,label,color)=>list.push({shape:'rect',x:side?1200-x-w:x,y:row?800-y-h:y,w,h,kind,label,color})
        for(const x of [130,508])for(const y of [0,204]) put(x,y,14,y?100:112,'partition','','#657878')
        for(const [x,w] of [[144,45],[275,98],[459,49]])put(x,290,w,14,'partition','','#657878')
        put(235,8,178,11,'board','칠판','#226456')
        for(const x of [200,365])for(const y of [92,205])put(x,y,80,32,'desk','책상','#ae7844')
        put(8,252,36,72,'locker','사물함','#5e91ac')
        return list
      }))
    },
    forest:{
      name:'학교 숲',ground:'#759b52',
      deco:[{shape:'rect',x:0,y:345,w:1200,h:110,color:'#bca276'},{shape:'rect',x:545,y:0,w:110,h:800,color:'#bca276'}],
      obstacles:[0,1].flatMap(side=>{
        const X=x=>side?1200-x:x
        return [...trees([[55,64],[186,165],[340,64],[480,182],[70,276],[350,290],[202,414],[463,468],[75,570],[253,622],[375,527],[485,725],[107,739]].map(([x,y])=>[X(x),y])),
          ...[[280,195],[104,470],[414,635]].map(([x,y])=>({shape:'circle',kind:'rock',x:X(x),y,r:36,color:'#747b70',label:'바위'})),
          ...[[400,360],[218,713],[110,217]].map(([x,y])=>({shape:'rect',kind:'log',x:X(x)-54,y,w:108,h:23,label:'통나무',color:'#885934'}))]
      })
    },


  };

  // 넓어진 공간에 더 놓을 장애물 (장소마다 다름)
  const EXTRAS = {
 forest:[{shape:'circle',r:26,kind:'tree',color:'#36783e',label:''},{shape:'circle',r:32,kind:'rock',color:'#788179',label:'바위'}],
    playground: [
      { shape: 'circle', r: 26, color: '#3f7d3a', label: '', kind: 'tree' },
      { shape: 'circle', r: 30, color: '#2f6b2b', label: '', kind: 'tree' },
      { shape: 'circle', r: 18, color: '#333', label: '타이어' },
      { shape: 'rect', w: 120, h: 26, color: '#6c4f2c', label: '벤치' },
      { shape: 'rect', w: 90, h: 90, color: '#6aa84f', label: '화단' },
      { shape: 'rect', w: 140, h: 14, color: '#5d6a7a', label: '철봉' },
    ],
    gym: [
      { shape: 'rect', w: 110, h: 50, color: '#a0522d', label: '뜀틀' },
      { shape: 'rect', w: 80, h: 80, color: '#7f8c8d', label: '기둥' },
      { shape: 'circle', r: 30, color: '#e67e22', label: '공바구니' },
      { shape: 'rect', w: 160, h: 40, color: '#6c4f2c', label: '평균대' },
      { shape: 'circle', r: 11, color: '#f07a1a', label: '', kind: 'cone' },
    ],
    soccer: [
      { shape: 'circle', r: 10, color: '#f07a1a', label: '', kind: 'cone' },
      { shape: 'circle', r: 10, color: '#f0d21a', label: '', kind: 'cone' },
      { shape: 'circle', r: 18, color: '#d35400', label: '더미' },
      { shape: 'rect', w: 140, h: 30, color: '#34495e', label: '벤치' },
      { shape: 'rect', w: 18, h: 120, color: '#eeeeee', label: '허들' },
    ],
    volleyball: [
      { shape: 'circle', r: 28, color: '#f1c40f', label: '공바구니' },
      { shape: 'rect', w: 40, h: 40, color: '#95a5a6', label: '' },
      { shape: 'rect', w: 200, h: 30, color: '#34495e', label: '벤치' },
      { shape: 'circle', r: 11, color: '#f07a1a', label: '', kind: 'cone' },
      { shape: 'rect', w: 60, h: 60, color: '#7f8c8d', label: '의자' },
    ],
  };

  // 장소 크기 (배율)
  const SIZES = {
    small:  { name: '보통',      s: 1.0 },
    large:  { name: '크게',      s: 2.0 },
    huge:   { name: '아주 크게', s: 3.0 },
    giant:  { name: '엄청 크게', s: 4.0 },
  };

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function bbox(o) {
    if (o.shape === 'circle') return { x: o.x - o.r, y: o.y - o.r, w: o.r * 2, h: o.r * 2 };
    if (o.shape === 'oval') return { x: o.x - o.rx, y: o.y - o.ry, w: o.rx * 2, h: o.ry * 2 };
    if (o.shape === 'line') return { x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
    return { x: o.x, y: o.y, w: o.w, h: o.h };
  }

  // 물체를 "위치는 s배, 크기는 k배"로 옮김 (cx,cy: 기준점)
  function place(o, cx, cy, s, k) {
    const n = { ...o };
    const nx = cx * s, ny = cy * s;
    const mv = (x, y) => [nx + (x - cx) * k, ny + (y - cy) * k];
    if (o.shape === 'circle') { [n.x, n.y] = mv(o.x, o.y); n.r = o.r * Math.min(k, 1.4); }
    else if (o.shape === 'rect') { [n.x, n.y] = mv(o.x, o.y); n.w = o.w * k; n.h = o.h * k; }
    return n;
  }

  function scaleFull(o, s) {
    const n = { ...o };
    for (const key of ['x', 'y', 'w', 'h', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2']) if (n[key] !== undefined) n[key] *= s;
    return n;
  }

  const LOW = new Set(['책상','통나무','벤치', '허들', '평균대', '뜀틀', '타이어', '화단', '의자']);
  const cache = {};
  function buildMap(mapId, sizeId) {
    const key = mapId + ':' + sizeId;
    if (cache[key]) return cache[key];
    const base = MAPS[mapId] || MAPS.playground;
    const s = (SIZES[sizeId] || SIZES.small).s;
    const k = 1 + (s - 1) * 0.35;
    const map = { id: mapId, name: base.name, ground: base.ground, W: W * s, H: H * s, zone: 200 * k, s };

    // 바닥 그림: 선은 경기장 크기에 맞춰 늘리고, 이름 있는 물체(매트 등)는 위치만 넓힘
    map.deco = base.deco.map(d => {
      if (d.label) { const b = bbox(d); return place(d, b.x + b.w / 2, b.y + b.h / 2, s, k); }
      return scaleFull(d, s);
    });

    // 장애물: 같은 묶음(g)은 함께 움직임 (골대, 네트)
    const groups = {};
    for (const o of base.obstacles) {
      const g = o.g || Symbol();
      (groups[g] = groups[g] || []).push(o);
    }
    const obs = [];
    for (const list of [...Object.values(groups), ...Object.getOwnPropertySymbols(groups).map(sym => groups[sym])]) {
      const bs = list.map(bbox);
      const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y));
      const x1 = Math.max(...bs.map(b => b.x + b.w)), y1 = Math.max(...bs.map(b => b.y + b.h));
      for (const o of list) obs.push(place(o, (x0 + x1) / 2, (y0 + y1) / 2, s, k));
    }

    // 넓어진 만큼 장애물을 더 흩뿌림 (방마다 똑같이 나오도록 고정된 난수 사용)
    if (s > 1 && mapId!=='school') {
      const rand = rng(mapId.length * 7919 + Math.round(s * 100));
      const want = Math.round(base.obstacles.length * (s * s - 1) * 0.45);
      const pool = EXTRAS[mapId] || EXTRAS.playground;
      const clear = (b, pad) => obs.every(o => {
        const c = bbox(o);
        return b.x + b.w + pad < c.x || c.x + c.w + pad < b.x || b.y + b.h + pad < c.y || c.y + c.h + pad < b.y;
      });
      let tries = 0;
      while (obs.length < base.obstacles.length + want && tries++ < want * 40) {
        const t = pool[Math.floor(rand() * pool.length)];
        const o = { ...t };
        const x = map.zone + 40 + rand() * (map.W - 2 * map.zone - 80);
        const y = 40 + rand() * (map.H - 80);
        if (o.shape === 'circle') { o.x = x; o.y = y; }
        else { o.x = x - o.w / 2; o.y = y - o.h / 2; if (rand() < 0.4) [o.w, o.h] = [o.h, o.w]; }
        if (clear(bbox(o), 70)) obs.push(o);
      }
    }
    // 낮은 장애물: 점프로 넘을 수 있음
    for (const o of obs) o.low = LOW.has(o.label) || o.kind === 'cone';
    map.obstacles = mapId==='school'?base.obstacles.map(o=>({...o,x:o.x*s,y:o.y*s,w:o.w*s,h:o.h*s,low:o.kind==='desk'})):obs;
    cache[key] = map;
    return map;
  }

  return { W, H, MAPS, SIZES, buildMap };
});
