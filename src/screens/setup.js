import { $, pick, money } from '../util.js';
import { PROFS, FIRST, SURN, DEPART } from '../data.js';
import { setState, newState, log, state } from '../state.js';
import { genWeather } from '../sim.js';
import { clearFinds } from '../scene.js';
import { icon, portrait } from '../icons.js';
import { show } from './show.js';
import { titleScreen } from './title.js';
import { storeScreen } from './store.js';

export function setupScreen() {
  const sur = pick(SURN), used = new Set();
  const names = [0, 1, 2, 3, 4].map(() => {
    let f;
    do f = pick(FIRST); while (used.has(f));
    used.add(f);
    return f;
  });
  names[0] = `${names[0]} ${sur}`;
  let prof = null, month = null;
  show('setup', `<header class="step"><p class="eyebrow">Independence, Missouri · Spring 1848</p><h2>Outfit your party</h2></header>
  <section class="step panel"><h3>1. Who leads the wagon?</h3><p class="muted">A lighter purse is harder, but it multiplies your final score.</p>
    <div class="cards" id="profs">${PROFS.map((p) => `<button class="pcard" data-id="${p.id}" aria-pressed="false"><span class="pc-ico">${icon({ merchant: 'money', doctor: 'medicine', smith: 'repair', farmer: 'oxen' }[p.id], 30)}</span><b>${p.name}</b><span class="muted">from ${p.from}</span><span class="cash">${money(p.cash)}</span><span>${p.perk}</span><span class="muted">Score × ${p.mult}</span></button>`).join('')}</div></section>
  <section class="step panel"><h3>2. Name the party</h3>
    <div class="names">${names.map((n, i) => `<label for="nm${i}">${portrait(i, 40)}${i === 0 ? 'Leader' : 'Companion ' + i}<input type="text" id="nm${i}" maxlength="18" autocomplete="off"></label>`).join('')}</div></section>
  <section class="step panel"><h3>3. When do you leave?</h3>
    <div class="months" id="months">${DEPART.map((d) => `<button class="pcard" data-m="${d.m}" aria-pressed="false"><span class="pc-ico">${icon(d.m <= 3 ? 'rain' : d.m === 4 ? 'sun' : 'snow', 26)}</span><b>${d.label}</b><span class="muted">${d.note}</span></button>`).join('')}</div></section>
  <div class="actions"><button class="btn primary" id="bGo" disabled>Go to the outfitter</button><button class="btn" id="bBack">Back</button></div>`);
  names.forEach((n, i) => ($('#nm' + i).value = n));
  const upd = () => ($('#bGo').disabled = !(prof && month !== null));
  const group = (sel, onPick) => document.querySelectorAll(sel).forEach((b, _, all) => {
    b.onclick = () => { all.forEach((x) => x.setAttribute('aria-pressed', x === b)); onPick(b); upd(); };
  });
  group('#profs .pcard', (b) => (prof = PROFS.find((p) => p.id === b.dataset.id)));
  group('#months .pcard', (b) => (month = +b.dataset.m));
  $('#bBack').onclick = titleScreen;
  $('#bGo').onclick = () => {
    const ns = names.map((n, i) => ($('#nm' + i).value.trim() || n).slice(0, 18));
    setState(newState(prof, ns, month));
    clearFinds();
    state.weather = genWeather();
    log(`The ${ns[0].split(' ').slice(-1)[0]} party gathers in Independence.`, 'lm');
    storeScreen(true);
  };
}
