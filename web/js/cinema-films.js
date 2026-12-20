// Hnefa! – the films: shot lists, subtitles (English + Swedish) and sound cues.
// Each shot's draw(F) renders one frame at film time F.t (shot-local F.lt);
// see cinema.js for the frame context F.
import { TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, bump, mix, rgba, vgrad, ellipse, circle, limb } from './art/kit.js';
import {
  hash, env, seg, snow, rain, embers, ash, burst, mist, vignette, godRays, bloom, grade, bolt, strikeAt, flicker,
  glowRune, RUNE_KEYS, softText, goldText, FONT_DECO, FONT_BODY, FONT_TITLE, fitSize, runeRing, knotBand,
} from './cinema-fx.js';
import {
  HERO, drawVolva, VOLVA, fire, heroHand, smokeWolf, barrowPath, gleipnirLoop, sea, longship, ravens, ravenShape, barrow, gleipnir, runeStone, wolfHeadPath, burningEyes, kingPiece,
} from './cinema-props.js';
import {
  titleCard, tagline, nameCard, placeLabel, bigCard, paintHut, paintStormSky, paintCliff, cliffFace, boulder, paintTaflTop, taflGeom, taflPiece,
} from './cinema-cards.js';

// ---------------------------------------------------------------- helpers

const L = (en, sv) => ({ en, sv });
const sub = (a, b, text, o = {}) => ({ a, b, text, ...o });
function film(o) {
  const shots = o.shots.map(([t0, draw, so], i, arr) => ({ t0, d: (i < arr.length - 1 ? arr[i + 1][0] : o.dur) - t0, draw, ...(so || {}) }));
  return { ...o, shots };
}

const BOSS = {
  draugr: { level: 10, name: L('The Draugr', 'Draugen'), title: L('King of the Barrow', 'Gravhögens kung'), color: '#7af0ff',
    greet: L('Who wakes me from three hundred winters of sleep? Sit. We play… for your warmth.', 'Vem väcker mig ur trehundra vintrars sömn? Sätt dig. Vi spelar … om din värme.') },
  troll: { level: 20, name: L('The Mountain Troll', 'Bergatrollet'), title: L('Lord of the Fjord Cliffs', 'Herre över fjordens klippor'), color: '#ffb040',
    greet: L('HRRM. Little human. Stone is patient. Stone always wins.', 'HRRM. Lilla människa. Sten har tålamod. Sten vinner alltid.') },
  hrafn: { level: 30, name: L('Jarl Hrafn', 'Jarl Hrafn'), title: L('The Sea-King', 'Sjökungen'), color: '#ff5a3a',
    greet: L('My ravens told me of you, little player. They also told me how this ends.', 'Mina korpar har berättat om dig, lilla spelare. De berättade också hur det här slutar.') },
  fenrir: { level: 40, name: L('Fenrir', 'Fenrisulven'), title: L('The Wolf of Ragnarök', 'Ragnaröks ulv'), color: '#ff7a1a',
    greet: L('The chain is broken. The board is set. Play, little champion – if you dare.', 'Kedjan är bruten. Brädet är dukat. Spela, lilla kämpe – om du vågar.') },
};
function bossInfo(F, id) {
  const a = F.art(id), b = BOSS[id];
  const ok = a && !a.fallback;
  return { name: F.tr(ok && a.name ? a.name : b.name), title: F.tr(ok && a.title ? a.title : b.title), color: (ok && a.color) || b.color };
}
function bossLine(id) {
  return (R) => {
    const a = R.art(id), g = a && !a.fallback && a.lines && a.lines.greet;
    if (g && g.en && g.en.length) return { en: g.en[0], sv: (g.sv && g.sv[0]) || g.en[0] };
    return BOSS[id].greet;
  };
}
function bossWho(id) {
  return (R) => { const a = R.art(id); return a && !a.fallback && a.name ? a.name : BOSS[id].name; };
}
const LEVEL = (n, boss) => L(`Level ${n}${boss ? ' · Boss' : ''}`, `Nivå ${n}${boss ? ' · Boss' : ''}`);
function scName(F, id, fb) { const s = F.sceneArt(id); return F.tr(s && !s.fallback && s.name ? s.name : fb); }

/** Hero placed by the height of the head on screen (y of the head centre). */
function heroHead(F, x, headY, scale, so, flip, ctx) {
  const px = F.ch * scale;
  return F.hero(x, headY + px * (-HERO.head.y / HERO.height), scale, so, flip, ctx);
}
/** Screen position of a character module's head given feet (x, y) and scale. */
function headOf(F, id, x, y, scale, flip = false) {
  const a = F.art(id);
  if (!a) return { x, y: y - F.ch * scale, r: F.ch * scale * 0.1 };
  const px = F.ch * scale * (a.height / 400), s = px / a.height;
  return { x: x + (flip ? -1 : 1) * (a.head ? a.head.x : 0) * s, y: y + (a.head ? a.head.y : -a.height * 0.8) * s, r: (a.head ? a.head.r : 50) * s, px };
}
/** Scale for a boss so that its whole height fits between the top bar (plus room for the name card) and its feet at fy. */
function bossFit(F, id, fy, want = 1, room = 0) {
  const a = F.art(id), H = a ? a.height : 560;
  const unit = F.ch * H / 400;
  const avail = (fy - F.R.bar - F.h * 0.025 - room) / 1.06;
  return Math.max(0.3, Math.min(want * unit, avail) / unit);
}
/** Room above a boss for the name card (portrait: the card sits above the boss). */
const cardRoom = (F) => (F.portrait ? clamp(Math.min(F.w * 0.1, F.h * 0.075), 26, 150) * 2.4 : 0);
/** Lightning flash over the frame. */
function flash(F, f, color = '#dfe8ff') {
  if (f <= 0) return;
  const ctx = F.ctx;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f * (F.rm ? 0.12 : 0.45);
  ctx.fillStyle = color; ctx.fillRect(0, 0, F.w, F.h); ctx.restore();
}
/** Darken the frame (alpha a). */
function shadeAll(F, a, color = '#000') {
  if (a <= 0) return;
  F.ctx.save(); F.ctx.globalAlpha = a; F.ctx.fillStyle = color; F.ctx.fillRect(0, 0, F.w, F.h); F.ctx.restore();
}
/** x positions that keep characters inside narrow (portrait) frames. */
const X = (F, land, port) => F.w * (F.portrait ? port : land);

// ================================================================= INTRO (38 s)

const intro = film({
  dur: 38, music: 'film-intro',
  chars: ['sigrid', 'ulf', 'orm', 'bersi', 'thora', 'halla', 'hild', 'knut', 'eirik', 'draugr', 'troll', 'hrafn', 'fenrir'],
  scenes: ['village', 'longship', 'raid', 'camp', 'iceland', 'fjord', 'greathall', 'valhalla'],
  shots: [
    // 1. night sky over the village, the camera tilts down from the northern lights
    [0, (F) => {
      const k = easeInOut(clamp(F.lt / F.d));
      F.cam(lerp(1.32, 1.06, k), 0.5, lerp(0.2, 0.56, k));
      F.scene('village', 'night');
      F.layer(1.2, (c) => mist(c, F.w, F.h, F.t, { y: 0.84, alpha: 0.16, color: '#9ab0d0', n: 6 }));
      F.sceneFront('village', 'night');
      // a falling star
      const s = seg(F.lt, 1.4, 2.4);
      if (s > 0 && s < 1) {
        const x = lerp(F.w * 0.25, F.w * 0.55, s), y = lerp(F.h * 0.08, F.h * 0.22, s);
        F.ctx.save(); F.ctx.globalCompositeOperation = 'lighter';
        const g = F.ctx.createLinearGradient(x, y, x - F.u * 0.12, y - F.u * 0.05);
        g.addColorStop(0, rgba('#ffffff', bump(s))); g.addColorStop(1, 'rgba(255,255,255,0)');
        F.ctx.strokeStyle = g; F.ctx.lineWidth = Math.max(1.5, F.u * 0.003); F.ctx.beginPath(); F.ctx.moveTo(x, y); F.ctx.lineTo(x - F.u * 0.12, y - F.u * 0.05); F.ctx.stroke();
        F.ctx.restore();
      }
      vignette(F.ctx, F.w, F.h, 0.6);
    }, { fadeIn: 1.4 }],
    // 2. the tafl board: a hand slides the king into the corner
    [4.4, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.05, 1.45, easeInOut(F.p)), lerp(0.45, 0.3, easeInOut(F.p)), lerp(0.55, 0.3, easeInOut(F.p)));
      F.painted('tafl-top', paintTaflTop);
      F.layer(1, (c) => {
        const G = taflGeom(w, h), rot = -0.08;
        const sq = (i, j) => {
          const x = G.bx + G.m + (i + 0.5) * G.cs - w / 2, y = G.by + G.m + (j + 0.5) * G.cs - h / 2;
          return [w / 2 + x * Math.cos(rot) - y * Math.sin(rot), h / 2 + x * Math.sin(rot) + y * Math.cos(rot)];
        };
        const r = G.cs * 0.3;
        const kp = easeInOut(seg(lt, 0.9, 1.9));
        const kingAt = [0, lerp(6, 0, kp)];
        const pieces = [
          ...[[1, 3], [2, 1], [8, 3], [5, 3], [2, 5], [6, 7], [4, 8], [3, 0], [7, 5]].map(([i, j], n) => ({ i, j, k: 'a', tip: n === 1 || n === 0 ? easeOutBack(seg(lt, 2.0 + n * 0.15, 2.5 + n * 0.15)) : 0 })),
          ...[[4, 4], [5, 5], [3, 4], [6, 2], [4, 3]].map(([i, j]) => ({ i, j, k: 'd', tip: 0 })),
          { i: kingAt[0], j: kingAt[1], k: 'k', tip: 0, lift: bump(kp) },
        ].sort((a, b) => a.j - b.j);
        // a glowing trail behind the gliding king
        if (kp > 0 && kp < 1) { const [ax, ay] = sq(0, 6), [bx2, by2] = sq(0, kingAt[1]); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba('#ffd27a', 0.25 * bump(kp)); c.lineWidth = r * 0.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx2, by2); c.stroke(); c.restore(); }
        for (const p of pieces) {
          const [x, y] = sq(p.i, p.j);
          taflPiece(c, x, y - (p.lift || 0) * r * 0.8, r, p.k, Math.min(1, p.tip), F.t);
        }
        // corner glow when the king arrives
        const [cx, cy] = sq(0, 0);
        const g = seg(lt, 1.85, 2.3);
        if (g > 0) {
          bloom(c, cx, cy - r, G.cs * 1.6 * easeOut(g), '#ffd27a', 0.6 * (1 - seg(lt, 2.3, 3.0) * 0.6));
          burst(c, cx, cy - r, F.t, F.t - lt + 1.9, { n: 36, speed: G.cs * 3, gravity: G.cs * 2, color: '#fff2b0', color2: '#ffc84a', size: Math.max(1.5, r * 0.12), life: 1.0 });
        }
        // the player's hand comes in from the bottom and slides the king
        const hin = easeOut(seg(lt, 0.2, 0.9)), hout = easeIn(seg(lt, 1.9, 2.5));
        if (hin > 0 && hout < 1) {
          const [kx, ky] = sq(kingAt[0], kingAt[1]);
          const sz = G.cs / 22, dir = -Math.PI / 2 - 0.35;
          const off = (1 - hin * (1 - hout)) * h * 0.9;
          const hx = kx + r * 0.2 - Math.cos(dir) * 14 * sz, hy = ky - r * 1.6 - Math.sin(dir) * 14 * sz + off;
          const rx = hx - Math.cos(dir) * h * 1.2, ry = hy - Math.sin(dir) * h * 1.2;
          c.save(); c.lineJoin = 'round';
          c.fillStyle = 'rgba(0,0,0,0.28)'; limb(c, rx + r * 1.2, ry + r, hx + r * 1.2, hy + r * 1.4, 30 * sz, 24 * sz, 0); c.fill();
          const wx = hx - Math.cos(dir) * 10 * sz, wy = hy - Math.sin(dir) * 10 * sz;
          c.fillStyle = '#c9b089'; limb(c, rx, ry, wx, wy, 70 * sz, 30 * sz, 0); c.fill();
          c.lineWidth = 2.6 * sz; c.strokeStyle = '#1d1410'; c.stroke();
          c.save(); limb(c, rx, ry, wx, wy, 70 * sz, 30 * sz, 0); c.clip();
          c.strokeStyle = 'rgba(90,60,30,0.45)'; c.lineWidth = 1.6 * sz;
          for (let k = 1; k < 6; k++) { const fy = wy + (ry - wy) * k * 0.05; c.beginPath(); c.moveTo(wx - 20 * sz, fy); c.quadraticCurveTo(wx, fy + 6 * sz, wx + 22 * sz, fy - 2 * sz); c.stroke(); }
          c.restore();
          c.fillStyle = '#9c3b2b'; limb(c, wx - Math.cos(dir) * 5 * sz, wy - Math.sin(dir) * 5 * sz, wx, wy, 29 * sz, 29 * sz, 0); c.fill(); c.lineWidth = 2 * sz; c.stroke();
          heroHand(c, hx, hy, dir, sz * 1.05, 'grip');
          c.restore();
        }
      });
      // candle light from the upper left, vignette
      bloom(ctx, w * 0.15, h * 0.1, F.u * 0.9, '#ffb060', 0.22 * flicker(F.t));
      vignette(ctx, w, h, 0.75, '#000000', 0.35);
    }, { xf: 0.5 }],
    // 3. the hero in the village at dusk, Sigrid impressed
    [7.0, (F) => {
      F.cam(lerp(1.04, 1.14, easeInOut(F.p)), 0.56, 0.48);
      F.scene('village', 'dusk');
      F.layer(1, (c) => {
        F.char('sigrid', X(F, 0.2, 0.1), F.gy, 1.0, { mood: F.lt < 0.8 ? 'surprised' : 'happy', moodT: F.lt, look: { x: 0.8, y: 0 } }, false, c);
        heroHead(F, X(F, 0.6, 0.6), F.h * (F.portrait ? 0.42 : 0.37), F.portrait ? 1.8 : 1.85, { mood: 'happy', look: { x: -0.25 + 0.4 * smooth(seg(F.lt, 1.2, 1.8)), y: 0 }, wind: 0.6 }, false, c);
      });
      F.sceneFront('village', 'dusk');
      grade(F.ctx, F.w, F.h, '#ffb070', 0.18);
      vignette(F.ctx, F.w, F.h, 0.5);
    }, { xf: 0.4 }],
    // 4. the völva's prophecy, then the vision of Fenrir in the smoke
    [9.6, (F) => {
      const { ctx, w, h, lt } = F;
      const vis = smooth(seg(lt, 2.3, 3.4));
      F.cam(lerp(1.02, 1.22, easeInOut(F.p)), 0.5, lerp(0.56, 0.42, easeInOut(F.p)));
      F.painted('hut', paintHut);
      const fl = flicker(F.t);
      F.layer(1, (c) => {
        const vx = w / 2, vy = h * 0.76, px = F.ch * 1.25, sc = px / VOLVA.height;
        c.save(); c.translate(vx, vy); c.scale(sc, sc);
        const cast = smooth(seg(lt, 0.4, 1.6));
        const hand = drawVolva(c, { t: F.t, cast, fire: '#ff9a40', talk: lt > 0.3 && lt < 5 });
        c.restore();
        // runes rising in a spiral from her hand
        const hx = vx + hand.hand.x * sc, hy = vy + hand.hand.y * sc;
        bloom(c, hx, hy, px * 0.25, '#9fd8ff', 0.5 * cast);
        const n = 14;
        for (let i = 0; i < n; i++) {
          const ph = ((lt * 0.22 + i / n) % 1);
          if (lt * 0.22 + i / n < 1 && seg(lt, 0.4 + i * 0.12, 0.9 + i * 0.12) <= 0) continue;
          const yy = hy - ph * h * 0.55, xx = hx + Math.sin(ph * 7 + i * 2.4) * ph * w * 0.22 + ph * (w / 2 - hx) * 0.8;
          const sz = F.u * (0.03 + ph * 0.025);
          glowRune(c, RUNE_KEYS[(i * 5) % RUNE_KEYS.length], xx - sz * 0.3, yy - sz / 2, sz, '#9fd8ff', bump(ph) * cast * (1 - vis * 0.6));
        }
        fire(c, w / 2, h * 0.84, F.u * 0.2, F.t);
        embers(c, w, h, F.t, { n: 30, x0: 0.42, x1: 0.58, y: 0.8, rise: 0.5, seed: 4 });
      });
      // smoke and the vision
      F.layer(0.85, (c) => {
        for (let i = 0; i < 10; i++) {
          const ph = (lt * 0.12 + hash(i, 3)) % 1;
          const x = w * (0.5 + (hash(i, 4) - 0.5) * 0.5 + Math.sin(ph * 4 + i) * 0.06), y = h * (0.75 - ph * 0.75), r = F.u * (0.12 + ph * 0.25);
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(60,48,44,${(0.18 + vis * 0.35) * bump(ph)})`); g.addColorStop(1, 'rgba(60,48,44,0)');
          c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        if (vis > 0) {
          const s = F.u * 0.6, cx = w / 2, cy = h * 0.32;
          smokeWolf(c, cx, cy, s, vis * 0.85, F.t);
          burningEyes(c, cx, cy - s * 0.02, s, vis * (0.6 + 0.4 * smooth(seg(lt, 3.0, 3.6))), F.t);
          c.save(); c.globalAlpha = 0.55 * vis;
          gleipnir(c, w * 0.1, h * 0.6, w * 0.9, h * 0.56, { t: F.t, tension: 0.3 + 0.5 * vis, width: F.u * 0.005, color: '#c8f0ff', sag: 0.08 });
          c.restore();
        }
      });
      // the hero listening in the foreground (silhouette with fire rim)
      F.layer(1.35, (c) => {
        F.silhouette((x) => heroHead(F, w * (F.portrait ? 0.08 : 0.14), h * 0.72, 2.6, { look: { x: 0.5, y: -0.2 } }, false, x), { color: '#0a0605', rim: '#ff9a40', rimA: 0.7 * fl, rimDx: 3, rimDy: 0 });
      });
      // fire light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w / 2, h * 0.86, 0, w / 2, h * 0.86, F.u * 0.9);
      g.addColorStop(0, rgba('#ff8a30', 0.22 * fl)); g.addColorStop(1, 'rgba(255,138,48,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
      if (vis > 0) grade(ctx, w, h, '#ff3a10', 0.12 * vis, 'soft-light');
      vignette(ctx, w, h, 0.8, '#000000', 0.3);
    }, { xf: 0.6 }],
    // 5. montage: the journey
    [14.8, (F) => montage(F, 'longship', 'day', L('The Longship', 'Långskeppet'), (c) => {
      F.char('ulf', X(F, 0.22, 0.18), F.gy, 1.0, { mood: 'happy', look: { x: 0.6, y: -0.2 } }, false, c);
      F.hero(X(F, 0.68, 0.72), F.gy, 1.0, { mood: 'happy', look: { x: 0.8, y: -0.3 }, wind: 1 }, false, c);
    }, { pan: 1 }), { xf: 0.5 }],
    [17.4, (F) => montage(F, 'raid', 'dusk', L('The Raid', 'Plundringståget'), (c) => {
      F.char('bersi', X(F, 0.18, 0.14), F.gy, 1.0, { mood: 'taunt' }, false, c);
      F.char('orm', X(F, 0.82, 0.86), F.gy, 1.0, { mood: 'angry' }, true, c);
      F.hero(lerp(F.w * 0.58, F.w * 0.46, F.p), F.gy, 0.92, { pose: 'walk', mood: 'idle', look: { x: -0.3, y: 0 } }, false, c);
    }, { pan: -1 }), { xf: 0.45 }],
    [19.4, (F) => montage(F, 'camp', 'night', L('The War Camp', 'Krigslägret'), (c) => {
      F.char('thora', X(F, 0.3, 0.26), F.gy, 1.0, { mood: 'think', look: { x: 0.6, y: 0.2 } }, false, c);
      F.hero(X(F, 0.7, 0.74), F.gy, 0.95, { mood: 'think', look: { x: -0.6, y: 0.1 } }, false, c);
    }, { pan: 1 }), { xf: 0.45 }],
    [21.4, (F) => montage(F, 'iceland', 'night', L('Iceland', 'Island'), (c) => {
      // the draugr far off on the lava field: a silhouette with glowing eyes
      const dx = X(F, 0.72, 0.7), dy = F.h * 0.74;
      F.silhouette((x) => F.char('draugr', dx, dy, 0.45, { mood: 'angry' }, false, x), { color: '#0a0e18', rim: '#7af0ff', rimA: 0.35 });
      const hd = headOf(F, 'draugr', dx, dy, 0.45);
      const e = 0.6 + 0.4 * Math.sin(F.t * 3);
      bloom(c, hd.x - hd.r * 0.35, hd.y, hd.r * 1.2, '#7af0ff', 0.6 * e); bloom(c, hd.x + hd.r * 0.35, hd.y, hd.r * 1.2, '#7af0ff', 0.6 * e);
      F.char('halla', X(F, 0.24, 0.2), F.gy, 1.0, { mood: 'surprised', look: { x: 0.8, y: -0.1 } }, false, c);
      snow(c, F.w, F.h, F.t, { n: 90, alpha: 0.7, seed: 9 });
    }, { pan: -1, after: (F) => grade(F.ctx, F.w, F.h, '#4a80c0', 0.2) }), { xf: 0.45 }],
    [23.8, (F) => {
      const f = strikeAt(F.lt, [0.7, 1.9]);
      montage(F, 'fjord', 'storm', L('The Fjord', 'Fjorden'), (c) => {
        F.char('hild', X(F, 0.2, 0.16), F.gy, 1.0, { mood: 'surprised', look: { x: 0.8, y: -0.3 } }, false, c);
        F.char('knut', X(F, 0.82, 0.86), F.gy, 1.0, { mood: 'surprised', look: { x: -0.8, y: -0.3 } }, true, c);
        rain(c, F.w, F.h, F.t, { n: 160, alpha: 0.3 });
      }, { pan: 1, after: (F2) => {
        bolt(F2.ctx, F2.w * 0.55, F2.h * 0.02, F2.h * 0.5, 7, f, Math.max(1.5, F2.u * 0.003)); flash(F2, f);
        // the troll revealed by lightning, far behind: a dark shape against the flash
        if (f > 0.05) F2.layer(1, () => F2.silhouette((x) => F2.char('troll', X(F2, 0.6, 0.6), F2.h * 0.74, 0.7, { mood: 'angry' }, false, x), { color: '#0c1018', alpha: Math.min(1, f * 1.4) }));
      } });
    }, { xf: 0.45 }],
    [26.2, (F) => montage(F, 'greathall', 'night', L('The Mead Hall', 'Mjödhallen'), (c) => {
      F.char('eirik', X(F, 0.27, 0.22), F.gy, 1.05, { mood: 'taunt', talk: 0.6 }, false, c);
      F.hero(X(F, 0.72, 0.76), F.gy, 0.95, { mood: 'think', look: { x: -0.7, y: 0 } }, false, c);
    }, { pan: -1, after: (F) => grade(F.ctx, F.w, F.h, '#ff9a40', 0.15) }), { xf: 0.45 }],
    [28.6, (F) => {
      const { ctx, w, h } = F;
      F.cam(lerp(1.02, 1.12, easeInOut(F.p)), 0.5, 0.48);
      F.scene('valhalla', 'ragnarok');
      F.layer(1, (c) => {
        const fx = w / 2, fy = F.h * 0.86, sc = F.portrait ? 0.9 : 1.15;
        F.silhouette((x) => F.char('fenrir', fx, fy, sc, { mood: 'angry' }, false, x), { color: '#1a0806', rim: '#ff6a1a', rimA: 0.8, rimDy: -3, rimDx: 0 });
        const hd = headOf(F, 'fenrir', fx, fy, sc);
        burningEyes(c, hd.x, hd.y, hd.r * 2.6, smooth(seg(F.lt, 0.8, 1.4)), F.t);
        c.save(); c.globalAlpha = 0.6; gleipnir(c, w * 0.05, F.gy - F.u * 0.02, w * 0.95, F.gy - F.u * 0.05, { t: F.t, tension: 0.7, width: F.u * 0.006, sag: 0.04 }); c.restore();
        F.silhouette((x) => F.hero(w / 2 + F.u * 0.02, h * 1.08, 1.15, { look: { x: 0, y: -0.4 } }, false, x), { color: '#050304', rim: '#ffb060', rimA: 0.9, rimDy: -2, rimDx: 0 });
        embers(c, w, h, F.t, { n: 60, rise: 0.7, seed: 6 });
        ash(c, w, h, F.t, { n: 50 });
      });
      F.sceneFront('valhalla', 'ragnarok');
      placeLabel(F, scName(F, 'valhalla', L('Valhalla', 'Valhall')), F.lt, F.d);
      vignette(ctx, w, h, 0.65);
    }, { xf: 0.5 }],
    // 6. title card
    [31.6, (F) => {
      const { ctx, w, h, lt } = F;
      ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#07060a'], [0.6, '#160c08'], [1, '#2a1208']]); ctx.fillRect(0, 0, w, h);
      // slow smoke
      for (let i = 0; i < 8; i++) {
        const x = w * hash(i, 5) + Math.sin(F.t * 0.2 + i) * w * 0.05, y = h * (0.3 + hash(i, 6) * 0.6), r = F.u * (0.3 + hash(i, 7) * 0.3);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(70,40,30,0.25)'); g.addColorStop(1, 'rgba(70,40,30,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      embers(ctx, w, h, F.t, { n: 80, rise: 0.9, seed: 13, life: 5 });
      const T = titleCard(F, lt);
      const ts = clamp(Math.min(F.u * 0.045, w * 0.05), 15, 72);
      tagline(F, F.tr(L('Ten champions. Four great foes. One board.', 'Tio kämpar. Fyra stora fiender. Ett bräde.')), T.cy + T.ring + ts * 1.6, smooth(seg(lt, 2.4, 3.2)), ts);
      tagline(F, F.tr(F.name ? L(`${F.name}, your saga begins.`, `${F.name}, din saga börjar.`) : L('Your saga begins.', 'Din saga börjar.')), T.cy + T.ring + ts * 3.2, smooth(seg(lt, 3.6, 4.4)), ts * 0.8, { font: FONT_BODY, color: '#e0c890' });
      vignette(ctx, w, h, 0.7);
    }, { xf: 0.8 }],
  ],
  subs: [
    sub(0.8, 4.2, L('Long ago, when the gods still walked the North…', 'För länge sedan, när gudarna ännu vandrade i Norden …'), { italic: true }),
    sub(4.7, 9.3, (R) => R.name
      ? L(`…in a humble village by the sea lived ${R.name}, a thrall-born child who could beat anyone at tafl.`, `… i en enkel by vid havet levde ${R.name}, ett trälfött barn som kunde slå vem som helst i tafl.`)
      : L('…in a humble village by the sea lived a thrall-born child who could beat anyone at tafl.', '… i en enkel by vid havet levde ett trälfött barn som kunde slå vem som helst i tafl.'), { italic: true }),
    sub(9.9, 12.3, L('“At Ragnarök the wolf Fenrir will break his chain…”', '”Vid Ragnarök ska Fenrisulven slita sig ur sin kedja …”'), { who: L('The seeress', 'Völvan') }),
    sub(12.4, 14.7, L('“…unless a champion beats the four great foes at the king’s game.”', '”… om inte en kämpe besegrar de fyra stora fienderna i kungens spel.”'), { who: L('The seeress', 'Völvan') }),
    sub(15.0, 17.3, L('So the journey began: across the sea on the longships…', 'Så började färden: över havet med långskeppen …'), { italic: true }),
    sub(17.5, 21.2, L('…through raids and war camps…', '… genom plundringståg och krigsläger …'), { italic: true }),
    sub(21.5, 23.7, L('…to the haunted barrows of Iceland…', '… till Islands hemsökta gravhögar …'), { italic: true }),
    sub(23.9, 26.1, L('…the troll cliffs of the stormy fjords…', '… trollens klippor vid de stormiga fjordarna …'), { italic: true }),
    sub(26.3, 28.5, L('…the mead halls of mighty jarls…', '… mäktiga jarlars mjödhallar …'), { italic: true }),
    sub(28.8, 31.4, L('…and at last to Valhalla, where the wolf awaits.', '… och till sist till Valhall, där ulven väntar.'), { italic: true }),
  ],
  cues: [
    { t: 0.3, sfx: 'wind' }, { t: 5.4, sfx: 'move-k' }, { t: 6.3, sfx: 'escape' }, { t: 7.2, sfx: 'cheer', o: { volume: 0.5 } },
    { t: 9.8, sfx: 'fire-crackle' }, { t: 10.4, sfx: 'unlock', o: { pitch: 0.7 } }, { t: 12.3, sfx: 'wolf-howl' },
    { t: 14.9, sfx: 'waves' }, { t: 17.5, sfx: 'horn-low' }, { t: 19.5, sfx: 'fire-crackle' }, { t: 21.5, sfx: 'wind' },
    { t: 24.5, sfx: 'thunder' }, { t: 26.4, sfx: 'shield-hit', o: { volume: 0.5 } }, { t: 29.4, sfx: 'wolf-howl', o: { pitch: 0.8 } },
    { t: 31.9, sfx: 'horn' }, { t: 32.6, sfx: 'unlock' },
  ],
});

/** A montage shot: scene + characters + label, slow pan. */
function montage(F, scene, mood, label, drawChars, o = {}) {
  const k = easeInOut(clamp(F.p));
  const dir = o.pan || 1;
  F.cam(lerp(1.12, 1.06, k), 0.5 + dir * lerp(-0.04, 0.04, k), 0.5);
  F.scene(scene, mood);
  F.layer(1, drawChars);
  F.sceneFront(scene, mood);
  if (o.after) o.after(F);
  placeLabel(F, scName(F, scene, label), F.lt, F.d);
  vignette(F.ctx, F.w, F.h, 0.55);
}

// ================================================================= BOSS 10: the draugr

function barrowGeom(F) {
  const W = F.portrait ? F.w * 0.95 : Math.min(F.w * 0.5, F.h * 0.9);
  return { cx: F.w * (F.portrait ? 0.5 : 0.56), gy: F.gy + F.h * 0.01, W, H: W * 0.3 };
}
function moundPath(c, B) { barrowPath(c, B.cx, B.gy, B.W); }

const boss10 = film({
  dur: 17, music: 'film-boss', chars: ['draugr'], scenes: ['iceland'],
  shots: [
    [0, (F) => {
      F.cam(lerp(1.02, 1.12, easeInOut(F.p)), 0.54, 0.62);
      F.scene('iceland', 'night');
      const B = barrowGeom(F);
      F.layer(1, (c) => barrow(c, B.cx, B.gy, B.W, { t: F.t }));
      F.layer(1.15, (c) => { mist(c, F.w, F.h, F.t, { y: 0.86, alpha: 0.22, color: '#b8c8e8' }); snow(c, F.w, F.h, F.t, { n: 140, seed: 3 }); });
      F.sceneFront('iceland', 'night');
      grade(F.ctx, F.w, F.h, '#3060a0', 0.22);
      vignette(F.ctx, F.w, F.h, 0.65);
    }, { fadeIn: 1 }],
    [4.5, (F) => {
      const lt = F.lt;
      const sh = lt > 1.4 ? lerp(2, 7, seg(lt, 1.4, 3.5)) : 0;
      F.cam(lerp(1.22, 1.42, easeInOut(F.p)), 0.56, 0.66, { shake: sh * F.u / 700 });
      F.scene('iceland', 'night');
      const B = barrowGeom(F);
      const crack = smooth(seg(lt, 0.5, 3.1)), glow = smooth(seg(lt, 1.0, 3.5));
      F.layer(1, (c) => {
        barrow(c, B.cx, B.gy, B.W, { t: F.t, crack, glow: glow * (0.8 + 0.2 * Math.sin(F.t * 9)) });
        ravens(c, F.w, F.h, F.t, { n: 7, from: [0.5, 0.62], to: [1.15, 0.1], t0: F.t - lt + 0.6, dur: 2.6, size: 1.2, seed: 8 });
      });
      F.layer(1.15, (c) => { snow(c, F.w, F.h, F.t, { n: 140, seed: 3, wind: 0.4 }); mist(c, F.w, F.h, F.t, { y: 0.84, alpha: 0.2 + glow * 0.15, color: mix('#b8c8e8', '#7af0ff', glow) }); });
      grade(F.ctx, F.w, F.h, '#3060a0', 0.22);
      vignette(F.ctx, F.w, F.h, 0.7);
    }],
    [8.0, (F) => {
      const { ctx, w, h, lt } = F;
      const rise = easeOut(seg(lt, 0.25, 2.3));
      const roar = seg(lt, 2.5, 3.9);
      const sh = (lt < 0.9 ? (1 - lt / 0.9) * 14 : 0) + (roar > 0 && roar < 1 ? bump(roar) * 9 : 0);
      F.cam(lerp(1.42, 1.0, easeInOut(seg(lt, 0, 3))), lerp(0.56, 0.5, seg(lt, 0, 3)), lerp(0.66, 0.5, seg(lt, 0, 3)), { shake: sh * F.u / 700 });
      F.scene('iceland', 'night');
      const B = barrowGeom(F);
      const top = { x: B.cx, y: B.gy - B.H };
      F.layer(1, (c) => {
        // the draugr behind the mound's surface (clipped so he climbs out of it)
        const fy0 = top.y + B.H * 0.3;
        const sc = bossFit(F, 'draugr', fy0, 1.05, cardRoom(F));
        const px = headOf(F, 'draugr', 0, 0, sc).px || F.ch * 1.3;
        const fy = fy0 + (1 - rise) * px * 0.95;
        c.save();
        c.beginPath(); c.rect(-w, -h, w * 3, h * 3); moundPath(c, B); c.clip('evenodd');
        let action = 'enter', at = seg(lt, 0.25, 2.3), mood = 'angry';
        if (lt > 2.5 && lt < 3.9) { action = 'attack'; at = roar; }
        else if (lt >= 3.9) { action = null; mood = lt > 5 ? 'taunt' : 'angry'; }
        F.char('draugr', top.x, fy, sc, { mood, moodT: lt, action, actionT: at, talk: lt > 5.1 && lt < 8.6 ? 0.8 : 0, look: { x: 0, y: 0.2 } }, false, c);
        c.restore();
        barrow(c, B.cx, B.gy, B.W, { t: F.t, crack: 1, glow: 0.6 + 0.4 * (1 - rise), burst: lt });
        bloom(c, top.x, top.y, B.W * 0.4, '#7af0ff', 0.35 * (1 - rise * 0.5));
        burst(c, top.x, top.y, F.t, F.t - lt, { n: 60, speed: F.u * 0.9, gravity: F.u * 0.8, color: '#e8ffff', color2: '#7af0ff', size: Math.max(1.5, F.u * 0.004), life: 1.4, seed: 12 });
      });
      F.layer(1.15, (c) => {
        snow(c, w, h, F.t, { n: 160, seed: 3, wind: 0.6 });
        mist(c, w, h, F.t, { y: 0.8, hgt: 0.3, alpha: 0.28 * (1 - seg(lt, 1, 4)) + 0.12, color: '#a8f4ff', speed: 2 });
      });
      F.sceneFront('iceland', 'night');
      if (lt < 0.25 && !F.rm) flash(F, 1 - lt / 0.25, '#bff8ff');
      grade(ctx, w, h, '#3060a0', 0.2);
      vignette(ctx, w, h, 0.65);
      const info = bossInfo(F, 'draugr');
      if (lt > 3.0) nameCard(F, lt - 3.0, { name: info.name, title: info.title, level: F.tr(LEVEL(10, true)).toUpperCase(), color: '#9ff4ff', out: seg(lt, 8.2, 9) });
    }],
  ],
  subs: [
    sub(0.6, 4.3, L('Iceland. A barrow in the lava fields, silent for three hundred winters…', 'Island. En gravhög i lavafälten, tyst i trehundra vintrar …'), { italic: true }),
    sub(5.0, 7.7, L('…until tonight.', '… fram till i natt.'), { italic: true }),
    sub(12.4, 16.6, bossLine('draugr'), { who: bossWho('draugr'), whoColor: '#9ff4ff' }),
  ],
  cues: [
    { t: 0.2, sfx: 'wind' }, { t: 5.1, sfx: 'raven' }, { t: 6.0, sfx: 'thunder', o: { pitch: 0.5, volume: 0.8 } },
    { t: 8.0, sfx: 'boss-attack' }, { t: 10.6, sfx: 'boss-roar' }, { t: 11.2, sfx: 'horn-low' },
  ],
});

// ================================================================= BOSS 20: the troll

const boss20 = film({
  dur: 17, music: 'film-boss', chars: ['troll'], scenes: ['fjord'],
  shots: [
    [0, (F) => {
      const f = strikeAt(F.lt, [1.2, 3.4]);
      F.cam(lerp(1.04, 1.12, F.p), lerp(0.42, 0.56, easeInOut(F.p)), 0.5);
      F.scene('fjord', 'storm');
      F.layer(0.6, (c) => bolt(c, F.w * 0.3, 0, F.h * 0.55, F.lt > 3 ? 21 : 13, f, Math.max(1.5, F.u * 0.003)));
      F.layer(1.25, (c) => rain(c, F.w, F.h, F.t, { n: 260, alpha: 0.35, angle: 0.32 }));
      F.sceneFront('fjord', 'storm');
      flash(F, f);
      vignette(F.ctx, F.w, F.h, 0.65);
    }, { fadeIn: 1 }],
    [4.5, (F) => {
      const { lt, w, h } = F;
      const f = strikeAt(lt, [0.7, 3.1]);
      const eyes = easeOut(seg(lt, 1.5, 2.4));
      F.cam(lerp(1.12, 1.3, easeInOut(F.p)), 0.68, 0.45, { shake: eyes > 0 ? 3 * F.u / 700 : 0 });
      F.scene('fjord', 'storm');
      F.painted('cliff', (c, W, H) => paintCliff(c, W, H), 1.05);
      F.layer(1.05, (c) => {
        const { fx, fy, u } = cliffFace(w, h);
        // eyes opening in the rock
        for (const sx of [-1, 1]) {
          const ex = fx + sx * u * 0.07, ey = fy + u * 0.005;
          if (eyes > 0) {
            bloom(c, ex, ey, u * 0.08, '#ffb040', 0.8 * eyes);
            c.save(); c.beginPath(); c.ellipse(ex, ey, u * 0.032, u * 0.016 * eyes, sx * 0.15, 0, TAU);
            c.fillStyle = '#ffe28a'; c.fill(); c.restore();
            circle(c, ex, ey, u * 0.007 * eyes); c.fillStyle = '#3a1a00'; c.fill();
          }
        }
        // stones falling from the cliff
        for (let i = 0; i < 14; i++) {
          const t0 = 1.8 + hash(i, 4) * 2.4, s = lt - t0;
          if (s < 0 || s > 1.6) continue;
          const x = fx + (hash(i, 5) - 0.5) * u * 0.5 + s * u * 0.05, y = fy - u * 0.1 + s * s * h * 0.8;
          const r = u * (0.006 + hash(i, 6) * 0.014);
          c.save(); c.translate(x, y); c.rotate(s * 5 + i); c.fillStyle = '#3a4048'; c.fillRect(-r, -r, r * 2, r * 1.6); c.restore();
        }
      });
      F.layer(1.3, (c) => rain(c, w, h, F.t, { n: 260, alpha: 0.35, angle: 0.32 }));
      flash(F, f);
      vignette(F.ctx, w, h, 0.7);
    }],
    [9.0, (F) => {
      const { ctx, w, h, lt } = F;
      const f = strikeAt(lt, [2.9, 5.6]);
      const walk = seg(lt, 0, 2.4);
      const steps = [0.55, 1.35, 2.15];
      let sh = 0;
      for (const s of steps) { const d = lt - s; if (d > 0 && d < 0.4) sh = Math.max(sh, (1 - d / 0.4) * 8); }
      const roar = seg(lt, 2.8, 4.2);
      if (roar > 0 && roar < 1) sh = Math.max(sh, bump(roar) * 10);
      F.cam(lerp(1.18, 1.0, easeInOut(seg(lt, 0, 3))), 0.5, 0.5, { shake: sh * F.u / 700 });
      F.scene('fjord', 'storm');
      F.painted('cliff', (c, W, H) => paintCliff(c, W, H), 1.05);
      F.layer(1, (c) => {
        const { fx } = cliffFace(w, h);
        const x = lerp(fx, w * (F.portrait ? 0.45 : 0.4), easeInOut(walk));
        const tsc = bossFit(F, 'troll', F.gy, F.portrait ? 0.95 : 1.0, cardRoom(F));
        const bob = Math.abs(Math.sin(walk * Math.PI * 3)) * F.u * 0.01 * (1 - walk);
        let action = 'enter', at = walk, mood = 'angry';
        if (roar > 0 && roar < 1) { action = 'attack'; at = roar; } else if (lt >= 4.2) { action = null; mood = lt > 5 ? 'taunt' : 'angry'; }
        const stone = 1 - smooth(seg(lt, 0.2, 1.8));
        F.tinted((x2) => F.char('troll', x, F.gy - bob, tsc, { mood, moodT: lt, action, actionT: at, talk: lt > 4.3 && lt < 7.6 ? 0.9 : 0 }, false, x2), '#3c4248', stone * 0.85);
        // pebbles shed while stepping out
        for (let i = 0; i < 18; i++) {
          const t0 = hash(i, 9) * 2.2, s = lt - t0;
          if (s < 0 || s > 1.2) continue;
          const px = x + (hash(i, 10) - 0.5) * F.ch * 0.8, py = F.gy - F.ch * (0.4 + hash(i, 11) * 0.8) + s * s * h * 0.9;
          if (py > F.gy) continue;
          const r = F.u * (0.004 + hash(i, 12) * 0.008);
          c.fillStyle = '#4a5058'; c.fillRect(px - r, py - r, r * 2, r * 1.5);
        }
      });
      F.layer(1.3, (c) => rain(c, w, h, F.t, { n: 280, alpha: 0.35, angle: 0.32 }));
      F.sceneFront('fjord', 'storm');
      flash(F, f);
      vignette(ctx, w, h, 0.62);
      const info = bossInfo(F, 'troll');
      if (lt > 3.6) nameCard(F, lt - 3.6, { name: info.name, title: info.title, level: F.tr(LEVEL(20, true)).toUpperCase(), color: '#ffc070', out: seg(lt, 7.2, 8) });
    }],
  ],
  subs: [
    sub(0.6, 4.3, L('A storm howls over the fjord…', 'En storm ylar över fjorden …'), { italic: true }),
    sub(4.8, 8.7, L('…and the mountain itself opens its eyes.', '… och själva berget slår upp ögonen.'), { italic: true }),
    sub(13.3, 16.6, bossLine('troll'), { who: bossWho('troll'), whoColor: '#ffc070' }),
  ],
  cues: [
    { t: 0.1, sfx: 'wind' }, { t: 1.2, sfx: 'thunder' }, { t: 3.4, sfx: 'thunder', o: { pitch: 0.8 } }, { t: 5.2, sfx: 'thunder', o: { pitch: 0.9 } },
    { t: 6.1, sfx: 'boss-hit', o: { pitch: 0.6 } }, { t: 9.55, sfx: 'boss-attack', o: { pitch: 0.6, volume: 0.6 } }, { t: 10.35, sfx: 'boss-attack', o: { pitch: 0.55, volume: 0.6 } },
    { t: 11.15, sfx: 'boss-attack', o: { pitch: 0.5, volume: 0.6 } }, { t: 11.9, sfx: 'boss-roar' }, { t: 12.6, sfx: 'horn-low' },
  ],
});

// ================================================================= BOSS 30: Jarl Hrafn

function seaHorizon(F) { return F.h * (F.portrait ? 0.52 : 0.58); }
const boss30 = film({
  dur: 17, music: 'film-boss', chars: ['hrafn'], scenes: ['longship'],
  shots: [
    [0, (F) => {
      const { w, h, lt } = F;
      const f = strikeAt(lt, [1.8, 4.3]);
      const hy = seaHorizon(F);
      F.cam(lerp(1.02, 1.1, F.p), 0.5, 0.55);
      F.painted('sky-storm', paintStormSky('storm', hy / h), 0.7);
      F.layer(0.7, (c) => bolt(c, w * 0.72, 0, hy, 31, f, Math.max(1.5, F.u * 0.003)));
      F.layer(1, (c) => {
        sea(c, w, h, hy, F.t, { storm: 1, top: '#2a3a46', bottom: '#060c12' });
        const k = easeOut(seg(lt, 0, 5.5));
        const L0 = F.u * (F.portrait ? 0.55 : 0.45);
        const ex = lerp(w * 0.38, w * 0.5, k), ey = hy + F.u * lerp(0.02, 0.1, k), len = lerp(L0 * 0.55, L0, k);
        c.save(); c.globalAlpha = 0.3 + 0.7 * k;
        longship(c, ex, ey, len, { t: F.t, black: true, banner: true, rock: 0.05, heave: 1.6 });
        c.restore();
        mist(c, w, h, F.t, { y: hy / h + 0.02, hgt: 0.2, alpha: 0.5 * (1 - k) + 0.12, color: '#5a6a78', n: 7, speed: 1.6 });
        if (f > 0) bloom(c, ex, ey - len * 0.4, len, '#cfe0ff', 0.25 * f);
      });
      F.layer(1.3, (c) => rain(c, w, h, F.t, { n: 260, alpha: 0.35, angle: 0.25 }));
      flash(F, f);
      vignette(F.ctx, w, h, 0.7);
    }, { fadeIn: 1 }],
    [5.5, (F) => {
      const { w, h, lt } = F;
      const hy = seaHorizon(F);
      F.cam(lerp(1.0, 1.12, F.p), 0.5, 0.55, { shake: 1.5 * F.u / 700 });
      F.painted('sky-storm', paintStormSky('storm', hy / h), 0.6);
      const f = strikeAt(lt, [0.25, 2.2]);
      F.layer(0.6, (c) => bolt(c, w * 0.25, 0, hy, 41, f, Math.max(1.5, F.u * 0.003)));
      F.layer(1, (c) => {
        sea(c, w, h, hy, F.t, { storm: 1.2, top: '#24323e', bottom: '#060c12' });
        const L0 = Math.min(w * 0.95, h * 1.25);
        const k = easeOut(seg(lt, 0, 3));
        const sx = w * 0.5 - L0 * 0.05, sy = h * lerp(0.86, 0.9, k), len = L0 * lerp(0.85, 1, k);
        longship(c, sx, sy, len, { t: F.t, black: true, banner: true, rock: 0.04, heave: 1.4 });
        if (f > 0) bloom(c, sx, sy - len * 0.5, len * 0.8, '#cfe0ff', 0.2 * f);
        mist(c, w, h, F.t, { y: hy / h + 0.04, hgt: 0.12, alpha: 0.25, color: '#5a6a78', n: 6, speed: 1.6 });
      });
      F.layer(1.25, (c) => {
        ravens(c, w, h, F.t, { n: 18, from: [0.5, 0.25], to: [-0.2, 0.75], t0: F.t - lt + 0.3, dur: 2.4, size: 1.4, grow: 3.4, seed: 5, spread: 0.35 });
        ravens(c, w, h, F.t, { n: 10, from: [0.5, 0.25], to: [1.2, 0.6], t0: F.t - lt + 0.6, dur: 2.4, size: 1.2, grow: 3, seed: 9, spread: 0.3 });
        rain(c, w, h, F.t, { n: 260, alpha: 0.35, angle: 0.25 });
      });
      flash(F, f);
      vignette(F.ctx, w, h, 0.72);
    }, { xf: 0.3 }],
    [8.5, (F) => {
      const { ctx, w, h, lt } = F;
      const f = strikeAt(lt, [0.3, 4.0, 6.9]);
      const roar = seg(lt, 2.3, 3.7);
      F.cam(lerp(1.15, 1.0, easeInOut(seg(lt, 0, 3))), 0.5, 0.5, { shake: roar > 0 && roar < 1 ? bump(roar) * 8 * F.u / 700 : 1.5 * F.u / 700 });
      F.scene('longship', 'storm');
      F.layer(1, (c) => {
        let action = 'enter', at = seg(lt, 0, 1.6), mood = 'taunt';
        if (roar > 0 && roar < 1) { action = 'attack'; at = roar; mood = 'angry'; } else if (lt >= 3.7) action = null;
        const x = X(F, 0.6, 0.5), y = F.gy;
        const hs = bossFit(F, 'hrafn', y, 1.05, cardRoom(F));
        F.char('hrafn', x, y, hs, { mood, moodT: lt, action, actionT: at, talk: lt > 4.0 && lt < 7.8 ? 0.8 : 0 }, false, c);
        // ravens circling around him
        const hd = headOf(F, 'hrafn', x, y, hs);
        c.fillStyle = '#0d0b12';
        for (let i = 0; i < 6; i++) {
          const a = F.t * (0.9 + i * 0.07) + i * 1.05, R = hd.r * (3.5 + (i % 3) * 0.8);
          const flap = 0.5 + 0.5 * Math.sin(F.t * 10 + i);
          ravenShape(c, hd.x + Math.cos(a) * R, hd.y - hd.r + Math.sin(a) * R * 0.35, F.u * 0.0012 * (0.8 + (i % 2) * 0.3), flap, Math.sin(a) > 0 ? -1 : 1);
        }
      });
      F.layer(1.3, (c) => rain(c, w, h, F.t, { n: 240, alpha: 0.33, angle: 0.25 }));
      F.sceneFront('longship', 'storm');
      flash(F, f);
      grade(ctx, w, h, '#6a1020', 0.12);
      vignette(ctx, w, h, 0.62);
      const info = bossInfo(F, 'hrafn');
      if (lt > 2.8) nameCard(F, lt - 2.8, { name: info.name, title: info.title, level: F.tr(LEVEL(30, true)).toUpperCase(), color: '#ff8a6a', out: seg(lt, 7.7, 8.5) });
    }, { xf: 0.4 }],
  ],
  subs: [
    sub(0.6, 5.2, L('Black sails on a black sea…', 'Svarta segel på ett svart hav …'), { italic: true }),
    sub(5.7, 8.4, L('…the raven banner of Jarl Hrafn, the Sea-King.', '… Jarl Hrafns korpbaner – sjökungens eget.'), { italic: true }),
    sub(12.6, 16.6, bossLine('hrafn'), { who: bossWho('hrafn'), whoColor: '#ff9a7a' }),
  ],
  cues: [
    { t: 0.1, sfx: 'waves' }, { t: 1.8, sfx: 'thunder' }, { t: 3.0, sfx: 'horn-low' }, { t: 4.3, sfx: 'thunder', o: { pitch: 0.85 } },
    { t: 5.8, sfx: 'raven' }, { t: 6.3, sfx: 'raven', o: { pitch: 1.2 } }, { t: 8.8, sfx: 'thunder' }, { t: 10.8, sfx: 'boss-roar' }, { t: 11.4, sfx: 'horn' },
  ],
});

// ================================================================= BOSS 40: Fenrir

const boss40 = film({
  dur: 20, music: 'film-boss', chars: ['fenrir'], scenes: ['valhalla'],
  shots: [
    [0, (F) => {
      F.cam(lerp(1.25, 1.05, easeInOut(F.p)), 0.5, lerp(0.3, 0.5, easeInOut(F.p)));
      F.scene('valhalla', 'ragnarok');
      F.layer(1.2, (c) => { embers(c, F.w, F.h, F.t, { n: 90, rise: 0.8, seed: 3 }); ash(c, F.w, F.h, F.t, { n: 70 }); });
      F.sceneFront('valhalla', 'ragnarok');
      vignette(F.ctx, F.w, F.h, 0.65);
    }, { fadeIn: 1 }],
    [4.5, (F) => {
      const { ctx, w, h, lt } = F;
      const snapAt = 3.5;
      const ten = smooth(seg(lt, 0.2, snapAt));
      const sn = lt >= snapAt ? lt - snapAt : -1;
      F.cam(lerp(1.0, 1.1, F.p), 0.5, 0.5, { shake: (sn >= 0 && sn < 0.8 ? (1 - sn / 0.8) * 14 : ten * 3) * F.u / 700 });
      F.layer(0.5, (c) => {
        c.save(); c.translate(w / 2, h / 2); c.scale(1.6, 1.6); c.translate(-w / 2, -h * 0.42);
        F.scene('valhalla', 'ragnarok', { par: 0 });
        c.restore();
      });
      shadeAll(F, 0.5, '#0a0202');
      F.layer(1, (c) => {
        const ax = w * (F.portrait ? 0.14 : 0.16), ay = h * 0.66;
        gleipnir(c, ax + F.u * 0.05, ay - F.u * 0.12, w * 1.15, h * 0.36, { t: F.t, tension: ten, snap: sn, width: F.u * 0.012, sag: 0.08 });
        boulder(c, ax, ay + F.u * 0.12, F.u * 0.26, F.t, 0.4 + 0.6 * ten);
        if (sn >= 0) {
          const mx = lerp(ax + F.u * 0.05, w * 1.15, 0.5), my = lerp(ay - F.u * 0.12, h * 0.36, 0.5);
          bloom(c, mx, my, F.u * 0.8 * (1 - seg(sn, 0, 1.2)), '#e8f8ff', 0.9 * (1 - seg(sn, 0, 1.2)));
          burst(c, mx, my, F.t, F.t - sn, { n: 80, speed: F.u * 1.4, gravity: F.u * 0.6, color: '#ffffff', color2: '#9fd8ff', size: Math.max(1.5, F.u * 0.004), life: 1.5, seed: 33 });
        }
        embers(c, w, h, F.t, { n: 50, rise: 0.6, seed: 8 });
      });
      if (sn >= 0 && sn < 0.4 && !F.rm) flash(F, 1 - sn / 0.4, '#ffffff');
      vignette(ctx, w, h, 0.75);
    }],
    [9.5, (F) => {
      const { ctx, w, h, lt } = F;
      ctx.fillStyle = '#050203'; ctx.fillRect(0, 0, w, h);
      F.cam(lerp(1.0, 1.15, F.p), 0.5, 0.45);
      F.layer(1, (c) => {
        for (let i = 0; i < 12; i++) {
          const ph = (lt * 0.08 + hash(i, 3)) % 1;
          const x = w * (hash(i, 4) * 1.2 - 0.1) + ph * w * 0.1, y = h * (0.9 - ph * 0.8), r = F.u * (0.2 + hash(i, 5) * 0.35);
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(80,30,16,${0.35 * bump(ph)})`); g.addColorStop(1, 'rgba(80,30,16,0)');
          c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        const s = F.u * 1.1, open = easeOut(seg(lt, 0.5, 1.4));
        smokeWolf(c, w / 2, h * 0.5, s, 0.55 * open, F.t);
        c.save(); c.translate(w / 2, h * 0.42); c.scale(1, Math.max(0.05, open)); c.translate(-w / 2, -h * 0.42);
        burningEyes(c, w / 2, h * 0.42, s, open, F.t);
        c.restore();
        embers(c, w, h, F.t, { n: 70, rise: 0.9, seed: 15 });
      });
      vignette(ctx, w, h, 0.8);
    }, { xf: 0.25 }],
    [13.5, (F) => {
      const { ctx, w, h, lt } = F;
      const roar = seg(lt, 0.9, 2.4);
      F.cam(lerp(1.2, 1.0, easeInOut(seg(lt, 0, 3))), 0.5, 0.5, { shake: (roar > 0 && roar < 1 ? bump(roar) * 12 : 2) * F.u / 700 });
      F.scene('valhalla', 'ragnarok');
      F.layer(1, (c) => {
        let action = 'enter', at = seg(lt, 0, 0.9), mood = 'angry';
        if (roar > 0 && roar < 1) { action = 'attack'; at = roar; } else if (lt >= 2.4) { action = null; mood = lt > 3 ? 'taunt' : 'angry'; }
        F.char('fenrir', X(F, 0.6, 0.5), F.gy, bossFit(F, 'fenrir', F.gy, 1.0, cardRoom(F)), { mood, moodT: lt, action, actionT: at, talk: lt > 2.6 && lt < 6.2 ? 0.8 : 0 }, false, c);
        // the broken ends of Gleipnir trailing on the ground
        gleipnir(c, w * 0.06, F.gy - F.u * 0.02, w * 0.42, F.gy - F.u * 0.1, { t: F.t, tension: 0, sag: 0.25, width: F.u * 0.008 });
      });
      F.layer(1.2, (c) => { embers(c, w, h, F.t, { n: 100, rise: 0.9, seed: 3 }); ash(c, w, h, F.t, { n: 70 }); });
      F.sceneFront('valhalla', 'ragnarok');
      vignette(ctx, w, h, 0.6);
      const info = bossInfo(F, 'fenrir');
      if (lt > 1.8) nameCard(F, lt - 1.8, { name: info.name, title: info.title, level: F.tr(LEVEL(40, true)).toUpperCase(), color: '#ffa060', out: seg(lt, 5.8, 6.5) });
    }, { xf: 0.3 }],
  ],
  subs: [
    sub(0.6, 4.2, L('Ragnarök. The sky burns and the World Tree trembles.', 'Ragnarök. Himlen brinner och världsträdet skälver.'), { italic: true }),
    sub(4.8, 7.8, L('Gleipnir, the fetter the dwarves forged for the wolf, strains…', 'Gleipner, bojan som dvärgarna smidde åt ulven, spänns …'), { italic: true }),
    sub(8.0, 9.4, L('…and snaps!', '… och brister!'), { italic: true }),
    sub(10.4, 13.2, L('Fenrir is free.', 'Fenrisulven är fri.'), { italic: true }),
    sub(16.1, 19.6, bossLine('fenrir'), { who: bossWho('fenrir'), whoColor: '#ffa060' }),
  ],
  cues: [
    { t: 0.2, sfx: 'fire-crackle' }, { t: 1.0, sfx: 'thunder', o: { pitch: 0.7 } }, { t: 5.0, sfx: 'king-danger' },
    { t: 8.0, sfx: 'boss-hit' }, { t: 8.05, sfx: 'thunder' }, { t: 10.1, sfx: 'wolf-howl' }, { t: 14.5, sfx: 'boss-roar' }, { t: 15.3, sfx: 'horn-low' },
  ],
});

// ================================================================= VICTORIES

function victoryCard(F, lt, level) {
  bigCard(F, lt, {
    text: F.tr(L('Victory!', 'Seger!')), cy: F.h * (F.portrait ? 0.24 : 0.36), cx: F.portrait ? F.w / 2 : F.w * 0.36, maxW: F.portrait ? F.w * 0.86 : F.w * 0.56,
    sub: F.tr(L(`Boss defeated · Level ${level}`, `Bossen besegrad · Nivå ${level}`)),
    sub2: F.tr(L('+XP   +Stamina   +Strength', '+XP   +Uthållighet   +Styrka')),
  });
}
function goldRain(c, F) {
  embers(c, F.w, F.h, F.t, { n: 60, rise: -0.0, y: -0.05, seed: 44, color: '#ffe08a', color2: '#ffc040', life: 3 });
  for (let i = 0; i < 50; i++) {
    const y = ((hash(i, 50) * F.h + F.t * F.h * 0.12 * (0.5 + hash(i, 51))) % (F.h * 1.1)) - F.h * 0.05;
    const x = hash(i, 52) * F.w + Math.sin(F.t * 2 + i) * F.u * 0.02;
    const r = F.u * 0.004 * (0.5 + hash(i, 53));
    c.globalAlpha = 0.5 + 0.5 * Math.sin(F.t * 6 + i);
    c.fillStyle = i % 3 ? '#ffd86a' : '#fff4c8';
    c.beginPath(); c.moveTo(x, y - r * 2); c.lineTo(x + r, y); c.lineTo(x, y + r * 2); c.lineTo(x - r, y); c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
}
/** Hero celebration shot used by the victory films. */
function heroCheer(F, scene, mood, level, extra) {
  const { ctx, w, h, lt } = F;
  F.cam(lerp(1.12, 1.04, easeInOut(seg(lt, 0, 3))), 0.5, 0.52);
  F.scene(scene, mood);
  if (extra && extra.back) extra.back(F);
  F.layer(1, (c) => {
    const k = smooth(seg(lt, 0.3, 1.1));
    F.hero(X(F, 0.74, 0.55), F.gy, F.portrait ? 1.05 : 1.25, { pose: 'raise', poseK: k, mood: k > 0.5 ? 'win' : 'happy', look: { x: 0, y: -0.4 }, wind: 0.7 }, false, c);
    goldRain(c, F);
  });
  F.sceneFront(scene, mood);
  godRays(ctx, w * 0.85, -h * 0.05, Math.hypot(w, h), F.t, { dir: Math.PI * 0.62, spread: 0.7, alpha: 0.1, n: 8 });
  grade(ctx, w, h, '#ffc070', 0.15);
  vignette(ctx, w, h, 0.5);
  if (lt > 1.6) victoryCard(F, lt - 1.6, level);
}

const victory10 = film({
  dur: 14, music: 'victory', chars: ['draugr'], scenes: ['iceland'],
  shots: [
    [0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.08, 1.2, easeInOut(F.p)), 0.5, 0.62);
      F.scene('iceland', 'dusk');
      const B = barrowGeom(F);
      F.layer(1, (c) => {
        barrow(c, B.cx, B.gy, B.W, { t: F.t, crack: 1, glow: 0.3 * (1 - seg(lt, 1, 4)) });
        const fade = 1 - smooth(seg(lt, 2.4, 5.4));
        F.faded((x) => F.char('draugr', B.cx, B.gy - B.H * 0.55, F.portrait ? 0.95 : 0.85, { mood: 'lose', action: 'defeat', actionT: seg(lt, 0.1, 1.7) }, false, x), fade);
        // frost sparkles rising as he fades
        const hd = headOf(F, 'draugr', B.cx, B.gy - B.H * 0.55, 0.85);
        embers(c, w, h, F.t, { n: 60, x0: (B.cx - hd.r * 4) / w, x1: (B.cx + hd.r * 4) / w, y: (B.gy - B.H * 0.6) / h, rise: 0.5, color: '#e8ffff', color2: '#9fe8ff', seed: 7, alpha: smooth(seg(lt, 1.8, 3)) * (1 - seg(lt, 5.5, 6)) });
      });
      godRays(ctx, w * 0.85, h * 0.55, Math.hypot(w, h), F.t, { dir: Math.PI * 1.08, spread: 1.0, alpha: 0.12 * smooth(seg(lt, 0.5, 3)), color: '#ffe0b0' });
      bloom(ctx, w * 0.85, h * 0.56, F.u * 0.5, '#ffd090', 0.35 * smooth(seg(lt, 0.5, 3)));
      F.sceneFront('iceland', 'dusk');
      vignette(ctx, w, h, 0.55);
    }, { fadeIn: 0.6 }],
    [6.0, (F) => heroCheer(F, 'iceland', 'day', 10, {
      back: (F2) => F2.layer(1, (c) => { const B = barrowGeom(F2); c.save(); c.translate(-F2.w * 0.18, 0); barrow(c, B.cx, B.gy, B.W * 0.8, { t: F2.t, crack: 1, day: true }); c.restore(); }),
    }), { xf: 0.6 }],
  ],
  subs: [sub(0.6, 5.7, L('Dawn breaks over Iceland, and the draugr returns to his long sleep.', 'Gryningen bryter in över Island, och draugen återvänder till sin långa sömn.'), { italic: true })],
  cues: [{ t: 0.3, sfx: 'boss-hit' }, { t: 2.6, sfx: 'unlock', o: { pitch: 0.8 } }, { t: 6.3, sfx: 'horn' }, { t: 7.0, sfx: 'cheer' }, { t: 7.7, sfx: 'levelup' }, { t: 8.2, sfx: 'confetti' }],
});

const victory20 = film({
  dur: 14, music: 'victory', chars: ['troll'], scenes: ['fjord'],
  shots: [
    [0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.06, 1.18, easeInOut(F.p)), 0.5, 0.55);
      F.scene('fjord', 'dusk');
      const stone = smooth(seg(lt, 1.6, 4.6));
      F.layer(1, (c) => {
        F.tinted((x) => F.char('troll', w * 0.5, F.gy, F.portrait ? 0.9 : 0.95, { mood: stone > 0.6 ? 'sad' : 'surprised', action: 'defeat', actionT: seg(lt, 0.2, 1.8) * (1 - stone * 0.15), t: lerp(F.t, 0.5, stone) }, false, x), '#7a7870', stone * 0.82);
        // dust puff when he hardens
        const hd = headOf(F, 'troll', w * 0.5, F.gy, 0.95);
        mist(c, w, h, F.t, { y: F.gy / h - 0.02, hgt: 0.12, alpha: 0.25 * bump(seg(lt, 3.5, 6)), color: '#c8c0b0', n: 4, seed: 9 });
        if (stone > 0.95) bloom(c, hd.x, hd.y, hd.r * 2, '#ffe0a0', 0.1);
      });
      godRays(ctx, w * 0.92, h * 0.12, Math.hypot(w, h), F.t, { dir: Math.PI * 0.8, spread: 0.8, alpha: 0.16 * smooth(seg(lt, 0.8, 3)), color: '#ffe0a0' });
      bloom(ctx, w * 0.92, h * 0.12, F.u * 0.6, '#ffd090', 0.4 * smooth(seg(lt, 0.8, 3)));
      F.sceneFront('fjord', 'dusk');
      vignette(ctx, w, h, 0.55);
    }, { fadeIn: 0.6 }],
    [6.5, (F) => heroCheer(F, 'fjord', 'day', 20, {
      back: (F2) => F2.layer(1, (c) => F2.tinted((x) => F2.char('troll', X(F2, 0.2, 0.12), F2.gy - F2.h * 0.06, 0.7, { mood: 'sad', action: 'defeat', actionT: 1, t: 0.5 }, false, x), '#7a7870', 0.85)),
    }), { xf: 0.6 }],
  ],
  subs: [sub(0.6, 6.2, L('The sun rises – and the troll turns to stone, as trolls always do.', 'Solen går upp – och trollet blir till sten, som troll alltid gör.'), { italic: true })],
  cues: [{ t: 0.3, sfx: 'boss-hit' }, { t: 2.0, sfx: 'thunder', o: { pitch: 0.4, volume: 0.6 } }, { t: 6.8, sfx: 'horn' }, { t: 7.5, sfx: 'cheer' }, { t: 8.2, sfx: 'levelup' }, { t: 8.7, sfx: 'confetti' }],
});

const victory30 = film({
  dur: 14, music: 'victory', chars: ['hrafn'], scenes: ['longship'],
  shots: [
    [0, (F) => {
      const { ctx, w, h, lt } = F;
      const hy = seaHorizon(F);
      F.cam(lerp(1.04, 1.1, F.p), 0.5, 0.55);
      F.painted('sky-dawn', paintStormSky('dawn', hy / h), 0.7);
      F.layer(1, (c) => {
        sea(c, w, h, hy, F.t, { storm: 0.2, top: '#6a6a7a', bottom: '#1a2230', light: '#ffe0c0' });
        // sun glitter
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 40; i++) {
          const x = w * 0.7 + (hash(i, 3) - 0.5) * F.u * 0.3 * (1 + hash(i, 4)), y = hy + hash(i, 4) * (h - hy) * 0.6;
          c.globalAlpha = 0.3 * (0.5 + 0.5 * Math.sin(F.t * 5 + i)); c.fillStyle = '#ffe0a0'; c.fillRect(x, y, F.u * 0.02, Math.max(1, F.u * 0.002));
        }
        c.restore();
        const k = easeInOut(seg(lt, 0, 6));
        longship(c, lerp(w * 0.45, w * 0.2, k), hy + F.u * 0.05, F.u * lerp(0.5, 0.22, k), { t: F.t, black: true, torn: 0.8, rock: 0.02 });
        ravens(c, w, h, F.t, { n: 10, from: [0.35, 0.5], to: [-0.1, 0.05], t0: F.t - lt + 0.4, dur: 4, size: 1, seed: 21 });
      });
      godRays(ctx, w * 0.7, hy, Math.hypot(w, h), F.t, { dir: -Math.PI / 2, spread: 2.2, alpha: 0.1, color: '#ffe0b0', n: 11 });
      vignette(ctx, w, h, 0.5);
    }, { fadeIn: 0.6 }],
    [6.0, (F) => heroCheer(F, 'longship', 'day', 30, {
      back: (F2) => F2.layer(1, (c) => F2.char('hrafn', X(F2, 0.22, 0.14), F2.gy, 0.85, { mood: 'lose', action: 'defeat', actionT: seg(F2.lt, 0, 1.5) }, false, c)),
    }), { xf: 0.6 }],
  ],
  subs: [sub(0.6, 5.7, L('The raven banner is lowered. The Sea-King bows to a better player.', 'Korpbaneret halas. Sjökungen bugar för en bättre spelare.'), { italic: true })],
  cues: [{ t: 0.3, sfx: 'waves' }, { t: 1.0, sfx: 'raven' }, { t: 6.3, sfx: 'horn' }, { t: 7.0, sfx: 'cheer' }, { t: 7.7, sfx: 'levelup' }, { t: 8.2, sfx: 'confetti' }],
});

// ================================================================= ENDING (38 s)

const CAST = ['sigrid', 'gunnar', 'ulf', 'orm', 'bersi', 'thora', 'halla', 'hild', 'knut', 'eirik', 'draugr', 'troll', 'hrafn', 'fenrir'];
function fenrirBound(F, mood, lt, reveal) {
  const { w } = F;
  F.layer(1, (c) => {
    const fy = F.gy, sc = bossFit(F, 'fenrir', fy, 0.9);
    const fx = w * 0.55;
    F.char('fenrir', fx, fy, sc, { mood, action: 'defeat', actionT: clamp(seg(lt, 0.2, 2.2) + (mood === 'lose' ? 0 : 1)) }, false, c);
    const hd = headOf(F, 'fenrir', fx, fy, sc);
    const ax = w * (F.portrait ? 0.1 : 0.14), ay = fy - F.u * 0.02;
    boulder(c, ax, fy + F.u * 0.02, F.u * 0.12, F.t, 0.4 + 0.6 * reveal);
    const nx = hd.x, ny = Math.min(fy - hd.r * 0.5, hd.y + hd.r * 1.5);
    gleipnir(c, ax + F.u * 0.04, ay - F.u * 0.06, nx - hd.r * 1.3, ny, { t: F.t, tension: 0.2, width: F.u * 0.009, reveal: seg(reveal, 0, 0.4) / 1, sag: 0.1 });
    gleipnirLoop(c, nx, ny, hd.r * 1.4, hd.r * 0.45, { t: F.t, width: F.u * 0.009, reveal: seg(reveal, 0.35, 0.7), a0: Math.PI });
    gleipnirLoop(c, fx, fy - (hd.px || F.ch) * 0.28, (hd.px || F.ch) * 0.42, (hd.px || F.ch) * 0.09, { t: F.t + 1, width: F.u * 0.009, reveal: seg(reveal, 0.65, 1), a0: Math.PI, rot: -0.08 });
  });
}
const ending = film({
  dur: 38, music: 'ending', chars: [...CAST], scenes: ['valhalla', 'village'],
  shots: [
    [0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.12, 1.04, easeInOut(F.p)), 0.5, 0.52);
      F.scene('valhalla', 'ragnarok');
      fenrirBound(F, 'lose', lt, smooth(seg(lt, 1.0, 3.4)));
      F.layer(1.2, (c) => embers(c, w, h, F.t, { n: 70, rise: 0.8, seed: 2, alpha: 1 - seg(lt, 3, 6) * 0.6 }));
      F.sceneFront('valhalla', 'ragnarok');
      vignette(ctx, w, h, 0.6);
    }, { fadeIn: 1 }],
    [6.0, (F) => {
      const { ctx, w, h } = F;
      F.cam(lerp(1.04, 1.0, F.p), 0.5, 0.5);
      F.scene('valhalla', 'day');
      fenrirBound(F, 'sad', F.lt + 6, 1);
      godRays(ctx, w * 0.5, -h * 0.1, Math.hypot(w, h), F.t, { dir: Math.PI / 2, spread: 1.1, alpha: 0.13, color: '#fff2c8', n: 10 });
      F.sceneFront('valhalla', 'day');
      vignette(ctx, w, h, 0.45);
    }, { xf: 1.6 }],
    [10.0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.08, 1.14, F.p), 0.5, 0.5);
      F.scene('valhalla', 'day');
      F.layer(1, (c) => {
        const back = F.portrait ? [['sigrid', 0.08], ['ulf', 0.3], ['eirik', 0.7], ['thora', 0.92]] : [['sigrid', 0.1], ['ulf', 0.24], ['thora', 0.38], ['eirik', 0.62], ['halla', 0.76], ['hild', 0.9]];
        back.forEach(([id, x], i) => {
          const ch = seg(lt, 0.4 + i * 0.15, 1.6 + i * 0.15) > 0 ? ((lt * 0.8 + i * 0.37) % 1.6) / 1.2 : 0;
          F.char(id, w * x, F.gy - F.h * 0.05, 0.78, { mood: 'win', action: ch > 0 && ch < 1 ? 'cheer' : null, actionT: ch, look: { x: x < 0.5 ? 0.7 : -0.7, y: 0 } }, x > 0.5, c);
        });
        const k = smooth(seg(lt, 0.3, 1.2));
        F.hero(w * 0.5, F.gy + F.h * 0.06, F.portrait ? 1.2 : 1.25, { pose: 'raise', poseK: k, mood: 'win', look: { x: 0, y: -0.3 }, wind: 0.6 }, false, c);
        goldRain(c, F);
      });
      F.sceneFront('valhalla', 'day');
      godRays(ctx, w * 0.5, -h * 0.1, Math.hypot(w, h), F.t, { dir: Math.PI / 2, spread: 1.0, alpha: 0.12, color: '#fff2c8' });
      grade(ctx, w, h, '#ffc070', 0.15);
      vignette(ctx, w, h, 0.45);
    }, { xf: 0.8 }],
    [17.0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.05, 1.12, easeInOut(F.p)), 0.52, 0.5);
      F.scene('village', 'dusk');
      F.layer(1, (c) => {
        const cheer = (i) => { const k = ((lt * 0.9 + i * 0.4) % 1.5) / 1.2; return k < 1 ? k : 0; };
        F.char('gunnar', X(F, 0.16, 0.1), F.gy, 0.95, { mood: 'win', action: 'cheer', actionT: cheer(0), look: { x: 0.8, y: 0 } }, false, c);
        F.char('sigrid', X(F, 0.84, 0.9), F.gy, 0.95, { mood: 'happy', action: 'cheer', actionT: cheer(1), look: { x: -0.8, y: 0 } }, true, c);
        if (!F.portrait) F.char('knut', w * 0.3, F.gy - h * 0.04, 0.8, { mood: 'happy', action: 'cheer', actionT: cheer(2) }, false, c);
        const walk = easeOut(seg(lt, 0, 3.6));
        F.hero(lerp(w * 0.75, w * 0.52, walk), F.gy + h * 0.03, 1.12, { pose: walk < 0.98 ? 'walk' : 'raise', poseK: smooth(seg(lt, 3.6, 4.4)), mood: 'happy', look: { x: -0.4, y: 0 }, wind: 0.5 }, false, c);
        goldRain(c, F);
      });
      F.sceneFront('village', 'dusk');
      grade(ctx, w, h, '#ffb070', 0.18);
      vignette(ctx, w, h, 0.5);
    }, { xf: 0.8 }],
    [23.0, (F) => {
      const { ctx, w, h, lt } = F;
      F.cam(lerp(1.0, 1.08, easeInOut(F.p)), 0.5, 0.5);
      F.layer(0.4, (c) => { c.save(); c.translate(w / 2, h / 2); c.scale(1.4, 1.4); c.translate(-w / 2, -h * 0.52); F.scene('village', 'dusk', { par: 0 }); c.restore(); });
      shadeAll(F, 0.45, '#140a06');
      F.layer(1, (c) => {
        const hgt = Math.min(h * (F.name ? 0.58 : 0.66), w * 0.95);
        runeStone(c, w / 2, h * 0.86, hgt, { t: F.t, text: F.name || 'hnefa', paint: smooth(seg(lt, 0.5, 2.5)), glow: smooth(seg(lt, 1.5, 3)) * (0.6 + 0.4 * Math.sin(F.t * 2)) });
        // the name in Latin letters on the grass in front
        if (F.name) {
          const fs = fitSize(c, F.name, (s) => `700 ${s}px ${FONT_TITLE}`, Math.min(h * 0.07, w * 0.1), w * 0.8);
          c.save(); c.globalAlpha = smooth(seg(lt, 2.4, 3.4));
          goldText(c, F.name, w / 2, h * 0.84 - hgt * 1.0 - fs * 0.6, fs, { weight: 700, shine: (lt - 3) / 1.4 });
          c.restore();
        }
        embers(c, w, h, F.t, { n: 30, rise: 0.5, seed: 31, color: '#ffe08a', color2: '#ffb040' });
      });
      vignette(ctx, w, h, 0.65);
    }, { xf: 0.8 }],
    [29.5, (F) => {
      const { ctx, w, h, lt } = F;
      ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#07060a'], [0.7, '#150c08'], [1, '#22100a']]); ctx.fillRect(0, 0, w, h);
      embers(ctx, w, h, F.t, { n: 70, rise: 0.9, seed: 17, life: 5 });
      const top = F.safe.y + F.u * 0.02;
      const fs = Math.min(h * 0.12, w * 0.15);
      bloom(ctx, w / 2, top + fs * 1.1, fs * 3, '#b8662a', 0.25 * smooth(lt / 1.2));
      const kw = Math.min(w * 0.7, fs * 6) * easeInOut(seg(lt, 0.4, 1.6));
      if (kw > 4) knotBand(ctx, w / 2 - kw / 2, w / 2 + kw / 2, top + fs * 1.85, fs * 0.12, '#d9a441', smooth(lt / 1.2), F.t);
      ctx.save(); ctx.globalAlpha = smooth(lt / 1);
      goldText(ctx, F.tr(L('The End', 'Slut')), w / 2, top + fs * 1.1, fs, { shine: (lt - 0.8) / 1.4 });
      ctx.restore();
      // scrolling cast
      const ls = clamp(F.u * 0.034, 14, 52);
      const lines = [
        [F.tr(L('Starring', 'Medverkande')), 'head'],
        [F.name || F.tr(L('The thrall-born champion', 'Det trälfödda kämpen')), 'hero'],
        ...CAST.map((id) => { const a = F.art(id); return [a && !a.fallback && a.name ? F.tr(a.name) : (BOSS[id] ? F.tr(BOSS[id].name) : id[0].toUpperCase() + id.slice(1)), 'name']; }),
        ['', 'gap'],
        [F.tr(L('Ten champions. Four great foes. One legend.', 'Tio kämpar. Fyra stora fiender. En legend.')), 'tag'],
        [F.tr(L('Thank you for playing!', 'Tack för att du spelade!')), 'thanks'],
      ];
      const y0 = h - F.R.bar - ls + (h * 0.55) - lt * (h * 0.13 + ls * 2.2);
      const clipTop = top + fs * 2.2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, clipTop, w, h - clipTop - F.R.bar); ctx.clip();
      lines.forEach(([txt, kind], i) => {
        const y = Math.max(y0 + i * ls * 1.7, kind === 'thanks' ? h * 0.72 : -1e9);
        const fade = Math.min(smooth((y - clipTop) / (ls * 3)), 1);
        if (kind === 'head') softText(ctx, txt.toUpperCase(), w / 2, y, ls * 0.8, { font: FONT_DECO, weight: 400, color: '#e8c070', alpha: fade, letter: ls * 0.2 });
        else if (kind === 'hero') softText(ctx, txt, w / 2, y, ls * 1.25, { font: FONT_TITLE, weight: 700, color: '#ffe8a8', alpha: fade });
        else if (kind === 'tag') softText(ctx, txt, w / 2, y, ls, { font: FONT_DECO, weight: 400, color: '#f0dcb0', alpha: fade });
        else if (kind === 'thanks') softText(ctx, txt, w / 2, y, ls * 1.3, { font: FONT_TITLE, weight: 700, color: '#ffd27a', alpha: fade });
        else if (txt) softText(ctx, txt, w / 2, y, ls, { font: FONT_BODY, weight: 500, color: '#efe3cc', alpha: fade });
      });
      ctx.restore();
      vignette(ctx, w, h, 0.6);
    }, { xf: 1.0 }],
  ],
  subs: [
    sub(0.6, 5.6, L('The last piece falls. Gleipnir binds the wolf once more.', 'Den sista pjäsen faller. Gleipner binder ulven än en gång.'), { italic: true }),
    sub(6.4, 9.6, L('Ragnarök will have to wait.', 'Ragnarök får vänta.'), { italic: true }),
    sub(10.4, 16.6, (R) => R.name
      ? L(`In Valhalla the einherjar raise their horns to ${R.name}, the new champion of the king’s game.`, `I Valhall höjer einhärjarna sina horn för ${R.name}, kungaspelets nya mästare.`)
      : L('In Valhalla the einherjar raise their horns to the new champion of the king’s game.', 'I Valhall höjer einhärjarna sina horn för kungaspelets nya mästare.'), { italic: true }),
    sub(17.4, 22.6, L('Back home, the thrall-born child was welcomed as a legend…', 'Hemma i byn välkomnades trälbarnet som en legend …'), { italic: true }),
    sub(23.4, 29.0, L('…and the saga was carved in stone, for all ages to read.', '… och sagan höggs i sten, för alla tider att läsa.'), { italic: true }),
  ],
  cues: [
    { t: 0.5, sfx: 'boss-hit' }, { t: 1.2, sfx: 'unlock', o: { pitch: 0.7 } }, { t: 3.6, sfx: 'wolf-howl', o: { pitch: 0.7, volume: 0.6 } },
    { t: 6.6, sfx: 'unlock' }, { t: 10.4, sfx: 'cheer' }, { t: 10.8, sfx: 'horn' }, { t: 12.5, sfx: 'confetti' },
    { t: 17.4, sfx: 'cheer' }, { t: 21.2, sfx: 'horn-low' }, { t: 24.0, sfx: 'page' }, { t: 25.2, sfx: 'coin' }, { t: 29.8, sfx: 'horn' },
  ],
});

// ================================================================= DEFEAT (9 s)

const defeat = film({
  dur: 9, music: 'defeat', chars: [], scenes: ['fjord'],
  shots: [
    [0, (F) => {
      const { ctx, w, h, lt } = F;
      const hope = smooth(seg(lt, 4.0, 6.0));
      F.cam(lerp(1.04, 1.12, easeInOut(F.p)), 0.5, 0.6);
      F.scene('fjord', 'night');
      shadeAll(F, 0.25 * (1 - hope), '#04060c');
      F.layer(1, (c) => {
        const hx = w * 0.5;
        F.hero(hx, F.gy, F.portrait ? 1.0 : 1.05, { pose: 'kneel', poseK: 1, mood: hope > 0.5 ? 'think' : 'sad', look: { x: 0, y: lerp(0.8, -0.5, hope) }, board: true, wind: 0.3 }, false, c);
        // the fallen king piece on the ground
        c.save(); c.translate(hx - F.ch * 0.42, F.gy - F.ch * 0.03); c.rotate(-Math.PI / 2 + 0.15);
        kingPiece(c, 0, 0, F.ch * 0.16, 0); c.restore();
        if (hope > 0) bloom(c, hx, F.gy - F.ch * 0.9, F.ch * 1.4, '#ffd9a0', 0.25 * hope);
      });
      F.layer(1.25, (c) => rain(c, w, h, F.t, { n: Math.round(220 * (1 - hope * 0.7)), alpha: 0.3, angle: 0.18, speed: 0.9 }));
      if (hope > 0) godRays(ctx, w * 0.5, -h * 0.05, h * 1.1, F.t, { dir: Math.PI / 2, spread: 0.5, alpha: 0.16 * hope, color: '#ffe8c0', n: 7 });
      grade(ctx, w, h, '#305080', 0.25 * (1 - hope));
      vignette(ctx, w, h, 0.7);
      if (lt > 5.0) bigCard(F, lt - 5.0, { text: F.tr(L('Try again', 'Försök igen')), cy: h * (F.portrait ? 0.22 : 0.24), size: 0.7, rays: false, ray: '#a0c0ff', gold: ['#ffffff', '#e8eef8', '#a8b8d0', '#6a7a90', '#d8e0ee'], sub: F.tr(L('Every defeat is a lesson', 'Varje nederlag är en läxa')) });
    }, { fadeIn: 0.6 }],
  ],
  subs: [
    sub(0.5, 4.4, L('The king has fallen… but no saga ends with a single game.', 'Kungen har fallit … men ingen saga tar slut efter ett enda parti.'), { italic: true }),
    sub(4.7, 8.4, L('Rise, and play again.', 'Res dig och spela igen.'), { italic: true }),
  ],
  cues: [{ t: 0.2, sfx: 'lose' }, { t: 4.2, sfx: 'unlock', o: { pitch: 0.6, volume: 0.6 } }],
});

export const DEFS = {
  intro, 'boss-10': boss10, 'boss-20': boss20, 'boss-30': boss30, 'boss-40': boss40,
  'victory-10': victory10, 'victory-20': victory20, 'victory-30': victory30, ending, defeat,
};
