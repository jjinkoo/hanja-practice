
// ===== 입체 판 (WebGL) =====
// 쓰는 법: const b = new Board3D(); b.set(game, pos, view); b.canvas를 화면에 붙인다. 가만히 있으면 다시 그리지 않는다.
(function (root) {
  'use strict';
  const { sin, cos, min, max, abs, PI, sqrt } = Math;
  const clamp = (v, a, b) => max(a, min(b, v));
  const ease = t => 1 - (1 - t) ** 3;
  const EL_MAX = 1.4, YAW_MAX = 1.05;       // el: 내려다보는 각도(라디안), yaw: 돌린 각도

  // 판마다: 윗면 크기(w, d)와 두께, 옆면 색
  const SLAB = {
    chess: { w: 8.9, d: 8.9, th: 0.55, side: [0.16, 0.21, 0.42], h: 0.82, el: 0.88, lo: 0.82, far: 4.5, asp: 0.8 },
    janggi: { w: 9.5, d: 10.5, th: 0.7, side: [0.70, 0.49, 0.25], h: 0.3, el: 1.02, lo: 0.9, far: 2.9, asp: 0.9 },
    omok: { w: 15.7, d: 15.7, th: 1.5, side: [0.72, 0.51, 0.26], h: 0.35, el: 1.0, lo: 0.9, far: 2.9, asp: 0.87 },
  };
  const OCT = [0, 0.47, 0.335, 0.415, 0.415, 0.415, 0.415, 0.335];
  // 체스 기물의 [밑 반지름, 위 반지름, 높이]. 누른 자리 찾기에 쓴다
  const BODY = [null, [0.3, 0.11, 0.52], [0.3, 0.16, 0.66], [0.3, 0.06, 0.7], [0.3, 0.19, 0.57], [0.31, 0.14, 0.74], [0.31, 0.06, 0.8]], MAN = 0.87;   // MAN: 체스 기물 크기

  /* ---------- 모양 만들기: [x,y,z, nx,ny,nz, u,v]. u=-1이면 v는 밝기 ---------- */
  function lathe(profile, seg, flat, out = [], cx = 0, cy = 0, cz = 0) {
    const N = [];
    for (let i = 0; i + 1 < profile.length; i++) {
      const dx = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = sqrt(dx * dx + dy * dy) || 1;
      N.push([dy / l, -dx / l]);
    }
    const nAt = (i, j) => {                       // 꼭짓점 j에서 조각 i의 법선 (완만하면 이웃과 섞음)
      const a = N[i], b = N[j === i ? i - 1 : i + 1];
      if (flat || !b || a[0] * b[0] + a[1] * b[1] < 0.55) return a;
      const x = a[0] + b[0], y = a[1] + b[1], l = sqrt(x * x + y * y);
      return [x / l, y / l];
    };
    const off = flat ? PI / seg : 0;
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], n0 = nAt(i, i), n1 = nAt(i, i + 1);
      for (let k = 0; k < seg; k++) {
        const a = k / seg * 2 * PI + off, b = (k + 1) / seg * 2 * PI + off, m = (a + b) / 2;
        const p = (r, y, t, n) => [cx + r * sin(t), cy + y, cz + r * cos(t), n[0] * sin(flat ? m : t), n[1], n[0] * cos(flat ? m : t), -1, 1];
        const A = p(r0, y0, a, n0), B = p(r0, y0, b, n0), C = p(r1, y1, b, n1), D = p(r1, y1, a, n1);
        if (r0 > 0) out.push(...A, ...B, ...C);
        if (r1 > 0) out.push(...A, ...C, ...D);
      }
    }
    return out;
  }
  function ball(out, x, y, z, r, shade = 1) {
    const s = out.length, p = [];
    for (let i = 0; i <= 8; i++) p.push([r * sin(i / 8 * PI), -r * cos(i / 8 * PI)]);
    lathe(p, 12, false, out, x, y, z);
    for (let i = s + 7; i < out.length; i += 8) out[i] = shade;
  }
  function box(out, x, y, z, w, h, d, tilt = 0, shade = 1) {
    const c = cos(tilt), s = sin(tilt), rot = (a, b) => [a * c - b * s, a * s + b * c];
    for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const u = nx ? [0, 1, 0] : [1, 0, 0], v = nz ? [0, 1, 0] : nx ? [0, 0, 1] : [0, 0, 1];
      const q = (a, b) => {
        const px = (nx + u[0] * a + v[0] * b) * w / 2, py = (ny + u[1] * a + v[1] * b) * h / 2, pz = (nz + u[2] * a + v[2] * b) * d / 2;
        const [X, Y] = rot(px, py), [NX, NY] = rot(nx, ny);
        return [x + X, y + Y, z + pz, NX, NY, nz, -1, shade];
      };
      out.push(...q(-1, -1), ...q(1, -1), ...q(1, 1), ...q(-1, -1), ...q(1, 1), ...q(-1, 1));
    }
  }
  // 오목한 다각형도 나누는 귀 자르기
  function triangulate(P) {
    const idx = P.map((_, i) => i), out = [];
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let guard = 0;
    while (idx.length > 2 && guard++ < 500) {
      for (let i = 0; i < idx.length; i++) {
        const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
        if (cr(P[a], P[b], P[c]) <= 0) continue;
        if (idx.some(k => k !== a && k !== b && k !== c && cr(P[a], P[b], P[k]) >= 0 && cr(P[b], P[c], P[k]) >= 0 && cr(P[c], P[a], P[k]) >= 0)) continue;
        out.push(a, b, c); idx.splice(i, 1); break;
      }
    }
    return out;
  }
  function extrude(out, P, half, bevel) {
    const n = P.length;
    const inner = P.map((p, i) => {
      const a = P[(i + n - 1) % n], b = P[(i + 1) % n];
      let x = -(b[1] - a[1]), y = b[0] - a[0]; const l = sqrt(x * x + y * y);
      return [p[0] + x / l * bevel, p[1] + y / l * bevel];
    });
    const quad = (a, b, c, d, n1, n2) => { const v = (p, q) => [...p, ...q, -1, 1]; out.push(...v(a, n1), ...v(b, n2), ...v(c, n2), ...v(a, n1), ...v(c, n2), ...v(d, n1)); };
    const side = half - bevel, norm = i => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = sqrt(x * x + y * y); return [x / l, y / l]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = norm(i), b = norm(j), h = 0.7071;
      quad([...P[i], -side], [...P[j], -side], [...P[j], side], [...P[i], side], [...a, 0], [...b, 0]);
      for (const s of [1, -1]) quad([...P[i], side * s], [...P[j], side * s], [...inner[j], half * s], [...inner[i], half * s], [a[0] * h, a[1] * h, h * s], [b[0] * h, b[1] * h, h * s]);
    }
    for (const i of triangulate(inner)) out.push(...inner[i], half, 0, 0, 1, -1, 1);
    for (const i of triangulate(inner)) out.push(...inner[i], -half, 0, 0, -1, -1, 1);
  }

  const FOOT = [[0, 0], [0.335, 0], [0.345, 0.04], [0.32, 0.09], [0.25, 0.115], [0.255, 0.145], [0.2, 0.18]];
  const arc = (cy, r, from = 0.25) => Array.from({ length: 9 }, (_, i) => { const a = (from + (1 - from) * i / 8) * PI; return [r * sin(a), cy - r * cos(a)]; });
  const SHAPE = {
    chess1: () => lathe([...FOOT, [0.13, 0.25], [0.1, 0.34], [0.175, 0.37], [0.175, 0.39], [0.09, 0.405], ...arc(0.49, 0.125)], 28),
    chess4: () => {
      const o = lathe([...FOOT, [0.165, 0.28], [0.155, 0.42], [0.215, 0.46], [0.225, 0.48], [0.225, 0.6], [0.15, 0.6], [0.15, 0.54], [0, 0.54]], 28);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; box(o, 0.185 * sin(a), 0.63, 0.185 * cos(a), 0.09, 0.08, 0.09); }
      return o;
    },
    chess3: () => {
      const o = lathe([...FOOT, [0.13, 0.27], [0.095, 0.43], [0.175, 0.46], [0.175, 0.48], [0.1, 0.5], [0.145, 0.57], [0.135, 0.64], [0.09, 0.71], [0.03, 0.76], ...arc(0.785, 0.04)], 28);
      box(o, 0.075, 0.65, 0, 0.15, 0.022, 0.3, 0.9, 0.35);
      return o;
    },
    chess5: () => {
      const o = lathe([...FOOT, [0.145, 0.28], [0.11, 0.5], [0.185, 0.535], [0.185, 0.56], [0.11, 0.58], [0.135, 0.65], [0.215, 0.765], [0.195, 0.785], [0.13, 0.75], [0, 0.77]], 28);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; ball(o, 0.2 * sin(a), 0.785, 0.2 * cos(a), 0.036); }
      ball(o, 0, 0.8, 0, 0.065);
      return o;
    },
    chess6: () => {
      const o = lathe([...FOOT, [0.155, 0.28], [0.125, 0.52], [0.2, 0.555], [0.2, 0.58], [0.125, 0.6], [0.15, 0.67], [0.195, 0.76], [0.16, 0.79], [0.06, 0.82], [0, 0.825]], 28);
      box(o, 0, 0.9, 0, 0.055, 0.18, 0.055); box(o, 0, 0.91, 0, 0.16, 0.055, 0.055);
      return o;
    },
    chess2: () => {
      const o = lathe([...FOOT, [0, 0.19]], 28);
      extrude(o, [[0.17, 0.16], [0.2, 0.34], [0.18, 0.5], [0.11, 0.63], [0.03, 0.69], [0.0, 0.77], [-0.05, 0.69], [-0.12, 0.65], [-0.18, 0.56], [-0.27, 0.47], [-0.27, 0.41], [-0.21, 0.375], [-0.13, 0.42], [-0.05, 0.43], [-0.07, 0.35], [-0.14, 0.26], [-0.17, 0.16]], 0.1, 0.028);
      for (const s of [1, -1]) { ball(o, -0.1, 0.575, 0.095 * s, 0.022, 0.15); ball(o, -0.235, 0.455, 0.085 * s, 0.014, 0.3); }
      for (let k = 0; k < 4; k++) box(o, [0.1, 0.155, 0.185, 0.19][k], [0.6, 0.52, 0.43, 0.33][k], 0, 0.05, 0.05, 0.12, [0.7, 0.4, 0.2, 0][k], 0.72);
      return o;
    },
    oct: () => {                                     // 반지름 1, 높이 1. 윗면에 글자
      const k = 1 / cos(PI / 8), o = lathe([[0, 0], [0.93 * k, 0], [k, 0.16], [k, 0.72], [0.9 * k, 1]], 8, true), r = 0.9 * k;
      for (let i = 0; i < 8; i++) {
        const p = t => { const a = (t + 0.5) / 8 * 2 * PI, x = r * sin(a), z = r * cos(a); return [x, 1, z, 0, 1, 0, x / 2 + 0.5, z / 2 + 0.5]; };
        o.push(0, 1, 0, 0, 1, 0, 0.5, 0.5, ...p(i), ...p(i + 1));
      }
      return o;
    },
    stone: () => lathe(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI; return [0.46 * sin(a) ** 0.85, 0.17 - 0.17 * cos(a)]; }), 32),
    slab: () => {                                    // 1×1, 높이 1, 윗면이 y = 0
      const o = []; box(o, 0, -0.5, 0, 1, 1, 1);
      for (let i = 0; i < o.length; i += 8) if (o[i + 4] === 1) { o[i + 6] = o[i] + 0.5; o[i + 7] = o[i + 2] + 0.5; }
      return o;
    },
    plane: () => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => [x, 0, z, 0, 1, 0, x, z]),
  };

  /* ---------- 셰이더 ---------- */
  const VS = `attribute vec3 p,n;attribute vec2 t;uniform mat4 VP,LP;uniform vec3 pos,scl;uniform float rot;uniform vec4 uvr;
varying vec3 wN,wP,sP;varying vec2 uv;varying float shade;
void main(){float c=cos(rot),s=sin(rot);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 w=R*(p*scl)+pos;wP=w;wN=R*(n/scl);
shade=t.x<-.5?t.y:-1.;uv=uvr.xy+t*uvr.zw;vec4 l=LP*vec4(w+normalize(wN)*.02,1.);sP=l.xyz*.5+.5;gl_Position=VP*vec4(w,1.);}`;
  const FS = `precision highp float;varying vec3 wN,wP,sP;varying vec2 uv;varying float shade;
uniform vec3 col,eye,sun;uniform sampler2D tex,shm;uniform float mode,gloss,alpha,hasSh;
float dep(vec2 q){vec4 d=texture2D(shm,q);return dot(d,vec4(1.,1./255.,1./65025.,1./16581375.));}
float lit(){if(hasSh<.5||sP.x<.01||sP.x>.99||sP.y<.01||sP.y>.99)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(sP.z-.0035,dep(sP.xy+vec2(float(i),float(j))*.0009));return s/9.;}
void main(){float L=lit();if(mode>1.5){float f=1.-smoothstep(.55,1.,length(uv));gl_FragColor=vec4(0.,0.,0.,(1.-L)*.3*f);return;}
vec3 b=col;if(shade>-.5)b*=shade;else if(mode>.5)b=texture2D(tex,uv).rgb;
vec3 N=normalize(wN),V=normalize(eye-wP);float d=max(dot(N,sun),0.)*L;vec3 H=normalize(sun+V);
vec3 c=b*(mix(.38,.56,N.y*.5+.5)+.47*d)+vec3(gloss*pow(max(dot(N,H),0.),42.)*L)+vec3(gloss*.25*pow(1.-max(dot(N,V),0.),3.));
gl_FragColor=vec4(c*alpha,alpha);}`;
  const FSD = `precision highp float;varying vec3 wN,wP,sP;varying vec2 uv;varying float shade;
void main(){vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}`;

  const SUN = (() => { const v = [-0.42, 1, 0.3], l = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2); return v.map(x => x / l); })();
  const TEX = 2048;

  class Board3D {
    constructor() {
      const cv = this.canvas = document.createElement('canvas');
      cv.className = 'gl'; cv.setAttribute('aria-hidden', 'true');
      const gl = this.gl = Board3D.off ? null : cv.getContext('webgl', { alpha: true, antialias: true });
      if (!gl) throw Error('no webgl');
      const shader = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
      const prog = fs => {
        const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
        ['p', 'n', 't'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
        const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
        return { p, u };
      };
      this.main = prog(FS); this.depth = prog(FSD);
      this.mesh = {};
      [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i));
      gl.enable(gl.DEPTH_TEST);
      this._shadowMap();
      this.topC = Object.assign(document.createElement('canvas'), { width: TEX, height: TEX });
      this.topT = gl.createTexture(); this.atlas = {};
      this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      this.cam = { yaw: 0, el: 1, zoom: 1, px: 0, py: 0 }; this.goal = null; this.flat = false;
      this.items = []; this.ghosts = []; this.game = null; this.raf = 0; this.onTap = null; this.onLost = null;
      this.calm = root.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; if (this.onLost) this.onLost(); });
      this._pointer();
      if (root.ResizeObserver) new ResizeObserver(() => this.draw()).observe(cv);
    }
    _shadowMap() {
      const gl = this.gl, S = this.shS = 2048 <= gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) ? 2048 : 1024;
      this.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      this.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shT, 0);
      const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, S, S);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      this.hasSh = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    _mesh(k) {
      if (!this.mesh[k]) { const gl = this.gl, d = new Float32Array(SHAPE[k]()), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); this.mesh[k] = { b, n: d.length / 8 }; }
      return this.mesh[k];
    }
    _upload(tex, src) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    _glyphs(hangul) {                                 // 장기 말 윗면 글자 (4×4칸)
      const k = hangul ? 'ko' : 'zh';
      if (!this.atlas[k]) {
        const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), x = c.getContext('2d');
        x.fillStyle = '#f9ebcb'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center';
        for (let s = 0; s < 2; s++) for (let ty = 1; ty < 8; ty++) {
          const i = s * 7 + ty - 1, cx = (i % 4) * 256 + 128, cy = (i >> 2) * 256 + 128;
          x.beginPath();
          for (let a = 0; a < 8; a++) { const t = (a + 0.5) / 8 * 2 * PI; x.lineTo(cx + 112 * sin(t), cy + 112 * cos(t)); }
          x.closePath(); x.strokeStyle = '#c39a58'; x.lineWidth = 4; x.stroke();
          x.fillStyle = s ? '#b3231b' : '#0c5e41'; x.strokeStyle = x.fillStyle; x.lineWidth = 3;
          x.font = hangul ? '800 148px Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif' : '700 160px "Noto Serif KR","Noto Serif CJK KR",Batang,AppleMyungjo,serif';
          x.textBaseline = 'alphabetic';
          const g = (hangul ? ['초사상마포차졸', '한사상마포차병'] : ['楚士象馬包車卒', '漢士象馬包車兵'])[s][ty - 1], m = x.measureText(g);
          const y = cy + ((m.actualBoundingBoxAscent || 120) - (m.actualBoundingBoxDescent || 20)) / 2;
          x.fillText(g, cx, y); x.strokeText(g, cx, y);
        }
        this._upload(this.atlas[k] = this.gl.createTexture(), c);
      }
      return this.atlas[k];
    }

    /* ---------- 놓인 말 맞추기: 바뀐 것만 움직인다 ---------- */
    xz(i) { const B = root.Boards[this.game], [c, r] = B.where(i, this.flip); return [c - (B.cols - 1) / 2, r - (B.rows - 1) / 2]; }
    set(game, pos, v, still) {
      const B = root.Boards[game], fresh = game !== this.game || !!v.flip !== this.flip || still;
      this.game = game; this.flip = !!v.flip; this.v = v; this.turn = pos.turn;
      const now = new Map(), code = i => game === 'omok' ? pos.b[i] + 1 : pos.b[i];
      for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const i = B.at(c, r); if (code(i) > 0) now.set(i, code(i)); }
      const old = new Map(this.items.map(t => [t.i, t]));
      const keep = [], came = [];
      for (const [i, k] of now) { const o = old.get(i); if (!fresh && o && o.k === k) { keep.push(o); old.delete(i); } else came.push([i, k]); }
      const gone = fresh ? [] : [...old.values()], t0 = performance.now(), calm = this.calm.matches;
      const snap = fresh || came.length + gone.length > 6;
      this.ghosts = [];
      for (const [i, k] of came) {
        const [x, z] = this.xz(i), it = { i, k, x, z };
        if (!snap) {
          let q = gone.findIndex(g => g.k === k); if (q < 0 && game === 'chess') q = gone.findIndex(g => g.k >> 3 === k >> 3);
          if (q >= 0) {
            const [fx, fz] = this.xz(gone[q].i), ty = k & 7, d = sqrt((x - fx) ** 2 + (z - fz) ** 2);
            const hop = game === 'chess' ? (ty === 2 ? 0.9 : 0.12) : ty === 5 ? 0.8 : ty === 3 || ty === 4 ? 0.45 : 0.1;
            it.a = { t0, ms: calm ? 60 : 240 + d * 30, x: fx, z: fz, hop }; gone.splice(q, 1);
          } else it.a = { t0, ms: calm ? 60 : 230, x, z, y: game === 'omok' ? 1.6 : 0.8 };
        }
        keep.push(it);
      }
      this.items = keep;
      if (!snap) for (const g of gone) this.ghosts.push({ ...g, a: null, t0, ms: calm ? 60 : 320 });
      this._paint();
      this.draw();
    }

    /* ---------- 윗면 그림: 칸, 줄, 표시 ---------- */
    _paint() {
      const x = this.topC.getContext('2d'), S = SLAB[this.game], B = root.Boards[this.game], v = this.v, G = this.game;
      x.setTransform(TEX / S.w / 100, 0, 0, TEX / S.d / 100, TEX / 2, TEX / 2);
      const W = S.w * 50, D = S.d * 50, xy = i => this.xz(i).map(q => q * 100);
      const disc = (i, r, fill, line, w) => { const [a, b] = xy(i); x.beginPath(); x.arc(a, b, r, 0, 2 * PI); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = w; x.stroke(); } };
      const cell = (i, fill) => { const [a, b] = xy(i); x.fillStyle = fill; x.fillRect(a - 50, b - 50, 100, 100); };
      const pr = i => { const it = this.items.find(t => t.i === i); return !it ? 30 : G === 'janggi' ? OCT[it.k & 7] * 104 : 44; };
      if (G === 'chess') {
        x.fillStyle = '#2b3a6b'; x.fillRect(-W, -D, 2 * W, 2 * D);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.fillStyle = r + c & 1 ? '#7693b0' : '#f3efe3'; x.fillRect(c * 100 - 400, r * 100 - 400, 100, 100); }
        x.fillStyle = '#e8ecfa'; x.font = '700 27px "Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let k = 0; k < 8; k++) { x.fillText('abcdefgh'[this.flip ? 7 - k : k], k * 100 - 350, 423); x.fillText(this.flip ? k + 1 : 8 - k, -423, k * 100 - 350); }
        for (const i of v.last || []) if (i >= 0) cell(i, 'rgba(255,200,40,.55)');
        if (v.check >= 0) cell(v.check, 'rgba(226,35,24,.75)');
        if (v.sel >= 0) cell(v.sel, 'rgba(31,111,224,.5)');
      } else {
        x.fillStyle = '#e0b26c'; x.fillRect(-W, -D, 2 * W, 2 * D);
        for (let k = 0, a = 7; k < 90; k++) {             // 나뭇결
          a = a * 16807 % 2147483647; const gx = -W + a % (2 * W);
          x.strokeStyle = `rgba(122,76,22,${0.03 + (a >> 9) % 50 / 900})`; x.lineWidth = 1 + (a >> 5) % 5;
          x.beginPath(); x.moveTo(gx, -D); x.bezierCurveTo(gx + 14, -D / 3, gx - 14, D / 3, gx + 5, D); x.stroke();
        }
        const X = (B.cols - 1) * 50, Y = (B.rows - 1) * 50, seg = (a, b, c, d) => { x.moveTo(a, b); x.lineTo(c, d); };
        x.strokeStyle = '#5c390f'; x.lineWidth = G === 'omok' ? 4 : 3; x.beginPath();
        for (let r = 0; r < B.rows; r++) seg(-X, r * 100 - Y, X, r * 100 - Y);
        for (let c = 0; c < B.cols; c++) seg(c * 100 - X, -Y, c * 100 - X, Y);
        if (G === 'janggi') for (const y of [-Y, Y - 200]) { seg(-100, y, 100, y + 200); seg(100, y, -100, y + 200); }
        x.stroke(); x.lineWidth = 6; x.strokeRect(-X, -Y, 2 * X, 2 * Y);
        if (G === 'omok') for (const i of [48, 56, 112, 168, 176]) disc(i, 11, '#5c390f');
        else {
          x.lineWidth = 4; x.beginPath();
          for (const [rows, cols] of [[[3, 6], [0, 2, 4, 6, 8]], [[2, 7], [1, 7]]]) for (const r of rows) for (const c of cols) { const a = c * 100 - X, b = r * 100 - Y; seg(a - 10, b - 10, a + 10, b + 10); seg(a + 10, b - 10, a - 10, b + 10); }
          x.stroke();
          for (const i of v.last || []) if (i >= 0) disc(i, pr(i) + 7, 'rgba(255,255,255,.55)', '#7a4a10', 3);
          if (v.check >= 0) disc(v.check, pr(v.check) + 13, '#e0271b');
          if (v.sel >= 0) disc(v.sel, pr(v.sel) + 10, '#1f6fe0');
        }
      }
      for (const i of v.stars || []) { const [a, b] = xy(i); x.font = '90px "Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd532'; x.strokeStyle = '#8a5200'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeText('★', a, b + 4); x.fillText('★', a, b + 4); }
      for (const [i, cap] of v.targets || []) cap ? disc(i, 47, null, '#1f6fe0', 9) : disc(i, v.stars && v.stars.has(i) ? 12 : 19, '#1f6fe0', '#fff', 5);
      for (const i of v.bans || []) { const [a, b] = xy(i); x.strokeStyle = '#c4261c'; x.lineWidth = 9; x.beginPath(); x.moveTo(a - 20, b - 20); x.lineTo(a + 20, b + 20); x.moveTo(a + 20, b - 20); x.lineTo(a - 20, b + 20); x.stroke(); }
      if (G === 'omok' && v.ghost >= 0) { const [a, b] = xy(v.ghost); x.strokeStyle = '#1f6fe0'; x.lineWidth = 7; x.beginPath(); x.moveTo(a, -700); x.lineTo(a, 700); x.moveTo(-700, b); x.lineTo(700, b); x.stroke(); }
      if (G === 'omok' && v.last && v.last[1] >= 0) disc(v.last[1], 52, null, '#e0271b', 8);
      for (const i of v.line || []) disc(i, 53, null, '#1f6fe0', 10);
      for (const i of v.point || []) G === 'chess' ? (x.strokeStyle = '#ff7a1a', x.lineWidth = 10, x.strokeRect(xy(i)[0] - 44, xy(i)[1] - 44, 88, 88)) : disc(i, pr(i) + 9, null, '#ff6a00', 10);
      if (v.cursor >= 0 && v.focus) { const [a, b] = xy(v.cursor); x.strokeStyle = '#ff7a1a'; x.lineWidth = 7; x.strokeRect(a - 46, b - 46, 92, 92); }
      this._upload(this.topT, this.topC);
    }

    /* ---------- 카메라 ---------- */
    _camera(aspect) {
      const { yaw, el, zoom } = this.cam, S = SLAB[this.game], B = root.Boards[this.game], dist = max(S.w, S.d) * S.far;
      const r = [cos(yaw), 0, -sin(yaw)], u = [-sin(yaw) * sin(el), cos(el), -cos(yaw) * sin(el)], w = [sin(yaw) * cos(el), sin(el), cos(yaw) * cos(el)];
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      const see = (x, y, z) => { const a = r[0] * x + r[2] * z, b = u[0] * x + u[1] * y + u[2] * z, c = dist - (w[0] * x + w[1] * y + w[2] * z); x0 = min(x0, a / c); x1 = max(x1, a / c); y0 = min(y0, b / c); y1 = max(y1, b / c); };
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { see(sx * S.w / 2, 0, sz * S.d / 2); see(sx * S.w / 2, -S.th, sz * S.d / 2); see(sx * (B.cols - 1) / 2, S.h, sz * (B.rows - 1) / 2); }
      const hx0 = (x1 - x0) / 2, hy0 = (y1 - y0) / 2, h = max(hy0, hx0 / aspect) * 1.02, hy = h / zoom, hx = hy * aspect, lim = h * (1 - 1 / zoom);
      this.cam.px = clamp(this.cam.px, -lim * aspect, lim * aspect); this.cam.py = clamp(this.cam.py, -lim, lim);
      const cx = (x0 + x1) / 2 + this.cam.px, cy = (y0 + y1) / 2 + this.cam.py;
      return { r, u, w, dist, hx, hy, cx, cy, eye: w.map(q => q * dist) };
    }
    _vp(c) {                                          // 투영 × 보기 행렬
      const n = c.dist * 0.5, f = c.dist * 1.6, A = (f + n) / (n - f), Bz = 2 * f * n / (n - f);
      const row = (a, t) => [...a, t], X = row(c.r, 0), Y = row(c.u, 0), Z = row(c.w, -c.dist), m = new Float32Array(16);
      for (let j = 0; j < 4; j++) {
        m[j * 4] = (X[j] + Z[j] * c.cx) / c.hx; m[j * 4 + 1] = (Y[j] + Z[j] * c.cy) / c.hy;
        m[j * 4 + 2] = A * Z[j] + (j === 3 ? Bz : 0); m[j * 4 + 3] = -Z[j];
      }
      return m;
    }
    _size() {
      const cv = this.canvas, r = cv.getBoundingClientRect(), d = min(root.devicePixelRatio || 1, 2);
      const w = this.fixed || max(1, Math.round(r.width * d)), h = this.fixed || max(1, Math.round(r.height * d));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      return w / h;
    }
    // 판 위의 점이 화면 어디에 보이는가 (시험과 안내에 씀). 캔버스 왼쪽 위 기준 CSS 픽셀
    project(x, y, z) {
      const q = this.canvas.getBoundingClientRect(), c = this._camera(this._size());
      const a = c.r[0] * x + c.r[2] * z, b = c.u[0] * x + c.u[1] * y + c.u[2] * z, d = c.dist - (c.w[0] * x + c.w[1] * y + c.w[2] * z);
      return [((a / d - c.cx) / c.hx + 1) / 2 * q.width, (1 - (b / d - c.cy) / c.hy) / 2 * q.height];
    }
    // 화면에서 누른 점 → 칸 번호. 보이는 말이 먼저, 없으면 판 바닥
    pick(px, py) {
      const q = this.canvas.getBoundingClientRect(), c = this._camera(this._size()), G = this.game, B = root.Boards[G];
      const a = (px / q.width * 2 - 1) * c.hx + c.cx, b = (1 - py / q.height * 2) * c.hy + c.cy;
      const d = [0, 1, 2].map(k => c.r[k] * a + c.u[k] * b - c.w[k]);
      const at = y => { const t = (y - c.eye[1]) / d[1]; return [c.eye[0] + d[0] * t, c.eye[2] + d[2] * t]; };
      let best = -1, by = -1;
      for (const it of this.items) {
        const [r0, r1, h] = this._body(it);
        for (let k = 8; k >= 0; k--) {
          const y = h * k / 8, [X, Z] = at(y), R = r0 + (r1 - r0) * k / 8;
          if ((X - it.x) ** 2 + (Z - it.z) ** 2 <= R * R) { if (y > by) { by = y; best = it.i; } break; }
        }
      }
      if (best >= 0) return best;
      const [X, Z] = at(0), col = Math.round(X + (B.cols - 1) / 2), row = Math.round(Z + (B.rows - 1) / 2);
      return col < 0 || row < 0 || col >= B.cols || row >= B.rows ? -1 : B.at(col, row, this.flip);
    }
    _body(it) {
      const ty = it.k & 7;
      if (this.game === 'chess') return BODY[ty];
      if (this.game === 'omok') return [0.46, 0.3, 0.34];
      return [OCT[ty] * 1.04, OCT[ty] * 0.98, this._jh(ty)];
    }
    _jh(ty) { return ty === 1 ? 0.28 : ty === 2 || ty === 7 ? 0.19 : 0.235; }

    /* ---------- 그리기 ---------- */
    draw() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(t => { this.raf = 0; if (this.game) this._frame(t); }); }
    _frame(now) {
      let busy = false;
      if (this.goal) {
        const g = this.goal, t = clamp((now - g.t0) / (this.calm.matches ? 60 : 320), 0, 1), e = ease(t);
        for (const k in g.to) this.cam[k] = g.from[k] + (g.to[k] - g.from[k]) * e;
        if (t < 1) busy = true; else this.goal = null;
      }
      const list = [];
      for (const it of this.items) {
        let { x, z } = it, y = it.i === this.v.sel ? 0.16 : 0;
        if (it.a) {
          const t = clamp((now - it.a.t0) / it.a.ms, 0, 1), e = ease(t);
          if (t < 1) { x = it.a.x + (x - it.a.x) * e; z = it.a.z + (z - it.a.z) * e; y += it.a.y ? it.a.y * (1 - t * t) : it.a.hop * 4 * e * (1 - e); busy = true; } else it.a = null;
        }
        list.push([it.k, x, y, z, 1, 1]);
      }
      this.ghosts = this.ghosts.filter(g => { const t = (now - g.t0) / g.ms; if (t >= 1) return false; busy = true; const s = 1 - max(0, t); list.push([g.k, g.x, t * 0.9, g.z, s, s]); return true; });
      if (this.game === 'omok' && this.v.ghost >= 0) { const [x, z] = this.xz(this.v.ghost); list.push([this.turn + 1, x, 0, z, 1, 0.6]); }
      this._render(list);
      if (busy) this.draw();
    }
    _render(list) {
      const gl = this.gl, asp = this._size(), cam = this._camera(asp), S = SLAB[this.game], R = sqrt(S.w * S.w + S.d * S.d) / 2 + 1;
      const lu = (() => { const a = [SUN[1], -SUN[0], 0], l = sqrt(a[0] ** 2 + a[1] ** 2); return a.map(q => q / l); })();
      const lv = [SUN[1] * lu[2] - SUN[2] * lu[1], SUN[2] * lu[0] - SUN[0] * lu[2], SUN[0] * lu[1] - SUN[1] * lu[0]];
      const LP = new Float32Array(16); for (let j = 0; j < 3; j++) { LP[j * 4] = lu[j] / R; LP[j * 4 + 1] = lv[j] / R; LP[j * 4 + 2] = -SUN[j] / (R * 1.1); } LP[15] = 1;
      const pass = (pr, VP, shadow) => {
        const u = pr.u; gl.useProgram(pr.p); gl.uniformMatrix4fv(u.VP, false, VP); if (u.LP) gl.uniformMatrix4fv(u.LP, false, LP);
        if (!shadow) {
          gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.sun, SUN); gl.uniform1i(u.tex, 0); gl.uniform1i(u.shm, 1); gl.uniform1f(u.hasSh, this.hasSh ? 1 : 0);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shT); gl.activeTexture(gl.TEXTURE0);
        }
        const obj = (k, pos, scl, rot, o) => {
          const m = this._mesh(k); gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
          gl.uniform3fv(u.pos, pos); gl.uniform3fv(u.scl, scl); gl.uniform1f(u.rot, rot);
          if (u.uvr) gl.uniform4fv(u.uvr, o.uvr || [0, 0, 1, 1]);
          if (!shadow) { gl.uniform3fv(u.col, o.col || [1, 1, 1]); gl.uniform1f(u.mode, o.mode || 0); gl.uniform1f(u.gloss, o.gloss || 0); gl.uniform1f(u.alpha, o.alpha || 1); if (o.tex) gl.bindTexture(gl.TEXTURE_2D, o.tex); }
          gl.drawArrays(gl.TRIANGLES, 0, m.n);
        };
        obj('slab', [0, 0, 0], [S.w, S.th, S.d], 0, { col: S.side, mode: 1, tex: this.topT, gloss: 0.05 });
        for (const [k, x, y, z, s, al] of list) {
          const ty = k & 7, side = k >> 3, see = al < 1;
          if (shadow && see) continue;
          if (see) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
          if (this.game === 'chess') obj('chess' + ty, [x, y, z], [s * MAN, s * MAN, s * MAN], 0, { col: side ? [0.20, 0.23, 0.33] : [0.99, 0.95, 0.85], gloss: side ? 0.5 : 0.22, alpha: al });
          else if (this.game === 'omok') obj('stone', [x, y, z], [s, s, s], 0, { col: k === 1 ? [0.10, 0.11, 0.15] : [1, 1, 0.98], gloss: k === 1 ? 0.55 : 0.25, alpha: al });
          else { const i = side * 7 + ty - 1, r = OCT[ty] * s; obj('oct', [x, y, z], [r, this._jh(ty) * s, r], 0, { col: [0.90, 0.75, 0.50], mode: 1, tex: this._glyphs(this.v.hangul), uvr: [(i % 4) / 4, (i >> 2) / 4, 0.25, 0.25], gloss: 0.1, alpha: al }); }
          if (see) gl.disable(gl.BLEND);
        }
        if (!shadow) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); obj('plane', [0, -S.th, 0], [R * 1.1, 1, R * 1.1], 0, { mode: 2, uvr: [0, 0, 1, 1] }); gl.disable(gl.BLEND); }
      };
      if (this.game === 'janggi') this._glyphs(this.v.hangul);
      if (this.hasSh) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, this.shS, this.shS); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pass(this.depth, LP, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      pass(this.main, this._vp(cam), false);
    }
    // 첫 화면에 쓸 그림 한 장
    snapshot(game, pos, v, size) {
      const keep = this.cam; this.cam = { yaw: -0.38, el: SLAB[game].el - 0.05, zoom: 1, px: 0, py: 0 }; this.fixed = size;
      this.set(game, pos, v, true); this._render(this.items.map(t => [t.k, t.x, 0, t.z, 1, 1]));
      const c = Object.assign(document.createElement('canvas'), { width: size, height: size }); c.getContext('2d').drawImage(this.canvas, 0, 0);
      this.cam = keep; this.fixed = 0; this.game = null; cancelAnimationFrame(this.raf); this.raf = 0;
      return c;
    }
    bench(n = 30) {                                    // 한 장 그리는 데 걸리는 밀리초
      const list = this.items.map(t => [t.k, t.x, 0, t.z, 1, 1]), px = new Uint8Array(4), gl = this.gl, t = performance.now();
      for (let i = 0; i < n; i++) { this._render(list); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return (performance.now() - t) / n;
    }

    /* ---------- 보기 바꾸기 ---------- */
    _go(to) { this.goal = { from: { ...this.cam }, to, t0: performance.now() }; this.draw(); }
    home(game = this.game) { return { yaw: 0, el: this.flat ? PI / 2 : SLAB[game].el, zoom: 1, px: 0, py: 0 }; }
    reset() { this._go(this.home()); }
    setFlat(on) { this.flat = on; this.reset(); }
    zoomBy(k) { const z = clamp(this.cam.zoom * k, 1, 3), q = this.cam.zoom; this._go({ zoom: z, px: this.cam.px * (q > 1 && z <= 1 ? 0 : 1), py: this.cam.py * (q > 1 && z <= 1 ? 0 : 1) }); }
    _zoomAt(k, x, y) {                                // 손가락·마우스 아래 점을 붙든 채 확대
      const q = this.canvas.getBoundingClientRect(), a = this._size(), c0 = this._camera(a), nx = x / q.width * 2 - 1, ny = 1 - y / q.height * 2;
      const X = nx * c0.hx + c0.cx, Y = ny * c0.hy + c0.cy;
      this.cam.zoom = clamp(this.cam.zoom * k, 1, 3);
      const c1 = this._camera(a); this.cam.px += X - (nx * c1.hx + c1.cx); this.cam.py += Y - (ny * c1.hy + c1.cy); this._camera(a);
    }
    _pan(dx, dy) { const q = this.canvas.getBoundingClientRect(), c = this._camera(this._size()); this.cam.px -= dx / q.width * 2 * c.hx; this.cam.py += dy / q.height * 2 * c.hy; }
    _pointer() {
      const cv = this.canvas, pts = new Map(); let st = null;
      const at = e => { const q = cv.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('pointerdown', e => {
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 시험용 가짜 누르기 */ }
        pts.set(e.pointerId, at(e)); this.goal = null;
        if (pts.size === 1) st = { p: at(e), moved: false, tol: e.pointerType === 'mouse' ? 5 : 12, pan: e.button === 2 || e.shiftKey, right: e.button > 0 }; else if (st) st.moved = true;
      });
      cv.addEventListener('pointermove', e => {
        const was = pts.get(e.pointerId); if (!was || !st) return;
        const p = at(e);
        if (pts.size === 1) {
          if (!st.moved && Math.hypot(p[0] - st.p[0], p[1] - st.p[1]) < st.tol) return;
          const [dx, dy] = st.moved ? [p[0] - was[0], p[1] - was[1]] : [0, 0]; st.moved = true;
          if (st.pan || this.flat) this._pan(dx, dy);
          else { this.cam.yaw = clamp(this.cam.yaw - dx * 0.006, -YAW_MAX, YAW_MAX); this.cam.el = clamp(this.cam.el + dy * 0.005, SLAB[this.game].lo, EL_MAX); }
        } else if (pts.size === 2) {
          const o = [...pts.entries()].find(([k]) => k !== e.pointerId)[1];
          this._pan((p[0] - was[0]) / 2, (p[1] - was[1]) / 2);
          this._zoomAt(Math.hypot(p[0] - o[0], p[1] - o[1]) / max(1, Math.hypot(was[0] - o[0], was[1] - o[1])), (p[0] + o[0]) / 2, (p[1] + o[1]) / 2);
        }
        pts.set(e.pointerId, p); this.draw();
      });
      const end = ok => e => {
        if (!pts.delete(e.pointerId) || pts.size || !st) return;
        const s = st; st = null;
        if (ok && !s.moved && !s.right && this.onTap) { const i = this.pick(...s.p); if (i >= 0) this.onTap(i); }
      };
      cv.addEventListener('pointerup', end(true)); cv.addEventListener('pointercancel', end(false));
      cv.addEventListener('wheel', e => { const z = this.cam.zoom, k = e.deltaY < 0 ? 1.12 : 1 / 1.12; if (clamp(z * k, 1, 3) === z) return; e.preventDefault(); this._zoomAt(k, ...at(e)); this.draw(); }, { passive: false });
    }
  }
  Board3D.SLAB = SLAB; Board3D.LIMIT = { EL_MAX, YAW_MAX };
  Board3D.off = typeof location !== 'undefined' && /[?&]flat\b/.test(location.search);   // 주소에 ?flat을 붙이면 평면 판만 쓴다
  root.Board3D = Board3D;
})(typeof self !== 'undefined' ? self : this);
