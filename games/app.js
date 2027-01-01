// 화면: 첫 화면 → 게임 고른 화면(배우기 / 게임하기) → 배우기 · 시작 · 두는 화면
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const main = $('#main'), dlg = $('#dlg'), toastEl = $('#toast');

  const REASON = {
    chess: { mate: '체크메이트! 킹이 도망갈 곳이 없어요', stalemate: '체크는 아닌데 둘 수가 없어요(스테일메이트)', fifty: '50수 동안 잡거나 폰을 움직이지 않았어요', repeat: '같은 모양이 세 번 나왔어요', material: '남은 말로는 이길 수 없어요' },
    janggi: { mate: '외통! 궁이 도망갈 곳이 없어요', bikjang: '빅장을 풀지 않았어요', calm: '100수 동안 잡은 말이 없어요', repeat: '같은 모양이 세 번 나왔어요', material: '공격할 말이 남지 않았어요' },
    omok: { five: '다섯 알을 이었어요', full: '더 둘 자리가 없어요' },
  };
  const GAMES = {
    janggi: {
      name: '장기', desc: '초나라와 한나라의 싸움', sides: ['초', '한'], colors: ['#12694a', '#b3231b'],
      make: o => new Janggi(o.form[0], o.form[1]),
      rules: `<h3>이기는 법</h3><p>상대 궁이 도망갈 곳이 없게 만들면(외통) 이겨요. 초(초록)가 먼저 둬요.</p>
        <h3>움직이는 법</h3><ul>${Learn.HANJA[0].slice(1).map(([c, h], i) => `<li><b>${c}</b> ${h}: ${Learn.INFO.janggi[i + 1][1]}</li>`).join('')}
        <li>궁성의 대각선 줄은 車, 包, 卒, 兵도 다닐 수 있어요.</li></ul>
        <h3>여기에서 정한 규칙</h3><ul>
        <li><b>한 수 쉬기</b>: 장군을 받은 때가 아니면 쉴 수 있어요.</li>
        <li><b>빅장</b>: 두 궁이 사이에 아무것도 없이 마주 보면 빅장이에요. 상대가 바로 다음 수에 풀지 않으면 비겨요.</li>
        <li>같은 모양이 세 번 나오거나, 둘이 합쳐 100수 동안 잡은 말이 없으면 비겨요.</li>
        <li>점수(차 13, 포 7, 마 5, 상·사 3, 졸·병 2, 한은 덤 1.5)는 보기만 하고 승패에는 쓰지 않아요.</li>
        <li>마·상 차림은 각자 자기 자리에서 본 왼쪽부터예요.</li></ul>`,
    },
    chess: {
      name: '체스', desc: '킹을 지키는 서양 장기', sides: ['백', '흑'], colors: ['#fbf3dc', '#333b55'],
      make: () => new Chess(),
      rules: `<h3>이기는 법</h3><p>상대 킹이 도망갈 곳이 없게 만들면(체크메이트) 이겨요. 백(하양)이 먼저 둬요.</p>
        <h3>움직이는 법</h3><ul>${Learn.INFO.chess.slice(1).map(a => `<li><b>${a[0]}</b>: ${a[1]}</li>`).join('')}</ul>
        <h3>특별한 수</h3><ul>
        <li><b>캐슬링</b>: 킹과 룩이 한 번도 안 움직였고 사이가 비었으면 킹을 두 칸 옮겨요. 체크일 때나 공격받는 칸을 지날 때는 안 돼요.</li>
        <li><b>앙파상</b>: 상대 폰이 두 칸 나와 내 폰 옆에 서면, 바로 다음 차례에만 대각선으로 잡아요.</li>
        <li><b>승진</b>: 폰이 끝줄에 닿으면 퀸, 룩, 비숍, 나이트 가운데 하나로 바뀌어요.</li></ul>
        <h3>비기는 때</h3><ul><li>체크가 아닌데 둘 수가 없을 때(스테일메이트)</li><li>같은 모양이 세 번 나올 때</li>
        <li>각자 50수 동안 잡거나 폰을 움직이지 않을 때</li><li>남은 말로 이길 수 없을 때</li></ul>`,
    },
    omok: {
      name: '오목', desc: '다섯 알을 먼저 이으면 승리', sides: ['흑', '백'], colors: ['#1b1f2a', '#ffffff'],
      make: o => new Omok(o.rule33),
      rules: `<h3>이기는 법</h3><p>가로, 세로, 대각선으로 다섯 알을 먼저 이으면 이겨요. 여섯 알 이상도 이긴 것으로 해요. 흑(검정)이 먼저 둬요.</p>
        <h3>3·3 금지</h3><ul>
        <li><b>열린 셋</b>은 한 알을 더 놓으면 양쪽이 빈 네 알이 되는 모양이에요. 한 칸 띄운 셋도 들어가요.</li>
        <li>열린 셋을 한 번에 두 줄 만드는 자리에는 못 놓아요. 흑과 백 모두 같아요. 빨간 ×로 보여 줘요.</li>
        <li>그 자리에서 다섯 알이 되면 놓을 수 있어요.</li>
        <li>네 알 두 줄(4·4), 네 알과 세 알(4·3)은 놓을 수 있어요.</li>
        <li>게임을 시작할 때 이 규칙을 끌 수 있어요.</li></ul>
        <h3>비기는 때</h3><p>판이 다 차면 비겨요.</p>`,
    },
  };

  /* ---------- 저장: 이름은 모두 games- 로 시작. 막혀 있으면 기억만 해 둔다 ---------- */
  const mem = {};
  const store = {
    get(k) { try { const v = localStorage.getItem('games-' + k); return v === null ? mem[k] || null : JSON.parse(v); } catch (e) { return mem[k] || null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem('games-' + k, JSON.stringify(v)); } catch (e) { /* 저장이 막힌 브라우저 */ } },
  };
  const normal = o => ({ mode: 'com', level: 'easy', me: 0, form: [0, 0], rule33: true, hangul: false, ...o });
  const learned = g => ({ at: 0, done: [], ...store.get('learn-' + g) });

  /* ---------- 소리: 파일 없이 그 자리에서 만든다. 게임마다 놓는 소리가 다르다 ---------- */
  const sound = (() => {
    // 부딪는 소리: [떨림(Hz), 크기, 잦아드는 시간(초)] 여러 개에 짧은 잡음을 섞는다
    const HIT = {
      janggi: { m: [[410, 0.8, 0.045], [930, 0.7, 0.03], [1720, 0.45, 0.018], [2900, 0.2, 0.008]], n: [0.5, 0.005] },   // 나무 말이 나무 판에 딱
      chess: { m: [[290, 0.9, 0.05], [610, 0.7, 0.035], [1150, 0.3, 0.018]], n: [0.22, 0.009] },                        // 바닥에 천을 댄 말이 톡
      omok: { m: [[520, 0.35, 0.04], [1480, 0.6, 0.022], [2650, 0.6, 0.014], [4300, 0.35, 0.007]], n: [0.55, 0.003] },   // 단단한 돌이 탁
    };
    // 가락: [음(Hz), 시작(초), 길이(초)]
    const TUNE = {
      check: [[880, 0, 0.16], [1175, 0.11, 0.3]], good: [[784, 0, 0.16], [1047, 0.1, 0.35]], no: [[247, 0, 0.13], [208, 0.12, 0.2]],
      win: [[523, 0, 0.18], [659, 0.13, 0.18], [784, 0.26, 0.18], [1047, 0.39, 0.6]], lose: [[440, 0, 0.25], [370, 0.2, 0.25], [330, 0.4, 0.5]], draw: [[523, 0, 0.25], [523, 0.22, 0.45]],
    };
    const made = {}, log = [];
    let ctx = null, out = null, on = store.get('sound') !== false;
    function wake() {                                  // 브라우저는 한 번 누른 뒤에만 소리를 내 준다
      if (!on) return null;
      try {
        if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch (e) { ctx = null; }
      return ctx;
    }
    function wave(name) {
      if (made[name]) return made[name];
      const R = ctx.sampleRate, hit = HIT[name], tune = TUNE[name];
      const a = new Float32Array(Math.ceil(R * (hit ? 0.35 : Math.max(...tune.map(t => t[1] + t[2])) + 0.05)));
      if (hit) for (let i = 0; i < a.length; i++) {
        const t = i / R; let s = (Math.random() * 2 - 1) * hit.n[0] * Math.exp(-t / hit.n[1]);
        for (const [f, v, d] of hit.m) s += v * Math.sin(6.2832 * f * t) * Math.exp(-t / d);
        a[i] = s * Math.min(1, t * 2500);
      } else for (const [f, from, len] of tune) for (let i = 0, k = Math.round(from * R), n = Math.round(len * R); i < n; i++) {
        const t = i / R; a[k + i] += (Math.sin(6.2832 * f * t) + 0.3 * Math.sin(12.5664 * f * t)) * Math.min(1, t * 150) * Math.exp(-3 * t / len) * Math.min(1, (n - i) / R * 100);
      }
      let top = 0; for (const s of a) top = Math.max(top, Math.abs(s));
      for (let i = 0; i < a.length; i++) a[i] /= top;
      const b = ctx.createBuffer(1, a.length, R); b.getChannelData(0).set(a);
      return made[name] = b;
    }
    function play(name, ms, vol, rate) {
      const c = wake(); if (!c) return;
      const t0 = performance.now(), run = () => {
        const late = performance.now() - t0; if (late > 700 || !on) return;       // 늦게 깨어났으면 지난 소리는 버린다
        const s = c.createBufferSource(), g = c.createGain();
        s.buffer = wave(name); s.playbackRate.value = rate || 1; g.gain.value = vol;
        s.connect(g); g.connect(out); s.start(c.currentTime + Math.max(0, (ms || 0) - late) / 1000); log.push(name);
      };
      if (c.state === 'running') run(); else c.resume().then(run, () => {});
    }
    for (const ev of ['pointerup', 'click', 'keydown']) addEventListener(ev, wake, true);
    const btn = $('#sndBtn'), label = () => { btn.textContent = on ? '소리 켜짐' : '소리 꺼짐'; btn.setAttribute('aria-pressed', on); };
    btn.onclick = () => { on = !on; store.set('sound', on); label(); if (on) play('janggi', 0, 0.7); };
    label();
    return {
      log, wave: n => wake() && wave(n),
      tune: (name, ms) => play(name, ms, 0.35),
      // 말이 판에 닿는 때에 맞추어 낸다. 잡을 때는 두 번 부딪는다
      put(g, to, cap) {
        const it = b3 && b3.items.find(t => t.i === to), ms = b3 ? it && it.a ? it.a.ms : 0 : 220, r = 0.96 + Math.random() * 0.08;
        play(g, ms, 0.7, r); if (cap) play(g, ms + 75, 0.85, r * 0.8);
        return ms + (cap ? 75 : 0);
      },
    };
  })();

  // 저장된 판을 규칙대로 다시 두어 되살린다. 어긋난 수가 있으면 거기서 멈춘다.
  function revive(g) {
    const d = store.get('save-' + g);
    if (!d || !Array.isArray(d.moves) || !d.moves.length || !d.opts) return null;
    try {
      const opts = normal(d.opts), pos = GAMES[g].make(opts), moves = [];
      for (const m of d.moves) { if (pos.status().over || !pos.legal().includes(m)) break; pos.play(m); moves.push(m); }
      return moves.length ? { g, opts, pos, moves, over: pos.status().over } : null;
    } catch (e) { return null; }
  }
  const save = () => store.set('save-' + cur.g, { opts: cur.opts, moves: cur.moves });

  /* ---------- 공통 ---------- */
  let cur = null, view = { s: 'home' }, token = 0, thinking = false, toastT = 0;
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2400); }
  function ask(title, html, buttons, cls) {          // buttons: [[글자, 할 일, 강조]]
    dlg.innerHTML = `<h2 id="dlgTitle">${title}</h2>${html}<div class="dbtns ${cls || ''}"></div>`;
    for (const [label, fn, hot] of buttons) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn' + (hot ? ' go' : ''); b.innerHTML = label;
      b.onclick = () => { dlg.close(); if (fn) fn(); };
      dlg.querySelector('.dbtns').append(b);
    }
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const pickPromo = (pos, ms, side, fn) => ask('무엇으로 바꿀까요?', '', ms.map(m => [Boards.chess.man(pos.promo(m), side) + Chess.NAMES[pos.promo(m)], () => fn(m)]), 'promo');
  const rules = g => ask(GAMES[g].name + ' 규칙', GAMES[g].rules, [['닫기', null, 1]]);

  /* ---------- 판 놓기: 입체 판이 되면 입체, 안 되면 평면 ---------- */
  let b3 = null;
  function solid() {
    if (b3 === null) { try { b3 = new Board3D(); b3.onLost = () => { b3 = false; if (stage) { toast('평면 판으로 바꿨어요'); show(view); } }; } catch (e) { b3 = false; } }
    return b3;
  }
  let stage = null;                                   // { g, el, keys, pos, v, tap }
  function mount(g, tap) {
    const el = $('#stage'), t3 = solid();
    stage = { g, el, tap, pos: null, v: null, cursor: -1, focus: false };
    if (t3) {
      el.innerHTML = `<div class="keys" role="group" aria-label="${GAMES[g].name}판. 화살표로 옮기고 엔터로 눌러요"></div>
        <div class="tools"><button type="button" class="btn sq" data-v="in" aria-label="크게 보기">＋</button><button type="button" class="btn sq" data-v="out" aria-label="작게 보기">－</button>
        <button type="button" class="btn" data-v="home">처음 위치로</button><button type="button" class="btn" data-v="flat" aria-pressed="${t3.flat}">평면 보기</button></div>`;
      el.prepend(t3.canvas);
      t3.game = null; t3.goal = null; Object.assign(t3.cam, t3.home(g)); t3.canvas.style.aspectRatio = 1 / Board3D.SLAB[g].asp;
      t3.onTap = i => { stage.focus = false; tap(i); };
      stage.keys = el.querySelector('.keys');
      el.querySelector('.tools').onclick = e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        ({ in: () => t3.zoomBy(1.35), out: () => t3.zoomBy(1 / 1.35), home: () => t3.reset(), flat: () => { t3.setFlat(!t3.flat); b.setAttribute('aria-pressed', t3.flat); } })[b.dataset.v]();
      };
      stage.keys.onfocusin = e => { const i = +e.target.dataset.i; if (e.target.matches(':focus-visible')) { stage.focus = true; stage.cursor = i; paint(); } };
      stage.keys.onfocusout = () => { if (stage && stage.focus) { stage.focus = false; requestAnimationFrame(() => stage && stage.keys && !stage.keys.contains(document.activeElement) && paint()); } };
    }
    el.onkeydown = e => {
      const t = e.target.closest('[data-i]'); if (!t) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return tap(+t.dataset.i); }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
      e.preventDefault();
      const B = Boards[g], f = stage.v.flip, [c, r] = B.where(+t.dataset.i, f);
      stage.cursor = B.at(Math.min(B.cols - 1, Math.max(0, c + d[0])), Math.min(B.rows - 1, Math.max(0, r + d[1])), f);
      t.tabIndex = -1;
      const n = el.querySelector(`[data-i="${stage.cursor}"]`); n.setAttribute('tabindex', 0); n.focus();
    };
    if (!t3) el.onclick = e => { const t = e.target.closest('[data-i]'); if (t) tap(+t.dataset.i); };
    else el.onclick = e => { const t = e.target.closest('.keys [data-i]'); if (t) tap(+t.dataset.i); };
  }
  function paint(pos = stage.pos, v = stage.v) {
    const { g, el } = stage, B = Boards[g];
    stage.pos = pos; stage.v = v;
    if (stage.cursor < 0) stage.cursor = g === 'omok' ? 112 : B.at(4, B.rows - 1, v.flip);
    Object.assign(v, { hit: true, cursor: stage.cursor, focus: stage.focus });
    if (stage.keys) {
      b3.set(g, pos, v);
      if (!stage.keys.firstChild) for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = B.at(c, r, v.flip); stage.keys.append(b); }
      for (const b of stage.keys.children) {
        const i = +b.dataset.i, more = v.sel === i ? ', 고름' : v.targets && v.targets.has(i) ? ', 갈 수 있음' : v.bans && v.bans.has(i) ? ', 놓을 수 없음' : '';
        b.setAttribute('aria-label', pos.describe(i) + (v.stars && v.stars.has(i) ? ', 별' : '') + (v.point && v.point.includes(i) ? ', 여기를 누르세요' : '') + more); b.tabIndex = i === stage.cursor ? 0 : -1;
      }
    } else {
      const had = el.contains(document.activeElement);
      el.innerHTML = B.draw(pos, v);
      if (had) { const f = el.querySelector(`[data-i="${stage.cursor}"]`); if (f) f.focus({ preventScroll: true }); }
    }
  }

  /* ---------- 화면 이동. 뒤로가기는 한 단계씩, 첫 화면까지만 ---------- */
  const DEPTH = { home: 0, menu: 1, setup: 2, learn: 2, play: 2 };
  const hist = (fn, st) => { try { history[fn](st, ''); } catch (e) { /* 막힌 환경 */ } };
  function show(v) {
    view = v; token++; thinking = false; stage = null;
    if (dlg.open) dlg.close();
    if (v.s !== 'play') cur = null;
    ({ home, menu, setup, learn, play })[v.s](v.g);
    scrollTo(0, 0);
  }
  function go(v) { hist(DEPTH[v.s] > DEPTH[view.s] ? 'pushState' : 'replaceState', v); show(v); }
  function goHome() {
    if (view.s === 'home') return show(view);
    const t = token;
    try { history.go(-DEPTH[view.s]); } catch (e) { /* 아래에서 처리 */ }
    setTimeout(() => { if (token === t && view.s !== 'home') { hist('replaceState', { s: 'home' }); show({ s: 'home' }); } }, 400);
  }
  addEventListener('popstate', e => {
    const st = e.state && DEPTH[e.state.s] !== undefined ? e.state : { s: 'base' };
    if (dlg.open) { dlg.close(); hist('pushState', view); return; }
    if (st.s === 'base') { hist('pushState', { s: 'home' }); if (view.s === 'home') return toast('여기가 게임 첫 화면이에요'); return show({ s: 'home' }); }
    show(st);
  });
  $('#homeBtn').onclick = goHome;

  /* ---------- 첫 화면 ---------- */
  const DEMO = { janggi: [58 + 57 * 90, 31 + 30 * 90, 54 + 55 * 90], chess: [], omok: [112, 97, 113, 111, 98, 128, 126, 84, 96, 127, 142, 81] };
  function home() {
    const pics = {};
    main.innerHTML = `<h2>어떤 게임을 할까요?</h2><div class="games">${Object.keys(GAMES).map(g => {
      const G = GAMES[g], sv = revive(g), live = sv && !sv.over;
      pics[g] = live ? sv.pos : G.make(normal());
      if (!live) for (const m of DEMO[g]) if (pics[g].legal().includes(m)) pics[g].play(m);
      pics[g].hangul = live && sv.opts.hangul;
      return `<button type="button" class="game" data-g="${g}"><span class="pic" aria-hidden="true"></span><span class="txt"><b>${G.name}</b><small>${G.desc}</small>${live ? `<small class="saved">두던 판 있음 (${sv.moves.length}수)</small>` : ''}</span></button>`;
    }).join('')}</div>`;
    main.querySelectorAll('.game').forEach(b => {
      const g = b.dataset.g, p = b.querySelector('.pic'), t3 = solid();
      b.onclick = () => go({ s: 'menu', g });
      if (t3) p.append(t3.snapshot(g, pics[g], { hangul: pics[g].hangul }, 640)); else p.innerHTML = Boards[g].draw(pics[g], { hangul: pics[g].hangul });
    });
  }

  /* ---------- 게임 고른 화면 ---------- */
  const modeText = (g, o) => o.mode === 'two' ? '둘이 번갈아 두기' : `컴퓨터와 두기 (${o.level === 'easy' ? '쉬움' : '보통'}), 나는 ${GAMES[g].sides[o.me]}`;
  function menu(g) {
    const sv = revive(g), live = sv && !sv.over, L = learned(g), n = Learn.LESSONS[g].length, k = L.done.length, first = !k && !live;
    main.innerHTML = `<div class="col"><h2>${GAMES[g].name}</h2>
      ${live ? `<div class="cont"><p>${modeText(g, sv.opts)}. ${sv.moves.length}수까지 둔 판이 있어요.</p><button type="button" class="btn go" id="resume">이어하기</button></div>` : ''}
      ${first ? '<p>처음이면 배우기부터 해 보세요. 판 위의 말을 직접 눌러 보며 배워요.</p>' : ''}
      <div class="pickway"><button type="button" class="btn ${first ? 'go' : ''}" id="toLearn">배우기<small>${k >= n ? '모두 배웠어요!' : k ? `${n}단계 가운데 ${k}단계 했어요` : `짧은 ${n}단계`}</small></button>
      <button type="button" class="btn ${!first && !live ? 'go' : ''}" id="toPlay">게임하기<small>컴퓨터와, 또는 둘이</small></button></div>
      <button type="button" class="btn" id="rules">규칙 보기</button></div>`;
    $('#toLearn').onclick = () => go({ s: 'learn', g });
    $('#toPlay').onclick = () => go({ s: 'setup', g });
    $('#rules').onclick = () => rules(g);
    if (live) $('#resume').onclick = () => { cur = sv; go({ s: 'play', g }); };
  }

  /* ---------- 시작 화면 ---------- */
  function setup(g) {
    const G = GAMES[g], sv = revive(g), live = sv && !sv.over, o = normal(store.get('opts-' + g));
    const radio = (name, title, list, val) => `<fieldset><legend>${title}</legend><div class="opts">${list.map(([v, t]) =>
      `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(val) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
    main.innerHTML = `<div class="col"><h2>${G.name} 시작하기</h2><form id="form"></form></div>`;
    const form = $('#form'), forms = side => Janggi.FORMS.map((f, i) => [i, f.name + Boards.janggi.row(i, side, o.hangul)]);
    const draw = () => {
      const com = o.mode === 'com';
      form.innerHTML = radio('mode', '누구와 둘까요?', [['com', '컴퓨터와'], ['two', '둘이 번갈아']], o.mode)
        + (com ? radio('level', '컴퓨터 실력', [['easy', '쉬움'], ['normal', '보통']], o.level) + radio('me', '내 편', [[0, G.sides[0] + ' (먼저)'], [1, G.sides[1] + ' (나중)']], o.me) : '')
        + (g === 'janggi' ? radio('hangul', '말에 쓴 글자', [[false, '한자 車'], [true, '한글 차']], o.hangul)
          + (com ? radio('form' + o.me, '내 마·상 차림', forms(o.me), o.form[o.me]) : radio('form0', '초의 마·상 차림', forms(0), o.form[0]) + radio('form1', '한의 마·상 차림', forms(1), o.form[1])) : '')
        + (g === 'omok' ? radio('rule33', '3·3 금지', [[true, '켜기'], [false, '끄기']], o.rule33) : '')
        + '<button type="submit" class="btn go">시작하기</button>';
    };
    draw();
    form.onchange = e => {
      const { name, value } = e.target;
      if (name.startsWith('form')) o.form[+name[4]] = +value;
      else o[name] = value === 'true' ? true : value === 'false' ? false : name === 'me' ? +value : value;
      store.set('opts-' + g, o); draw();
      const f = form.querySelector(`input[name="${name}"]:checked`); if (f) f.focus({ preventScroll: true });
    };
    form.onclick = e => {                              // 양식 전송이 막힌 iframe에서도 시작되게 누름으로 처리한다
      if (!e.target.closest('[type=submit]')) return;
      e.preventDefault();
      const start = () => {
        const opts = normal({ ...o, form: o.form.slice() });
        if (g === 'janggi' && opts.mode === 'com') opts.form[1 - opts.me] = Math.floor(Math.random() * 4);
        store.set('save-' + g, { opts, moves: [] });
        cur = { g, opts, pos: G.make(opts), moves: [] };
        go({ s: 'play', g });
      };
      if (live) ask('새로 시작할까요?', '<p>두던 판은 지워져요.</p>', [['새로 시작', start, 1], ['그만두기']]); else start();
    };
  }

  /* ---------- 배우기 ---------- */
  function learn(g) {
    const list = Learn.LESSONS[g], L = learned(g);
    let n = Math.min(Math.max(0, L.at | 0), list.length - 1), st, sel, note, good, help;
    main.innerHTML = `<div class="play lesson"><div class="stage" id="stage"></div><div class="side">
      <div class="step"><span id="num"></span><span id="got"></span></div><div class="bar"><i id="bar"></i></div>
      <h2 class="lt" id="lt"></h2><p class="say" id="say"></p><p class="msg" id="msg" aria-live="polite"></p>
      <div class="acts"><button type="button" class="btn wide" id="next"></button><button type="button" class="btn" id="tip">힌트</button><button type="button" class="btn" id="redo">다시 하기</button>
      <button type="button" class="btn" id="prev">이전 단계</button><button type="button" class="btn" id="first">처음부터</button><button type="button" class="btn wide" id="skip">배우기 그만하고 게임하기</button></div></div></div>`;
    const keep = () => store.set('learn-' + g, L);
    const load = k => { n = k; L.at = n; keep(); st = new Learn.Step(g, n); sel = -1; note = ''; good = false; help = false; if (b3) b3.game = null; stage.cursor = -1; draw(); scrollTo(0, 0); };
    const say = (r, cap) => {
      note = r.msg; good = r.ok;
      if (r.done && !L.done.includes(n)) { L.done.push(n); keep(); }
      draw();
      const at = r.ok && !st.find ? sound.put(g, st.last[1], cap) + 130 : 0;
      if (r.done) sound.tune('good', at); else if (!r.ok) sound.tune('no');
    };
    const marks = () => {                              // 눌러야 할 곳. 문제에서는 힌트를 누르거나 두 번 틀린 뒤에만
      const d = st.d, open = help || st.miss > 1;
      if (st.done) return [];
      if (st.find) return open || st.miss ? st.find : [];
      const a = st.answers();
      if (d.stars) return sel < 0 ? [st.who] : open && st.stars.size ? [[...a].find(i => st.stars.has(i))] : [];
      if (d.quiz && !open) return [];
      if (g === 'omok') return a.map(x => x[1]);
      return sel === a[0][0] ? [a[0][1]] : sel < 0 ? [a[0][0]] : [];
    };
    function draw() {
      const d = st.d, pos = st.pos, targets = new Map();
      if (sel >= 0 && !st.done) for (const m of pos.legal()) if (pos.from(m) === sel) targets.set(pos.to(m), pos.isCap(m));
      const bans = new Set(); if (d.ban) st.find.forEach(i => bans.add(i));
      const mate = st.done && d.goal === 'mate', chk = pos.king && pos.inCheck();
      paint(pos, { sel, targets, bans, stars: st.stars, point: marks(), last: st.last, check: chk ? pos.king[pos.turn] : -1, line: d.goal === 'five' && st.done ? pos.line() : null, flip: false, ghost: -1, anim: st.last });
      $('#num').textContent = `${n + 1}단계 / ${list.length}단계`; $('#got').textContent = L.done.length ? `★ ${L.done.length}개` : '';
      $('#bar').style.width = L.done.length / list.length * 100 + '%';
      $('#lt').textContent = d.t; $('#say').innerHTML = d.say;
      const m = $('#msg'), info = sel >= 0 && !note && g !== 'omok' ? Learn.about(g, pos, sel).join(': ') : '';
      m.textContent = note || info || (st.find || g === 'omok' || d.quiz ? '' : '주황색으로 표시한 말을 눌러 보세요.');
      m.className = 'msg' + (note ? good ? ' good' : ' alert' : '');
      const last = n === list.length - 1, nx = $('#next');
      nx.textContent = st.done ? (last ? '다 배웠어요! 게임하러 가기' : '다음 단계') : last ? '건너뛰고 게임하기' : '이 단계 건너뛰기'; nx.classList.toggle('go', st.done);
      $('#prev').disabled = !n; $('#tip').disabled = st.done;
    }
    const play2 = () => go({ s: 'setup', g });
    mount(g, i => {
      if (st.done) return;
      const pos = st.pos;
      stage.cursor = i;
      if (st.find) return say(st.tapFind(i));
      if (g === 'omok') return say(pos.b[i] !== -1 || pos.forbidden(i) ? st.cant(-1) : st.move(i));
      const ms = sel >= 0 ? pos.legal().filter(m => pos.from(m) === sel && pos.to(m) === i) : [];
      const act = m => { const cap = pos.isCap(m), r = st.move(m); sel = -1; say(r, cap); };
      if (ms.length > 1) return pickPromo(pos, ms, 0, act);
      if (ms.length) return act(ms[0]);
      if (i === sel) { sel = -1; note = ''; return draw(); }
      if (pos.owner(i) === pos.turn) {
        if (st.who >= 0 && i !== st.who) return say({ ok: false, msg: '이번에는 주황색으로 표시한 말을 움직여 보세요.' });
        sel = i; note = ''; return draw();
      }
      if (sel >= 0) return say(st.cant(sel));
      say({ ok: false, msg: pos.owner(i) >= 0 ? '그건 상대 말이에요. 내 말을 눌러요.' : '먼저 움직일 말을 눌러요.' });
    });
    $('#next').onclick = () => n === list.length - 1 ? play2() : load(n + 1);
    $('#prev').onclick = () => load(n - 1);
    $('#redo').onclick = () => load(n);
    $('#first').onclick = () => ask('처음부터 배울까요?', '<p>모은 별이 지워지고 1단계로 가요.</p>', [['처음부터', () => { L.done = []; load(0); }, 1], ['계속 하기']]);
    $('#tip').onclick = () => { help = true; note = ''; draw(); if (!st.done) { const m = $('#msg'); m.textContent = (st.d.why || '별 쪽으로 가까이 가 보세요.') + ' 주황색 표시를 보세요.'; } };
    $('#skip').onclick = play2;
    load(n);
  }

  /* ---------- 두는 화면 ---------- */
  function play(g) {
    if (!cur || cur.g !== g) {                         // 새로고침 뒤 되살리기
      const d = store.get('save-' + g);
      cur = revive(g);
      if (!cur && d && d.opts) { const opts = normal(d.opts); cur = { g, opts, pos: GAMES[g].make(opts), moves: [] }; }
      if (!cur) { view = { s: 'setup', g }; hist('replaceState', view); return setup(g); }
    }
    Object.assign(cur, { sel: -1, ghost: -1, anim: null, tip: null, flip: cur.opts.mode === 'com' && cur.opts.me === 1 && g !== 'omok' });
    main.innerHTML = `<div class="play"><div class="stage" id="stage"></div><div class="side">
      <div class="chips" id="chips"></div><p class="msg" id="msg" aria-live="polite"></p>
      <div class="acts">
        ${g === 'omok' ? '<button type="button" class="btn go wide" id="put" hidden>여기에 놓기</button>' : ''}
        <button type="button" class="btn ${g === 'janggi' ? '' : 'wide'}" id="hint">힌트</button>
        ${g === 'janggi' ? '<button type="button" class="btn" id="pass">한 수 쉬기</button>' : ''}
        <button type="button" class="btn" id="undo">무르기</button><button type="button" class="btn" id="again">처음부터</button>
        <button type="button" class="btn" id="rule">규칙</button><button type="button" class="btn" id="leave">저장하고 나가기</button>
      </div><p class="mute">한 수 둘 때마다 이 기기에 저장돼요. 판을 끌면 돌아가고, 두 손가락으로 크게 볼 수 있어요.</p></div></div>`;
    $('#undo').onclick = undo;
    $('#again').onclick = () => cur.moves.length && !cur.pos.status().over ? ask('처음부터 다시 할까요?', '<p>지금 판은 지워져요.</p>', [['처음부터', again, 1], ['계속 두기']]) : again();
    $('#rule').onclick = () => rules(g);
    $('#leave').onclick = () => { save(); goHome(); toast('저장했어요. 이어서 둘 수 있어요.'); };
    $('#hint').onclick = () => {
      if (isCom() || cur.pos.status().over) return;
      const t = token; $('#msg').textContent = '좋은 수를 찾고 있어요…';
      setTimeout(() => { if (t !== token || !cur) return; cur.tip = Learn.hint(g, cur.pos); cur.sel = cur.ghost = -1; render(); }, 60);
    };
    if (g === 'janggi') $('#pass').onclick = () => { if (canPass()) commit(Janggi.PASS); };
    if (g === 'omok') $('#put').onclick = () => cur.ghost >= 0 && commit(cur.ghost);
    mount(g, tap);
    render();
    computer();
  }
  const isCom = () => cur.opts.mode === 'com' && cur.pos.turn !== cur.opts.me;
  const canPass = () => cur.g === 'janggi' && !thinking && !isCom() && !cur.pos.status().over && !cur.pos.inCheck();
  const canUndo = () => cur.moves.length > (cur.opts.mode === 'com' && cur.opts.me === 1 ? 1 : 0);
  const coarse = matchMedia('(pointer: coarse), (max-width: 600px)');

  function render() {
    const { g, pos, opts, moves, tip } = cur, G = GAMES[g], st = pos.status(), lastM = moves[moves.length - 1], busy = thinking || isCom();
    const targets = new Map(), bans = new Set();
    if (cur.sel >= 0) for (const m of pos.legal()) if (pos.from(m) === cur.sel) targets.set(pos.to(m), pos.isCap(m));
    if (g === 'omok' && !st.over && !busy) for (let i = 0; i < 225; i++) if (pos.forbidden(i)) bans.add(i);
    paint(pos, {
      flip: cur.flip, hangul: opts.hangul, sel: cur.sel, ghost: cur.ghost, targets, bans, anim: cur.anim,
      last: lastM === undefined ? null : [pos.from(lastM), pos.to(lastM)], check: st.check ? pos.king[pos.turn] : -1,
      line: g === 'omok' && st.over ? pos.line() : null, point: tip ? [pos.from(tip.m), pos.to(tip.m)].filter(i => i >= 0) : null,
    });
    cur.anim = null;
    $('#chips').innerHTML = [0, 1].map(s => {
      const sub = [opts.mode === 'two' ? '' : s === opts.me ? '나' : '컴퓨터', g === 'janggi' ? pos.score(s) + '점' : ''].filter(Boolean).join(' · ');
      const now = st.over ? st.winner === s : pos.turn === s;
      return `<div class="chip ${now ? 'now' : ''}"><i style="background:${G.colors[s]}"></i><div><b>${G.sides[s]}${st.over ? (now ? ' 승리' : '') : now ? ' 차례' : ''}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
    }).join('');
    let msg, alert = false; const side = G.sides[pos.turn];
    if (st.over) msg = (st.winner === null ? '비겼어요. ' : G.sides[st.winner] + ' 승리! ') + REASON[g][st.reason] + '.';
    else if (busy) msg = (st.check ? (g === 'chess' ? '체크! ' : '장군! ') : st.bikjang ? '빅장! ' : '') + '컴퓨터가 생각하고 있어요…';
    else if (tip) msg = tip.why + ' 주황색 표시를 보세요.';
    else if (cur.sel >= 0) msg = Learn.about(g, pos, cur.sel).join(': ');
    else if (st.check) { alert = true; msg = g === 'chess' ? `체크! 다음에 ${side}의 킹을 잡겠다는 뜻이에요. 도망가거나, 막거나, 체크한 말을 잡으세요.` : `장군! 다음에 ${side}의 궁을 잡겠다는 뜻이에요. 피하거나, 막거나, 장군 부른 말을 잡으세요.`; }
    else if (st.bikjang) { alert = true; msg = '빅장! 두 궁이 마주 봐요. 이번에 궁을 옮기거나 사이를 막지 않으면 비겨요.'; }
    else if (lastM === Janggi.PASS && g === 'janggi') msg = `${G.sides[1 - pos.turn]} 쪽이 한 수 쉬었어요. ${side} 차례예요.`;
    else if (g === 'omok') msg = cur.ghost >= 0 ? '같은 자리를 다시 누르거나 ‘여기에 놓기’를 누르세요.' : `${side} 차례예요. 빈 자리를 누르세요.`;
    else msg = `${side} 차례예요. 움직일 말을 누르세요.`;
    const m = $('#msg'); m.textContent = msg; m.className = 'msg' + (alert ? ' alert' : '');
    $('#undo').disabled = !canUndo(); $('#hint').disabled = busy || st.over;
    const p = $('#pass'); if (p) { p.disabled = !canPass(); p.textContent = st.bikjang && !st.over ? '쉬고 비기기' : '한 수 쉬기'; }
    const put = $('#put'); if (put) { put.hidden = !coarse.matches; put.disabled = cur.ghost < 0; }
  }

  function tap(i) {
    const { g, pos } = cur;
    if (pos.status().over) return;
    if (thinking || isCom()) return toast('컴퓨터 차례예요');
    cur.tip = null; stage.cursor = i;
    if (g === 'omok') {
      if (pos.b[i] !== -1) return;
      if (pos.forbidden(i)) { toast('열린 셋이 두 줄이라 놓을 수 없어요 (3·3 금지)'); return render(); }
      if (coarse.matches && cur.ghost !== i) { cur.ghost = i; return render(); }
      return commit(i);
    }
    const ms = cur.sel >= 0 ? pos.legal().filter(m => pos.from(m) === cur.sel && pos.to(m) === i) : [];
    if (ms.length > 1) return pickPromo(pos, ms, pos.turn, commit);
    if (ms.length) return commit(ms[0]);
    if (pos.owner(i) === pos.turn && i !== cur.sel) {
      cur.sel = i;
      if (!pos.legal().some(m => pos.from(m) === i)) toast(pos.inCheck() ? (g === 'chess' ? '체크를 먼저 막아야 해요' : '장군을 먼저 막아야 해요') : '이 말은 지금 갈 곳이 없어요');
    } else cur.sel = -1;
    render();
  }
  function commit(m) {
    const { g, pos } = cur, cap = pos.isCap(m), to = pos.to(m);
    cur.anim = [pos.from(m), pos.to(m)]; cur.tip = null; cur.sel = cur.ghost = -1;
    pos.play(m); cur.moves.push(m); save(); render();
    const st = pos.status(), at = (to >= 0 ? sound.put(g, to, cap) : 0) + 150;
    if (st.over) sound.tune(st.winner === null ? 'draw' : cur.opts.mode === 'two' || st.winner === cur.opts.me ? 'win' : 'lose', at + 150);
    else if (st.check || st.bikjang) sound.tune('check', at);
    if (st.over) finish(st); else computer();
  }
  function computer() {
    if (!isCom() || cur.pos.status().over) return;
    thinking = true; const t = ++token;
    render();
    setTimeout(() => {                                  // 내 수의 움직임이 끝난 뒤에 생각한다
      if (t !== token) return;
      const m = cur.pos.think(cur.opts.level);
      thinking = false; if (m !== null) commit(m);
    }, 620);
  }
  function undo() {
    if (!canUndo()) return;
    token++; thinking = false;
    const { pos, moves, opts } = cur;
    do { pos.undo(); moves.pop(); } while (opts.mode === 'com' && moves.length && pos.turn !== opts.me);
    cur.sel = cur.ghost = -1; cur.tip = null; save(); render(); computer();
  }
  function again() {
    token++; thinking = false;
    cur.pos = GAMES[cur.g].make(cur.opts); cur.moves = []; cur.sel = cur.ghost = -1; cur.tip = null;
    save(); render(); computer();
  }
  function finish(st) {
    const { g, opts } = cur, t = token;
    const title = st.winner === null ? '비겼어요' : opts.mode === 'com' ? (st.winner === opts.me ? '이겼어요!' : '컴퓨터가 이겼어요') : GAMES[g].sides[st.winner] + ' 승리!';
    setTimeout(() => {
      if (t !== token || !cur || !cur.pos.status().over) return;
      ask(title, `<p>${REASON[g][st.reason]}.</p>`, [['한 판 더', again, 1], ['판 보기'], ['첫 화면으로', goHome]]);
    }, 900);
  }

  /* ---------- 시작 ---------- */
  const st0 = history.state;
  if (st0 && DEPTH[st0.s] > 0 && GAMES[st0.g]) show(st0);
  else {
    if (!st0 || st0.s !== 'home') { hist('replaceState', { s: 'base' }); hist('pushState', { s: 'home' }); }
    show({ s: 'home' });
  }
  window.GAMEAPP = { get board() { return b3; }, get stage() { return stage; }, sound };      // 시험용
})();
