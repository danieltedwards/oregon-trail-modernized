// The main screen: map on top, the trail strip where you click finds, then party, supplies and actions.
import { $, esc, money, plural, fmtDate, rint, chance, pick, pickW, clamp } from '../util.js';
import { LM, RATION_LBS } from '../data.js';
import {
  state, ui, date, route, totalMiles, curLm, nextLm, atLm, alive, avgHealth, healthLabel, log, haveAmt, fmtAmt, foodPerDay, saveGame, region,
} from '../state.js';
import {
  advanceDay, arrivalChoice, weatherLabel, genRiver, crossRiver, crossingResult, waitAtRiver, finishRepair, genOffer, acceptOffer,
  useMedicine, collectFind, hazardHit, FINDS, LM_TASKS, doLandmarkTask, completeTaskGame, hearStory, askScout, scoutAsked, healerTreat, healerUsed,
} from '../sim.js';
import { GOALS, PROGRESS_OF, progress, award, bump, checkArrival } from '../goals.js';
import { attachScene, scene, spawnFind, findAt, popText, ZOOMS } from '../scene.js';
import { updateMap, openMapView, routeCompareSVG, focusOf } from '../map.js';
import { icon, portrait } from '../icons.js';
import { openModal, queueModal, drain, pendingCount, toast } from '../modal.js';
import { show } from './show.js';
import { storeScreen } from './store.js';
import { huntIntro } from './hunt.js';
import { raftIntro } from './raft.js';
import { campScreen } from './camp.js';
import { crossingGame, repairGame, forageGame, fishGame, dotsGame } from './games.js';
import { crossingCutscene } from './cutscene.js';
import { finish, gameOver } from './end.js';

let travelTimer = null;
const DAY_MS = 3000; // one trail day at 1x speed

export function stopTravel() {
  if (state) state.traveling = false;
  clearTimeout(travelTimer);
}
/** Show any queued dialogs, then end the game or refresh (or run `next`). */
export function settle(next) {
  drain(() => {
    if (!alive().length) return gameOver();
    if (next) next();
    else refreshTravel();
  });
}
/** Leave a minigame or sub-screen and come back to the trail. */
export function backToTrail(next) {
  travelScreen();
  settle(next);
}

// ---------- layout ----------
export function travelScreen() {
  show('travel', `<h2 class="sr-only">On the trail</h2>
  <div class="topbar" id="topbar"></div>
  <div class="scene-wrap strip" id="sceneSlot">
    <div class="scene-label"><span class="tag" id="locTag"></span></div>
    <div class="zoom-ctl"><button class="mbtn" id="zOut" aria-label="Zoom out">${icon('minus', 18)}</button><button class="mbtn" id="zIn" aria-label="Zoom in">${icon('plus', 18)}</button></div>
  </div>
  <div class="progress-row"><div class="trailbar" id="trailbar" role="img" aria-label="Progress along the trail"></div>
    <button class="chip btnchip" id="bMap">${icon('map', 16)} Map</button></div>
  <div class="trail-ctl">
    <p class="hint">${icon('info', 14)}<span>Tap berries and crates to collect. Tap snakes and rocks to clear them.</span></p>
    <button class="speed" id="bSpeed" aria-label="Travel speed"></button>
    <button class="go" id="bGo"></button>
  </div>
  <section class="party-row" id="party" aria-label="Your party"></section>
  <section class="supplies" id="supplies" aria-label="Supplies"></section>
  <section class="levers">
    <div class="seg" role="group" aria-label="Pace"><span class="seg-l">${icon('pace', 16)} Pace</span><span id="segPace"></span></div>
    <div class="seg" role="group" aria-label="Rations"><span class="seg-l">${icon('rations', 16)} Rations</span><span id="segRat"></span></div>
  </section>
  <section class="dock" id="dock" aria-label="Things to do"></section>
  <details class="journal panel" id="journalBox"><summary>${icon('journal', 16)} Journal</summary><ol id="journal"></ol></details>`);
  attachScene($('#sceneSlot'));
  const zoomBy = (dir) => { const i = ZOOMS.indexOf(scene.zoom); scene.zoom = ZOOMS[clamp((i < 0 ? 2 : i) + dir, 0, ZOOMS.length - 1)]; try { localStorage.setItem('westbound1848.zoom', scene.zoom); } catch { /* ignore */ } };
  $('#zOut').onclick = () => zoomBy(-1);
  $('#zIn').onclick = () => zoomBy(1);
  $('#bMap').onclick = () => openMapView();
  scene.canvas.onpointerdown = (e) => {
    const hit = findAt(e.clientX, e.clientY);
    if (!hit) return;
    hit.f.hit = true;
    const text = collectFind(hit.f.kind);
    popText(hit.x, hit.y - 20, text, FINDS[hit.f.kind].good);
    refreshTravel(true);
  };
  scene.onHazard = (kind) => {
    if (!state || !state.traveling) return;
    const before = pendingCount();
    hazardHit(kind);
    const g = scene.geom;
    if (g) popText(g.wagonX - 120 * g.k, g.ty - 40 * g.k, kind === 'snake' ? 'Snake!' : 'Bump!', false);
    if (pendingCount() > before) { stopTravel(); refreshTravel(); settle(); }
  };
  $('#bGo').onclick = () => primary().fn();
  $('#bSpeed').onclick = () => { state.speed = state.speed === 1 ? 2 : 1; refreshTravel(true); };
  refreshTravel();
}

/** Redraw the panels. light=true skips the map and journal (used for quick updates). */
export function refreshTravel(light = false) {
  if (ui.screen !== 'travel' || !state) return;
  const s = state, c = curLm(), n = nextLm(), at = atLm(), d = date();
  $('#locTag').innerHTML = at ? `${icon('map', 14)} ${c.id === 'independence' && s.day === 0 ? 'Independence, Missouri' : `At ${esc(LM[c.id].name)}`}`
    : `${icon('map', 14)} ${Math.round(n.mile - s.miles)} mi to ${esc(LM[n.id].name)}`;
  const p = primary();
  $('#bGo').className = 'go ' + (s.traveling ? 'stop' : '');
  $('#bGo').innerHTML = `${icon(p.icon, 26)}<span>${p.label}</span>`;
  $('#bSpeed').innerHTML = `${icon('fast', 14)} ${s.speed}×`;
  $('#bSpeed').setAttribute('aria-label', `Travel speed ${s.speed}×`);
  renderTop(d);
  renderParty();
  renderSupplies();
  renderLevers();
  renderDock();
  if (!light) {
    updateMap();
    renderTrailbar();
    $('#journal').innerHTML = s.log.slice(0, 80).map((e) => `<li class="${e.tone}"><span class="d">${e.d}</span><span>${esc(e.text)}</span></li>`).join('');
  }
  flushGoals();
  if (!s.traveling) saveGame();
}

function renderTrailbar() {
  const s = state, r = route(), tot = totalMiles(), pc = (m) => ((m / tot) * 100).toFixed(2) + '%';
  $('#trailbar').innerHTML = `<div class="line"></div><div class="done" style="width:${pc(s.miles)}"></div>
  ${r.map((l, i) => `<div class="tick ${i <= s.legIdx ? 'passed' : ''} ${LM[l.id].kind === 'river' ? 'river' : ''} ${LM[l.id].store ? 'fort' : ''}" style="left:${pc(l.mile)}" title="${esc(LM[l.id].name)}"></div>`).join('')}
  ${s.deaths.map((d) => `<span class="cross" style="left:${pc(d.mile)}" title="${esc(d.name)}">†</span>`).join('')}
  <div class="wag" style="left:${pc(s.miles)}"></div>
  <div class="ends"><span>${esc(LM[curLm().id].name)}</span><span>${nextLm() ? `${Math.round(nextLm().mile - s.miles)} mi to ${esc(LM[nextLm().id].name)}` : ''}</span></div>`;
}

function renderTop(d) {
  const s = state, w = s.weather;
  const wi = { clear: 'sun', cloudy: 'cloud', rain: 'rain', storm: 'storm', snow: 'snow', blizzard: 'snow' }[w.kind];
  const got = Object.keys(s.goals).length;
  const h = avgHealth();
  $('#topbar').innerHTML = `
    <span class="chip">${icon('compass', 16)} ${fmtDate(d)}</span>
    <span class="chip" title="${esc(weatherLabel(w))}">${icon(wi, 16)} ${w.t}°F</span>
    <span class="chip ${h < 50 ? 'bad' : ''}" title="Party health">${icon('heart', 16)} ${healthLabel(h)}</span>
    <span class="chip">${icon('wagon', 16)} ${s.miles} / ${totalMiles()} mi</span>
    <span class="grow"></span>
    <button class="chip btnchip" id="bGoals">${icon('star', 16)} Goals ${got}/${GOALS.length}</button>
    <button class="chip btnchip" id="bJournal">${icon('journal', 16)} Journal</button>`;
  $('#bGoals').onclick = goalsModal;
  $('#bJournal').onclick = () => { const j = $('#journalBox'); j.open = true; j.scrollIntoView({ behavior: 'smooth' }); };
}

function renderParty() {
  const s = state;
  $('#party').innerHTML = s.party.map((p, i) => {
    const col = p.health >= 70 ? 'var(--good)' : p.health >= 40 ? 'var(--warn)' : 'var(--danger)';
    const badge = !p.alive ? icon('grave', 14) : p.sick ? icon(p.sick.name.startsWith('a ') ? 'injury' : 'sick', 14) : p.riding ? icon('ride', 14) : '';
    const status = !p.alive ? 'Died' : p.sick ? p.sick.name.replace(/^a /, '') : p.riding ? 'Riding' : healthLabel(p.health);
    return `<button class="pcard2 ${p.alive ? '' : 'dead'} ${p.sick ? 'sick' : ''}" data-i="${i}" ${p.alive ? '' : 'disabled'} aria-label="${esc(p.name)}, ${esc(status)}">
      <span class="pic">${portrait(i, 48)}${badge ? `<span class="badge">${badge}</span>` : ''}</span>
      <span class="pname">${esc(p.name.split(' ')[0])}</span>
      <span class="pbar"><i style="width:${p.alive ? p.health : 0}%;background:${col}"></i></span>
      <span class="pstat">${esc(status)}</span></button>`;
  }).join('');
  document.querySelectorAll('#party .pcard2').forEach((b) => (b.onclick = () => personSheet(+b.dataset.i)));
}

function renderSupplies() {
  const s = state, per = foodPerDay();
  const parts = s.parts.wheel + s.parts.axle + s.parts.tongue;
  const items = [
    ['food', `${s.food}`, 'lbs', per ? `${Math.floor(s.food / per)} days` : '', s.food < per * 7],
    ['oxen', s.oxen, 'oxen', s.oxenHealth >= 70 ? 'strong' : s.oxenHealth >= 40 ? 'tired' : 'weak', s.oxen < 4 || s.oxenHealth < 40],
    ['clothing', s.clothing, 'sets', '', s.clothing < alive().length * 2],
    ['ammo', s.ammo, 'rounds', '', s.ammo < 20],
    ['medicine', s.medicine, 'bottles', '', false],
    ['parts', parts, 'spares', s.broken ? `${s.broken} broken` : '', !!s.broken],
    ['money', money(s.money), '', '', false],
  ];
  $('#supplies').innerHTML = items.map(([ic, v, unit, sub, warn]) => `<button class="sup ${warn ? 'warn' : ''}" data-k="${ic}">${icon(ic, 22)}<b>${v}</b><span>${unit}${sub ? ` · ${sub}` : ''}</span></button>`).join('');
  document.querySelectorAll('#supplies .sup').forEach((b) => (b.onclick = suppliesModal));
}

function renderLevers() {
  const s = state;
  const seg = (host, cur, opts, set) => {
    $(host).innerHTML = opts.map(([v, label, tip]) => `<button class="${cur === v ? 'on' : ''}" title="${tip}" aria-pressed="${cur === v}">${label}</button>`).join('');
    $(host).querySelectorAll('button').forEach((b, i) => (b.onclick = () => { set(opts[i][0]); refreshTravel(true); }));
  };
  seg('#segPace', s.pace, [[1, 'Steady', 'About 8 hours a day'], [2, 'Hard', '12 hours a day, health slowly drops'], [3, 'Grueling', '16 hours a day, dangerous']], (v) => (s.pace = v));
  seg('#segRat', s.rations, [[3, 'Filling', '2 lbs per person a day'], [2, 'Meager', '1½ lbs per person a day'], [1, 'Bare', '1 lb per person a day']], (v) => (s.rations = v));
}

/** The big main button: what the wagon should do next. */
function primary() {
  const s = state, c = curLm(), L = LM[c.id], at = atLm();
  if (s.traveling) return { label: 'Stop', icon: 'pause', fn: () => { stopTravel(); refreshTravel(); } };
  if (s.broken) return { label: 'Repair', icon: 'repair', fn: repair };
  if (at && L.kind === 'river' && !s.riverDone) return { label: 'Cross', icon: 'river', fn: riverModal };
  if (at && c.id === 'southpass' && !s.branch) return { label: 'Choose road', icon: 'compass', fn: branchModal };
  if (at && c.id === 'dalles' && !s.final) return { label: 'Last leg', icon: 'compass', fn: finalModal };
  return { label: 'Travel', icon: 'play', fn: travelOn };
}

function renderDock() {
  const s = state, c = curLm(), L = LM[c.id], at = atLm(), tr = s.traveling;
  const task = at && LM_TASKS[c.id] && !s.tasksDone[c.id] ? LM_TASKS[c.id] : null;
  const fishable = !(nextLm()?.dry && !at) && s.weather.kind !== 'blizzard';
  const tiles = [];
  if (task) tiles.push(['task', task.icon, task.label, 'hot', runTask]);
  if (at && L.store) tiles.push(['store', 'store', 'Store', '', () => storeScreen(false)]);
  if (at && L.tips.length) tiles.push(['talk', 'talk', 'Talk', alive().some((p) => p.sick) && !healerUsed() ? 'hot' : '', talk]);
  tiles.push(['camp', 'camp', 'Make camp', '', () => campScreen()]);
  tiles.push(['hunt', 'hunt', 'Hunt', '', huntIntro]);
  tiles.push(['fish', 'fish', 'Fish', fishable ? '' : 'off', fishable ? () => confirmDay('Go fishing?', 'fish', 'Fishing takes the day.', () => fishGame(fishDone)) : null]);
  tiles.push(['forage', 'forage', 'Forage', '', () => confirmDay('Go foraging?', 'forage', 'Gathering takes the day.', () => forageGame(forageDone))]);
  tiles.push(['trade', 'trade', 'Trade', '', tradeModal]);
  tiles.push(['map', 'map', 'Trail list', '', mapModal]);
  $('#dock').innerHTML = tiles.map(([id, ic, label, cls]) => `<button class="tile ${cls}" id="t-${id}" ${tr || s.busy || cls === 'off' ? 'disabled' : ''}>${icon(ic, 28)}<span>${label}</span>${cls === 'hot' ? '<i class="new">New</i>' : ''}</button>`).join('')
    + (tr ? '<p class="dock-note">Stop the wagon to camp, hunt, fish or trade.</p>' : '');
  tiles.forEach(([id, , , , fn]) => { const el = $('#t-' + id); if (el && fn) el.onclick = fn; });
}

function flushGoals() {
  const s = state;
  while (s.newGoals.length) {
    const g = GOALS.find((x) => x.id === s.newGoals.shift());
    if (g) toast(`${icon('star', 20)}<span><b>Goal: ${esc(g.title)}</b><small>+${g.pts} points</small></span>`, 'gold');
  }
}

// ---------- travel ----------
export function travelOn() {
  const s = state, c = curLm();
  if (s.broken) return repair();
  if (atLm() && c.id === 'southpass' && !s.branch) return branchModal();
  if (atLm() && c.id === 'dalles' && !s.final) return finalModal();
  if (s.oxen <= 0) {
    openModal({ title: 'No oxen', tone: 'bad', icon: 'oxen', body: '<p>Nothing is left to pull the wagon. Trade with other travelers for oxen.</p>', buttons: [{ label: `${icon('trade', 20)}<span>Trade</span>`, cls: 'big', act: tradeModal }, { label: 'Close' }] });
    return;
  }
  if (atLm()) {
    log(`Left ${LM[c.id].name}.`, 'lm');
    if (c.id === 'independence' && s.oxen >= 6 && s.clothing >= s.party.length * 2) award('outfit');
  }
  s.traveling = true;
  s.riverDone = false;
  s.tradeOffer = null;
  refreshTravel();
  clearTimeout(travelTimer);
  scene.dayLen = DAY_MS / s.speed / 1000;
  travelTimer = setTimeout(travelTick, 400);
}
function spawnFinds() {
  const reg = region();
  const w = Object.entries(FINDS).map(([k, f]) => ({ k, w: f.w * (k === 'boulder' && (reg === 'rockies' || reg === 'forest' || reg === 'cascades') ? 1.8 : 1) * (k === 'snake' && (reg === 'desert' || reg === 'highplains') ? 1.6 : 1) * (k === 'berries' && (date().getMonth() < 5 || date().getMonth() > 8) ? 0.4 : 1) }));
  if (chance(0.7)) spawnFind(pickW(w).k);
  if (chance(0.3)) spawnFind(pickW(w).k);
}
function travelTick() {
  const s = state;
  if (!s || !s.traveling || ui.screen !== 'travel') return;
  const r = advanceDay('travel');
  if (!r.arrived && !r.blocked) spawnFinds();
  if (pendingCount() || r.arrived || r.blocked || !alive().length) s.traveling = false;
  refreshTravel(!(r.arrived || r.blocked || !s.traveling));
  settle(() => {
    if (r.arrived) return onArrive();
    refreshTravel(true);
    if (s.traveling) { clearTimeout(travelTimer); scene.dayLen = DAY_MS / s.speed / 1000; travelTimer = setTimeout(travelTick, DAY_MS / s.speed); }
  });
}
function onArrive() {
  const s = state, c = curLm(), L = LM[c.id];
  s.traveling = false;
  s.riverDone = false;
  s.tradeOffer = null;
  log(`Arrived at ${L.name}.`, 'lm');
  checkArrival(c.id);
  if (c.id === 'valley') return finish();
  refreshTravel();
  let extra = '';
  if (c.id === 'indrock') {
    extra = s.goals.fourth ? `<p class="good-line">${icon('star', 16)} Here by the Fourth of July. You are on schedule!</p>` : `<p class="bad-line">${icon('sun', 16)} The Fourth has passed. You are behind schedule.</p>`;
  }
  if (L.kind === 'river') {
    genRiver();
    return riverModal();
  }
  arrivalChoice(c.id); // e.g. Windlass Hill: the descent comes before the stop
  if (pendingCount()) return settle(() => { refreshTravel(); arrivalCard(c, L, extra); });
  arrivalCard(c, L, extra);
}
function arrivalCard(c, L, extra) {
  const s = state;
  const task = LM_TASKS[c.id] && !s.tasksDone[c.id] ? LM_TASKS[c.id] : null;
  const things = [
    task && `<span class="chip">${icon(task.icon, 14)} ${esc(task.label)}</span>`,
    L.store && `<span class="chip">${icon('store', 14)} Store</span>`,
    L.tips.length && `<span class="chip">${icon('talk', 14)} People to talk to</span>`,
  ].filter(Boolean).join('');
  const buttons = [];
  if (task) buttons.push({ label: `${icon(task.icon, 22)}<span>${esc(task.label)}</span>`, cls: 'big hot', act: runTask });
  if (L.store) buttons.push({ label: `${icon('store', 22)}<span>Visit the store</span>`, cls: 'big', act: () => storeScreen(false) });
  buttons.push({ label: `${icon('map', 22)}<span>Look around</span>`, cls: 'big' });
  openModal({ title: esc(L.name), tone: 'lm', art: L.kind === 'mountain' ? 'hill' : false, icon: { fort: 'fort', rock: 'rock', town: 'town', pass: 'pass', spring: 'spring', mountain: 'mountain', falls: 'fish', meadow: 'herbs' }[L.kind] || 'map',
    body: `<p>${L.desc}</p>${extra}${things ? `<div class="chips">${things}</div>` : ''}`, buttons });
}

// ---------- party ----------
function personSheet(i) {
  const s = state, p = s.party[i];
  if (!p.alive) return;
  const status = p.sick ? `Suffering from ${p.sick.name.replace(/^a /, '')} · about ${plural(p.sick.days, 'day')} left` : healthLabel(p.health);
  const buttons = [];
  if (p.sick) buttons.push({ label: `${icon('medicine', 22)}<span>Give medicine <small>${s.medicine} left</small></span>`, cls: 'big', disabled: s.medicine < 1, act: () => {
    const r = useMedicine(p);
    if (r) toast(`${icon('medicine', 20)}<span>${esc(r)}</span>`, 'good');
    refreshTravel(true);
  } });
  buttons.push(p.riding
    ? { label: `${icon('walk', 22)}<span>Walk again <small>The wagon goes a little faster</small></span>`, cls: 'big', act: () => { p.riding = false; refreshTravel(true); } }
    : { label: `${icon('ride', 22)}<span>Ride in the wagon <small>Heals while traveling, slows the wagon 5%</small></span>`, cls: 'big', act: () => { p.riding = true; refreshTravel(true); } });
  buttons.push({ label: 'Close' });
  openModal({ title: esc(p.name), body: `<div class="person">${portrait(i, 88)}<div><div class="hp"><i style="width:${p.health}%"></i></div><p><b>${Math.round(p.health)}%</b> health</p><p class="muted">${esc(status)}</p></div></div>`, buttons });
}

// ---------- quick modals ----------
function confirmDay(title, ic, body, go) {
  openModal({ title, icon: ic, body: `<p>${body}</p>`, buttons: [{ label: `${icon(ic, 22)}<span>Let's go</span>`, cls: 'big hot', act: go }, { label: 'Not now' }] });
}
// ---------- talking to people ----------
/** "People here": locals with stories, a scout with news, a healer when someone is sick, a trader at forts and towns. */
function talk() {
  const s = state, c = curLm(), L = LM[c.id];
  const sick = alive().filter((p) => p.sick);
  const pic = (n) => portrait(Math.abs([...n].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7)) % 5, 40);
  const people = [];
  L.tips.forEach((tip, i) => {
    const [who] = tip.split(': ');
    const heard = !!s.tasksDone[`story:${c.id}:${i}`];
    people.push({ label: `${pic(who)}<span>${esc(cap(who))}<small>${heard ? `${icon('check', 12)} Heard` : 'Has a story to tell'}</small></span>`, act: () => story(i) });
  });
  people.push({ label: `${pic('scout' + c.id)}<span>A scout back from the trail<small>${scoutAsked() ? `${icon('check', 12)} Already asked` : 'News of the road ahead'}</small></span>`, act: scoutTalk });
  if (sick.length) {
    const who = L.kind === 'fort' ? 'The post surgeon' : 'An herb doctor';
    people.push({ label: `${pic(who)}<span>${who}<small>${healerUsed() ? `${icon('check', 12)} Already helped you` : `Can treat one sick traveler · $3`}</small></span>`, act: healer, disabled: healerUsed() });
  }
  if (L.store || L.kind === 'town') people.push({ label: `${pic('trader' + c.id)}<span>A trader<small>Wants to make a deal</small></span>`, act: tradeModal });
  openModal({ title: `People at ${esc(L.name)}`, icon: 'talk', wide: true,
    body: `<p class="muted">Tap someone to talk. Every new story counts toward the Storyteller goal (${progress('stories')}).</p>`,
    buttons: people.map((p) => ({ label: p.label, cls: 'big person-btn', act: p.act, disabled: p.disabled })).concat([{ label: 'Done' }]) });
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function story(i) {
  const c = curLm(), L = LM[c.id];
  const [who, ...rest] = L.tips[i].split(': ');
  const isNew = hearStory(c.id, i);
  if (isNew) toast(`${icon('talk', 20)}<span><b>New story</b><small>${progress('stories')} toward Storyteller</small></span>`, 'gold');
  openModal({ title: esc(cap(who)), icon: 'talk', body: `<p class="quote">${esc(rest.join(': ') || who)}</p>`,
    buttons: [{ label: 'Talk to someone else', act: talk }, { label: 'Thanks', cls: 'primary' }] });
  refreshTravel(true);
}
function scoutTalk() {
  if (scoutAsked()) {
    openModal({ title: 'The scout', icon: 'scout', body: '<p class="quote">"I told you all I know. Watch the road."</p>', buttons: [{ label: 'Talk to someone else', act: talk }, { label: 'Thanks', cls: 'primary' }] });
    return;
  }
  const lines = askScout();
  openModal({ title: 'News of the road ahead', icon: 'scout', tone: 'good', art: false,
    body: `<ul class="results">${lines.map((l) => `<li>${icon(l.icon, 20)}<span>${esc(l.text)}</span></li>`).join('')}</ul><p class="muted">Fewer surprises on the road for the next few days.</p>`,
    buttons: [{ label: 'Talk to someone else', act: talk }, { label: 'Thanks', cls: 'primary' }] });
  refreshTravel(true);
}
function healer() {
  const s = state;
  const sick = alive().filter((p) => p.sick);
  const pay = s.money >= 3 ? '$3' : s.clothing >= 1 ? '1 set of clothing' : null;
  openModal({ title: 'Who needs help?', icon: 'medicine',
    body: `<p class="muted">${pay ? `The healer will treat one person for ${pay}.` : 'You have no money or clothing to pay with.'}</p>`,
    buttons: sick.map((p) => ({ label: `${portrait(s.party.indexOf(p), 40)}<span>${esc(p.name)}<small>${esc(p.sick.name.replace(/^a /, ''))} · ${Math.round(p.health)}% health</small></span>`, cls: 'big person-btn', disabled: !pay, act: () => {
      const r = healerTreat(p);
      if (r) toast(`${icon('medicine', 20)}<span>${esc(r)}</span>`, 'good');
      refreshTravel(true);
    } })).concat([{ label: 'Back', act: talk }]) });
}
function suppliesModal() {
  const s = state;
  const row = (ic, k, v, note = '') => `<div class="srow">${icon(ic, 22)}<span>${k}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
  openModal({ title: 'Supplies', icon: 'wagon', body: `<div class="slist">
    ${row('food', 'Food', `${s.food} lbs`, `${foodPerDay()} lbs a day`)}
    ${row('oxen', 'Oxen', s.oxen, s.oxenHealth >= 70 ? 'strong' : s.oxenHealth >= 40 ? 'tired' : 'weak')}
    ${row('clothing', 'Clothing', `${s.clothing} sets`, s.clothing < alive().length * 2 ? 'Need 2 each for the cold' : '')}
    ${row('ammo', 'Ammunition', `${s.ammo} rounds`)}
    ${row('medicine', 'Medicine', `${s.medicine} bottles`, 'Click a sick traveler to use it')}
    ${row('wheel', 'Spare wheels', s.parts.wheel)}${row('axle', 'Spare axles', s.parts.axle)}${row('tongue', 'Spare tongues', s.parts.tongue)}
    ${row('money', 'Cash', money(s.money))}</div>` });
}
function goalsModal() {
  const s = state;
  openModal({ title: 'Trail goals', icon: 'star', wide: true, body: `<div class="badges">${GOALS.map((g) => {
    const got = s.goals[g.id] !== undefined, pr = PROGRESS_OF[g.id];
    return `<div class="badge2 ${got ? 'got' : ''}"><span class="bi">${icon(got ? g.icon : 'lock', 24)}</span><b>${esc(g.title)}</b><small>${esc(g.desc)}</small><em>${got ? 'Done' : pr ? progress(pr) : ''} · +${g.pts}</em></div>`;
  }).join('')}</div>` });
}
function mapModal() {
  const s = state, r = route();
  openModal({ title: 'The trail', icon: 'map', body: `<ol class="trail-list">${r.map((l, i) => `<li class="${i <= s.legIdx ? 'done' : i === s.legIdx + 1 ? 'next' : ''}">${icon(i <= s.legIdx ? 'check' : LM[l.id].kind === 'river' ? 'river' : LM[l.id].store ? 'fort' : 'map', 16)}<span>${esc(LM[l.id].name)}${l.dry ? ' <small>(dry cutoff)</small>' : ''}</span><b>${l.mile} mi</b></li>`).join('')}</ol>` });
}

// ---------- landmark activities ----------
function runTask() {
  const id = curLm().id, t = LM_TASKS[id];
  if (!t) return;
  if (t.game) {
    dotsGame(t.game, (res) => {
      if (res.ok) completeTaskGame(id);
      backToTrail();
    });
    return;
  }
  const text = doLandmarkTask(id);
  if (text === null) { toast(`${icon('money', 20)}<span>You can't afford that.</span>`, 'bad'); return; }
  queueModal({ title: esc(t.label), icon: t.icon, tone: 'good', art: false, body: `<p>${esc(text)}</p>` });
  refreshTravel();
  settle();
}

// ---------- choices on the road ----------
function branchModal() {
  openModal({ title: 'A fork in the trail', tone: 'lm', icon: 'compass', art: false, body: `<p>West of South Pass the road splits. Which way?</p>${routeCompareSVG('fork')}<button class="linkbtn" id="mmOpen">${icon('map', 16)} Open the full map</button>`, buttons: [
    { label: `${icon('sun', 22)}<span>Sublette Cutoff <small>85 miles shorter. 50 miles with no water.</small></span>`, cls: 'big', act: () => { state.branch = 'A'; log('Chose the Sublette Cutoff.', 'lm'); updateMap(); travelOn(); } },
    { label: `${icon('fort', 22)}<span>Fort Bridger road <small>Longer, with water, grass and a store.</small></span>`, cls: 'big', act: () => { state.branch = 'B'; log('Chose the road by Fort Bridger.', 'lm'); updateMap(); travelOn(); } },
    { label: 'Decide later' },
  ] });
  $('#mmOpen').onclick = () => openMapView({ ...focusOf('green'), z: 3.2 });
}
function finalModal() {
  const s = state, cost = Math.min(5, s.money);
  openModal({ title: 'The last hundred miles', tone: 'lm', icon: 'compass', art: false, body: `<p>The wagon road ends at the Columbia River.</p>${routeCompareSVG('final')}<button class="linkbtn" id="mmOpen">${icon('map', 16)} Open the full map</button>`, buttons: [
    { label: `${icon('raft', 22)}<span>Raft down the Columbia <small>Free and fast. You steer through the rapids.</small></span>`, cls: 'big', act: () => { s.final = 'raft'; log('Built a raft to float the Columbia.', 'lm'); raftIntro(); } },
    { label: `${icon('mountain', 22)}<span>Barlow Road <small>$5 toll. 100 miles of steep mountain road.</small></span>`, cls: 'big', act: () => { s.final = 'barlow'; s.money -= cost; log(`Paid ${money(cost)} toll for the Barlow Road.`, 'lm'); updateMap(); travelOn(); } },
    { label: 'Decide later' },
  ] });
  $('#mmOpen').onclick = () => openMapView({ ...focusOf('dalles'), z: 5 });
}

// ---------- rivers ----------
function riverModal() {
  const s = state;
  if (!s.river) genRiver();
  const r = s.river, L = LM[curLm().id];
  const pct = clamp((r.depth / 10) * 100, 4, 100);
  const verdict = r.depth < 2.5 ? ['good', 'Shallow: safe to ford'] : r.depth < 3.5 ? ['warn', 'Wagon-bed deep: fording will be rough'] : ['bad', 'Deep: fording is dangerous'];
  const game = (method) => () => crossingCutscene(method, { river: L.name, depth: r.depth, intro: true },
    () => crossingGame({ name: L.name, depth: r.depth, width: r.width, method }, (res) => { crossingResult(method, res); backToTrail(); }));
  const scene = (method) => () => { const out = crossRiver(method); crossingCutscene(method, { river: L.name, depth: r.depth, ok: out.ok }, () => backToTrail()); };
  const btns = [
    { label: `${icon('wagon', 22)}<span>Ford it <small>Drive across. You steer.</small></span>`, cls: 'big', act: game('ford') },
    { label: `${icon('raft', 22)}<span>Caulk and float <small>Float the wagon. Strong current.</small></span>`, cls: 'big', act: game('float') },
  ];
  if (r.ferry) btns.push({ label: `${icon('money', 22)}<span>Ferry · ${money(r.ferry)} <small>Safe. Wait about ${plural(r.wait, 'day')}.</small></span>`, cls: 'big', disabled: s.money < r.ferry, act: scene('ferry') });
  if (r.guide) btns.push({ label: `${icon('party', 22)}<span>Hire a guide · 3 clothing <small>A Shoshone guide leads you across.</small></span>`, cls: 'big', disabled: s.clothing < 3, act: scene('guide') });
  btns.push({ label: `${icon('rest', 22)}<span>Wait a day <small>The river may drop.</small></span>`, cls: 'big', act: () => { waitAtRiver(); refreshTravel(); settle(riverModal); } });
  btns.push({ label: 'Not yet' });
  openModal({ title: esc(L.name), tone: 'lm', icon: 'river', art: false, body: `
    <div class="gauge"><div class="gauge-bar"><i style="height:${pct}%"></i><span class="bed" title="Wagon bed, 3 ft"></span></div>
    <div><p class="big-num">${r.depth} ft <small>deep</small></p><p class="big-num">${r.width} ft <small>wide</small></p><p class="${verdict[0]}-line">${verdict[1]}</p></div></div>`, buttons: btns });
}

// ---------- repair ----------
function repair() {
  repairGame(state.broken, (res) => {
    const part = state.broken;
    finishRepair(res.ok);
    queueModal(res.ok
      ? { title: 'Fixed!', tone: 'good', icon: 'repair', body: `<p>The ${part} will hold. The wagon can roll again.</p>` }
      : { title: 'Not yet', tone: 'bad', icon: 'repair', body: `<p>The ${part} still won't hold. Try again tomorrow, set someone to fix it at camp, or trade for a new one.</p>` });
    backToTrail();
  });
}

// ---------- minigame results ----------
function fishDone(res) {
  const s = state;
  s.food += res.lbs;
  if (res.fish) bump('fish', res.fish);
  advanceDay('hunt', { noEvents: true });
  log(res.fish ? `Caught ${plural(res.fish, 'fish', 'fish')} (${res.lbs} lbs).` : 'A day of fishing caught nothing.', res.fish ? 'good' : '');
  queueModal({ title: res.fish ? 'Fish for supper' : 'Nothing biting', icon: 'fish', tone: res.fish ? 'good' : '', body: `<p class="big-num">+${res.lbs} lbs <small>${plural(res.fish, 'fish', 'fish')}</small></p>` });
  backToTrail();
}
function forageDone(res) {
  const s = state;
  s.food += res.food;
  advanceDay('hunt', { noEvents: true });
  const lines = [`<p class="big-num">+${res.food} lbs <small>of berries and greens</small></p>`];
  for (let i = 0; i < res.bad; i++) {
    const c = alive().filter((p) => !p.sick);
    if (c.length && chance(0.4)) {
      const p = pick(c);
      p.sick = { name: 'berry poisoning', sev: 5, days: rint(2, 3) };
      lines.push(`<p class="bad-line">${icon('sick', 16)} ${esc(p.name)} ate a bad berry and is sick.</p>`);
    }
  }
  log(`Foraged ${res.food} lbs of food.`, 'good');
  queueModal({ title: 'Back from foraging', icon: 'forage', tone: res.bad ? '' : 'good', body: lines.join('') });
  backToTrail();
}

// ---------- trade ----------
function tradeModal() {
  const s = state;
  if (!s.tradeOffer) s.tradeOffer = genOffer();
  const o = s.tradeOffer, can = haveAmt(o.want) >= o.wn;
  const ic = (it) => (['wheel', 'axle', 'tongue'].includes(it) ? it : it);
  openModal({ title: 'Trade', icon: 'trade', body: `<p class="muted">${esc(o.who)} offers a trade:</p>
    <div class="swap"><div>${icon(ic(o.want), 34)}<b>${fmtAmt(o.want, o.wn)}</b><small>You give · you have ${haveAmt(o.want)}</small></div>
    <span class="arrow">${icon('trade', 28)}</span><div class="get">${icon(ic(o.give), 34)}<b>${fmtAmt(o.give, o.gn)}</b><small>You get</small></div></div>`, buttons: [
    { label: `${icon('check', 22)}<span>Deal</span>`, cls: 'big hot', disabled: !can, act: () => { acceptOffer(o); toast(`${icon('trade', 20)}<span>Traded for ${esc(fmtAmt(o.give, o.gn))}</span>`, 'good'); refreshTravel(true); } },
    { label: `${icon('scout', 22)}<span>Find another trader <small>Takes a day</small></span>`, cls: 'big', act: () => { advanceDay('wait', { noEvents: true }); s.tradeOffer = genOffer(); refreshTravel(); settle(tradeModal); } },
    { label: 'No thanks' },
  ] });
}

export { RATION_LBS, totalMiles };
