// 캐릭터 꾸미기 항목 (서버와 브라우저 공용)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Looks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PARTS = [
    { key: 'skin',      label: '피부',     names: ['밝은 피부', '살구', '황토', '구릿빛', '갈색'],
      colors: ['#ffdfc4', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'] },
    { key: 'hair',      label: '머리 모양', names: ['단정한 머리', '더벅머리', '긴 머리', '양갈래', '까까머리', '뾰족 머리', '포니테일',"단발","쌍뿌까","뽀글이","옆가르마","땋은 머리","올림머리"] },
    { key: 'hairColor', label: '머리 색',   names: ['검정', '갈색', '밤색', '금발', '은발', '분홍', '파랑', '초록','보라','민트','청회색','코랄'],
      colors: ['#231812', '#5a3825', '#8b4a2b', '#e8c15a', '#d6d6d6', '#f06292', '#3f7be0', '#3fa65a','#8750bd','#47ab99','#404f70','#c44e46'] },
    { key: 'top',       label: '옷 종류',   names: ['티셔츠', '줄무늬 티', '후드티', '운동복', '멜빵바지', '도복', '체크 셔츠', '사선 유니폼', '집업 재킷', '도트 티',"별 유니폼","야구 점퍼","세일러복","무지개 티","번개 티"] },
    { key: 'outfit',    label: '옷 색',     names: ['하양', '검정', '초록', '주황', '보라', '청록', '분홍', '갈색', '노랑','라벤더','민트','하늘'],
      colors: ['#f4f4f4', '#2d3436', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e84393', '#795548', '#f1d02b','#ae92ff','#70dfb8','#65c7ff'] },
    { key: 'hat',       label: '모자',     names: ['없음', '야구모자', '비니', '머리띠', '헤드폰', '밀짚모자', '고양이 귀', '토끼 귀', '왕관', '곰돌이 귀', '천사 링', '새싹',"꽃핀","베레모","공룡 모자","리본","별 머리띠","프로펠러"] },
    { key: 'acc',       label: '소품',     names: ['없음', '안경', '선글라스', '망토', '배낭', '목도리', '날개', '나비넥타이', '넥타이', '별빛 목걸이', '무선 이어폰',"하트 안경","크로스백","응원 폼폼","물안경","우주 배낭","카메라"] },
    {key:'gender',label:'성별',names:['남자','여자']},
    {key:'face',label:'얼굴형',names:['기본','동그란 얼굴','갸름한 얼굴','넓은 턱',"통통한 볼","달걀형","작은 턱","네모난 볼"]},
    {key:'cheek',label:'볼 꾸미기',names:['기본','홍조','주근깨','응원 줄무늬',"하트","별 스티커","반창고","보조개"]},
    {key:'mood',label:'표정',names:['미소','활짝 웃기','윙크','깜짝','결의','눈웃음','메롱','새침','신남','졸린 눈']},
    {key:'eye',label:'눈 색',names:['초콜릿','밤하늘','호박색','에메랄드','바다','자수정'],colors:['#633122','#21233b','#be7116','#137962','#255ab7','#754798']},
    {key:'pants',label:'하의',names:['반바지','트레이닝 바지','반바지와 레깅스','카고 반바지','청바지','줄무늬 바지']},
    {key:'shoes',label:'신발',names:['운동화','하이탑','별 운동화','실내화','축구화','롤러 슈즈']},
    {key:'accent',label:'소품 색',names:['노랑','민트','분홍','라벤더','주황','하늘','검정','하양'],colors:['#ffc23e','#49e2b5','#ff6699','#aa86ff','#ff7133','#65d6ff','#282438','#fffaf0']},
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
