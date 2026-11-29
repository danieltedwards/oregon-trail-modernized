// A headless player that drives the simulation with sensible choices. Used by the tests to run whole games.
import { PROFS, LM, GOODS } from '../src/data.js';
import { state, setState, newState, curLm, atLm, alive, avgHealth, route } from '../src/state.js';
import { advanceDay, passDays, genRiver, crossRiver, attemptRepair, genWeather, campNight, useMedicine } from '../src/sim.js';
import { resetModals } from '../src/modal.js';

const price = (id, mult) => GOODS.find((g) => g.id === id).price * mult;

function buy(id, qty, mult) {
  const s = state, cost = price(id, mult) * qty;
  if (qty <= 0 || cost > s.money) return;
  s.money -= cost;
  if (id === 'oxen') s.oxen += qty * 2;
  else if (id === 'food') s.food += qty;
  else if (id === 'clothing') s.clothing += qty;
  else if (id === 'ammo') s.ammo += qty * 20;
  else if (id === 'medicine') s.medicine += qty;
  else s.parts[id] += qty;
}

/** Play one game to the end. Returns a summary. */
export function playGame({ prof = 'doctor', month = 3 } = {}) {
  resetModals();
  setState(newState(PROFS.find((p) => p.id === prof), ['A', 'B', 'C', 'D', 'E'], month));
  const s = state;
  s.weather = genWeather();
  buy('oxen', 3, 1); buy('clothing', 10, 1); buy('wheel', 1, 1); buy('axle', 1, 1); buy('tongue', 1, 1); buy('ammo', 4, 1); buy('medicine', 2, 1);
  buy('food', Math.floor((s.money - 20) / 0.2 / 50) * 50, 1);

  let guard = 0;
  while (alive().length && guard++ < 2000) {
    const c = curLm(), L = LM[c.id];
    if (c.id === 'valley') break;
    if (atLm()) {
      if (L.store && s.food < 600) buy('food', Math.min(600 - s.food, Math.floor(s.money / price('food', L.store) / 10) * 10), L.store);
      if (L.store && s.oxen < 4) buy('oxen', 1, L.store);
      if (L.kind === 'river' && !s.riverDone) {
        const r = genRiver();
        const m = r.ferry && s.money >= r.ferry ? 'ferry' : r.guide && s.clothing >= 3 ? 'guide' : r.depth < 2.5 ? 'ford' : 'float';
        crossRiver(m);
        resetModals();
        continue;
      }
      if (c.id === 'southpass' && !s.branch) s.branch = 'B';
      if (c.id === 'dalles' && !s.final) { s.final = 'barlow'; s.money = Math.max(0, s.money - 5); }
    }
    if (s.broken) { attemptRepair(); if (s.broken && Math.random() < 0.3) s.broken = null; resetModals(); continue; }
    if (s.oxen <= 0) s.oxen = 1; // stands in for trading
    alive().forEach((p) => { if (p.sick && s.medicine > 0 && p.health < 60) useMedicine(p); });
    if (s.oxenHealth < 45) { campNight(s.party.map((p) => (p.sick ? 'rest' : 'oxen'))); resetModals(); continue; }
    if (s.food < 250 && Math.random() < 0.5) { // a day of fishing or foraging
      s.food += 15 + Math.floor(Math.random() * 30);
      advanceDay('hunt', { noEvents: true });
      resetModals();
      continue;
    }
    if (s.food < 150 && s.ammo >= 10) { // a typical hunt: some shots, some meat
      s.ammo -= 10;
      s.food += Math.min(alive().length * 50, Math.floor(Math.random() * 160));
      advanceDay('hunt', { noEvents: true });
      resetModals();
      continue;
    }
    if (avgHealth() < 45 || alive().some((p) => p.sick && p.health < 40)) { advanceDay('rest'); resetModals(); continue; }
    s.riverDone = false;
    advanceDay('travel');
    resetModals();
  }
  const end = route()[route().length - 1];
  return { arrived: s.miles === end.mile && alive().length > 0, survivors: alive().length, miles: s.miles, day: s.day, deaths: s.deaths.length, guard };
}
export { passDays };
