// The trail simulation: weather, the daily tick, sickness and death, events, rivers, trading and scoring.
// Nothing here touches the DOM; results reach the player through the dialog queue and the journal.
import { LM, DISEASES, INJURIES, TRADERS, RATION_LBS, REGION_OF } from './data.js';
import { award, bump, goalPoints } from './goals.js';
import { icon } from './icons.js';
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
    title: `${esc(p.name)} ${causeText(cause)}`, tone: 'bad', icon: 'grave',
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
  // food spoils: faster in heat and wet weather
  const spoilRate = w.t >= 80 ? 0.005 : w.kind === 'rain' || w.kind === 'storm' ? 0.004 : 0.0015;
  const spoiled = Math.floor(s.food * spoilRate);
  if (spoiled > 0) {
    s.food -= spoiled;
    s.spoiledWeek = (s.spoiledWeek || 0) + spoiled;
    if (s.day % 7 === 0) { log(`${s.spoiledWeek} lbs of food spoiled this week.`, 'bad'); s.spoiledWeek = 0; }
  }

  const cold = w.t < 42;
  const short = !cold ? 0 : s.clothing < living.length ? 2 : s.clothing < living.length * 2 ? 1 : 0;
  const n = nextLm();
  const dry = mode === 'travel' && n && n.dry && !atLm();
  const dying = [], newlySick = [];

  for (const p of living) {
    let d = mode === 'rest' ? 3.5 : 0.6, cause = 'exhaustion';
    if (mode === 'travel') d += p.riding ? 1.8 : [0, 0, -2.5, -5][s.pace];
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
    if (p.riding && !p.sick && p.health >= 90) { p.riding = false; log(`${p.name} feels well enough to walk again.`, 'good'); }
    if (!p.sick) {
      const pr = 0.007 + ((100 - p.health) / 100) * 0.035 + (s.rations === 1 ? 0.008 : 0)
        + (mode === 'travel' && s.pace === 3 ? 0.008 : 0) + (starving ? 0.02 : 0) + (w.kind === 'blizzard' ? 0.01 : 0);
      if (chance(pr)) {
        const dz = pickW(DISEASES);
        p.sick = { name: dz.name, sev: dz.sev, days: rint(dz.days[0], dz.days[1]) };
        log(`${p.name} has ${dz.name}.`, 'bad');
        newlySick.push(p);
      }
    }
  }

  // oxen
  let od = mode === 'rest' ? 6 : mode === 'travel' ? 0.2 : 2.5;
  if (mode === 'travel') od += [0, 0, -2, -4.5][s.pace];
  const poorGrass = reg === 'desert' || mo >= 8 || mo <= 2;
  if (poorGrass) od -= 2.2;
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
      m *= 1 - 0.05 * alive().filter((p) => p.riding).length;
      if (s.convoy > 0) { m *= 0.9; s.convoy--; }
      m *= rnd(0.88, 1.12);
      m = Math.max(1, Math.round(m));
      const toGo = n.mile - s.miles;
      if (m >= toGo) { m = toGo; res.arrived = true; }
      s.miles += m;
      if (w.kind === 'blizzard') log('A blizzard. The wagon barely moved.', 'bad');
      if (dry && chance(0.5)) log('No water on the cutoff. Throats are dry and the oxen are failing.', 'bad');
    }
  }

  if (notices.length) queueModal({ title: fmtDate(date()), tone: 'bad', icon: notices.some((t) => /come down/.test(t)) ? 'sick' : 'journal', body: notices.map((t) => `<p>${t}</p>`).join('') });
  newlySick.forEach((p) => queueModal({
    title: `${esc(p.name)} has ${esc(p.sick.name)}`, tone: 'bad', icon: 'sick',
    body: `<p>${fmtDate(date())}. What should we do?</p>`,
    buttons: [
      { label: `${icon('medicine', 22)}<span>Give medicine <small>${s.medicine} left</small></span>`, cls: 'big', disabled: s.medicine < 1, act: () => useMedicine(p) },
      { label: `${icon('ride', 22)}<span>Ride in the wagon <small>Heals while you travel</small></span>`, cls: 'big', act: () => { p.riding = true; } },
      { label: `${icon('walk', 22)}<span>Keep going <small>Rest or treat them later</small></span>`, cls: 'big' },
    ],
  }));
  dying.forEach(([p, c]) => killPerson(p, c));
  if (!opts.noEvents && alive().length) {
    if (mode === 'travel' && !res.arrived && !res.blocked && chance(s.scouted > 0 ? 0.13 : 0.2)) rollEvent('travel');
    else if (mode === 'rest' && chance(0.03)) rollEvent('rest');
  }
  if (mode === 'travel' && s.scouted > 0) s.scouted--;
  if (res.arrived) s.legIdx++;
  return res;
}
export function passDays(n, mode = 'wait') {
  for (let i = 0; i < n && alive().length; i++) advanceDay(mode, { noEvents: true });
}

// ---------- random events ----------
const EV_ICONS = [[/wheel|axle|tongue/i, 'repair'], [/\box\b|oxen|lame/i, 'oxen'], [/thie/i, 'crate'], [/trail|shortcut/i, 'compass'], [/berr/i, 'forage'],
  [/wagon/i, 'wagon'], [/fog/i, 'cloud'], [/hail/i, 'storm'], [/hurt|bite/i, 'injury'], [/water/i, 'spring'], [/fire/i, 'camp'], [/grave/i, 'grave'],
  [/buffalo/i, 'bison'], [/friend|family/i, 'party'], [/missing/i, 'scout'], [/mud/i, 'wagon']];
const evIcon = (t) => (EV_ICONS.find(([re]) => re.test(t)) || [0, 'info'])[1];
function ev(title, body, tone = '') {
  queueModal({ title, body: `<p>${body}</p>`, tone, icon: evIcon(title) });
  log(title + '.', tone === 'bad' ? 'bad' : tone === 'good' ? 'good' : '');
}
export function rollEvent(mode) {
  const s = state, reg = region(), mo = date().getMonth(), living = alive();
  const plains = reg === 'plains' || reg === 'highplains';
  const list = [
    { w: 1.2, run() {
      choice('Another wagon train', 'party', 'A train of eleven wagons from Ohio catches up and invites you to travel with them for a while.', [
        { label: 'Travel together <small>Safer for a few days, a little slower</small>', icon: 'party', act: () => { s.scouted = Math.max(s.scouted, 4); s.convoy = 4; ev('Strength in numbers', 'You fall in with the Ohio train. Their scouts ride ahead each morning.', 'good'); } },
        { label: 'Trade with them <small>See what they have</small>', icon: 'trade', act: () => { s.tradeOffer = null; ev('Trading', 'They have goods to trade. Open Trade when you stop.'); } },
        { label: 'Go on alone', icon: 'walk' },
      ]);
    } },
    { w: mode === 'travel' && (mo >= 4 && mo <= 7) ? 1.2 : 0.3, run() {
      choice('Storm coming', 'storm', 'Black clouds are piling up in the west and the wind smells of rain. Lightning walks across the hills.', [
        { label: 'Make camp and shelter <small>Lose a day, stay dry</small>', icon: 'camp', act: () => { ev('Sheltered', 'The storm roared all night, but the wagon cover held and everyone stayed dry.'); passDays(1); } },
        { label: 'Push on <small>Risky</small>', icon: 'wagon', act: () => {
          if (chance(0.5)) { const f = Math.round(s.food * 0.08); s.food -= f; alive().forEach((p) => (p.health = clamp(p.health - 6, 1, 100))); ev('Caught in the storm', `Hail and rain soaked everything. ${f} lbs of food were ruined and everyone is chilled.`, 'bad'); }
          else ev('Outran it', 'The storm passed to the north. You kept your miles.', 'good');
        } },
      ]);
    } },
    { w: s.oxen > 1 ? 1.2 : 0, run() {
      choice('A sick ox', 'oxen', 'One of the oxen is down on its knees, breathing hard. It may have eaten something bad.', [
        { label: 'Rest it a day <small>Lose a day</small>', icon: 'rest', act: () => { s.oxenHealth = clamp(s.oxenHealth + 15, 0, 100); ev('Back on its feet', 'After a day of rest and water the ox is standing again.', 'good'); passDays(1); } },
        { label: 'Give it medicine', icon: 'medicine', disabled: s.medicine < 1, act: () => { s.medicine--; s.oxenHealth = clamp(s.oxenHealth + 10, 0, 100); ev('Dosed', 'A bottle of salts did the trick. The ox is pulling again.', 'good'); } },
        { label: 'Keep going <small>It might not make it</small>', icon: 'walk', act: () => { if (chance(0.5)) { s.oxen--; ev('The ox died', `It collapsed in the traces an hour later. ${plural(s.oxen, 'ox', 'oxen')} left.`, 'bad'); } else ev('It made it', 'The ox staggered on and seems to be recovering.'); } },
      ]);
    } },
    { w: mode === 'travel' ? 1 : 0, run() {
      choice('Oxen scattered', 'oxen', 'Something spooked the oxen in the night. Two of them are gone.', [
        { label: 'Search for them <small>Takes a day</small>', icon: 'scout', act: () => { if (chance(0.75)) ev('Found them', 'You found both oxen grazing in a draw three miles back.', 'good'); else { s.oxen = Math.max(0, s.oxen - 1); ev('One is lost', `You found one. The other is gone for good. ${plural(s.oxen, 'ox', 'oxen')} left.`, 'bad'); } passDays(1); } },
        { label: 'Leave them', icon: 'walk', act: () => { s.oxen = Math.max(0, s.oxen - 2); ev('Two oxen lost', `You can't spare the time. ${plural(s.oxen, 'ox', 'oxen')} left.`, 'bad'); } },
      ]);
    } },
    { w: mode === 'travel' ? 1 : 0, run() {
      choice('A creek in the way', 'river', 'A muddy creek with steep banks cuts across the trail.', [
        { label: 'Drive straight across', icon: 'wagon', act: () => { if (chance(0.3)) { const f = Math.round(s.food * 0.05); s.food -= f; ev('Soaked', `The wagon lurched and water poured in. ${f} lbs of food ruined.`, 'bad'); } else ev('Across', 'The oxen plunged through and up the other side.', 'good'); } },
        { label: 'Dig down the banks first <small>Takes half a day, safe</small>', icon: 'repair', act: () => { s.oxenHealth = clamp(s.oxenHealth - 4, 0, 100); ev('Across', 'You cut the banks down with shovels and crossed without trouble.', 'good'); } },
      ]);
    } },
    { w: 0.8, run() {
      choice('A lost child', 'party', 'A girl of about eight is wandering alone beside the trail. She says her family\'s wagon left without her this morning.', [
        { label: 'Take her to her family <small>Takes a day</small>', icon: 'scout', act: () => { const it = pick(['food', 'medicine', 'clothing']); const n = { food: 50, medicine: 2, clothing: 2 }[it]; addAmt(it, n); ev('Reunited', `Her mother wept and hugged her, and her father pressed ${fmtAmt(it, n)} on you.`, 'good'); passDays(1); } },
        { label: 'Point her up the trail', icon: 'walk', act: () => ev('Moving on', 'She runs off up the road. You hope she finds them.') },
      ]);
    } },
    { w: mode === 'travel' ? 0.8 : 0, run() {
      choice('Dumped belongings', 'crate', 'Someone has abandoned a cast-iron stove, a trunk of books and a heavy oak dresser beside the trail to lighten their load.', [
        { label: 'Search the trunk', icon: 'scout', act: () => { if (chance(0.5)) { s.medicine++; ev('A find', 'Under the books: a bottle of medicine.', 'good'); } else ev('Only books', 'Sermons and almanacs. Nothing you need.'); } },
        { label: 'Leave it all', icon: 'walk' },
      ]);
    } },
    { w: 0.7, run() {
      choice('Traders on the road', 'trade', 'A Shoshone family with packhorses offers dried meat and fresh camas roots in exchange for cloth or a shirt.', [
        { label: 'Trade a set of clothing for 60 lbs of food', icon: 'food', disabled: s.clothing < 1, act: () => { s.clothing--; s.food += 60; bump('trades'); ev('A good trade', 'Sixty pounds of dried meat and roots. The children like the roots best.', 'good'); } },
        { label: 'No thanks', icon: 'walk' },
      ]);
    } },
    { w: mode === 'travel' ? 3.6 : 0, run() {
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
      choice('An abandoned wagon', 'wagon', 'A wagon sits beside the trail, its owners long gone. Something might be left inside, or something might be living in it.', [
        { label: 'Search it', icon: 'scout', act: () => {
          if (chance(0.22)) {
            const c = alive().filter((p) => !p.sick);
            const p = c.length ? pick(c) : null;
            if (p) { p.sick = { ...INJURIES[0], days: rint(3, 6) }; p.health = clamp(p.health - 12, 1, 100); }
            ev('Rattlesnake!', p ? `A rattlesnake was coiled under the seat. ${p.name} was bitten.` : 'A rattlesnake was coiled under the seat. You backed away.', 'bad');
            return;
          }
          const it = pick(['food', 'clothing', 'ammo', 'wheel', 'axle', 'tongue', 'medicine']);
          const n = { food: rint(20, 60), clothing: rint(1, 2), ammo: rint(1, 3) * 10, wheel: 1, axle: 1, tongue: 1, medicine: 1 }[it];
          addAmt(it, n);
          ev('Salvage', `You found ${fmtAmt(it, n)} in the wagon.`, 'good');
        } },
        { label: 'Leave it alone', icon: 'walk' },
      ]);
    } },
    { w: mode === 'travel' ? 0.9 : 0, run() {
      const n = nextLm();
      choice('A shortcut?', 'compass', `A man on a mule swears he knows a shortcut to ${LM[n.id].name}. He has a friendly face and a bottle in his coat.`, [
        { label: 'Take the shortcut', icon: 'compass', act: () => {
          if (chance(0.55)) { const g = Math.min(rint(15, 30), n.mile - s.miles - 1); s.miles += Math.max(0, g); ev('It worked', `The shortcut saved about ${g} miles.`, 'good'); }
          else { const d = rint(2, 4); ev('Lost on the shortcut', `The "shortcut" ran into a gully. It took ${plural(d, 'day')} to get back to the road.`, 'bad'); passDays(d); }
        } },
        { label: 'Stay on the road', icon: 'walk' },
      ]);
    } },
    { w: 0.8, run() {
      choice('A family in need', 'party', 'A family beside the trail has run out of food. Their youngest is sick. They ask if you can spare anything.', [
        { label: 'Share 30 lbs of food', icon: 'food', disabled: s.food < 30, act: () => {
          s.food -= 30;
          if (chance(0.5)) { s.medicine++; ev('Thank you', 'They had nothing but a bottle of medicine, and they insisted you take it.', 'good'); }
          else ev('Thank you', 'They thank you over and over. The children wave until you are out of sight.', 'good');
        } },
        { label: 'Keep moving', icon: 'walk' },
      ]);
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
    { w: mode === 'travel' && plains && mo <= 5 ? 0.9 : 0, run() {
      choice('Stuck in mud', 'wagon', 'The wheels are sunk to the hubs.', [
        { label: 'Hitch every ox and pull', icon: 'oxen', act: () => { s.oxenHealth = clamp(s.oxenHealth - 14, 0, 100); ev('Pulled free', 'The oxen strained and the wagon lurched out. The team is worn out.'); } },
        { label: 'Unload and push (1 day)', icon: 'party', act: () => { ev('Pushed free', 'You unloaded everything, pushed the wagon out and loaded it again. It took all day.'); passDays(1); } },
      ]);
    } },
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
  if (tone === 'bad') s.stats.riverMishap = true;
  log(`${title} at ${L.name}.`, tone);
  if (lines.length) queueModal({ title, tone, icon: 'river', body: lines.map((l) => `<p>${l}</p>`).join('') });
  s.riverDone = true;
  s.river = null;
  return { ok: tone === 'good', title };
}

// ---------- trading ----------
const TITEMS = ['oxen', 'food', 'clothing', 'ammo', 'wheel', 'axle', 'tongue', 'medicine'];
const amtFor = (it) => ({ oxen: 1, food: rint(4, 12) * 10, clothing: rint(1, 3), ammo: rint(2, 5) * 10, wheel: 1, axle: 1, tongue: 1, medicine: rint(1, 2) })[it];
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
  bump('trades');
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
  rows.push([plural(s.medicine, 'bottle') + ' of medicine', s.medicine * 2]);
  rows.push([`${money(s.money)} cash`, Math.floor(s.money / 5)]);
  const gp = goalPoints();
  if (gp) rows.push([plural(Object.keys(s.goals).length, 'trail goal'), gp]);
  const sub = rows.reduce((t, r) => t + r[1], 0);
  return { rows, sub, total: Math.round(sub * s.mult) };
}

export const routeEnd = () => route()[route().length - 1];

// ---------- choice events ----------
/** Queue a dialog with big choice buttons. Each option: { label, icon, act, disabled }. */
function choice(title, ic, body, options) {
  queueModal({
    title, icon: ic, tone: 'lm', body: `<p>${body}</p>`,
    buttons: options.map((o) => ({ label: `${icon(o.icon || 'check', 22)}<span>${o.label}</span>`, cls: 'big', act: o.act, disabled: o.disabled })),
  });
  log(title + '.');
}

// ---------- medicine and riding ----------
/** Treat a sick or hurt traveler. Returns a short result line, or null if it can't be done. */
export function useMedicine(p) {
  const s = state;
  if (!p.alive || !p.sick || s.medicine < 1) return null;
  s.medicine--;
  const injury = p.sick.name.startsWith('a ');
  p.sick.days = injury ? Math.max(1, p.sick.days - 5) : Math.max(1, Math.ceil(p.sick.days / 3));
  p.sick.sev = Math.round(p.sick.sev * 0.6);
  p.health = clamp(p.health + 10, 0, 100);
  bump('cures');
  log(`Gave ${p.name} medicine for ${p.sick.name.replace(/^a /, '')}.`, 'good');
  return `${p.name} is feeling better already.`;
}

// ---------- the interactive river crossing ----------
/** Apply the result of the river-crossing game: hits on debris and whether the wagon was swept away. */
export function crossingResult(method, { hits, swept }) {
  const s = state, L = LM[curLm().id];
  const lines = [];
  let title = 'Safely across', tone = 'good';
  if (swept) {
    title = 'The wagon was swept away'; tone = 'bad';
    const f = Math.round(s.food * rnd(0.25, 0.5)), c = Math.min(s.clothing, rint(1, 3)), a = Math.min(s.ammo, rint(2, 6) * 10);
    s.food -= f; s.clothing -= c; s.ammo -= a;
    lines.push(`The current tore the wagon downstream before you dragged it ashore. You lost ${f} lbs of food, ${plural(c, 'set')} of clothing and ${a} rounds.`);
    if (s.oxen > 1 && chance(0.4)) { s.oxen--; lines.push('One ox drowned.'); }
    if (chance(0.3) && alive().length) {
      queueModal({ title, tone, icon: 'river', body: lines.map((l) => `<p>${l}</p>`).join('') });
      lines.length = 0;
      killPerson(pick(alive()), 'drowning');
    }
    passDays(1);
  } else if (hits) {
    title = 'Across, but battered'; tone = 'bad';
    const lost = [];
    for (let i = 0; i < hits; i++) {
      const it = pick(['food', 'food', 'clothing', 'ammo']);
      const n = it === 'food' ? Math.round(s.food * rnd(0.04, 0.09)) : it === 'ammo' ? Math.min(s.ammo, 10) : Math.min(s.clothing, 1);
      if (n) { addAmt(it, -n); lost.push(fmtAmt(it, n)); }
    }
    lines.push(`Driftwood slammed the wagon ${plural(hits, 'time')}. ${lost.length ? `Lost: ${lost.join(', ')}.` : 'Nothing was lost.'}`);
  } else {
    lines.push(`A clean crossing of ${L.name.replace(' Crossing', '')}. ${method === 'float' ? 'The caulked wagon floated like a boat.' : 'The oxen never lost their footing.'}`);
  }
  if (tone === 'bad') s.stats.riverMishap = true;
  log(`${title} at ${L.name}.`, tone);
  if (lines.length) queueModal({ title, tone, icon: 'river', body: lines.map((l) => `<p>${l}</p>`).join('') });
  s.riverDone = true;
  s.river = null;
}

// ---------- repairs from the repair game ----------
export function finishRepair(ok) {
  const s = state, part = s.broken;
  advanceDay('wait', { noEvents: true });
  if (ok) { s.broken = null; log(`Repaired the ${part}.`, 'good'); }
  else log(`Repairs on the ${part} failed.`, 'bad');
}

// ---------- trail finds and hazards ----------
export const FINDS = {
  berries: { good: true, w: 4, label: 'Berries' },
  herbs: { good: true, w: 2.2, label: 'Herbs' },
  crate: { good: true, w: 1.8, label: 'Lost cargo' },
  spring: { good: true, w: 1.4, label: 'Fresh spring' },
  pouch: { good: true, w: 1.3, label: 'Shot pouch' },
  snake: { good: false, w: 2.4, label: 'Rattlesnake' },
  boulder: { good: false, w: 2, label: 'Boulder' },
};
/** Collect a find (or clear a hazard). Returns the short "+12 food" style text. */
export function collectFind(kind) {
  const s = state;
  if (kind === 'snake') { bump('snakes'); return 'Snake chased off'; }
  if (kind === 'boulder') return 'Rock cleared';
  bump('finds');
  if (kind === 'berries') { const n = rint(8, 22); s.food += n; return `+${n} lbs food`; }
  if (kind === 'herbs') { s.medicine++; return '+1 medicine'; }
  if (kind === 'spring') { alive().forEach((p) => (p.health = clamp(p.health + 4, 0, 100))); return '+4 health'; }
  if (kind === 'pouch') { const n = rint(1, 2) * 10; s.ammo += n; return `+${n} rounds`; }
  const it = pick(['food', 'clothing', 'ammo', 'wheel', 'axle', 'tongue']);
  const n = { food: rint(20, 40), clothing: 1, ammo: 20, wheel: 1, axle: 1, tongue: 1 }[it];
  addAmt(it, n);
  return '+' + fmtAmt(it, n);
}
/** A hazard the player didn't clear reached the wagon. */
export function hazardHit(kind) {
  const s = state;
  if (kind === 'snake' && chance(0.45)) {
    const c = alive().filter((p) => !p.sick);
    if (!c.length) return;
    const p = pick(c);
    p.sick = { ...INJURIES[0], days: rint(3, 6) };
    p.health = clamp(p.health - 12, 1, 100);
    ev(`${p.name} was bitten`, `A rattlesnake struck from the grass beside the trail. ${p.name} has a snakebite. Medicine will help.`, 'bad');
  }
  if (kind === 'boulder' && chance(0.4)) {
    const part = pick(['wheel', 'axle', 'tongue']);
    if (s.parts[part] > 0) { s.parts[part]--; ev(`Broken wagon ${part}`, `The wagon slammed into a boulder and cracked a ${part}. You fitted a spare.`); }
    else { s.broken = part; ev(`Broken wagon ${part}`, `The wagon hit a boulder and broke a ${part}. You have no spare. Repair it or trade for one.`, 'bad'); }
  }
}

// ---------- camp duties ----------
export const DUTIES = [
  { id: 'rest', icon: 'rest', label: 'Rest', note: 'Heals the most. The only job for the sick.' },
  { id: 'forage', icon: 'forage', label: 'Forage', note: 'Gather roots, greens and berries for food.' },
  { id: 'oxen', icon: 'oxen', label: 'Oxen', note: 'Graze and water the team.' },
  { id: 'repair', icon: 'repair', label: 'Repair', note: 'Mend a broken part, or whittle a spare.' },
  { id: 'herbs', icon: 'herbs', label: 'Herbs', note: 'Chance of medicine.' },
  { id: 'scout', icon: 'scout', label: 'Scout', note: 'Fewer surprises for 3 days.' },
  { id: 'cook', icon: 'camp', label: 'Cook', note: 'Everyone heals a little. Uses extra food.' },
];
/** Spend a night in camp. assign: array of duty ids, one per party member (dead members ignored). Returns result lines. */
export function campNight(assign) {
  const s = state, reg = region(), mo = date().getMonth();
  const out = [];
  advanceDay('wait', { noEvents: true });
  const people = s.party.map((p, i) => [p, assign[i]]).filter(([p]) => p.alive);
  const cooks = people.filter(([, d]) => d === 'cook').length;
  for (const [p, d] of people) {
    if (d === 'rest' || p.sick) {
      p.health = clamp(p.health + (p.sick ? 6 : 8), 0, 100);
      if (p.sick) p.sick.days = Math.max(1, p.sick.days - 1);
      out.push({ icon: 'rest', text: `${p.name} rested` });
    } else if (d === 'forage') {
      const n = rint(5, 14) + (mo >= 5 && mo <= 8 ? 8 : 0) + (reg === 'desert' ? -4 : 0);
      s.food += Math.max(2, n);
      out.push({ icon: 'forage', text: `${p.name} gathered ${Math.max(2, n)} lbs of food` });
    } else if (d === 'oxen') {
      s.oxenHealth = clamp(s.oxenHealth + 12, 0, 100);
      out.push({ icon: 'oxen', text: `${p.name} tended the oxen` });
    } else if (d === 'repair') {
      if (s.broken) {
        if (chance(s.prof === 'smith' ? 0.75 : 0.4)) { out.push({ icon: 'repair', text: `${p.name} repaired the ${s.broken}` }); log(`${p.name} repaired the ${s.broken}.`, 'good'); s.broken = null; }
        else out.push({ icon: 'repair', text: `${p.name} worked on the ${s.broken}, but it still won't hold` });
      } else if (chance(reg === 'forest' || reg === 'cascades' ? 0.4 : 0.2)) {
        const part = pick(['tongue', 'axle']);
        s.parts[part]++;
        out.push({ icon: 'repair', text: `${p.name} whittled a spare ${part}` });
      } else out.push({ icon: 'repair', text: `${p.name} greased the axles and checked the wheels` });
    } else if (d === 'herbs') {
      if (chance(reg === 'desert' ? 0.3 : 0.5)) { s.medicine++; out.push({ icon: 'herbs', text: `${p.name} found medicinal herbs (+1 medicine)` }); }
      else out.push({ icon: 'herbs', text: `${p.name} searched for herbs but found none` });
    } else if (d === 'scout') {
      s.scouted = 3;
      const n = nextLm();
      out.push({ icon: 'scout', text: `${p.name} scouted the trail: ${n ? `${Math.round(n.mile - s.miles)} miles to ${LM[n.id].name}` : 'the end is near'}` });
    } else if (d === 'cook') {
      out.push({ icon: 'camp', text: `${p.name} cooked supper` });
    }
  }
  if (cooks) {
    const need = alive().length;
    if (s.food >= need) {
      s.food -= need;
      alive().forEach((p) => (p.health = clamp(p.health + 5, 0, 100)));
      out.push({ icon: 'heart', text: 'A hot meal lifted everyone (+5 health)' });
    }
  }
  log('Made camp for the night.');
  return out;
}

// ---------- landmark activities ----------
export const LM_TASKS = {
  bigblue: { label: 'Fill barrels at Alcove Spring', icon: 'spring', run: () => { alive().forEach((p) => (p.health = clamp(p.health + 6, 0, 100))); return 'Cold, clean water. Everyone feels better (+6 health).'; } },
  kearny: { label: 'Mail a letter home', icon: 'letter', goal: 'letter', run: () => { state.money = Math.max(0, state.money - 0.25); return 'For 25 cents the post carries your letter east. Someone back home will know you made it this far.'; } },
  chimney: { label: 'Sketch Chimney Rock', icon: 'pencil', game: 'sketch', goal: 'sketch' },
  laramie: { label: 'Trade for moccasins', icon: 'clothing', run: () => {
    if (state.money < 6) return null;
    state.money -= 6; state.clothing += 2;
    return 'A Lakota woman trades you two pairs of beaded moccasins and leggings for $6 in goods (+2 clothing).';
  } },
  indrock: { label: 'Carve your mark', icon: 'chisel', game: 'carve', goal: 'carve' },
  southpass: { label: 'Drink from Pacific Springs', icon: 'spring', goal: 'divide', run: () => { alive().forEach((p) => (p.health = clamp(p.health + 4, 0, 100))); return 'The first water you have tasted that flows to the Pacific (+4 health).'; } },
  soda: { label: 'Taste the springs', icon: 'spring', goal: 'soda', run: () => { alive().forEach((p) => (p.health = clamp(p.health + 5, 0, 100))); return 'It fizzes on the tongue. The children ask for more (+5 health).'; } },
  ashhollow: { label: 'Rest in the ash grove', icon: 'herbs', run: () => { alive().forEach((p) => (p.health = clamp(p.health + 6, 0, 100))); state.oxenHealth = clamp(state.oxenHealth + 10, 0, 100); return 'Shade, cold springs and green grass. People and oxen both recover a little (+6 health).'; } },
  courthouse: { label: 'Climb Courthouse Rock', icon: 'scout', run: () => { state.scouted = Math.max(state.scouted, 4); return 'From the top you can see Chimney Rock and the trail for miles. Fewer surprises for the next few days.'; } },
  scotts: { label: "Robidoux's blacksmith ($5)", icon: 'repair', run: () => {
    if (state.money < 5) return null;
    state.money -= 5; state.broken = null; state.parts.wheel++;
    return 'The smith checks every iron on the wagon and sells you a spare wheel (+1 spare wheel).';
  } },
  iceslough: { label: 'Dig for ice', icon: 'spring', goal: 'ice', run: () => { alive().forEach((p) => (p.health = clamp(p.health + 5, 0, 100))); return 'A foot under the sod: ice! Cold water for everyone (+5 health).'; } },
  salmonfalls: { label: 'Trade for salmon', icon: 'fish', run: () => {
    if (state.clothing >= 1) { state.clothing--; state.food += 80; bump('trades'); return 'One shirt buys 80 lbs of dried salmon (+80 lbs food, -1 clothing).'; }
    if (state.money >= 4) { state.money -= 4; state.food += 60; return 'Four dollars buys 60 lbs of dried salmon (+60 lbs food).'; }
    return null;
  } },
  granderonde: { label: 'Graze the team', icon: 'oxen', run: () => { passDays(1); state.oxenHealth = clamp(state.oxenHealth + 35, 0, 100); return 'A full day on deep grass. The oxen are fat and strong again (+35 oxen health).'; } },
  bluemts: { label: 'Cut timber for a spare axle', icon: 'timber', run: () => { passDays(1); state.parts.axle++; return 'A day with the axe gives you a stout new axle (+1 spare axle).'; } },
};
/** Do a one-time landmark activity that doesn't need a minigame. Returns the result text or null. */
export function doLandmarkTask(id) {
  const s = state, t = LM_TASKS[id];
  if (!t || s.tasksDone[id]) return null;
  const text = t.run ? t.run() : '';
  if (text === null) return null;
  s.tasksDone[id] = true;
  if (t.goal) award(t.goal);
  log(t.label + '.', 'good');
  return text;
}
export function completeTaskGame(id) {
  const t = LM_TASKS[id];
  state.tasksDone[id] = true;
  if (t.goal) award(t.goal);
  log(t.label + '.', 'good');
}

// ---------- choices that happen on arrival at certain landmarks ----------
/** Steep descents that must be handled on arrival. Queues a choice, if this landmark has one. */
export function arrivalChoice(id) {
  const s = state;
  const hill = (title, body) => choice(title, 'mountain', body, [
    { label: 'Lower the wagon on ropes <small>Slow and safe, half a day</small>', icon: 'party', act: () => { alive().forEach((p) => (p.health = clamp(p.health - 3, 1, 100))); ev('Safely down', 'Hand over hand, the men let the wagon down the slope. Everyone is worn out.', 'good'); } },
    { label: 'Lock the wheels and drive down <small>Fast, risky</small>', icon: 'wagon', act: () => {
      if (chance(0.4)) {
        const part = pick(['wheel', 'axle', 'tongue']);
        if (s.parts[part] > 0) { s.parts[part]--; ev('Rough ride', `The wagon skidded and cracked a ${part}. You fitted a spare at the bottom.`, 'bad'); }
        else { s.broken = part; ev('Runaway wagon', `The wagon slid out of control and broke a ${part}. You have no spare.`, 'bad'); }
      } else ev('Made it', 'The wagon slid and bucked, but it reached the bottom in one piece.', 'good');
    } },
  ]);
  if (id === 'ashhollow') hill('Windlass Hill', 'The trail drops down a slope so steep the oxen can barely stand. Ash Hollow is at the bottom.');
  if (id === 'bluemts') hill('A steep descent', 'The road off the ridge plunges down through the timber. Other trains have left tree stumps scarred by ropes.');
}

// ---------- talking to people at a stop ----------
/** Hear a local's story. Returns true the first time (it counts toward the Storyteller goal). */
export function hearStory(lmId, i) {
  const key = `story:${lmId}:${i}`;
  if (state.tasksDone[key]) return false;
  state.tasksDone[key] = true;
  bump('stories');
  return true;
}
export const scoutAsked = () => !!state.tasksDone[`scout:${state.legIdx}`];
const foodNeedFor = (days) => Math.round(RATION_LBS[state.rations] * alive().length * days);
/** Ask a scout about the road ahead. Returns report lines { icon, text }; fewer surprises for a few days. */
export function askScout() {
  const s = state, r = route();
  s.tasksDone[`scout:${s.legIdx}`] = true;
  s.scouted = Math.max(s.scouted, 3);
  const out = [];
  const n = nextLm();
  const mo = date().getMonth();
  if (n) out.push({ icon: 'map', text: `${Math.round(n.mile - s.miles)} miles to ${LM[n.id].name}, about ${plural(Math.max(1, Math.round((n.mile - s.miles) / 15)), 'day')} at a steady pace.` });
  const river = r.slice(s.legIdx + 1).find((l) => LM[l.id].kind === 'river');
  if (river) {
    const R = LM[river.id].river;
    const k = mo === 4 || mo === 5 ? 1.3 : mo === 3 || mo === 6 ? 1.1 : mo >= 8 ? 0.75 : 1;
    const lo = Math.round(R.depth[0] * k * 10) / 10, hi = Math.round(R.depth[1] * k * 10) / 10;
    const advice = hi > 3.5 ? (R.ferry ? `Take the ferry ($${R.ferry}).` : R.guide ? 'Hire a guide.' : 'Caulk and float it, or wait for it to drop.') : 'It can be forded.';
    out.push({ icon: 'river', text: `${LM[river.id].name} runs ${lo} to ${hi} ft deep this time of year, ${river.mile - s.miles} miles on. ${advice}` });
  }
  const aheadReg = n ? REGION_OF[n.id] : region();
  out.push({ icon: 'oxen', text: aheadReg === 'desert' || mo >= 8 ? 'Grass is thin ahead. Rest the oxen when you can.' : 'Good grass ahead for the oxen.' });
  const mountains = r.slice(s.legIdx + 1, s.legIdx + 4).some((l) => ['rockies', 'forest', 'cascades'].includes(REGION_OF[l.id]));
  if (mountains && mo >= 8) out.push({ icon: 'snow', text: 'Mountains ahead, and it is getting late. Snow could come any week. Keep warm clothes handy.' });
  if (s.food < foodNeedFor(14)) out.push({ icon: 'food', text: 'You look short of food for the next two weeks. Hunt or fish before you go on.' });
  log('Got news of the road ahead from a scout.');
  return out;
}
export const healerUsed = () => !!state.tasksDone[`healer:${state.legIdx}`];
/** A healer treats one sick traveler for $3, or a set of clothing if you have no money. Returns a result line or null. */
export function healerTreat(p) {
  const s = state;
  if (!p.alive || !p.sick || healerUsed()) return null;
  if (s.money >= 3) s.money -= 3;
  else if (s.clothing >= 1) s.clothing--;
  else return null;
  s.tasksDone[`healer:${s.legIdx}`] = true;
  p.sick.days = 1;
  p.sick.sev = Math.round(p.sick.sev * 0.4);
  p.health = clamp(p.health + 15, 0, 100);
  log(`A healer treated ${p.name}.`, 'good');
  return `${p.name} is resting easier. The worst has passed.`;
}
