// Board and piece themes (see docs/CONTRACTS.md, "Themes"). Players can also
// override the attacker, defender and accent colours in the settings.

export const THEMES = {
  oak: {
    id: 'oak', name: { en: 'Oak & Bone', sv: 'Ek och ben' }, material: 'wood',
    board: { base: '#6b4526', light: '#a87a4c', dark: '#8a5e36', line: '#3a2414', throne: '#c9a25a', corner: '#b8863e', edge: '#4a2e18', accent: '#e8c27a', carve: '#2a180c' },
    att: { body: '#3a2a22', trim: '#8c2f23', cloth: '#5a2018', shield: '#a3392b', metal: '#8d9298' },
    def: { body: '#efe3c8', trim: '#2f5d8c', cloth: '#d8c9a3', shield: '#3c6ea3', metal: '#c4c8cc' },
    king: { body: '#f6ecd4', trim: '#c9a227', cloth: '#7a1f2b', shield: '#d4af37', metal: '#e6d08a', crown: '#f2c94c' },
    ui: { accent: '#e8b04a', panel: 'rgba(28,18,10,0.82)', ink: '#f6ead2' },
  },
  runestone: {
    id: 'runestone', name: { en: 'Rune Stone', sv: 'Runsten' }, material: 'stone',
    board: { base: '#5d6266', light: '#8b9196', dark: '#73797e', line: '#2e3134', throne: '#b0483a', corner: '#a0402f', edge: '#3c4044', accent: '#d65a43', carve: '#a8382a' },
    att: { body: '#2c2f33', trim: '#b0483a', cloth: '#3d2b2b', shield: '#8f2f24', metal: '#7b8288' },
    def: { body: '#dad6cc', trim: '#3f6f5a', cloth: '#b8b2a4', shield: '#4f7d64', metal: '#c9cdd1' },
    king: { body: '#ece7dc', trim: '#c79a3a', cloth: '#2f4e7a', shield: '#c79a3a', metal: '#e0cc8e', crown: '#efc75e' },
    ui: { accent: '#d65a43', panel: 'rgba(22,24,27,0.84)', ink: '#ecebe6' },
  },
  ivory: {
    id: 'ivory', name: { en: 'Walrus Ivory & Jet', sv: 'Valrossben och gagat' }, material: 'ivory',
    board: { base: '#3b2a1e', light: '#d9c9a8', dark: '#b9a27c', line: '#2b1d12', throne: '#7d2a2a', corner: '#6a2424', edge: '#2b1d12', accent: '#c9a34f', carve: '#5a3a22' },
    att: { body: '#1c1c22', trim: '#6b6e78', cloth: '#26262e', shield: '#2f3038', metal: '#9aa0aa' },
    def: { body: '#f3ead6', trim: '#a8865a', cloth: '#e6dac0', shield: '#e9dcbc', metal: '#d8d2c4' },
    king: { body: '#fbf4e4', trim: '#b8913f', cloth: '#7d2a2a', shield: '#f0e2bf', metal: '#e6cf8f', crown: '#e9c46a' },
    ui: { accent: '#c9a34f', panel: 'rgba(24,18,14,0.84)', ink: '#f3ead6' },
  },
  amber: {
    id: 'amber', name: { en: 'Amber & Silver', sv: 'Bärnsten och silver' }, material: 'amber',
    board: { base: '#4a2a10', light: '#d08a2e', dark: '#a8641c', line: '#3a1e08', throne: '#f0c060', corner: '#e0a040', edge: '#2e1806', accent: '#ffd27a', carve: '#5a2e08' },
    att: { body: '#5b2a0c', trim: '#2a1406', cloth: '#7a3a12', shield: '#c0611c', metal: '#8a7a6a' },
    def: { body: '#d8dde2', trim: '#5f7b96', cloth: '#b9c2ca', shield: '#a9b6c2', metal: '#eef2f6' },
    king: { body: '#f2f5f8', trim: '#f0b23a', cloth: '#2f4e7a', shield: '#e8b04a', metal: '#ffe3a0', crown: '#ffd060' },
    ui: { accent: '#ffb347', panel: 'rgba(36,18,6,0.84)', ink: '#fff1dc' },
  },
  iron: {
    id: 'iron', name: { en: 'Iron & Bronze', sv: 'Järn och brons' }, material: 'iron',
    board: { base: '#2a2c30', light: '#55595f', dark: '#44484e', line: '#151618', throne: '#b07a3a', corner: '#9a6a30', edge: '#1c1d20', accent: '#d9a25a', carve: '#c08a48' },
    att: { body: '#2b2d31', trim: '#6c7178', cloth: '#3a2020', shield: '#5a1f1f', metal: '#8e949c' },
    def: { body: '#b0763a', trim: '#e3b86f', cloth: '#7a4a20', shield: '#c48a44', metal: '#e0b070' },
    king: { body: '#d49a52', trim: '#fff0c0', cloth: '#5a1626', shield: '#f0c060', metal: '#ffd98a', crown: '#ffe08a' },
    ui: { accent: '#d9a25a', panel: 'rgba(16,17,19,0.86)', ink: '#ecebe8' },
  },
  frost: {
    id: 'frost', name: { en: 'Frost & Obsidian', sv: 'Frost och obsidian' }, material: 'ice',
    board: { base: '#1e3a4f', light: '#a9d4e8', dark: '#7fb3cc', line: '#16303f', throne: '#e8f6ff', corner: '#cdeaf7', edge: '#112634', accent: '#7ee0ff', carve: '#2f6f8f' },
    att: { body: '#1a1424', trim: '#7a4fbf', cloth: '#2a1f3a', shield: '#4a2f7a', metal: '#8f86a8' },
    def: { body: '#eaf6fb', trim: '#4fa3c9', cloth: '#cfe6f0', shield: '#7fc3e0', metal: '#e6f2f8' },
    king: { body: '#ffffff', trim: '#7ee0ff', cloth: '#2c5f8a', shield: '#bfefff', metal: '#e6fbff', crown: '#aef0ff' },
    ui: { accent: '#7ee0ff', panel: 'rgba(10,22,32,0.84)', ink: '#eaf6fb' },
  },
};
export const THEME_IDS = Object.keys(THEMES);

/** The theme with the player's colour overrides (settings.attColor etc.) applied. */
export function resolveTheme(id, settings = {}) {
  const base = THEMES[id] || THEMES.oak;
  const t = structuredClone(base);
  if (settings.attColor) { t.att.shield = settings.attColor; t.att.trim = settings.attColor; }
  if (settings.defColor) { t.def.shield = settings.defColor; t.def.trim = settings.defColor; }
  if (settings.accent) { t.ui.accent = settings.accent; t.board.accent = settings.accent; }
  return t;
}
