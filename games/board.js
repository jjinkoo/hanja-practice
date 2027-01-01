// 판과 기물을 SVG로 그린다. view: { flip, sel, targets(Map 칸→잡기 여부), last, check, ghost, bans, line, hangul, hit, cursor, anim }
(function (root) {
  'use strict';

  // 체스 기물 (100×100 칸 기준)
  const BASE = 'M25 88v-6q0-6 7-6h36q7 0 7 6v6z';
  const MEN = [null,
    `<circle cx="50" cy="34" r="12"/><path d="M42 45h16q4 0 4 4t-5 5q1 13 11 22H32q10-9 11-22-5-1-5-5t4-4z"/><path d="${BASE}"/>`,
    `<path d="M34 76c0-15 15-20 14-31-6 4-13 5-18 9-5 3-10-2-8-8 5-8 7-16 15-22l1-12 10 7c19 1 28 18 26 38-1 8-3 13-3 19z"/><circle class="d" cx="41" cy="33" r="2.6"/><path class="l" d="M55 28q12 8 11 28"/><path d="${BASE}"/>`,
    `<circle cx="50" cy="16" r="5.5"/><path d="M50 21c14 11 18 21 12 31q-2 4-5 5l3 12 8 7H32l8-7 3-12q-3-1-5-5c-6-10-2-20 12-31z"/><path class="l" d="M50 32v14M43 39h14"/><path d="${BASE}"/>`,
    `<path d="M29 20h10v7h6v-7h10v7h6v-7h10v17l-7 6v25l5 8H31l5-8V43l-7-6z"/><path class="l" d="M36 43h28M36 68h28"/><path d="${BASE}"/>`,
    `<path d="M21 31l13 27 2 18h28l2-18 13-27-15 16-4-24-10 22-10-22-4 24z"/><circle cx="20" cy="28" r="4.6"/><circle cx="40" cy="20" r="4.6"/><circle cx="60" cy="20" r="4.6"/><circle cx="80" cy="28" r="4.6"/><path class="l" d="M35 66q15-5 30 0"/><path d="${BASE}"/>`,
    `<path d="M47 9h6v6h6v6h-6v9h-6v-9h-6v-6h6z"/><path d="M50 34c7-9 28-7 27 10-1 12-10 16-12 32H35c-2-16-11-20-12-32-1-17 20-19 27-10z"/><path class="l" d="M50 35v18M36 66q14-5 28 0"/><path d="${BASE}"/>`,
  ];

  const HANJA = [['', '楚', '士', '象', '馬', '包', '車', '卒'], ['', '漢', '士', '象', '馬', '包', '車', '兵']];
  const HANGUL = [['', '초', '사', '상', '마', '포', '차', '졸'], ['', '한', '사', '상', '마', '포', '차', '병']];

  const svg = (w, h, cls, body, label) =>
    `<svg class="board ${cls}" viewBox="0 0 ${w} ${h}" role="group" aria-label="${label}">${body}</svg>`;

  function moved(v, i, xy) {
    if (!v.anim || v.anim[1] !== i || v.anim[0] < 0) return '';
    const [x0, y0] = xy(v.anim[0]), [x1, y1] = xy(i);
    return ` class="slide" style="--dx:${x0 - x1}px;--dy:${y0 - y1}px"`;
  }
  function hits(v, pos, n, xy, w, skip) {
    let s = '';
    for (const i of v.stars || []) { const [x, y] = xy(i); s += `<text class="goal" x="${x}" y="${y + w * 0.27}" font-size="${w * 0.8}">★</text>`; }
    for (const i of v.point || []) { const [x, y] = xy(i); s += `<circle class="point" cx="${x}" cy="${y}" r="${w * 0.49}"/>`; }
    if (!v.hit) return s;
    for (let i = 0; i < n; i++) {
      if (skip && skip(i)) continue;
      const [x, y] = xy(i);
      const extra = v.sel === i ? ', 고름' : v.targets && v.targets.has(i) ? ', 둘 수 있음' : v.bans && v.bans.has(i) ? ', 금수' : '';
      s += `<rect class="hit" data-i="${i}" x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" role="button" tabindex="${v.cursor === i ? 0 : -1}" aria-label="${pos.describe(i)}${extra}"/>`;
    }
    return s;
  }

  const Chess = {
    cols: 8, rows: 8,
    at: (c, r, flip) => flip ? (7 - r) * 16 + 7 - c : r * 16 + c,
    where: (i, flip) => flip ? [7 - (i & 7), 7 - (i >> 4)] : [i & 7, i >> 4],
    draw(pos, v) {
      const xy = i => { const [c, r] = Chess.where(i, v.flip); return [c * 100 + 50, r * 100 + 50]; };
      const sq = (i, cls) => { const [x, y] = xy(i); return `<rect class="${cls}" x="${x - 50}" y="${y - 50}" width="100" height="100"/>`; };
      let s = '<rect class="light" width="800" height="800"/>', men = '';
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++)
        if (r + c & 1) s += `<rect class="dark" x="${c * 100}" y="${r * 100}" width="100" height="100"/>`;
      if (v.hit) for (let k = 0; k < 8; k++) {
        s += `<text class="co ${k & 1 ? 'on-l' : 'on-d'}" x="${k * 100 + 91}" y="793">${'abcdefgh'[v.flip ? 7 - k : k]}</text>`;
        s += `<text class="co ${k & 1 ? 'on-d' : 'on-l'}" x="9" y="${k * 100 + 23}">${v.flip ? k + 1 : 8 - k}</text>`;
      }
      for (const i of v.last || []) if (i >= 0) s += sq(i, 'last');
      if (v.check >= 0) s += sq(v.check, 'check');
      if (v.sel >= 0) s += sq(v.sel, 'sel');
      for (let i = 0; i < 120; i++) {
        if (i & 0x88 || !pos.b[i]) continue;
        const [x, y] = xy(i), p = pos.b[i];
        men += `<g transform="translate(${x - 50} ${y - 50})"><g${moved(v, i, xy)}><g class="man ${p >> 3 ? 'blk' : 'wht'}">${MEN[p & 7]}</g></g></g>`;
      }
      s += men;
      for (const [i, cap] of v.targets || []) {
        const [x, y] = xy(i);
        s += cap ? `<circle class="ring" cx="${x}" cy="${y}" r="43"/>` : `<circle class="dot" cx="${x}" cy="${y}" r="16"/>`;
      }
      return svg(800, 800, 'chess', s + hits(v, pos, 120, xy, 100, i => i & 0x88), '체스판');
    },
    man: (ty, side) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="man ${side ? 'blk' : 'wht'}">${MEN[ty]}</g></svg>`,
  };

  const oct = r => { const k = r * 0.44; return `M${-k} ${-r}H${k}L${r} ${-k}V${k}L${k} ${r}H${-k}L${-r} ${k}V${-k}z`; };
  const SIZE = [0, 48, 33, 41, 41, 41, 41, 33];
  const janggiMan = (x, hangul) => {
    const ty = x & 7, side = x >> 3, r = SIZE[ty];
    return `<path class="wood" d="${oct(r)}"/><path class="rim" d="${oct(r - 5)}"/><text class="${side ? 'han' : 'cho'}${hangul ? ' ko' : ''}" font-size="${r * 1.24}" y="${r * 0.43}">${(hangul ? HANGUL : HANJA)[side][ty]}</text>`;
  };
  const Janggi = {
    cols: 9, rows: 10,
    at: (c, r, flip) => flip ? 89 - (r * 9 + c) : r * 9 + c,
    where: (i, flip) => { if (flip) i = 89 - i; return [i % 9, i / 9 | 0]; },
    draw(pos, v) {
      const px = c => c * 100 + 60, xy = i => { const [c, r] = Janggi.where(i, v.flip); return [px(c), px(r)]; };
      let d = '';
      for (let r = 0; r < 10; r++) d += `M60 ${px(r)}H860`;
      for (let c = 0; c < 9; c++) d += `M${px(c)} 60V960`;
      for (const r of [0, 7]) d += `M360 ${px(r)}l200 200M560 ${px(r)}l-200 200`;
      let marks = '';
      for (const r of [3, 6]) for (let c = 0; c < 9; c += 2) marks += `M${px(c) - 9} ${px(r) - 9}l18 18m0 -18l-18 18`;
      for (const r of [2, 7]) for (const c of [1, 7]) marks += `M${px(c) - 9} ${px(r) - 9}l18 18m0 -18l-18 18`;
      let s = `<rect class="table" width="920" height="1020" rx="14"/><path class="grid" d="${d}"/><path class="grid thick" d="${marks}"/><rect class="grid thick" x="60" y="60" width="800" height="900"/>`;
      const halo = (i, cls) => { const [x, y] = xy(i), p = pos.b[i]; return `<path class="${cls}" transform="translate(${x} ${y})" d="${oct(p ? SIZE[p & 7] + 7 : 24)}"/>`; };
      for (const i of v.last || []) if (i >= 0) s += halo(i, 'last');
      if (v.check >= 0) s += halo(v.check, 'check');
      if (v.sel >= 0) s += halo(v.sel, 'sel');
      for (let i = 0; i < 90; i++) {
        if (!pos.b[i]) continue;
        const [x, y] = xy(i);
        s += `<g transform="translate(${x} ${y})"><g${moved(v, i, xy)}>${janggiMan(pos.b[i], v.hangul)}</g></g>`;
      }
      for (const [i, cap] of v.targets || []) {
        const [x, y] = xy(i);
        s += cap ? `<circle class="ring" cx="${x}" cy="${y}" r="47"/>` : `<circle class="dot" cx="${x}" cy="${y}" r="17"/>`;
      }
      return svg(920, 1020, 'janggi', s + hits(v, pos, 90, xy, 100), '장기판');
    },
    // 차림 고르기용 뒷줄 그림
    row: (form, side, hangul) => {
      const T = root.Janggi.T, p = root.Janggi.FORMS[form].p;
      const all = [T.R, p[0], p[1], T.A, 0, T.A, p[2], p[3], T.R];
      return `<svg viewBox="0 0 810 90" aria-hidden="true" class="janggi">${all.map((t, c) => t ? `<g transform="translate(${c * 90 + 45} 45)" opacity="${t === T.H || t === T.E ? 1 : 0.35}">${janggiMan(t | side << 3, hangul)}</g>` : '').join('')}</svg>`;
    },
  };

  const Omok = {
    cols: 15, rows: 15,
    at: (c, r) => r * 15 + c,
    where: i => [i % 15, i / 15 | 0],
    draw(pos, v) {
      const px = c => c * 60 + 40, xy = i => [px(i % 15), px(i / 15 | 0)];
      let d = '';
      for (let k = 0; k < 15; k++) d += `M40 ${px(k)}H880M${px(k)} 40V880`;
      let s = `<rect class="table" width="920" height="920" rx="14"/><path class="grid" d="${d}"/>`;
      for (const i of [48, 56, 112, 168, 176]) { const [x, y] = xy(i); s += `<circle class="star" cx="${x}" cy="${y}" r="7"/>`; }
      const stone = (i, side, cls) => { const [x, y] = xy(i); return `<circle class="stone ${side ? 'w' : 'b'} ${cls}" cx="${x}" cy="${y}" r="27"/>`; };
      for (let i = 0; i < 225; i++) if (pos.b[i] >= 0) s += stone(i, pos.b[i], v.anim && v.anim[1] === i ? 'pop' : '');
      for (const i of v.bans || []) { const [x, y] = xy(i); s += `<path class="ban" d="M${x - 11} ${y - 11}l22 22m0 -22l-22 22"/>`; }
      if (v.last && v.last[1] >= 0) { const [x, y] = xy(v.last[1]); s += `<circle class="lastdot" cx="${x}" cy="${y}" r="8"/>`; }
      for (const i of v.line || []) { const [x, y] = xy(i); s += `<circle class="ring" cx="${x}" cy="${y}" r="27"/>`; }
      if (v.ghost >= 0) { const [x, y] = xy(v.ghost); s += stone(v.ghost, pos.turn, 'ghost') + `<path class="aim" d="M${x} 40V${y - 30}M${x} ${y + 30}V880M40 ${y}H${x - 30}M${x + 30} ${y}H880"/><circle class="ring" cx="${x}" cy="${y}" r="31"/>`; }
      return svg(920, 920, 'omok' + (pos.turn ? ' tw' : ' tb'), s + hits(v, pos, 225, xy, 60), '오목판');
    },
  };

  root.Boards = { chess: Chess, janggi: Janggi, omok: Omok };
})(typeof self !== 'undefined' ? self : this);
