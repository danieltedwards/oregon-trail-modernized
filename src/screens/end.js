import { $, esc, pick, fmtDate, plural } from '../util.js';
import { PROFS } from '../data.js';
import { state, date, alive, totalMiles, clearSave } from '../state.js';
import { computeScore, causeText } from '../sim.js';
import { GOALS, checkArrival } from '../goals.js';
import { icon, portrait } from '../icons.js';
import { attachScene, scene } from '../scene.js';
import { resetModals } from '../modal.js';
import { show } from './show.js';
import { stopTravel } from './travel.js';
import { titleScreen } from './title.js';

// ---------- legends board (this browser only) ----------
const LKEY = 'westbound1848.legends';
const EXAMPLES = [
  { name: 'The Overby party', score: 6120, prof: 'Farmer', ex: true },
  { name: 'The Fenwick party', score: 3880, prof: 'Blacksmith', ex: true },
  { name: 'The Calloway party', score: 1450, prof: 'Merchant', ex: true },
];
export function getLegends() {
  try {
    const v = JSON.parse(localStorage.getItem(LKEY) || 'null');
    if (Array.isArray(v)) return v;
  } catch { /* fall through */ }
  return EXAMPLES;
}
function saveLegend(e) {
  const l = [...getLegends(), e].sort((a, b) => b.score - a.score).slice(0, 10);
  try { localStorage.setItem(LKEY, JSON.stringify(l)); } catch { /* ignore */ }
  return l;
}
export function legendsHtml(hi) {
  return `<ol class="legends">${getLegends().map((e, i) => `<li${hi && e.name === hi.name && e.score === hi.score ? ' class="me"' : ''}><span class="mono">${i + 1}.</span><span>${esc(e.name)} <span class="muted">· ${esc(e.prof)}${e.ex ? ' · example' : ''}</span></span><span class="mono">${e.score.toLocaleString()}</span></li>`).join('')}</ol>`;
}

const FATES = [
  'claimed a farm on French Prairie', 'opened a dry-goods store in Oregon City', 'married and settled near Salem',
  'taught at the first schoolhouse in the county', 'went south to the California gold fields in 1849 and came back broke',
  'planted an orchard that still bore fruit fifty years later', 'ran a ferry on the Willamette', 'wrote a memoir of the crossing that was read for generations',
];

export function finish() {
  const s = state;
  stopTravel();
  clearSave();
  checkArrival('valley');
  const sc = computeScore(), living = alive(), d = date(), prof = PROFS.find((p) => p.id === s.prof);
  const sur = s.party[0].name.split(' ').slice(-1)[0];
  const used = new Set();
  const fate = () => { let f; do f = pick(FATES); while (used.has(f) && used.size < FATES.length); used.add(f); return f; };
  const deathLine = (p) => {
    const r = s.deaths.find((x) => x.name === p.name);
    return r ? `${causeText(r.cause)} at mile ${r.mile}${r.epitaph ? ` · "${esc(r.epitaph)}"` : ''}` : '';
  };
  show('end', `<div class="scene-wrap title-scene" id="sceneSlot"></div>
  <section class="hero"><p class="eyebrow">${fmtDate(d)} · ${s.day} days on the trail</p><h1 class="wordmark small">Willamette Valley</h1>
  <p class="lede">${living.length === s.party.length ? 'Every member of the party made it to Oregon.' : `${plural(living.length, 'member')} of the party reached Oregon. ${plural(s.party.length - living.length, 'grave')} mark the trail behind you.`} ${s.final === 'raft' ? 'You came down the Columbia by raft.' : 'You came over the Barlow Road around Mount Hood.'}</p></section>
  <div class="two">
    <section class="panel"><p class="eyebrow">What became of them</p><ul class="party">${s.party.map((p, i) => `<li><span class="fate-name">${portrait(i, 32)}${esc(p.name)}</span><span class="st">${p.alive ? '' : '†'}</span><span class="muted fate">${p.alive ? esc(fate()) : deathLine(p)}</span></li>`).join('')}</ul></section>
    <section class="panel"><p class="eyebrow">Score</p><table class="score-table">${sc.rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1].toLocaleString()}</td></tr>`).join('')}
      <tr><td>Subtotal</td><td>${sc.sub.toLocaleString()}</td></tr><tr><td>${prof.name} bonus</td><td>× ${s.mult}</td></tr><tr class="total"><td>Final score</td><td>${sc.total.toLocaleString()}</td></tr></table></section>
  </div>
  <section class="panel step"><p class="eyebrow">Goals earned · ${Object.keys(s.goals).length} of ${GOALS.length}</p><div class="badges">${GOALS.map((g) => { const got = s.goals[g.id] !== undefined; return `<div class="badge2 ${got ? 'got' : ''}"><span class="bi">${icon(got ? g.icon : 'lock', 24)}</span><b>${esc(g.title)}</b><em>+${g.pts}</em></div>`; }).join('')}</div></section>
  <section class="panel step"><p class="eyebrow">Trail legends</p><div class="actions" id="legForm"><input type="text" id="legName" maxlength="32" class="grow" aria-label="Name for the legends board"><button class="btn primary" id="bSave">Add to the legends</button></div><div id="legList">${legendsHtml()}</div></section>
  <section class="panel"><p class="eyebrow">History note</p><p class="muted measure">The Willamette Valley was the homeland of the Kalapuya people, whose numbers had already been cut drastically by epidemics in the 1830s. Under the Donation Land Claim Act of 1850, settlers who arrived by 1850 could claim up to 640 acres per married couple, land that had never been ceded by treaty.</p></section>
  <div class="actions"><button class="btn primary" id="bAgain">Play again</button></div>`);
  $('#legName').value = `The ${sur} party`;
  attachScene($('#sceneSlot'));
  scene.disp = s.miles;
  $('#bSave').onclick = () => {
    const e = { name: $('#legName').value.trim() || `The ${sur} party`, score: sc.total, prof: prof.name };
    saveLegend(e);
    $('#legList').innerHTML = legendsHtml(e);
    $('#legForm').innerHTML = '<p class="muted">Saved to this browser.</p>';
  };
  $('#bAgain').onclick = titleScreen;
}

export function gameOver() {
  const s = state;
  stopTravel();
  resetModals();
  clearSave();
  const last = s.deaths[s.deaths.length - 1] || { where: 'on the trail', date: fmtDate(date()) };
  const leader = s.deaths.find((d) => d.name === s.party[0].name);
  show('over', `<section class="hero"><p class="eyebrow">${esc(last.date)}</p><h2>The journey ends ${esc(last.where)}</h2>
  <p class="lede">No one in the party survived. You made it ${s.miles} of ${totalMiles()} miles toward Oregon.</p></section>
  <div class="stone" role="img" aria-label="Grave marker for ${esc(s.party[0].name)}"><p class="here">Here lies</p><h3>${esc(s.party[0].name)}</h3><p>${esc(leader?.epitaph || 'They set out for Oregon')}</p></div>
  <section class="panel"><p class="eyebrow">The graves</p><ul class="party">${s.deaths.map((d) => `<li><span>${esc(d.name)}</span><span class="st">mile ${d.mile}</span><span class="muted fate">${causeText(d.cause)}, ${esc(d.date)}${d.epitaph ? ` · "${esc(d.epitaph)}"` : ''}</span></li>`).join('')}</ul></section>
  <div class="actions"><button class="btn primary" id="bAgain">Try again</button></div>`);
  $('#bAgain').onclick = titleScreen;
}
