// The single game state object plus read helpers and the browser save slot.
import { LM, REGION_OF, RATION_LBS, buildRoute } from './data.js';
import { fmtShort, plural } from './util.js';

export let state = null;
export function setState(s) {
  state = s;
}

/** UI-level values that are not part of a saved game. */
export const ui = { screen: 'title', demoRegion: 'plains' };

export function newState(prof, names, month) {
  return {
    v: 2,
    prof: prof.id, mult: prof.mult, money: prof.cash, startCash: prof.cash,
    party: names.map((n) => ({ name: n, health: 100, alive: true, sick: null })),
    startMonth: month, day: 0, miles: 0, legIdx: 0, branch: null, final: null,
    food: 0, oxen: 0, oxenHealth: 100, clothing: 0, ammo: 0, parts: { wheel: 0, axle: 0, tongue: 0 },
    pace: 1, rations: 3, weather: { t: 58, kind: 'clear' }, broken: null, log: [], deaths: [],
    riverDone: false, river: null, traveling: false, busy: false, tradeOffer: null, tipIdx: 0,
    medicine: 0, goals: {}, newGoals: [], stats: {}, tasksDone: {}, scouted: 0, speed: 1,
  };
}

export const date = () => new Date(1848, state.startMonth, 1 + state.day);
export const route = () => buildRoute(state.branch || 'B');
export const totalMiles = () => route()[route().length - 1].mile;
export const curLm = () => route()[state.legIdx];
export const nextLm = () => route()[state.legIdx + 1];
export const atLm = () => state.miles === curLm().mile;
export const alive = () => state.party.filter((p) => p.alive);
export const foodPerDay = () => Math.round(RATION_LBS[state.rations] * alive().length);

/** Terrain region for the scene and weather: the current landmark when stopped, otherwise the leg ahead. */
export function region() {
  if (!state) return ui.demoRegion || 'plains';
  const c = curLm();
  if (c.id === 'valley') return 'valley';
  if (atLm()) return REGION_OF[c.id];
  const n = nextLm();
  if (n && n.id === 'valley') return 'cascades';
  return REGION_OF[n ? n.id : c.id];
}

export function avgHealth() {
  const a = alive();
  return a.length ? a.reduce((s, p) => s + p.health, 0) / a.length : 0;
}
export const healthLabel = (h) => (h >= 75 ? 'Good' : h >= 50 ? 'Fair' : h >= 25 ? 'Poor' : 'Very poor');

export function log(text, tone = '') {
  state.log.unshift({ d: fmtShort(date()), text, tone });
  if (state.log.length > 200) state.log.length = 200;
}

export function haveAmt(it) {
  const s = state;
  return it === 'oxen' ? s.oxen : it === 'food' ? s.food : it === 'clothing' ? s.clothing : it === 'ammo' ? s.ammo : it === 'medicine' ? s.medicine : s.parts[it];
}
export function addAmt(it, n) {
  const s = state;
  if (it === 'oxen') s.oxen = Math.max(0, s.oxen + n);
  else if (it === 'food') s.food = Math.max(0, s.food + n);
  else if (it === 'clothing') s.clothing = Math.max(0, s.clothing + n);
  else if (it === 'ammo') s.ammo = Math.max(0, s.ammo + n);
  else if (it === 'medicine') s.medicine = Math.max(0, s.medicine + n);
  else s.parts[it] = Math.max(0, s.parts[it] + n);
}
export function fmtAmt(it, n) {
  return it === 'oxen' ? plural(n, 'ox', 'oxen')
    : it === 'food' ? `${n} lbs of food`
    : it === 'clothing' ? plural(n, 'set') + ' of clothing'
    : it === 'ammo' ? plural(n, 'round')
    : it === 'medicine' ? plural(n, 'bottle') + ' of medicine'
    : plural(n, 'wagon ' + it);
}
export const lmName = (lm) => LM[lm.id].name;

// ---------- save slot (this browser only) ----------
const SAVE_KEY = 'westbound1848.save';
export function saveGame() {
  if (!state) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, traveling: false, busy: false }));
  } catch { /* storage unavailable: the game still runs */ }
}
export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return s && s.v === 2 && Array.isArray(s.party) ? s : null;
  } catch {
    return null;
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch { /* ignore */ }
}
