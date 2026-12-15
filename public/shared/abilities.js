// 캐릭터 유형(능력) – 서버와 브라우저 공용
// walk/run: 걷기·달리기 속도(px/초), radius: 몸 크기, mass: 밀어내는 힘,
// stamina: 체력 최대치, drain: 달릴 때 초당 소모, regen: 쉴 때 초당 회복,
// jump: 점프 거리, jumpCd: 점프 후 다시 뛰기까지(초)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Abilities = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TYPES = {
    normal:   { icon: '🙂', name: '보통',     desc: '모든 능력이 평균이에요.',
                walk: 150, run: 235, radius: 14, mass: 1,   stamina: 100, drain: 25, regen: 16, jump: 120, jumpCd: 4 },
    sprinter: { icon: '⚡', name: '스프린터', desc: '가장 빠르게 달리지만 금방 지쳐요.',
                walk: 155, run: 285, radius: 14, mass: 1,   stamina: 70,  drain: 32, regen: 14, jump: 115, jumpCd: 4 },
    guard:    { icon: '🛡️', name: '수비수',   desc: '덩치가 커서 길을 잘 막고 잘 안 밀려요. 대신 느리고 잘 잡혀요.',
                walk: 130, run: 195, radius: 19, mass: 3,   stamina: 110, drain: 22, regen: 16, jump: 90,  jumpCd: 5 },
    squirrel: { icon: '🐿️', name: '날쌘돌이', desc: '몸이 작아서 좁은 틈을 빠져나가고 잘 안 잡혀요. 길 막기는 약해요.',
                walk: 160, run: 245, radius: 10, mass: 0.5, stamina: 90,  drain: 25, regen: 17, jump: 120, jumpCd: 3.5 },
    jumper:   { icon: '🦘', name: '점퍼',     desc: '점프를 멀리, 자주 뛰어요. 낮은 장애물을 잘 넘어가요.',
                walk: 150, run: 225, radius: 14, mass: 1,   stamina: 95,  drain: 25, regen: 16, jump: 190, jumpCd: 2 },
    marathon: { icon: '🫁', name: '마라토너', desc: '아주 빠르진 않지만 거의 지치지 않아요.',
                walk: 150, run: 225, radius: 14, mass: 1,   stamina: 200, drain: 14, regen: 24, jump: 115, jumpCd: 4 },
  };
  const CHOOSABLE = ['sprinter', 'guard', 'squirrel', 'jumper', 'marathon'];
  const MODES = {
    same:   '모두 똑같이 (능력 차이 없음)',
    choose: '학생이 직접 고르기',
    random: '경기마다 무작위',
  };
  const JUMP_TIME = 0.32;       // 공중에 떠 있는 시간(초)
  const JUMP_COST = 15;         // 점프할 때 드는 체력
  const TIRED_UNTIL = 0.3;      // 체력이 바닥나면 이만큼(비율) 찰 때까지 못 달림
  const TIRED_SLOW = 0.8;       // 지쳤을 때 걷기 속도 배율

  // 유형별 스킬 (K 키). dur: 효과가 이어지는 시간(초)
  const SKILLS = {
    normal:   { id: 'cheer', icon: '📣', name: '응원 함성', dur: 0,   desc: '내 주변 우리 팀원들과 나의 체력이 한 번에 가득 차요.' },
    sprinter: { id: 'dash',  icon: '💨', name: '질주',     dur: 3,   desc: '3초 동안 체력이 줄지 않고 최고 속도로 달려요.' },
    guard:    { id: 'wall',  icon: '🧱', name: '바리케이드', dur: 5, desc: '바라보는 쪽에 5초 동안 벽을 세워 길을 막아요.' },
    squirrel: { id: 'hide',  icon: '🫥', name: '숨기',     dur: 4,   desc: '4초 동안 상대 화면에서 흐릿해지고 이름표가 사라져요. 잡기를 하면 풀려요.' },
    jumper:   { id: 'super', icon: '🚀', name: '슈퍼 점프', dur: 0,  desc: '높은 장애물도 넘어 아주 멀리 뛰어요.' },
    marathon: { id: 'track', icon: '🔍', name: '추적',     dur: 5,   desc: '5초 동안 미니맵에 가장 가까운 상대 3명이 보여요.' },
  };
  const SKILL_CD = 60;          // 스킬 다시 쓰기까지(초)
  const SKILL_FIRST = 30;       // 경기 시작 뒤 처음 쓸 수 있을 때까지(초)
  const CHEER_RANGE = 230;      // 응원 함성이 닿는 거리
  const SUPER_JUMP = { dist: 2.2, time: 0.5 }; // 슈퍼 점프: 거리 배율, 공중에 떠 있는 시간
  const RADAR_EVERY = 15, RADAR_SHOW = 2;      // 레이더: 15초마다 2초 동안 상대 위치 표시

  const get = (id) => TYPES[id] || TYPES.normal;
  const skillOf = (id) => SKILLS[id] || SKILLS.normal;
  return { TYPES, CHOOSABLE, MODES, JUMP_TIME, JUMP_COST, TIRED_UNTIL, TIRED_SLOW, get,
    SKILLS, SKILL_CD, SKILL_FIRST, CHEER_RANGE, SUPER_JUMP, RADAR_EVERY, RADAR_SHOW, skillOf };
});
