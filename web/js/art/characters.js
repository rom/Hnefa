// Registry of the character art modules (see docs/CONTRACTS.md).
import sigrid from './chars/sigrid.js';
import ulf from './chars/ulf.js';
import thora from './chars/thora.js';
import eirik from './chars/eirik.js';
import gunnar from './chars/gunnar.js';
import halla from './chars/halla.js';
import orm from './chars/orm.js';
import hild from './chars/hild.js';
import knut from './chars/knut.js';
import bersi from './chars/bersi.js';
import draugr from './chars/draugr.js';
import troll from './chars/troll.js';
import hrafn from './chars/hrafn.js';
import fenrir from './chars/fenrir.js';

export const CHARACTERS = Object.fromEntries(
  [sigrid, ulf, thora, eirik, gunnar, halla, orm, hild, knut, bersi, draugr, troll, hrafn, fenrir].map((c) => [c.id, c]));
export const CHARACTER_IDS = Object.keys(CHARACTERS);
export const REGULAR_IDS = CHARACTER_IDS.filter((id) => !CHARACTERS[id].boss);
export const BOSS_IDS = CHARACTER_IDS.filter((id) => CHARACTERS[id].boss);
