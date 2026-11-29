import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildRoute, PROFS, LM } from '../src/data.js';
import { state, setState, newState, foodPerDay, alive, curLm, nextLm, route } from '../src/state.js';
import { advanceDay, computeScore, causeText, crossRiver, genRiver, killPerson, acceptOffer, useMedicine, crossingResult, collectFind, campNight, doLandmarkTask } from '../src/sim.js';
import { award, checkArrival } from '../src/goals.js';
import { hearStory, askScout, scoutAsked, healerTreat } from '../src/sim.js';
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
      // eaten, plus a little spoilage (at most 0.5% of the stock)
      expect(before - s.food).toBeGreaterThanOrEqual(lbs);
      expect(before - s.food).toBeLessThanOrEqual(lbs + Math.ceil((before - lbs) * 0.005));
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

  it('the longer route still totals 2,009 miles across 24 stops', () => {
    expect(buildRoute('B').length).toBe(24);
    expect(buildRoute('B').at(-1).mile).toBe(2009);
    expect(buildRoute('B').map((l) => l.id)).toEqual(expect.arrayContaining(['ashhollow', 'scotts', 'iceslough', 'salmonfalls', 'granderonde', 'deschutes']));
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
    award('early');
    expect(computeScore().rows.some((r) => /trail goal/.test(r[0]) && r[1] === 250)).toBe(true);
  });
});

describe('interactive mechanics', () => {
  it('medicine shortens an illness and counts toward Trail doctor', () => {
    const s = fresh();
    s.medicine = 3;
    s.party.forEach((p) => (p.sick = { name: 'typhoid fever', sev: 8, days: 9 }));
    for (let i = 0; i < 3; i++) expect(useMedicine(s.party[i])).toBeTruthy();
    expect(s.party[0].sick.days).toBe(3);
    expect(s.medicine).toBe(0);
    expect(useMedicine(s.party[3])).toBeNull();
    expect(s.goals.healer).toBeDefined();
  });

  it('riders heal while the wagon travels, at a small cost in speed', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const s = fresh();
    s.pace = 3;
    s.party.forEach((p) => (p.health = 60));
    s.party[0].riding = true;
    advanceDay('travel', { noEvents: true });
    expect(s.party[0].health).toBeGreaterThan(60);
    expect(s.party[1].health).toBeLessThan(60);
    vi.restoreAllMocks();
  });

  it('a clean river crossing keeps River master possible; a swept wagon ends it', () => {
    const s = fresh();
    Object.assign(s, { legIdx: 1, miles: 102 });
    crossingResult('ford', { hits: 0, swept: false });
    expect(s.riverDone).toBe(true);
    expect(s.stats.riverMishap).toBeFalsy();
    crossingResult('ford', { hits: 0, swept: true });
    expect(s.stats.riverMishap).toBe(true);
  });

  it('trail finds add supplies and count toward goals', () => {
    const s = fresh();
    s.food = 0;
    expect(collectFind('berries')).toMatch(/lbs food/);
    expect(s.food).toBeGreaterThan(0);
    collectFind('herbs');
    expect(s.medicine).toBe(1);
    for (let i = 0; i < 5; i++) collectFind('snake');
    expect(s.goals.snakes).toBeDefined();
  });

  it('camp duties pay off', () => {
    const s = fresh();
    Object.assign(s, { broken: null, oxenHealth: 40, food: 100 });
    s.party.forEach((p) => (p.health = 50));
    const out = campNight(['rest', 'forage', 'oxen', 'scout', 'cook']);
    expect(out.length).toBeGreaterThanOrEqual(5);
    expect(s.oxenHealth).toBeGreaterThan(40);
    expect(s.scouted).toBe(3);
    expect(s.party[0].health).toBeGreaterThan(s.party[1].health);
  });

  it('landmark activities happen once and award their goal', () => {
    const s = fresh();
    expect(doLandmarkTask('kearny')).toMatch(/letter/);
    expect(s.goals.letter).toBeDefined();
    expect(doLandmarkTask('kearny')).toBeNull();
  });

  it('awards the Fourth of July goal only on time', () => {
    const s = fresh('merchant', 3);
    s.day = 90; // June 30
    checkArrival('indrock');
    expect(s.goals.fourth).toBeDefined();
    const t = fresh('merchant', 3);
    t.day = 100; // July 10
    checkArrival('indrock');
    expect(t.goals.fourth).toBeUndefined();
  });
});

describe('talking to people', () => {
  it('stories count once each toward Storyteller', () => {
    const s = fresh();
    expect(hearStory('kearny', 0)).toBe(true);
    expect(hearStory('kearny', 0)).toBe(false);
    expect(s.stats.stories).toBe(1);
  });

  it('a scout reports the road ahead once per stop and smooths the next days', () => {
    const s = fresh();
    s.scouted = 0;
    const lines = askScout();
    expect(lines.some((l) => /Kansas River/.test(l.text))).toBe(true);
    expect(s.scouted).toBe(3);
    expect(scoutAsked()).toBe(true);
  });

  it('a healer treats one sick traveler per stop, for $3', () => {
    const s = fresh();
    s.money = 10;
    s.party[0].sick = { name: 'cholera', sev: 20, days: 4 };
    s.party[1].sick = { name: 'measles', sev: 6, days: 6 };
    expect(healerTreat(s.party[0])).toMatch(/resting easier/);
    expect(s.money).toBe(7);
    expect(s.party[0].sick.days).toBe(1);
    expect(healerTreat(s.party[1])).toBeNull();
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
