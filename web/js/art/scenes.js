// Registry of the scene art modules and the Stage, which draws a scene with
// its static layer cached in an offscreen canvas (see docs/CONTRACTS.md).
import longship from './scenes/longship.js';
import village from './scenes/village.js';
import raid from './scenes/raid.js';
import camp from './scenes/camp.js';
import iceland from './scenes/iceland.js';
import fjord from './scenes/fjord.js';
import greathall from './scenes/greathall.js';
import valhalla from './scenes/valhalla.js';

export const SCENES = Object.fromEntries(
  [longship, village, raid, camp, iceland, fjord, greathall, valhalla].map((s) => [s.id, s]));
export const SCENE_IDS = Object.keys(SCENES);
export const MOODS = ['day', 'dusk', 'night', 'storm', 'boss', 'ragnarok'];

export class Stage {
  constructor() {
    this.cache = null;
    this.key = '';
    this.scene = SCENES.village;
    this.opts = { mood: 'day', seed: 1, quality: 2 };
    this.fade = 1; // cross-fade from the previous cached image
    this.prev = null;
  }
  set(sceneId, mood = 'day', seed = 1) {
    const sc = SCENES[sceneId] || SCENES.village;
    if (sc === this.scene && mood === this.opts.mood && seed === this.opts.seed) return;
    if (this.cache) { this.prev = this.cache; this.fade = 0; this.fadeAt = performance.now(); this.cache = null; }
    this.scene = sc;
    this.opts = { ...this.opts, mood, seed };
    this.key = '';
  }
  setQuality(q) { if (q !== this.opts.quality) { this.opts = { ...this.opts, quality: q }; this.key = ''; } }
  _ensure(w, h, dpr) {
    // Painted backgrounds are cached at most ~2560x1440 device pixels and
    // scaled up beyond that (4K TVs): drawBack can take a second there.
    const res = Math.min(dpr, 2560 / Math.max(1, w), 1600 / Math.max(1, h));
    const key = `${this.scene.id}|${this.opts.mood}|${this.opts.seed}|${this.opts.quality}|${w}x${h}@${res.toFixed(3)}`;
    if (key === this.key && this.cache) return;
    // While a window is being resized, stretch the old picture and redraw once it settles.
    const now = performance.now();
    const sameScene = this.cache && this.key.split('|').slice(0, 4).join('|') === key.split('|').slice(0, 4).join('|');
    if (sameScene) {
      if (this.pendingKey !== key) { this.pendingKey = key; this.pendingAt = now; return; }
      if (now - this.pendingAt < 250) return;
    }
    this.pendingKey = '';
    this.key = key;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * res)); c.height = Math.max(1, Math.round(h * res));
    const x = c.getContext('2d');
    x.setTransform(res, 0, 0, res, 0, 0);
    x.clearRect(0, 0, w, h);
    try { this.scene.drawBack(x, w, h, this.opts); } catch (e) { console.error('scene', this.scene.id, e); x.fillStyle = '#223'; x.fillRect(0, 0, w, h); }
    this.cache = c;
  }
  /** Draw the background + animated layer. */
  drawBack(ctx, w, h, t, dpr, dt = 0.016) {
    this._ensure(w, h, dpr);
    ctx.drawImage(this.cache, 0, 0, w, h);
    try { this.scene.drawAnim && this.scene.drawAnim(ctx, w, h, t, this.opts); } catch (e) { console.error(e); }
    if (this.prev) {
      this.fade = Math.min(1, (performance.now() - (this.fadeAt || 0)) / 550);
      ctx.globalAlpha = 1 - this.fade;
      ctx.drawImage(this.prev, 0, 0, w, h);
      ctx.globalAlpha = 1;
      if (this.fade >= 1) this.prev = null;
    }
  }
  drawFront(ctx, w, h, t) {
    try { this.scene.drawFront && this.scene.drawFront(ctx, w, h, t, this.opts); } catch (e) { console.error(e); }
  }
}
