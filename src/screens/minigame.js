// A small harness for canvas minigames: header, HUD, canvas, optional left/right pad, a game loop,
// pointer and keyboard input, and a single end() callback.
import { $, esc } from '../util.js';
import { ui } from '../state.js';
import { icon } from '../icons.js';
import { show } from './show.js';
import { enterLandscape, exitLandscape, waitingToRotate } from './landscape.js';

/**
 * spec: { name, eyebrow, title, howto, w, h, hud: [[id, label]], pad: bool, quit: label,
 *         start(api) -> { update(dt), draw(ctx), tap?(x, y), tapUp?() } }
 * api: { ctx, W, H, keys, pointer, hud(id, value), end(result), time }
 * onEnd(result) is called once.
 */
export function miniGame(spec, onEnd) {
  const W = spec.w || 960, H = spec.h || 520;
  show(spec.name, `<div class="mini-head"><div><p class="eyebrow">${esc(spec.eyebrow || '')}</p><h2>${esc(spec.title)}</h2></div>
    <div class="hud">${(spec.hud || []).map(([id, label]) => `<span>${label} <b id="hud-${id}"></b></span>`).join('')}</div></div>
  ${spec.howto ? `<p class="howto">${icon('info', 16)}<span>${spec.howto}</span></p>` : ''}
  <div class="mini-wrap ${spec.narrow ? 'raft-wrap' : ''}"><canvas id="mgC" width="${W}" height="${H}" aria-label="${esc(spec.title)}"></canvas></div>
  ${spec.pad ? `<div class="raft-pad ${spec.narrow ? 'raft-wrap' : ''}"><button class="btn" id="padL" aria-label="Left">◀</button><button class="btn" id="padR" aria-label="Right">▶</button></div>` : ''}
  ${spec.quit ? `<div class="actions"><button class="btn" id="mgQuit">${esc(spec.quit)}</button></div>` : ''}`);
  if (spec.landscape !== false) enterLandscape();
  const cv = $('#mgC'), ctx = cv.getContext('2d');
  const keys = { l: 0, r: 0 }, pointer = { x: W / 2, y: H / 2, down: false };
  let done = false, last = performance.now(), game = null;
  const api = {
    ctx, W, H, keys, pointer, time: 0,
    hud: (id, v) => { const el = document.getElementById('hud-' + id); if (el) el.textContent = v; },
    end: (result) => {
      if (done) return;
      done = true;
      exitLandscape();
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      onEnd(result);
    },
  };
  const L = ['ArrowLeft', 'a', 'A'], R = ['ArrowRight', 'd', 'D'];
  const kd = (e) => { if (L.includes(e.key)) { keys.l = 1; e.preventDefault(); } if (R.includes(e.key)) { keys.r = 1; e.preventDefault(); } if (e.key === ' ' && game?.tap) { e.preventDefault(); game.tap(pointer.x, pointer.y, true); } };
  const ku = (e) => { if (L.includes(e.key)) keys.l = 0; if (R.includes(e.key)) keys.r = 0; };
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.onpointerdown = (e) => { e.preventDefault(); [pointer.x, pointer.y] = pos(e); pointer.down = true; cv.setPointerCapture?.(e.pointerId); game?.tap?.(pointer.x, pointer.y); };
  cv.onpointermove = (e) => { [pointer.x, pointer.y] = pos(e); };
  cv.onpointerup = cv.onpointercancel = () => { pointer.down = false; game?.tapUp?.(); };
  if (spec.pad) {
    const hold = (el, k) => { el.onpointerdown = (e) => { e.preventDefault(); keys[k] = 1; }; el.onpointerup = el.onpointerleave = el.onpointercancel = () => (keys[k] = 0); };
    hold($('#padL'), 'l');
    hold($('#padR'), 'r');
  }
  if (spec.quit) $('#mgQuit').onclick = () => game?.quit ? game.quit() : api.end({ quit: true });
  game = spec.start(api);
  const frame = (t) => {
    if (done || ui.screen !== spec.name) return;
    if (waitingToRotate()) { last = t; requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    api.time += dt;
    game.update(dt);
    if (!done) game.draw(ctx);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame((t) => { last = t; frame(t); });
}

/** Rounded text with a dark halo, for canvas labels. */
export function label(ctx, text, x, y, size = 16, color = '#f6efe0', align = 'center') {
  ctx.font = `700 ${size}px "Libre Franklin", sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(16,24,28,.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'start';
}

/** A big on-canvas tally in the top-left corner, so the score is visible while you play. rows: [[label, value]] */
export function scoreboard(ctx, rows, flash = 0, x0 = 14) {
  const w = 230, h = 22 + rows.length * 40;
  ctx.save();
  ctx.translate(x0 - 14, 0);
  ctx.save();
  ctx.fillStyle = 'rgba(16,24,28,.78)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(14, 14, w, h, 12); else ctx.rect(14, 14, w, h);
  ctx.fill();
  if (flash > 0) { ctx.strokeStyle = `rgba(246,212,138,${flash})`; ctx.lineWidth = 4; ctx.stroke(); }
  rows.forEach(([label, value], i) => {
    const y = 50 + i * 40;
    ctx.font = '600 15px "Libre Franklin", sans-serif'; ctx.fillStyle = '#c9d3cf'; ctx.textAlign = 'left';
    ctx.fillText(label, 30, y);
    ctx.font = '700 28px "IBM Plex Mono", monospace'; ctx.fillStyle = '#f6d48a'; ctx.textAlign = 'right';
    ctx.fillText(String(value), w, y + 4);
  });
  ctx.restore();
  ctx.restore();
}
