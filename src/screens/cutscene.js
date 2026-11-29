// Short animated river-crossing scenes: the wagon fording, floating, riding the ferry, or following a guide.
// Side view: west bank on the left, the river in the middle, the wagon coming from the east bank on the right.
import { $, esc, hash1, clamp } from '../util.js';
import { state, ui } from '../state.js';
import { drawWagon } from '../scene.js';
import { show } from './show.js';
import { holdDialogs } from '../modal.js';

const W = 960, H = 440, GROUND = 312, RIVER_L = 250, RIVER_R = 710;

/**
 * kind: 'ford' | 'float' | 'ferry' | 'guide'
 * opts: { river, depth, ok, intro } — intro stops mid-river (hands off to the steering game);
 *       ok=false shows the mishap version.
 */
export function crossingCutscene(kind, { river, depth = 3, ok = true, intro = false }, onDone) {
  const verb = { ford: 'Fording', float: 'Floating', ferry: 'Taking the ferry across', guide: 'Following the guide across' }[kind];
  show('cutscene', `<div class="mini-head"><div><p class="eyebrow">${esc(river)}</p><h2>${verb === 'Fording' || verb === 'Floating' ? `${verb} the river` : verb}</h2></div>
    <button class="btn" id="csSkip">Skip</button></div>
  <div class="mini-wrap cs-wrap"><canvas id="csC" width="${W}" height="${H}" aria-label="${esc(verb)} ${esc(river)}"></canvas></div>`);
  const ctx = $('#csC').getContext('2d');
  const dur = intro ? 3.2 : 6;
  const startX = W + 150, endX = intro ? (RIVER_L + RIVER_R) / 2 + 60 : RIVER_L - 150;
  const sink = kind === 'ferry' ? 0 : clamp(depth * 7, 10, 44);
  let t = 0, last = performance.now(), done = false, crates = [];
  holdDialogs(true);
  const finish = () => { if (done) return; done = true; holdDialogs(false); onDone(); };
  $('#csSkip').onclick = finish;
  $('#csC').onclick = () => { if (t > 1) finish(); };

  const frame = (now) => {
    if (done || ui.screen !== 'cutscene') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (t > dur + (intro ? 0.2 : 1.4)) return finish();
    const p = clamp(t / dur, 0, 1), ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const x = startX + (endX - startX) * ease;
    const inRiver = x < RIVER_R + 60 && x > RIVER_L - 60;
    const mid = !ok && p > 0.45 && p < 0.8;
    // sky, far hills, banks
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#6f9fc4'); sky.addColorStop(1, '#ecd3a2');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#9db07a'; ctx.beginPath(); ctx.moveTo(0, GROUND - 40);
    for (let i = 0; i <= W; i += 20) ctx.lineTo(i, GROUND - 46 - 22 * Math.sin(i / 120) - 10 * Math.sin(i / 37));
    ctx.lineTo(W, GROUND); ctx.lineTo(0, GROUND); ctx.fill();
    ctx.fillStyle = '#7e9658'; ctx.fillRect(0, GROUND - 6, W, H);
    ctx.fillStyle = '#8b7752';
    ctx.beginPath(); ctx.moveTo(RIVER_L - 40, GROUND - 6); ctx.lineTo(RIVER_L, GROUND + 26); ctx.lineTo(RIVER_L, H); ctx.lineTo(RIVER_L - 60, H); ctx.fill();
    ctx.beginPath(); ctx.moveTo(RIVER_R + 40, GROUND - 6); ctx.lineTo(RIVER_R, GROUND + 26); ctx.lineTo(RIVER_R, H); ctx.lineTo(RIVER_R + 60, H); ctx.fill();
    // water, back half
    const surface = GROUND - 2;
    const wg = ctx.createLinearGradient(0, surface, 0, H);
    wg.addColorStop(0, '#5b97bd'); wg.addColorStop(1, '#2a5c7d');
    ctx.fillStyle = wg; ctx.fillRect(RIVER_L, surface, RIVER_R - RIVER_L, H - surface);
    // ferry rope and posts
    if (kind === 'ferry') {
      ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(RIVER_L - 30, GROUND - 110); ctx.lineTo(RIVER_L - 30, GROUND); ctx.moveTo(RIVER_R + 30, GROUND - 110); ctx.lineTo(RIVER_R + 30, GROUND); ctx.stroke();
      ctx.strokeStyle = '#d9c9a2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(RIVER_L - 30, GROUND - 104); ctx.quadraticCurveTo(W / 2, GROUND - 80, RIVER_R + 30, GROUND - 104); ctx.stroke();
    }
    // the wagon
    const bob = inRiver && kind !== 'ford' ? Math.sin(t * 3) * 3 : 0;
    const dip = inRiver ? sink * clamp(1 - Math.abs(x - (RIVER_L + RIVER_R) / 2) / ((RIVER_R - RIVER_L) / 2 + 40), 0, 1) * 1.6 : 0;
    const tilt = mid ? Math.sin((p - 0.45) / 0.35 * Math.PI) * 0.28 : 0;
    ctx.save();
    ctx.translate(x, GROUND + dip + bob);
    ctx.rotate(tilt);
    if (kind === 'ferry') {
      ctx.fillStyle = '#7a5434'; ctx.fillRect(-200, -4, 290, 14);
      ctx.fillStyle = '#5e3f26'; for (let i = -200; i < 90; i += 22) ctx.fillRect(i, -4, 3, 14);
      // ferryman with a pole
      ctx.strokeStyle = '#3b2b20'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(60, -4); ctx.lineTo(60, -34); ctx.stroke();
      ctx.fillStyle = '#5a3e2e'; ctx.fillRect(55, -54, 10, 22); ctx.fillStyle = '#e0bd98'; ctx.beginPath(); ctx.arc(60, -60, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(48, -70); ctx.lineTo(90, 40); ctx.stroke();
    }
    ctx.scale(1.35, 1.35);
    drawWagon(ctx, 0, kind === 'ferry' ? -3 : 0, x * 14, !(kind === 'ferry'), x * 0.12, state ? Math.max(2, state.oxen) : 4, null);
    ctx.restore();
    // the guide on horseback, leading the way
    if (kind === 'guide') {
      const gx = x - 300, gdip = gx < RIVER_R && gx > RIVER_L ? sink : 0;
      ctx.save(); ctx.translate(gx, GROUND + gdip);
      const leg = Math.sin(t * 8) * 6;
      ctx.strokeStyle = '#3d2817'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-18, -20); ctx.lineTo(-18 + leg, 0); ctx.moveTo(18, -20); ctx.lineTo(18 - leg, 0); ctx.stroke();
      ctx.fillStyle = '#6e4a2e'; ctx.beginPath(); ctx.ellipse(0, -30, 28, 13, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-30, -44, 9, 16, -0.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2a1e'; ctx.fillRect(-6, -66, 12, 24);
      ctx.fillStyle = '#b07a52'; ctx.beginPath(); ctx.arc(0, -72, 7, 0, 7); ctx.fill();
      ctx.restore();
    }
    // water, front half: hides what sits under the surface
    ctx.fillStyle = 'rgba(56,118,158,.78)';
    ctx.fillRect(RIVER_L, surface + Math.max(0, sink - 6), RIVER_R - RIVER_L, H);
    ctx.strokeStyle = 'rgba(235,246,252,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const yy = surface + 8 + hash1(i) * (H - surface - 12), xx = RIVER_L + ((hash1(i + 4) * (RIVER_R - RIVER_L) + t * 30 * (0.5 + hash1(i))) % (RIVER_R - RIVER_L));
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(Math.min(RIVER_R, xx + 18), yy); ctx.stroke();
    }
    // splashes at the waterline
    if (inRiver && kind !== 'ferry') {
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (let i = 0; i < 6; i++) { const sx = x - 140 + i * 40 + Math.sin(t * 9 + i) * 6; ctx.beginPath(); ctx.ellipse(sx, surface + sink - 4, 8 + Math.sin(t * 7 + i) * 3, 3, 0, 0, 7); ctx.fill(); }
    }
    // mishap: supplies float away downstream (toward the viewer)
    if (!ok && p > 0.5 && crates.length < 5 && Math.random() < 0.06) crates.push({ x: x + (Math.random() - 0.5) * 80, y: surface + 10, vy: 22 + Math.random() * 18 });
    for (const c of crates) {
      c.y += c.vy * dt;
      ctx.fillStyle = '#8a5d34'; ctx.fillRect(c.x - 10, c.y - 8, 20, 14);
      ctx.strokeStyle = '#5a3a1e'; ctx.strokeRect(c.x - 10, c.y - 8, 20, 14);
    }
    // caption
    const cap = intro ? (p >= 1 ? 'Into the current. Steer!' : `${verb}…`)
      : p < 0.45 ? `${verb}…` : mid ? 'The current caught the wagon!' : p >= 1 ? (ok ? 'Safely across!' : 'Across, but not without losses.') : `${verb}…`;
    ctx.save(); ctx.font = '700 28px "Libre Franklin", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(16,24,28,.8)'; ctx.strokeText(cap, W / 2, 56);
    ctx.fillStyle = mid ? '#ffb4a2' : p >= 1 && ok ? '#c8e6b4' : '#f6efe0'; ctx.fillText(cap, W / 2, 56); ctx.restore();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame((n) => { last = n; frame(n); });
}
