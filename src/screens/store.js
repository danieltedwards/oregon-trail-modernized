// The outfitter and the fort stores: one tile per item with big − / + buttons.
import { $, esc, money } from '../util.js';
import { GOODS, LM } from '../data.js';
import { state, curLm, log } from '../state.js';
import { icon } from '../icons.js';
import { openModal, toast } from '../modal.js';
import { show } from './show.js';
import { travelScreen, stopTravel } from './travel.js';

const owned = (s, id) => (id === 'oxen' ? s.oxen : id === 'food' ? s.food : id === 'clothing' ? s.clothing : id === 'ammo' ? s.ammo : id === 'medicine' ? s.medicine : s.parts[id]);
const unitOf = { oxen: 'oxen', food: 'lbs', clothing: 'sets', ammo: 'rounds', medicine: 'bottles', wheel: 'spare', axle: 'spare', tongue: 'spare' };
const buyUnit = { oxen: 'yoke', food: 'lbs', clothing: 'sets', ammo: 'boxes', medicine: 'bottles', wheel: '', axle: '', tongue: '' };

export function storeScreen(isStart) {
  stopTravel();
  const s = state, lm = LM[curLm().id], mult = lm.store || 1;
  const cart = Object.fromEntries(GOODS.map((g) => [g.id, 0]));
  const price = (g) => Math.round(g.price * mult * 100) / 100;
  const n = s.party.length;
  show('store', `<header class="mini-head"><div><p class="eyebrow">${esc(lm.name)}${mult > 1 ? ` · prices ×${mult}` : ''}</p><h2>${isStart ? 'Penrose Outfitters' : 'Trading post store'}</h2></div>
    <div class="cashbox"><span>${icon('money', 20)} <b id="sLeft">${money(s.money)}</b></span><small>left after this order</small></div></header>
  ${isStart ? `<div class="advice">${icon('talk', 20)}<p><b>Hollis Penrose:</b> "For five people: 3 or 4 yoke of oxen, about 1,000 lbs of food, 2 sets of clothes each, a spare of every part, some medicine and ammunition."</p></div>` : ''}
  <section class="shop">${GOODS.map((g) => `<div class="item" id="it-${g.id}">
    <div class="item-top">${icon(g.id, 34)}<div><b>${g.label}</b><small>${money(price(g))}${g.id === 'food' ? ' per lb' : ' ' + g.sub.replace(/^per /, 'per ')}</small></div></div>
    <p class="have">In wagon: <b>${owned(s, g.id)}</b> ${unitOf[g.id]}</p>
    <div class="stepper"><button class="btn" data-d="-1" data-g="${g.id}" aria-label="Less ${g.label}">${icon('minus', 18)}</button>
      <span class="q"><b id="q-${g.id}">0</b> ${buyUnit[g.id]}</span>
      <button class="btn" data-d="1" data-g="${g.id}" aria-label="More ${g.label}">${icon('plus', 18)}</button></div>
    <p class="cost" id="c-${g.id}"></p></div>`).join('')}</section>
  <div class="actions sticky-actions">
    ${isStart ? `<button class="btn" id="bSuggest">${icon('check', 18)} Fill the suggested list</button>` : ''}
    <span class="grow"></span>
    <span class="cart-total">Order: <b id="sTot">$0.00</b></span>
    <button class="btn primary" id="bBuy">${icon('store', 18)} Buy</button>
    <button class="btn" id="bLeave">${isStart ? 'Hit the trail' : 'Leave the store'} ${icon('play', 14)}</button>
  </div>`);

  const total = () => GOODS.reduce((t, g) => t + cart[g.id] * price(g), 0);
  const upd = () => {
    GOODS.forEach((g) => {
      $('#q-' + g.id).textContent = cart[g.id];
      $('#c-' + g.id).textContent = cart[g.id] ? money(cart[g.id] * price(g)) : '';
      $('#it-' + g.id).classList.toggle('picked', cart[g.id] > 0);
    });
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
  if (isStart) $('#bSuggest').onclick = () => {
    Object.assign(cart, s.money >= 1000
      ? { oxen: 4, food: 1050, clothing: 2 * n, ammo: 8, medicine: 3, wheel: 1, axle: 1, tongue: 1 }
      : { oxen: 3, food: 850, clothing: 2 * n, ammo: 5, medicine: 2, wheel: 1, axle: 1, tongue: 1 });
    let guard = 0;
    while (total() > s.money && guard++ < 300) {
      if (cart.food > 400) cart.food -= 50;
      else if (cart.ammo > 2) cart.ammo--;
      else if (cart.medicine > 1) cart.medicine--;
      else if (cart.clothing > n) cart.clothing--;
      else if (cart.oxen > 2) cart.oxen--;
      else if (cart.tongue) cart.tongue--;
      else if (cart.food > 100) cart.food -= 50;
      else break;
    }
    upd();
  };
  $('#bBuy').onclick = () => {
    const t = total();
    if (t > s.money || !t) return;
    s.money -= t;
    s.oxen += cart.oxen * 2;
    s.food += cart.food;
    s.clothing += cart.clothing;
    s.ammo += cart.ammo * 20;
    s.medicine += cart.medicine;
    ['wheel', 'axle', 'tongue'].forEach((p) => (s.parts[p] += cart[p]));
    log(`Bought supplies for ${money(t)}.`);
    storeScreen(isStart);
    toast(`${icon('store', 20)}<span>Loaded into the wagon · ${money(t)}</span>`, 'good');
  };
  $('#bLeave').onclick = () => {
    if (isStart && s.oxen < 2) { toast(`${icon('oxen', 20)}<span>You need at least one yoke of oxen.</span>`, 'bad'); return; }
    if (total() > 0) {
      openModal({ title: 'Leave without buying?', icon: 'store', body: '<p>You have items in your order that you haven\'t paid for.</p>', buttons: [{ label: 'Go back', cls: 'primary' }, { label: 'Leave anyway', act: () => travelScreen() }] });
      return;
    }
    if (isStart && s.food < 200) {
      openModal({ title: 'So little food?', icon: 'food', tone: 'bad', body: `<p>${s.food} lbs lasts about ${Math.floor(s.food / 10)} days.</p>`, buttons: [{ label: 'Buy more', cls: 'primary' }, { label: 'Leave anyway', act: () => travelScreen() }] });
      return;
    }
    travelScreen();
  };
  upd();
}
