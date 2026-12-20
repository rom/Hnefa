// Hnefa! 3D board models: the carved board (slab, top, throne and refuge
// daises) and the figurine pieces (raider, housecarl, king), assembled from
// lathe / extrude / primitive geometry and merged into a few geometries per
// piece kind with per-vertex colour, metalness and roughness, so that every
// kind renders as four InstancedMeshes (body, head, weapon arm, shield arm).
import * as THREE from '../vendor/three/three.module.min.js';
import {
  TAU, shadeHex, mixHex, slotUV, drawBoardTop, heightToNormal, drawSideTexture, canvasTex, MATERIAL_PBR,
} from './board3d-fx.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- geometry helpers

/** Surface of revolution: profile [[r, y]...], optional fold(phi, v) -> dr. */
export function revolve(profile, segs, phi0 = 0, phiLen = TAU, fold = null) {
  const rows = profile.length, cols = segs + 1;
  const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2);
  const idx = [];
  for (let j = 0; j < rows; j++) {
    const [r0, y] = profile[j], v = j / (rows - 1);
    for (let i = 0; i < cols; i++) {
      const u = i / segs, phi = phi0 + u * phiLen;
      const r = Math.max(0, r0 + (fold ? fold(phi, v, u) : 0));
      const k = j * cols + i;
      pos[k * 3] = r * Math.sin(phi); pos[k * 3 + 1] = y; pos[k * 3 + 2] = r * Math.cos(phi);
      uv[k * 2] = u; uv[k * 2 + 1] = 1 - v;
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (Math.abs(phiLen - TAU) < 1e-6) { // weld seam normals
    const n = g.attributes.normal;
    for (let j = 0; j < rows; j++) {
      const a = j * cols, b = j * cols + segs;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}

/** A tapered cylinder between two points. */
function limb(a, b, r0, r1, segs = 10) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, segs, 1, false);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir);
  g.applyQuaternion(q);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

function sphere(r, x, y, z, sx = 1, sy = 1, sz = 1, ws = 12, hs = 8) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  g.scale(sx, sy, sz); g.translate(x, y, z);
  return g;
}

function torus(R, r, x, y, z, rs = 8, ts = 24, rotX = Math.PI / 2) {
  const g = new THREE.TorusGeometry(R, r, rs, ts);
  g.rotateX(rotX); g.translate(x, y, z);
  return g;
}

/** A ring around the segment a-b at fraction t along it. */
function ringOn(a, b, t, R, r, segs) {
  const g = new THREE.TorusGeometry(R, r, 5, segs);
  const dir = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir));
  const p = a.clone().lerp(b, t); g.translate(p.x, p.y, p.z);
  return g;
}

function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }

/** Collects parts with colour / metalness / roughness / atlas slot and merges them. */
class Builder {
  constructor() { this.parts = []; }
  add(geo, color, { metal = 0, rough = 0.7, slot = 7, uvScale = 1, fixed = false } = {}) {
    this.parts.push({ geo, color: new THREE.Color(color), metal, rough, slot, uvScale, fixed });
    return geo;
  }
  /** Merges the parts; parts not marked fixed are scaled by fs about y = y0. */
  build(fs = 1, y0 = 0, ps = 1) {
    for (const p of this.parts) {
      if (p.fixed) { if (ps !== 1) p.geo.scale(ps, ps, ps); continue; }
      if (fs !== 1) { p.geo.translate(0, -y0, 0); p.geo.scale(fs, fs, fs); p.geo.translate(0, y0 * ps, 0); }
    }
    let nv = 0, ni = 0;
    const list = [];
    for (const p of this.parts) {
      let g = p.geo;
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const count = g.attributes.position.count;
      const index = g.index ? Array.from(g.index.array) : Array.from({ length: count }, (_, i) => i);
      list.push({ p, g, count, index });
      nv += count; ni += index.length;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const col = new Float32Array(nv * 3), mr = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    for (const { p, g, count, index } of list) {
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      const [u0, v0, u1, v1] = slotUV(p.slot);
      for (let i = 0; i < count; i++) {
        const k = ov + i;
        pos[k * 3] = P.getX(i); pos[k * 3 + 1] = P.getY(i); pos[k * 3 + 2] = P.getZ(i);
        nor[k * 3] = N.getX(i); nor[k * 3 + 1] = N.getY(i); nor[k * 3 + 2] = N.getZ(i);
        let u = U.getX(i) * p.uvScale, v = U.getY(i) * p.uvScale;
        u -= Math.floor(u); v -= Math.floor(v);
        if (p.slot === 7) { u = 0.5; v = 0.5; }
        uv[k * 2] = u0 + u * (u1 - u0); uv[k * 2 + 1] = v0 + v * (v1 - v0);
        col[k * 3] = p.color.r; col[k * 3 + 1] = p.color.g; col[k * 3 + 2] = p.color.b;
        mr[k * 2] = p.metal; mr[k * 2 + 1] = p.rough;
      }
      for (let i = 0; i < index.length; i++) idx[oi + i] = index[i] + ov;
      ov += count; oi += index.length;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('mr', new THREE.BufferAttribute(mr, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }
}

/** Planar UVs for a disc lying in the XY plane, centred at the origin, radius r. */
function discUV(g, r) {
  const P = g.attributes.position, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) / (2 * r) + 0.5; uv[i * 2 + 1] = P.getY(i) / (2 * r) + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---------------------------------------------------------------- figurines

const SKIN = ['#e3b48f', '#d9a27c', '#c98d68', '#ecc3a0'];
const HAIR = { att: '#6b3a1c', def: '#c79a52', king: '#d8d4cc' };

/**
 * Builds the geometries of one piece kind ('att' | 'def' | 'king') in theme
 * colours. q = quality 0..2. Returns { body, head, weapon, shield, pivots,
 * height, radius }. The figure stands on y = 0, faces +Z.
 */
export function buildFigure(kind, theme, q = 2) {
  const th = theme[kind];
  const S = q >= 2 ? 1 : q === 1 ? 0.75 : 0.55; // segment scale
  const seg = (n) => Math.max(6, Math.round(n * S));
  const king = kind === 'king', att = kind === 'att', def = kind === 'def';
  const body = new Builder(), head = new Builder(), weapon = new Builder(), shield = new Builder();
  const skin = SKIN[king ? 3 : att ? 1 : 0];
  const leather = '#4a3020', darkLeather = '#2e1e14';
  const plinthCol = shadeHex(mixHex(th.body, theme.board ? theme.board.base : th.body, 0.25), -0.18);
  const metal = th.metal, gold = king ? th.crown : mixHex(th.metal, '#c9a04a', 0.6);

  // ---- plinth: a turned base with a coloured team band
  const R0 = 0.335;
  body.add(revolve([[0, 0], [R0, 0], [R0 + 0.006, 0.008], [R0 + 0.004, 0.022], [R0 - 0.006, 0.03], [R0 - 0.01, 0.034]], seg(40)), plinthCol, { rough: 0.55, fixed: true });
  body.add(revolve([[R0 - 0.012, 0.032], [R0 - 0.006, 0.038], [R0 - 0.006, 0.054], [R0 - 0.014, 0.06]], seg(40)), th.trim, { rough: 0.45, metal: 0.1, fixed: true, slot: 4, uvScale: 1 });
  body.add(revolve([[R0 - 0.016, 0.058], [R0 - 0.03, 0.068], [0.24, 0.072], [0, 0.074]], seg(40)), shadeHex(plinthCol, 0.08), { rough: 0.6, fixed: true });
  // little runes/notches around the band are suggested by a ring of studs
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    body.add(sphere(0.006, Math.sin(a) * (R0 - 0.004), 0.046, Math.cos(a) * (R0 - 0.004), 1, 1, 1, 5, 4), gold, { metal: 0.9, rough: 0.3, fixed: true });
  }

  // ---- legs: shoes, trousers, leg wraps (winingas)
  const trousers = att ? '#4b3d30' : def ? '#5d5242' : shadeHex(th.cloth, -0.25);
  const wraps = att ? '#8b7a5c' : def ? mixHex(th.trim, '#b8a888', 0.5) : mixHex(th.trim, '#e8d8b0', 0.3);
  for (const sx of [-1, 1]) {
    body.add(sphere(0.04, sx * 0.055, 0.088, 0.022, 0.85, 0.6, 1.4, seg(10), seg(6)), darkLeather, { rough: 0.6 });
    body.add(revolve([[0.034, 0.09], [0.04, 0.12], [0.043, 0.2], [0.048, 0.25], [0.05, 0.29]], seg(10), 0, TAU), trousers, { slot: 0, uvScale: 2 }).translate(sx * 0.055, 0, 0);
    for (let k = 0; k < 5; k++) body.add(torus(0.042 + k * 0.0012, 0.0055, sx * 0.055, 0.11 + k * 0.022, 0, 4, seg(12)), wraps, { rough: 0.85 });
  }

  // ---- tunic skirt with folds and a woven hem band
  const skirtBot = king ? 0.11 : 0.2;
  const tunicCol = th.body;
  body.add(revolve([[king ? 0.17 : 0.142, skirtBot], [king ? 0.155 : 0.132, skirtBot + 0.06], [0.118, 0.34], [0.108, 0.41]], seg(28), 0, TAU,
    (phi, v) => (1 - v) * 0.009 * Math.sin(phi * 9)), tunicCol, { slot: 0, uvScale: 3, rough: 0.8 });
  body.add(revolve([[(king ? 0.172 : 0.145), skirtBot - 0.004], [(king ? 0.174 : 0.147), skirtBot + 0.024]], seg(28), 0, TAU,
    (phi) => 0.009 * Math.sin(phi * 9)), th.trim, { slot: 4, uvScale: 1, rough: 0.6 });

  // ---- torso
  const torso = revolve([[0.108, 0.38], [0.122, 0.44], [0.13, 0.5], [0.12, 0.535], [0.085, 0.56], [0.04, 0.575], [0.03, 0.59]], seg(24));
  torso.scale(1.2, 1, 0.88);
  body.add(torso, tunicCol, { slot: 0, uvScale: 3, rough: 0.8 });
  // tablet-woven neck trim
  body.add(torus(0.05, 0.012, 0, 0.565, 0, 5, seg(18)), th.trim, { slot: 4 });
  if (def) {
    // mail byrnie over the torso, down to the hips, short sleeves
    const mail = revolve([[0.152, 0.27], [0.14, 0.32], [0.126, 0.4], [0.135, 0.46], [0.138, 0.505], [0.125, 0.54], [0.09, 0.565]], seg(26), 0, TAU,
      (phi, v) => (v > 0.5 ? 0 : 0.004 * Math.sin(phi * 14)));
    mail.scale(1.2, 1, 0.9);
    body.add(mail, metal, { metal: 0.85, rough: 0.55, slot: 0, uvScale: 6 });
    body.add(revolve([[0.154, 0.266], [0.156, 0.28]], seg(26)).scale(1.2, 1, 0.9), shadeHex(metal, -0.25), { metal: 0.8, rough: 0.4 });
  }
  if (att) {
    // fur mantle across the shoulders
    const fur = torus(0.085, 0.034, 0, 0.545, -0.005, seg(8), seg(22));
    fur.scale(1.25, 0.8, 1.0);
    body.add(fur, '#6e5a46', { slot: 5, uvScale: 1, rough: 0.95 });
  }
  if (king) {
    // ermine-like fur collar and a gold neck ring
    const fur = torus(0.095, 0.04, 0, 0.55, -0.01, seg(8), seg(24));
    fur.scale(1.25, 0.8, 1.0);
    body.add(fur, '#efe9dd', { slot: 5, rough: 0.95 });
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.5 + (i - 3) * 0.45;
      body.add(sphere(0.008, Math.sin(a) * 0.118 * 1.25, 0.548, Math.cos(a) * 0.118, 1, 1.6, 1, 5, 4), '#1a1a1a', { rough: 0.6 });
    }
  }
  // belt with buckle, pouch and seax
  body.add(torus(0.112, 0.012, 0, 0.405, 0, 5, seg(26)).scale(1.18, 1, 0.9), leather, { rough: 0.55 });
  body.add(box(0.034, 0.03, 0.012, 0, 0.405, 0.106), gold, { metal: 0.9, rough: 0.3 });
  body.add(sphere(0.024, -0.09, 0.37, 0.07, 1, 1.2, 0.7, seg(8), seg(6)), leather, { rough: 0.7 });
  if (!king) {
    const seax = box(0.016, 0.11, 0.01, 0.1, 0.38, 0.075); seax.rotateZ(0); body.add(seax, darkLeather, { rough: 0.5 });
    body.add(box(0.012, 0.035, 0.012, 0.1, 0.45, 0.075), '#7a5a3a', { slot: 6 });
  }

  // ---- cloak: folded wool hanging from the shoulders at the back
  const cloakLen = king ? 0.085 : att ? 0.16 : 0.22;
  const cloakCol = th.cloth;
  const cloak = revolve([[0.105, 0.56], [0.145, 0.5], [0.165, 0.42], [king ? 0.2 : 0.175, 0.3], [king ? 0.225 : 0.19, cloakLen]], seg(30),
    Math.PI * 0.5 - 0.15, Math.PI + 0.3, (phi, v) => v * 0.014 * Math.sin(phi * 11) + v * v * 0.01);
  cloak.scale(1.18, 1, 1);
  body.add(cloak, cloakCol, { slot: 0, uvScale: 3, rough: 0.85 });
  if (king) {
    body.add(revolve([[0.228, cloakLen - 0.004], [0.229, cloakLen + 0.022]], seg(30), Math.PI * 0.5 - 0.15, Math.PI + 0.3,
      (phi) => 0.014 * Math.sin(phi * 11) + 0.01).scale(1.18, 1, 1), th.trim, { slot: 4, metal: 0.3, rough: 0.4 });
  }
  // ring-pin / tortoise brooch at the right shoulder
  body.add(torus(0.022, 0.005, 0.11, 0.53, 0.07, 5, seg(14), 0.3), gold, { metal: 0.95, rough: 0.25 });
  body.add(limb(V3(0.09, 0.56, 0.075), V3(0.13, 0.5, 0.07), 0.003, 0.003, 5), gold, { metal: 0.95, rough: 0.25 });

  // ---- head (pivot at the neck)
  const hy = 0.638;
  head.add(limb(V3(0, 0.56, 0), V3(0, 0.62, 0.005), 0.034, 0.03, seg(10)), skin, { rough: 0.6 });
  head.add(sphere(0.06, 0, hy, 0.004, 0.95, 1.06, 1, seg(18), seg(14)), skin, { rough: 0.55 });
  head.add(sphere(0.011, 0, hy - 0.008, 0.06, 0.85, 1.3, 1.1, 8, 6), shadeHex(skin, -0.04), { rough: 0.55 }); // nose
  for (const sx of [-1, 1]) {
    head.add(sphere(0.0095, sx * 0.022, hy + 0.006, 0.05, 1, 0.75, 0.6, 8, 6), '#f6f1e8', { rough: 0.25 }); // eye white
    head.add(sphere(0.0058, sx * 0.022, hy + 0.006, 0.0545, 1, 1, 0.5, 8, 6), att ? '#4a321c' : king ? '#3b6a9a' : '#2f5f8f', { rough: 0.15 }); // iris
    head.add(sphere(0.0022, sx * 0.0205, hy + 0.0075, 0.0575, 1, 1, 0.5, 4, 3), '#ffffff', { rough: 0.05 }); // catch light
    const brow = box(0.024, 0.0055, 0.008, 0, 0, 0); brow.rotateZ(sx * (att ? -0.28 : 0.12)); brow.translate(sx * 0.023, hy + 0.019, 0.053);
    head.add(brow, king ? '#cfcac0' : HAIR[kind], { rough: 0.9 });
    head.add(sphere(0.012, sx * 0.058, hy - 0.002, 0.0, 0.5, 1, 0.8, 6, 5), skin, { rough: 0.6 }); // ears
    head.add(sphere(0.012, sx * 0.034, hy - 0.014, 0.046, 1, 0.8, 0.6, 6, 5), mixHex(skin, '#e07a6a', 0.25), { rough: 0.6 }); // cheeks
  }
  // beard and moustache (below the nose, the cheeks stay free)
  const beardCol = king ? '#e6e1d8' : HAIR[kind];
  const beardLen = king ? 0.135 : att ? 0.1 : 0.075;
  const beard = revolve([[0.054, hy - 0.016], [0.062, hy - 0.036], [0.06, hy - 0.062], [0.044, hy - beardLen * 0.82], [0.012, hy - beardLen]], seg(18),
    -1.45, 2.9, (phi, v) => 0.0045 * Math.sin(phi * 22) * v - Math.max(0, 0.6 - Math.abs(phi)) * 0.012 * (1 - v) * (1 - v));
  beard.translate(0, 0, 0.004);
  head.add(beard, beardCol, { slot: 5, rough: 0.9 });
  head.add(sphere(0.012, 0, hy - 0.032, 0.054, 1.1, 0.55, 0.6, 8, 5), mixHex(skin, '#a04a3a', 0.4), { rough: 0.5 }); // lips
  for (const sx of [-1, 1]) head.add(limb(V3(sx * 0.004, hy - 0.022, 0.063), V3(sx * 0.03, hy - 0.036, 0.054), 0.0075, 0.004, 6), beardCol, { slot: 5, rough: 0.9 });
  if (king) { // forked beard braids with gold beads
    for (const sx of [-1, 1]) {
      head.add(limb(V3(sx * 0.014, hy - beardLen + 0.01, 0.03), V3(sx * 0.02, hy - beardLen - 0.05, 0.03), 0.012, 0.006, 6), beardCol, { slot: 5, rough: 0.9 });
      head.add(sphere(0.008, sx * 0.019, hy - beardLen - 0.03, 0.03, 1, 1.2, 1, 6, 5), gold, { metal: 0.95, rough: 0.25 });
    }
  } else if (att) {
    head.add(limb(V3(0, hy - beardLen + 0.005, 0.04), V3(0, hy - beardLen - 0.04, 0.035), 0.01, 0.006, 6), beardCol, { slot: 5, rough: 0.9 });
    head.add(sphere(0.007, 0, hy - beardLen - 0.02, 0.037, 1, 1.3, 1, 6, 5), '#b9bec4', { metal: 0.9, rough: 0.3 });
  }
  // hair at the back of the head (long hair for king and raiders)
  const hairLen = king ? 0.13 : att ? 0.1 : 0.04;
  head.add(revolve([[0.064, hy + 0.02], [0.068, hy - 0.02], [0.062, hy - hairLen * 0.6], [0.05, hy - hairLen]], seg(16),
    Math.PI * 0.5 + 0.1, Math.PI - 0.2, (phi, v) => 0.004 * Math.sin(phi * 18)), HAIR[kind], { slot: 5, rough: 0.9 });

  if (att) {
    // conical spangenhelm with nasal guard and brow band
    head.add(revolve([[0.068, hy + 0.024], [0.067, hy + 0.05], [0.056, hy + 0.088], [0.032, hy + 0.118], [0.008, hy + 0.136], [0, hy + 0.138]], seg(20)), metal, { metal: 0.9, rough: 0.35 });
    head.add(torus(0.069, 0.0065, 0, hy + 0.027, 0, 5, seg(22)), mixHex(metal, '#b07840', 0.5), { metal: 0.9, rough: 0.35 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const strip = limb(V3(Math.sin(a) * 0.069, hy + 0.03, Math.cos(a) * 0.069), V3(Math.sin(a) * 0.012, hy + 0.134, Math.cos(a) * 0.012), 0.006, 0.004, 4);
      head.add(strip, mixHex(metal, '#b07840', 0.5), { metal: 0.9, rough: 0.35 });
    }
    head.add(box(0.011, 0.04, 0.008, 0, hy + 0.008, 0.066), metal, { metal: 0.9, rough: 0.35 });
  } else if (def) {
    // rounded helmet with spectacle guard and mail aventail
    head.add(revolve([[0.07, hy + 0.022], [0.07, hy + 0.05], [0.058, hy + 0.088], [0.034, hy + 0.112], [0, hy + 0.12]], seg(20)), metal, { metal: 0.9, rough: 0.3 });
    head.add(torus(0.071, 0.006, 0, hy + 0.025, 0, 5, seg(22)), shadeHex(metal, -0.25), { metal: 0.9, rough: 0.35 });
    head.add(sphere(0.012, 0, hy + 0.12, 0, 1, 0.8, 1, 8, 6), shadeHex(metal, -0.15), { metal: 0.9, rough: 0.3 });
    for (const sx of [-1, 1]) head.add(torus(0.017, 0.0038, sx * 0.022, hy + 0.009, 0.058, 4, seg(12), 0), shadeHex(metal, -0.1), { metal: 0.9, rough: 0.35 });
    head.add(box(0.009, 0.03, 0.008, 0, hy + 0.012, 0.067), metal, { metal: 0.9, rough: 0.35 });
    head.add(revolve([[0.072, hy + 0.024], [0.078, hy - 0.02], [0.086, hy - 0.055]], seg(20), Math.PI * 0.5 - 0.5, Math.PI + 1.0,
      (phi, v) => 0.002 * Math.sin(phi * 30)), metal, { metal: 0.85, rough: 0.6, slot: 0, uvScale: 6 });
  } else {
    // king: hair on top and a golden crown/circlet with points and gems
    head.add(sphere(0.064, 0, hy + 0.012, 0, 1, 0.9, 1, seg(18), seg(10)), HAIR.king, { slot: 5, rough: 0.9 });
    head.add(revolve([[0.07, hy + 0.025], [0.071, hy + 0.05]], seg(24)), th.crown, { metal: 1, rough: 0.22 });
    const pts = 8;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * TAU;
      const g = new THREE.ConeGeometry(0.014, 0.04, 4); g.translate(Math.sin(a) * 0.07, hy + 0.068, Math.cos(a) * 0.07);
      head.add(g, th.crown, { metal: 1, rough: 0.22 });
      head.add(sphere(0.0065, Math.sin(a) * 0.072, hy + 0.088, Math.cos(a) * 0.072, 1, 1, 1, 6, 5), th.crown, { metal: 1, rough: 0.2 });
      head.add(sphere(0.007, Math.sin(a + Math.PI / pts) * 0.0725, hy + 0.0375, Math.cos(a + Math.PI / pts) * 0.0725, 1, 1, 0.6, 6, 5),
        i % 2 ? '#b31b2b' : '#1f5fb8', { metal: 0.2, rough: 0.1 });
    }
  }

  // ---- weapon arm (pivot at the right shoulder)
  const sh = V3(0.14, 0.53, 0);
  const elbow = V3(0.17, 0.43, 0.03), hand = V3(0.165, 0.37, 0.1);
  const sleeve = def ? metal : tunicCol;
  weapon.add(sphere(0.043, sh.x, sh.y, sh.z, 1, 1, 1, seg(10), seg(8)), sleeve, def ? { metal: 0.85, rough: 0.55 } : { slot: 0, rough: 0.8 });
  weapon.add(limb(sh, elbow, 0.04, 0.034, seg(10)), sleeve, def ? { metal: 0.85, rough: 0.55, slot: 0, uvScale: 4 } : { slot: 0, rough: 0.8 });
  weapon.add(limb(elbow, hand, 0.032, 0.026, seg(10)), def ? tunicCol : tunicCol, { slot: 0, rough: 0.8 });
  weapon.add(ringOn(elbow, hand, 0.62, 0.031, 0.006, seg(14)), king ? th.crown : '#c8ccd2', { metal: 1, rough: 0.25 }); // arm ring
  weapon.add(sphere(0.027, hand.x, hand.y, hand.z, 1, 1.1, 1, seg(10), seg(8)), skin, { rough: 0.6 });
  let wTop = 0;
  if (att) {
    // Dane axe: long haft and a bearded axe head
    const h0 = V3(hand.x, 0.09, hand.z + 0.02), h1 = V3(hand.x, 0.88, hand.z - 0.02);
    weapon.add(limb(h0, h1, 0.011, 0.01, seg(8)), '#8a6440', { slot: 6, uvScale: 1, rough: 0.6 });
    const s = new THREE.Shape();
    s.moveTo(0, 0.02); s.lineTo(0.03, 0.022); s.quadraticCurveTo(0.06, 0.03, 0.1, 0.055);
    s.quadraticCurveTo(0.118, 0.0, 0.1, -0.09); s.quadraticCurveTo(0.065, -0.05, 0.04, -0.03);
    s.quadraticCurveTo(0.025, -0.008, 0, -0.012); s.lineTo(0, 0.02);
    const ax = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: seg(10) });
    ax.translate(0, 0, -0.005); ax.rotateY(-Math.PI / 2 + 0.25); ax.translate(h1.x, h1.y - 0.06, h1.z);
    weapon.add(ax, metal, { metal: 0.95, rough: 0.28 });
    weapon.add(limb(V3(h1.x, h1.y - 0.09, h1.z), V3(h1.x, h1.y - 0.03, h1.z), 0.016, 0.016, 6), shadeHex(metal, -0.3), { metal: 0.9, rough: 0.4 });
    wTop = h1.y;
  } else if (def) {
    // spear with a leaf blade and a socket
    const h0 = V3(hand.x, 0.08, hand.z + 0.015), h1 = V3(hand.x, 0.98, hand.z - 0.015);
    weapon.add(limb(h0, h1, 0.009, 0.009, seg(8)), '#9a7a52', { slot: 6, rough: 0.6 });
    const blade = revolve([[0.012, 0], [0.022, 0.03], [0.026, 0.06], [0.016, 0.1], [0, 0.14]], seg(10));
    blade.scale(1, 1, 0.3); blade.translate(h1.x, h1.y - 0.005, h1.z);
    weapon.add(blade, metal, { metal: 0.95, rough: 0.25 });
    weapon.add(limb(V3(h1.x, h1.y - 0.04, h1.z), V3(h1.x, h1.y + 0.005, h1.z), 0.013, 0.012, 6), shadeHex(metal, -0.3), { metal: 0.9, rough: 0.4 });
    wTop = h1.y + 0.14;
  } else {
    // king: a pattern-welded sword held up and forward
    const g0 = V3(hand.x, hand.y + 0.005, hand.z);
    const dir = V3(0.02, 1, 0.35).normalize();
    const tip = g0.clone().add(dir.clone().multiplyScalar(0.4));
    weapon.add(limb(g0.clone().add(dir.clone().multiplyScalar(-0.05)), g0.clone().add(dir.clone().multiplyScalar(0.03)), 0.011, 0.011, 6), darkLeather, { rough: 0.6 });
    weapon.add(sphere(0.02, ...g0.clone().add(dir.clone().multiplyScalar(-0.065)).toArray(), 1.3, 0.9, 0.8, 8, 6), th.crown, { metal: 1, rough: 0.2 });
    const guard = box(0.1, 0.014, 0.022, 0, 0, 0);
    guard.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir));
    const gp = g0.clone().add(dir.clone().multiplyScalar(0.04)); guard.translate(gp.x, gp.y, gp.z);
    weapon.add(guard, th.crown, { metal: 1, rough: 0.22 });
    const bl = new THREE.CylinderGeometry(0.004, 0.022, 0.34, 4, 1); bl.scale(1, 1, 0.25);
    bl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir));
    const bp = g0.clone().add(dir.clone().multiplyScalar(0.05 + 0.17)); bl.translate(bp.x, bp.y, bp.z);
    weapon.add(bl, '#dfe6ee', { metal: 1, rough: 0.15 });
    wTop = tip.y;
  }

  // ---- shield arm (pivot at the left shoulder)
  const shL = V3(-0.14, 0.53, 0);
  const elL = V3(-0.165, 0.44, 0.06), handL = V3(-0.13, 0.41, 0.11);
  shield.add(sphere(0.043, shL.x, shL.y, shL.z, 1, 1, 1, seg(10), seg(8)), sleeve, def ? { metal: 0.85, rough: 0.55 } : { slot: 0, rough: 0.8 });
  shield.add(limb(shL, elL, 0.04, 0.034, seg(10)), sleeve, def ? { metal: 0.85, rough: 0.55 } : { slot: 0, rough: 0.8 });
  shield.add(limb(elL, handL, 0.032, 0.027, seg(10)), tunicCol, { slot: 0, rough: 0.8 });
  const SR = king ? 0.16 : def ? 0.165 : 0.155;
  const sg = [];
  // front: slightly domed painted disc
  const front = new THREE.CircleGeometry(SR, seg(36), 0, TAU);
  const fp = front.attributes.position;
  for (let i = 0; i < fp.count; i++) { const r = Math.hypot(fp.getX(i), fp.getY(i)) / SR; fp.setZ(i, 0.018 * (1 - r * r)); }
  discUV(front, SR); front.computeVertexNormals();
  sg.push([front, '#ffffff', { slot: king ? 3 : def ? 2 : 1, rough: 0.55 }]);
  const back = new THREE.CircleGeometry(SR, seg(30)); back.rotateY(Math.PI); back.translate(0, 0, -0.01);
  sg.push([back, '#6a5034', { slot: 6, rough: 0.8 }]);
  const edge = new THREE.CylinderGeometry(SR, SR, 0.012, seg(36), 1, true); edge.rotateX(Math.PI / 2); edge.translate(0, 0, -0.004);
  sg.push([edge, '#4a3626', { rough: 0.6 }]);
  sg.push([torus(SR, 0.008, 0, 0, -0.002, 5, seg(40), 0), king ? th.crown : '#5a4030', king ? { metal: 1, rough: 0.25 } : { rough: 0.55 }]);
  const boss = revolve([[0.044, 0.0], [0.042, 0.006], [0.032, 0.012], [0.03, 0.03], [0.018, 0.046], [0, 0.05]], seg(16));
  boss.rotateX(Math.PI / 2); boss.translate(0, 0, 0.012);
  sg.push([boss, king ? th.crown : metal, { metal: 0.95, rough: 0.25 }]);
  for (let i = 0; i < 6; i++) { // rim clamps
    const a = (i / 6) * TAU + 0.3;
    sg.push([box(0.012, 0.02, 0.02, Math.cos(a) * SR, Math.sin(a) * SR, 0).rotateZ(0), shadeHex(metal, -0.2), { metal: 0.9, rough: 0.4 }]);
  }
  const shieldM = new THREE.Matrix4().compose(V3(-0.17, 0.41, 0.15),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, -0.62, 0.05, 'YXZ')), V3(1, 1, 1));
  for (const [g, c, o] of sg) { g.applyMatrix4(shieldM); shield.add(g, c, o); }

  // the figure is scaled up on its turned base (the base keeps its own size)
  const fs = king ? 1.62 : 1.36, ps = king ? 1.12 : 1, y0 = 0.072;
  const parts = { body: body.build(fs, y0, ps), head: head.build(fs, y0, ps), weapon: weapon.build(fs, y0, ps), shield: shield.build(fs, y0, ps) };
  const tp = (v) => V3(v.x * fs, (v.y - y0) * fs + y0 * ps, v.z * fs);
  return {
    ...parts,
    pivots: { head: tp(V3(0, 0.575, 0)), weapon: tp(sh), shield: tp(shL) },
    height: tp(V3(0, Math.max(0.76, wTop), 0)).y, headY: tp(V3(0, hy + 0.12, 0)).y, radius: R0 * ps,
  };
}

/** Injects per-vertex metalness/roughness and per-instance effects into a standard material. */
export function figureMaterial(atlas, uniforms) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 mr;\nattribute vec4 iFx;\nvarying vec2 vMR;\nvarying vec4 vFx;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = mr; vFx = iFx;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMR;\nvarying vec4 vFx;\nuniform vec3 uGlow;\nuniform vec3 uFlash;\nuniform vec3 uRim;\nuniform vec3 uDark;\n' + DITHER)
      .replace('void main() {', 'void main() {\n  if (vFx.y > 0.004 && dither4(gl_FragCoord.xy) < vFx.y) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, uDark, vFx.w * 0.8);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vMR.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vMR.x;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(abs(dot(normal, vd)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += uRim * fr * (1.0 - vFx.w) + uGlow * vFx.x * (0.12 + fr * 1.1) + uFlash * vFx.z; }`);
  };
  m.customProgramCacheKey = () => 'hnefa-figure';
  return m;
}

const DITHER = `float dither4(vec2 p){ vec2 q = mod(floor(p), 4.0); int i = int(q.x) + int(q.y) * 4;
  float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[i] + 0.5) / 16.0; }`;

/** Shadow depth material honouring the per-instance dither fade. */
export function figureDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 iFx;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = iFx.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;\n' + DITHER)
      .replace('void main() {', 'void main() {\n  if (vFade > 0.004 && dither4(gl_FragCoord.xy) < vFade) discard;');
  };
  m.customProgramCacheKey = () => 'hnefa-figure-depth';
  return m;
}

// ---------------------------------------------------------------- board

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** World-space planar UVs on the board top for any geometry (x, z). */
function boardUV(g, total) {
  const P = g.attributes.position, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) / total + 0.5; uv[i * 2 + 1] = 0.5 - P.getZ(i) / total; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Border width (in squares) for a board of size n. */
export const borderOf = (n) => Math.max(0.78, n * 0.072);
export const DAIS = 0.045; // height of the throne and refuge daises

/**
 * Builds the board group. geo: { n, throne, corners, escape }.
 * Returns { group, total, thickness, heightAt(i), dispose() }.
 */
export function buildBoard(geo, theme, q = 2, renderer = null) {
  const n = geo.n, B = borderOf(n), total = n + 2 * B, T = 0.32 + n * 0.012;
  const pbr = MATERIAL_PBR[theme.material] || MATERIAL_PBR.wood;
  const group = new THREE.Group();
  const disposables = [];
  const S = q >= 2 ? 2048 : q === 1 ? 2048 : 1024;
  const top = drawBoardTop({ ...geo, B }, theme, S);
  const aniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const map = canvasTex(top.color, true, false, aniso);
  const nmap = canvasTex(heightToNormal(top.height, 2.2, q >= 2 ? 2048 : 1024), false, false, aniso);
  disposables.push(map, nmap);
  const matOpts = {
    map, normalMap: nmap, normalScale: new THREE.Vector2(pbr.normal, pbr.normal),
    roughness: pbr.roughness, metalness: pbr.metalness, clearcoat: pbr.clearcoat, clearcoatRoughness: pbr.clearcoatRoughness,
  };
  if (pbr.emissive) { matOpts.emissive = new THREE.Color('#ffffff'); matOpts.emissiveMap = map; matOpts.emissiveIntensity = pbr.emissive; }
  matOpts.color = new THREE.Color(1, 1, 1).multiplyScalar({ ice: 0.78, amber: 0.86, ivory: 0.92 }[theme.material] || 1);
  matOpts.envMapIntensity = theme.material === 'iron' ? 0.9 : 0.45;
  const topMat = new THREE.MeshPhysicalMaterial(matOpts);
  disposables.push(topMat);

  // top surface (rounded square, planar UVs)
  const r = 0.16;
  const topGeo = new THREE.ShapeGeometry(roundedRect(total, total, r), 6);
  topGeo.rotateX(-Math.PI / 2);
  boardUV(topGeo, total);
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // slab with bevelled edges and a carved side band
  const side = drawSideTexture(theme, 512);
  const sMap = canvasTex(side.color, true, true, aniso), sN = canvasTex(heightToNormal(side.height, 3), false, true, aniso);
  sMap.wrapS = sN.wrapS = THREE.MirroredRepeatWrapping; // hides seams of non-tiling materials
  const sideMat = new THREE.MeshPhysicalMaterial({
    map: sMap, normalMap: sN, normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: Math.min(0.9, pbr.roughness + 0.05), metalness: pbr.metalness, clearcoat: pbr.clearcoat * 0.6, clearcoatRoughness: 0.5,
  });
  disposables.push(sMap, sN, sideMat);
  const bev = 0.07;
  const slab = new THREE.ExtrudeGeometry(roundedRect(total, total, r), { depth: T, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: q >= 1 ? 4 : 2, curveSegments: 6 });
  slab.rotateX(-Math.PI / 2); slab.translate(0, -T - bev - 0.001, 0);
  const slabMesh = new THREE.Mesh(slab, [topMat, sideMat]);
  // the caps of the extrusion (group 0) get board UVs, the sides keep theirs
  boardUV(slab, total);
  // side walls: u runs along the rim (2 units per texture), v up the side
  const uvA = slab.attributes.uv, PA = slab.attributes.position, NA = slab.attributes.normal;
  const yMin = -T - 2 * bev - 0.001, yH = T + 2 * bev;
  for (const gr of slab.groups) {
    if (gr.materialIndex !== 1) continue;
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      const along = Math.abs(NA.getX(i)) > Math.abs(NA.getZ(i)) ? PA.getZ(i) : PA.getX(i);
      uvA.setXY(i, along / 2, (PA.getY(i) - yMin) / yH);
    }
  }
  slabMesh.castShadow = true; slabMesh.receiveShadow = true;
  group.add(slabMesh);

  // a darker stepped foot under the board
  const footMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(shadeHex(theme.board.edge, -0.35)), roughness: 0.8, metalness: pbr.metalness * 0.5 });
  disposables.push(footMat);
  const foot = new THREE.ExtrudeGeometry(roundedRect(total - 0.5, total - 0.5, 0.3), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 2, curveSegments: 4 });
  foot.rotateX(-Math.PI / 2); foot.translate(0, -T - 2 * bev - 0.15, 0);
  const footMesh = new THREE.Mesh(foot, footMat);
  footMesh.castShadow = true;
  group.add(footMesh);

  // raised daises: throne and corner refuges, carrying the board texture on top
  const off = (n - 1) / 2;
  const sqPos = (i) => [(i % n) - off, Math.floor(i / n) - off];
  const daisList = [];
  if (geo.throne >= 0) daisList.push({ i: geo.throne, kind: 'throne' });
  for (const c of geo.corners || []) daisList.push({ i: c, kind: 'corner' });
  const metalMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.board.accent), metalness: 0.95, roughness: 0.3 });
  disposables.push(metalMat);
  for (const d of daisList) {
    const [x, z] = sqPos(d.i);
    const g = new THREE.ExtrudeGeometry(roundedRect(0.9, 0.9, 0.06), { depth: DAIS - 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.02, bevelSegments: 2, curveSegments: 3 });
    g.rotateX(-Math.PI / 2); g.translate(x, 0.0, z);
    boardUV(g, total);
    const m = new THREE.Mesh(g, topMat);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    if (d.kind === 'corner') {
      // metal shield rim and boss of the refuge emblem
      const rim = new THREE.TorusGeometry(0.42 * 0.9 * 0.95, 0.018, 6, 40); rim.rotateX(Math.PI / 2); rim.translate(x, DAIS + 0.004, z);
      const boss = new THREE.SphereGeometry(0.1, 20, 10, 0, TAU, 0, Math.PI / 2); boss.scale(1, 0.55, 1); boss.translate(x, DAIS, z);
      for (const gg of [rim, boss]) { const mm = new THREE.Mesh(gg, metalMat); mm.castShadow = true; mm.receiveShadow = true; group.add(mm); }
    } else {
      // throne: four tiny posts at the corners of the dais
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const p = new THREE.CylinderGeometry(0.03, 0.035, 0.05, 10); p.translate(x + dx * 0.4, DAIS + 0.025, z + dz * 0.4);
        const k = new THREE.SphereGeometry(0.03, 10, 8); k.translate(x + dx * 0.4, DAIS + 0.058, z + dz * 0.4);
        for (const gg of [p, k]) { const mm = new THREE.Mesh(gg, metalMat); mm.castShadow = true; group.add(mm); }
      }
    }
  }
  const daisSet = new Set(daisList.map((d) => d.i));
  group.traverse((o) => { if (o.geometry && !disposables.includes(o.geometry)) disposables.push(o.geometry); });
  return {
    group, total, thickness: T + 2 * bev + 0.15, border: B,
    heightAt: (i) => (daisSet.has(i) ? DAIS : 0),
    dispose() { for (const d of disposables) d.dispose(); },
  };
}
