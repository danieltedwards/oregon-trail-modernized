import { $, rnd, rint, chance, pick, clamp, hash1, plural } from '../util.js';
import { state, ui, route, alive, addAmt, fmtAmt } from '../state.js';
import { killPerson, passDays } from '../sim.js';
import { openModal, queueModal, drain } from '../modal.js';
import { show } from './show.js';
import { stopTravel } from './travel.js';
import { finish, gameOver } from './end.js';

const DURATION = 42; // seconds on the river

export function raftIntro() {
  openModal({ title: 'Down the Columbia', tone: 'lm', icon: 'raft',
    body: '<p>You lash the wagon onto a raft of logs and push off into the gorge. Steer around the rocks and stay off the banks.</p><p class="muted">Use the arrow keys or A and D, drag on the river, or hold the buttons under it.</p>',
    buttons: [{ label: 'Push off', cls: 'primary', act: raftScreen }] });
}

function raftScreen() {
  const s = state;
  stopTravel();
  show('raft', `<div class="mini-head"><div><p class="eyebrow">The Dalles to Oregon City</p><h2>Rafting the Columbia</h2></div><div class="hud"><span>Miles left <b id="rM">100</b></span><span>Hits <b id="rH">0</b></span></div></div>
  <div class="mini-wrap raft-wrap"><canvas id="raftC" width="720" height="540" aria-label="The Columbia River. Steer the raft left and right."></canvas></div>
  <div class="raft-pad raft-wrap"><button class="btn" id="rL" aria-label="Steer left">◀</button><button class="btn" id="rR" aria-label="Steer right">▶</button></div>`);
  const cv = $('#raftC'), ctx = cv.getContext('2d'), W = 720, H = 540;
  let t = 0, x = W / 2, vx = 0, hits = 0, drowned = 0, inv = 0, scroll = 0, obs = [], sp = 0, done = false, last = performance.now(), drag = null;
  const keys = { l: 0, r: 0 }, losses = [];
  const center = (wy) => W / 2 + 120 * Math.sin(wy * 0.0032) + 50 * Math.sin(wy * 0.0107 + 1);
  const half = (wy) => 175 + 30 * Math.sin(wy * 0.0021 + 2);
  const ry = H - 110;
  const L = ['ArrowLeft', 'a', 'A'], R = ['ArrowRight', 'd', 'D'];
  const kd = (e) => { if (L.includes(e.key)) { keys.l = 1; e.preventDefault(); } if (R.includes(e.key)) { keys.r = 1; e.preventDefault(); } };
  const ku = (e) => { if (L.includes(e.key)) keys.l = 0; if (R.includes(e.key)) keys.r = 0; };
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  const hold = (el, k) => {
    el.onpointerdown = (e) => { e.preventDefault(); keys[k] = 1; };
    el.onpointerup = el.onpointerleave = el.onpointercancel = () => (keys[k] = 0);
  };
  hold($('#rL'), 'l');
  hold($('#rR'), 'r');
  const px = (e) => { const r = cv.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
  cv.onpointerdown = (e) => { drag = px(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (drag !== null) drag = px(e); };
  cv.onpointerup = cv.onpointercancel = () => (drag = null);

  function damage() {
    hits++;
    inv = 1.3;
    const opts = [];
    if (s.food > 20) opts.push('food');
    if (s.clothing > 0) opts.push('clothing');
    if (s.ammo > 0) opts.push('ammo');
    ['wheel', 'axle', 'tongue'].forEach((p) => s.parts[p] && opts.push(p));
    if (opts.length) {
      const it = pick(opts);
      const n = it === 'food' ? Math.round(s.food * rnd(0.1, 0.22)) : it === 'ammo' ? Math.min(s.ammo, rint(2, 5) * 10) : 1;
      addAmt(it, -n);
      losses.push(fmtAmt(it, n));
    }
    if (hits >= 3 && drowned < 2 && chance(0.25) && alive().length > 1) {
      drowned++;
      const p = pick(alive());
      losses.push(`${p.name} was thrown into the river`);
      killPerson(p, 'drowning');
    }
  }

  function frame(tt) {
    if (done || ui.screen !== 'raft') return;
    const dt = Math.min(0.05, (tt - last) / 1000);
    last = tt;
    t += dt;
    inv = Math.max(0, inv - dt);
    const speed = 170 + t * 3.2;
    scroll += speed * dt;
    if (t >= DURATION) { end(); return; }
    const acc = 820;
    let ax = (keys.r - keys.l) * acc;
    if (drag !== null) ax = clamp((drag - x) * 14, -acc, acc);
    vx += ax * dt;
    vx *= Math.pow(0.06, dt);
    x += vx * dt;
    sp -= dt;
    if (sp <= 0) {
      sp = rnd(0.35, 0.75) - Math.min(0.2, t * 0.004);
      const wy = scroll + 40, c = center(wy), h = half(wy);
      if (chance(0.78)) obs.push({ k: 'rock', x: c + rnd(-h + 30, h - 30), y: -40, r: rnd(16, 30) });
      else obs.push({ k: 'log', x: c + rnd(-h + 60, h - 60), y: -40, w: rnd(70, 110), vx: rnd(-30, 30) });
    }
    obs.forEach((o) => { o.y += speed * dt; if (o.k === 'log') o.x += o.vx * dt; });
    obs = obs.filter((o) => o.y < H + 60);
    const rwy = scroll - ry, rc = center(rwy), rh = half(rwy);
    if (inv <= 0) {
      if (x < rc - rh + 26 || x > rc + rh - 26) { damage(); vx = (x < rc ? 1 : -1) * 260; }
      else for (const o of obs) {
        const struck = o.k === 'rock' ? Math.hypot(o.x - x, o.y - ry) < o.r + 22 : Math.abs(o.y - ry) < 26 && Math.abs(o.x - x) < o.w / 2 + 18;
        if (struck) { damage(); vx = (x < o.x ? -1 : 1) * 240; break; }
      }
    }
    x = clamp(x, rc - rh + 10, rc + rh - 10);

    // banks and forest
    ctx.fillStyle = '#5f6e4c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4b5a3b';
    for (let i = 0; i < 30; i++) {
      const yy = ((i * 61 + scroll) % (H + 80)) - 40, xx = hash1(i) * W;
      ctx.beginPath(); ctx.moveTo(xx, yy - 26); ctx.lineTo(xx - 10, yy); ctx.lineTo(xx + 10, yy); ctx.fill();
    }
    // river
    ctx.fillStyle = '#3d6f8e'; ctx.beginPath();
    for (let y = 0; y <= H; y += 10) { const wy = scroll - y; ctx.lineTo(center(wy) - half(wy), y); }
    for (let y = H; y >= 0; y -= 10) { const wy = scroll - y; ctx.lineTo(center(wy) + half(wy), y); }
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,236,245,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const yy = ((i * 43 + scroll * 1.4) % (H + 40)) - 20, wy = scroll - yy;
      const xx = center(wy) + (hash1(i * 2.7) - 0.5) * half(wy) * 1.6;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 16); ctx.stroke();
    }
    for (const o of obs) {
      if (o.k === 'rock') {
        ctx.fillStyle = 'rgba(235,245,250,.6)'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, o.r + 8, o.r * 0.6 + 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#6a6e70'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill();
        ctx.fillStyle = '#868a8b'; ctx.beginPath(); ctx.arc(o.x - o.r * 0.3, o.y - o.r * 0.3, o.r * 0.45, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = '#5a3d26'; ctx.fillRect(o.x - o.w / 2, o.y - 8, o.w, 16);
        ctx.fillStyle = '#7a5636'; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y, 5, 8, 0, 0, 7); ctx.fill();
      }
    }
    // the raft
    ctx.save();
    ctx.translate(x, ry);
    ctx.rotate(clamp(vx / 900, -0.3, 0.3));
    if (inv > 0 && Math.floor(inv * 10) % 2) ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#7a5434';
    for (let i = -3; i <= 3; i++) ctx.fillRect(i * 8 - 3.5, -34, 7, 68);
    ctx.fillStyle = '#efe6d2'; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-16, -24, 32, 48, 14); else ctx.rect(-16, -24, 32, 48);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,100,70,.4)'; ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-16, i * 12); ctx.lineTo(16, i * 12); ctx.stroke(); }
    ctx.restore();
    $('#rM').textContent = Math.max(0, Math.ceil(100 * (1 - t / DURATION)));
    $('#rH').textContent = hits;
    requestAnimationFrame(frame);
  }

  function end() {
    if (done) return;
    done = true;
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    queueModal({ title: hits ? 'Through the gorge' : 'A clean run', tone: hits ? '' : 'good', icon: 'raft',
      body: `<p>${hits ? `The raft struck ${plural(hits, 'time')}. Lost: ${losses.join('; ')}.` : 'You threaded every rock. The raft slid out of the gorge without a scratch.'}</p><p>Below the Cascades rapids you portage around the falls and float on to Fort Vancouver, then up the Willamette.</p>` });
    passDays(rint(3, 5));
    const r = route();
    s.miles = r[r.length - 1].mile;
    s.legIdx = r.length - 1;
    drain(() => (alive().length ? finish() : gameOver()));
  }
  requestAnimationFrame((t0) => { last = t0; frame(t0); });
}
