// A dialog plus a queue, so a day's events can stack up and be shown one at a time.
import { $ } from './util.js';
import { icon } from './icons.js';
import { art as drawArt, ART_OF } from './art.js';

let pending = [];
let afterPending = null;
let serial = 0;
let held = false;
/** While held, queued dialogs wait (used during cutscenes). */
export function holdDialogs(on) { held = on; }

export const pendingCount = () => pending.length;
export function queueModal(m) {
  pending.push(m);
}
export function resetModals() {
  pending = [];
  afterPending = null;
}

/**
 * Show a dialog. Each button may have `act`; if `act` opens another dialog the new one stays up,
 * otherwise the dialog closes and the queue continues.
 */
export function openModal({ title, body = '', tone = '', buttons, icon: ic, wide, art }) {
  serial++;
  const card = $('#mcard');
  card.className = 'mcard ' + tone + (wide ? ' wide' : '');
  buttons = buttons && buttons.length ? buttons : [{ label: 'Continue', cls: 'primary' }];
  const big = buttons.some((b) => (b.cls || '').includes('big'));
  // story events (dialogs with a tone) get a small picture of what's happening
  const pic = art === false ? '' : art ? drawArt(art) : tone && ic && ART_OF[ic] ? drawArt(ART_OF[ic]) : '';
  card.innerHTML = `${pic ? `<div class="m-art">${pic}</div>` : ''}<div class="m-head">${ic ? `<span class="m-icon">${icon(ic, 30)}</span>` : ''}${title ? `<h2 id="mtitle">${title}</h2>` : ''}</div><div class="body">${body}</div><div class="${big ? 'bigchoices' : buttons.length > 2 ? 'choices' : 'actions'}" id="mbtns"></div>`;
  const wrap = $('#mbtns');
  for (const b of buttons) {
    const el = document.createElement('button');
    el.className = 'btn ' + (b.cls || '');
    el.innerHTML = b.label;
    if (b.disabled) el.disabled = true;
    el.onclick = () => {
      const my = serial;
      if (b.act) b.act();
      if (serial === my) closeModal();
      drain();
    };
    wrap.appendChild(el);
  }
  $('#modal').hidden = false;
  const first = card.querySelector('input,textarea') || wrap.querySelector('.btn.primary:not(:disabled)') || wrap.querySelector('.btn:not(:disabled)');
  setTimeout(() => first && first.focus(), 30);
}
export function closeModal() {
  $('#modal').hidden = true;
}
export const modalOpen = () => !$('#modal').hidden;

/** Show the next queued dialog; when the queue is empty, run `after` (the latest one given). */
export function drain(after) {
  if (after) afterPending = after;
  if (held || modalOpen()) return;
  const m = pending.shift();
  if (m) {
    openModal(m);
    return;
  }
  if (afterPending) {
    const f = afterPending;
    afterPending = null;
    f();
  }
}

// ---------- toasts: quick visual feedback that needs no click ----------
export function toast(html, tone = '') {
  if (typeof document === 'undefined') return;
  let host = document.getElementById('toasts');
  if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  el.innerHTML = html;
  host.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3100);
}
