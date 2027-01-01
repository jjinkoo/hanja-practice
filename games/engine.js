// 체스와 장기가 함께 쓰는 컴퓨터 수 찾기 (알파베타 + 잡기 탐색)
(function (root) {
  'use strict';
  const MATE = 1000000;
  const STOP = { stop: true };

  // pos: pseudo(capsOnly), tryMake(m), unmake(), inCheck(), evaluate(), order(m), quickDraw(), repeats(), st[]
  function think(pos, opt) {
    const end = Date.now() + opt.ms;
    const depthAtStart = pos.st.length;
    const killers = [];
    let nodes = 0;

    function tick() {
      if ((++nodes & 511) === 0 && Date.now() > end) throw STOP;
    }
    function sorted(ms, ply) {
      const k = killers[ply];
      const s = ms.map(m => pos.order(m) + (k === m ? 50 : 0));
      for (let i = 1; i < ms.length; i++) {
        const m = ms[i], v = s[i];
        let j = i - 1;
        while (j >= 0 && s[j] < v) { ms[j + 1] = ms[j]; s[j + 1] = s[j]; j--; }
        ms[j + 1] = m; s[j + 1] = v;
      }
      return ms;
    }
    function quiet(a, b, ply) {
      tick();
      const e = pos.evaluate();
      if (e >= b) return e;
      if (e > a) a = e;
      if (ply > 24) return a;
      for (const m of sorted(pos.pseudo(true), ply)) {
        if (!pos.tryMake(m)) continue;
        const v = -quiet(-b, -a, ply + 1);
        pos.unmake();
        if (v >= b) return v;
        if (v > a) a = v;
      }
      return a;
    }
    function ab(d, a, b, ply) {
      tick();
      if (pos.quickDraw()) return 0;
      const chk = pos.inCheck();
      if (chk && ply < 12) d++;
      if (d <= 0) return quiet(a, b, ply);
      let any = false;
      for (const m of sorted(pos.pseudo(false), ply)) {
        if (!pos.tryMake(m)) continue;
        any = true;
        const v = -ab(d - 1, -b, -a, ply + 1);
        pos.unmake();
        if (v >= b) { killers[ply] = m; return v; }
        if (v > a) a = v;
      }
      if (!any) return chk ? -MATE + ply : 0;
      return a;
    }

    const list = pos.legal();
    if (!list.length) return null;
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    let rootMoves = list.map(m => ({ m, v: pos.order(m) })).sort((x, y) => y.v - x.v);
    let best = rootMoves[0].m;

    const evalRoot = (m, d, a, b) => {
      pos.tryMake(m);
      const v = pos.repeats() >= 2 ? 0 : -ab(d - 1, -b, -a, 1);
      pos.unmake();
      return v;
    };

    try {
      if (opt.noise) {            // 쉬움: 한 수만 보고 일부러 흔들린다
        let bv = -Infinity;
        for (const r of rootMoves) {
          const v = evalRoot(r.m, 1, -MATE * 2, MATE * 2) + (Math.random() - 0.5) * 2 * opt.noise;
          if (v > bv) { bv = v; best = r.m; }
        }
        return best;
      }
      for (let d = 1; d <= opt.depth; d++) {
        let a = -MATE * 2;
        for (const r of rootMoves) {
          r.v = -Infinity;
          const v = evalRoot(r.m, d, a, MATE * 2);
          if (v > a) { a = v; r.v = v; best = r.m; }
        }
        const b = best;
        rootMoves.sort((x, y) => (y.m === b) - (x.m === b) || y.v - x.v);
        if (Math.abs(a) > MATE - 100) break;
      }
    } catch (e) {
      if (e !== STOP) throw e;
      while (pos.st.length > depthAtStart) pos.unmake();
    }
    return best;
  }
  root.Search = { think, MATE };
})(typeof self !== 'undefined' ? self : this);

// 체스 규칙. 판은 0x88 배열(0 = a8, 119 = h1), 백 = 0, 흑 = 1
(function (root) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const NSTEP = [-33, -31, -18, -14, 14, 18, 31, 33];
  const DIAG = [-17, -15, 15, 17], ORTH = [-16, -1, 1, 16], ALL = DIAG.concat(ORTH);
  const EP = 1, CASTLE = 2, DOUBLE = 4;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const NAMES = ['', '폰', '나이트', '비숍', '룩', '퀸', '킹'];
  const MASK = new Uint8Array(128).fill(15);
  MASK[112] = 13; MASK[119] = 14; MASK[116] = 12; MASK[0] = 7; MASK[7] = 11; MASK[4] = 3;

  const PST = [null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]];

  const edge = s => { const r = s >> 4, f = s & 7; return Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4); };
  const dist = (a, b) => Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));
  const sqName = s => 'abcdefgh'[s & 7] + (8 - (s >> 4));
  const sqOf = n => (8 - +n[1]) * 16 + n.charCodeAt(0) - 97;

  class Chess {
    constructor(fen) { this.load(fen || START); }

    load(fen) {
      const [b, t, c, e, h] = fen.split(' ');
      this.b = new Uint8Array(128);
      this.king = [-1, -1];
      b.split('/').forEach((row, r) => {
        let f = 0;
        for (const ch of row) {
          if (ch >= '1' && ch <= '8') { f += +ch; continue; }
          const ty = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1, side = ch === ch.toLowerCase() ? 1 : 0;
          this.b[r * 16 + f] = ty | side << 3;
          if (ty === K) this.king[side] = r * 16 + f;
          f++;
        }
      });
      this.turn = t === 'b' ? 1 : 0;
      this.castling = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      this.ep = e && e !== '-' ? sqOf(e) : -1;
      this.half = +h || 0;
      this.st = [];
      this.keys = [this.key()];
    }

    attacked(s, by) {
      if (s < 0) return false;                 // 배우기: 킹 없는 연습 판
      const b = this.b, c = by << 3;
      const p = by ? -16 : 16;
      if (!((s + p - 1) & 0x88) && b[s + p - 1] === (P | c)) return true;
      if (!((s + p + 1) & 0x88) && b[s + p + 1] === (P | c)) return true;
      for (const d of NSTEP) if (!((s + d) & 0x88) && b[s + d] === (N | c)) return true;
      for (let i = 0; i < 8; i++) {
        const d = ALL[i], sl = i < 4 ? B : R;
        let t = s + d;
        if (!(t & 0x88) && b[t] === (K | c)) return true;
        while (!(t & 0x88)) {
          const x = b[t];
          if (x) { if (x === (sl | c) || x === (Q | c)) return true; break; }
          t += d;
        }
      }
      return false;
    }
    inCheck() { return this.attacked(this.king[this.turn], 1 - this.turn); }

    pseudo(caps) {
      const b = this.b, side = this.turn, out = [];
      const addPawn = (f, t, fl) => {
        if ((t >> 4) === (side ? 7 : 0)) for (const pr of [Q, N, R, B]) out.push(f | t << 7 | pr << 14);
        else out.push(f | t << 7 | fl << 17);
      };
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const x = b[s];
        if (!x || x >> 3 !== side) continue;
        const ty = x & 7;
        if (ty === P) {
          const d = side ? 16 : -16, one = s + d;
          if (!b[one]) {
            const last = (one >> 4) === (side ? 7 : 0);
            if (!caps || last) addPawn(s, one, 0);
            if (!caps && (s >> 4) === (side ? 1 : 6) && !b[one + d]) addPawn(s, one + d, DOUBLE);
          }
          for (const t of [one - 1, one + 1]) {
            if (t & 0x88) continue;
            if (b[t] ? b[t] >> 3 !== side : false) addPawn(s, t, 0);
            else if (t === this.ep) addPawn(s, t, EP);
          }
          continue;
        }
        const dirs = ty === N ? NSTEP : ty === B ? DIAG : ty === R ? ORTH : ALL;
        for (const d of dirs) {
          let t = s + d;
          while (!(t & 0x88)) {
            const y = b[t];
            if (y) { if (y >> 3 !== side) out.push(s | t << 7); break; }
            if (!caps) out.push(s | t << 7);
            if (ty === N || ty === K) break;
            t += d;
          }
        }
        if (ty === K && !caps) {
          const c = this.castling >> (side * 2), o = 1 - side;
          if ((c & 3) && !this.attacked(s, o)) {
            if ((c & 1) && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, o)) out.push(s | (s + 2) << 7 | CASTLE << 17);
            if ((c & 2) && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, o)) out.push(s | (s - 2) << 7 | CASTLE << 17);
          }
        }
      }
      return out;
    }

    make(m) {
      const b = this.b, f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17;
      const x = b[f], side = this.turn;
      const u = { m, x, cap: b[t], castling: this.castling, ep: this.ep, half: this.half };
      this.st.push(u);
      b[f] = 0;
      b[t] = pr ? pr | side << 3 : x;
      if (fl & EP) { const c = t + (side ? -16 : 16); u.cap = b[c]; b[c] = 0; }
      if (fl & CASTLE) {
        if (t > f) { b[f + 1] = b[f + 3]; b[f + 3] = 0; } else { b[f - 1] = b[f - 4]; b[f - 4] = 0; }
      }
      if ((x & 7) === K) this.king[side] = t;
      this.castling &= MASK[f] & MASK[t];
      this.ep = fl & DOUBLE ? (f + t) >> 1 : -1;
      this.half = u.cap || (x & 7) === P ? 0 : this.half + 1;
      this.turn = 1 - side;
    }
    unmake() {
      const u = this.st.pop(), b = this.b, m = u.m, f = m & 127, t = m >> 7 & 127, fl = m >> 17;
      const side = this.turn = 1 - this.turn;
      b[f] = u.x; b[t] = u.cap;
      if (fl & EP) { b[t] = 0; b[t + (side ? -16 : 16)] = u.cap; }
      if (fl & CASTLE) {
        if (t > f) { b[f + 3] = b[f + 1]; b[f + 1] = 0; } else { b[f - 4] = b[f - 1]; b[f - 1] = 0; }
      }
      if ((u.x & 7) === K) this.king[side] = f;
      this.castling = u.castling; this.ep = u.ep; this.half = u.half;
    }
    tryMake(m) {
      this.make(m);
      if (this.attacked(this.king[1 - this.turn], this.turn)) { this.unmake(); return false; }
      return true;
    }
    legal() {
      return this.pseudo(false).filter(m => this.tryMake(m) && (this.unmake(), true));
    }

    // 같은 모양 판단: 기물, 차례, 캐슬링 권리, 실제로 가능한 앙파상
    key() {
      const ep = this.ep >= 0 && this.legal().some(m => m >> 17 & EP) ? this.ep : -1;
      return this.b.join('') + '|' + this.turn + '|' + this.castling + '|' + ep;
    }
    repeats() { const k = this.key(); return this.keys.filter(x => x === k).length; }
    play(m) { this.make(m); this.keys.push(this.key()); }
    undo() { this.unmake(); this.keys.pop(); }

    insufficient() {
      let minor = 0, knight = 0; const colors = new Set();
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const ty = this.b[s] & 7;
        if (ty === P || ty === R || ty === Q) return false;
        if (ty === N) { knight++; minor++; }
        if (ty === B) { minor++; colors.add(((s >> 4) + s) & 1); }
      }
      return minor <= 1 || (!knight && colors.size === 1);
    }
    quickDraw() { return this.half >= 100; }

    status() {
      const check = this.inCheck();
      if (!this.legal().length) return check
        ? { over: true, winner: 1 - this.turn, reason: 'mate', check }
        : { over: true, winner: null, reason: 'stalemate' };
      if (this.insufficient()) return { over: true, winner: null, reason: 'material' };
      if (this.half >= 100) return { over: true, winner: null, reason: 'fifty' };
      if (this.repeats() >= 3) return { over: true, winner: null, reason: 'repeat' };
      return { over: false, winner: null, check };
    }

    order(m) {
      const v = this.b[m >> 7 & 127], pr = m >> 14 & 7;
      return (v ? 1000 + VAL[v & 7] * 10 - VAL[this.b[m & 127] & 7] : 0) + (pr === Q ? 9000 : 0) + (m >> 17 & EP ? 1900 : 0);
    }
    evaluate() {
      const b = this.b, mat = [0, 0], sc = [0, 0];
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const x = b[s];
        if (!x) continue;
        const ty = x & 7, side = x >> 3;
        if (ty === K) continue;
        if (ty !== P) mat[side] += VAL[ty];
        const r = s >> 4;
        sc[side] += VAL[ty] + PST[ty][(side ? 7 - r : r) * 8 + (s & 7)];
      }
      const end = mat[0] + mat[1] < 2600;
      for (const side of [0, 1]) {
        const k = this.king[side], r = k >> 4;
        sc[side] += end ? -edge(k) * 8 : PST[K][(side ? 7 - r : r) * 8 + (k & 7)];
        if (end && mat[1 - side] <= 330 && sc[side] > sc[1 - side] + 350)
          sc[side] += edge(this.king[1 - side]) * 12 - dist(k, this.king[1 - side]) * 8;
      }
      return sc[this.turn] - sc[1 - this.turn];
    }
    think(level) {
      return Search.think(this, level === 'easy' ? { ms: 600, noise: 130 } : { ms: 900, depth: 12 });
    }

    from(m) { return m & 127; }
    to(m) { return m >> 7 & 127; }
    promo(m) { return m >> 14 & 7; }
    isCap(m) { return !!this.b[m >> 7 & 127] || !!(m >> 17 & EP); }
    owner(s) { return this.b[s] ? this.b[s] >> 3 : -1; }
    describe(s) { const x = this.b[s]; return sqName(s) + (x ? ' ' + '백흑'[x >> 3] + ' ' + NAMES[x & 7] : ' 빈칸'); }
  }
  Chess.sq = sqOf; Chess.sqName = sqName; Chess.NAMES = NAMES;
  root.Chess = Chess;
})(typeof self !== 'undefined' ? self : this);

// 장기 규칙. 판은 90칸 배열(0 = 왼쪽 위), 초 = 0(아래), 한 = 1(위)
(function (root) {
  'use strict';
  const K = 1, A = 2, E = 3, H = 4, C = 5, R = 6, P = 7;
  const PASS = 8100;                       // 한 수 쉬기. 나머지 수는 from + to * 90
  const VAL = [0, 0, 300, 300, 500, 700, 1300, 200];
  const POINT = [0, 0, 3, 3, 5, 7, 13, 2];
  const NAMES = ['', '궁', '사', '상', '마', '포', '차', '졸'];
  // 자기 자리에서 본 왼쪽 두 칸 + 오른쪽 두 칸
  const FORMS = [
    { name: '마상상마', p: [H, E, E, H] },
    { name: '상마마상', p: [E, H, H, E] },
    { name: '마상마상', p: [H, E, H, E] },
    { name: '상마상마', p: [E, H, E, H] },
  ];
  const DIR = [[-1, 0], [0, -1], [0, 1], [1, 0]];
  const on = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  const inPal = s => { const r = s / 9 | 0, c = s % 9; return c > 2 && c < 6 && (r < 3 || r > 6); };

  const RAY = [], KSTEP = [], PSTEP = [[], []], HSTEP = [], ESTEP = [];
  const HREV = [], EREV = [], PREV = [[], []], PDIAG = [], CENTER = [];
  for (let s = 0; s < 90; s++) { HREV[s] = []; EREV[s] = []; PREV[0][s] = []; PREV[1][s] = []; }
  for (let s = 0; s < 90; s++) {
    const r = s / 9 | 0, c = s % 9;
    RAY[s] = DIR.map(([dr, dc]) => {
      const a = [];
      for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) a.push(y * 9 + x);
      return a;
    });
    // 궁성 대각선: 가운데 <-> 네 귀퉁이
    PDIAG[s] = []; CENTER[s] = false;
    if (inPal(s)) {
      const cr = r < 3 ? 1 : 8;
      if (r === cr && c === 4) { CENTER[s] = true; PDIAG[s] = [s - 10, s - 8, s + 8, s + 10]; }
      else if (r !== cr && c !== 4) PDIAG[s] = [cr * 9 + 4];
    }
    KSTEP[s] = inPal(s) ? RAY[s].map(a => a[0]).filter(t => t !== undefined && inPal(t)
      && (t / 9 | 0) < 3 === r < 3).concat(PDIAG[s]) : [];
    for (const side of [0, 1]) {
      const f = side ? 1 : -1, a = [];
      if (on(r + f, c)) a.push((r + f) * 9 + c);
      if (c > 0) a.push(s - 1);
      if (c < 8) a.push(s + 1);
      for (const t of PDIAG[s]) if ((t / 9 | 0) === r + f) a.push(t);
      PSTEP[side][s] = a;
      for (const t of a) PREV[side][t].push(s);
    }
    HSTEP[s] = []; ESTEP[s] = [];
    for (const [dr, dc] of DIR) for (const k of [-1, 1]) {
      const sr = dr || k, sc = dc || k;      // 대각선 방향
      const b1 = [r + dr, c + dc];
      const h = [b1[0] + sr, b1[1] + sc], e = [h[0] + sr, h[1] + sc];
      if (on(...h)) { const t = h[0] * 9 + h[1], q = b1[0] * 9 + b1[1]; HSTEP[s].push([t, q]); HREV[t].push([s, q]); }
      if (on(...e)) { const t = e[0] * 9 + e[1], q = b1[0] * 9 + b1[1], q2 = h[0] * 9 + h[1]; ESTEP[s].push([t, q, q2]); EREV[t].push([s, q, q2]); }
    }
  }

  class Janggi {
    constructor(form0, form1) {
      this.b = new Uint8Array(90);
      const put = (side, r, c, ty) => {     // r, c는 자기 자리에서 본 줄(뒤부터)과 칸(왼쪽부터)
        this.b[side ? r * 9 + (8 - c) : (9 - r) * 9 + c] = ty | side << 3;
      };
      [form0 || 0, form1 || 0].forEach((fi, side) => {
        const p = FORMS[fi].p;
        [R, p[0], p[1], A, 0, A, p[2], p[3], R].forEach((ty, c) => ty && put(side, 0, c, ty));
        put(side, 1, 4, K); put(side, 2, 1, C); put(side, 2, 7, C);
        for (let c = 0; c < 9; c += 2) put(side, 3, c, P);
      });
      this.turn = 0;
      this.reset();
    }
    static fromFen(fen) {                   // 시험용 (페어리 스톡피시 표기)
      const g = new Janggi(), [rows, t] = fen.split(' ');
      g.b.fill(0);
      rows.split('/').forEach((row, r) => {
        let c = 0;
        for (const ch of row) {
          if (ch >= '1' && ch <= '9') { c += +ch; continue; }
          g.b[r * 9 + c++] = ({ k: K, a: A, b: E, n: H, c: C, r: R, p: P })[ch.toLowerCase()] | (ch === ch.toLowerCase() ? 8 : 0);
        }
      });
      g.turn = t === 'b' ? 1 : 0;
      g.reset();
      return g;
    }
    reset() {
      this.king = [this.b.indexOf(K), this.b.indexOf(K | 8)];
      this.calm = 0;                         // 잡지 않고 지나간 수
      this.st = [];
      this.keys = [this.key()];
    }

    attacked(s, by) {
      if (s < 0) return false;                 // 배우기: 궁 없는 연습 판
      const b = this.b, c = by << 3;
      for (const ray of RAY[s]) {
        let i = 0;
        while (i < ray.length && !b[ray[i]]) i++;
        if (i === ray.length) continue;
        const x = b[ray[i]];
        if (x === (R | c)) return true;
        if ((x & 7) === C) continue;
        i++;
        while (i < ray.length && !b[ray[i]]) i++;
        if (i < ray.length && b[ray[i]] === (C | c)) return true;
      }
      for (const [h, q] of HREV[s]) if (b[h] === (H | c) && !b[q]) return true;
      for (const [e, q, q2] of EREV[s]) if (b[e] === (E | c) && !b[q] && !b[q2]) return true;
      for (const p of PREV[by][s]) if (b[p] === (P | c)) return true;
      for (const d of PDIAG[s]) {
        const x = b[d];
        if (x === (R | c)) return true;
        if (!CENTER[s]) {                    // 귀퉁이: 가운데를 지나 반대 귀퉁이
          const y = b[2 * d - s];
          if (!x && y === (R | c)) return true;
          if (x && (x & 7) !== C && y === (C | c)) return true;
        }
      }
      if (inPal(s)) for (const t of KSTEP[s]) if (b[t] === (K | c) || b[t] === (A | c)) return true;
      return false;
    }
    inCheck() { return this.attacked(this.king[this.turn], 1 - this.turn); }

    // 두 궁이 같은 세로줄에서 사이에 아무것도 없이 마주 봄
    facing() {
      const [a, b] = this.king;
      if (a < 0 || b < 0 || a % 9 !== b % 9) return false;
      for (let s = Math.min(a, b) + 9; s < Math.max(a, b); s += 9) if (this.b[s]) return false;
      return true;
    }

    pseudo(caps) {
      const b = this.b, side = this.turn, out = [];
      for (let s = 0; s < 90; s++) {
        const x = b[s];
        if (!x || x >> 3 !== side) continue;
        const ty = x & 7;
        const add = t => {
          const y = b[t];
          if (y ? y >> 3 !== side : !caps) out.push(s + t * 90);
        };
        if (ty === K || ty === A) KSTEP[s].forEach(add);
        else if (ty === P) PSTEP[side][s].forEach(add);
        else if (ty === H) { for (const [t, q] of HSTEP[s]) if (!b[q]) add(t); }
        else if (ty === E) { for (const [t, q, q2] of ESTEP[s]) if (!b[q] && !b[q2]) add(t); }
        else if (ty === R) {
          for (const ray of RAY[s]) for (const t of ray) { add(t); if (b[t]) break; }
          for (const d of PDIAG[s]) { add(d); if (!CENTER[s] && !b[d]) add(2 * d - s); }
        } else {
          const land = t => { if ((b[t] & 7) !== C) add(t); };
          for (const ray of RAY[s]) {
            let i = 0;
            while (i < ray.length && !b[ray[i]]) i++;
            if (i === ray.length || (b[ray[i]] & 7) === C) continue;
            for (i++; i < ray.length; i++) { land(ray[i]); if (b[ray[i]]) break; }
          }
          if (!CENTER[s]) for (const d of PDIAG[s]) if (b[d] && (b[d] & 7) !== C) land(2 * d - s);
        }
      }
      if (!caps && !this.inCheck()) out.push(PASS);
      return out;
    }

    make(m) {
      const u = { m, cap: 0, calm: this.calm, bik: this.facing() };
      if (m !== PASS) {
        const f = m % 90, t = m / 90 | 0, b = this.b;
        u.cap = b[t];
        b[t] = b[f]; b[f] = 0;
        if ((b[t] & 7) === K) this.king[this.turn] = t;
      }
      this.calm = u.cap ? 0 : this.calm + 1;
      this.st.push(u);
      this.turn = 1 - this.turn;
    }
    unmake() {
      const u = this.st.pop();
      this.turn = 1 - this.turn;
      this.calm = u.calm;
      if (u.m === PASS) return;
      const f = u.m % 90, t = u.m / 90 | 0, b = this.b;
      b[f] = b[t]; b[t] = u.cap;
      if ((b[f] & 7) === K) this.king[this.turn] = f;
    }
    tryMake(m) {
      this.make(m);
      if (this.attacked(this.king[1 - this.turn], this.turn)) { this.unmake(); return false; }
      return true;
    }
    legal() { return this.pseudo(false).filter(m => this.tryMake(m) && (this.unmake(), true)); }

    key() { return this.b.join(',') + '|' + this.turn; }
    repeats() { const k = this.key(); return this.keys.filter(x => x === k).length; }
    play(m) { this.make(m); this.keys.push(this.key()); }
    undo() { this.unmake(); this.keys.pop(); }

    // 빅장을 받은 쪽이 풀지 않고 둠
    bikDraw() { const u = this.st[this.st.length - 1]; return !!u && u.bik && this.facing(); }
    quickDraw() { return this.bikDraw() || this.calm >= 100; }

    status() {
      const check = this.inCheck();
      if (!this.legal().length) return { over: true, winner: 1 - this.turn, reason: 'mate', check };
      if (this.bikDraw()) return { over: true, winner: null, reason: 'bikjang' };
      if (!this.b.some(x => (x & 7) > A)) return { over: true, winner: null, reason: 'material' };
      if (this.calm >= 100) return { over: true, winner: null, reason: 'calm' };
      if (this.repeats() >= 3) return { over: true, winner: null, reason: 'repeat' };
      return { over: false, winner: null, check, bikjang: this.facing() };
    }

    score(side) {                            // 남은 기물 점수, 한은 덤 1.5
      let n = side ? 1.5 : 0;
      for (const x of this.b) if (x && x >> 3 === side) n += POINT[x & 7];
      return n;
    }

    order(m) {
      if (m === PASS) return -100;
      const v = this.b[m / 90 | 0];
      return v ? 1000 + (VAL[v & 7] || 20000) * 10 - VAL[this.b[m % 90] & 7] : 0;
    }
    evaluate() {
      const sc = [0, 0], ek = this.king;
      for (let s = 0; s < 90; s++) {
        const x = this.b[s];
        if (!x) continue;
        const ty = x & 7, side = x >> 3, r = s / 9 | 0, c = s % 9;
        const adv = side ? r : 9 - r, mid = 4 - Math.abs(4 - c);
        let v = VAL[ty];
        if (ty === K) v += adv === 0 ? 25 : 0;
        else if (ty === A) v += 10 - Math.abs(ek[side] - s) % 9;
        else if (ty === P) v += (adv < 8 ? adv * 6 : 10) + mid * 4;
        else if (ty === H) v += Math.min(adv, 6) * 7 + mid * 5;
        else if (ty === E) v += Math.min(adv, 4) * 5 + mid * 3;
        else if (ty === R) v += Math.min(adv, 7) * 4 + mid * 3 - (adv === 0 && (c === 0 || c === 8) ? 20 : 0);
        else v += c === 4 ? 30 : 0;
        if (ty > A) v += 8 - Math.abs((ek[1 - side] / 9 | 0) - r) - Math.abs(ek[1 - side] % 9 - c) / 2;
        sc[side] += v;
      }
      return sc[this.turn] - sc[1 - this.turn];
    }
    think(level) {
      return Search.think(this, level === 'easy' ? { ms: 600, noise: 160 } : { ms: 1000, depth: 12 });
    }

    from(m) { return m === PASS ? -1 : m % 90; }
    to(m) { return m === PASS ? -1 : m / 90 | 0; }
    promo() { return 0; }
    isCap(m) { return m !== PASS && !!this.b[m / 90 | 0]; }
    owner(s) { return this.b[s] ? this.b[s] >> 3 : -1; }
    describe(s) {
      const x = this.b[s], n = (x & 7) === P && x >> 3 ? '병' : NAMES[x & 7];
      return `${(s / 9 | 0) + 1}째 줄 ${s % 9 + 1}째 칸 ` + (x ? '초한'[x >> 3] + ' ' + n : '빈자리');
    }
  }
  Janggi.PASS = PASS; Janggi.FORMS = FORMS; Janggi.T = { K, A, E, H, C, R, P };
  root.Janggi = Janggi;
})(typeof self !== 'undefined' ? self : this);

// 오목 규칙. 15×15, 흑 = 0(먼저), 백 = 1
(function (root) {
  'use strict';
  const S = 15, N = S * S;
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const WINS = [], THRU = Array.from({ length: N }, () => []), NEAR = [];
  for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
    for (const [dr, dc] of DIRS) {
      const er = r + dr * 4, ec = c + dc * 4;
      if (er >= S || ec >= S || ec < 0) continue;
      const w = [0, 1, 2, 3, 4].map(k => (r + dr * k) * S + c + dc * k);
      w.forEach(i => THRU[i].push(WINS.length));
      WINS.push(w);
    }
    const near = [];
    for (let y = Math.max(0, r - 2); y <= Math.min(S - 1, r + 2); y++)
      for (let x = Math.max(0, c - 2); x <= Math.min(S - 1, c + 2); x++) near.push(y * S + x);
    NEAR.push(near);
  }
  const EV = [0, 1, 10, 60, 400, 0];            // 판 평가
  const GAIN = [1, 8, 60, 500, 20000, 0];       // 수 순서
  const WIN = 1000000, STOP = {};

  class Omok {
    constructor(rule33) {
      this.rule33 = rule33 !== false;
      this.b = new Int8Array(N).fill(-1);
      this.turn = 0;
      this.st = [];
      this.cnt = [new Uint8Array(WINS.length), new Uint8Array(WINS.length)];
      this.sc = [0, 0];
      this.n4 = [0, 0];
      this.n5 = [0, 0];
      this.near = new Uint8Array(N);
    }
    _shift(i, s, d) {
      const a = this.cnt[s], o = this.cnt[1 - s];
      for (const w of THRU[i]) {
        const x = a[w], y = x + d;
        a[w] = y;
        if (o[w]) {                              // 막혀 있던 줄
          if (d > 0 ? x === 0 : y === 0) {       // 상대 줄이 막히거나 풀림
            this.sc[1 - s] -= d * EV[o[w]];
            if (o[w] === 4) this.n4[1 - s] -= d;
          }
          continue;
        }
        this.sc[s] += EV[y] - EV[x];
        if (x === 4) this.n4[s]--; if (y === 4) this.n4[s]++;
        if (x === 5) this.n5[s]--; if (y === 5) this.n5[s]++;
      }
      for (const j of NEAR[i]) this.near[j] += d;
    }
    make(i) { const s = this.turn; this.b[i] = s; this._shift(i, s, 1); this.st.push(i); this.turn = 1 - s; }
    unmake() { const i = this.st.pop(), s = this.turn = 1 - this.turn; this.b[i] = -1; this._shift(i, s, -1); }
    play(i) { this.make(i); }
    undo() { this.unmake(); }

    makesFive(i, s) { return THRU[i].some(w => this.cnt[s][w] === 4 && !this.cnt[1 - s][w]); }

    // i에 두었을 때 이 방향이 '열린 3'인가: 한 수 더 두면 양쪽이 트인 4가 되고, 아직 4는 아님
    _openThree(i, s, [dr, dc]) {
      const r = i / S | 0, c = i % S, v = [];
      for (let k = -5; k <= 5; k++) {
        const y = r + dr * k, x = c + dc * k;
        v.push(k === 0 ? 1 : y < 0 || x < 0 || y >= S || x >= S ? 2 : this.b[y * S + x] === -1 ? 0 : this.b[y * S + x] === s ? 1 : 2);
      }
      let three = false;
      for (let k = 1; k <= 9; k++) {
        if (v[k]) continue;
        v[k] = 1;
        let a = 5, b = 5;
        while (a > 0 && v[a - 1] === 1) a--;
        while (b < 10 && v[b + 1] === 1) b++;
        v[k] = 0;
        if (b - a >= 4) return false;            // 이미 4 (다음 수에 다섯)
        if (b - a === 3 && k >= a && k <= b && v[a - 1] === 0 && v[b + 1] === 0) three = true;
      }
      return three;
    }
    forbidden(i, s = this.turn) {
      if (!this.rule33 || this.b[i] !== -1 || this.makesFive(i, s)) return false;
      let n = 0;
      for (const d of DIRS) if (this._openThree(i, s, d)) n++;
      return n >= 2;
    }
    legal() {
      const out = [];
      if (this.n5[0] || this.n5[1]) return out;
      for (let i = 0; i < N; i++) if (this.b[i] === -1 && !this.forbidden(i)) out.push(i);
      return out;
    }
    status() {
      for (const s of [0, 1]) if (this.n5[s]) return { over: true, winner: s, reason: 'five' };
      if (this.st.length === N || (this.st.length > 100 && !this.legal().length)) return { over: true, winner: null, reason: 'full' };
      return { over: false, winner: null };
    }
    line() {                                     // 이긴 다섯 알
      const out = new Set();
      WINS.forEach((w, k) => { if (this.cnt[0][k] === 5 || this.cnt[1][k] === 5) w.forEach(i => out.add(i)); });
      return out;
    }

    _gain(i, s) {
      const a = this.cnt[s], o = this.cnt[1 - s];
      let v = 0;
      for (const w of THRU[i]) {
        if (!o[w]) v += GAIN[a[w]];
        if (!a[w]) v += GAIN[o[w]] * 0.9;
      }
      return v;
    }
    _cands(max) {
      const s = this.turn, l = [];
      for (let i = 0; i < N; i++) if (this.near[i] && this.b[i] === -1) l.push({ i, v: this._gain(i, s) });
      l.sort((x, y) => y.v - x.v);
      const out = [];
      for (const x of l) { if (!this.forbidden(x.i)) { out.push(x.i); if (out.length === max) break; } }
      return out;
    }
    _fourCells(s) {
      const out = new Set();
      for (let w = 0; w < WINS.length; w++)
        if (this.cnt[s][w] === 4 && !this.cnt[1 - s][w]) out.add(WINS[w].find(i => this.b[i] === -1));
      return [...out];
    }

    think(level) {
      if (!this.st.length) return 112;
      const s = this.turn;
      const own = this._fourCells(s);
      if (own.length) return own[0];
      const ok = this.legal();
      if (!ok.length) return null;
      if (level === 'easy') {
        let best = ok[0], bv = -1;
        for (const i of ok) {
          if (!this.near[i]) continue;
          const v = this._gain(i, s) * (0.35 + Math.random() * 0.65);
          if (v > bv) { bv = v; best = i; }
        }
        return best;
      }
      const end = Date.now() + 900, base = this.st.length;
      let nodes = 0;
      const ab = (d, a, b, ply) => {
        if ((++nodes & 127) === 0 && Date.now() > end) throw STOP;
        const t = this.turn, o = 1 - t;
        if (this.n5[o]) return -(WIN - ply);
        if (this.st.length === N) return 0;
        if (this.n4[t]) return WIN - ply - 1;
        let list;
        if (this.n4[o]) {
          list = this._fourCells(o);
          if (list.length > 1 || this.forbidden(list[0])) return -(WIN - ply - 2);
          if (ply < 20) d++;
        } else if (d <= 0) return this.sc[t] * 1.6 - this.sc[o];
        else list = this._cands(9);
        if (!list.length) return 0;
        for (const i of list) {
          this.make(i);
          const v = -ab(d - 1, -b, -a, ply + 1);
          this.unmake();
          if (v >= b) return v;
          if (v > a) a = v;
        }
        return a;
      };
      const block = this._fourCells(1 - s).filter(i => !this.forbidden(i));
      let list = block.length ? block : this._cands(14);
      if (!list.length) list = ok;
      let best = list[0];
      try {
        for (let d = 2; d <= 10 && list.length > 1; d++) {
          let a = -WIN * 2;
          const val = new Map();
          for (const i of list) {
            this.make(i);
            const v = -ab(d - 1, -WIN * 2, -a, 1);
            this.unmake();
            val.set(i, v > a ? v : -Infinity);
            if (v > a) { a = v; best = i; }
          }
          list.sort((x, y) => (y === best) - (x === best) || (val.get(y) > val.get(x) ? 1 : val.get(y) < val.get(x) ? -1 : 0));
          if (Math.abs(a) > WIN - 100) break;
        }
      } catch (e) {
        if (e !== STOP) throw e;
        while (this.st.length > base) this.unmake();
      }
      return best;
    }

    from() { return -1; }
    to(m) { return m; }
    promo() { return 0; }
    isCap() { return false; }
    owner(i) { return this.b[i]; }
    describe(i) { return `${(i / S | 0) + 1}째 줄 ${i % S + 1}째 칸 ` + (this.b[i] < 0 ? '빈자리' : ['흑', '백'][this.b[i]]); }
  }
  Omok.S = S;
  root.Omok = Omok;
})(typeof self !== 'undefined' ? self : this);
