(function () {
  const $ = (id) => document.getElementById(id);
  const socket = io({auth:{wire:StateWire.version}});const classroom=Classroom(socket,false);
  const TEAM = ['파랑 팀', '빨강 팀', '관전·심판'];
  const SPEC = 2;
  const VIEW = 850; // 카메라가 보여주는 넓이(게임 속 거리)

  let room = null, me = null, state = null, reveal = null;
  let joined = null; // {code, name}
  let editing = false; // 대기실에서 꾸미기 다시 열었는지
  const smoother = Render.Smoother();

  // ---------- 캐릭터 꾸미기 ----------
  let look = (() => {
    try { const l = JSON.parse(localStorage.getItem('tactics:look')); if (l) return Looks.clean(l); } catch (e) {}
    return Looks.clean({top:3});
  })();
  let flatPreview=false,fitting=null,kitTeam=0
  const pv=$('pv')
  function drawPreview(){
    if(fitting){
      const index=Math.max(0,room?.players.findIndex(p=>p.id===me?.id)??0)
      fitting.show(look,kitTeam,index)
      $('teamSample').textContent=kitTeam?'빨강 팀':'파랑 팀'
      $('teamSample').style.color=kitTeam?'#ff9397':'#86caff'
      return
    }
    if(!flatPreview)return
    const c=pv.getContext('2d');c.clearRect(0,0,200,250)
    Render.drawCharacter(c,100,165,look,{team:kitTeam,scale:3.6,fx:0,fy:.3})
  }
  let previewGeneration=0
  async function initPreview(software=false){
    const id=++previewGeneration
    const old=$('model'),canvas=old.cloneNode(false)
    old.replaceWith(canvas);canvas.hidden=false
    const status=$('modelStatus')
    status.textContent='선수 준비 중…'
    fitting=null
    try{
      const api=await View3D.fitting(canvas,software)
      if(id!==previewGeneration)return
      fitting=api;flatPreview=false;drawPreview();canvas.classList.add('ready91');pv.hidden=true
      $('closet').hidden=false;$('actions92').hidden=false
      $('zoomLook').textContent='확대'
      status.textContent=api.software?'가벼운 3D · 드래그해서 회전':'드래그해서 회전 · 팀 버튼은 미리보기용'
      if(!api.software)canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(id===previewGeneration)initPreview(true)},{once:true})
    }catch(e){
      if(id!==previewGeneration)return
      console.warn(e)
      if(!software)return initPreview(true)
      fitting=null;flatPreview=true;canvas.hidden=true;pv.hidden=false
      $('closet').hidden=true;$('actions92').hidden=true;drawPreview()
      status.textContent='선수 파일을 불러오지 못했어요. '
      const retry=document.createElement('button');retry.textContent='다시 불러오기';retry.onclick=()=>initPreview();status.append(retry)
    }
  }
  initPreview(new URLSearchParams(location.search).get('preview')==='lite')
  $('jog92').onclick=()=>fitting?.animate(1)
  $('hop92').onclick=()=>fitting?.animate(2)
  $('spin').onclick=()=>fitting.turn()
  $('zoomLook').onclick=()=>{$('zoomLook').textContent=fitting.zoom()?'전신':'확대'}
  $('teamSample').onclick=()=>{kitTeam=1-kitTeam;drawPreview()}

  const pages=[
    ['얼굴',['gender','face','mood','skin','eye','cheek']],
    ['헤어',['hair','hairColor','hat']],
    ['옷장',['top','outfit','pants','shoes']],
    ['소품',['acc','accent','hat']]
  ]
  let page=0,selected=['mood','hair','top','acc']
  function buildParts(){
    const box=$('parts');box.replaceChildren()
    function row(cls){const d=document.createElement('div');d.className=cls;box.append(d);return d}
    function button(parent,label,on,action){
      const b=document.createElement('button');b.type='button';b.textContent=label
      b.setAttribute('aria-pressed',String(on));b.onclick=action;parent.append(b);return b
    }
    const tabs=row('tabs92')
    pages.forEach(([label],i)=>button(tabs,label,i===page,()=>{page=i;buildParts()}))
    const keys=row('keys92'),key=selected[page]
    for(const id of pages[page][1]){
      const p=Looks.PARTS.find(s=>s.key===id)
      const b=button(keys,p.label,id===key,()=>{selected[page]=id;buildParts()})
      const name=document.createElement('small');name.textContent=p.names[look[id]];b.append(name)
    }
    const part=Looks.PARTS.find(p=>p.key===key)
    const caption=row('caption92')
    caption.textContent=part.label+'  ·  '+part.names.length+'가지'
    const opts=row('opts92')
    part.names.forEach((name,i)=>{
      const b=button(opts,name,look[key]===i,()=>{
        look[key]=i;changed();buildParts()
      })
      if(part.colors){
        const dot=document.createElement('span');dot.style.background=part.colors[i];b.prepend(dot)
      }
    })
    const help=row('note92')
    help.textContent=page===1&&[1,2,5,13,14,17].includes(look.hat)?'모자에 가려진 머리는 모자 → 없음으로 확인하세요.':page===2?'팀 색은 유지되고 옷 색은 무늬와 장식에 적용돼요.':page===3?'배낭과 날개는 앞뒤 버튼으로 확인해 보세요.':'원하는 항목을 골라 내 선수를 꾸며 보세요.'
  }
  $('reset92').onclick=()=>{look=Looks.clean({top:3,skin:0,hairColor:0});changed();buildParts()}


  function changed() {
    if(!editing)try{localStorage.setItem('tactics:look', JSON.stringify(look))}catch{}
    drawPreview();
  }
  $('rand').onclick = () => { look = Looks.random(); buildParts(); changed(); };
  buildParts(); drawPreview();

  // ---------- 입장 ----------
  const params = new URLSearchParams(location.search);
  $('code').value = params.get('code') || localStorage.getItem('tactics:lastCode') || '';
  $('name').value = params.get('name') || localStorage.getItem('tactics:name') || '';

  function showGame() {
    $('join').classList.add('hidden'); $('game').classList.remove('hidden');
    resize();
  }

  function join(code, name) {
    const token = $('transfer9').value.trim() || sessionStorage.getItem('tactics:token:' + code) || '';
    socket.emit('student:join', { code, name, token, look }, (res) => {
      if (res.error) {room=null;me=null;state=null;editing=false;setJoinMode();
        $('joinErr').textContent = res.error;
        sessionStorage.removeItem('tactics:me');
        joined = null;
        $('join').classList.remove('hidden'); $('game').classList.add('hidden');
        return;
      }
      $('transfer9').value='';sessionStorage.setItem('tactics:token:' + code, res.token);
      localStorage.setItem('tactics:lastCode', code);
      localStorage.setItem('tactics:name', name);
      sessionStorage.setItem('tactics:me', JSON.stringify({ code, name }));
      joined = { code, name };
      if (!editing) showGame();
    });
  }
  $('joinBtn').onclick = () => {
    if (editing) { // 대기실에서 꾸미기 저장
      socket.emit('student:look', look);
      editing = false; setJoinMode(); showGame();
      return;
    }
    $('joinErr').textContent = '';
    join($('code').value.trim(), $('name').value.trim());
  };
  $('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });

  function setJoinMode() {
    $('idFields').classList.toggle('hidden', editing);
    $('joinBtn').textContent = editing ? '저장하고 돌아가기' : '입장하기';
    $('joinSub').textContent = editing ? '캐릭터를 바꾸면 모두의 화면에 바로 보여요.' : '선생님이 알려준 방 코드와 내 이름을 입력하고, 내 캐릭터를 꾸며 보세요.';
  }
  $('dressBtn').onclick = () => {
    if (!room || (room.phase !== 'lobby' && room.phase !== 'ended')) return;
    editing = true;look=Looks.clean(me?.look||look);buildParts();kitTeam=me?.team===1?1:0; setJoinMode(); drawPreview();
    $('game').classList.add('hidden'); $('join').classList.remove('hidden');
  };

  // 새로고침하면 같은 탭에서는 자동으로 다시 입장
  const saved = JSON.parse(sessionStorage.getItem('tactics:me') || 'null');
  const urlCode = params.get('code');
  if (saved && (!urlCode || urlCode === saved.code) && sessionStorage.getItem('tactics:token:' + saved.code)) {
    $('code').value = saved.code; $('name').value = saved.name;
    join(saved.code, saved.name);
  }

  // 연결이 끊겼다 다시 붙으면 자동으로 재입장
  socket.on('connect', () => { lastSent='';if (joined) join(joined.code, joined.name); });
  socket.on('kicked', () => {
    joined = null;
    sessionStorage.removeItem('tactics:me');
    alert('선생님이 방에서 내보냈어요.');
    location.reload();
  });

  // ---------- 서버 메시지 ----------
  let lastPhase = null;
  socket.on('room', (r) => {
    finale.sync(r)
    // 새 경기가 시작되면 지난 경기 기록 지우기
    if (lastPhase && lastPhase !== r.phase && (r.phase === 'play' || r.phase === 'strategy') && (lastPhase === 'lobby' || lastPhase === 'ended')) clearMatch();
    lastPhase = r.phase;
    if(!!room?.paused!==r.paused){lastSent='';pred=null;localJump=null;keys.clear();runBtn=false;if(document.pointerLockElement)document.exitPointerLock()}room = r;if(editing&&['play','strategy'].includes(r.phase)){editing=false;look=Looks.clean(me.look);buildParts();setJoinMode();showGame()} updateUI();
  });
  // 같은 팀 카드 + 우리 첩보원이 알아낸 상대 카드
  let teamCards = {}, exposedCards = {}, known = {};
  socket.on('team', (info) => { teamCards = info.cards || {}; exposedCards = info.exposed || {};  updateUI(); });
  socket.on('fight', (f) => setTimeout(() => addFight(f), 150));
  socket.on('you', (y) => { me = y;
    if(!editing && y.look){
      look=Looks.clean(y.look)
      localStorage.setItem('tactics:look', JSON.stringify(look))
    }
    kitTeam=y.team===1?1:0; updateCard(); updateUI(); drawPreview(); });
  StateWire.listen(socket, (s) => { state = s; stateNew = true; finale.sample(s); });
  let stateNew = false;
  // 스킬 효과 (누가 어떤 스킬을 썼는지 모두에게 보임)
  const bursts = [];
  socket.on('skill', (b) => {
    bursts.push({ ...b, t0: performance.now() });
    while (bursts.length > 12) bursts.shift();
    if(me&&b.id===me.id){
      const fx=document.createElement('div');fx.className='fx8 '+b.s;fx.addEventListener('animationend',()=>fx.remove(),{once:true});$('stage').append(fx)
    }
    if (me && state && b.s === 'cheer' && b.t === me.team && b.id !== me.id && me.alive) {
      const c = state.players.find(p => p.id === b.id), m = state.players.find(p => p.id === me.id);
      if (c && m && Math.hypot(c.x - m.x, c.y - m.y) <= Abilities.CHEER_RANGE) flash(`📣 ${c.n}의 응원 함성! 체력이 가득 찼어요`);
    }
  });
  socket.on('skillwait', (sec) => flash(`⏳ 스킬은 ${sec}초 뒤에 쓸 수 있어요`));
  socket.on('reveal', (list) => { reveal = {}; for (const p of list) reveal[p.id] = p.card; updateUI(); });
  socket.on('reset', () => { finale.stop(); reveal = null; state = null; $('feed').innerHTML = ''; galleryDone = false; teamCards = {}; exposedCards = {}; clearMatch(); updateGallery(); });
  let lastDuelAt = 0;
  socket.on('duel', (d) => { if (!me) return; lastDuelAt = Date.now(); known[d.a.id] = d.a.card; known[d.d.id] = d.d.card; Cards.showDuel($('stage'), d, me.id); });
  socket.on('log', (items) => { for (const it of items) addEvent(it); });
  socket.on('event', addEvent);
  socket.on('chatlog', (items) => { for (const m of items) addChat(m); });
  socket.on('chat', addChat);
  socket.on('miss', () => flash('가까이에 잡을 수 있는 상대가 없어요'));

  function addLine(cls, text) {
    const feed = $('feed');
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
    const div = document.createElement('div');
    div.className = cls; div.textContent = text;
    feed.appendChild(div);
    while (feed.children.length > 150) feed.firstChild.remove();
    if (nearBottom) feed.scrollTop = feed.scrollHeight;
  }
  function addEvent(it) { addLine(it.team !== null ? 'intel' : 'ev', it.text); }
  function addChat(m) {
    if (m.teacher) addLine('tch', '📢 선생님: ' + m.text);
    else addLine('', `${m.from}${m.out ? '(아웃)' : ''}: ${m.text}`);
  }

  let flashTimer = null, flashUntil = 0;
  function flash(text) {
    const o = $('ovl');
    o.classList.remove('hidden'); o.textContent = text;
    flashUntil = Date.now() + 1200;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(updateUI, 1250);
  }

  let hadCard = false;
  function updateCard() {
    const card = me && me.card;
    const el = $('card');
    if (me && me.team === SPEC) {
      $('cardName').textContent = '👀 관전·심판';
      $('cardDesc').textContent = '이번 경기는 쉬면서 전체 지도를 보며 경기를 지켜봐요. 다음 경기에는 선수로 뛰어요.';
      $('cardAvoid').textContent = '메시지는 선생님에게만 전달돼요.';
      el.className = 'card'; hadCard = false; setCardImg(null);
      return;
    }
    if (!card) {
      $('cardName').textContent = '카드 대기 중';
      $('cardDesc').textContent = '선생님이 게임을 시작하면 카드가 나와요.';
      $('cardAvoid').textContent = '';
      el.className = 'card'; hadCard = false; setCardImg(null);
      return;
    }
    setCardImg(card);
    if (!hadCard) { el.classList.add('hide'); hadCard = true; }
    const info = Rules.cardInfo(card);
    $('cardName').textContent = info.name;
    $('cardDesc').textContent = info.desc;
    $('cardAvoid').textContent = '피해야 할 상대: ' + info.avoid;
    el.classList.toggle('special', info.special);
    el.classList.toggle('out', !me.alive);
  }
  $('card').onclick = () => { if (me && me.card) { $('card').classList.toggle('hide'); updateStrip(); } };
  let imgKey = '';
  function setCardImg(card) {
    const key = card ? JSON.stringify(card) : '';
    if (key === imgKey) return;
    imgKey = key;
    const box = $('cardImg');
    box.classList.toggle('hidden', !card);
    $('card').classList.toggle('withimg', !!card);
    box.innerHTML = card ? '<div class="front">' + Cards.svg(card) + '</div><div class="backside">' + Cards.back() + '</div>' : '';
  }

  // ---------- 경기 끝: 모든 카드 크게 공개 ----------
  let galleryDone = false, galleryTimer = null;
  function openGallery() {
    if (!room || room.phase !== 'ended' || !reveal) return;
    Cards.gallery($('gallery'), {
      players: room.players, cards: reveal, winner: room.winner, reason: room.result && room.result.reason, meId: me && me.id,
      onClose: () => { $('gallery').classList.add('hidden'); $('revealBtn').classList.remove('hidden'); },
    });
    $('gallery').classList.remove('hidden'); $('revealBtn').classList.add('hidden');
  }
  $('revealBtn').onclick = openGallery;
  function updateGallery() {
    const ended = room && room.phase === 'ended' && reveal;
    if (!ended) {
      galleryDone = false; clearTimeout(galleryTimer);
      $('gallery').classList.add('hidden'); $('revealBtn').classList.add('hidden');
      return;
    }
    if (!galleryDone) {
      galleryDone = true;
      // 마지막 대결 장면을 먼저 보여 주고 나서 공개
      finale.run();
    }
  }

  // ---------- 내 능력 ----------
  function abilityHTML(id) {
    const A = Abilities.get(id);
    const div = document.createElement('div'); div.className = 'abil';
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = A.icon;
    const box = document.createElement('span');
    const b = document.createElement('b'); b.textContent = A.name;
    const d = document.createElement('div'); d.textContent = A.desc;
    box.append(b, d);
    if (room && room.settings.skills) { // 유형별 스킬 (K)
      const S = Abilities.skillOf(id);
      const sk = document.createElement('div'); sk.className = 'skilltxt';
      sk.textContent = `[K 스킬] ${S.icon} ${S.name}: ${S.desc} (1분마다)`;
      box.appendChild(sk);
    }
    div.append(ic, box);
    return div;
  }
  function updateAbility(spec) {
    $('abilityBox').classList.toggle('hidden', spec);
    if (spec) return;
    const mode = room.settings.abilityMode;
    const mine = room.players.find(p => p.id === me.id);
    const type = (mine && mine.type) || 'normal';
    const editable = room.phase === 'lobby' || room.phase === 'ended';
    const now = $('abilityNow'); now.innerHTML = '';
    const pick = $('abilityPick'); pick.innerHTML = '';
    if (mode === 'same') {
      now.appendChild(abilityHTML('normal'));
      now.querySelector('.abil > span:last-child > div').textContent = '이번 경기는 모두 같은 능력이에요.';
    } else if (mode === 'random' && editable) {
      now.textContent = '🎲 경기가 시작되면 능력이 무작위로 정해져요.';
    } else {
      now.appendChild(abilityHTML(type));
    }
    const canPick = mode === 'choose' && (editable || room.phase === 'strategy');
    if (mode === 'choose' && room.phase === 'strategy') {
      const tip = document.createElement('div'); tip.className = 'picktip';
      tip.textContent = '🃏 내 카드에 맞는 능력을 골라요! 경기가 시작되면 바꿀 수 없어요.';
      pick.appendChild(tip);
    } else if (mode === 'choose' && room.phase === 'lobby') {
      const tip = document.createElement('div'); tip.className = 'picktip muted';
      tip.textContent = '카드를 받은 뒤 작전 회의 시간에 다시 바꿀 수 있어요.';
      pick.appendChild(tip);
    }
    if (canPick) {
      for (const id of Abilities.CHOOSABLE) {
        const A = Abilities.get(id);
        const btn = document.createElement('button');
        btn.textContent = A.icon + ' ' + A.name;
        const S = Abilities.skillOf(id);
        btn.title = A.desc + (room.settings.skills ? `\nK 스킬: ${S.icon} ${S.name} – ${S.desc}` : '');
        if (id === type) btn.classList.add('sel');
        btn.onclick = () => socket.emit('student:type', id);
        pick.appendChild(btn);
      }
    }
  }
  let lastJumpText = '';
  function showJump(mine) {
    let text = '';
    if (mine && mine.a && room.phase === 'play') {
      const jump = mine.jc > 0 ? `점프 ${mine.jc.toFixed(1)}초 뒤` : '점프 준비됨 ✅';
      const stam = mine.tr ? `지침 · 체력 ${mine.st}% (30% 회복 후 달리기)` : `체력 ${mine.st}%`;
      text = `${stam} · ${jump}`;
      if (mine.kc >= 0) {
        const S = Abilities.skillOf(mine.ty);
        text += mine.e ? ` · ${S.icon} ${S.name} 사용 중!` : mine.kc > 0 ? ` · ${S.icon} ${S.name} ${mine.kc}초 뒤` : ` · ${S.icon} ${S.name} 준비됨 (K) ✅`;
      }
    }
    // 스킬 버튼 (터치 화면)
    const sb = $('skillBtn');
    if (sb) {
      const on = mine && mine.a && room.phase === 'play' && mine.kc >= 0;
      sb.classList.toggle('hidden', !touch || !on || (me && me.team === SPEC));
      if (on) {
        const S = Abilities.skillOf(mine.ty);
        const label = mine.kc > 0 ? S.icon + ' ' + mine.kc : S.icon + ' 스킬';
        if (sb.textContent !== label) sb.textContent = label;
        sb.classList.toggle('no', mine.kc > 0);
      }
    }
    if (text !== lastJumpText) { $('jumpInfo').textContent = text; lastJumpText = text; }
  }

  function fmt(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function updateStrip() {
    const strip = $('teamStrip'), peek = $('peekCard');
    const active = room && me && me.team !== SPEC && ['strategy','play'].includes(room.phase);
    const open = active && me.card && !$('card').classList.contains('hide');
    peek.classList.toggle('hidden', !open);
    peek.replaceChildren();
    if (open) {
      const info = Rules.cardInfo(me.card);
      const title = document.createElement('strong');
      title.textContent = '내 카드  ·  ' + info.name;
      peek.append(title, '피할 상대  ' + info.avoid);
    }
    strip.replaceChildren();
    strip.classList.toggle('hidden', !active);
    if (!active) return;
    const roster = room.players.filter(p => p.team === me.team);
    const count = roster.filter(p => p.alive).length;
    const summary = document.createElement('button');
    summary.type = 'button';
    summary.onclick = () => $('card').click();
    summary.textContent = 'C  ' + (open ? '가리기' : '내 카드');
    const totals = document.createElement('small');
    totals.textContent = '생존 ' + count + ' · 아웃 ' + (roster.length-count);
    summary.append(totals);
    const grid = document.createElement('div');
    grid.className = 'teamTiles';
    strip.append(summary, grid);
    for (const p of roster) {
      const self = p.id === me.id;
      const tile = document.createElement('div');
      tile.className = 'teamTile' + (p.alive ? '' : ' eliminated') + (self ? ' self' : '');
      const label = document.createElement('b'), name = document.createElement('span');
      const card = self ? (open ? me.card : null) : teamCards[p.id];
      const rank = card ? Rules.cardName(card) : self ? '내 카드' : '?';
      const art = document.createElement('div');
      art.className = 'stripArt';
      art.innerHTML = card ? Cards.svg(card) : Cards.back();
      label.textContent = (p.alive ? '✓ ' : '× ') + rank;
      name.textContent = p.name;
      tile.title = p.name + ' · ' + rank + (p.alive ? ' 생존' : ' 아웃');
      tile.append(art, label, name);
      grid.append(tile);
    }
  }

  function updateUI() {
    if (!room || !me) return;
    const spec = me.team === SPEC;
    updateStrip();
    $('meName').textContent = me.name;
    $('meTeam').textContent = TEAM[me.team];
    $('meTeam').className = 't' + me.team;
    const muted = !spec && !me.alive && (room.phase === 'play' || room.phase === 'strategy');
    $('chatIn').disabled = muted; $('chatBtn').disabled = muted;
    $('chatIn').placeholder = muted ? '🤐 아웃 상태에서는 채팅할 수 없어요' : spec ? '선생님에게 보내는 메시지' : TEAM[me.team] + '에게만 보내는 메시지';
    $('dressBtn').classList.toggle('hidden', room.phase !== 'lobby' && room.phase !== 'ended');
    const mates = room.players.filter(p => p.team === me.team);
    $('mates').innerHTML = '';
    for (const p of mates) {
      const span = document.createElement('span'); span.className = 'mate';
      const dead = !p.alive && room.phase !== 'lobby' && !spec;
      if (dead) span.classList.add('dead');
      const c = teamCards[p.id];
      if (c && room.phase !== 'lobby') { const ic = document.createElement('i'); ic.innerHTML = Cards.svg(c); span.appendChild(ic); }
      span.appendChild(document.createTextNode(p.name + (p.id === me.id ? '(나)' : '') + (dead ? '(아웃)' : '')));
      $('mates').appendChild(span);
    }
    const labels = { lobby: '대기 중', strategy: '작전 회의', play: '경기 중', ended: '경기 종료' };
    $('phaseLabel').textContent = labels[room.phase];
    updateAbility(spec);
    updateGallery();

    const o = $('ovl');
    let html = null;
    if (room.phase === 'lobby') html = spec
      ? '👀 이번 경기는 관전·심판이에요<small>전체 지도를 보며 경기를 지켜봐요.</small>'
      : `${TEAM[me.team]}으로 들어왔어요!<small>선생님이 시작하면 카드가 배분돼요. (현재 ${room.players.length}명 접속)<br>🎨 꾸미기 버튼으로 캐릭터를 바꿀 수 있어요.</small>`;
    else if (room.phase === 'strategy') html = spec ? null : '🗣️ 작전 회의 시간<small>카드를 확인하고 팀 채팅으로 작전을 세우세요.<br>' + (room.settings.abilityMode === 'choose' ? '내 카드에 맞는 <b>능력</b>도 지금 골라요! ' : '') + '상대 팀은 우리 채팅을 볼 수 없어요.</small>';
    else if (room.phase === 'play' && !me.alive && !spec) html = ['revive','hill','flag'].includes(room.settings.mode)?'8초 후 우리 진영에서 부활합니다': '아웃되었어요 😢<small>전체 지도를 볼 수 있어요. 아웃된 사람은 경기가 끝날 때까지 <b>채팅할 수 없어요.</b> 조용히 응원해 주세요!</small>';
    else if (room.phase === 'ended') {
      const w = room.winner;
      html = (w === null ? '🤝 무승부!' : `🏆 ${TEAM[w]} 승리!`) + `<small>${room.result ? room.result.reason : ''}<br>지도에 모든 카드가 공개되었어요.</small>`;
    }
    if (Date.now() < flashUntil) { /* 잠깐 뜬 안내 메시지 유지 */ }
    else if (html) { o.innerHTML = html; o.classList.remove('hidden'); }
    else o.classList.add('hidden');

    const canAtk = room.phase === 'play' && me.alive && me.card && Rules.canAttack(me.card);
    const showCtl = touch && !spec;
    for (const id of ['joy', 'atk', 'jumpBtn', 'runBtn']) $(id).classList.toggle('hidden', !showCtl);
    $('atk').classList.toggle('no', !canAtk);
    $('atk').textContent = me.card && me.card.type === 'mine' ? '공격 불가' : '잡기!';
  }

  // ---------- 머리 위 카드 · 대결 소식 · 퇴장 장면 · 벤치 ----------
  function headCards() {
    const h = {};
    if (!me || me.team === SPEC) return h;
    for (const id in teamCards) if (id !== me.id) h[id] = teamCards[id]; // 내 카드는 옆 친구가 볼 수 있어서 지도에 안 띄움
    for (const id in exposedCards) h[id] = { ...exposedCards[id], seen: true };
    return h;
  }
  const cardFor = (id) => teamCards[id] || exposedCards[id] || known[id] || null;
  const prevAlive = {}, exits = {};

  function clearMatch() {
    known = {}; reveal = null; // 지난 경기 카드 공개 지우기
    for (const k in prevAlive) delete prevAlive[k];
    for (const k in exits) delete exits[k];
    $('kfeed').innerHTML = ''; 
  }
  function trackExits(players) {
    const now = performance.now();
    for (const p of players) {
      if (prevAlive[p.id] === true && !p.a) exits[p.id] = { t0: now, x: p.x, y: p.y, t: p.t };
      prevAlive[p.id] = p.a;
    }
  }
  // 아웃 장면: 상대 팀은 그 자리에서 "아웃!" 하고 사라지고, 우리 팀은 카드를 들고 화면 아래로 빠져나감
  function drawExits(looks, k, v) {
    const now = performance.now();
    const mateExits = [];
    for (const id in exits) {
      const e = exits[id];
      const mate = me && e.t === me.team;
      const u = (now - e.t0) / (mate ? 2000 : 1100);
      if (u >= 1) { e.done = true; continue; }
      if (mate) { mateExits.push([id, e, u]); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      Render.drawCharacter(ctx, e.x, e.y - u * 24, looks[id], { team: e.t, scale: k });
      ctx.globalAlpha = Math.min(1, 2.2 - u * 2);
      ctx.font = `900 ${Math.round(20 * k)}px sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 4 * k; ctx.strokeStyle = '#000'; ctx.strokeText('💥 아웃!', e.x, e.y - 62 * k - u * 30 * k);
      ctx.fillStyle = '#ff5252'; ctx.fillText('💥 아웃!', e.x, e.y - 62 * k - u * 30 * k);
      ctx.restore();
    }
    if (!mateExits.length) return;
    ctx.save();
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    for (const [id, e, u] of mateExits) {
      // 화면 밖에서 아웃돼도 보이도록 화면 가장자리 안쪽에서 시작
      const sx = Math.min(v.w - 50, Math.max(50, v.w / 2 + (e.x - v.cx) * v.zoom));
      const sy = Math.min(v.h - 40, Math.max(150, v.h / 2 + (e.y - v.cy) * v.zoom));
      const hop = u < 0.25 ? Math.sin(u / 0.25 * Math.PI) * 34 : 0;          // 깡충 뛰고
      const fall = u < 0.25 ? 0 : Math.pow((u - 0.25) / 0.75, 2);            // 화면 아래로 쑥
      const x = sx + (v.w / 2 - sx) * fall * 0.6, y = sy - hop + (v.h + 90 - sy) * fall;
      Render.drawCharacter(ctx, x, y, looks[id], { team: e.t, scale: 1.4 });
      const c = teamCards[id], im = c && Render.cardImage(c);
      if (im) {
        const cw = 46, ch = 64;
        ctx.save(); ctx.translate(x, y - 120); ctx.rotate(Math.sin(u * 12) * 0.08);
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-cw / 2 + 3, 4, cw, ch);
        ctx.drawImage(im, -cw / 2, 0, cw, ch); ctx.restore();
      }
      ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
      ctx.strokeText('아웃!', x, y - 128); ctx.fillStyle = '#ff5252'; ctx.fillText('아웃!', x, y - 128);
    }
    ctx.restore();
  }
  // 대결 소식판: 누가 누구와 대결했고 누가 아웃됐는지 (카드는 내가 알 수 있는 것만)
  function addFight(f) {
    if (!room || room.phase === 'lobby') return;
    const box = $('kfeed');
    const row = document.createElement('div'); row.className = 'krow';
    const side = (p) => {
      const el = document.createElement('div');
      el.className = 'kp' + (p.out ? ' out' : '') + (f.exposed === p.id ? ' seen' : '') + (me && p.id === me.id ? ' me' : '');
      const c = cardFor(p.id);
      const cd = document.createElement('div'); cd.className = 'kc'; cd.innerHTML = c ? Cards.svg(c) : Cards.back();
      const n = document.createElement('span'); n.className = 't' + p.team; n.textContent = p.name;
      el.append(cd, n);
      return el;
    };
    const vs = document.createElement('div'); vs.className = 'kvs'; vs.textContent = '⚔️';
    const res = document.createElement('div'); res.className = 'kres';
    const outs = [f.a, f.d].filter(p => p.out).map(p => p.name);
    const seen = f.exposed ? [f.a, f.d].find(p => p.id === f.exposed) : null;
    res.textContent = (outs.length ? outs.join(', ') + ' 아웃' : '') + (seen ? (outs.length ? ' · ' : '') + seen.name + ' 카드 들킴 🕵️' : '');
    row.append(side(f.a), vs, side(f.d), res);
    box.prepend(row);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { row.classList.add('bye'); setTimeout(() => row.remove(), 400); }, 9000);
  }


  // ---------- 배경음악 ----------
  function setMusicBtn() { $('musicBtn').textContent = Music.isOn() ? '🔊 음악' : '🔇 음악'; $('musicBtn').classList.toggle('on', Music.isOn()); }
  Music.init('student', true);
  setMusicBtn();
  $('musicBtn').onclick = () => { Music.toggle(); setMusicBtn(); if (room) Music.update(room.paused?"lobby":room.phase, state ? state.timeLeft : null); };
  setInterval(() => { if (room) Music.update(room.paused?"lobby":room.phase, state ? state.timeLeft : null); }, 250);
  // ---------- 그리기 (카메라) ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  let view = { dpr: 1, w: 1, h: 1 };
  function resize() { view = Render.fillCanvas(cv); }
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe($('stage'));
  let cam = null;

  function skillDial(mine,{w,h,dpr}){
      if(mine?.a&&mine.kc>=0&&room.phase==='play'&&mine.id===me.id){
          ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(w-54,h-68);ctx.fillStyle='#132336df';ctx.beginPath();ctx.arc(0,0,34,0,Math.PI*2);ctx.fill()
          ctx.lineWidth=4;ctx.strokeStyle=mine.kc?'#ffd86d':'#6bf2b0';ctx.beginPath();ctx.arc(0,0,30,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-Math.min(1,mine.kc/Abilities.SKILL_CD)));ctx.stroke()
          ctx.textAlign='center';ctx.font='18px sans-serif';ctx.fillStyle='white';ctx.fillText(Abilities.skillOf(mine.ty).icon,0,0);ctx.font='bold 12px sans-serif';ctx.fillText(mine.kc?mine.kc+'초':'K 준비',0,17);ctx.restore()
        }
  }
  const finale=StudentFinal(socket,()=>v3,cv,openGallery);
  function frame() {
    requestAnimationFrame(frame);
    if(finale.active)return;
    if (!room || !me || editing) return;
    const map = Maps.buildMap(room.settings.mapId, room.settings.mapSize);
    const looks = {}, types = {};
    for (const p of room.players) { looks[p.id] = p.look; types[p.id] = p.type; }

    let players, mine = null;
    if (state && room.phase !== 'lobby') {
      players = smoother.update(state.players);
      const raw = state.players.find(p => p.id === me.id);
      if (raw) { // 내 캐릭터는 서버를 기다리지 않고 바로 움직임
        const pos = room.paused ? raw : predictMe(raw, map, players);
        players = players.map(p => (p.id === me.id ? { ...p, x: pos.x, y: pos.y, fx: pos.fx, fy: pos.fy, j: pos.j || p.j, spring: localJump?.superJ } : p));
      }
      mine = players.find(p => p.id === me.id);
      $('timer').textContent = fmt(state.timeLeft);
      $('s0').textContent = state.alive[0]; $('s1').textContent = state.alive[1];
    } else {
      players = Render.lobbyPositions(map, room.players);
      $('timer').textContent = '--:--';
    }

    const { dpr, w, h } = view;
    const fit = Math.min(w / map.W, h / map.H);
    if(room.phase==='play'&&room.settings.mode==='fog'&&mine?.a){
      players=players.filter(p=>p.t===me.team||Math.hypot(p.x-mine.x,p.y-mine.y)<=310)
    }
    Render.jumpHeights(players,room.paused,room.phase)
    Nine.frame(mine,players,room,me,map);
    Footsteps.update(map.id,room.paused?'paused':room.phase,mine);
    const watching=classroom.follow(mine,players,me.team)
    $('stage').classList.toggle('watching',!!watching)
    $('game').classList.toggle('compact8',room.phase==='play')
    if(room.phase!=='play')$('game').classList.remove('detail8')
    if(watching)mine=watching
    const follow = mine && mine.a && room.phase !== 'ended';
    let zoom, cx, cy;
    if (follow) {
      zoom = Math.max(fit, Math.max(w, h) / VIEW);
      const hw = w / 2 / zoom, hh = h / 2 / zoom;
      const tx = map.W <= hw * 2 ? map.W / 2 : Math.min(Math.max(mine.x, hw), map.W - hw);
      const ty = map.H <= hh * 2 ? map.H / 2 : Math.min(Math.max(mine.y, hh), map.H - hh);
      if (!cam || cam.zoom !== zoom) cam = { x: tx, y: ty, zoom };
      cam.x += (tx - cam.x) * 0.25; cam.y += (ty - cam.y) * 0.25;
      cx = cam.x; cy = cam.y;
    } else {
      zoom = fit; cx = map.W / 2; cy = map.H / 2; cam = null;
    }
    const use3d = viewMode !== '2d' && v3;
    if (v3) v3.show(!!use3d);
    if(viewMode!=='2d'&&!v3){
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#132337';ctx.fillRect(0,0,w,h)
      ctx.fillStyle='white';ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillText('3D 경기장 준비 중…',w/2,h/2);return
    }
    if (use3d) {
      try{return frame3d(map, players, mine, looks, types, follow)}
      catch(e){console.warn(e);broken('render');return}
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d2330'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - cx * zoom), dpr * (h / 2 - cy * zoom));
    Render.drawMap(ctx, map);
    const playing = room.phase === 'play' || room.phase === 'strategy';
    if (playing) Render.drawArena(ctx, map, state);

    const cards = {};
    if (reveal) Object.assign(cards, reveal); // 내 계급은 지도에 표시하지 않음 (옆 친구가 볼 수 있어서)
    const charScale = follow ? 1 : Math.min(4, Math.max(1, 0.6 / zoom));
    if (playing) trackExits(players);
    // 경기 중에는 아웃된 사람은 경기장에서 빠짐 (끝나면 다시 보여서 카드 공개)
    const shown = playing ? players.filter(p => p.a) : players;
    if(playing)Goals9.draw(ctx,play9.objective,p=>[p.x,p.y],1)
    Render.drawPlayers(ctx, shown, { numbers:Object.fromEntries(room.players.map((p,i)=>[p.id,i])), meId: me.id, myTeam: me.team, cards, cardName: Rules.cardName, looks, types, charScale, heads: playing ? headCards() : null });
    if (playing) {
      const pos = {}; for (const p of shown) pos[p.id] = p;
      Render.drawBursts(ctx, bursts, pos, charScale);
    }
    drawExits(looks, charScale, { dpr, w, h, zoom, cx, cy });

    showJump(mine);skillDial(mine,view);

    // 미니맵: 우리 팀은 항상, 상대는 레이더가 켜졌을 때 · 경기장이 좁아질 때 · 추적 스킬을 쓸 때
    if (follow && (map.W > VIEW||room.settings.mode!=='classic'||room.settings.tactics)) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mw = Math.min(largeMap?360:180,w*(largeMap?.62:.32));
      const enemies = !!(state && state.rv);
      const track = mine && mine.e === 'track' ? nearestEnemies(players, mine, 3) : null;
      const label = track ? '🔍 추적 중' : enemies ? (state.zone ? '📡 상대 위치 보임' : '📡 레이더') : '';
      Render.drawMinimap(ctx, map, w - mw - 12, 12, mw, players, me.id, me.team, { enemies, track, zone: state && state.zone, label });
      // 미니맵에 지금 보이는 영역 표시
      const sc = mw / map.W;
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(w - mw - 12 + (cx - w / 2 / zoom) * sc, 12 + (cy - h / 2 / zoom) * sc, w / zoom * sc, h / zoom * sc);
    }
    drawWarnings(mine, w, h, dpr);
  }

  // ---------- 3D 화면 (시험판): 2D / 3D(비스듬히) / 1인칭 ----------
// 학생용 소프트웨어 투영. WebGL 없이 동일한 경기 좌표와 방향을 사용한다.
function createLiteView(stage){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 canvas.className='cv3d';stage.insertBefore(canvas,stage.firstChild)
 let last=performance.now(),start=last,frames=0,sceneKey='',land=[],tiles=new Map(),pending=new Map(),busy=false
 function queueSprite(key,look,team,num){
   if(tiles.has(key)||pending.has(key)||!window.View3D)return
   pending.set(key,{look,team,num})
   if(!busy){busy=true;requestAnimationFrame(next)}
 }
 let api,off
 async function next(){
   if(!pending.size){busy=false;return}
   const [key,p]=pending.entries().next().value
   try{
     if(!api){off=document.createElement('canvas');api=await View3D.fitting(off,true)}
     api.show(p.look,p.team,p.num)
     const tile=document.createElement('canvas');tile.width=108;tile.height=144
     tile.getContext('2d').drawImage(off,76,52,328,440,0,0,108,144)
     if(tiles.size>=64)tiles.delete(tiles.keys().next().value)
     tiles.set(key,tile)
   }catch{tiles.set(key,null)}
   pending.delete(key);requestAnimationFrame(next)
 }
 const view={canvas,software:true,yaw:0,pitch:-.065,fps:0,size:{},quality:1,auto:true,
   show(on){canvas.style.display=on?'':'none'},
   forward(){return {x:Math.sin(this.yaw),y:-Math.cos(this.yaw)}},
   faceTo(x,y){if(x||y)this.yaw=Math.atan2(x,-y)},
   place(cv,w,h){
    if(w===this.size.w&&h===this.size.h)return
    this.size={w,h};let k=Math.min(1,[680,950,1280][this.quality]/w)
    canvas.width=Math.max(1,w*k);canvas.height=Math.max(1,h*k)
    Object.assign(canvas.style,{width:w+'px',height:h+'px',left:cv.offsetLeft+'px',top:cv.offsetTop+'px'})
   },
   render(d){
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now
    if(++frames&&now-start>1000){this.fps=Math.round(1000*frames/(now-start));start=now;frames=0}
    this.yaw+=(d.turn||0)*dt*2.4
    const {map,players}=d,{W,H,id}=map,w=canvas.width,h=canvas.height,me=players.find(p=>p.id===d.meId)
    const follow=d.follow&&me,fp=follow&&d.mode==='fps',far=!follow
    const f=fp?this.forward():{x:0,y:-1},F=h*.69
    const anchor=follow?me:{x:W/2,y:H/2},eye=fp?46+(me.lift||0):far?Math.max(H*1.26,W*h/w*1.14):445
    const back=fp?0:eye*.62,ox=anchor.x-f.x*back,oy=anchor.y-f.y*back
    const angle=fp?this.pitch:-Math.atan2(eye,back),co=Math.cos(angle),si=Math.sin(angle)
    function vector(x,y,z){
     let u=x-ox,v=y-oy,r=u*f.x+v*f.y
     return [-u*f.y+v*f.x,r*co+(z-eye)*si,(z-eye)*co-r*si]
    }
    function screen([x,z,y]){return [w/2+F*x/z,h/2-F*y/z]}
    function polygon(points,color){
     let vs=points.map(p=>vector(...p)),poly=[]
     for(let i=0;i<vs.length;i++){
      let a=vs[i],b=vs[(i+1)%vs.length]
      if(a[1]>=3)poly.push(a)
      if((a[1]>=3)!==(b[1]>=3)){let t=(3-a[1])/(b[1]-a[1]);poly.push([a[0]+(b[0]-a[0])*t,3,a[2]+(b[2]-a[2])*t])}
     }
     if(poly.length<3)return
     c.beginPath();for(let p of poly)c.lineTo(...screen(p));c.closePath();c.fillStyle=color;c.fill()
    }
    const indoor=['gym','school','volleyball'].includes(id)
    let sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,indoor?'#a9bacc':'#519ddd');sky.addColorStop(.55,indoor?'#f6ebdc':'#e0f4ff');sky.addColorStop(1,'#72875a');c.fillStyle=sky;c.fillRect(0,0,w,h)
    const key=id+W
    if(key!==sceneKey){
     land=[];sceneKey=key
     function rect(x,y,a,b,col){land.push([[[x,y,0],[x+a,y,0],[x+a,y+b,0],[x,y+b,0]],col])}
     rect(0,0,W,H,({playground:'#7ea953',volleyball:'#299092'})[id]||map.ground)
     for(let i=0;i<16;i+=2)rect(W*i/16,0,W/16,H,'#ffffff13')
     for(let o of map.deco){
      if(o.shape==='oval'){
       let ring=Array.from({length:64},(_,j)=>[o.x+o.rx*Math.cos(j*Math.PI/32),o.y+o.ry*Math.sin(j*Math.PI/32),0])
       if(id==='playground')land.push([ring,o===map.deco[0]?'#bc5945':'#79a84b'])
       ring.forEach((a,i)=>{let b=ring[(i+1)%64],inner=p=>[p[0]+(o.x-p[0])*.012,p[1]+(o.y-p[1])*.012,0];land.push([[a,b,inner(b),inner(a)],'#fff9dc'])})
      }else if(o.shape==='line')rect(o.x1,o.y1,o.x2-o.x1||3,o.y2-o.y1||3,'white')
      else if(o.color)rect(o.x,o.y,o.w,o.h,id==='volleyball'?'#ee995e':o.color)
      else{for(let k of [0,1]){rect(o.x,o.y+o.h*k,o.w,3,'white');rect(o.x+o.w*k,o.y,3,o.h,'white')}}
     }
     rect(0,0,map.zone,H,'#266aff38');rect(W-map.zone,0,map.zone,H,'#ed493639')
    }
    for(let l of land)polygon(...l)
    const floor=(x,y,a,b,col)=>polygon([[x,y,1],[a,y,1],[a,b,1],[x,b,1]],col)
    let z=d.state?.zone
    if(z){const red='#ef253767';floor(0,0,W,z.y0,red);floor(0,z.y1,W,H,red);floor(0,z.y0,z.x0,z.y1,red);floor(z.x1,z.y0,W,z.y1,red)}
    const obj=d.objective
    if(obj)for(const [i,p] of (obj.mode==='hill'?[obj.hill]:obj.bases||[]).entries()){
     if(!p)continue
     const r=obj.mode==='hill'?125:obj.mode==='flag'?80:100
     polygon(Array.from({length:32},(_,j)=>[p.x+r*Math.sin(j*Math.PI/16),p.y+r*Math.cos(j*Math.PI/16),1]),obj.mode==='hill'?'#ffd72c92':i?'#f63e5480':'#245eff80')
    }
    const edge=indoor?135:25
    for(let k of [0,1]){
     polygon([[0,H*k,0],[W,H*k,0],[W,H*k,edge],[0,H*k,edge]],indoor?'#ceb999':'#e4dbbc')
     polygon([[W*k,0,0],[W*k,H,0],[W*k,H,edge],[W*k,0,edge]],indoor?'#abd1ce':'#bcc3af')
    }
    const list=[]
    for(let o of [...map.obstacles,...(d.state?.walls||[])]){
      const x=o.x+(o.w||0)/2,y=o.y+(o.h||0)/2,r=o.r||0,a=r||o.w/2,b=r||o.h/2
      let depth=vector(x,y,0)[1]
      if(depth+Math.max(a,b)*1.5<0)continue
      list.push({depth,draw(){
       let X=x-a,Y=y-b,U=x+a,V=y+b,t=o.low?20:o.kind==='partition'?140:o.kind==='tree'?82:o.kind==='cone'?26:58
       let col=o.kind==='tree'?'#865735':o.color||'#b45131'
       const face=(x,y,u,v,color)=>polygon([[x,y,0],[u,v,0],[u,v,t],[x,y,t]],color)
       if(oy<Y)face(X,Y,U,Y,col);if(oy>V)face(X,V,U,V,col)
       if(ox<X||ox>U){let s=ox<X?X:U;face(s,Y,s,V,col);face(s,Y,s,V,'#13293d37')}
       if(t<eye)polygon([[X,Y,t],[U,Y,t],[U,V,t],[X,V,t]],o.low?'#f7e3bb':col)
       if(o.kind==='tree'&&fp&&depth>5){
        let [sx,sy]=screen(vector(x,y,122));c.fillStyle='#407c41';c.beginPath();c.arc(sx,sy,56*F/depth,0,7);c.fill()
       }
      }})
    }
    for(let p of players){
     if(fp&&p===me)continue
     const v=vector(p.x,p.y,p.lift||0),depth=v[1];if(depth<6)continue
     let [sx,sy]=screen(v),s=F/depth,ht=s*54
     if(sx< -ht||sx>w+ht)continue
     list.push({depth,draw(){
       const hidden=p.e==='hide'&&p.t!==d.myTeam,col=p.t?'#e54145':'#245ee0',look=d.looks[p.id],num=d.numbers[p.id]
       const key=JSON.stringify([look,p.t,num]);queueSprite(key,look,p.t,num)
       c.save();c.globalAlpha=hidden?.13:p.a?1:.4
       c.fillStyle=p===me?'#ffcc33':col;c.beginPath();c.ellipse(sx,sy,16*s,5*s,0,0,7);c.fill()
       if(tiles.get(key))c.drawImage(tiles.get(key),sx-ht*.375,sy-ht,ht*.75,ht)
       else Render.drawCharacter(c,sx,sy-14*s,look,{team:p.t,scale:s,num})
       if(!hidden){
        c.font='bold '+Math.min(16,Math.max(10,18*s))+'px sans-serif';c.textAlign='center'
        let label=p.n+(d.cards?.[p.id]?' '+Rules.cardName(d.cards[p.id]):''),tw=c.measureText(label).width+8
        c.fillStyle=col;c.fillRect(sx-tw/2,sy-ht-21,tw,19);c.fillStyle='white';c.fillText(label,sx,sy-ht-6)
        let card=d.heads?.[p.id]&&Render.cardImage(d.heads[p.id]);if(card?.width)c.drawImage(card,sx-15,sy-ht-65,30,42)
       }
       c.restore()
     }})
    }
    list.sort((a,b)=>b.depth-a.depth);for(let item of list)item.draw()
   }
 }
 return view
}

  const VIEW_NAMES = { '2d': '🗺️ 2D', tilt: '🧊 3D', fps: '👀 1인칭' };
  let viewMode = localStorage.getItem('tactics:view') || 'fps', v3 = null, v3Loading = false, fpsSync = true;
  if (!VIEW_NAMES[viewMode]) viewMode = '2d';
  const gfx=window.graphics10={mode:'loading',issue:'',fails:0}
  let strikes=0,healthySince=0
  function report(status){
    gfx.mode=status
    $('status10').textContent=({loading:'V10 그래픽 준비 중',retry:'3D 다시 불러오는 중',fps:'1인칭 준비 완료',tilt:'3D 준비 완료',flat:'2D 선택됨',lite:'경량 화면 사용 중',error:'2D로 전환됨'})[status]
    for(const id of ['retry10','recover10'])$(id).hidden=!['error','lite'].includes(status)
  }
  function note(issue){gfx.issue=issue;gfx.fails++;console.warn('Tactics V10.0.3',issue,gfx.fails)}
  window.addEventListener('texture10',()=>note('texture'))
  function release10(v){
    if(!v)return
    v.canvas.remove()
    v.renderer?.dispose()
    v.renderer?.forceContextLoss?.()
  }
  function setViewBtn(){
    $('viewBtn').textContent=(v3?.software&&viewMode!=='2d'?'경량 ':'')+VIEW_NAMES[viewMode]
    $('viewBtn').classList.toggle('on',viewMode!=='2d')
    if(!v3Loading){
      report(v3?.software?'lite':v3?(viewMode==='2d'?'flat':viewMode):'error')
      if(v3&&viewMode==='2d')gfx.mode='flat'
    }
  }
  async function prepare(manual=false){
    if(v3Loading)return
    v3Loading=true
    for(let i=0;i<3&&strikes<3&&(manual||params.get('view')!=='lite');i++){
      report(i||strikes?'retry':'loading')
      $('status10').textContent+=' · '+(i+1)+'/3'
      const host=document.createElement('div')
      let timer,expired=false
      try{
        const task=View3D.create(host,i||strikes||gfx.fails?Date.now():0)
        task.then(v=>{if(expired)release10(v)},()=>{})
        const v=await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),10000)})])
        clearTimeout(timer)
        const old=v3;v3=v
        release10(old);v.show(false);$('stage').prepend(v.canvas)
        v.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(v3===v)broken('context')},{once:true})
        healthySince=performance.now();fpsSync=true;v3Loading=false;setViewBtn();return
      }catch(e){
        expired=true;clearTimeout(timer)
        note(e.message==='timeout'?'timeout':/webgl/i.test(e.message)?'webgl':'load')
        if(i<2)await new Promise(r=>setTimeout(r,500*(i+1)))
      }
    }
    v3Loading=false
    if(!v3)try{v3=createLiteView($('stage'))}catch(e){note('render');viewMode='2d'}
    fpsSync=true;setViewBtn()
  }
  function broken(reason){
    note(reason)
    const old=v3;v3=null;release10(old)
    if(document.pointerLockElement)document.exitPointerLock()
    if(old?.software){viewMode='2d';setViewBtn();return}
    if(performance.now()-healthySince>30000)strikes=0
    strikes++;prepare()
  }
  $('retry10').onclick=$('recover10').onclick=function(){
    this.blur();if(v3Loading)return
    strikes=0;viewMode='fps';try{localStorage.setItem('tactics:view','fps')}catch{};prepare(true)
  }

  function setView(mode, quiet) {
    viewMode = mode; try{localStorage.setItem('tactics:view', mode)}catch{} setViewBtn();
    if (mode === 'fps') fpsSync = true;
    if(mode!=='2d'&&!v3)prepare()
    if (quiet) return;
    if(v3?.software&&mode!=='2d')return flash(VIEW_NAMES[mode]+' · 경량 화면')
    if (mode === 'fps') flash('👀 1인칭: 화면을 클릭하면 마우스로 둘러봐요 · 왼쪽 클릭 잡기 · 오른쪽 클릭 스킬');
    else flash(mode === 'tilt' ? '🧊 3D 화면' : '🗺️ 2D 화면');
  }
  $('qualityBtn').onclick=()=>{if(v3?.software)return flash('경량 모드 · 3D 복구 버튼으로 다시 시도하세요');if(!v3)return flash('3D 화면을 먼저 켜 주세요.');if(v3.auto){v3.auto=false;v3.quality=0}else if(v3.quality===2)v3.auto=true;else v3.quality++
    v3.size.w=0;$('qualityBtn').textContent='화질 '+(v3.auto?'자동':['절전','기본','선명'][v3.quality]);$('qualityBtn').blur()}
  $('viewBtn').onclick = () => { setView(viewMode === '2d' ? 'tilt' : viewMode === 'tilt' ? 'fps' : '2d'); $('viewBtn').blur(); };
  setViewBtn();
  prepare();
  // 1인칭으로 움직이는 중인지 (살아 있고 경기 중일 때만)
  function fpsActive() {
    const r = myRaw();
    return !room?.paused && viewMode === 'fps' && !!v3 && !!r && r.a && !!room && (room.phase === 'play' || room.phase === 'strategy');
  }
  function turnDir() {
    return (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0);
  }
  // 1인칭 마우스: 화면을 한 번 누르면 마우스로 둘러보기(포인터 잠금) → 왼쪽 클릭 잡기 · 오른쪽 클릭 스킬 · Esc 풀기
  // 마우스 잠금이 안 되는 기기: 왼쪽 클릭 잡기 · 오른쪽 클릭 스킬 · 왼쪽 버튼을 누른 채 끌면 돌아보기
  const sensitivityKey = 'tactics:mouseSensitivity';
  const savedSpeed = Number(localStorage.getItem(sensitivityKey));
  let mousePercent = savedSpeed >= 20 && savedSpeed <= 250 && savedSpeed % 10 === 0 ? savedSpeed : 100;
  let showSpeedUntil = 0;
  const mouseLocked = () => document.pointerLockElement === cv;
  let largeMap=false;let mouseDrag = null;
  cv.addEventListener('contextmenu', (e) => { if (viewMode === 'fps') e.preventDefault(); });
  cv.addEventListener('mousedown', (e) => {
    if (!fpsActive()) return;
    e.preventDefault();
    if (mouseLocked()) {
      if (e.button === 0) doAttack();
      else if (e.button === 2) doSkill();
      return;
    }
    if (e.button === 2) { doSkill(); return; }
    if (e.button !== 0) return;
    mouseDrag = { x: e.clientX, moved: 0 };
    try { const r = cv.requestPointerLock && cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* 잠금이 안 되면 끌어서 돌아보기 */ }
  });
  document.addEventListener('mousemove', (e) => {
    if (!v3) return;
    if(room?.paused)return; if (mouseLocked()) { v3.pitch=Math.max(-1.1,Math.min(1.1,v3.pitch-e.movementY * .0028 * (mousePercent / 100)));v3.yaw += e.movementX * 0.0035 * (mousePercent / 100); return; }
    if (mouseDrag && (e.buttons & 1)) {
      const dx = e.clientX - mouseDrag.x;
      v3.yaw += dx * 0.006 * (mousePercent / 100); mouseDrag.moved += Math.abs(dx); mouseDrag.x = e.clientX;
    }
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button !== 0 || !mouseDrag) return;
    const d = mouseDrag; mouseDrag = null;
    if (!mouseLocked() && d.moved < 6 && fpsActive()) doAttack(); // 잠금 없이 살짝 누른 것 = 잡기
  });
  // 터치: 화면을 끌어서 돌아보기
  let lookDrag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!fpsActive() || e.pointerType === 'mouse') return;
    lookDrag = { id: e.pointerId, x: e.clientX }; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id || !v3) return;
    v3.yaw += (e.clientX - lookDrag.x) * 0.006; lookDrag.x = e.clientX;
  });
  const lookEnd = (e) => { if (lookDrag && e.pointerId === lookDrag.id) lookDrag = null; };
  cv.addEventListener('pointerup', lookEnd); cv.addEventListener('pointercancel', lookEnd);

  function frame3d(map, players, mine, looks, types, follow) {
    const { dpr, w, h } = view;
    const playing = room.phase === 'play' || room.phase === 'strategy';
    if(mine&&mine.id!==me.id&&follow)v3.faceTo(mine.fx,mine.fy);if (fpsSync && mine && mine.a && playing) { v3.faceTo(mine.fx, mine.fy); fpsSync = false; }
    if (mouseLocked() && !fpsActive()) document.exitPointerLock(); // 아웃되거나 경기가 끝나면 마우스를 풀어 줌
    if (!playing) fpsSync = true;
    const cards = {};
    if (reveal) Object.assign(cards, reveal);
    if (playing) trackExits(players);
    const shown = playing ? players.filter(p => p.a) : players;
    v3.place(cv, w, h);
    v3.render({ objective:playing?play9.objective:null,numbers:Object.fromEntries(room.players.map((p,i)=>[p.id,i])),map, players: shown, meId: follow?mine.id:me.id, myTeam: me.team, looks, types, cards, heads: playing ? headCards() : null,
      state: playing ? state : null, mode: viewMode, follow, turn: fpsActive() ? turnDir() : 0 });

    showJump(mine);
    // 위에 덮는 2D 그림: 미니맵 · 체력 · 안내
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (follow && mine.id===me.id) {
      const mw = Math.min(largeMap?360:180,w*(largeMap?.62:.32)), mx = w - mw - 12, my = 12;
      const enemies = !!(state && state.rv);
      const track = mine && mine.e === 'track' ? nearestEnemies(players, mine, 3) : null;
      const label = track ? '🔍 추적 중' : enemies ? (state.zone ? '📡 상대 위치 보임' : '📡 레이더') : '';
      Render.drawMinimap(ctx, map, mx, my, mw, players, me.id, me.team, { enemies, track, zone: state && state.zone, label });
      // 내가 보는 방향 화살표
      const sc = mw / map.W, px = mx + mine.x * sc, py = my + mine.y * sc;
      const f = viewMode === 'fps' ? v3.forward() : { x: mine.fx, y: mine.fy };
      ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + f.x * 14, py + f.y * 14); ctx.stroke();
      // 체력 막대 (화면 아래 가운데)
      skillDial(mine,view)
        if (mine.a && typeof mine.st === 'number') {
        const bw = Math.min(220, w * 0.4), bx = w / 2 - bw / 2, by = h - 26;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 14);
        const blink = mine.tr && Math.floor(Date.now() / 250) % 2;
        ctx.fillStyle = mine.tr ? (blink ? '#ff5252' : '#b71c1c') : mine.st > 50 ? '#4caf50' : mine.st > 25 ? '#ffc107' : '#ff7043';
        ctx.fillRect(bx, by, bw * Math.max(0, Math.min(100, mine.st)) / 100, 10);
      }
      if (viewMode==='fps'&&mine.a&&mine.id===me.id){
        const adjusting = performance.now() < showSpeedUntil;
        const tip = adjusting ? '마우스 감도  ' + mousePercent + '%    [ 낮추기  ·  ] 높이기' : mine.tr ? '지침 · 체력 '+mine.st+'% · 30%까지 걷기' : mouseLocked() ? '🖱️ 왼쪽 클릭 잡기 · 오른쪽 클릭 스킬 · Esc 마우스 풀기' : '🖱️ 화면을 클릭하면 마우스로 둘러봐요 · 왼쪽 클릭 잡기 · 오른쪽 클릭 스킬';
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(tip).width + 20;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, h - 58, tw, 24, 10); ctx.fill();
        ctx.fillStyle = adjusting ? '#73ffcd' : mouseLocked() ? '#e0e0e0' : '#ffd54f'; ctx.fillText(tip, w / 2, h - 46);
      }
      if (viewMode === 'fps' && mine.a) { // 가운데 조준점
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w / 2 - 8, h / 2); ctx.lineTo(w / 2 + 8, h / 2); ctx.moveTo(w / 2, h / 2 - 8); ctx.lineTo(w / 2, h / 2 + 8); ctx.stroke();
      }
    }
    // 오른쪽 아래: 화면 모드 · 초당 그림 수 (느린지 확인용)
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(8, h - 24, 118, 18);
    ctx.fillStyle = v3.fps >= 40 ? '#a5d6a7' : v3.fps >= 25 ? '#ffe082' : '#ff8a80';
    if (viewMode === 'fps' && w > 540) {
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(130, h - 24, 130, 18);
      ctx.fillStyle = '#fff'; ctx.fillText('[ ]  감도 ' + mousePercent + '%', 138, h - 11);
      ctx.fillStyle = v3.fps >= 40 ? '#a5d6a7' : v3.fps >= 25 ? '#ffe082' : '#ff8a80';
    }
    ctx.fillText(VIEW_NAMES[viewMode] + ' · ' + v3.fps + 'fps', 13, h - 11);
    drawWarnings(mine, w, h, dpr);
  }

  function nearestEnemies(players, mine, n) {
    const list = players.filter(p => p.a && p.t !== me.team && p.e !== 'hide')
      .sort((a, b) => Math.hypot(a.x - mine.x, a.y - mine.y) - Math.hypot(b.x - mine.x, b.y - mine.y));
    return new Set(list.slice(0, n).map(p => p.id));
  }

  // 화면 위쪽 안내: 경기장이 좁아지기 시작함 / 빨간 구역에 있음
  let zoneSeenAt = 0;
  function drawWarnings(mine, w, h, dpr) {
    if (!state || room.phase !== 'play') { zoneSeenAt = 0; return; }
    const now = performance.now();
    if (state.zone && !zoneSeenAt) zoneSeenAt = now;
    let text = null, color = '#ff5252';
    if (mine && mine.a && mine.ou > 0) text = `⚠️ 빨간 구역이에요! ${mine.ou}초 안에 안으로 들어가세요`;
    else if (zoneSeenAt && now - zoneSeenAt < 4000) text = '🔴 경기장이 좁아지고 있어요! 빨간 구역 밖으로 나가지 마세요';
    if(!text&&me.team!==SPEC&&mine?.a&&me.alive){
      const king=state.players.find(p=>p.t===me.team&&p.a&&teamCards[p.id]?.type==='king')
      if(king&&state.players.some(p=>p.a&&p.t!==me.team&&p.e!=='hide'&&Math.hypot(p.x-king.x,p.y-king.y)<95)){text='우리 팀 왕 근처에 상대가 있어요!';color='#ffce68'}
    }
    if (!text) return;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '900 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fit = Math.min(20, Math.floor(20 * (w - 50) / ctx.measureText(text).width)); // 좁은 화면에서는 글자를 줄임
    ctx.font = `900 ${Math.max(11, fit)}px sans-serif`;
    const tw = ctx.measureText(text).width + 30, y = h - 120;
    ctx.fillStyle = 'rgba(20,10,10,.85)'; ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, y - 20, tw, 40, 12); ctx.fill();
    ctx.fillStyle = Math.floor(now / 300) % 2 ? color : '#fff'; ctx.fillText(text, w / 2, y);
    ctx.restore();
  }

  // ---------- 내 캐릭터 바로 움직이기 ----------
  // 키를 누르면 서버 답을 기다리지 않고 내 화면에서 먼저 움직이고, 서버 위치와 차이가 나면 조금씩 맞춤
  let pred = null, predT = 0, localJump = null;
  const predHist = []; // [시각, x, y] – 내 화면에서 내가 있던 자리
  let rtt = 150;       // 서버까지 갔다 오는 시간(ms)
  setInterval(() => {
    if (!socket.connected) return;
    const t0 = performance.now();
    socket.emit('ping2', () => { rtt = rtt * 0.7 + (performance.now() - t0) * 0.3; });
  }, 2000);
  // 점검용: 개발자 도구에서 내 화면 위치·서버 위치·왕복 시간을 볼 수 있음
  window.__tactics = { pred: () => pred && { x: pred.x, y: pred.y }, raw: () => myRaw(), rtt: () => rtt, view: () => viewMode, fps: () => (v3 ? v3.fps : 0), yaw: () => (v3 ? v3.yaw : 0) };
  function arenaObstacles(map) {
    const walls = (state && state.walls) || [];
    return walls.length ? map.obstacles.concat(walls.map(w => ({ shape: 'rect', x: w.x, y: w.y, w: w.w, h: w.h }))) : map.obstacles;
  }
  function startLocalJump(raw, superJ) {
    if (!pred || !raw || !raw.a || room.phase !== 'play' || localJump) return;
    const A = Abilities.get(raw.ty);
    const v = inputVec(), len = Math.hypot(v.x, v.y);
    const dx = len > 0.05 ? v.x / len : pred.fx, dy = len > 0.05 ? v.y / len : pred.fy;
    const time = superJ ? Abilities.SUPER_JUMP.time : Abilities.JUMP_TIME;
    const dist = A.jump * (superJ ? Abilities.SUPER_JUMP.dist : 1);
    localJump = { dx, dy, v: dist / time, end: performance.now() + time * 1000, superJ };
  }
  function predictMe(raw, map, players) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - predT) / 1000); predT = now;
    if (room.phase !== 'play' || !raw.a || !pred) {
      pred = { x: raw.x, y: raw.y, fx: raw.fx, fy: raw.fy };
      predHist.length = 0; localJump = null; stateNew = false;
      return pred;
    }
    const A = Abilities.get(raw.ty);
    const body = { x: pred.x, y: pred.y, r: A.radius };
    const obs = arenaObstacles(map);
    let jumping = false;
    if (localJump) {
      body.x += localJump.dx * localJump.v * dt; body.y += localJump.dy * localJump.v * dt;
      Physics.pushOut(body, obs, map.W, map.H, localJump.superJ ? 'all' : 'low');
      jumping = true;
      if (now >= localJump.end && (!Physics.overlaps(body, obs, !localJump.superJ) || now > localJump.end + (localJump.superJ ? 500 : 300))) {
        localJump = null; Physics.pushOut(body, obs, map.W, map.H);
      }
    } else { // Continue ground movement while the server confirms landing.
      const v = inputVec(), len = Math.hypot(v.x, v.y);
      if (len > 0.05) {
        const speed = Physics.speedOf(A, { running: v.run && !raw.tr, tired: raw.tr, dash: raw.e === 'dash', outside: Physics.outsideZone(body, state.zone) });
        const k = Math.min(1, len) / len;
        body.x += v.x * k * speed * dt; body.y += v.y * k * speed * dt;
        pred.fx = v.x / len; pred.fy = v.y / len;
        Physics.pushOut(body, obs, map.W, map.H);
      }
    }
    const fromX=pred.x,fromY=pred.y
    pred.x = body.x; pred.y = body.y;
    predHist.push([now, pred.x, pred.y]);
    while (predHist.length && predHist[0][0] < now - 1500) predHist.shift();
    // 새 서버 위치가 오면: 그 위치는 (왕복 시간만큼) 예전의 내 화면 위치와 비교해야 함
    if (stateNew && !jumping && !raw.j) {
      stateNew = false;
      const lag = rtt + 50;
      let old = null;
      for (let i = predHist.length - 1; i >= 0; i--) if (predHist[i][0] <= now - lag) { old = predHist[i]; break; }
      if (old) {
        const ex = raw.x - old[1], ey = raw.y - old[2], err = Math.hypot(ex, ey);
        if (err > 140) { pred.x = raw.x; pred.y = raw.y; predHist.length = 0; } // 너무 많이 어긋나면 바로 맞춤
        else if (err > 2) {
          const c = 0.25;
          pred.x += ex * c; pred.y += ey * c;
          for (const hh of predHist) { hh[1] += ex * c; hh[2] += ey * c; }
        }
      }
    }
    if(room.settings.bodyBlock){
      const self={x:pred.x,y:pred.y,r:A.radius,fromX,fromY}
      for(let pass=0;pass<3;pass++){
        let moved=false
        for(const other of players){
          if(other.id===raw.id||!other.a||other.t===2)continue
          const hit=Physics.contact(self,{x:other.x,y:other.y,r:Abilities.get(other.ty).radius})
          if(!hit||hit.overlap<.001)continue
          self.x-=hit.nx*hit.overlap;self.y-=hit.ny*hit.overlap
          Physics.pushOut(self,obs,map.W,map.H,jumping||raw.j?(localJump?.superJ?'all':'low'):undefined)
          moved=true
        }
        if(!moved)break
      }
      pred.x=self.x;pred.y=self.y
      const last=predHist[predHist.length-1]
      if(last){last[1]=pred.x;last[2]=pred.y}
    }
    return { x: pred.x, y: pred.y, fx: pred.fx, fy: pred.fy, j: jumping };
  }
  requestAnimationFrame(frame);

  // ---------- 조작 ----------
  // 이동: W·A·S·D 또는 방향키 · 달리기: Shift · 점프: 스페이스바 · 잡기: J · 스킬: K
  const keys = new Set();
  let joyVec = { x: 0, y: 0 }, runBtn = false;
  const typing=()=>!!document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select');
  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE'];
  const myRaw = () => (state && me ? state.players.find(p => p.id === me.id) : null);
  function doJump() { if(room?.paused||!socket.connected)return;
    const raw = myRaw();
    if (raw && raw.a && !raw.j && raw.jc <= 0 && raw.st / 100 * Abilities.get(raw.ty).stamina >= Abilities.JUMP_COST) startLocalJump(raw, false);
    socket.emit('student:jump');
  }
  const catchBar=document.createElement('div')
  catchBar.className='catch-progress';catchBar.hidden=true
  $('game').append(catchBar)
  let waitAnimation
  function catchWait(ms){
    waitAnimation?.cancel()
    catchBar.hidden=false
    waitAnimation=catchBar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:ms})
    waitAnimation.onfinish=()=>catchBar.hidden=true
  }
  socket.on('catchWait',catchWait)
  function doAttack() { if(room?.paused||!socket.connected||room?.phase!=='play')return;
    const mine=myRaw()
    if(!mine?.a||!me.card||!Rules.canAttack(me.card))return
    if(mine.s&&room.settings.fair){flash('보호 시간에는 잡을 수 없어요');return}
    if(mine.j||localJump){flash('착지 후 잡을 수 있어요');return}
    catchBar.animate([{boxShadow:'0 0 14px 5px #fff'},{boxShadow:'0 0 0 transparent'}],160)
    if(catchBar.hidden)catchWait(Physics.ATTACK_COOLDOWN)
    // 내 화면 속 내 위치와, 상대가 내 화면에 늦게 보이는 시간을 같이 보냄 (서버가 판정할 때 참고)
    socket.emit('student:attack', pred ? { x: Math.round(pred.x), y: Math.round(pred.y), lag: Math.round(rtt / 2 + 70) } : null);
  }
  function doSkill() { if(room?.paused||!socket.connected)return;
    const raw = myRaw();
    if (raw && raw.a && raw.kc === 0 && !raw.j && raw.ty === 'jumper') startLocalJump(raw, true);
    socket.emit('student:skill');
  }
  window.addEventListener('keydown', (e) => {
    if (typing() || !joined || editing || room?.paused) return;
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
      if (!fpsActive() || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      e.preventDefault();
      if (e.repeat) return;
      mousePercent = Math.max(20, Math.min(250, mousePercent + (e.code === 'BracketLeft' ? -10 : 10)));
      showSpeedUntil = performance.now() + 1600;
      try { localStorage.setItem(sensitivityKey, String(mousePercent)); } catch {}
      return;
    }
      if(e.code==='KeyM'&&!e.repeat){largeMap=!largeMap;return}
      if(e.code==='KeyC'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){$('card').click();return}
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) doJump(); return; }
    if (e.code === 'KeyJ') { e.preventDefault(); if (!e.repeat) doAttack(); return; }
    if (e.code === 'KeyK') { e.preventDefault(); if (!e.repeat) doSkill(); return; }
    if (e.code === 'KeyV') { e.preventDefault(); if (!e.repeat) $('viewBtn').click(); return; }
    if (MOVE_KEYS.includes(e.code)) { e.preventDefault(); keys.add(e.code); sendInput(); }
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); sendInput(); });
  window.addEventListener('blur', () => { keys.clear(); runBtn = false; sendInput(); });

  function inputVec() {
    const fp = fpsActive(); // 1인칭: ←/→는 몸을 돌리고, 움직임은 내가 보는 방향 기준
    let x = 0, y = 0;
    if (keys.has('KeyA') || (!fp && keys.has('ArrowLeft'))) x -= 1;
    if (keys.has('KeyD') || (!fp && keys.has('ArrowRight'))) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runBtn;
    let v = { x: joyVec.x, y: joyVec.y };
    if (x || y) { const l = Math.hypot(x, y); v = { x: x / l, y: y / l }; }
    if (fp && (v.x || v.y)) {
      const f = v3.forward(); // 앞 = f, 오른쪽 = (-f.y, f.x)
      v = { x: f.x * -v.y - f.y * v.x, y: f.y * -v.y + f.x * v.x };
    }
    return { x: v.x, y: v.y, run };
  }
  // 키를 누르거나 뗄 때 바로 보내고, 조이스틱용으로 0.05초마다도 확인
  let lastSent = '';
  function sendInput() {
    if (!joined || !socket.connected || room?.paused) return;
    const v = inputVec();
    const key = v.x.toFixed(2) + ',' + v.y.toFixed(2) + ',' + v.run;
    if (key !== lastSent) { socket.emit('student:input', v); lastSent = key; }
  }
  setInterval(sendInput, 50);

  // 터치 기기: 가상 조이스틱 + 달리기·점프·잡기 버튼
  const touch = 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches;
  $('cardHint').innerHTML = (touch
    ? '카드를 누르면 보이고, 다시 누르면 가려져요.<br>왼쪽 원: 이동 · 달리기 버튼(누르고 있기) · 점프 · 잡기<br>키보드: '
    : '카드를 누르면 보이고/가려져요.<br>') +
    '<b>이동</b> W·A·S·D(또는 방향키) · <b>달리기</b> Shift · <b>점프</b> 스페이스바 · <b>잡기</b> J · <b>스킬</b> K · <b>화면</b> V · 카드 C · 미니맵 M · 마우스 감도 [ / ]';
  const joy = $('joy'), knob = $('knob');
  let joyId = null;
  function joyMove(e) {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec = d < 8 ? { x: 0, y: 0 } : { x: dx / max, y: dy / max };
  }
  joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; joyVec = { x: 0, y: 0 }; knob.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  $('atk').addEventListener('pointerdown', (e) => { e.preventDefault(); doAttack(); });
  $('jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });
  $('skillBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); doSkill(); });
  const rb = $('runBtn');
  rb.addEventListener('pointerdown', (e) => { e.preventDefault(); rb.setPointerCapture(e.pointerId); runBtn = true; rb.classList.add('on'); });
  const runEnd = () => { runBtn = false; rb.classList.remove('on'); };
  rb.addEventListener('pointerup', runEnd); rb.addEventListener('pointercancel', runEnd);
  // ---------- 채팅 ----------
  function sendChat() {
    const t = $('chatIn').value.trim();
    if (!t) return;
    socket.emit('chat', t); $('chatIn').value = '';
  }
  $('chatBtn').onclick = sendChat;
  $('chatIn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChat();
    if (e.key === 'Escape') $('chatIn').blur();
  });
})();
