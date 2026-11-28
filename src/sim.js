// The trail simulation: weather, the daily tick, sickness and death, events, rivers, trading and scoring.
// Nothing here touches the DOM; results reach the player through the dialog queue and the journal.
import { LM, DISEASES, INJURIES, TRADERS, RATION_LBS } from './data.js';
import { state, date, region, alive, avgHealth, atLm, curLm, nextLm, route, log, haveAmt, addAmt, fmtAmt } from './state.js';
import { queueModal } from './modal.js';
import { rnd, rint, chance, pick, pickW, clamp, esc, fmtDate, plural, money } from './util.js';

// ---------- weather ----------
export function genWeather() {
  const mo = date().getMonth(), reg = region();
  const base = [24, 30, 40, 52, 62, 72, 80, 78, 67, 54, 40, 30][mo];
  const adj = { plains: 0, highplains: -5, rockies: -13, desert: 3, forest: -7, cascades: -11, valley: 0 }[reg] || 0;
  const t = Math.round(base + adj + rnd(-9, 9));
  let pp = [0.2, 0.22, 0.3, 0.32, 0.3, 0.18, 0.12, 0.12, 0.15, 0.2, 0.26, 0.26][mo];
  if (reg === 'desert') pp *= 0.4;
  if (reg === 'forest' || reg === 'cascades') pp *= 1.5;
  let kind = 'clear';
  if (chance(pp)) {
    if (t < 33) kind = t < 17 ? 'blizzard' : 'snow';
    else kind = mo >= 4 && mo <= 7 && chance(0.35) ? 'storm' : 'rain';
  } else if (chance(0.33)) kind = 'cloudy';
  return { t, kind };
}
export function weatherLabel(w) {
  const tl = w.t >= 90 ? 'Very hot' : w.t >= 78 ? 'Hot' : w.t >= 62 ? 'Warm' : w.t >= 45 ? 'Cool' : w.t >= 28 ? 'Cold' : 'Very cold';
  return tl + { clear: '', cloudy: ', overcast', rain: ', rain', storm: ', thunderstorms', snow: ', snow', blizzard: ', blizzard' }[w.kind];
}

// ---------- death ----------
export function causeText(c) {
  if (c === 'starvation') return 'starved to death';
  if (c === 'exposure') return 'died of exposure';
  if (c === 'drowning') return 'drowned';
  if (c === 'thirst') return 'died of thirst';
  if (c.startsWith('a ')) return 'died from ' + c;
  return 'died of ' + c;
}
export function killPerson(p, cause) {
  if (!p.alive) return;
  p.alive = false;
  p.health = 0;
  p.sick = null;
  const s = state, lm = atLm() ? curLm() : null, n = nextLm();
  const where = lm ? `at ${LM[lm.id].name}` : n ? `${Math.round(n.mile - s.miles)} miles short of ${LM[n.id].name}` : 'on the trail';
  const rec = { name: p.name, cause, mile: s.miles, date: fmtDate(date()), where, epitaph: '' };
  s.deaths.push(rec);
  log(`${p.name} ${causeText(cause)}.`, 'bad');
  const left = alive().length;
  queueModal({
    title: `${esc(p.name)} ${causeText(cause)}`, tone: 'bad',
    body: `<p>${fmtDate(date())}, ${esc(where)}. The party stops to dig a grave beside the trail.</p>
      ${left ? '<label class="muted" for="epitaph">Words for the marker (optional)</label><input type="text" id="epitaph" maxlength="60" placeholder="Gone ahead to Oregon">' : ''}`,
    buttons: [{ label: left ? 'Lay them to rest' : 'Continue', cls: 'primary', act: () => {
      const e = typeof document !== 'undefined' && document.getElementById('epitaph');
      if (e) rec.epitaph = e.value.trim();
    } }],
  });
}

// ---------- the daily tick ----------
/**
 * Advance one day. mode: 'travel' moves the wagon, 'rest' heals, 'wait' and 'hunt' just pass time.
 * Returns { arrived, blocked }. Arrival increments legIdx immediately.
 */
export function advanceDay(mode, opts = {}) {
  const s = state;
  s.day++;
  s.weather = genWeather();
  const w = s.weather, reg = region(), mo = date().getMonth();
  const res = { arrived: false, blocked: false };
  const notices = [];
  const living = alive();

  const need = Math.round(RATION_LBS[s.rations] * living.length);
  let starving = false;
  if (s.food >= need) s.food -= need;
  else { s.food = 0; starving = true; }
  if (starving && !s.warnedStarving) {
    log('The food is gone. The party is starving.', 'bad');
    notices.push('The food is gone. The party is starving. Hunt or trade for food.');
    s.warnedStarving = true;
  }
  if (!starving) s.warnedStarving = false;
  const daysLeft = need ? Math.floor(s.food / need) : 99;
  if (!starving && daysLeft <= 7 && !s.warnedLow) {
    log(`Only ${plural(daysLeft, 'day')} of food left.`, 'bad');
    notices.push(`Only about ${plural(daysLeft, 'day')} of food left. Hunt, trade, cut rations or buy at the next fort.`);
    s.warnedLow = true;
  }
  if (daysLeft > 14) s.warnedLow = false;

  const cold = w.t < 42;
  const short = !cold ? 0 : s.clothing < living.length ? 2 : s.clothing < living.length * 2 ? 1 : 0;
  const n = nextLm();
  const dry = mode === 'travel' && n && n.dry && !atLm();
  const dying = [];

  for (const p of living) {
    let d = mode === 'rest' ? 3.5 : 0.6, cause = 'exhaustion';
    if (mode === 'travel') d += [0, 0, -2.5, -5][s.pace];
    d += [0, -2.5, -0.8, 0.8][s.rations];
    if (starving) { d -= 8; cause = 'starvation'; }
    if (w.t >= 92) d -= 1.5;
    if (short) { d -= short * (w.t < 20 ? 3 : 1.6); if (short === 2 || w.t < 20) cause = 'exposure'; }
    if (w.kind === 'rain' || w.kind === 'storm') d -= 0.8;
    if (w.kind === 'snow') d -= 1.5;
    if (w.kind === 'blizzard') { d -= 3.5; if (short) cause = 'exposure'; }
    if (dry) { d -= 2.5; if (cause === 'exhaustion') cause = 'thirst'; }
    if (p.sick) {
      let sv = p.sick.sev;
      if (s.prof === 'doctor') sv *= 0.55;
      if (mode === 'rest') sv *= 0.7;
      d -= sv;
      cause = p.sick.name;
      if (--p.sick.days <= 0 && p.health + d > 0) {
        log(`${p.name} has recovered from ${p.sick.name.replace(/^a /, '')}.`, 'good');
        p.sick = null;
      }
    }
    p.health = clamp(p.health + d, 0, 100);
    if (p.health <= 0) { dying.push([p, cause]); continue; }
    if (!p.sick) {
      const pr = 0.0055 + ((100 - p.health) / 100) * 0.035 + (s.rations === 1 ? 0.008 : 0)
        + (mode === 'travel' && s.pace === 3 ? 0.008 : 0) + (starving ? 0.02 : 0) + (w.kind === 'blizzard' ? 0.01 : 0);
      if (chance(pr)) {
        const dz = pickW(DISEASES);
        p.sick = { name: dz.name, sev: dz.sev, days: rint(dz.days[0], dz.days[1]) };
        log(`${p.name} has ${dz.name}.`, 'bad');
        notices.push(`<b>${esc(p.name)}</b> has come down with ${dz.name}. Resting helps the sick recover.`);
      }
    }
  }

  // oxen
  let od = mode === 'rest' ? 6 : mode === 'travel' ? 1 : 2.5;
  if (mode === 'travel') od += [0, 0, -2, -4.5][s.pace];
  const poorGrass = reg === 'desert' || mo >= 9 || mo <= 2;
  if (poorGrass) od -= 2.5;
  if (s.prof === 'farmer') od += 1.5;
  if (dry) od -= 4;
  if (w.kind === 'blizzard') od -= 3;
  s.oxenHealth = clamp(s.oxenHealth + od, 0, 100);
  if (s.oxen > 0 && s.oxenHealth < 35 && chance((35 - s.oxenHealth) / 160)) {
    s.oxen--;
    log('An ox collapsed and died.', 'bad');
    notices.push(`One of your oxen collapsed and died. ${s.oxen ? `${plural(s.oxen, 'ox', 'oxen')} left.` : 'You have no oxen left.'}`);
  }

  // movement
  if (mode === 'travel') {
    if (s.broken) res.blocked = true;
    else if (s.oxen <= 0) {
      res.blocked = true;
      notices.push('You have no oxen to pull the wagon. Trade for oxen to move on.');
    } else {
      let m = [0, 20, 26, 32][s.pace];
      m *= 0.35 + 0.65 * Math.min(1, s.oxen / 6);
      m *= 0.55 + 0.45 * s.oxenHealth / 100;
      m *= { rockies: 0.8, forest: 0.78, cascades: 0.7 }[reg] || 1;
      m *= { rain: 0.85, storm: 0.7, snow: 0.55, blizzard: 0.2 }[w.kind] || 1;
      m *= 0.7 + 0.3 * avgHealth() / 100;
      m *= rnd(0.88, 1.12);
      m = Math.max(1, Math.round(m));
      const toGo = n.mile - s.miles;
      if (m >= toGo) { m = toGo; res.arrived = true; }
      s.miles += m;
      if (w.kind === 'blizzard') log('A blizzard. The wagon barely moved.', 'bad');
      if (dry && chance(0.5)) log('No water on the cutoff. Throats are dry and the oxen are failing.', 'bad');
    }
  }

  if (notices.length) queueModal({ title: fmtDate(date()), tone: 'bad', body: notices.map((t) => `<p>${t}</p>`).join('') });
  dying.forEach(([p, c]) => killPerson(p, c));
  if (!opts.noEvents && alive().length) {
    if (mode === 'travel' && !res.arrived && !res.blocked && chance(0.11)) rollEvent('travel');
    else if (mode === 'rest' && chance(0.03)) rollEvent('rest');
  }
  if (res.arrived) s.legIdx++;
  return res;
}
export function passDays(n, mode = 'wait') {
  for (let i = 0; i < n && alive().length; i++) advanceDay(mode, { noEvents: true });
}

// ---------- random events ----------
function ev(title, body, tone = '') {
  queueModal({ title, body: `<p>${body}</p>`, tone });
  log(title + '.', tone === 'bad' ? 'bad' : tone === 'good' ? 'good' : '');
}
export function rollEvent(mode) {
  const s = state, reg = region(), mo = date().getMonth(), living = alive();
  const plains = reg === 'plains' || reg === 'highplains';
  const list = [
    { w: mode === 'travel' ? 3.2 : 0, run() {
      const part = pick(['wheel', 'axle', 'tongue']);
      if (s.parts[part] > 0) { s.parts[part]--; ev(`Broken wagon ${part}`, `A ${part} cracked on rough ground. You swapped in your spare and lost a few hours.`); return; }
      if (chance(s.prof === 'smith' ? 0.65 : 0.25)) {
        ev(`Broken wagon ${part}`, `A ${part} split on a rock. You had no spare, but ${s.prof === 'smith' ? 'your blacksmithing saved the day' : 'with rope and rawhide you patched it'}. It cost a full day.`);
        passDays(1);
        return;
      }
      s.broken = part;
      ev(`Broken wagon ${part}`, `A ${part} broke and you have no spare. The wagon can't move until you repair it or trade for a new ${part}.`, 'bad');
    } },
    { w: s.oxen > 0 ? 2 : 0, run() {
      if (chance(0.45) && s.oxen > 1) { s.oxen--; ev('An ox has died', `One of the oxen stumbled into a gully and broke a leg. ${plural(s.oxen, 'ox', 'oxen')} remain.`, 'bad'); }
      else { s.oxenHealth = clamp(s.oxenHealth - 22, 0, 100); ev('A lame ox', 'An ox threw a shoe and is limping. The team will be slower for a while.', 'bad'); }
    } },
    { w: 1.4, run() {
      const f = Math.round(s.food * rnd(0.1, 0.25)), a = Math.min(s.ammo, rint(1, 3) * 10), c = Math.min(s.clothing, rint(0, 2));
      s.food -= f; s.ammo -= a; s.clothing -= c;
      const lost = [f && `${f} lbs of food`, a && `${a} rounds`, c && plural(c, 'set') + ' of clothing'].filter(Boolean);
      ev('Thieves in the night', lost.length ? `Someone crept into camp overnight and made off with ${lost.join(', ')}.` : 'Someone crept into camp overnight but found nothing worth taking.', 'bad');
    } },
    { w: mode === 'travel' ? 1.4 : 0, run() {
      const d = rint(1, 3);
      ev('Wrong trail', `The ruts split and you followed the wrong ones. It took ${plural(d, 'day')} to find the road again.`, 'bad');
      passDays(d);
    } },
    { w: mo >= 5 && mo <= 8 ? 2.2 : 0.3, run() {
      const f = rint(15, 45); s.food += f;
      ev('Wild berries', `The children found chokecherries and wild currants along a creek. You gathered ${f} lbs of fruit.`, 'good');
    } },
    { w: mode === 'travel' ? 1.2 : 0, run() {
      const it = pick(['food', 'clothing', 'ammo', 'wheel', 'axle', 'tongue']);
      const n = { food: rint(20, 60), clothing: rint(1, 2), ammo: rint(1, 3) * 10, wheel: 1, axle: 1, tongue: 1 }[it];
      addAmt(it, n);
      ev('An abandoned wagon', `A wagon sits stripped beside the trail, its owners long gone. You salvage ${fmtAmt(it, n)}.`, 'good');
    } },
    { w: mode === 'travel' ? 0.9 : 0, run() { ev('Heavy fog', 'Fog rolled in so thick you could not see the lead oxen. You lost a day.'); passDays(1); } },
    { w: plains && mo >= 4 && mo <= 7 ? 1.2 : 0, run() {
      const f = Math.round(s.food * 0.06); s.food -= f;
      ev('Hailstorm', `Hail the size of hen's eggs shredded the wagon cover and spoiled ${f} lbs of food. You lost a day making repairs.`, 'bad');
      passDays(1);
    } },
    { w: 1.2, run() {
      const c = living.filter((p) => !p.sick); if (!c.length) return;
      const p = pick(c), inj = pick(INJURIES);
      p.sick = { ...inj, days: rint(inj.days[0], inj.days[1]) };
      p.health = clamp(p.health - 12, 1, 100);
      ev(`${p.name} is hurt`, `${p.name} suffered ${inj.name}. They will need time to heal.`, 'bad');
    } },
    { w: 1, run() { living.forEach((p) => (p.health = clamp(p.health - 8, 1, 100))); ev('Bad water', 'The only water for miles was brackish and foul. Everyone is a little sick from it.', 'bad'); } },
    { w: reg === 'desert' ? 2 : 0, run() {
      living.forEach((p) => (p.health = clamp(p.health - 5, 1, 100)));
      s.oxenHealth = clamp(s.oxenHealth - 15, 0, 100);
      ev('Little water', 'The springs here are dry. People and oxen go thirsty today.', 'bad');
    } },
    { w: 0.6, run() {
      const f = Math.round(s.food * rnd(0.05, 0.15)), c = Math.min(s.clothing, rint(0, 1));
      s.food -= f; s.clothing -= c;
      ev('Fire in the wagon', `A lantern tipped over in the wagon. You put it out, but lost ${f} lbs of food${c ? ' and a set of clothing' : ''}.`, 'bad');
    } },
    { w: 1.1, run() {
      ev('A fresh grave', pick([
        'A board marker beside the trail reads only a name and "Cholera, June." It is the third grave today.',
        'You pass a child\'s grave, rocks piled high against the wolves. No one speaks for a long while.',
        'Someone has carved a wagon wheel into a headboard: "Twelve hundred miles, then rest."',
      ]));
    } },
    { w: plains && mode === 'travel' ? 1 : 0, run() { ev('Buffalo crossing', 'A herd of bison crossed the road ahead. It took hours to pass, the ground shaking the whole time.'); } },
    { w: 1.1, run() {
      const it = pick(['food', 'clothing', 'ammo']);
      const n = { food: rint(20, 40), clothing: 1, ammo: 20 }[it];
      addAmt(it, n);
      ev('Friendly travelers', `A family from Kentucky shared their fire, their coffee and their news, and pressed ${fmtAmt(it, n)} on you when you parted.`, 'good');
    } },
    { w: living.length > 1 && mode === 'travel' ? 0.8 : 0, run() {
      const p = pick(living), d = rint(1, 2);
      ev(`${p.name} is missing`, `${p.name} wandered off after a stray ox and didn't come back. You searched ${plural(d, 'day')} before finding them.`, 'bad');
      passDays(d);
    } },
    { w: mode === 'travel' && plains && mo <= 5 ? 0.9 : 0, run() { ev('Stuck in mud', 'The road is a mire. You spent the day doubling teams to drag the wagon out.'); passDays(1); } },
  ];
  pickW(list).run();
}

// ---------- repairs ----------
/** Spend a day trying to fix the broken part. Returns true if it worked. */
export function attemptRepair() {
  const s = state;
  const part = s.broken;
  advanceDay('wait', { noEvents: true });
  if (chance(s.prof === 'smith' ? 0.6 : 0.25)) {
    log(`Repaired the ${part}.`, 'good');
    queueModal({ title: 'Repaired', tone: 'good', body: `<p>After a long day of work, the ${part} will hold. The wagon can roll again.</p>` });
    s.broken = null;
    return true;
  }
  log(`Repairs on the ${part} failed.`, 'bad');
  queueModal({ title: 'Not yet', tone: 'bad', body: `<p>The ${part} still won't hold. You can try again tomorrow or trade with passing travelers for a new one.</p>` });
  return false;
}

// ---------- rivers ----------
export function genRiver() {
  const s = state, R = LM[curLm().id].river, mo = date().getMonth();
  const k = mo === 4 || mo === 5 ? 1.3 : mo === 3 || mo === 6 ? 1.1 : mo >= 8 ? 0.75 : 1;
  s.river = {
    depth: Math.round(rnd(R.depth[0], R.depth[1]) * k * 10) / 10,
    width: Math.round(rnd(R.width[0], R.width[1])),
    ferry: R.ferry || 0, guide: !!R.guide, wait: rint(1, 4),
  };
  return s.river;
}
export function waitAtRiver() {
  const r = state.river;
  advanceDay('wait', { noEvents: true });
  r.depth = Math.max(1, Math.round((r.depth + rnd(-0.7, 0.4)) * 10) / 10);
  r.wait = Math.max(1, r.wait + rint(-1, 1));
  log(`Waited at ${LM[curLm().id].name}. The river is ${r.depth} ft deep.`);
}
/** Resolve a crossing. method: 'ford' | 'float' | 'ferry' | 'guide'. Queues the outcome dialogs. */
export function crossRiver(method) {
  const s = state, r = s.river, L = LM[curLm().id];
  let risk = 0;
  const lines = [];
  if (method === 'ford') risk = r.depth < 2.5 ? 0.03 : r.depth < 3.5 ? 0.3 : clamp((r.depth - 3) * 0.28, 0.35, 0.92);
  if (method === 'float') {
    if (r.depth < 1.8) { lines.push('The river is too shallow to float. The wagon grounded on a sandbar and it took a day to push it free.'); passDays(1); }
    risk = 0.08 + r.width / 6000 + (r.depth > 8 ? 0.08 : 0);
  }
  if (method === 'ferry') { s.money -= r.ferry; lines.push(`You paid ${money(r.ferry)} and waited ${plural(r.wait, 'day')} for your turn.`); passDays(r.wait); risk = 0.02; }
  if (method === 'guide') { s.clothing -= 3; lines.push('You traded three sets of clothing to a Shoshone guide, who rode ahead and picked the line through the channels.'); risk = 0.03; }
  let tone = 'good', title = 'Safely across';
  if (chance(risk)) {
    tone = 'bad';
    if (method === 'ford' && r.depth < 3.5) {
      const f = Math.round(s.food * rnd(0.1, 0.25)); s.food -= f;
      title = 'Soaked through';
      lines.push(`Water poured over the wagon bed. ${f} lbs of food were ruined and you lost a day drying out.`);
      passDays(1);
    } else {
      title = 'The wagon tipped over';
      const f = Math.round(s.food * rnd(0.2, 0.5)), c = Math.min(s.clothing, rint(1, 3)), a = Math.min(s.ammo, rint(2, 6) * 10);
      s.food -= f; s.clothing -= c; s.ammo -= a;
      const lostParts = [];
      ['wheel', 'axle', 'tongue'].forEach((p) => { if (s.parts[p] && chance(0.4)) { s.parts[p]--; lostParts.push(p); } });
      lines.push(`The current caught the wagon and rolled it. You lost ${f} lbs of food, ${plural(c, 'set')} of clothing, ${a} rounds${lostParts.length ? ` and a spare ${lostParts.join(', ')}` : ''}.`);
      if (s.oxen > 1 && chance(0.3)) { s.oxen--; lines.push('One ox was swept downstream.'); }
      if (chance(method === 'float' ? 0.4 : 0.3)) {
        queueModal({ title, tone, body: lines.map((l) => `<p>${l}</p>`).join('') });
        killPerson(pick(alive()), 'drowning');
        lines.length = 0;
      }
    }
  } else lines.push(`The wagon made it across ${L.name.replace(' Crossing', '')} without trouble.`);
  log(`${title} at ${L.name}.`, tone);
  if (lines.length) queueModal({ title, tone, body: lines.map((l) => `<p>${l}</p>`).join('') });
  s.riverDone = true;
  s.river = null;
}

// ---------- trading ----------
const TITEMS = ['oxen', 'food', 'clothing', 'ammo', 'wheel', 'axle', 'tongue'];
const amtFor = (it) => ({ oxen: 1, food: rint(4, 12) * 10, clothing: rint(1, 3), ammo: rint(2, 5) * 10, wheel: 1, axle: 1, tongue: 1 })[it];
export function genOffer() {
  const s = state;
  const give = s.broken && chance(0.6) ? s.broken : s.oxen < 2 && chance(0.6) ? 'oxen' : pick(TITEMS);
  let want, wn, tries = 0;
  do { want = pick(TITEMS.filter((i) => i !== give)); wn = amtFor(want); tries++; } while (haveAmt(want) < wn && tries < 8);
  return { who: pick(TRADERS), give, gn: amtFor(give), want, wn };
}
export function acceptOffer(o) {
  const s = state;
  addAmt(o.want, -o.wn);
  addAmt(o.give, o.gn);
  if (s.broken && o.give === s.broken) {
    addAmt(o.give, -1);
    log(`Traded for a new ${s.broken} and fitted it.`, 'good');
    s.broken = null;
  } else log(`Traded ${fmtAmt(o.want, o.wn)} for ${fmtAmt(o.give, o.gn)}.`);
  s.tradeOffer = null;
}

// ---------- scoring ----------
export function computeScore() {
  const s = state, living = alive(), rows = [];
  rows.push([`${plural(living.length, 'survivor')}, by health`, living.reduce((t, p) => t + Math.round(p.health * 5), 0)]);
  rows.push(['The wagon', 50]);
  rows.push([plural(s.oxen, 'ox', 'oxen'), s.oxen * 4]);
  const parts = s.parts.wheel + s.parts.axle + s.parts.tongue;
  rows.push([plural(parts, 'spare part'), parts * 2]);
  rows.push([`${plural(s.clothing, 'set')} of clothing`, s.clothing * 2]);
  rows.push([`${s.ammo} rounds`, Math.floor(s.ammo / 20)]);
  rows.push([`${s.food} lbs of food`, Math.floor(s.food / 25)]);
  rows.push([`${money(s.money)} cash`, Math.floor(s.money / 5)]);
  if (date().getMonth() <= 8) rows.push(['Arrived before October', 250]);
  const sub = rows.reduce((t, r) => t + r[1], 0);
  return { rows, sub, total: Math.round(sub * s.mult) };
}

export const routeEnd = () => route()[route().length - 1];
