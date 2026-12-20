// Hnefa! 2D board view (Canvas 2D). Implements the shared board-view
// interface (docs/CONTRACTS.md, "Board views"): a carved board in the
// theme's material with living figurine pieces that walk, strike, topple and
// cheer. The static board is cached in an offscreen canvas; pieces come from
// the frame cache in art/pieces.js, so a full 19x19 board stays at 60 fps.
//
// Extra (optional) hooks for the integrator:
//   view.onEvent = (name, info) => {}   animation beats for sound effects:
//     'lift' 'step' 'land' 'strike' 'fall' 'king-fall' 'escape' 'deploy' 'cheer'
//     info = { x, y } (CSS px, e.g. for audio panning: x / W * 2 - 1), plus { kind, square }
//   view.reducedMotion = true           shorter, calmer animations, no screen flashes
//   view.squareCenter(i) -> {x, y}      CSS px centre of a square (for HUD effects)
import { boardGeom, paintBoard } from './board2d-art.js';
import { drawPiece, ATTACK_HIT, FEET_Y } from './art/pieces.js';
import { TAU, clamp, lerp, easeOut, easeInOut, smooth, bump, rgba, mix, shade } from './art/kit.js';

const ATT = 1, DEF = 2, KING = 3;
const sideOf = (p) => (p === ATT ? 1 : p === DEF || p === KING ? 2 : 0);

let uid = 1;

export class Board2D {
  constructor() {
    this.spec = { n: 11, escape: 'corner', throne: true, corners: true, kingArmed: true };
    this.n = 11;
    this.rect = { x: 0, y: 0, w: 600, h: 600 };
    this.G = boardGeom(this.rect, 11);
    this.theme = null;
    this.q = 2;
    this.dpr = 1; this.W = 0; this.H = 0;
    this.pieces = [];          // live pieces on the board
    this.at = [];              // square -> piece
    this.dying = [];           // captured pieces falling / fading
    this.ghosts = [];          // kneeling captured king, kept until a new game
    this.sel = -1; this.targets = []; this.targetSet = new Set();
    this.cursor = -1; this.hover = -1; this.hint = null; this.lastMove = null;
    this.time = 0;
    this.particles = [];
    this.fx = [];
    this.mv = null;
    this.pending = null;
    this.celebration = null;
    this.state = null;
    this._static = null; this._staticKey = ''; this._staticM = 0;
    this._list = [];
    this._st = {};
    this.onEvent = null;
    this.reducedMotion = false;
    this._synced = false;
    this.hoverT = 0; this.cursorT = 0; this.hintT = 0; this.selT = 0;
  }

  // ------------------------------------------------------------------ interface

  get busy() { return !!this.mv; }

  setVariant(spec) {
    if (!spec) return;
    const n = spec.n || this.n;
    this.spec = { ...this.spec, ...spec, n };
    if (n !== this.n) { this.n = n; this.pieces = []; this.at = new Array(n * n); this._synced = false; }
    this.G = boardGeom(this.rect, this.n);
    this._staticKey = '';
  }

  layout(rect /* , screen */) {
    if (!rect) return;
    this.rect = { x: rect.x || 0, y: rect.y || 0, w: rect.w, h: rect.h };
    this.G = boardGeom(this.rect, this.n);
  }

  setTheme(theme) { if (theme && theme !== this.theme) { this.theme = theme; this._staticKey = ''; } }

  resize(W, H, dpr) { this.W = W; this.H = H; if (dpr && dpr !== this.dpr) { this.dpr = dpr; this._staticKey = ''; } }

  setQuality(q) { q = clamp(Math.round(q), 0, 2); if (q !== this.q) { this.q = q; this._staticKey = ''; } }

  dispose() {
    this._static = null; this.pieces = []; this.at = []; this.dying = []; this.ghosts = [];
    this.particles = []; this.fx = []; this.mv = null; this.pending = null;
  }

  sync(state) {
    if (!state) return;
    if (this.mv) { this.pending = state; return; }
    this._applyState(state);
  }

  setSelection(i, targets) {
    const prev = this.sel >= 0 ? this.at[this.sel] : null;
    if (prev && i !== this.sel) { prev.liftTo = 0; if (prev.pose === 'lifted') setPose(prev, 'idle'); }
    this.sel = i == null ? -1 : i;
    this.targets = targets ? Array.from(targets) : [];
    this.targetSet = new Set(this.targets);
    this.selT = 0;
    const p = this.sel >= 0 ? this.at[this.sel] : null;
    if (p && !this.mv) {
      p.liftTo = 1; setPose(p, 'lifted');
      this._emit('lift', p);
    }
  }
  setCursor(i) { if (i !== this.cursor) { this.cursor = i == null ? -1 : i; this.cursorT = 0; } }
  setHover(i) { if (i !== this.hover) { this.hover = i == null ? -1 : i; this.hoverT = 0; } }
  setHint(from, to) {
    if (from == null || from < 0 || to == null || to < 0) this.hint = null;
    else if (!this.hint || this.hint.from !== from || this.hint.to !== to) { this.hint = { from, to }; this.hintT = 0; }
  }

  celebrate(side, reason) {
    this.celebration = { side, reason, t: 0 };
    const king = this.pieces.find((p) => p.kind === KING) || this.ghosts[0];
    const kx = king ? king.x : (this.n - 1) / 2, ky = king ? king.y : (this.n - 1) / 2;
    if (side === 1 || side === 2) {
      for (const p of this.pieces) {
        const d = Math.hypot(p.x - kx, p.y - ky);
        const delay = this.reducedMotion ? 0 : d * 0.05 + Math.random() * 0.1;
        if (sideOf(p.kind) === side) { p.liftTo = 0; queuePose(p, 'cheer', delay, 0.45); }
        else if (reason !== 'resign' && reason !== 'move-limit') queuePose(p, 'kneel', delay + 0.25, 0.7);
      }
      if (side === 2 && king) this._addFx('rays', king.x, king.y, 1e9, '#ffd56a');
      if (side === 1 && reason === 'capture') this._addFx('gloom', kx, ky, 1e9, '#2a0a2a');
      this._emit('cheer', king || { x: kx, y: ky });
    } else {
      this._addFx('shimmer', (this.n - 1) / 2, (this.n - 1) / 2, 2.5, '#d8e4f0');
    }
  }

  pick(px, py) {
    const G = this.G, n = this.n;
    const fx = (px - G.gx) / G.sq, fy = (py - G.gy) / G.sq;
    if (!(fx >= 0 && fy >= 0 && fx < n && fy < n)) return -1;
    const x = Math.floor(fx), y = Math.floor(fy), i = y * n + x;
    if (this.targetSet.has(i)) return i;
    // the figure of the piece below stands up into this square: a tap on its head picks it
    if (!this.at[i] && y + 1 < n && this.at[i + n] && fy - y > 0.4) return i + n;
    return i;
  }

  /** CSS px centre of a square. */
  squareCenter(i) {
    const G = this.G, n = this.n;
    return { x: G.gx + ((i % n) + 0.5) * G.sq, y: G.gy + (Math.floor(i / n) + 0.5) * G.sq };
  }

  animateMove(m, done) {
    if (this.mv) this._finishMove();
    if (!m) { done && done(); return; }
    const n = this.n;
    const fx = m.from % n, fy = (m.from / n) | 0, tx = m.to % n, ty = (m.to / n) | 0;
    // the mover: normally still on m.from; if sync() already ran, it is on m.to
    let p = this.at[m.from];
    if (!p || (m.piece && p.kind !== m.piece)) {
      p = this.at[m.to] && (!m.piece || this.at[m.to].kind === m.piece) ? this.at[m.to] : null;
      if (p) this.at[m.to] = undefined;
      else p = this._newPiece(m.piece || DEF, m.from);
      p.sq = m.from; p.x = fx; p.y = fy;
      this.at[m.from] = p;
      if (!this.pieces.includes(p)) this.pieces.push(p);
    }
    // victims: still on the board unless sync() already removed them
    const caps = m.captures || [];
    const victims = caps.map((sq, k) => {
      let v = this.at[sq];
      if (!v) {
        const kind = (m.capturedPieces && m.capturedPieces[k]) || (sideOf(p.kind) === 1 ? DEF : ATT);
        v = this._newPiece(kind, sq); this.at[sq] = v; this.pieces.push(v);
      }
      return v;
    });
    // move the mover in the board map now; its drawn position is animated
    this.at[m.from] = undefined; this.at[m.to] = p; p.sq = m.to;
    if (this.sel >= 0) { this.sel = -1; this.targets = []; this.targetSet.clear(); }
    this.hint = null;
    const dist = Math.abs(tx - fx) + Math.abs(ty - fy);
    const rm = this.reducedMotion;
    const per = rm ? Math.min(0.08, 0.4 / dist) : clamp(1.05 / dist, 0.1, 0.2);
    const lift = rm ? 0.04 : 0.11;
    const walk = dist * per;
    const tCap = lift + walk + 0.06;
    const dir = [Math.sign(tx - fx), Math.sign(ty - fy)];
    if (dir[0]) p.facing = dir[0];
    p.liftTo = 0.35;
    setPose(p, 'walk');
    this.lastMove = { from: m.from, to: m.to };
    this._emit('lift', p);
    // captures: who strikes whom
    const plan = victims.map((v, k) => {
      const vx = v.x, vy = v.y;
      const caps2 = [];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nb) {
        const x = vx + dx, y = vy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const q = x + y * n === m.to ? p : this.at[x + y * n];
        if (q && q !== v && sideOf(q.kind) === sideOf(p.kind) && !victims.includes(q)) caps2.push(q);
      }
      caps2.sort((a, b) => (a === p ? -1 : b === p ? 1 : 0));
      const max = v.kind === KING ? 4 : 2;
      return { v, by: caps2.slice(0, max), at: tCap + k * 0.12 };
    });
    const strikeDur = rm ? 0.35 : 0.62;
    const hitAt = plan.length ? Math.max(...plan.map((c) => c.at)) + strikeDur * ATTACK_HIT : tCap;
    const escape = m.reason === 'escape' || (m.winner === 2 && p.kind === KING && this._isEscape(m.to));
    const kingDown = victims.some((v) => v.kind === KING);
    let end = plan.length ? hitAt + (kingDown ? 1.1 : 0.62) : tCap + 0.05;
    if (escape) end = Math.max(end, tCap + (rm ? 0.5 : 1.05));
    this.mv = {
      m, p, fx, fy, tx, ty, dist, per, lift, walk, tCap, plan, strikeDur, end, escape, done, t: 0,
      stepped: 0, struck: new Set(), landed: false, escaped: false,
    };
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 2) dt /= 1000;          // tolerate milliseconds
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.hoverT += dt; this.cursorT += dt; this.hintT += dt; this.selT += dt;
    if (this.mv) this._stepMove(dt);
    const all = this.pieces;
    for (let i = 0; i < all.length; i++) stepPiece(all[i], dt, this);
    for (const p of this.dying) stepPiece(p, dt, this);
    for (const p of this.ghosts) stepPiece(p, dt, this);
    if (this.dying.length) this.dying = this.dying.filter((p) => !p.gone);
    if (this.celebration) this.celebration.t += dt;
    // particles (grid units)
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      a.t += dt;
      a.vy += (a.g || 0) * dt;
      const dr = Math.pow(a.drag || 1, dt);
      a.vx *= dr; a.vy *= dr;
      a.x += a.vx * dt; a.y += a.vy * dt;
      if (a.z != null) { a.vz -= 9 * dt; a.z += a.vz * dt; if (a.z < 0) { a.z = 0; a.vz *= -0.35; a.vx *= 0.6; a.vy *= 0.6; } }
      a.rot += (a.vr || 0) * dt;
    }
    if (ps.length) this.particles = ps.filter((a) => a.t < a.life);
    for (const f of this.fx) f.t += dt;
    if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.life);
  }

  draw(ctx, t) {
    if (!this.theme) return;
    const G = this.G, sq = G.sq, n = this.n;
    this._ensureStatic();
    if (this._static) {
      const M = this._staticM;
      ctx.drawImage(this._static, G.x - M, G.y - M, G.S + 2 * M, G.S + 2 * M);
    }
    const th = this.theme, acc = (th.ui && th.ui.accent) || th.board.accent;
    const T = this.time;
    // ---- floor highlights (under the pieces)
    ctx.save();
    this._drawEdgeGlow(ctx, acc, T);
    if (this.lastMove && !this.mv) this._drawTrail(ctx, this.lastMove.from, this.lastMove.to, th);
    if (this.hover >= 0 && this.hover < n * n && this.hover !== this.cursor) {
      const [x, y] = this._xy(this.hover);
      ctx.fillStyle = rgba('#ffffff', 0.08 + 0.04 * Math.min(1, this.hoverT * 6));
      ctx.fillRect(x - sq / 2, y - sq / 2, sq, sq);
    }
    if (this.sel >= 0) this._drawSelection(ctx, acc, T);
    if (this.targets.length) this._drawTargets(ctx, acc, T);
    ctx.restore();
    this._drawFx(ctx, T, true);
    // ---- pieces, back to front
    this._drawPieces(ctx);
    // ---- effects
    this._drawParticles(ctx);
    this._drawFx(ctx, T, false);
    if (this.hint) this._drawHint(ctx, acc, T);
    if (this.cursor >= 0 && this.cursor < n * n) this._drawCursor(ctx, acc, T);
  }

  // ------------------------------------------------------------------ state

  _newPiece(kind, sq) {
    const n = this.n, x = sq % n, y = (sq / n) | 0, c = (n - 1) / 2;
    let facing = 1;
    if (kind === ATT) facing = x < c ? 1 : x > c ? -1 : (y < c ? 1 : -1);
    else if (kind === DEF) facing = x < c ? -1 : x > c ? 1 : (y < c ? -1 : 1);
    const h = hash(sq * 31 + kind * 7 + uid);
    return {
      id: uid++, kind, sq, x, y, facing, f: facing, pose: 'idle', pt: 0, dur: 0, queued: null,
      walkPhase: 0, lift: 0, liftTo: 0, alpha: 1, phase: h * 6, variant: Math.floor(hash(sq * 17 + kind) * 3),
      drop: 0, dropDelay: 0, fallDir: 1, lx: 0, ly: 0, gone: false,
    };
  }

  _applyState(s) {
    this.state = s;
    const n = s.n || this.n;
    if (n !== this.n) this.setVariant({ ...this.spec, n, escape: s.escape || this.spec.escape, throne: s.throne != null ? s.throne >= 0 : true, corners: s.corners ? s.corners.length > 0 : true });
    else if (s.escape && s.escape !== this.spec.escape) { this.spec.escape = s.escape; this._staticKey = ''; }
    const N = n * n, b = s.board;
    const old = this.at;
    let changed = 0;
    for (let i = 0; i < N; i++) if ((old[i] ? old[i].kind : 0) !== b[i]) changed++;
    const fresh = !this._synced || changed > 6;
    const at = new Array(N);
    const pieces = [];
    let added = 0;
    for (let i = 0; i < N; i++) {
      const k = b[i];
      if (!k) continue;
      let p = old[i];
      if (p && p.kind === k && !fresh) { p.sq = i; p.x = i % n; p.y = (i / n) | 0; }
      else {
        p = this._newPiece(k, i);
        if (!this.reducedMotion) {
          if (fresh) { p.drop = 1; p.dropDelay = 0.15 + dist2(p.x, p.y, (n - 1) / 2) * 0.045 + hash(i) * 0.08; }
          else { p.alpha = 0; p.drop = 0.35; p.dropDelay = 0; }
        }
        added++;
      }
      if (fresh || !s.winner) {
        if (p.pose !== 'idle' && p.pose !== 'lifted') setPose(p, 'idle');
        p.queued = null; p.lift = Math.min(p.lift, 1); p.liftTo = 0;
      }
      at[i] = p; pieces.push(p);
    }
    this.at = at; this.pieces = pieces;
    this.lastMove = s.lastMove || null;
    if (!s.winner) { this.celebration = null; this.fx = this.fx.filter((f) => f.life < 1e8); this.ghosts = []; }
    if (fresh) { this.ghosts = []; this.dying = []; this.particles = []; this.fx = []; this.celebration = null; }
    if (this.sel >= 0 && at[this.sel]) { at[this.sel].liftTo = 1; setPose(at[this.sel], 'lifted'); }
    if (fresh && added) this._emit('deploy', { x: (n - 1) / 2, y: (n - 1) / 2 });
    this._synced = true;
  }

  _isEscape(sq) {
    const n = this.n, x = sq % n, y = (sq / n) | 0;
    if (this.spec.escape === 'edge') return x === 0 || y === 0 || x === n - 1 || y === n - 1;
    return (x === 0 || x === n - 1) && (y === 0 || y === n - 1);
  }

  // ------------------------------------------------------------------ move animation

  _stepMove(dt) {
    const mv = this.mv, p = mv.p;
    mv.t += dt;
    const t = mv.t;
    // walk
    const w = clamp((t - mv.lift) / Math.max(0.001, mv.walk));
    const e = easeInOut(w) * 0.85 + w * 0.15;
    p.x = lerp(mv.fx, mv.tx, e); p.y = lerp(mv.fy, mv.ty, e);
    p.walkPhase = e * mv.dist * Math.PI * 2;
    const steps = Math.floor(e * mv.dist * 2 + 0.5);
    while (mv.stepped < steps && t > mv.lift) { mv.stepped++; if (mv.stepped % 2 === 0 || mv.dist === 1) this._dust(p.x, p.y + 0.18, 2, 0.4); this._emit('step', p); }
    if (t >= mv.lift + mv.walk && !mv.landed) {
      mv.landed = true;
      p.x = mv.tx; p.y = mv.ty; p.liftTo = 0;
      setPose(p, 'idle');
      this._dust(p.x, p.y + 0.15, 6, 0.6);
      this._emit('land', p);
    }
    // escape
    if (mv.escape && !mv.escaped && t >= mv.tCap) {
      mv.escaped = true;
      setPose(p, 'cheer', 0.45);
      this._addFx('burst', p.x, p.y, 1.4, '#ffd56a');
      this._gold(p.x, p.y, this.reducedMotion ? 10 : 36);
      this._emit('escape', p);
    }
    // strikes
    for (const c of mv.plan) {
      if (t >= c.at && !c.started) {
        c.started = true;
        c.by.forEach((q, k) => {
          const dx = c.v.x - q.x, dy = c.v.y - q.y;
          if (Math.abs(dx) > 0.01) q.facing = Math.sign(dx);
          q.lx = Math.sign(Math.round(dx)) ; q.ly = Math.sign(Math.round(dy));
          setPose(q, 'attack', mv.strikeDur, k * 0.07);
        });
      }
      if (t >= c.at + mv.strikeDur * ATTACK_HIT && !mv.struck.has(c)) {
        mv.struck.add(c);
        const v = c.v;
        const by = c.by[0];
        const dx = by ? v.x - by.x : 1;
        v.fallDir = Math.abs(dx) > 0.01 ? Math.sign(dx) : (hash(v.sq) < 0.5 ? -1 : 1);
        if (Math.abs(dx) > 0.01) v.facing = -Math.sign(dx);
        this.at[v.sq] = this.at[v.sq] === v ? undefined : this.at[v.sq];
        this.pieces = this.pieces.filter((q) => q !== v);
        this._sparks(v.x, v.y - 0.35, v.kind === KING ? 26 : 14);
        if (v.kind === KING) {
          setPose(v, 'kneel', 0.9);
          this.ghosts.push(v);
          this._addFx('dark', v.x, v.y, 1.6, '#3a0d3a');
          this._addFx('darkglow', v.x, v.y, 2.2, '#b040e0');
          this._smoke(v.x, v.y, 18);
          this._emit('king-fall', v);
        } else {
          setPose(v, 'fall', 1.1);
          v.dying = true;
          this.dying.push(v);
          this._chips(v, 12);
          this._dust(v.x, v.y + 0.1, 8, 0.8);
          this._emit('fall', v);
        }
        this._emit('strike', by || v);
      }
    }
    if (t >= mv.end) this._finishMove();
  }

  _finishMove() {
    const mv = this.mv;
    if (!mv) return;
    // fast-forward everything that has not happened yet
    const p = mv.p;
    p.x = mv.tx; p.y = mv.ty; p.liftTo = 0;
    if (p.pose === 'walk') setPose(p, 'idle');
    for (const c of mv.plan) {
      if (!mv.struck.has(c)) {
        const v = c.v;
        this.at[v.sq] = this.at[v.sq] === v ? undefined : this.at[v.sq];
        this.pieces = this.pieces.filter((q) => q !== v);
        if (v.kind === KING) { setPose(v, 'kneel', 0.9); this.ghosts.push(v); }
        else { setPose(v, 'fall', 0.6); this.dying.push(v); }
      }
    }
    this.mv = null;
    const done = mv.done;
    if (this.pending) { const s = this.pending; this.pending = null; this._applyState(s); }
    if (done) done();
  }

  // ------------------------------------------------------------------ particles & fx

  _emit(name, p) {
    if (!this.onEvent) return;
    try {
      const c = p ? this._xyf(p.x, p.y) : [0, 0];
      this.onEvent(name, { x: c[0], y: c[1], kind: p && p.kind, square: p && p.sq });
    } catch (e) { /* listener errors must not break the animation */ }
  }
  _addFx(kind, x, y, life, color) { this.fx.push({ kind, x, y, t: 0, life, color }); }
  _dust(x, y, n, s) {
    if (this.q === 0) n = Math.ceil(n / 2);
    const c = this.theme ? mix(this.theme.board.light, '#d8c8a8', 0.5) : '#ccb';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (0.3 + Math.random() * 0.6) * s;
      this.particles.push({ kind: 'dust', x: x + Math.cos(a) * 0.15, y: y + Math.sin(a) * 0.06, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4 - 0.1, g: 0, drag: 0.08, t: 0, life: 0.5 + Math.random() * 0.4, size: 0.08 + Math.random() * 0.08, rot: 0, color: c });
    }
  }
  _sparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 1.5 + Math.random() * 2.5;
      this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, g: 5, drag: 0.2, t: 0, life: 0.25 + Math.random() * 0.3, size: 0.02 + Math.random() * 0.02, rot: 0, color: '#ffe8a8' });
    }
    this.particles.push({ kind: 'ring', x, y: y + 0.1, vx: 0, vy: 0, t: 0, life: 0.35, size: 0.5, rot: 0, color: '#ffffff' });
  }
  _chips(v, n) {
    const th = this.theme;
    if (!th) return;
    const cols = v.kind === ATT ? [th.att.body, th.att.shield, th.att.trim] : [th.def.body, th.def.shield, th.def.trim];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 0.6 + Math.random() * 1.4;
      this.particles.push({ kind: 'chip', x: v.x + (Math.random() - 0.5) * 0.3, y: v.y + (Math.random() - 0.5) * 0.2, z: 0.2 + Math.random() * 0.3, vz: 1.5 + Math.random() * 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, g: 0, drag: 0.4, t: 0, life: 0.9 + Math.random() * 0.6, size: 0.03 + Math.random() * 0.04, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 18, color: cols[i % 3] });
    }
  }
  _gold(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 0.8 + Math.random() * 2.2;
      this.particles.push({ kind: 'gold', x, y: y - 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, g: 1.6, drag: 0.35, t: 0, life: 1 + Math.random() * 0.8, size: 0.04 + Math.random() * 0.05, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 6, color: Math.random() < 0.3 ? '#ffffff' : '#ffd56a' });
    }
  }
  _smoke(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 0.2 + Math.random() * 0.5;
      this.particles.push({ kind: 'smoke', x: x + Math.cos(a) * 0.2, y: y + Math.sin(a) * 0.1, vx: Math.cos(a) * sp, vy: -0.3 - Math.random() * 0.4, g: 0, drag: 0.3, t: 0, life: 1.2 + Math.random() * 0.8, size: 0.15 + Math.random() * 0.15, rot: 0, color: '#2a1a2e' });
    }
  }

  // ------------------------------------------------------------------ drawing helpers

  _xy(i) { const n = this.n, G = this.G; return [G.gx + ((i % n) + 0.5) * G.sq, G.gy + (((i / n) | 0) + 0.5) * G.sq]; }
  _xyf(x, y) { const G = this.G; return [G.gx + (x + 0.5) * G.sq, G.gy + (y + 0.5) * G.sq]; }

  _ensureStatic() {
    const G = this.G, th = this.theme;
    const key = `${G.S}|${this.n}|${th.id}|${JSON.stringify(th.board)}|${th.material}|${this.spec.escape}|${this.spec.throne}|${this.spec.corners}|${this.dpr}|${this.q}`;
    if (key === this._staticKey && this._static) return;
    this._staticKey = key;
    const M = Math.ceil(G.S * 0.07);
    const px = Math.round((G.S + 2 * M) * this.dpr);
    let c = this._static;
    if (!c || c.width !== px) {
      c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(px, px) : Object.assign(document.createElement('canvas'), { width: px, height: px });
    }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, px, px);
    const sc = px / (G.S + 2 * M);
    x.setTransform(sc, 0, 0, sc, 0, 0);
    try { paintBoard(x, G, M, th, this.spec, this.q); } catch (e) { console.error('board2d', e); }
    this._static = c; this._staticM = M;
  }

  _drawEdgeGlow(ctx, acc, T) {
    const G = this.G, sq = G.sq, F = sq * this.n;
    if (this.spec.escape === 'edge') {
      const a = 0.3 + 0.14 * Math.sin(T * 2.2);
      ctx.save();
      const bw = sq * 0.45;
      for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
        [0, 0, 0, bw, G.gx, G.gy, F, bw], [0, F, 0, F - bw, G.gx, G.gy + F - bw, F, bw],
        [0, 0, bw, 0, G.gx, G.gy, bw, F], [F, 0, F - bw, 0, G.gx + F - bw, G.gy, bw, F]]) {
        const g = ctx.createLinearGradient(G.gx + x0, G.gy + y0, G.gx + x1, G.gy + y1);
        g.addColorStop(0, rgba(acc, a * 0.45)); g.addColorStop(1, rgba(acc, 0));
        ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.lineWidth = sq * 0.08; ctx.strokeStyle = rgba(acc, a);
      ctx.strokeRect(G.gx + sq * 0.04, G.gy + sq * 0.04, F - sq * 0.08, F - sq * 0.08);
      ctx.lineWidth = sq * 0.02; ctx.strokeStyle = rgba('#ffffff', a * 0.8);
      ctx.strokeRect(G.gx + sq * 0.04, G.gy + sq * 0.04, F - sq * 0.08, F - sq * 0.08);
      ctx.restore();
    } else if (this.spec.corners !== false) {
      const a = 0.16 + 0.08 * Math.sin(T * 2);
      for (const [x, y] of [[0, 0], [this.n - 1, 0], [0, this.n - 1], [this.n - 1, this.n - 1]]) {
        const [cx, cy] = this._xyf(x, y);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sq * 0.75);
        g.addColorStop(0, rgba(acc, a)); g.addColorStop(1, rgba(acc, 0));
        ctx.fillStyle = g; ctx.fillRect(cx - sq * 0.75, cy - sq * 0.75, sq * 1.5, sq * 1.5);
      }
    }
  }

  _drawTrail(ctx, from, to, th) {
    const n = this.n, sq = this.G.sq;
    const fx = from % n, fy = (from / n) | 0, tx = to % n, ty = (to / n) | 0;
    const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy);
    const dist = Math.abs(tx - fx) + Math.abs(ty - fy);
    const ink = th.board.line;
    const [ax, ay] = this._xyf(fx, fy);
    // ghost outline on the start square
    ctx.save();
    ctx.strokeStyle = rgba(th.board.accent, 0.35); ctx.lineWidth = Math.max(1, sq * 0.035);
    ctx.setLineDash([sq * 0.08, sq * 0.07]);
    ctx.beginPath(); ctx.ellipse(ax, ay + sq * 0.14, sq * 0.33, sq * 0.15, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    // footprints
    const ang = Math.atan2(dy, dx);
    const px = -dy, py = dx;
    const count = Math.max(1, Math.round(dist * 2));
    for (let k = 0; k < count; k++) {
      const u = (k + 0.5) / count;
      if (u > 1 - 0.45 / dist) break;
      const side = k % 2 ? 1 : -1;
      const x = lerp(fx, tx, u), y = lerp(fy, ty, u);
      const [cx, cy] = this._xyf(x, y);
      const ox = cx + px * side * sq * 0.07, oy = cy + py * side * sq * 0.07 + sq * 0.12;
      const a = 0.12 + 0.3 * u;
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang);
      ctx.fillStyle = rgba(ink, a);
      ctx.beginPath(); ctx.ellipse(sq * 0.03, 0, sq * 0.065, sq * 0.035, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-sq * 0.06, 0, sq * 0.03, sq * 0.027, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // soft glow on the destination
    const [bx, by] = this._xyf(tx, ty);
    const g = ctx.createRadialGradient(bx, by + sq * 0.12, 0, bx, by + sq * 0.12, sq * 0.55);
    g.addColorStop(0, rgba(th.board.accent, 0.28)); g.addColorStop(1, rgba(th.board.accent, 0));
    ctx.fillStyle = g; ctx.fillRect(bx - sq * 0.6, by - sq * 0.5, sq * 1.2, sq * 1.2);
    ctx.restore();
  }

  _drawSelection(ctx, acc, T) {
    const p = this.at[this.sel];
    const sq = this.G.sq;
    const [cx, cy0] = p ? this._xyf(p.x, p.y) : this._xy(this.sel);
    const cy = cy0 + sq * 0.15;
    const k = easeOut(Math.min(1, this.selT * 5));
    const rx = sq * (0.36 + 0.06 * k), ry = rx * 0.45;
    const g = ctx.createRadialGradient(cx, cy, rx * 0.4, cx, cy, rx * 1.3);
    g.addColorStop(0, rgba(acc, 0)); g.addColorStop(0.7, rgba(acc, 0.35 * k)); g.addColorStop(1, rgba(acc, 0));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx); ctx.translate(-cx, -cy);
    ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - rx * 1.4, rx * 2.8, rx * 2.8);
    ctx.lineWidth = Math.max(1.2, sq * 0.03);
    ctx.strokeStyle = rgba(acc, 0.9 * k);
    ctx.setLineDash([rx * 0.3, rx * 0.14]); ctx.lineDashOffset = -T * rx * 0.9;
    ctx.beginPath(); ctx.arc(cx, cy, rx * 1.08, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawTargets(ctx, acc, T) {
    const sq = this.G.sq;
    for (const i of this.targets) {
      const [cx, cy] = this._xy(i);
      const hov = i === this.hover || i === this.cursor;
      const pulse = 1 + 0.12 * Math.sin(T * 4 + i * 0.7);
      const r = sq * (hov ? 0.2 : 0.11) * pulse;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
      g.addColorStop(0, rgba(acc, hov ? 0.55 : 0.4)); g.addColorStop(1, rgba(acc, 0));
      ctx.fillStyle = g; ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, TAU);
      ctx.fillStyle = rgba('#fff8e0', hov ? 0.95 : 0.75); ctx.fill();
      ctx.lineWidth = Math.max(1, sq * 0.025); ctx.strokeStyle = rgba(shade(acc, -0.4), 0.8); ctx.stroke();
      if (hov && this.sel >= 0) this._drawTrailGhost(ctx, this.sel, i, acc);
    }
  }
  _drawTrailGhost(ctx, from, to, acc) {
    const [ax, ay] = this._xy(from), [bx, by] = this._xy(to);
    ctx.save();
    ctx.lineWidth = Math.max(1.5, this.G.sq * 0.05); ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(acc, 0.5);
    ctx.setLineDash([this.G.sq * 0.02, this.G.sq * 0.14]); ctx.lineDashOffset = -this.time * this.G.sq * 0.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.restore();
  }

  _drawPieces(ctx) {
    const list = this._list; list.length = 0;
    for (const p of this.ghosts) list.push(p);
    for (const p of this.dying) list.push(p);
    for (const p of this.pieces) list.push(p);
    list.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const sq = this.G.sq, th = this.theme, st = this._st;
    const sel = this.sel >= 0 ? this.at[this.sel] : null;
    for (const p of list) {
      if (p.dropDelay > 0) continue;
      let [cx, cy] = this._xyf(p.x, p.y);
      // lunge toward a victim while striking
      if (p.pose === 'attack' && p.dur) {
        const k = bump(clamp((p.pt / p.dur - 0.3) / 0.5)) * 0.16;
        cx += p.lx * k * sq; cy += p.ly * k * sq * 0.8;
      }
      let a = p.alpha;
      if (p.drop > 0) { cy -= sq * 0.9 * p.drop * p.drop; a *= 1 - p.drop * 0.8; }
      st.t = this.time + p.phase;
      st.pose = p.pose;
      st.poseT = p.dur ? clamp(p.pt / p.dur) : undefined;
      if (p.pose === 'lifted' || p.pose === 'walk' || p.pose === 'attack' || p.pose === 'hit' || p.pose === 'fall') st.poseT = st.poseT == null ? 0 : st.poseT;
      st.walkPhase = p.walkPhase;
      st.facing = p.f;
      st.alpha = a;
      st.quality = this.q;
      st.variant = p.variant;
      st.lift = p.lift * (p.pose === 'walk' ? 0.6 : 1);
      st.fallDir = p.fallDir;
      st.selected = p === sel;
      st.blink = undefined;
      ctx.save(); ctx.translate(cx, cy);
      drawPiece(ctx, p.kind, sq, th, st);
      ctx.restore();
    }
  }

  _drawParticles(ctx) {
    const ps = this.particles;
    if (!ps.length) return;
    const sq = this.G.sq;
    ctx.save();
    for (const a of ps) {
      const k = a.t / a.life;
      const [x, y0] = this._xyf(a.x, a.y);
      const y = y0 - (a.z || 0) * sq;
      if (a.kind === 'dust') {
        const r = a.size * sq * (1 + k * 1.6);
        ctx.globalAlpha = 0.35 * (1 - k);
        ctx.fillStyle = a.color;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      } else if (a.kind === 'smoke') {
        const r = a.size * sq * (1 + k * 2);
        ctx.globalAlpha = 0.45 * (1 - k);
        ctx.fillStyle = a.color;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      } else if (a.kind === 'chip') {
        ctx.globalAlpha = 1 - smooth((k - 0.6) / 0.4);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a.rot);
        ctx.fillStyle = a.color; ctx.fillRect(-a.size * sq, -a.size * sq * 0.35, a.size * sq * 2, a.size * sq * 0.7);
        ctx.restore();
      } else if (a.kind === 'ring') {
        ctx.globalAlpha = 0.7 * (1 - k);
        ctx.strokeStyle = a.color; ctx.lineWidth = Math.max(1, sq * 0.04 * (1 - k));
        ctx.beginPath(); ctx.ellipse(x, y, a.size * sq * (0.3 + k), a.size * sq * (0.3 + k) * 0.5, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const a of ps) {
      if (a.kind !== 'spark' && a.kind !== 'gold') continue;
      const k = a.t / a.life;
      const [x, y] = this._xyf(a.x, a.y);
      ctx.globalAlpha = 1 - k;
      if (a.kind === 'spark') {
        ctx.strokeStyle = a.color; ctx.lineWidth = Math.max(1, a.size * sq);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - a.vx * sq * 0.04, y - a.vy * sq * 0.04); ctx.stroke();
      } else {
        const r = a.size * sq * (0.6 + 0.4 * Math.sin(a.t * 18 + a.rot));
        ctx.fillStyle = a.color;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a.rot);
        ctx.beginPath();
        ctx.moveTo(0, -r * 2); ctx.lineTo(r * 0.4, -r * 0.4); ctx.lineTo(r * 2, 0); ctx.lineTo(r * 0.4, r * 0.4);
        ctx.lineTo(0, r * 2); ctx.lineTo(-r * 0.4, r * 0.4); ctx.lineTo(-r * 2, 0); ctx.lineTo(-r * 0.4, -r * 0.4); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawFx(ctx, T, under) {
    if (!this.fx.length) return;
    const G = this.G, sq = G.sq, F = sq * this.n;
    for (const f of this.fx) {
      if ((f.kind === 'rays' || f.kind === 'darkglow') !== under) continue;
      const [x, y] = this._xyf(f.x, f.y);
      const k = f.life < 1e8 ? f.t / f.life : 0;
      ctx.save();
      if (f.kind === 'burst') {
        const r = sq * (0.5 + easeOut(k) * 3.5);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba('#ffffff', 0.8 * (1 - k))); g.addColorStop(0.25, rgba(f.color, 0.6 * (1 - k))); g.addColorStop(1, rgba(f.color, 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.strokeStyle = rgba('#fff4c8', 0.8 * (1 - k)); ctx.lineWidth = sq * 0.06 * (1 - k);
        ctx.beginPath(); ctx.ellipse(x, y + sq * 0.1, r * 0.7, r * 0.35, 0, 0, TAU); ctx.stroke();
      } else if (f.kind === 'rays') {
        const a = Math.min(1, f.t * 1.5) * (this.reducedMotion ? 0.5 : 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(x, y - sq * 0.3);
        ctx.rotate(T * 0.25);
        const R = sq * 3.2;
        for (let i = 0; i < 12; i++) {
          ctx.rotate(TAU / 12);
          const g = ctx.createLinearGradient(0, 0, R, 0);
          g.addColorStop(0, rgba(f.color, 0.3 * a)); g.addColorStop(1, rgba(f.color, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, -R * 0.09); ctx.lineTo(R, R * 0.09); ctx.closePath(); ctx.fill();
        }
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, sq * 1.2);
        g.addColorStop(0, rgba('#fff6d0', 0.45 * a)); g.addColorStop(1, rgba(f.color, 0));
        ctx.fillStyle = g; ctx.fillRect(-sq * 1.2, -sq * 1.2, sq * 2.4, sq * 2.4);
      } else if (f.kind === 'dark') {
        if (!this.reducedMotion) {
          const a = k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88;
          const g = ctx.createRadialGradient(x, y, sq * 0.5, x, y, G.S * 0.8);
          g.addColorStop(0, rgba('#140414', 0.15 * a)); g.addColorStop(1, rgba('#140414', 0.6 * a));
          ctx.fillStyle = g; ctx.fillRect(G.x, G.y, G.S, G.S);
        }
      } else if (f.kind === 'darkglow') {
        const a = Math.min(1, f.t * 3) * (f.life < 1e8 ? 1 - k : 1);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y + sq * 0.1, 0, x, y + sq * 0.1, sq * 1.1);
        g.addColorStop(0, rgba('#b040e0', 0.45 * a)); g.addColorStop(1, rgba('#400060', 0));
        ctx.fillStyle = g; ctx.fillRect(x - sq * 1.2, y - sq * 1.1, sq * 2.4, sq * 2.4);
      } else if (f.kind === 'gloom') {
        const a = Math.min(1, f.t * 0.8);
        const g = ctx.createRadialGradient(x, y, sq * 0.6, x, y, F * 0.9);
        g.addColorStop(0, rgba(f.color, 0)); g.addColorStop(1, rgba(f.color, 0.45 * a));
        ctx.fillStyle = g; ctx.fillRect(G.gx, G.gy, F, F);
      } else if (f.kind === 'shimmer') {
        const a = bump(k) * 0.25;
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(G.gx + F * (k * 2 - 0.5), G.gy, G.gx + F * (k * 2), G.gy + F);
        g.addColorStop(0, rgba(f.color, 0)); g.addColorStop(0.5, rgba(f.color, a)); g.addColorStop(1, rgba(f.color, 0));
        ctx.fillStyle = g; ctx.fillRect(G.gx, G.gy, F, F);
      }
      ctx.restore();
    }
  }

  _drawHint(ctx, acc, T) {
    const { from, to } = this.hint;
    const sq = this.G.sq;
    const [ax, ay] = this._xy(from), [bx, by] = this._xy(to);
    const k = easeOut(Math.min(1, this.hintT * 3));
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bend = Math.min(len * 0.18, sq * 0.9);
    const mx = (ax + bx) / 2 - uy * bend, my = (ay + by) / 2 + ux * bend - bend * 0.3;
    const ex = lerp(ax, bx, k), ey = lerp(ay, by, k);
    const cxp = lerp(ax, mx, k), cyp = lerp(ay, my, k);
    // arrow head direction = tangent at the end
    const tx = ex - cxp, ty = ey - cyp, tl = Math.hypot(tx, ty) || 1;
    const hx = tx / tl, hy = ty / tl;
    const hl = sq * 0.32, hw = sq * 0.2;
    const sx = ex - hx * hl * 0.8, sy = ey - hy * hl * 0.8;
    ctx.save();
    ctx.lineCap = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cxp, cyp, sx, sy); };
    path(); ctx.lineWidth = sq * 0.17; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    path(); ctx.lineWidth = sq * 0.12; ctx.strokeStyle = rgba(acc, 0.9); ctx.stroke();
    path(); ctx.lineWidth = sq * 0.05; ctx.strokeStyle = rgba('#fffbe8', 0.9);
    ctx.setLineDash([sq * 0.12, sq * 0.14]); ctx.lineDashOffset = -T * sq * 0.9; ctx.stroke(); ctx.setLineDash([]);
    // head
    ctx.beginPath();
    ctx.moveTo(ex + hx * hl * 0.2, ey + hy * hl * 0.2);
    ctx.lineTo(ex - hx * hl - hy * hw, ey - hy * hl + hx * hw);
    ctx.lineTo(ex - hx * hl * 0.65, ey - hy * hl * 0.65);
    ctx.lineTo(ex - hx * hl + hy * hw, ey - hy * hl - hx * hw);
    ctx.closePath();
    ctx.fillStyle = acc; ctx.fill();
    ctx.lineWidth = Math.max(1, sq * 0.03); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
    // pulse rings
    const p = (T * 1.2) % 1;
    ctx.strokeStyle = rgba(acc, 0.8 * (1 - p)); ctx.lineWidth = Math.max(1, sq * 0.03);
    ctx.beginPath(); ctx.ellipse(bx, by + sq * 0.12, sq * (0.2 + p * 0.3), sq * (0.1 + p * 0.15), 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  _drawCursor(ctx, acc, T) {
    const sq = this.G.sq;
    const [cx, cy] = this._xy(this.cursor);
    const k = easeOut(Math.min(1, this.cursorT * 6));
    const pulse = 0.5 + 0.5 * Math.sin(T * 5);
    const h = sq * (0.5 - 0.04 * pulse) * (1.25 - 0.25 * k);
    const L = sq * 0.2, lw = Math.max(1.5, sq * 0.045);
    ctx.save();
    ctx.fillStyle = rgba('#ffffff', 0.07 + 0.04 * pulse);
    ctx.fillRect(cx - h, cy - h, h * 2, h * 2);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const br = () => {
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(cx + sx * h, cy + sy * (h - L)); ctx.lineTo(cx + sx * h, cy + sy * h); ctx.lineTo(cx + sx * (h - L), cy + sy * h);
      }
    };
    br(); ctx.lineWidth = lw + 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
    br(); ctx.lineWidth = lw; ctx.strokeStyle = mix(acc, '#ffffff', 0.45 + 0.3 * pulse); ctx.stroke();
    // small rune diamond at the top
    ctx.beginPath(); ctx.moveTo(cx, cy - h - sq * 0.06); ctx.lineTo(cx + sq * 0.05, cy - h); ctx.lineTo(cx, cy - h + sq * 0.06); ctx.lineTo(cx - sq * 0.05, cy - h); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ piece animation state

function setPose(p, pose, dur = 0, delay = 0) {
  if (delay > 0) { p.queued = { pose, dur, delay }; return; }
  p.pose = pose; p.pt = 0; p.dur = dur; p.queued = null;
  if (pose !== 'lifted' && pose !== 'walk') p.liftTo = 0;
}
function queuePose(p, pose, delay, dur) { if (delay > 0) p.queued = { pose, dur, delay }; else setPose(p, pose, dur); }

function stepPiece(p, dt, view) {
  if (p.dropDelay > 0) { p.dropDelay -= dt; if (p.dropDelay > 0) return; p.dropDelay = 0; }
  if (p.drop > 0) {
    const was = p.drop;
    p.drop = Math.max(0, p.drop - dt * 3.2);
    if (p.drop === 0 && was > 0.3) view._dust(p.x, p.y + 0.15, 3, 0.4);
  }
  if (p.alpha < 1 && !p.dying) p.alpha = Math.min(1, p.alpha + dt * 4);
  if (p.queued) { p.queued.delay -= dt; if (p.queued.delay <= 0) { const q = p.queued; p.queued = null; setPose(p, q.pose, q.dur); } }
  p.pt += dt;
  if (p.dur && p.pt >= p.dur) {
    if (p.pose === 'attack' || p.pose === 'hit') { p.pose = 'idle'; p.dur = 0; p.pt = 0; }
    else if (p.pose === 'fall') { p.gone = true; }
    else if (p.pose === 'cheer') { p.dur = 0; }          // keep cheering (cached loop)
    else if (p.pose === 'kneel') { p.dur = 0; }          // stay kneeling (cached)
  }
  // lift easing
  p.lift += (p.liftTo - p.lift) * Math.min(1, dt * 14);
  // turning: facing glides through 0 (the figure narrows as it turns)
  const target = p.facing;
  if (p.f !== target) {
    const sp = dt * 9;
    p.f = Math.abs(target - p.f) <= sp ? target : p.f + Math.sign(target - p.f) * sp;
  }
}

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function dist2(x, y, c) { return Math.hypot(x - c, y - c); }
