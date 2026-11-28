import { $, esc, money, plural, fmtDate } from '../util.js';
import { LM, RATION_LBS } from '../data.js';
import {
  state, ui, date, route, totalMiles, curLm, nextLm, atLm, alive, avgHealth, healthLabel, log, haveAmt, fmtAmt, foodPerDay, saveGame,
} from '../state.js';
import {
  advanceDay, weatherLabel, genRiver, crossRiver, waitAtRiver, attemptRepair, genOffer, acceptOffer,
} from '../sim.js';
import { attachScene } from '../scene.js';
import { openModal, drain, pendingCount } from '../modal.js';
import { show } from './show.js';
import { storeScreen } from './store.js';
import { huntIntro } from './hunt.js';
import { raftIntro } from './raft.js';
import { finish, gameOver } from './end.js';

let travelTimer = null;
const TICK_MS = 720;

export function stopTravel() {
  if (state) state.traveling = false;
  clearTimeout(travelTimer);
}
/** Run after any action that can queue dialogs: show them, then end the game or refresh. */
export function settle(next) {
  drain(() => {
    if (!alive().length) return gameOver();
    if (next) next();
    else refreshTravel();
  });
}

export function travelScreen() {
  show('travel', `<h2 class="sr-only">On the trail</h2>
  <div class="scene-wrap" id="sceneSlot"><div class="scene-label"><span class="tag" id="locTag"></span><span class="tag mono" id="dateTag"></span></div></div>
  <div class="trailbar" id="trailbar" role="img" aria-label="Progress along the trail"></div>
  <div class="actions" id="actions"></div>
  <div class="grid">
    <section class="panel"><p class="eyebrow">Wagon</p><dl class="ledger" id="ledger"></dl></section>
    <section class="panel"><p class="eyebrow">Party</p><ul class="party" id="party"></ul></section>
    <section class="panel journal"><p class="eyebrow">Journal</p><ol id="journal" aria-live="polite"></ol></section>
  </div>`);
  attachScene($('#sceneSlot'));
  refreshTravel();
}

export function refreshTravel() {
  if (ui.screen !== 'travel' || !state) return;
  const s = state, c = curLm(), n = nextLm(), at = atLm(), d = date();
  $('#locTag').textContent = at ? (c.id === 'independence' && s.day === 0 ? 'Independence, Missouri' : `At ${LM[c.id].name}`) : `${Math.round(n.mile - s.miles)} mi to ${LM[n.id].name}`;
  $('#dateTag').textContent = fmtDate(d);
  const perDay = foodPerDay();
  const rows = [
    ['Date', fmtDate(d)],
    ['Weather', `${weatherLabel(s.weather)}, ${s.weather.t}°F`],
    ['Health', healthLabel(avgHealth())],
    ['Food', `${s.food} lbs${perDay ? ` · ${Math.floor(s.food / perDay)} days` : ''}`],
    ['Next stop', n ? `${LM[n.id].name}, ${Math.round(n.mile - s.miles)} mi` : 'None'],
    ['Traveled', `${s.miles} of ${totalMiles()} mi`],
    ['Pace', ['', 'Steady', 'Strenuous', 'Grueling'][s.pace]],
    ['Rations', ['', 'Bare bones', 'Meager', 'Filling'][s.rations]],
    ['Oxen', `${s.oxen} · ${s.oxenHealth >= 70 ? 'strong' : s.oxenHealth >= 40 ? 'tired' : 'weak'}`],
    ['Cash', money(s.money)],
  ];
  $('#ledger').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('#party').innerHTML = s.party.map((p) => {
    const col = p.health >= 70 ? 'var(--good)' : p.health >= 40 ? 'var(--warn)' : 'var(--danger)';
    const rec = s.deaths.find((x) => x.name === p.name);
    const st = !p.alive ? '† ' + esc(rec ? rec.cause.replace(/^a /, '') : '') : p.sick ? esc(p.sick.name.replace(/^a /, '')) : healthLabel(p.health).toLowerCase();
    return `<li><span class="${p.alive ? '' : 'dead'}">${esc(p.name)}</span><span class="st ${!p.alive || p.sick ? 'bad' : ''}">${st}</span>${p.alive ? `<span class="bar" role="meter" aria-label="${esc(p.name)} health" aria-valuenow="${Math.round(p.health)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.health}%;background:${col}"></i></span>` : ''}</li>`;
  }).join('');
  $('#journal').innerHTML = s.log.slice(0, 60).map((e) => `<li class="${e.tone}"><span class="d">${e.d}</span><span>${esc(e.text)}</span></li>`).join('');
  renderTrailbar();
  renderActions();
  if (!s.traveling) saveGame();
}

function renderTrailbar() {
  const s = state, r = route(), tot = totalMiles(), pc = (m) => ((m / tot) * 100).toFixed(2) + '%';
  $('#trailbar').innerHTML = `<div class="line"></div><div class="done" style="width:${pc(s.miles)}"></div>
  ${r.map((l, i) => `<div class="tick ${i <= s.legIdx ? 'passed' : ''} ${LM[l.id].kind === 'river' ? 'river' : ''}" style="left:${pc(l.mile)}" title="${esc(LM[l.id].name)}"></div>`).join('')}
  ${s.deaths.map((d) => `<span class="cross" style="left:${pc(d.mile)}" title="${esc(d.name)}">†</span>`).join('')}
  <div class="wag" style="left:${pc(s.miles)}"></div><div class="ends"><span>Independence</span><span>Willamette Valley</span></div>`;
}

function renderActions() {
  const s = state, c = curLm(), L = LM[c.id], at = atLm(), tr = s.traveling;
  const B = [];
  if (tr) B.push(['bStop', 'Stop', 'primary', () => { stopTravel(); refreshTravel(); }]);
  else if (s.broken) B.push(['bRepair', `Try to repair the ${s.broken} (1 day)`, 'primary', repair]);
  else if (at && L.kind === 'river' && !s.riverDone) B.push(['bCross', 'Cross the river', 'primary', riverModal]);
  else B.push(['bGo', at && !(c.id === 'independence' && s.day === 0) ? 'Continue on the trail' : 'Travel on', 'primary', travelOn]);
  if (!tr) {
    if (at && L.store) B.push(['bStore', 'Visit the store', '', () => storeScreen(false)]);
    if (at && L.tips.length) B.push(['bTalk', 'Talk to people', '', talk]);
    if (at && c.id !== 'independence') B.push(['bLook', 'Look around', '', () => openModal({ title: esc(L.name), tone: 'lm', body: `<p>${L.desc}</p>` })]);
    B.push(['bPace', 'Pace', '', paceModal], ['bRat', 'Rations', '', rationModal], ['bRest', 'Rest', '', restModal],
      ['bHunt', 'Hunt', '', huntIntro], ['bTrade', 'Trade', '', tradeModal], ['bSup', 'Supplies', '', suppliesModal], ['bMap', 'Trail map', '', mapModal]);
  }
  const wrap = $('#actions');
  wrap.innerHTML = '';
  for (const [id, label, cls, fn] of B) {
    const b = document.createElement('button');
    b.id = id;
    b.className = 'btn ' + cls;
    b.textContent = label;
    b.disabled = s.busy && !tr;
    b.onclick = fn;
    wrap.appendChild(b);
  }
}

// ---------- moving ----------
export function travelOn() {
  const s = state, c = curLm();
  if (s.broken) return repair();
  if (atLm() && c.id === 'southpass' && !s.branch) return branchModal();
  if (atLm() && c.id === 'dalles' && !s.final) return finalModal();
  if (s.oxen <= 0) {
    openModal({ title: 'No oxen', tone: 'bad', body: '<p>Nothing is left to pull the wagon. Trade with other travelers for oxen.</p>' });
    return;
  }
  if (atLm()) log(`Left ${LM[c.id].name}.`, 'lm');
  s.traveling = true;
  s.riverDone = false;
  s.tradeOffer = null;
  refreshTravel();
  clearTimeout(travelTimer);
  travelTimer = setTimeout(travelTick, 250);
}
function travelTick() {
  const s = state;
  if (!s || !s.traveling || ui.screen !== 'travel') return;
  const r = advanceDay('travel');
  if (pendingCount() || r.arrived || r.blocked || !alive().length) s.traveling = false;
  refreshTravel();
  settle(() => {
    if (r.arrived) return onArrive();
    refreshTravel();
    if (s.traveling) {
      clearTimeout(travelTimer);
      travelTimer = setTimeout(travelTick, TICK_MS);
    }
  });
}
function onArrive() {
  const s = state, c = curLm(), L = LM[c.id];
  s.traveling = false;
  s.riverDone = false;
  s.tradeOffer = null;
  log(`Arrived at ${L.name}.`, 'lm');
  if (c.id === 'valley') return finish();
  refreshTravel();
  let extra = '';
  if (c.id === 'indrock') {
    const d = date();
    extra = d.getMonth() < 6 || (d.getMonth() === 6 && d.getDate() <= 4)
      ? '<p class="muted">You made it before the Fourth of July. You are on schedule.</p>'
      : '<p class="muted">The Fourth of July has passed. You are behind schedule; the snows will not wait.</p>';
  }
  if (L.kind === 'river') {
    genRiver();
    openModal({ title: esc(L.name), tone: 'lm', body: `<p>${L.desc}</p>`, buttons: [{ label: 'Size up the river', cls: 'primary', act: riverModal }] });
    return;
  }
  openModal({ title: esc(L.name), tone: 'lm', body: `<p>${L.desc}</p>${extra}` });
}
function repair() {
  attemptRepair();
  refreshTravel();
  settle();
}
function talk() {
  const s = state, L = LM[curLm().id];
  const tip = L.tips[s.tipIdx++ % L.tips.length];
  openModal({ title: 'Talk to people', body: `<p>${tip}</p>`, buttons: [{ label: 'Ask someone else', act: talk }, { label: 'Done', cls: 'primary' }] });
}

// ---------- choices ----------
function paceModal() {
  const s = state;
  const opt = (v, label, note) => ({ label: `${label}<small>${note}</small>`, cls: s.pace === v ? 'primary' : '', act: () => { s.pace = v; refreshTravel(); } });
  openModal({ title: 'Set the pace', body: '<p>Harder travel covers more ground but wears people and oxen down.</p>', buttons: [
    opt(1, 'Steady', 'About 8 hours a day. People and oxen hold up.'),
    opt(2, 'Strenuous', '12 hours a day. Health slowly suffers.'),
    opt(3, 'Grueling', '16 hours a day. Fast and dangerous.'),
  ] });
}
function rationModal() {
  const s = state, n = alive().length;
  const opt = (v, label, each, note) => ({ label: `${label}<small>${each} per person a day (${Math.round(RATION_LBS[v] * n)} lbs). ${note}</small>`, cls: s.rations === v ? 'primary' : '', act: () => { s.rations = v; refreshTravel(); } });
  openModal({ title: 'Set the rations', body: `<p>${s.food} lbs of food for ${plural(n, 'person', 'people')}.</p>`, buttons: [
    opt(3, 'Filling', '2 lbs', 'Keeps everyone strong.'),
    opt(2, 'Meager', '1½ lbs', 'Health slowly drops.'),
    opt(1, 'Bare bones', '1 lb', 'Hunger and sickness follow.'),
  ] });
}
function restModal() {
  openModal({ title: 'Rest', body: '<p>Resting restores health, helps the sick recover and lets the oxen graze. Food is still eaten.</p>',
    buttons: [1, 2, 3, 5].map((d) => ({ label: plural(d, 'day'), act: () => restDays(d) })).concat([{ label: 'Cancel' }]) });
}
function restDays(n) {
  const s = state;
  s.busy = true;
  log(`Rested for ${plural(n, 'day')}.`);
  let i = 0;
  const step = () => {
    advanceDay('rest');
    i++;
    refreshTravel();
    if (pendingCount() || i >= n || !alive().length) {
      s.busy = false;
      refreshTravel();
      settle();
    } else setTimeout(step, 300);
  };
  step();
}
function suppliesModal() {
  const s = state;
  const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  openModal({ title: 'Supplies', body: `<table class="score-table">
    ${row('Oxen', `${s.oxen} (${s.oxenHealth >= 70 ? 'strong' : s.oxenHealth >= 40 ? 'tired' : 'weak'})`)}${row('Food', `${s.food} lbs`)}${row('Clothing', `${s.clothing} sets`)}
    ${row('Ammunition', `${s.ammo} rounds`)}${row('Spare wheels', s.parts.wheel)}${row('Spare axles', s.parts.axle)}${row('Spare tongues', s.parts.tongue)}${row('Cash', money(s.money))}</table>
    ${s.clothing < alive().length * 2 ? '<p class="muted">Short of warm clothing. Each person needs two sets to stay safe in the cold.</p>' : ''}` });
}
function mapModal() {
  const s = state, r = route();
  openModal({ title: 'Trail map', body: `<table class="score-table">${r.map((l, i) => `<tr><td style="color:${i <= s.legIdx ? 'var(--accent)' : i === s.legIdx + 1 ? 'var(--text)' : 'var(--muted)'}">${i <= s.legIdx ? '✓ ' : i === s.legIdx + 1 ? '→ ' : ''}${esc(LM[l.id].name)}${l.dry ? ' <span class="muted">(dry cutoff)</span>' : ''}</td><td>${l.mile} mi</td></tr>`).join('')}</table>
    ${s.branch ? '' : '<p class="muted">At South Pass you will choose between the Sublette Cutoff and the road by Fort Bridger.</p>'}
    ${s.deaths.length ? `<p class="eyebrow">Graves</p><ul>${s.deaths.map((d) => `<li>${esc(d.name)}, mile ${d.mile}${d.epitaph ? ` · "${esc(d.epitaph)}"` : ''}</li>`).join('')}</ul>` : ''}` });
}
function branchModal() {
  openModal({ title: 'A fork in the trail', tone: 'lm', body: '<p>West of South Pass the road divides.</p>', buttons: [
    { label: 'Take the Sublette Cutoff<small>Saves about 85 miles. Crosses 50 miles of desert with no water.</small>', act: () => { state.branch = 'A'; log('Chose the Sublette Cutoff.', 'lm'); travelOn(); } },
    { label: 'Go by Fort Bridger<small>Longer, with water, grass and a trading post.</small>', act: () => { state.branch = 'B'; log('Chose the road by Fort Bridger.', 'lm'); travelOn(); } },
    { label: 'Not yet' },
  ] });
}
function finalModal() {
  const s = state, cost = Math.min(5, s.money);
  openModal({ title: 'The last hundred miles', tone: 'lm', body: '<p>The wagon road ends at the Columbia River. How will you finish?</p>', buttons: [
    { label: 'Raft down the Columbia<small>Fast, free and dangerous. You steer through the gorge.</small>', act: () => { s.final = 'raft'; log('Built a raft to float the Columbia.', 'lm'); raftIntro(); } },
    { label: `Take the Barlow Road<small>Toll ${money(5)}. About 100 miles of steep mountain road around Mount Hood.</small>`, act: () => { s.final = 'barlow'; s.money -= cost; log(`Paid ${money(cost)} toll for the Barlow Road.`, 'lm'); travelOn(); } },
    { label: 'Not yet' },
  ] });
}

// ---------- rivers ----------
function riverModal() {
  const s = state;
  if (!s.river) genRiver();
  const r = s.river, L = LM[curLm().id];
  const depthNote = r.depth < 2.5 ? 'Shallow enough to ford.' : r.depth < 3.5 ? 'About level with the wagon bed. Fording will soak the load.' : 'Too deep to ford safely.';
  const go = (m) => () => { crossRiver(m); refreshTravel(); settle(); };
  const btns = [
    { label: `Ford it<small>Drive the team straight across. ${depthNote}</small>`, act: go('ford') },
    { label: 'Caulk the wagon and float it<small>Seal the box with tar and let it drift across. Risky in a strong current.</small>', act: go('float') },
  ];
  if (r.ferry) btns.push({ label: `Take the ferry · ${money(r.ferry)}<small>Safest. The line means about ${plural(r.wait, 'day')} of waiting.</small>`, disabled: s.money < r.ferry, act: go('ferry') });
  if (r.guide) btns.push({ label: 'Hire a Shoshone guide · 3 sets of clothing<small>A guide who knows the channels between the islands.</small>', disabled: s.clothing < 3, act: go('guide') });
  btns.push({ label: 'Wait a day<small>See if the river drops.</small>', act: () => { waitAtRiver(); refreshTravel(); settle(riverModal); } });
  openModal({ title: esc(L.name), tone: 'lm', body: `<table class="score-table"><tr><td>Width</td><td>${r.width} ft</td></tr><tr><td>Depth at the center</td><td>${r.depth} ft</td></tr><tr><td>Weather</td><td>${weatherLabel(s.weather)}</td></tr></table>`, buttons: btns });
}

// ---------- trade ----------
function tradeModal() {
  const s = state;
  if (!s.tradeOffer) s.tradeOffer = genOffer();
  const o = s.tradeOffer, can = haveAmt(o.want) >= o.wn;
  openModal({ title: 'Trading', body: `<p>${o.who} offers <b>${fmtAmt(o.give, o.gn)}</b> for <b>${fmtAmt(o.want, o.wn)}</b>.</p><p class="muted">You have ${fmtAmt(o.want, haveAmt(o.want))}.</p>`, buttons: [
    { label: 'Make the trade', cls: 'primary', disabled: !can, act: () => { acceptOffer(o); refreshTravel(); } },
    { label: 'Look for another trader (1 day)', act: () => { advanceDay('wait', { noEvents: true }); s.tradeOffer = genOffer(); refreshTravel(); settle(tradeModal); } },
    { label: 'Done' },
  ] });
}

