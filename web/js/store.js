// Persistent settings and progress in localStorage (versioned, validated).
import { START_STATS } from './campaign.js';

const KEY = 'hnefa.v1';

export const ACTIONS = ['up', 'down', 'left', 'right', 'select', 'cancel', 'hint', 'undo', 'view', 'camera', 'pause', 'mute', 'fullscreen', 'help'];
export const DEFAULT_KEYS = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  select: ['Space', 'Enter'], cancel: ['KeyX', 'Delete'], hint: ['KeyH'], undo: ['KeyU', 'Backspace'],
  view: ['KeyV'], camera: ['KeyC'], pause: ['Escape', 'KeyP'], mute: ['KeyM'], fullscreen: ['KeyF'], help: ['F1', 'Slash'],
};

export function defaults(server = {}) {
  return {
    settings: {
      language: server.language && server.language !== 'auto' ? server.language : 'auto',
      name: server.playerName || '',
      difficulty: server.defaultDifficulty || 'normal',
      variant: server.variant || 'copenhagen',
      side: server.side || 'defenders',
      custom: {},              // custom rule overrides (engine CUSTOM_OPTIONS)
      useCustom: false,
      theme: server.theme || 'oak',
      scenario: server.scenario || 'auto',
      mood: 'auto',
      view: server.view || '2d',
      musicVolume: server.musicVolume ?? 0.6,
      sfxVolume: server.sfxVolume ?? 0.8,
      masterVolume: 1,
      muted: false,
      attColor: '', defColor: '', accent: '',
      uiTheme: 'saga',         // saga | parchment | night | high-contrast
      uiScale: 'auto',         // auto | 0.9 | 1 | 1.15 | 1.3 | 1.6
      quality: 'auto',         // auto | low | medium | high
      reducedMotion: false,
      showFps: false,
      showCoords: true,
      showTargets: true,
      animSpeed: 1,
      aiSpeed: server.aiSpeed ?? 1,
      keys: structuredClone(DEFAULT_KEYS),
      skipIntro: !!server.skipIntro,
      bubbles: true,
      films: true,
    },
    progress: {
      unlocked: server.unlockAll ? 40 : Math.max(1, server.startLevel || 1),
      stars: {},             // level -> 1..3
      stats: { ...START_STATS },
      run: null,              // see campaign.newRun
      seenFilms: {},
      introSeen: false,
      quick: { played: 0, won: 0 },
    },
    local: [],               // local top list fallback (when the server has none)
  };
}

export class Store {
  constructor(server) {
    this.def = defaults(server);
    this.data = this.def;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = merge(this.def, JSON.parse(raw));
    } catch { /* private mode or corrupt: defaults */ }
    if (server && server.unlockAll) this.data.progress.unlocked = 40;
    for (const a of ACTIONS) if (!Array.isArray(this.data.settings.keys[a])) this.data.settings.keys[a] = DEFAULT_KEYS[a].slice();
  }
  get settings() { return this.data.settings; }
  get progress() { return this.data.progress; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* quota */ } }
  resetProgress() { this.data.progress = structuredClone(this.def.progress); this.save(); }
  resetSettings() { this.data.settings = structuredClone(this.def.settings); this.save(); }
}

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const out = { ...def };
    if (val && typeof val === 'object') for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
    return out;
  }
  return val === undefined || (def !== null && val !== null && typeof val !== typeof def) ? def : val;
}
