// 움직임 계산 – 서버와 학생 화면이 똑같이 쓰는 코드
// (학생 화면은 내 캐릭터를 서버 답을 기다리지 않고 바로 움직이기 위해 같은 계산을 함)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Physics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const RADIUS = 14;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 장애물 밖으로 밀어내기. skip: 'low'면 낮은 장애물 무시(점프), 'all'이면 모두 무시(슈퍼 점프)
  function pushOut(p, obstacles, W, H, skip) {
    const R = p.r || RADIUS;
    for (let iter = 0; iter < 3; iter++) {
      if (skip !== 'all') {
        for (const o of obstacles) {
          if (skip === 'low' && o.low) continue;
          if (o.shape === 'circle') {
            const dx = p.x - o.x, dy = p.y - o.y;
            const d = Math.hypot(dx, dy), min = o.r + R;
            if (d < min) {
              const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
              p.x = o.x + nx * min; p.y = o.y + ny * min;
            }
          } else {
            const cx = clamp(p.x, o.x, o.x + o.w), cy = clamp(p.y, o.y, o.y + o.h);
            const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
            if (d < R) {
              if (d > 0) {
                p.x = cx + (dx / d) * R; p.y = cy + (dy / d) * R;
              } else { // 중심이 사각형 안에 들어간 경우: 가장 가까운 변으로 밀어냄
                const left = p.x - o.x, right = o.x + o.w - p.x, top = p.y - o.y, bottom = o.y + o.h - p.y;
                const m = Math.min(left, right, top, bottom);
                if (m === left) p.x = o.x - R; else if (m === right) p.x = o.x + o.w + R;
                else if (m === top) p.y = o.y - R; else p.y = o.y + o.h + R;
              }
            }
          }
        }
      }
      p.x = clamp(p.x, R, W - R);
      p.y = clamp(p.y, R, H - R);
    }
  }

  // 장애물과 겹치는지 (lowOnly면 낮은 장애물만)
  function overlaps(p, obstacles, lowOnly) {
    const R = p.r || RADIUS;
    return obstacles.some(o => (!lowOnly || o.low) && (o.shape === 'circle'
      ? Math.hypot(p.x - o.x, p.y - o.y) < o.r + R
      : p.x > o.x - R && p.x < o.x + o.w + R && p.y > o.y - R && p.y < o.y + o.h + R));
  }

  // 경기장 좁혀지기: 시작 후 SHRINK_TIME초 동안 지도 가운데로 줄어듦
  const SHRINK_TIME = 60;
  function zoneRect(map, startedAt, now) {
    const u = clamp((now - startedAt) / (SHRINK_TIME * 1000), 0, 1);
    const fw = Math.min(map.W, Math.max(560, map.W * 0.25)), fh = Math.min(map.H, Math.max(380, map.H * 0.25));
    const w = map.W + (fw - map.W) * u, h = map.H + (fh - map.H) * u;
    const x0 = (map.W - w) / 2, y0 = (map.H - h) / 2;
    return { x0, y0, x1: x0 + w, y1: y0 + h };
  }
  const outsideZone = (p, z) => !!z && (p.x < z.x0 || p.x > z.x1 || p.y < z.y0 || p.y > z.y1);
  const OUTSIDE_SLOW = 0.7;     // 빨간 구역에서는 느려짐
  const OUTSIDE_DRAIN = 30;     // 빨간 구역에서 초당 줄어드는 체력
  const OUTSIDE_LIMIT = 8;      // 빨간 구역에 이만큼(초) 있으면 아웃

  // 한 번 움직일 때의 속도 (서버와 화면이 같은 값을 씀)
  // f: {type, running, tired, dash, outside}
  function speedOf(A, f) {
    let v;
    if (f.dash) v = A.run * 1.15;
    else if (f.running) v = A.run;
    else v = A.walk * (f.tired ? 0.8 : 1);
    if (f.outside) v *= OUTSIDE_SLOW;
    return v;
  }

  // Sweep relative motion to stop fast players exchanging sides between ticks.
  function contact(a,b) {
    const r=a.r+b.r, x=b.x-a.x,y=b.y-a.y
    const u=(b.fromX??b.x)-(a.fromX??a.x),v=(b.fromY??b.y)-(a.fromY??a.y)
    const dx=x-u,dy=y-v, vv=dx*dx+dy*dy, approach=-(u*dx+v*dy)
    const gap=u*u+v*v-r*r
    if(gap>=-.001 && approach>0 && vv>0){
      const disc=approach*approach-vv*Math.max(0,gap)
      if(disc>0){
        const t=(approach-Math.sqrt(disc))/vv
        if(t>=0&&t<1){
          const nx=(u+t*dx)/r,ny=(v+t*dy)/r
          return {nx,ny,overlap:r-x*nx-y*ny}
        }
      }
    }
    const d=Math.hypot(x,y)
    if(d>=r-.0001)return null
    const old=Math.hypot(u,v)
    const useOld=old>.001&&(x*u+y*v<=0||d<.001)
    const nx=useOld?u/old:d?x/d:1,ny=useOld?v/old:d?y/d:0
    return {nx,ny,overlap:r-x*nx-y*ny}
  }
  return { contact, ATTACK_COOLDOWN:800, RADIUS, clamp, pushOut, overlaps, zoneRect, outsideZone, speedOf, SHRINK_TIME, OUTSIDE_SLOW, OUTSIDE_DRAIN, OUTSIDE_LIMIT };
});
