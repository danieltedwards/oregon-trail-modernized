import { $, esc, money } from '../util.js';
import { GOODS, LM } from '../data.js';
import { state, curLm, log } from '../state.js';
import { openModal } from '../modal.js';
import { show } from './show.js';
import { travelScreen, stopTravel } from './travel.js';

export function storeScreen(isStart) {
  stopTravel();
  const s = state, lm = LM[curLm().id], mult = lm.store || 1;
  const cart = Object.fromEntries(GOODS.map((g) => [g.id, 0]));
  const price = (g) => Math.round(g.price * mult * 100) / 100;
  const owned = (g) => g.id === 'oxen' ? `${s.oxen} oxen` : g.id === 'food' ? `${s.food} lbs` : g.id === 'clothing' ? `${s.clothing} sets` : g.id === 'ammo' ? `${s.ammo} rds` : `${s.parts[g.id]}`;
  const n = s.party.length;
  show('store', `<header class="step"><p class="eyebrow">${esc(lm.name)}${mult > 1 ? ` · prices ${Math.round((mult - 1) * 100)}% above Independence` : ''}</p><h2>${isStart ? 'Penrose Outfitters' : 'Trading post store'}</h2></header>
  ${isStart ? '<div class="advice"><p><b>Hollis Penrose:</b> "Five of you? Here\'s what I\'d put in that wagon. Three yoke of oxen at the least, four is better. A thousand pounds of food. Two sets of clothes each, because the mountains get cold. A spare wheel, axle and tongue. And powder and shot. There\'s game out there if you can hit it."</p></div>' : ''}
  <section class="panel"><div class="tablewrap"><table class="store-table"><thead><tr><th>Item</th><th class="r">Price</th><th class="r">In wagon</th><th class="r">Buy</th><th class="r">Cost</th></tr></thead><tbody>
  ${GOODS.map((g) => `<tr><td>${g.label}<span class="sub">${g.sub}</span></td><td class="n">${g.id === 'food' ? money(price(g)) + '/lb' : money(price(g))}</td><td class="n">${owned(g)}</td>
    <td><div class="qty"><button class="btn" data-d="-1" data-g="${g.id}" aria-label="Less ${g.label}">−</button><input type="number" min="0" step="${g.step}" id="q-${g.id}" value="0" aria-label="${g.label} quantity"><button class="btn" data-d="1" data-g="${g.id}" aria-label="More ${g.label}">+</button></div></td>
    <td class="n" id="c-${g.id}">$0.00</td></tr>`).join('')}
  </tbody></table></div></section>
  <div class="totals panel"><div><span class="muted">Cash</span> <span class="mono">${money(s.money)}</span> · <span class="muted">Cart</span> <span class="mono" id="sTot">$0.00</span> · <span class="muted">Left</span> <span class="mono" id="sLeft">${money(s.money)}</span></div>
    <div class="actions">${isStart ? '<button class="btn" id="bSuggest">Fill with suggested list</button>' : ''}<button class="btn primary" id="bBuy">Buy</button><button class="btn" id="bLeave">${isStart ? 'Done shopping' : 'Leave the store'}</button></div></div>
  <p class="muted" id="sMsg" role="status"></p>`);

  const total = () => GOODS.reduce((t, g) => t + cart[g.id] * price(g), 0);
  const upd = () => {
    GOODS.forEach((g) => { $('#q-' + g.id).value = cart[g.id]; $('#c-' + g.id).textContent = money(cart[g.id] * price(g)); });
    const t = total(), left = s.money - t;
    $('#sTot').textContent = money(t);
    $('#sLeft').textContent = money(left);
    $('#sLeft').style.color = left < 0 ? 'var(--danger)' : '';
    $('#bBuy').disabled = left < 0 || t === 0;
  };
  const setQ = (id, v) => {
    const g = GOODS.find((x) => x.id === id);
    v = Math.max(0, Math.round(v) || 0);
    if (g.cap) v = Math.min(v, g.cap - s.parts[id]);
    if (id === 'oxen') v = Math.min(v, 9 - Math.floor(s.oxen / 2));
    cart[id] = v;
    upd();
  };
  document.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => {
    const g = GOODS.find((x) => x.id === b.dataset.g);
    setQ(g.id, cart[g.id] + +b.dataset.d * g.step);
  }));
  GOODS.forEach((g) => ($('#q-' + g.id).onchange = (e) => setQ(g.id, +e.target.value)));

  if (isStart) $('#bSuggest').onclick = () => {
    const plan = s.money >= 1000
      ? { oxen: 4, food: 1100, clothing: 2 * n, ammo: 10, wheel: 1, axle: 1, tongue: 1 }
      : { oxen: 3, food: 900, clothing: 2 * n, ammo: 6, wheel: 1, axle: 1, tongue: 1 };
    Object.assign(cart, plan);
    // trim the list until it fits the purse
    let guard = 0;
    while (total() > s.money && guard++ < 200) {
      if (cart.food > 300) cart.food -= 50;
      else if (cart.ammo > 2) cart.ammo--;
      else if (cart.clothing > n) cart.clothing--;
      else if (cart.oxen > 2) cart.oxen--;
      else if (cart.tongue) cart.tongue--;
      else if (cart.food > 100) cart.food -= 50;
      else break;
    }
    upd();
    $('#sMsg').textContent = 'Suggested list loaded. Adjust anything, then press Buy.';
  };
  $('#bBuy').onclick = () => {
    const t = total();
    if (t > s.money || !t) return;
    s.money -= t;
    s.oxen += cart.oxen * 2;
    s.food += cart.food;
    s.clothing += cart.clothing;
    s.ammo += cart.ammo * 20;
    ['wheel', 'axle', 'tongue'].forEach((p) => (s.parts[p] += cart[p]));
    const bought = GOODS.filter((g) => cart[g.id]).map((g) => `${cart[g.id]}${g.id === 'food' ? ' lbs' : ''} ${g.label.toLowerCase()}`);
    log(`Bought ${bought.join(', ')} for ${money(t)}.`);
    storeScreen(isStart);
    $('#sMsg').textContent = `Paid ${money(t)}. Everything is loaded in the wagon.`;
  };
  $('#bLeave').onclick = () => {
    if (isStart && s.oxen < 2) { $('#sMsg').textContent = 'You need at least one yoke of oxen to pull the wagon.'; return; }
    if (isStart && s.food < 200) {
      openModal({ title: 'Leave with so little food?', body: `<p>You have ${s.food} lbs of food for five people. That lasts about ${Math.floor(s.food / 10)} days on filling rations.</p>`,
        buttons: [{ label: 'Buy more', cls: 'primary' }, { label: 'Leave anyway', act: () => travelScreen() }] });
      return;
    }
    travelScreen();
  };
  upd();
}
