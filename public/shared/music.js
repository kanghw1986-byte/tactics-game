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

  const TEMPO = [96, 134, 156];
  // 가단조: Am - F - G - E (마지막 E 화음이 긴장감을 만듦)
  const PROG = [
    { root: 45, chord: [57, 60, 64] },
    { root: 41, chord: [57, 60, 65] },
    { root: 43, chord: [59, 62, 67] },
    { root: 40, chord: [56, 59, 64] },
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
  function bass(t, m, len, v) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz(m);
    f.type = 'lowpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(320, t + len);
    env(g, t, 0.004, v, len);
    o.connect(f); f.connect(g); out(g); o.start(t); o.stop(t + len + 0.05);
  }
  function lead(t, m, len, v) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = hz(m);
    f.type = 'lowpass'; f.frequency.value = 2600;
    env(g, t, 0.004, v, len);
    o.connect(f); f.connect(g); out(g, t, len, true); o.start(t); o.stop(t + len + 0.05);
  }
  function pad(t, chord, len, v) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + len * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    for (const m of chord) for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m - 12); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + len + 0.05);
    }
    f.connect(g); out(g);
  }

  // ---------- 한 칸(16분음표) 연주 ----------
  const ARP = [0, 1, 2, 1, 2, 1, 0, 1];
  function play(s, t, L) {
    const sp = 60 / TEMPO[L] / 4;           // 16분음표 길이
    const P = PROG[bar % 4];
    const lastBar = bar % 4 === 3;
    if (s === 0) pad(t, P.chord, sp * 16, L === 0 ? 0.05 : 0.03);
    if (L === 0) {
      // 작전 회의: 심장 박동 같은 킥 + 낮은 베이스, 조용한 하이햇
      if (s === 0 || s === 3) kick(t, s === 0 ? 0.55 : 0.35);
      if (s === 0 || s === 8) bass(t, P.root, sp * 6, 0.22);
      if (s % 4 === 2) hat(t, 0.05);
      if (lastBar && s >= 8 && s % 2 === 0) lead(t, P.chord[(s / 2) % 3] + 12, sp * 1.5, 0.025);
      return;
    }
    // 경기 중: 4박 킥, 2·4박 스네어, 16분 하이햇, 달리는 베이스, 아르페지오 멜로디
    if (s % 4 === 0) kick(t, 0.8);
    if (L === 2 && (s === 7 || s === 10)) kick(t, 0.5);
    if (s === 4 || s === 12) snare(t, 0.32);
    if (lastBar && s >= 12) snare(t, 0.12 + (s - 12) * 0.06);   // 마디 끝 드럼 채우기
    hat(t, s % 4 === 2 ? 0.1 : 0.04, s % 4 === 2);
    if (s % 4 !== 1) bass(t, P.root + (s % 8 === 6 ? 12 : 0), sp * 0.9, 0.2);
    const arpEvery = L === 2 ? 1 : 2;
    if (s % arpEvery === 0) {
      const pattern = bar % 8 < 4 ? ARP : [2,1,0,1,0,2,1,0]; const i = pattern[(s / arpEvery) % 8];
      lead(t, P.chord[i] + 12 + (L === 2 && bar % 2 ? 12 : 0), sp * arpEvery * 0.8, L === 2 ? 0.035 : 0.045);
    }
    if (L === 2 && s === 0) noise(t, 0.12, 0.8, 'highpass', 5000);  // 심벌
  }

  function tick() {
    if (!ctx) return;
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
    pad(t, win ? [57, 61, 64] : [57, 60, 64], 2.8, 0.09);   // 끝: 가장조(밝게)
    bass(t, 33, 2.4, 0.3);
  }

  function apply() {
    if (on && want >= 0 && !document.hidden) begin();
    else halt();
  }

  window.Music = {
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
