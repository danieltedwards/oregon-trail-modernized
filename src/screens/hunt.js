import { $, esc, rnd, chance, pickW, plural, fmtDate, fbm, mix, rgb } from '../util.js';
import { ANIMALS, HUNT_BY } from '../data.js';
import { state, ui, date, region, alive, log } from '../state.js';
import { advanceDay } from '../sim.js';
import { scenePalette } from '../scene.js';
import { openModal, queueModal } from '../modal.js';
import { icon } from '../icons.js';
import { show } from './show.js';
import { stopTravel, backToTrail } from './travel.js';
import { award } from '../goals.js';
import { enterLandscape, exitLandscape, waitingToRotate } from './landscape.js';

const HUNT_SECONDS = 30;
const carryLimit = () => Math.min(500, alive().length * 100); // 100 lbs per traveler

export function huntIntro() {
  const s = state;
  if (s.ammo <= 0) {
    openModal({ title: 'No ammunition', tone: 'bad', icon: 'ammo', body: '<p>You have no rounds left. Buy or trade for ammunition first.</p>' });
    return;
  }
  openModal({ title: 'Go hunting', icon: 'hunt', body: `<p>Hunting takes the rest of the day. Click or tap an animal to fire; each shot uses a round. Big game moves slowly; small game is quick. Aim for the body.</p>
    <p class="muted">You have ${s.ammo} rounds and ${HUNT_SECONDS} seconds. Your ${plural(alive().length, 'traveler')} can carry ${carryLimit()} lbs of meat back to the wagon (100 lbs each), so don't waste shots past that.</p>`,
    buttons: [{ label: `${icon('hunt', 22)}<span>Head out</span>`, cls: 'big hot', act: huntScreen }, { label: 'Not now' }] });
}

function huntScreen() {
  const s = state;
  stopTravel();
  const carry = carryLimit(), reg = region();
  show('hunt', `<div class="mini-head"><div><p class="eyebrow">${esc(fmtDate(date()))}</p><h2>Hunting</h2></div>
    <div class="hud"><span>Rounds <b id="hR"></b></span><span>Meat <b id="hM">0</b> lbs</span><span>Carry limit <b>${carry}</b></span><span>Time <b id="hT"></b></span></div></div>
  <div class="mini-wrap"><canvas id="huntC" width="960" height="480" aria-label="Hunting grounds. Click or tap animals to shoot."></canvas></div>
  <div class="actions"><button class="btn" id="hEnd">Head back to the wagon</button></div>`);
  enterLandscape();
  const cv = $('#huntC'), ctx = cv.getContext('2d'), W = 960, H = 480;
  const P = scenePalette();
  const decor = [];
  for (let i = 0; i < 26; i++) decor.push({ x: rnd(0, W), y: rnd(H * 0.42, H), s: rnd(0.6, 1.4), k: chance(0.25) && reg !== 'desert' ? 'tree' : 'bush' });
  decor.sort((a, b) => a.y - b.y);
  const an = [], fx = [], kills = [];
  let meat = 0, time = HUNT_SECONDS, spawn = 0.5, aim = { x: W / 2, y: H / 2 }, done = false, last = performance.now(), shots = 0;
  const pool = (HUNT_BY[reg] || HUNT_BY.plains).map(([k, w]) => ({ k, w }));

  function spawnAnimal() {
    const A = ANIMALS[pickW(pool).k], dir = chance(0.5) ? 1 : -1, y = rnd(H * 0.5, H * 0.95);
    const sc = 1 + (y - H * 0.5) / (H * 0.45);
    an.push({ A, dir, y, sc, x: dir > 0 ? -60 : W + 60, t: 0, dead: false, dt: 0, graze: 0, spd: A.speed * rnd(0.8, 1.2) });
    an.sort((a, b) => a.y - b.y);
  }
  function hit(a, px, py) {
    const A = a.A, L = A.bird ? 3 : A.h * 0.9;
    const cx = a.x, cy = a.y - (L + A.h / 2) * a.sc;
    const rx = (A.w / 2 + 6) * a.sc, ry = (A.h / 2 + L * 0.35 + 6) * a.sc;
    return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
  }
  function shoot(px, py) {
    if (done || s.ammo <= 0) return;
    s.ammo--;
    shots++;
    fx.push({ x: px, y: py, t: 0 });
    for (let i = an.length - 1; i >= 0; i--) {
      const a = an[i];
      if (!a.dead && hit(a, px, py)) { a.dead = true; meat += a.A.lbs; kills.push(a.A.name); break; }
    }
    if (s.ammo <= 0) setTimeout(end, 600);
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  cv.onpointermove = (e) => (aim = pos(e));
  cv.onpointerdown = (e) => { e.preventDefault(); aim = pos(e); shoot(aim.x, aim.y); };

  function drawAnimal(a) {
    const A = a.A;
    ctx.save();
    ctx.translate(a.x, a.y);
    if (a.dead) { ctx.globalAlpha = Math.max(0, 1 - a.dt / 2.2); ctx.rotate(-a.dir * Math.min(1.4, a.dt * 5) * 0.5); }
    ctx.scale(a.dir * a.sc, a.sc);
    const L = A.bird ? 3 : A.h * 0.9, ph = a.graze > 0 || a.dead ? 0 : a.t * a.spd * 0.07, sw = Math.sin(ph) * A.w * 0.12;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, A.w * 0.55, 4, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = A.col; ctx.lineWidth = Math.max(2, A.w * 0.07); ctx.lineCap = 'round';
    if (!A.bird) {
      ctx.beginPath();
      ctx.moveTo(-A.w * 0.3, -L); ctx.lineTo(-A.w * 0.3 + sw, 0); ctx.moveTo(-A.w * 0.22, -L); ctx.lineTo(-A.w * 0.22 - sw, 0);
      ctx.moveTo(A.w * 0.25, -L); ctx.lineTo(A.w * 0.25 - sw, 0); ctx.moveTo(A.w * 0.33, -L); ctx.lineTo(A.w * 0.33 + sw, 0);
      ctx.stroke();
    }
    const by = -L - A.h / 2;
    ctx.fillStyle = A.col; ctx.beginPath(); ctx.ellipse(0, by, A.w / 2, A.h / 2, 0, 0, 7); ctx.fill();
    if (A.belly) { ctx.fillStyle = A.belly; ctx.beginPath(); ctx.ellipse(0, by + A.h * 0.22, A.w * 0.36, A.h * 0.18, 0, 0, 7); ctx.fill(); }
    if (A.hump) { ctx.fillStyle = '#3a271a'; ctx.beginPath(); ctx.ellipse(A.w * 0.18, by - A.h * 0.25, A.w * 0.3, A.h * 0.42, 0, 0, 7); ctx.fill(); }
    const hx = A.w * 0.52, hy = A.hump ? by + A.h * 0.15 : by - A.h * 0.45;
    ctx.fillStyle = A.hump ? '#2e1f14' : A.col;
    ctx.beginPath(); ctx.ellipse(hx, hy, A.h * (A.hump ? 0.42 : 0.32), A.h * (A.hump ? 0.36 : 0.26), 0, 0, 7); ctx.fill();
    if (!A.hump && !A.bird) { ctx.strokeStyle = A.col; ctx.lineWidth = A.h * 0.28; ctx.beginPath(); ctx.moveTo(A.w * 0.35, by - A.h * 0.1); ctx.lineTo(hx - 2, hy + 2); ctx.stroke(); }
    if (A.ears) { ctx.fillStyle = A.col; ctx.beginPath(); ctx.ellipse(hx - A.h * 0.1, hy - A.h * 0.6, A.h * 0.1, A.h * 0.4, -0.2, 0, 7); ctx.fill(); }
    if (A.antlers) {
      ctx.strokeStyle = '#d8c8a8'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(hx - 2, hy - 4); ctx.lineTo(hx - 10, hy - 26); ctx.moveTo(hx - 6, hy - 14); ctx.lineTo(hx + 2, hy - 22); ctx.moveTo(hx - 9, hy - 22); ctx.lineTo(hx - 18, hy - 28);
      ctx.stroke();
    }
    if (A.hump) { ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 2, hy - A.h * 0.25); ctx.quadraticCurveTo(hx, hy - A.h * 0.6, hx + 5, hy - A.h * 0.5); ctx.stroke(); }
    if (A.bird) { ctx.fillStyle = '#5e564b'; ctx.beginPath(); ctx.moveTo(-A.w * 0.5, by); ctx.lineTo(-A.w * 0.9, by - A.h * 0.5); ctx.lineTo(-A.w * 0.8, by + A.h * 0.2); ctx.fill(); }
    ctx.restore();
  }

  function frame(t) {
    if (done || ui.screen !== 'hunt') return;
    if (waitingToRotate()) { last = t; requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    time -= dt;
    if (time <= 0) { end(); return; }
    spawn -= dt;
    if (spawn <= 0) { spawnAnimal(); spawn = rnd(0.7, 1.8); }
    for (const a of an) {
      a.t += dt;
      if (a.dead) { a.dt += dt; continue; }
      if (a.graze > 0) a.graze -= dt;
      else { a.x += a.dir * a.spd * a.sc * dt; if (chance(dt * 0.25) && a.A.lbs > 40) a.graze = rnd(0.6, 1.6); }
    }
    for (let i = an.length - 1; i >= 0; i--) { const a = an[i]; if (a.x < -100 || a.x > W + 100 || a.dt > 2.2) an.splice(i, 1); }

    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    sky.addColorStop(0, rgb(P.top)); sky.addColorStop(1, rgb(P.hor));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.42);
    ctx.fillStyle = rgb(mix(P.g, P.hor, 0.45));
    ctx.beginPath(); ctx.moveTo(0, H * 0.42);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, H * 0.42 - 26 * fbm(x * 0.006 + 4) - (reg === 'rockies' || reg === 'forest' ? 60 * fbm(x * 0.004 + 9) : 0));
    ctx.lineTo(W, H * 0.42); ctx.fill();
    const g = ctx.createLinearGradient(0, H * 0.42, 0, H);
    g.addColorStop(0, rgb(P.g, 0.95)); g.addColorStop(1, rgb(P.g, 0.7));
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.42, W, H * 0.58);
    let di = 0;
    const drawDecorUpTo = (y) => {
      while (di < decor.length && decor[di].y <= y) {
        const d = decor[di++];
        if (d.k === 'tree') { ctx.fillStyle = rgb(mix([40, 70, 50], P.g, 0.2)); ctx.beginPath(); ctx.moveTo(d.x, d.y - 70 * d.s); ctx.lineTo(d.x - 20 * d.s, d.y); ctx.lineTo(d.x + 20 * d.s, d.y); ctx.fill(); }
        else { ctx.fillStyle = rgb(mix([80, 100, 70], P.g, 0.35)); ctx.beginPath(); ctx.ellipse(d.x, d.y - 6 * d.s, 22 * d.s, 10 * d.s, 0, 0, 7); ctx.fill(); }
      }
    };
    for (const a of an) { drawDecorUpTo(a.y); drawAnimal(a); }
    drawDecorUpTo(H * 2);
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      if (f.t > 0.35) { fx.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(255,240,200,${1 - f.t / 0.35})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, 6 + f.t * 40, 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,250,235,.9)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.arc(aim.x, aim.y, 14, 0, 7);
    ctx.moveTo(aim.x - 22, aim.y); ctx.lineTo(aim.x - 6, aim.y); ctx.moveTo(aim.x + 6, aim.y); ctx.lineTo(aim.x + 22, aim.y);
    ctx.moveTo(aim.x, aim.y - 22); ctx.lineTo(aim.x, aim.y - 6); ctx.moveTo(aim.x, aim.y + 6); ctx.lineTo(aim.x, aim.y + 22);
    ctx.stroke();
    const full = meat >= carry;
    ctx.save(); ctx.fillStyle = 'rgba(16,24,28,.78)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(14, 14, 230, 182, 12) : ctx.rect(14, 14, 230, 182); ctx.fill();
    // carry meter
    ctx.fillStyle = '#2c3d44'; ctx.fillRect(30, 176, 198, 8);
    ctx.fillStyle = full ? '#94c47e' : '#e3a43c'; ctx.fillRect(30, 176, 198 * Math.min(1, meat / carry), 8);
    [['Meat shot', `${meat} lbs`], ['Can carry', `${carry} lbs`], ['Rounds', s.ammo], ['Time', `${Math.ceil(time)}s`]].forEach(([k, v], i) => {
      ctx.font = '600 14px "Libre Franklin", sans-serif'; ctx.fillStyle = '#c9d3cf'; ctx.textAlign = 'left'; ctx.fillText(k, 30, 44 + i * 34);
      ctx.font = '700 22px "IBM Plex Mono", monospace'; ctx.fillStyle = '#f6d48a'; ctx.textAlign = 'right'; ctx.fillText(String(v), 230, 46 + i * 34);
    });
    ctx.textAlign = 'left'; ctx.restore();
    if (full) {
      ctx.save(); ctx.font = '700 24px "Libre Franklin", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(16,24,28,.85)';
      const msg = "That's all you can carry. Head back to the wagon!";
      ctx.strokeText(msg, W / 2 + 110, 46); ctx.fillStyle = '#b9dca6'; ctx.fillText(msg, W / 2 + 110, 46); ctx.restore();
    }
    $('#hR').textContent = s.ammo;
    $('#hM').textContent = meat;
    $('#hT').textContent = Math.ceil(time) + 's';
    requestAnimationFrame(frame);
  }

  function end() {
    if (done) return;
    done = true;
    exitLandscape();
    const got = Math.min(meat, carry);
    s.food += got;
    const tally = {};
    kills.forEach((k) => (tally[k] = (tally[k] || 0) + 1));
    const killTxt = Object.entries(tally).map(([k, n]) => `${n} ${k}`).join(', ');
    log(got ? `Hunted ${got} lbs of meat${killTxt ? ` (${killTxt})` : ''}.` : 'A day of hunting brought back nothing.', got ? 'good' : '');
    queueModal({ title: got ? 'Back to camp' : 'Empty-handed', tone: got ? 'good' : '', icon: 'hunt',
      body: killTxt ? `<p>You shot ${esc(killTxt)}.</p>
        <div class="tally"><div><small>Meat shot</small><b>${meat} lbs</b></div><div><small>Carried to the wagon</small><b class="good">+${got} lbs</b></div>${meat > carry ? `<div><small>Left behind</small><b class="bad">${meat - carry} lbs</b></div>` : ''}</div>
        ${meat > carry ? `<p class="muted">${plural(alive().length, 'traveler')} can carry about 100 lbs each, ${carry} lbs in all. The rest was left for the wolves.</p>` : ''}`
        : `<p>You fired ${plural(shots, 'shot')} and brought nothing down.</p>` });
    if (tally.bison) award('bison');
    advanceDay('hunt', { noEvents: true });
    backToTrail();
  }
  $('#hEnd').onclick = end;
  requestAnimationFrame((t) => { last = t; frame(t); });
}
