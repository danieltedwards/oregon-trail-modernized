// A dialog plus a queue, so a day's events can stack up and be shown one at a time.
import { $ } from './util.js';

let pending = [];
let afterPending = null;
let serial = 0;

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
export function openModal({ title, body = '', tone = '', buttons }) {
  serial++;
  const card = $('#mcard');
  card.className = 'mcard ' + tone;
  buttons = buttons && buttons.length ? buttons : [{ label: 'Continue', cls: 'primary' }];
  card.innerHTML = `${title ? `<h2 id="mtitle">${title}</h2>` : ''}<div class="body">${body}</div><div class="${buttons.length > 2 ? 'choices' : 'actions'}" id="mbtns"></div>`;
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
  if (modalOpen()) return;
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
