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

  const get = (id) => TYPES[id] || TYPES.normal;
  return { TYPES, CHOOSABLE, MODES, JUMP_TIME, JUMP_COST, TIRED_UNTIL, TIRED_SLOW, get };
});
