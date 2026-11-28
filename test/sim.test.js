import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildRoute, PROFS, LM } from '../src/data.js';
import { state, setState, newState, foodPerDay, alive, curLm, nextLm, route } from '../src/state.js';
import { advanceDay, computeScore, causeText, crossRiver, genRiver, killPerson, acceptOffer } from '../src/sim.js';
import { resetModals, pendingCount } from '../src/modal.js';
import { playGame } from './bot.js';

const fresh = (prof = 'merchant', month = 4) => {
  resetModals();
  setState(newState(PROFS.find((p) => p.id === prof), ['Ann', 'Ben', 'Cal', 'Dot', 'Eve'], month));
  Object.assign(state, { oxen: 6, food: 1000, clothing: 10 });
  return state;
};

describe('route', () => {
  it('runs 2,009 miles by Fort Bridger and 85 fewer by the Sublette Cutoff', () => {
    expect(buildRoute('B').at(-1).mile).toBe(2009);
    expect(buildRoute('A').at(-1).mile).toBe(1924);
  });
  it('starts in Independence, ends in the Willamette Valley, and only the cutoff is dry', () => {
    for (const b of ['A', 'B']) {
      const r = buildRoute(b);
      expect(r[0].id).toBe('independence');
      expect(r.at(-1).id).toBe('valley');
      r.forEach((l) => expect(LM[l.id]).toBeDefined());
    }
    expect(buildRoute('A').filter((l) => l.dry).map((l) => l.id)).toEqual(['green']);
    expect(buildRoute('B').some((l) => l.dry)).toBe(false);
  });
});

describe('daily tick', () => {
  beforeEach(() => vi.spyOn(Math, 'random').mockReturnValue(0.5));
  afterEach(() => vi.restoreAllMocks());

  it('eats food by ration level', () => {
    const s = fresh();
    for (const [r, lbs] of [[3, 10], [2, 8], [1, 5]]) {
      s.rations = r;
      expect(foodPerDay()).toBe(lbs);
      const before = s.food;
      advanceDay('rest', { noEvents: true });
      expect(before - s.food).toBe(lbs);
    }
  });

  it('moves the wagon and stops exactly at the next landmark', () => {
    const s = fresh();
    s.miles = nextLm().mile - 3;
    const r = advanceDay('travel', { noEvents: true });
    expect(r.arrived).toBe(true);
    expect(s.miles).toBe(102);
    expect(curLm().id).toBe('kansas');
  });

  it('does not move with a broken part or without oxen', () => {
    const s = fresh();
    s.broken = 'axle';
    expect(advanceDay('travel', { noEvents: true }).blocked).toBe(true);
    s.broken = null;
    s.oxen = 0;
    expect(advanceDay('travel', { noEvents: true }).blocked).toBe(true);
    expect(s.miles).toBe(0);
  });

  it('starves the party when the food runs out', () => {
    const s = fresh();
    s.food = 0;
    for (let i = 0; i < 40 && alive().length; i++) advanceDay('wait', { noEvents: true });
    expect(alive().length).toBe(0);
    expect(s.deaths.every((d) => d.cause === 'starvation')).toBe(true);
  });

  it('heals people who rest', () => {
    const s = fresh();
    s.party.forEach((p) => (p.health = 50));
    advanceDay('rest', { noEvents: true });
    expect(s.party.every((p) => p.health > 50)).toBe(true);
  });
});

describe('deaths and rivers', () => {
  afterEach(() => vi.restoreAllMocks());

  it('records a grave and queues a dialog', () => {
    const s = fresh();
    killPerson(s.party[0], 'cholera');
    expect(s.party[0].alive).toBe(false);
    expect(s.deaths[0]).toMatchObject({ name: 'Ann', cause: 'cholera', mile: 0 });
    expect(pendingCount()).toBe(1);
  });

  it('describes causes of death in plain words', () => {
    expect(causeText('cholera')).toBe('died of cholera');
    expect(causeText('a broken leg')).toBe('died from a broken leg');
    expect(causeText('drowning')).toBe('drowned');
    expect(causeText('starvation')).toBe('starved to death');
  });

  it('charges the ferry and marks the river crossed', () => {
    const s = fresh();
    s.legIdx = 1;
    s.miles = 102;
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // no mishap
    genRiver();
    const cash = s.money;
    crossRiver('ferry');
    expect(s.money).toBe(cash - 5);
    expect(s.riverDone).toBe(true);
    expect(s.river).toBeNull();
  });
});

describe('trading and scoring', () => {
  it('fits a traded part straight onto a broken wagon', () => {
    const s = fresh();
    s.broken = 'wheel';
    s.food = 200;
    acceptOffer({ who: 'x', give: 'wheel', gn: 1, want: 'food', wn: 50 });
    expect(s.broken).toBeNull();
    expect(s.parts.wheel).toBe(0);
    expect(s.food).toBe(150);
  });

  it('multiplies the score by the profession bonus', () => {
    const a = fresh('merchant', 3);
    Object.assign(a, { day: 120, money: 100 });
    const m = computeScore();
    fresh('farmer', 3);
    Object.assign(state, { day: 120, money: 100 });
    const f = computeScore();
    expect(m.sub).toBe(f.sub);
    expect(f.total).toBe(m.sub * 3);
    expect(m.rows.some((r) => r[0] === 'Arrived before October')).toBe(true);
  });
});

describe('whole games', () => {
  it('always finish without errors, and a careful player usually reaches Oregon', () => {
    const results = [];
    for (let i = 0; i < 300; i++) {
      const prof = PROFS[i % PROFS.length].id;
      const month = [2, 3, 4, 5, 6][i % 5];
      results.push({ prof, month, ...playGame({ prof, month }) });
    }
    results.forEach((r) => expect(r.guard).toBeLessThan(2000));
    const arrival = (f) => { const xs = results.filter(f); return xs.filter((r) => r.arrived).length / xs.length; };
    const deaths = (f) => { const xs = results.filter(f); return xs.reduce((t, r) => t + r.deaths, 0) / xs.length; };
    // Balance guard rails for a careful player: usually winnable, and leaving late or poor costs lives.
    expect(arrival(() => true)).toBeGreaterThan(0.75);
    expect(deaths((r) => r.month === 6)).toBeGreaterThan(deaths((r) => r.month === 3 || r.month === 4));
    expect(deaths((r) => r.prof === 'farmer')).toBeGreaterThan(deaths((r) => r.prof === 'merchant'));
  });
});
