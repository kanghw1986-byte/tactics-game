// 배경음악: 파일 없이 브라우저(Web Audio)가 직접 연주하는 음악. 저작권 걱정 없음.
//   작전 회의: 조용히 긴장감 (0단계)
//   경기 중: 빠르고 신나는 추격 음악 (1단계)
//   남은 시간 30초 이하: 더 빠르고 급하게 (2단계)
//   경기 끝: "둥-" 하는 마무리 소리 후 멈춤
// 사용: Music.init('저장키', 기본으로 켤지) → Music.update(phase, 남은초) 를 계속 부르기, 버튼은 Music.toggle()
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, delayIn = null, noiseBuf = null;
  let on = false, storeKey = 'music';
  let level = -1, want = -1, timer = null, nextTime = 0, step = 0, bar = 0, lastPhase = null;

  const TEMPO = [108, 158, 174];
  // F# minor — 8마디, 마지막에 도미넌트로 돌아오기
  const PROG = [
    [30,57,61,64,68], [30,57,61,64,68], [38,57,61,64,66], [38,57,61,64,69],
    [33,56,59,61,64], [40,56,59,64,66], [35,57,61,62,66], [37,56,59,65,68]
  ];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.0001;
    master.connect(comp); comp.connect(ctx.destination);
    // 메아리(딜레이): 멜로디에만 살짝
    delayIn = ctx.createDelay(1); delayIn.delayTime.value = 0.28;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    delayIn.connect(fb); fb.connect(delayIn); delayIn.connect(wet); wet.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function out(node, t, len, toDelay) {
    node.connect(master);
    if (toDelay) node.connect(delayIn);
  }
  // ---------- 악기 ----------
  function kick(t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    env(g, t, 0.002, v, 0.26);
    o.connect(g); out(g); o.start(t); o.stop(t + 0.3);
  }
  function noise(t, v, len, type, freq, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.001, v, len);
    s.connect(f); f.connect(g); out(g); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  }
  const hat = (t, v, open) => noise(t, v, open ? 0.12 : 0.035, 'highpass', 7500);
  function snare(t, v) {
    noise(t, v, 0.14, 'bandpass', 1900, 0.8);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    env(g, t, 0.001, v * 0.6, 0.08); o.connect(g); out(g); o.start(t); o.stop(t + 0.12);
  }
  // 부드러운 저음에 작은 스피커에서도 들리는 한 옥타브 위 배음을 더함
  function synth(t, m, len, v, kind) {
    const low = kind === 'bass', wash = kind === 'pad';
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.Q.value = .8;
    f.frequency.setValueAtTime(low ? 620 : wash ? 1150 : 3800, t);
    f.frequency.exponentialRampToValueAtTime(low ? 150 : wash ? 550 : 850, t + len);
    const a = Math.min(len * .28, wash ? .12 : .009);
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(v,t+a);
    g.gain.exponentialRampToValueAtTime(v * (low ? .7 : .28), t+len*.72);
    g.gain.exponentialRampToValueAtTime(.0001,t+len+.035);
    for (let i=0;i<2;i++) {
      const o = ctx.createOscillator();
      o.type = low ? (i ? 'triangle' : 'sine') : (i ? 'sawtooth' : 'triangle');
      o.frequency.value = hz(m + (low && i ? 12 : 0));
      o.detune.value = low ? 0 : (i ? 8 : -8);
      o.connect(f); o.start(t); o.stop(t+len+.04);
    }
    f.connect(g); out(g,t,len,kind==='hook');
  }
  const bass = (t,m,len,v) => synth(t,m,len,v,'bass');
  const pad = (t,chord,len,v) => chord.forEach(m=>synth(t,m,len,v,'pad'));
  // 간격을 둔 두 가지 응답 선율. 16분음표 단위로 시작 위치와 길이를 지정
  const hooks = [
    [[2,73,3],[7,76,2],[10,78,4]], [[1,80,2],[4,78,3],[10,73,3]],
    [[2,69,3],[7,73,2],[10,76,4]], [[3,73,3],[9,69,4]],
    [[2,73,2],[5,76,3],[11,80,3]], [[2,78,3],[7,76,2],[10,71,4]],
    [[1,74,3],[6,73,2],[10,69,3]], [[2,68,3],[7,71,2],[11,77,3]]
  ];
  function play(s,t,L) {
    const sp = 15/TEMPO[L], b=bar%8, rush=L===2;
    const [root,...chord]=PROG[b];
    const fill=b===7 && s>=12;
    if (!s) delayIn.delayTime.setTargetAtTime(sp*3,t,.08);
    if (!L) {
      if (!s) pad(t,chord,sp*15,.029);
      if (s===0 || s===10) { kick(t,.48); bass(t+.045,root,sp*4,.14); }
      if (s===8) snare(t,.16);
      if (s%4===2) hat(t,.055,false);
      if (b%2 && [3,9].includes(s)) synth(t,chord[s===3?2:1]+12,sp*3,.043,'hook');
      return;
    }
    // 브레이크비트와 엇박 베이스. 4마디마다 킥과 스네어 위치를 변형
    if (s===0 || s===(b%2 ? 9 : 10) || (s===6 && (rush || b%4===3))) kick(t,.83);
    if (s===4 || s===12) {
      snare(t,.43); noise(t+.014,.21,.21,'highpass',1250);
    }
    if (s===7 && b%2) snare(t,.10);
    if (fill && s>12) snare(t,.085*(s-11));
    if (s%2===0 || (rush && s%4===3)) hat(t+(s%2?.012:0),s%4===2?.11:.046,s===14 || s===6);
    if (s===1 || s===7 || s===11) bass(t,root+(s===7 && b%2 ? 12 : 0),sp*(s===1?4.6:s===7?1.7:3.8),.205);
    if (s===2 || s===10) pad(t,chord,sp*(rush?3:5),.024);
    if (rush || bar%16<8 || b%2) {
      for (const [at,m,n] of hooks[b]) if (s===at) synth(t,m,sp*n,.064,'hook');
    }
    if (rush && [0,3,6,8,11,14].includes(s)) synth(t,chord[(s+bar)%4],sp*1.35,.037,'pulse');
    if (!b && !s) noise(t,.105,.78,'highpass',4700);
  }
  function tick() {
    if (!ctx) return;
    if (nextTime < ctx.currentTime - .2) nextTime = ctx.currentTime + .02;
    while (nextTime < ctx.currentTime + 0.15) {
      if (level >= 0) play(step, nextTime, level);
      nextTime += 60 / TEMPO[Math.max(0, level)] / 4;
      if (++step === 16) {
        step = 0; bar++;
        if (want !== level) { level = want; bar = 0; }   // 단계는 마디가 끝날 때 바뀜
      }
    }
  }

  function fade(to, sec) {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, to), t + sec);
  }
  function begin() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (timer) return;
    level = want; step = 0; bar = 0; nextTime = ctx.currentTime + 0.08;
    fade(0.33, 0.8);
    timer = setInterval(tick, 25);
  }
  function halt(sec = 0.6) {
    if (!timer) return;
    fade(0.0001, sec);
    const t = timer; timer = null;
    setTimeout(() => clearInterval(t), sec * 1000 + 50); // 소리가 줄어드는 동안은 계속 연주
  }
  function sting(win) {
    if (!on || !ensure() || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.05;
    const g = master.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.55, t);
    g.setValueAtTime(0.55, t + 2.2); g.exponentialRampToValueAtTime(0.0001, t + 3.2);
    kick(t, 1); noise(t, 0.25, 1.6, 'highpass', 4000);
    pad(t, win ? [57,61,64,71] : [57,61,64,66], 2.8, .045);
    bass(t, win ? 33 : 30, 1.8, .18);
  }

  // 시상식 전용 6마디. 미리 예약하는 시간을 짧게 유지해 음소거와 종료에 대응한다.
  let finale=null;
  function endFinale(){
    if(!finale)return;
    clearInterval(finale);finale=null;fade(.0001,.18);
  }
  function ceremony(){
    if(!on||!ensure())return;
    if(ctx.state==='suspended')ctx.resume();
    endFinale();
    if(timer){clearInterval(timer);timer=null}
    want=-1;lastPhase='ended';
    const chords=[[38,57,61,66],[33,57,61,64],[35,59,62,66],[31,55,59,62],[33,57,61,64],[38,57,62,66]];
    const notes=[
      [[0,69,2],[3,69,1],[4,74,3],[8,78,6]],
      [[0,76,3],[4,73,2],[7,69,2],[10,73,4]],
      [[0,74,3],[3,76,2],[6,78,3],[10,81,5]],
      [[0,79,4],[6,78,2],[8,74,3],[12,71,3]],
      [[0,73,3],[4,76,3],[8,81,3],[12,85,3]],
      [[0,86,10],[0,78,10],[0,74,10]]
    ];
    fade(.32,.12);
    const start=ctx.currentTime+.06;
    let i=0;
    const run=()=>{
      while(i<96&&start+i*.125<ctx.currentTime+.12){
        const t=start+i*.125,b=Math.floor(i/16),s=i%16;
        i++;if(t<ctx.currentTime-.05)continue;
        const [root,...chord]=chords[b];
        if(!s){pad(t,chord,1.85,.042);noise(t,.095,.68,'highpass',4600)}
        if(s===0||(b<5&&s===8)){kick(t,.68);bass(t+.03,root,b===5?1.55:.7,.16)}
        if(b<5){
          if(s===4||s===12){snare(t,.34);noise(t+.016,.17,.19,'highpass',1500)}
          if(s%4===2)hat(t,.085,true);
          if(s===2||s===10)pad(t,chord,.37,.03);
          if(b===4&&s>12)snare(t,.1+(s-12)*.046);
        }
        for(const [at,m,n] of notes[b])if(at===s){
          synth(t,m,n*.125,.069,'hook');synth(t,m-12,n*.115,.046,'pulse');
        }
      }
      if(i===96)endFinale();
    };
    finale=setInterval(run,30);run();
  }
  function apply() {
    if(!on)endFinale();
    if (on && want >= 0 && !document.hidden) begin();
    else halt();
  }

  window.Music = {
    ceremony,endFinale,
    init(key, defaultOn) {
      storeKey = 'tactics:music:' + key;
      const v = localStorage.getItem(storeKey);
      on = v === null ? !!defaultOn : v === '1';
      // 브라우저는 사용자가 한 번 누르거나 키를 쳐야 소리를 낼 수 있음
      const unlock = () => { if (on && ensure() && ctx.state === 'suspended') ctx.resume(); };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
      document.addEventListener('visibilitychange', apply);
      return on;
    },
    hit(){
      if(!on||!ctx||ctx.state!=='running')return
      const t=ctx.currentTime+.005
      kick(t,.46);snare(t+.045,.32)
    },
    isOn: () => on,
    available: () => !!AC,
    toggle() {
      on = !on;
      localStorage.setItem(storeKey, on ? '1' : '0');
      if (on) ensure();
      apply();
      return on;
    },
    // 계속 불러도 됨 (단계가 바뀔 때만 동작)
    update(phase, timeLeft) {
      const w = phase === 'strategy' ? 0 : phase === 'play' ? (timeLeft != null && timeLeft <= 30 ? 2 : 1) : -1;
      if(phase!=='ended')endFinale();
      const ended = phase === 'ended' && (lastPhase === 'play' || lastPhase === 'strategy');
      lastPhase = phase;
      if (ended) { want = -1; if (timer) { clearInterval(timer); timer = null; } sting(true); return; }
      if (w === want) return;
      const wasOff = want < 0;
      want = w;
      if (wasOff || w < 0) apply();   // 켜기/끄기는 바로, 단계 변화는 다음 마디에서
    },
    state: () => ({ on, level, want, ctx: ctx && ctx.state, gain: master ? +master.gain.value.toFixed(3) : null }),
    // 확인용: 지금 나오는 소리 크기 (0~1)
    loudness() {
      if (!ctx) return 0;
      if (!this._an) { this._an = ctx.createAnalyser(); this._an.fftSize = 2048; master.connect(this._an); }
      const a = new Float32Array(this._an.fftSize); this._an.getFloatTimeDomainData(a);
      return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
    },
  };
})();
