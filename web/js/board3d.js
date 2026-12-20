// Hnefa! 3D board view (Three.js). Implements the shared board view
// interface (see docs/CONTRACTS.md, "Board views") on its own transparent
// WebGL canvas layered over the 2D scene: a carved board with figurine
// pieces that idle, stride square by square, strike, topple and celebrate.
//
// Extra API (besides the shared interface):
//   cycleCamera() -> preset name   ('player' | 'top' | 'low' | 'orbit')
//   setCamera(nameOrIndex), resetCamera(), setOrientation(yawRadians)
//   pointerDown(x, y), pointerMove(x, y) -> true while dragging,
//   pointerUp() -> true when the gesture was a drag (suppress the click),
//   wheel(deltaY), pinch(scaleRatio)
//   setAnimSpeed(k), stats()
//   onEvent = (name, info) => {}  // 'step' 'land' 'swing' 'hit' 'fall' 'king-fall' 'escape' 'spawn'
import * as THREE from '../vendor/three/three.module.min.js';
import { buildFigure, figureMaterial, figureDepthMaterial, buildBoard } from './board3d-models.js';
import {
  TAU, clamp, lerp, rng, drawFigureAtlas, highlightTextures, makeEnvironment, Particles, colorArr, mixHex,
} from './board3d-fx.js';

const ATT = 1, DEF = 2, KING = 3;
const KINDS = { 1: 'att', 2: 'def', 3: 'king' };
const PART_NAMES = ['body', 'head', 'weapon', 'shield'];
const PRESETS = [
  { name: 'player', yaw: 0, pitch: 0.9, fov: 30 },
  { name: 'top', yaw: 0, pitch: 1.36, fov: 28 },
  { name: 'low', yaw: 0.42, pitch: 0.5, fov: 34 },
  { name: 'orbit', yaw: 0, pitch: 0.78, fov: 30, spin: 0.11 },
];
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t) => t * t * t;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

// Temporaries
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _base = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _s = new THREE.Vector3();
const _axis = new THREE.Vector3();

const HL_VERT = `
varying vec2 vUv; varying float vPhase;
attribute float aPhase;
void main(){
  vUv = uv; vPhase = aPhase;
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;
const HL_FRAG = `
uniform sampler2D map; uniform vec3 color; uniform float opacity; uniform float time; uniform float spin;
varying vec2 vUv; varying float vPhase;
void main(){
  vec2 c = vUv - 0.5;
  float a = time * spin + vPhase;
  vec2 r = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)) + 0.5;
  vec4 t = texture2D(map, r);
  float pulse = 0.75 + 0.25 * sin(time * 3.0 + vPhase * 6.0);
  float al = t.a * opacity * pulse;
  gl_FragColor = vec4(color * al, al * 0.6);
  #include <colorspace_fragment>
}`;
const ARROW_FRAG = `
uniform vec3 color; uniform float time; uniform float opacity;
varying vec2 vUv;
void main(){
  float s = fract(vUv.x * 6.0 - time * 1.6);
  float chev = smoothstep(0.0, 0.25, s) * smoothstep(1.0, 0.55, s);
  float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
  float a = (0.35 + 0.65 * chev) * opacity * smoothstep(0.0, 0.08, vUv.x);
  gl_FragColor = vec4(color * a * (0.7 + edge * 0.6), a * 0.7);
  #include <colorspace_fragment>
}`;
const SIMPLE_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PILLAR_FRAG = `
uniform vec3 color; uniform float opacity; uniform float time; varying vec2 vUv;
void main(){
  float a = pow(1.0 - vUv.y, 2.2) * opacity * (0.8 + 0.2 * sin(time * 4.0 + vUv.x * 40.0));
  gl_FragColor = vec4(color * a, a * 0.5);
  #include <colorspace_fragment>
}`;
const OVERLAY_VERT = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';
const OVERLAY_FRAG = 'uniform vec3 color; uniform float opacity; void main(){ gl_FragColor = vec4(color * opacity, opacity); }';

export class Board3D {
  constructor(glCanvas) {
    this.canvas = glCanvas;
    this.busy = false;
    this.onEvent = null;
    this.speed = 1; // animation speed multiplier (setAnimSpeed)
    this.quality = 2;
    this.W = glCanvas.clientWidth || 800; this.H = glCanvas.clientHeight || 600; this.dpr = 1;
    this.rect = { x: 0, y: 0, w: this.W, h: this.H };
    this.time = 0;
    this.rand = rng(20251220);

    // Create (or re-use) the WebGL2 context ourselves so that a view re-created
    // on the same canvas starts from clean pixel-store state.
    const gl = glCanvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
    if (!gl) throw new Error('Board3D: WebGL2 is not available');
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const r = new THREE.WebGLRenderer({ canvas: glCanvas, context: gl, alpha: true, antialias: true, premultipliedAlpha: true });
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    this.env = makeEnvironment(r);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.55;

    // Lights: warm key with soft shadows, cool fill, cool rim, a flash light.
    this.key = new THREE.DirectionalLight('#ffd9a8', 2.6);
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.018;
    this.scene.add(this.key, this.key.target);
    this.hemi = new THREE.HemisphereLight('#a9c2e8', '#3b2a1c', 0.85);
    this.scene.add(this.hemi);
    this.rim = new THREE.DirectionalLight('#9cc8ff', 1.7);
    this.scene.add(this.rim, this.rim.target);
    this.flash = new THREE.PointLight('#ffcf6a', 0, 0, 1.6);
    this.flash.position.set(0, 2, 0);
    this.scene.add(this.flash);

    this.root = new THREE.Group(); this.scene.add(this.root);
    this.fxGroup = new THREE.Group(); this.scene.add(this.fxGroup);

    // Figurine material (shared by every piece kind) with animated uniforms.
    this.figU = {
      uGlow: { value: new THREE.Color('#ffc861') }, uFlash: { value: new THREE.Color('#ffc890') },
      uRim: { value: new THREE.Color('#2a3a55') }, uDark: { value: new THREE.Color('#0c0a10') },
    };
    this.depthMat = figureDepthMaterial();

    // Particles and shards
    this.sparks = new Particles(700, 'add');
    this.dust = new Particles(500, 'dust');
    this.fxGroup.add(this.sparks.points, this.dust.points);
    this._initShards();
    this._initHighlights();

    // Camera state
    this.preset = 0;
    this.cam = { yaw: 0, pitch: PRESETS[0].pitch, fov: 30, zoom: 1, spin: 0 };
    this.user = { yaw: 0, pitch: 0, zoom: 1 };
    this.orientation = 0;
    this.shake = 0; this.nudge = new THREE.Vector3();
    this.drag = null;
    this.camOffset = { x: 0, y: 0 };

    this.pieces = [];
    this.timeline = [];
    this.sel = -1; this.targets = []; this.cursor = -1; this.hover = -1;
    this.hint = [-1, -1];
    this.celebration = null;
    this.theme = null; this.spec = null; this.n = 0;
    this.pendingDone = null;
    this._raycaster = new THREE.Raycaster();
    this.setQuality(2);
  }

  // ------------------------------------------------------------ setup

  setVariant(spec) {
    const n = spec.n;
    const c = (n - 1) >> 1;
    // mirrors engine.geometry(): throne and corner refuges are independent of the escape rule
    const throne = spec.throne === false ? -1 : c * n + c;
    const corners = spec.corners === false ? [] : [0, n - 1, n * n - n, n * n - 1];
    this.spec = { n, throne, corners, escape: spec.escape || 'corner', id: spec.id };
    this.n = n;
    for (const p of this.pieces) p.dead = true;
    this.pieces = [];
    this.firstSync = true;
    this._rebuildBoard();
    this._rebuildFigures();
  }

  setTheme(theme) {
    this.theme = theme;
    this.figU.uGlow.value.set(theme.board.accent);
    this._accent = new THREE.Color(theme.board.accent);
    if (this.spec) { this._rebuildBoard(); this._rebuildFigures(); }
    this._applyHighlightColors();
  }

  setQuality(q) {
    q = clamp(q | 0, 0, 2);
    const changed = q !== this.quality || !this._qInit;
    this.quality = q; this._qInit = true;
    const size = [1024, 2048, 4096][q];
    this.key.shadow.mapSize.set(size, size);
    if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
    this.renderer.shadowMap.type = q === 0 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.resize(this.W, this.H, this.dpr);
    if (changed && this.spec && this.theme) { this._rebuildBoard(); this._rebuildFigures(); }
  }

  layout(rect, screen) {
    this.rect = { x: rect.x, y: rect.y, w: Math.max(10, rect.w), h: Math.max(10, rect.h) };
    if (screen && screen.W && screen.H && (screen.W !== this.W || screen.H !== this.H)) this.resize(screen.W, screen.H, this.dpr);
  }

  resize(W, H, dpr = 1) {
    this.W = Math.max(1, W | 0); this.H = Math.max(1, H | 0); this.dpr = dpr || 1;
    // cap the drawing buffer per quality (4K at q2, 1440p at q1, 1080p at q0)
    const maxPx = [2.1e6, 4.2e6, 8.4e6][this.quality];
    let pr = Math.min(this.dpr, [1, 1.5, 2][this.quality]);
    if (this.W * this.H * pr * pr > maxPx) pr = Math.sqrt(maxPx / (this.W * this.H));
    this.renderer.setPixelRatio(Math.max(0.5, pr));
    this.renderer.setSize(this.W, this.H, false);
    this.canvas.style.width = this.W + 'px'; this.canvas.style.height = this.H + 'px';
    this.sparks.mat.uniforms.uScale.value = this.dust.mat.uniforms.uScale.value = this.H * this.renderer.getPixelRatio() * 0.9;
  }

  dispose() {
    this._disposeBoard(); this._disposeFigures();
    this.sparks.dispose(); this.dust.dispose();
    this.shards.geometry.dispose(); this.shards.material.dispose();
    for (const o of this._hlDispose) o.dispose();
    this._clearHint();
    this.env.dispose(); this.depthMat.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    const gl = this.renderer.getContext();
    if (gl) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    this.pieces = []; this.timeline = [];
  }

  _disposeBoard() {
    if (this.board) { this.root.remove(this.board.group); this.board.dispose(); this.board = null; }
  }

  _rebuildBoard() {
    if (!this.theme || !this.spec) return;
    this._disposeBoard();
    this.board = buildBoard(this.spec, this.theme, this.quality, this.renderer);
    this.root.add(this.board.group);
    const t = this.board.total;
    // shadow camera covers the board
    const sc = this.key.shadow.camera;
    sc.left = -t * 0.62; sc.right = t * 0.62; sc.top = t * 0.62; sc.bottom = -t * 0.62; sc.near = 0.5; sc.far = t * 4;
    sc.updateProjectionMatrix();
    this.key.position.set(-t * 0.55, t * 1.15, t * 0.65);
    this.rim.position.set(t * 0.5, t * 0.6, -t * 1.1);
    // soft drop shadow under the board (the 2D scene shows through around it)
    if (!this.dropShadow) {
      this.dropShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: highlightTextures().shadow, transparent: true, depthWrite: false, opacity: 0.85, color: 0x000000 }));
      this.dropShadow.renderOrder = -1;
      this.scene.add(this.dropShadow);
    }
    this.dropShadow.scale.set(t * 1.45, 1, t * 1.3);
    this.dropShadow.position.set(t * 0.04, -this.board.thickness - 0.02, t * 0.08);
    this._buildEdgeGlow();
    for (const p of this.pieces) p.y = this.board.heightAt(p.sq);
  }

  _disposeFigures() {
    if (!this.kinds) return;
    for (const k of Object.values(this.kinds)) {
      for (const m of Object.values(k.meshes)) { this.root.remove(m); m.geometry.dispose(); m.dispose?.(); }
    }
    if (this.figMat) { this.figMat.dispose(); this.figMat = null; }
    if (this.atlas) { this.atlas.dispose(); this.atlas = null; }
    this.kinds = null;
  }

  _rebuildFigures() {
    if (!this.theme || !this.spec) return;
    this._disposeFigures();
    this.atlas = drawFigureAtlas(this.theme);
    this.atlas.anisotropy = 4;
    this.figMat = figureMaterial(this.atlas, this.figU);
    const cap = this.n * this.n;
    this.kinds = {};
    for (const kind of [ATT, DEF, KING]) {
      const fig = buildFigure(KINDS[kind], this.theme, this.quality);
      const kcap = kind === KING ? 4 : cap;
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(kcap * 4), 4);
      fx.setUsage(THREE.DynamicDrawUsage);
      const meshes = {};
      for (const part of PART_NAMES) {
        const g = fig[part];
        g.setAttribute('iFx', fx);
        const m = new THREE.InstancedMesh(g, this.figMat, kcap);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
        m.castShadow = true; m.receiveShadow = true;
        m.customDepthMaterial = this.depthMat;
        m.frustumCulled = false;
        this.root.add(m);
        meshes[part] = m;
      }
      this.kinds[kind] = { fig, meshes, fx, cap: kcap };
    }
  }

  // ------------------------------------------------------------ geometry helpers

  _xz(i) { const n = this.n, o = (n - 1) / 2; return [(i % n) - o, Math.floor(i / n) - o]; }
  _h(i) { return this.board ? this.board.heightAt(i) : 0; }
  _sqAt(x, z) {
    const n = this.n, o = (n - 1) / 2;
    const cx = Math.round(x + o), cz = Math.round(z + o);
    if (cx < 0 || cz < 0 || cx >= n || cz >= n) return -1;
    if (Math.abs(x + o - cx) > 0.5 || Math.abs(z + o - cz) > 0.5) return -1;
    return cz * n + cx;
  }
  _emit(name, info) { try { if (this.onEvent) this.onEvent(name, info); } catch (e) { /* the integrator's handler must not break rendering */ } }
  _at(t, fn) { this.timeline.push({ at: this.time + t, fn }); }

  // ------------------------------------------------------------ pieces

  _newPiece(kind, sq) {
    const [x, z] = this._xz(sq);
    const R = this.rand;
    return {
      kind, sq, x, z, y: this._h(sq), yaw: this._restYaw() + (R() - 0.5) * 0.6, restJ: (R() - 0.5) * 0.7,
      ph: R() * TAU, ph2: R() * TAU, ph3: R() * TAU, spd: 0.85 + R() * 0.3,
      lift: 0, glow: 0, flash: 0, dark: 0, fade: 0, sink: 0,
      headYaw: 0, headYawT: 0, headPitch: 0, headTimer: 1 + R() * 4,
      bump: 0, bumpTimer: 3 + R() * 9, tap: 0, tapTimer: 4 + R() * 10,
      walk: null, lunge: null, fall: null, spawn: null, cheer: 0, sad: 0, struck: 0, dead: false, dying: false,
    };
  }

  _restYaw() { return this.cam.yaw; }

  _pieceAt(sq) { return this.pieces.find((p) => p.sq === sq && !p.dying && !p.dead) || null; }

  sync(st) {
    if (!st) return;
    this._finishAnimations();
    const sc = st.corners || [];
    if (!this.spec || st.n !== this.n || (st.throne ?? this.spec.throne) !== this.spec.throne
      || sc.length !== this.spec.corners.length || (st.escape && st.escape !== this.spec.escape)) {
      this.setVariant({ n: st.n, id: this.spec && this.spec.id, escape: st.escape || 'corner', throne: st.throne !== undefined ? st.throne >= 0 : true, corners: sc.length > 0 });
    }
    this.stateRef = st;
    this.lastMove = st.lastMove || null;
    if (!st.winner) this.celebration = null;
    const b = st.board, N = this.n * this.n;
    const live = this.pieces.filter((p) => !p.dying);
    const bySq = new Map(live.map((p) => [p.sq, p]));
    const keep = new Set(), need = [];
    for (let i = 0; i < N; i++) {
      const v = b[i];
      if (!v) continue;
      const p = bySq.get(i);
      if (p && p.kind === v) keep.add(p); else need.push(i);
    }
    const orphans = live.filter((p) => !keep.has(p));
    const first = this.firstSync || orphans.length + need.length > 12;
    if (first) {
      // new game: pieces drop in from the centre outwards
      for (const p of this.pieces) p.dead = true;
      this.pieces = [];
      const o = (this.n - 1) / 2;
      const order = [];
      for (let i = 0; i < N; i++) if (b[i]) order.push(i);
      order.sort((a, c) => Math.hypot(...this._xz(a)) - Math.hypot(...this._xz(c)));
      const span = Math.min(1.3, order.length * 0.028);
      order.forEach((i, k) => {
        const p = this._newPiece(b[i], i);
        p.spawn = { t: -(k / Math.max(1, order.length - 1)) * span - 0.05, dur: 0.55 };
        p.fade = 1;
        this.pieces.push(p);
      });
      void o;
      this.firstSync = false;
    } else {
      // pieces that changed place (undo, redo, external edits) walk back
      for (const i of need.slice()) {
        let best = null, bd = 1e9;
        const [x, z] = this._xz(i);
        for (const p of orphans) {
          if (p.kind !== b[i] || p._taken) continue;
          const d = Math.abs(p.x - x) + Math.abs(p.z - z);
          if (d < bd) { bd = d; best = p; }
        }
        if (best && bd <= this.n) {
          best._taken = true;
          this._startWalk(best, i, true);
          need.splice(need.indexOf(i), 1);
        }
      }
      for (const p of orphans) {
        if (p._taken) { delete p._taken; continue; }
        p.dying = true; p.fall = null; p.spawn = null; p.fadeOut = { t: 0, dur: 0.45 };
      }
      for (const i of need) {
        const p = this._newPiece(b[i], i);
        p.spawn = { t: 0, dur: 0.5 }; p.fade = 1;
        this.pieces.push(p);
        this._emit('spawn', { sq: i, kind: b[i] });
      }
    }
    if (st.winner === 0) for (const p of this.pieces) { p.cheer = 0; p.sad = 0; }
  }

  _finishAnimations() {
    for (const t of this.timeline) { try { t.fn(true); } catch (e) { /* keep going */ } }
    this.timeline = [];
    for (const p of this.pieces) {
      if (p.walk) this._endWalk(p);
      p.lunge = null;
    }
    this.pieces = this.pieces.filter((p) => !p.dead);
    if (this.pendingDone) { const d = this.pendingDone; this.pendingDone = null; this.busy = false; d(); }
    this.busy = false;
  }

  _startWalk(p, to, quick = false) {
    const n = this.n;
    const from = p.sq;
    const fx = from % n, fy = Math.floor(from / n), tx = to % n, ty = Math.floor(to / n);
    const pts = [];
    const sx = Math.sign(tx - fx), sy = Math.sign(ty - fy);
    if (sx && sy) { pts.push(from, to); } else {
      let x = fx, y = fy;
      pts.push(from);
      while (x !== tx || y !== ty) { x += sx; y += sy; pts.push(y * n + x); }
    }
    const len = pts.length - 1;
    const stepDur = quick ? 0.12 : len <= 2 ? 0.27 : Math.max(0.12, 0.27 * Math.pow(2 / len, 0.55));
    const [ax, az] = this._xz(from), [bx, bz] = this._xz(to);
    const yawTo = Math.atan2(bx - ax, bz - az);
    p.walk = { pts: pts.map((i) => [...this._xz(i), this._h(i)]), t: 0, stepDur, turn: quick ? 0.08 : 0.17, yaw0: p.yaw, yawTo, len, lastStep: -1 };
    p.sq = to;
    return p.walk.turn + len * stepDur + 0.16;
  }

  _endWalk(p) {
    const w = p.walk;
    const end = w.pts[w.pts.length - 1];
    p.x = end[0]; p.z = end[1]; p.y = end[2];
    p.yaw = w.yawTo; p.walk = null;
  }

  animateMove(m, done) {
    if (!m || !this.spec) { if (done) done(); return; }
    this._finishAnimations();
    const p = this._pieceAt(m.from);
    if (!p) { if (done) done(); return; }
    this.busy = true;
    this.pendingDone = done || (() => {});
    p.lift = Math.min(p.lift, 1);
    const tWalk = this._startWalk(p, m.to);
    this._emit('move', { piece: p.kind, from: m.from, to: m.to });
    const caps = (m.captures || []).map((sq) => this._pieceAt(sq)).filter(Boolean);
    let tEnd = tWalk;
    if (caps.length) {
      const strikeAt = tWalk + 0.05;
      const side = p.kind === ATT ? ATT : DEF;
      const strikers = new Set([p]);
      const n = this.n;
      for (const c of caps) {
        // friendly pieces orthogonally next to the victim join the strike
        const cx = c.sq % n, cy = Math.floor(c.sq / n);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          const q = this._pieceAt(y * n + x);
          if (q && q !== p && (side === ATT ? q.kind === ATT : q.kind !== ATT)) strikers.add(q);
        }
      }
      const isKing = caps.some((c) => c.kind === KING);
      const lungeDur = isKing ? 0.75 : 0.58;
      this._at(strikeAt, (skip) => {
        if (skip) return;
        for (const s of strikers) {
          // each striker targets the nearest victim
          let best = caps[0], bd = 1e9;
          for (const c of caps) { const d = Math.hypot(c.x - s.x, c.z - s.z); if (d < bd) { bd = d; best = c; } }
          s.lunge = { t: 0, dur: lungeDur, tx: best.x, tz: best.z, yaw0: s.yaw };
        }
        this._emit('swing', { count: strikers.size, king: isKing });
      });
      const hitAt = strikeAt + lungeDur * 0.52;
      this._at(hitAt, (skip) => {
        for (const c of caps) {
          c.dying = true;
          if (skip) { c.dead = true; continue; }
          c.struck = 1;
          let dx = c.x - p.x, dz = c.z - p.z;
          const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          c.fall = { t: 0, dur: c.kind === KING ? 0.95 : 0.6, dx, dz, king: c.kind === KING };
          this._burstHit(c, c.kind === KING);
          this._emit(c.kind === KING ? 'king-fall' : 'hit', { sq: c.sq, kind: c.kind });
        }
        if (!skip && isKing) this._darkFlash(caps.find((c) => c.kind === KING));
      });
      tEnd = hitAt + (isKing ? 1.15 : 0.62);
    }
    this._at(tEnd, () => {
      this.busy = false;
      const d = this.pendingDone; this.pendingDone = null;
      if (d) d();
    });
  }

  setSelection(i, targets = []) {
    if (this.sel !== i) {
      const old = this._pieceAt(this.sel);
      if (old) old.selected = false;
      if (i >= 0) this._emit('select', { sq: i });
    }
    this.sel = i;
    const p = this._pieceAt(i);
    if (p) p.selected = true;
    this.targets = (targets || []).slice();
    this._updateTargets();
  }
  setCursor(i) { this.cursor = i; }
  setHover(i) { this.hover = i; }
  setHint(from, to) {
    if (from === this.hint[0] && to === this.hint[1]) return;
    this.hint = [from, to];
    this._clearHint();
    if (from >= 0 && to >= 0 && this.spec) this._buildHint(from, to);
  }

  celebrate(side, reason) {
    if (!side) { this.celebration = null; for (const p of this.pieces) { p.cheer = 0; p.sad = 0; } return; }
    this.celebration = { side, reason, t: 0 };
    const king = this.pieces.find((p) => p.kind === KING && !p.dead);
    if (side === DEF) {
      for (const p of this.pieces) { if (p.kind === ATT) p.sad = 1; else p.cheer = 1; }
      if (king) this._goldBurst(king);
    } else if (side === ATT) {
      for (const p of this.pieces) { if (p.kind === ATT) p.cheer = 1; else p.sad = 1; }
      if (king && !king.fall) {
        // the king is overwhelmed: dark flash, then he topples
        king.dying = true; king.struck = 1;
        const kx = king.x, kz = king.z;
        let near = null, nd = 1e9;
        for (const p of this.pieces) if (p.kind === ATT) { const d = Math.hypot(p.x - kx, p.z - kz); if (d < nd) { nd = d; near = p; } }
        let dx = near ? kx - near.x : 0, dz = near ? kz - near.z : 1;
        const l = Math.hypot(dx, dz) || 1;
        king.fall = { t: 0, dur: 0.95, dx: dx / l, dz: dz / l, king: true, keep: true };
        this._darkFlash(king);
        this._burstHit(king, true);
      } else if (!king && this._lastKingPos) {
        this._darkFlash({ x: this._lastKingPos[0], z: this._lastKingPos[1], y: 0 });
      }
    } else {
      for (const p of this.pieces) p.sad = 0.5;
      for (let i = 0; i < 40; i++) {
        const R = this.rand, a = R() * TAU, r = R() * this.n * 0.5;
        this.dust.emit({ x: Math.cos(a) * r, y: 0.05, z: Math.sin(a) * r, vx: 0, vy: 0.2 + R() * 0.2, vz: 0, life: 2 + R(), size: 0.6, color: colorArr('#b8b0a0', 0.8), alpha: 0.35, drag: 1, grow: 1.5 });
      }
    }
  }

  /** Animation speed multiplier (1 normal, 2 fast, 4 very fast). */
  setAnimSpeed(k) { this.speed = clamp(+k || 1, 0.25, 8); }

  // ------------------------------------------------------------ camera

  cycleCamera() { return this.setCamera((this.preset + 1) % PRESETS.length); }
  setCamera(which) {
    const i = typeof which === 'number' ? which : Math.max(0, PRESETS.findIndex((p) => p.name === which));
    this.preset = clamp(i | 0, 0, PRESETS.length - 1);
    this.user.yaw = 0; this.user.pitch = 0; this.user.zoom = 1;
    this.cam.spin = 0;
    return PRESETS[this.preset].name;
  }
  get cameraName() { return PRESETS[this.preset].name; }
  resetCamera() { return this.setCamera(this.preset); }
  setOrientation(yaw) { this.orientation = yaw || 0; }

  pointerDown(x, y) { this.drag = { x0: x, y0: y, x, y, moved: false }; }
  pointerMove(x, y) {
    const d = this.drag;
    if (!d) return false;
    const dx = x - d.x, dy = y - d.y;
    if (!d.moved && Math.hypot(x - d.x0, y - d.y0) > 8) d.moved = true;
    d.x = x; d.y = y;
    if (!d.moved) return false;
    const s = 3.2 / Math.max(300, Math.min(this.W, this.H));
    this.user.yaw -= dx * s;
    const base = PRESETS[this.preset].pitch;
    this.user.pitch = clamp(this.user.pitch + dy * s * 0.8, 0.3 - base, 1.52 - base);
    return true;
  }
  pointerUp() { const d = this.drag; this.drag = null; return !!(d && d.moved); }
  wheel(delta) { this.user.zoom = clamp(this.user.zoom * Math.exp(delta * 0.0012), 0.45, 1.6); }
  /** Maps a screen direction (arrow keys) to a board direction for the current camera yaw. */
  mapDirection(dx, dy) {
    const k = ((Math.round(this.cam.yaw / (Math.PI / 2)) % 4) + 4) % 4;
    const sn = [0, 1, 0, -1][k], cs = [1, 0, -1, 0][k];
    return [dx * cs + dy * sn, -dx * sn + dy * cs];
  }
  pinch(ratio) { if (ratio > 0) this.user.zoom = clamp(this.user.zoom / ratio, 0.45, 1.6); }

  _updateCamera(dt) {
    const P = PRESETS[this.preset];
    if (P.spin) this.cam.spin += dt * P.spin;
    const yawT = P.yaw + this.user.yaw + this.cam.spin + this.orientation;
    const pitchT = clamp(P.pitch + this.user.pitch, 0.3, 1.52);
    const k = this.drag && this.drag.moved ? 14 : 3.2;
    this.cam.yaw = this.cam.yaw + angDiff(this.cam.yaw, yawT) * (1 - Math.exp(-k * dt));
    this.cam.pitch = approach(this.cam.pitch, pitchT, k, dt);
    this.cam.fov = approach(this.cam.fov, P.fov, 3, dt);
    this.cam.zoom = approach(this.cam.zoom, this.user.zoom, 8, dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.nudge.multiplyScalar(Math.exp(-2.2 * dt));
    this._frame(P.spin ? 'round' : 'box');
  }

  /** Places the camera so that the board fills the layout rect. */
  _frame(mode) {
    const cam = this.camera, W = this.W, H = this.H, R = this.rect;
    if (!this.board) return;
    const half = this.board.total / 2 + 0.08, bot = -this.board.thickness, top = 1.0;
    const pts = this._framePts || (this._framePts = []);
    pts.length = 0;
    if (mode === 'round') {
      const r = half * 1.25;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r, bot, Math.sin(a) * r]); }
      pts.push([0, top, 0]);
    } else {
      for (const [x, z] of [[-half, -half], [half, -half], [-half, half], [half, half]]) pts.push([x, 0, z], [x, bot, z]);
      const h2 = this.n / 2;
      for (const [x, z] of [[-h2, -h2], [h2, -h2], [-h2, h2], [h2, h2]]) pts.push([x, top, z]);
    }
    cam.fov = this.cam.fov;
    cam.aspect = W / H;
    const yaw = this.cam.yaw, pitch = this.cam.pitch;
    const dir = _v2.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const margin = Math.min(R.w, R.h) * 0.02 + 4;
    const availW = Math.max(20, R.w - 2 * margin), availH = Math.max(20, R.h - 2 * margin);
    const target = _v.set(0, -0.1, 0);
    if (this.devTarget) target.copy(this.devTarget);
    cam.clearViewOffset();
    const measure = (d) => {
      cam.position.copy(target).addScaledVector(dir, d);
      cam.up.set(0, 1, 0);
      if (pitch > 1.45) cam.up.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      cam.lookAt(target);
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) {
        _s.set(p[0], p[1], p[2]).project(cam);
        const px = (_s.x + 1) / 2 * W, py = (1 - _s.y) / 2 * H;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
      return [x0, x1, y0, y1];
    };
    let lo = 2, hi = 400;
    for (let it = 0; it < 26; it++) {
      const mid = (lo + hi) / 2;
      const [x0, x1, y0, y1] = measure(mid);
      if (x1 - x0 <= availW && y1 - y0 <= availH) hi = mid; else lo = mid;
    }
    const d = hi * this.cam.zoom;
    const [x0, x1, y0, y1] = measure(d);
    if (this.devTarget) { this.camOffset.x = this.camOffset.y = 0; cam.setViewOffset(W, H, 0, 0, W, H); cam.updateProjectionMatrix(); return; }
    // shift the principal point so the board's box is centred in the rect
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const tx = R.x + R.w / 2, ty = R.y + R.h / 2;
    this.camOffset.x = approach(this.camOffset.x, cx - tx, 30, 1);
    this.camOffset.y = approach(this.camOffset.y, cy - ty, 30, 1);
    cam.setViewOffset(W, H, this.camOffset.x, this.camOffset.y, W, H);
    // camera shake and nudge (celebrations)
    if (this.shake > 0 || this.nudge.lengthSq() > 1e-6) {
      const s = this.shake * this.shake * 0.08;
      cam.position.add(this.nudge);
      cam.position.x += Math.sin(this.time * 47) * s; cam.position.y += Math.sin(this.time * 61 + 1) * s;
      cam.updateMatrixWorld(true);
    }
    cam.near = Math.max(0.1, d * 0.2); cam.far = d * 3 + 50;
    cam.updateProjectionMatrix();
  }

  /** CSS px -> square index or -1 (pieces are hit by their figure, then the board plane). */
  pick(px, py) {
    if (!this.board || !this.n) return -1;
    const ndc = new THREE.Vector2((px / this.W) * 2 - 1, -(py / this.H) * 2 + 1);
    this._raycaster.setFromCamera(ndc, this.camera);
    const ray = this._raycaster.ray;
    // figures as vertical capsules
    let best = -1, bt = 1e9;
    for (const p of this.pieces) {
      if (p.dying || p.dead) continue;
      const h = p.kind === KING ? 1.35 : 1.1;
      // closest approach between the ray and the vertical axis segment
      const ox = ray.origin.x - p.x, oz = ray.origin.z - p.z, dx = ray.direction.x, dz = ray.direction.z;
      const a = dx * dx + dz * dz;
      if (a < 1e-8) continue;
      const t = -(ox * dx + oz * dz) / a;
      const cx = ox + dx * t, cz = oz + dz * t;
      const dist = Math.hypot(cx, cz);
      const y = ray.origin.y + ray.direction.y * t - p.y;
      if (dist < 0.28 && y > 0 && y < h && t < bt) { bt = t; best = p.sq; }
    }
    if (best >= 0) return best;
    const t = -(ray.origin.y) / ray.direction.y;
    if (!(t > 0)) return -1;
    return this._sqAt(ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t);
  }

  // ------------------------------------------------------------ highlights

  _initHighlights() {
    const tx = highlightTextures();
    this._hlDispose = [];
    const hlMat = (map, spin = 0, opacity = 1) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: HL_VERT, fragmentShader: HL_FRAG, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        uniforms: { map: { value: map }, color: { value: new THREE.Color('#ffd27a') }, opacity: { value: opacity }, time: { value: 0 }, spin: { value: spin } },
      });
      this._hlDispose.push(m);
      return m;
    };
    const plane = (s) => { const g = new THREE.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2); g.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(4), 1)); this._hlDispose.push(g); return g; };
    // legal targets: instanced glowing rune discs
    const tg = plane(0.62);
    tg.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(400), 1));
    this.tgMat = hlMat(tx.disc, 0.35, 0.5);
    this.tgMesh = new THREE.InstancedMesh(tg, this.tgMat, 400);
    this.tgMesh.count = 0; this.tgMesh.frustumCulled = false; this.tgMesh.renderOrder = 5;
    this.fxGroup.add(this.tgMesh);
    this.tgPhase = tg.attributes.aPhase;
    // selection ring + light pillar
    this.selMat = hlMat(tx.disc, -0.8, 1.4);
    this.selMesh = new THREE.Mesh(plane(1.05), this.selMat); this.selMesh.renderOrder = 6;
    const pg = new THREE.CylinderGeometry(0.36, 0.42, 1.6, 32, 1, true); pg.translate(0, 0.8, 0);
    this._hlDispose.push(pg);
    this.pillarMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT, fragmentShader: PILLAR_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { color: { value: new THREE.Color('#ffd27a') }, opacity: { value: 0.2 }, time: { value: 0 } },
    });
    this._hlDispose.push(this.pillarMat);
    this.pillar = new THREE.Mesh(pg, this.pillarMat); this.pillar.renderOrder = 7;
    // cursor, hover, last move
    this.curMat = hlMat(tx.cursor, 0, 1.2);
    this.curMesh = new THREE.Mesh(plane(1.0), this.curMat); this.curMesh.renderOrder = 6;
    this.hovMat = hlMat(tx.square, 0, 0.35);
    this.hovMesh = new THREE.Mesh(plane(0.94), this.hovMat); this.hovMesh.renderOrder = 4;
    this.lmFromMat = hlMat(tx.frame, 0, 0.35);
    this.lmToMat = hlMat(tx.frame, 0, 0.7);
    this.lmFrom = new THREE.Mesh(plane(0.92), this.lmFromMat); this.lmTo = new THREE.Mesh(plane(0.92), this.lmToMat);
    this.lmFrom.renderOrder = this.lmTo.renderOrder = 3;
    for (const m of [this.selMesh, this.pillar, this.curMesh, this.hovMesh, this.lmFrom, this.lmTo]) { m.visible = false; this.fxGroup.add(m); }
    // soft contact shadows under every figure (instanced)
    const cg = new THREE.PlaneGeometry(1, 1); cg.rotateX(-Math.PI / 2);
    this.contactMat = new THREE.MeshBasicMaterial({ map: tx.shadow, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
    this.contact = new THREE.InstancedMesh(cg, this.contactMat, 400);
    this.contact.count = 0; this.contact.frustumCulled = false; this.contact.renderOrder = 1;
    this.contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fxGroup.add(this.contact);
    this._hlDispose.push(cg, this.contactMat);
    // glow sprite for bursts
    this.glowMat = new THREE.SpriteMaterial({ map: tx.glow, color: '#ffd27a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    this.glow = new THREE.Sprite(this.glowMat); this.glow.visible = false; this.glow.renderOrder = 30;
    this.fxGroup.add(this.glow);
    this._hlDispose.push(this.glowMat);
    // full-screen flash overlay
    this.ovMat = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERT, fragmentShader: OVERLAY_FRAG, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { color: { value: new THREE.Color('#000000') }, opacity: { value: 0 } },
    });
    const og = new THREE.PlaneGeometry(2, 2);
    this.overlay = new THREE.Mesh(og, this.ovMat); this.overlay.frustumCulled = false; this.overlay.renderOrder = 100; this.overlay.visible = false;
    this.scene.add(this.overlay);
    this._hlDispose.push(this.ovMat, og);
    this.ov = { a: 0, color: '#000000', add: false };
  }

  _applyHighlightColors() {
    if (!this.theme) return;
    const acc = this.theme.board.accent;
    this.tgMat.uniforms.color.value.set(acc).multiplyScalar(1.3);
    this.selMat.uniforms.color.value.set(acc).multiplyScalar(1.5);
    this.pillarMat.uniforms.color.value.set(acc);
    this.curMat.uniforms.color.value.set('#ffffff');
    this.hovMat.uniforms.color.value.set(mixHex(acc, '#ffffff', 0.5));
    this.lmFromMat.uniforms.color.value.set(acc);
    this.lmToMat.uniforms.color.value.set(acc);
    if (this.edgeMat) this.edgeMat.uniforms.color.value.set(acc);
  }

  _updateTargets() {
    const m = this.tgMesh;
    m.count = 0;
    if (!this.spec) return;
    this.targets.forEach((sq, k) => {
      const [x, z] = this._xz(sq);
      _m.makeTranslation(x, this._h(sq) + 0.006, z);
      m.setMatrixAt(k, _m);
      this.tgPhase.setX(k, (k * 0.37) % TAU);
    });
    m.count = Math.min(400, this.targets.length);
    m.instanceMatrix.needsUpdate = true;
    this.tgPhase.needsUpdate = true;
  }

  _buildEdgeGlow() {
    if (this.edgeMesh) { this.fxGroup.remove(this.edgeMesh); this.edgeMesh.geometry.dispose(); this.edgeMesh = null; }
    if (!this.spec || this.spec.escape !== 'edge') return;
    // a square ring over the outermost row of squares, as four trapezoids
    const h = this.n / 2, g = h - 1;
    const pos = [], uv = [], idx = [];
    const quad = (ax, az, bx, bz, cx, cz, dx, dz) => {
      const o = pos.length / 3;
      pos.push(ax, 0, az, bx, 0, bz, cx, 0, cz, dx, 0, dz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
    };
    quad(-h, -h, h, -h, g, -g, -g, -g);
    quad(h, -h, h, h, g, g, g, -g);
    quad(h, h, -h, h, -g, g, g, g);
    quad(-h, h, -h, -h, -g, -g, -g, g);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    if (!this.edgeMat) {
      this.edgeMat = new THREE.ShaderMaterial({
        vertexShader: SIMPLE_VERT, transparent: true, depthWrite: false,
        fragmentShader: `uniform vec3 color; uniform float time; varying vec2 vUv;
          void main(){ float a = 0.16 + 0.08 * sin(time * 1.7); float y = clamp(vUv.y, 0.0, 1.0); a *= (1.0 - y) * (1.0 - y);
            gl_FragColor = vec4(color * a, a * 0.4);
            #include <colorspace_fragment>
          }`,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
        uniforms: { color: { value: new THREE.Color('#ffd27a') }, time: { value: 0 } },
      });
      this._hlDispose.push(this.edgeMat);
    }
    this.edgeMesh = new THREE.Mesh(geo, this.edgeMat);
    this.edgeMesh.position.y = 0.004; this.edgeMesh.renderOrder = 2;
    this.fxGroup.add(this.edgeMesh);
    this._applyHighlightColors();
  }

  _clearHint() {
    if (this.hintGroup) {
      this.fxGroup.remove(this.hintGroup);
      this.hintGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.hintGroup = null;
    }
  }

  _buildHint(from, to) {
    const [ax, az] = this._xz(from), [bx, bz] = this._xz(to);
    const len = Math.hypot(bx - ax, bz - az);
    const A = new THREE.Vector3(ax, this._h(from) + 0.85, az), B = new THREE.Vector3(bx, this._h(to) + 0.12, bz);
    const C = new THREE.Vector3((ax + bx) / 2, 0.9 + len * 0.12, (az + bz) / 2);
    const dirv = B.clone().sub(A).setY(0).normalize();
    const B2 = B.clone().addScaledVector(dirv, -0.12); B2.y += 0.05;
    const curve = new THREE.QuadraticBezierCurve3(A, C, B2);
    if (!this.arrowMat) {
      this.arrowMat = new THREE.ShaderMaterial({
        vertexShader: SIMPLE_VERT, fragmentShader: ARROW_FRAG, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        uniforms: { color: { value: new THREE.Color('#7ef0ff') }, time: { value: 0 }, opacity: { value: 1 } },
      });
      this.arrowHeadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ff6ff'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      this._hlDispose.push(this.arrowMat, this.arrowHeadMat);
    }
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.075, 12, false), this.arrowMat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 20), this.arrowHeadMat);
    const tan = curve.getTangent(1);
    cone.position.copy(curve.getPoint(1)).addScaledVector(tan, 0.1);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), this.tgMat.clone());
    ring.material.uniforms.color.value.set('#7ef0ff');
    ring.geometry.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(4), 1));
    ring.position.set(bx, this._h(to) + 0.008, bz);
    this._hintRingMat = ring.material;
    g.add(tube, cone, ring);
    g.renderOrder = 8;
    tube.renderOrder = cone.renderOrder = 9;
    this.hintGroup = g;
    this.fxGroup.add(g);
  }

  // ------------------------------------------------------------ effects

  _initShards() {
    const g = new THREE.TetrahedronGeometry(0.035, 0); g.scale(1, 0.4, 2.2);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1 });
    this.shards = new THREE.InstancedMesh(g, m, 160);
    this.shards.count = 0; this.shards.frustumCulled = false; this.shards.castShadow = true;
    this.shards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(160 * 3), 3);
    this.fxGroup.add(this.shards);
    this.shardList = [];
  }

  _shard(x, y, z, color) {
    const R = this.rand;
    if (this.shardList.length >= 160) this.shardList.shift();
    const a = R() * TAU, sp = 0.8 + R() * 1.6;
    this.shardList.push({ x, y, z, vx: Math.cos(a) * sp, vy: 1.5 + R() * 2, vz: Math.sin(a) * sp, rx: R() * TAU, ry: R() * TAU, vr: (R() - 0.5) * 20, t: 0, life: 1.4 + R() * 0.8, c: new THREE.Color(color), s: 0.6 + R() * 0.9 });
  }

  _burstHit(c, king) {
    const R = this.rand, th = this.theme;
    const q = [0.4, 0.7, 1][this.quality];
    const kcol = c.kind === ATT ? th.att : c.kind === DEF ? th.def : th.king;
    const y = c.y + 0.45;
    for (let i = 0; i < 26 * q * (king ? 2 : 1); i++) {
      const a = R() * TAU, s = 1 + R() * 2.5;
      this.sparks.emit({ x: c.x, y, z: c.z, vx: Math.cos(a) * s, vy: (R() - 0.2) * 2.5, vz: Math.sin(a) * s, life: 0.35 + R() * 0.4, size: 0.09 + R() * 0.08, color: colorArr(king ? '#ff9a4a' : '#ffd88a', 2.5), drag: 3, grav: 3, glint: R() < 0.3 ? 1 : 0, fadeIn: 0 });
    }
    for (let i = 0; i < 14 * q * (king ? 2 : 1); i++) this._shard(c.x + (R() - 0.5) * 0.2, y - 0.1, c.z + (R() - 0.5) * 0.2, R() < 0.5 ? kcol.shield : kcol.cloth);
    this.sparks.emit({ x: c.x, y, z: c.z, vx: 0, vy: 0, vz: 0, life: 0.25, size: king ? 3.2 : 1.8, color: colorArr('#fff1c0', 1.4), fadeIn: 0 });
  }

  _dustRing(x, y, z, amount = 1, color = '#c8b89a') {
    const R = this.rand, q = [0.4, 0.7, 1][this.quality];
    const n = Math.round(14 * amount * q);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.3, s = 0.5 + R() * 0.7;
      this.dust.emit({ x: x + Math.cos(a) * 0.25, y: y + 0.03, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * s, vy: 0.15 + R() * 0.25, vz: Math.sin(a) * s, life: 0.7 + R() * 0.6, size: 0.22 + R() * 0.2, color: colorArr(color, 0.9), alpha: 0.45, drag: 3.5, grow: 1.8, fadeIn: 0.05 });
    }
  }

  _goldBurst(k) {
    const R = this.rand, q = [0.45, 0.75, 1][this.quality];
    this.glow.visible = true; this.glow.position.set(k.x, k.y + 0.7, k.z);
    this.glowAnim = { t: 0, dur: 2.4, color: '#ffd27a', size: 6 };
    this.flashAnim = { t: 0, dur: 2.2, color: '#ffcf6a', pos: [k.x, k.y + 1.2, k.z], peak: 40 };
    this.ov = { a: 0.35, color: '#ffd890', add: true, decay: 1.4 };
    this.shake = 0.8;
    // nudge the camera a little towards the king
    _v.set(k.x - this.camera.position.x, 0.7 - this.camera.position.y, k.z - this.camera.position.z).normalize().multiplyScalar(0.06 * this.camera.position.distanceTo(_v2.set(k.x, 0, k.z)));
    this.nudge.copy(_v);
    for (let i = 0; i < 160 * q; i++) {
      const a = R() * TAU, s = 0.5 + R() * 2.2;
      this.sparks.emit({ x: k.x, y: k.y + 0.4, z: k.z, vx: Math.cos(a) * s, vy: 1 + R() * 4, vz: Math.sin(a) * s, life: 1.2 + R() * 1.6, size: 0.08 + R() * 0.12, color: colorArr(R() < 0.7 ? '#ffd27a' : '#fff4d6', 2.2), drag: 1.2, grav: -0.4, glint: R() < 0.35 ? 1 : 0 });
    }
    this.risingSparks = { t: 0, dur: 4, x: k.x, z: k.z, y: k.y };
    this._emit('escape', { sq: k.sq });
  }

  _darkFlash(k) {
    const R = this.rand, q = [0.45, 0.75, 1][this.quality];
    this.ov = { a: 0.55, color: '#05030a', add: false, decay: 0.9 };
    this.shake = 1;
    this.flashAnim = { t: 0, dur: 1.4, color: '#8a5cff', pos: [k.x, (k.y || 0) + 1, k.z], peak: 18 };
    for (let i = 0; i < 70 * q; i++) {
      const a = R() * TAU, s = 0.3 + R() * 1.2;
      this.dust.emit({ x: k.x, y: (k.y || 0) + 0.2, z: k.z, vx: Math.cos(a) * s, vy: 0.3 + R() * 1.2, vz: Math.sin(a) * s, life: 1.4 + R() * 1.2, size: 0.4 + R() * 0.4, color: colorArr('#1a1224', 1), alpha: 0.7, drag: 1.5, grow: 2.2 });
    }
    for (let i = 0; i < 50 * q; i++) {
      const a = R() * TAU, s = 0.5 + R() * 2;
      this.sparks.emit({ x: k.x, y: (k.y || 0) + 0.5, z: k.z, vx: Math.cos(a) * s, vy: R() * 2.5, vz: Math.sin(a) * s, life: 0.8 + R() * 0.8, size: 0.08 + R() * 0.08, color: colorArr('#a070ff', 2), drag: 2, grav: 1 });
    }
  }

  // ------------------------------------------------------------ per frame

  update(dt) {
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    const camDt = dt;
    dt *= this.speed;
    this.time += dt;
    // timeline
    if (this.timeline.length) {
      const due = this.timeline.filter((e) => e.at <= this.time);
      if (due.length) {
        this.timeline = this.timeline.filter((e) => e.at > this.time);
        for (const e of due) e.fn(false);
      }
    }
    this._updateCamera(camDt);
    for (const p of this.pieces) this._animatePiece(p, dt);
    this.pieces = this.pieces.filter((p) => !p.dead);
    const king = this.pieces.find((p) => p.kind === KING && !p.dying);
    if (king) this._lastKingPos = [king.x, king.z];
    this.sparks.update(dt); this.dust.update(dt);
    this._updateShards(dt);
    this._updateFx(dt);
  }

  _animatePiece(p, dt) {
    const R = this.rand, t = this.time * p.spd;
    // selection lift / glow
    const selTarget = p.selected && p.sq === this.sel && !p.walk ? 1 : 0;
    p.lift = approach(p.lift, selTarget, 9, dt);
    p.glow = approach(p.glow, selTarget ? 1 : p.kind === KING && this.celebration && this.celebration.side === DEF ? 1.2 : 0, 6, dt);
    p.flash = Math.max(0, p.flash - dt * 3);
    if (p.struck) { p.flash = Math.max(p.flash, p.struck); p.struck = 0; }
    // idle behaviour: glances, shield bumps, weapon taps
    p.headTimer -= dt;
    if (p.headTimer < 0) { p.headTimer = 2 + R() * 5; p.headYawT = R() < 0.35 ? 0 : (R() - 0.5) * 1.4; }
    p.headYaw = approach(p.headYaw, p.headYawT, 4, dt);
    p.bumpTimer -= dt;
    if (p.bumpTimer < 0) { p.bumpTimer = 6 + R() * 12; p.bump = 1; }
    p.bump = Math.max(0, p.bump - dt * 2.2);
    p.tapTimer -= dt;
    if (p.tapTimer < 0) { p.tapTimer = 7 + R() * 14; p.tap = 1; }
    p.tap = Math.max(0, p.tap - dt * 1.8);
    // rest facing: towards the camera with a personal offset
    if (!p.walk && !p.lunge && !p.fall) {
      const target = this._restYaw() + p.restJ + (p.kind === KING ? 0 : Math.sin(t * 0.13 + p.ph) * 0.15);
      const d = angDiff(p.yaw, target);
      p.yaw += clamp(d * (1 - Math.exp(-1.6 * dt)), -2.5 * dt, 2.5 * dt);
    }
    if (p.walk) {
      const w = p.walk;
      w.t += dt;
      if (w.t < w.turn) {
        p.yaw = w.yaw0 + angDiff(w.yaw0, w.yawTo) * easeInOut(w.t / w.turn);
      } else {
        p.yaw = w.yawTo;
        const s = (w.t - w.turn) / w.stepDur;
        const k = Math.floor(s);
        if (k !== w.lastStep && k < w.len) {
          w.lastStep = k;
          if (k > 0) this._emit('step', { piece: p.kind });
        }
        if (s >= w.len + 0.6) {
          this._endWalk(p);
          this._dustRing(p.x, p.y, p.z, p.kind === KING ? 1.3 : 0.8);
          this._emit('land', { piece: p.kind, sq: p.sq });
        }
      }
    }
    if (p.lunge) { p.lunge.t += dt; if (p.lunge.t >= p.lunge.dur) p.lunge = null; }
    if (p.fall) {
      p.fall.t += dt;
      const f = p.fall;
      if (!f.landed && f.t >= f.dur) {
        f.landed = true;
        const ex = p.x + f.dx * 0.55, ez = p.z + f.dz * 0.55;
        this._dustRing(ex, p.y, ez, f.king ? 2.2 : 1.2);
        this._emit('fall', { kind: p.kind });
        if (f.king) this.shake = Math.max(this.shake, 0.6);
      }
      if (!f.keep) {
        const after = f.t - f.dur - 0.2;
        if (after > 0) { p.fade = clamp(after / 0.7, 0, 1); p.sink = after * 0.35; }
        if (after > 0.75) p.dead = true;
      }
      p.dark = Math.min(1, f.t / f.dur) * (f.king ? 0.9 : 0.55);
    }
    if (p.fadeOut) {
      p.fadeOut.t += dt;
      p.fade = clamp(p.fadeOut.t / p.fadeOut.dur, 0, 1);
      if (p.fade >= 1) p.dead = true;
    }
    if (p.spawn) {
      p.spawn.t += dt;
      const k = clamp(p.spawn.t / p.spawn.dur, 0, 1);
      p.fade = 1 - clamp(k * 1.8, 0, 1);
      if (p.spawn.t >= p.spawn.dur && !p.spawn.landed) { p.spawn.landed = true; if (p.spawn.dur < 0.52) this._dustRing(p.x, p.y, p.z, 0.4); }
      if (p.spawn.t >= p.spawn.dur + 0.3) p.spawn = null;
    }
  }

  _updateShards(dt) {
    const L = this.shardList, m = this.shards;
    let w = 0;
    for (const s of L) {
      s.t += dt;
      if (s.t > s.life) continue;
      s.vy -= 9 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const floor = this.board ? this._h(this._sqAt(s.x, s.z)) + 0.01 : 0;
      if (s.y < floor) { s.y = floor; s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; s.vr *= 0.5; }
      s.rx += s.vr * dt; s.ry += s.vr * 0.7 * dt;
      const sc = s.s * (1 - Math.max(0, (s.t - s.life + 0.4) / 0.4));
      _q.setFromEuler(_e.set(s.rx, s.ry, 0));
      _m.compose(_v.set(s.x, s.y, s.z), _q, _s.set(sc, sc, sc));
      m.setMatrixAt(w, _m); m.setColorAt(w, s.c);
      L[w++] = s;
    }
    L.length = w;
    m.count = w;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  _updateFx(dt) {
    const T = this.time;
    for (const m of [this.tgMat, this.selMat, this.curMat, this.hovMat, this.lmFromMat, this.lmToMat]) m.uniforms.time.value = T;
    this.pillarMat.uniforms.time.value = T;
    if (this.edgeMat) this.edgeMat.uniforms.time.value = T;
    if (this.arrowMat) this.arrowMat.uniforms.time.value = T;
    if (this._hintRingMat) this._hintRingMat.uniforms.time.value = T;
    // selection
    const sp = this._pieceAt(this.sel);
    if (sp && this.sel >= 0) {
      this.selMesh.visible = true; this.pillar.visible = true;
      this.selMesh.position.set(sp.x, sp.y + 0.008, sp.z);
      this.pillar.position.set(sp.x, sp.y, sp.z);
      this.pillarMat.uniforms.opacity.value = 0.13 + 0.04 * Math.sin(T * 3);
    } else { this.selMesh.visible = false; this.pillar.visible = false; }
    const place = (mesh, sq, lift = 0.007) => {
      if (sq >= 0 && this.spec && sq < this.n * this.n) {
        const [x, z] = this._xz(sq); mesh.visible = true; mesh.position.set(x, this._h(sq) + lift, z);
      } else mesh.visible = false;
    };
    place(this.curMesh, this.cursor, 0.01);
    if (this.curMesh.visible) { const s = 1 + 0.05 * Math.sin(T * 5); this.curMesh.scale.set(s, 1, s); }
    place(this.hovMesh, this.hover !== this.cursor ? this.hover : -1, 0.005);
    const lm = this.busy ? null : this.lastMove;
    place(this.lmFrom, lm ? lm.from : -1, 0.004);
    place(this.lmTo, lm ? lm.to : -1, 0.004);
    // burst glow, flash light, overlay
    if (this.glowAnim) {
      const g = this.glowAnim; g.t += dt;
      const k = g.t / g.dur;
      if (k >= 1) { this.glowAnim = null; this.glow.visible = false; } else {
        const s = g.size * (0.3 + easeOut(Math.min(1, k * 2)) * 0.9);
        this.glow.scale.set(s, s, 1);
        this.glowMat.opacity = (1 - k) * (1 - k) * 1.2;
        this.glowMat.color.set(g.color);
      }
    }
    if (this.flashAnim) {
      const f = this.flashAnim; f.t += dt;
      const k = f.t / f.dur;
      this.flash.color.set(f.color);
      this.flash.position.set(...f.pos);
      this.flash.intensity = k >= 1 ? 0 : f.peak * Math.pow(1 - k, 2) * Math.min(1, f.t * 12);
      if (k >= 1) this.flashAnim = null;
    }
    if (this.risingSparks) {
      const r = this.risingSparks; r.t += dt;
      if (r.t > r.dur) this.risingSparks = null; else {
        const R = this.rand, q = [0.4, 0.7, 1][this.quality];
        const nEm = Math.round(dt * 70 * q * (1 - r.t / r.dur));
        for (let i = 0; i < nEm; i++) {
          const a = R() * TAU, rr = 0.2 + R() * 0.5;
          this.sparks.emit({ x: r.x + Math.cos(a) * rr, y: r.y + 0.1, z: r.z + Math.sin(a) * rr, vx: Math.cos(a) * 0.2, vy: 1.2 + R() * 1.8, vz: Math.sin(a) * 0.2, life: 1.2 + R(), size: 0.06 + R() * 0.08, color: colorArr('#ffcf6a', 2), drag: 0.6, glint: R() < 0.3 ? 1 : 0 });
        }
      }
    }
    const ov = this.ov;
    if (ov && ov.a > 0.002) {
      this.overlay.visible = true;
      this.ovMat.uniforms.color.value.set(ov.color);
      this.ovMat.uniforms.opacity.value = ov.a;
      this.ovMat.blendDst = ov.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
      ov.a *= Math.exp(-(ov.decay || 1.5) * dt * 2);
    } else this.overlay.visible = false;
    // the king glows softly while celebrating an escape
    if (this.celebration) this.celebration.t += dt;
  }

  /** Writes instance matrices and effects for every piece. */
  _writeInstances() {
    if (!this.kinds) return;
    const counts = { 1: 0, 2: 0, 3: 0 };
    let nc = 0;
    for (const p of this.pieces) {
      const K = this.kinds[p.kind];
      if (!K) continue;
      const idx = counts[p.kind];
      if (idx >= K.cap) continue;
      counts[p.kind]++;
      this._pose(p, K, idx);
      if (nc < 400 && !p.fall) {
        // contact shadow follows the figure, fading as it hops or lifts
        const k = clamp(1 - this._lastHop * 2.5, 0.25, 1) * (1 - p.fade);
        const r = K.fig.radius * 2.35 * (1.1 - 0.1 * k);
        _m.makeScale(r, 1, r * 0.92);
        _m.setPosition(this._lastX, p.y + 0.003, this._lastZ);
        if (k < 0.02) _m.makeScale(0.0001, 1, 0.0001);
        this.contact.setMatrixAt(nc++, _m);
      }
    }
    this.contact.count = nc;
    this.contact.instanceMatrix.needsUpdate = true;
    for (const kind of [ATT, DEF, KING]) {
      const K = this.kinds[kind];
      for (const part of PART_NAMES) {
        const m = K.meshes[part];
        m.count = counts[kind];
        m.instanceMatrix.needsUpdate = true;
      }
      K.fx.needsUpdate = true;
    }
  }

  _pose(p, K, idx) {
    const t = this.time * p.spd, piv = K.fig.pivots;
    let x = p.x, y = p.y, z = p.z, yaw = p.yaw;
    let lean = 0, sway = 0, sy = 1, hop = 0;
    let wRot = 0, wSide = 0, sRot = 0, sYaw = 0, hPitch = 0;
    // idle: breathing, sway, weight shift
    const breath = Math.sin(t * 2.1 + p.ph);
    sy = 1 + breath * 0.007;
    sway = Math.sin(t * 0.9 + p.ph2) * 0.022;
    lean = Math.sin(t * 0.7 + p.ph3) * 0.014;
    wRot = Math.sin(t * 1.1 + p.ph) * 0.04 - Math.sin(p.tap * Math.PI) * 0.25;
    sRot = -Math.sin(p.bump * Math.PI) * 0.22;
    sYaw = Math.sin(p.bump * Math.PI * 2) * 0.1;
    // selection: lifted and hovering
    if (p.lift > 0.001) {
      hop += p.lift * (0.16 + Math.sin(this.time * 3.2 + p.ph) * 0.025);
      wRot -= p.lift * 0.35; sRot -= p.lift * 0.15; hPitch -= p.lift * 0.15;
    }
    // walking: hop from square to square
    if (p.walk) {
      const w = p.walk;
      if (w.t < w.turn) { const a = w.pts[0]; x = a[0]; z = a[1]; y = a[2]; hop += Math.sin(Math.PI * w.t / w.turn) * 0.025; }
      else {
        const s = Math.min(w.len, (w.t - w.turn) / w.stepDur);
        const k = Math.min(w.len - 1, Math.floor(s)), f = s - k;
        const a = w.pts[k], b = w.pts[k + 1] || a;
        const e = easeInOut(Math.min(1, f));
        x = lerp(a[0], b[0], e); z = lerp(a[1], b[1], e); y = lerp(a[2], b[2], e);
        if (s < w.len) {
          hop += Math.sin(Math.PI * f) * (p.kind === KING ? 0.075 : 0.09) + (a[2] !== b[2] ? Math.sin(Math.PI * f) * 0.04 : 0);
          lean += 0.13 * Math.sin(Math.PI * f) + 0.05;
          const st = Math.sin((k + f) * Math.PI);
          wRot += st * 0.35; sRot -= st * 0.25; sway += st * 0.05;
        } else {
          // settle: a little squash after the last step
          const g = (w.t - w.turn - w.len * w.stepDur) / 0.6;
          sy *= 1 - Math.sin(Math.PI * clamp(g * 1.6, 0, 1)) * 0.06;
        }
      }
    }
    // lunge: turn to the victim, wind up, strike, recover
    if (p.lunge) {
      const L = p.lunge, k = L.t / L.dur;
      const ty = Math.atan2(L.tx - p.x, L.tz - p.z);
      yaw = L.yaw0 + angDiff(L.yaw0, ty) * easeInOut(clamp(k / 0.25, 0, 1));
      if (k > 0.7) yaw = ty + angDiff(ty, p.yaw) * easeInOut((k - 0.7) / 0.3);
      const wind = clamp((k - 0.15) / 0.3, 0, 1), strike = clamp((k - 0.45) / 0.12, 0, 1), back = clamp((k - 0.62) / 0.38, 0, 1);
      const ext = (wind < 1 ? 0 : strike) * (1 - back);
      wRot += (-1.25 * easeOut(wind) * (1 - strike) + 0.9 * strike) * (1 - back);
      lean += -0.12 * wind * (1 - strike) + 0.28 * ext;
      const dx = L.tx - p.x, dz = L.tz - p.z, l = Math.hypot(dx, dz) || 1;
      x += (dx / l) * 0.2 * ext; z += (dz / l) * 0.2 * ext;
      hop += Math.sin(Math.PI * clamp((k - 0.3) / 0.3, 0, 1)) * 0.06;
      sRot -= 0.3 * wind * (1 - back);
      if (p.lunge.t >= p.lunge.dur - 0.02) p.yaw = yaw;
    }
    // spawn: drop in with a bounce
    if (p.spawn) {
      const k = clamp(p.spawn.t / p.spawn.dur, 0, 1);
      const drop = p.spawn.t < 0 ? 1 : 1 - easeIn(k);
      hop += drop * 1.4;
      if (k >= 1) { const b = (p.spawn.t - p.spawn.dur) / 0.3; sy *= 1 - Math.sin(Math.PI * clamp(b, 0, 1)) * 0.1; }
    }
    // celebrations
    if (p.cheer && !p.fall) {
      const c = Math.max(0, Math.sin(this.time * 7 + p.ph * 2));
      hop += c * 0.1 * p.cheer;
      wRot += (-2.2 + Math.sin(this.time * 7 + p.ph) * 0.3) * p.cheer;
      hPitch -= 0.25 * p.cheer;
    }
    if (p.sad && !p.fall) { hPitch += 0.4 * p.sad; wRot += 0.15 * p.sad; lean += 0.08 * p.sad; sRot += 0.2 * p.sad; }
    // falling: struck, then topple away from the striker, then sink and fade
    let topple = 0;
    if (p.fall) {
      const f = p.fall, k = clamp(f.t / f.dur, 0, 1);
      const recoil = clamp(f.t / 0.12, 0, 1);
      topple = easeIn(k) * (Math.PI / 2 - 0.12) + (k >= 1 ? Math.sin(Math.min(1, (f.t - f.dur) / 0.3) * Math.PI) * 0.08 : 0);
      topple -= Math.sin(recoil * Math.PI) * 0.1;
      wRot += 0.8 * k; sRot += 0.6 * k; hPitch -= 0.3 * k;
      y -= p.sink;
    }
    // base matrix: T * topple * yaw * lean * sway * scale
    this._lastHop = hop; this._lastX = x; this._lastZ = z;
    _base.makeTranslation(x, y + hop, z);
    if (topple) {
      const f = p.fall;
      _axis.set(f.dz, 0, -f.dx).normalize();
      const r = 0.3;
      _m.makeTranslation(f.dx * r, 0, f.dz * r);
      _m2.makeRotationAxis(_axis, topple);
      _m.multiply(_m2);
      _m2.makeTranslation(-f.dx * r, 0, -f.dz * r);
      _m.multiply(_m2);
      _base.multiply(_m);
    }
    _q.setFromEuler(_e.set(lean, yaw, sway, 'YXZ'));
    _m.compose(_v.set(0, 0, 0), _q, _s.set(1, sy, 1));
    _base.multiply(_m);
    const M = K.meshes;
    M.body.setMatrixAt(idx, _base);
    // head
    this._partMatrix(_base, piv.head, p.headYaw * (p.walk || p.lunge ? 0.2 : 1), hPitch + Math.sin(t * 0.8 + p.ph3) * 0.03, 0, 'YXZ');
    M.head.setMatrixAt(idx, _m3);
    this._partMatrix(_base, piv.weapon, 0, wRot, wSide, 'XYZ');
    M.weapon.setMatrixAt(idx, _m3);
    this._partMatrix(_base, piv.shield, sYaw, sRot, 0, 'YXZ');
    M.shield.setMatrixAt(idx, _m3);
    const fx = K.fx.array;
    fx[idx * 4] = p.glow;
    fx[idx * 4 + 1] = p.fade;
    fx[idx * 4 + 2] = p.flash * 0.55;
    fx[idx * 4 + 3] = p.dark;
  }

  /** _m3 = base * T(pivot) * R(euler) * T(-pivot) */
  _partMatrix(base, pivot, ry, rx, rz, order) {
    _q.setFromEuler(_e.set(rx, ry, rz, order));
    _m.makeRotationFromQuaternion(_q);
    _m2.makeTranslation(pivot.x, pivot.y, pivot.z);
    _m2.multiply(_m);
    _m.makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    _m2.multiply(_m);
    _m3.multiplyMatrices(base, _m2);
  }

  render() {
    if (!this.board || !this.kinds) { this.renderer.clear(); return; }
    this._writeInstances();
    this.renderer.render(this.scene, this.camera);
  }

  /** Renderer statistics for diagnostics. */
  stats() {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, pieces: this.pieces.length };
  }
}
