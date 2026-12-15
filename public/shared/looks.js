// 캐릭터 꾸미기 항목 (서버와 브라우저 공용)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Looks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PARTS = [
    { key: 'skin',      label: '피부',     names: ['밝은 피부', '살구', '황토', '구릿빛', '갈색'],
      colors: ['#ffdfc4', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'] },
    { key: 'hair',      label: '머리 모양', names: ['단정한 머리', '더벅머리', '긴 머리', '양갈래', '까까머리', '뾰족 머리', '포니테일'] },
    { key: 'hairColor', label: '머리 색',   names: ['검정', '갈색', '밤색', '금발', '은발', '분홍', '파랑', '초록'],
      colors: ['#231812', '#5a3825', '#8b4a2b', '#e8c15a', '#d6d6d6', '#f06292', '#3f7be0', '#3fa65a'] },
    { key: 'top',       label: '옷 종류',   names: ['티셔츠', '줄무늬 티', '후드티', '운동복', '멜빵바지', '도복', '체크 셔츠', '사선 유니폼', '집업 재킷', '도트 티'] },
    { key: 'outfit',    label: '옷 색',     names: ['하양', '검정', '초록', '주황', '보라', '청록', '분홍', '갈색', '노랑'],
      colors: ['#f4f4f4', '#2d3436', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e84393', '#795548', '#f1d02b'] },
    { key: 'hat',       label: '모자',     names: ['없음', '야구모자', '비니', '머리띠', '헤드폰', '밀짚모자', '고양이 귀', '토끼 귀', '왕관', '곰돌이 귀', '천사 링', '새싹'] },
    { key: 'acc',       label: '소품',     names: ['없음', '안경', '선글라스', '망토', '배낭', '목도리', '날개', '나비넥타이', '넥타이', '별빛 목걸이', '무선 이어폰'] },
    {key:'gender',label:'성별',names:['남자','여자']},
    {key:'face',label:'얼굴형',names:['기본','동그란 얼굴','갸름한 얼굴','넓은 턱']},
    {key:'cheek',label:'볼 꾸미기',names:['기본','홍조','주근깨','응원 줄무늬']},
  ];
  const female=look=>look.gender==null?[2,3,6].includes(look.hair):look.gender===1;

  function random(rand = Math.random) {
    const look = {};
    for (const p of PARTS) look[p.key] = Math.floor(rand() * p.names.length);
    // 소품·모자는 없는 경우를 조금 더 자주
    if (rand() < 0.3) look.hat = 0;
    if (rand() < 0.4) look.acc = 0;
    return look;
  }

  function clean(look) {
    const out = {};
    for (const p of PARTS) {
      const v = parseInt(look && look[p.key], 10);
      out[p.key] = Number.isInteger(v) && v >= 0 && v < p.names.length ? v : 0;
    }
    if(look?.gender==null)out.gender=Number(female({hair:out.hair}));
    return out;
  }

  return { PARTS, random, clean, female };
});
