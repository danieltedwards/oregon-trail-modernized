// The painted side-view trail scene: sky, parallax terrain by region and season, landmarks, the wagon and weather.
// Everything is drawn procedurally on one canvas that moves between screens.
import { LM } from './data.js';
import { state, date, region, curLm, nextLm } from './state.js';
import { hash1, fbm, mix, rgb } from './util.js';

export const scene = { canvas: null, ctx: null, dpr: 1, disp: 0, demo: 0, last: 0, zoom: 0.7, vel: 0, target: 0, dayLen: 3, finds: [], pops: [], hooks: [], onHazard: null, onMiss: null, geom: null };
const PXM = 14; // pixels per mile on the near layer at zoom 1 on a 1000px-wide view
let pxm = PXM; // the current pixels per mile, set each frame from zoom and width
export const ZOOMS = [0.55, 0.7, 0.85, 1, 1.25];

export function attachScene(slot) {
  if (!scene.canvas) {
    scene.canvas = document.createElement('canvas');
    scene.canvas.className = 'scene';
    scene.ctx = scene.canvas.getContext('2d');
    scene.canvas.setAttribute('role', 'img');
    scene.canvas.setAttribute('aria-label', 'A covered wagon and oxen on the trail');
  }
  slot.prepend(scene.canvas);
  if (state) scene.disp = state.miles;
  resizeScene();
}
export function resizeScene() {
  const c = scene.canvas;
  if (!c || !c.isConnected) return;
  const r = c.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  scene.dpr = dpr;
  c.width = Math.max(10, Math.round(r.width * dpr));
  c.height = Math.max(10, Math.round(r.height * dpr));
}

const SEASON_GROUND = [[188, 196, 198], [176, 180, 170], [132, 146, 92], [104, 150, 74], [96, 142, 64], [146, 148, 78], [168, 150, 82], [170, 146, 84], [160, 128, 74], [146, 110, 66], [128, 116, 96], [176, 184, 186]];

export function scenePalette() {
  const mo = state ? date().getMonth() : 4, reg = region(), w = state ? state.weather : { kind: 'clear', t: 65 };
  let g = SEASON_GROUND[mo];
  if (reg === 'desert') g = mix(g, [178, 160, 116], 0.6);
  if (reg === 'highplains') g = mix(g, [160, 140, 96], 0.35);
  if (reg === 'rockies') g = mix(g, [130, 124, 96], 0.3);
  if (reg === 'valley') g = mix(g, [90, 150, 70], 0.6);
  if (w.kind === 'snow' || w.kind === 'blizzard') g = mix(g, [226, 232, 236], 0.75);
  let top = [64, 124, 176], hor = [236, 200, 150];
  if (w.kind === 'cloudy') { top = [112, 130, 144]; hor = [196, 196, 188]; }
  if (w.kind === 'rain') { top = [86, 98, 110]; hor = [150, 156, 156]; }
  if (w.kind === 'storm') { top = [46, 52, 64]; hor = [110, 108, 104]; }
  if (w.kind === 'snow' || w.kind === 'blizzard') { top = [150, 160, 170]; hor = [214, 218, 222]; }
  return { g, top, hor, reg, w, mo };
}

function layer(ctx, W, H, cam, f, { base, amp, freq, seed, col, ridge, mesa, wagonX }) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 6; x += 6) {
    const wx = (cam * f + (wagonX - x)) * freq + seed;
    let n = fbm(wx);
    if (ridge) n = 1 - Math.abs(n * 2 - 1) * 0.9;
    if (mesa) n = n > 0.56 ? 0.95 : n * 0.35;
    ctx.lineTo(x, base - amp * n);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
}

function drawScene(dt) {
  const c = scene.canvas;
  if (!c || !c.isConnected) return;
  const ctx = scene.ctx, dpr = scene.dpr, W = c.width / dpr, H = c.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let moving = false;
  if (!state) { scene.demo += dt * 2.2; scene.disp = scene.demo; moving = true; }
  else {
    // roll at a steady speed across the whole day instead of jumping and stopping
    const t = state.miles, d = t - scene.disp;
    if (t !== scene.target) { scene.target = t; scene.vel = Math.max(0, d) / Math.max(0.3, scene.dayLen); }
    if (Math.abs(d) > 60 || d < 0) scene.disp = t;
    else if (d > 0.001) {
      const v = state.traveling ? scene.vel : Math.max(scene.vel, d * 3);
      scene.disp = Math.min(t, scene.disp + v * dt);
      moving = true;
    } else scene.disp = t;
  }
  pxm = PXM * scene.zoom * Math.max(0.45, Math.min(1, W / 1000));
  const dm = scene.disp, cam = dm * pxm;
  const P = scenePalette(), reg = P.reg;
  const hz = H * 0.62;
  const now = performance.now() / 1000;

  // sky and sun
  const sky = ctx.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, rgb(P.top));
  sky.addColorStop(1, rgb(P.hor));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  if (P.w.kind === 'clear' || P.w.kind === 'cloudy') {
    ctx.fillStyle = 'rgba(255,236,190,.9)'; ctx.beginPath(); ctx.arc(W * 0.2, H * 0.2, H * 0.07, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,236,190,.18)'; ctx.beginPath(); ctx.arc(W * 0.2, H * 0.2, H * 0.13, 0, 7); ctx.fill();
  }
  // clouds
  const ncl = P.w.kind === 'clear' ? 3 : 7;
  for (let i = 0; i < ncl; i++) {
    const sp = 8 + hash1(i) * 10;
    const x = ((hash1(i + 3) * W * 1.6 + now * sp + cam * 0.03) % (W * 1.6)) - W * 0.3;
    const y = H * (0.08 + hash1(i + 9) * 0.25), s = 30 + hash1(i + 5) * 50;
    ctx.fillStyle = P.w.kind === 'storm' ? 'rgba(60,64,74,.75)' : P.w.kind === 'rain' ? 'rgba(170,176,180,.7)' : 'rgba(255,255,255,.78)';
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.32, 0, 0, 7);
    ctx.ellipse(x + s * 0.5, y - s * 0.12, s * 0.6, s * 0.3, 0, 0, 7);
    ctx.ellipse(x - s * 0.5, y + 2, s * 0.5, s * 0.22, 0, 0, 7);
    ctx.fill();
  }
  const wagonX = W * 0.6;
  const haze = (k) => rgb(mix(P.g, P.hor, k));

  // far layer
  if (reg === 'rockies' || reg === 'cascades' || reg === 'valley') {
    if (reg !== 'rockies') { // Mount Hood
      const mx = W * 0.28, my = hz - H * 0.42;
      ctx.fillStyle = rgb(mix([120, 130, 150], P.hor, 0.45));
      ctx.beginPath(); ctx.moveTo(mx - H * 0.55, hz); ctx.lineTo(mx - H * 0.05, my + 4); ctx.lineTo(mx + H * 0.04, my); ctx.lineTo(mx + H * 0.6, hz); ctx.fill();
      ctx.fillStyle = 'rgba(245,248,250,.92)';
      ctx.beginPath(); ctx.moveTo(mx - H * 0.17, my + H * 0.15); ctx.lineTo(mx - H * 0.05, my + 4); ctx.lineTo(mx + H * 0.04, my); ctx.lineTo(mx + H * 0.2, my + H * 0.16);
      ctx.lineTo(mx + H * 0.08, my + H * 0.12); ctx.lineTo(mx, my + H * 0.17); ctx.lineTo(mx - H * 0.08, my + H * 0.11); ctx.fill();
    } else {
      ctx.save();
      layer(ctx, W, H, cam, 0.08, { base: hz, amp: H * 0.38, freq: 0.012, seed: 11, col: rgb(mix([110, 118, 138], P.hor, 0.4)), ridge: true, wagonX });
      ctx.clip();
      ctx.fillStyle = 'rgba(244,247,250,.9)';
      ctx.fillRect(0, 0, W, hz - H * 0.24);
      ctx.restore();
    }
  } else if (reg === 'highplains') {
    layer(ctx, W, H, cam, 0.1, { base: hz, amp: H * 0.14, freq: 0.006, seed: 3, col: rgb(mix([150, 120, 96], P.hor, 0.45)), mesa: true, wagonX });
  } else if (reg === 'desert') {
    layer(ctx, W, H, cam, 0.1, { base: hz, amp: H * 0.1, freq: 0.005, seed: 5, col: rgb(mix([140, 120, 110], P.hor, 0.5)), mesa: true, wagonX });
  } else {
    layer(ctx, W, H, cam, 0.1, { base: hz, amp: H * 0.05, freq: 0.004, seed: 1, col: haze(0.55), wagonX });
  }

  // mid layer, with conifers in the mountains
  const midAmp = { plains: 0.05, highplains: 0.07, rockies: 0.13, desert: 0.04, forest: 0.16, cascades: 0.14, valley: 0.06 }[reg] * H;
  layer(ctx, W, H, cam, 0.35, { base: hz + H * 0.04, amp: midAmp, freq: 0.008, seed: 21, col: haze(0.28), wagonX });
  if (reg === 'forest' || reg === 'cascades' || reg === 'rockies') {
    const f = 0.35, step = 13;
    const startW = Math.floor((cam * f - (W - wagonX)) / step) - 2, endW = Math.ceil((cam * f + wagonX) / step) + 2;
    ctx.fillStyle = rgb(mix([42, 72, 52], P.hor, 0.25));
    for (let k = startW; k < endW; k++) {
      if (hash1(k * 1.7) < (reg === 'rockies' ? 0.6 : 0.25)) continue;
      const x = wagonX - (k * step - cam * f);
      const y = hz + H * 0.04 - midAmp * fbm(k * step * 0.008 + 21) + 3, h = 10 + hash1(k) * 14;
      ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x - h * 0.32, y); ctx.lineTo(x + h * 0.32, y); ctx.fill();
    }
  }

  // landmarks
  if (state) {
    for (const lm of [curLm(), nextLm()]) {
      if (!lm) continue;
      const dx = lm.mile - dm;
      if (dx < -25 || dx > 40) continue;
      drawLandmark(ctx, LM[lm.id], wagonX - 150 * scene.zoom - dx * pxm * 0.55, hz + H * 0.06, H, P);
    }
  }

  // ground
  const gy = hz + H * 0.1;
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  gg.addColorStop(0, rgb(P.g));
  gg.addColorStop(1, rgb(P.g, 0.72));
  ctx.fillStyle = gg;
  ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = rgb(P.g, 0.9);
  ctx.beginPath(); ctx.moveTo(0, gy);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, gy - 3 * fbm((cam * 0.7 + (wagonX - x)) * 0.02));
  ctx.lineTo(W, gy + 2); ctx.lineTo(0, gy + 2); ctx.fill();

  // trail ruts
  const ty = gy + (H - gy) * 0.48;
  ctx.fillStyle = rgb(mix(P.g, [150, 120, 84], 0.5), 0.95);
  ctx.fillRect(0, ty - 7, W, 16);
  ctx.fillStyle = rgb(mix(P.g, [120, 96, 66], 0.6));
  ctx.fillRect(0, ty - 4, W, 2);
  ctx.fillRect(0, ty + 5, W, 2);

  // rivers
  if (state) {
    for (const lm of [curLm(), nextLm()]) {
      if (!lm || LM[lm.id].kind !== 'river') continue;
      const dx = lm.mile - dm;
      if (dx < -30 || dx > 30) continue;
      const rx = wagonX - 145 * scene.zoom - dx * pxm;
      const wg = ctx.createLinearGradient(0, gy, 0, H);
      wg.addColorStop(0, '#5c8fb0'); wg.addColorStop(1, '#33698c');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.moveTo(rx - 150, gy); ctx.lineTo(rx, gy); ctx.lineTo(rx + 40, H); ctx.lineTo(rx - 110, H); ctx.fill();
      ctx.strokeStyle = 'rgba(230,242,250,.55)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) {
        const yy = gy + ((i * 17 + now * 14) % (H - gy)), t = (yy - gy) / (H - gy);
        const l = rx - 150 + 40 * t, r = rx + 40 * t, xx = l + (r - l) * hash1(i * 3.3);
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 14, yy); ctx.stroke();
      }
    }
  }

  // grass tufts or sagebrush
  {
    const step = 23;
    const startW = Math.floor((cam - (W - wagonX)) / step) - 2, endW = Math.ceil((cam + wagonX) / step) + 2;
    for (let k = startW; k < endW; k++) {
      const h = hash1(k * 2.31);
      if (h < 0.35) continue;
      const x = wagonX - (k * step - cam) + hash1(k) * 10, y = gy + 8 + hash1(k * 5.1) * (H - gy - 14);
      if (Math.abs(y - ty) < 10) continue;
      if (reg === 'desert' || reg === 'highplains') {
        ctx.fillStyle = rgb(mix([110, 124, 96], P.g, 0.3));
        ctx.beginPath(); ctx.ellipse(x, y, 6 + h * 5, 3 + h * 2, 0, 0, 7); ctx.fill();
      } else {
        ctx.strokeStyle = rgb(P.g, 0.62); ctx.lineWidth = 1.2; ctx.beginPath();
        for (let j = -2; j <= 2; j++) { ctx.moveTo(x + j * 2, y); ctx.lineTo(x + j * 3.2, y - 5 - h * 6); }
        ctx.stroke();
      }
    }
  }

  const k = Math.max(0.85, Math.min(1.6, H / 220)) * scene.zoom; // wagon and pickup size follows the view's zoom
  ctx.save(); ctx.translate(wagonX, ty + 4); ctx.scale(k, k);
  drawWagon(ctx, 0, 0, cam, moving, cam * 0.09, state ? state.oxen : 4, state ? state.broken : null);
  ctx.restore();
  scene.geom = { W, H, wagonX, gy, ty, k };
  if (state) drawFinds(ctx, W, H, wagonX, gy, dm, now);

  // weather
  const wk = P.w.kind;
  if (wk === 'rain' || wk === 'storm') {
    ctx.strokeStyle = 'rgba(210,225,240,.55)'; ctx.lineWidth = 1; ctx.beginPath();
    const n = wk === 'storm' ? 140 : 80;
    for (let i = 0; i < n; i++) {
      const x = (hash1(i) * W + now * 60) % W, y = (hash1(i + 50) * H + now * (500 + hash1(i) * 200)) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12);
    }
    ctx.stroke();
    if (wk === 'storm' && Math.floor(now * 1.3) % 7 === 0 && hash1(Math.floor(now * 8)) > 0.6) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(0, 0, W, H); }
  }
  if (wk === 'snow' || wk === 'blizzard') {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    const n = wk === 'blizzard' ? 260 : 110;
    for (let i = 0; i < n; i++) {
      const sp = wk === 'blizzard' ? 160 : 12;
      const x = (hash1(i) * W * 1.2 - now * sp + W * 10) % W, y = (hash1(i + 70) * H + now * (30 + hash1(i) * 40)) % H;
      ctx.fillRect(x, y, 2, 2);
    }
    if (wk === 'blizzard') { ctx.fillStyle = 'rgba(230,236,240,.35)'; ctx.fillRect(0, 0, W, H); }
  }
}

export function drawWagon(ctx, x, y, cam, moving, phase, oxen, broken) {
  const ink = '#2a1d12';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x - 40, y + 4, 120, 6, 0, 0, 7); ctx.fill();
  // oxen, facing west (left)
  const nOx = Math.min(2, Math.ceil(oxen / 2));
  ctx.strokeStyle = ink; ctx.lineWidth = 2;
  if (oxen > 0) {
    for (let r = 0; r < nOx; r++) drawOx(ctx, x - 92 - r * 46, y, phase + r * 1.3, moving, r);
    ctx.beginPath(); ctx.moveTo(x - 40, y - 16); ctx.lineTo(x - 82 - (nOx - 1) * 46, y - 22); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(x - 40, y - 16); ctx.lineTo(x - 70, y - 2); ctx.stroke();
  }
  // an emigrant walking beside the wagon
  const wx = x - 30, wy = y + 10, ls = moving ? Math.sin(phase * 1.3) * 5 : 0;
  ctx.strokeStyle = '#3b2b20'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(wx, wy - 14); ctx.lineTo(wx - ls, wy); ctx.moveTo(wx, wy - 14); ctx.lineTo(wx + ls, wy); ctx.stroke();
  ctx.fillStyle = '#5a3e2e'; ctx.fillRect(wx - 3.5, wy - 27, 7, 14);
  ctx.fillStyle = '#e0bd98'; ctx.beginPath(); ctx.arc(wx, wy - 31, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(wx - 6, wy - 35, 12, 2); ctx.fillRect(wx - 3.5, wy - 38, 7, 4);
  // wagon box
  ctx.fillStyle = '#6b4428'; ctx.fillRect(x - 40, y - 36, 82, 20);
  ctx.fillStyle = '#57361f'; ctx.fillRect(x - 40, y - 22, 82, 6);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 40 + i * 20.5, y - 36); ctx.lineTo(x - 40 + i * 20.5, y - 16); ctx.stroke(); }
  // canvas bonnet
  ctx.fillStyle = '#efe6d2';
  ctx.beginPath(); ctx.moveTo(x - 46, y - 36);
  ctx.bezierCurveTo(x - 50, y - 80, x - 30, y - 84, x, y - 84);
  ctx.bezierCurveTo(x + 30, y - 84, x + 50, y - 80, x + 46, y - 36);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,100,70,.35)'; ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 16, y - 36); ctx.quadraticCurveTo(x + i * 16.5, y - 60, x + i * 14, y - 83); ctx.stroke(); }
  ctx.fillStyle = '#d9ccb0'; ctx.beginPath(); ctx.ellipse(x - 45, y - 56, 4, 18, 0, 0, 7); ctx.fill();
  // wheels
  const rot = cam / 14;
  drawWheel(ctx, x + 26, y - 12, 16, rot, broken === 'wheel');
  drawWheel(ctx, x - 26, y - 10, 13, rot * 1.25, false);
  if (broken) { ctx.fillStyle = '#e3a43c'; ctx.font = '700 12px "Libre Franklin", sans-serif'; ctx.fillText('repairs needed', x - 38, y - 92); }
  ctx.restore();
}
function drawWheel(ctx, x, y, r, a, broken) {
  ctx.strokeStyle = '#2a1d12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, broken ? 5.2 : 7); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    if (broken && i % 3 === 0) continue;
    const t = a + (i * Math.PI) / 5;
    ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
  ctx.stroke();
  ctx.fillStyle = '#2a1d12'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
}
function drawOx(ctx, x, y, ph, moving, r) {
  const col = r % 2 ? '#8a5a36' : '#a8764a', dark = '#3d2817';
  const sw = moving ? Math.sin(ph) * 5 : 0, bob = moving ? Math.abs(Math.sin(ph)) * 1.2 : 0;
  ctx.strokeStyle = dark; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 12); ctx.lineTo(x - 14 + sw, y); ctx.moveTo(x - 8, y - 12); ctx.lineTo(x - 8 - sw, y);
  ctx.moveTo(x + 13, y - 12); ctx.lineTo(x + 13 - sw, y); ctx.moveTo(x + 19, y - 12); ctx.lineTo(x + 19 + sw, y);
  ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + 2, y - 21 - bob, 22, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(x, y - 25 - bob, 14, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x - 24, y - 23 - bob, 8, 6.5, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(x - 30, y - 21 - bob, 3.5, 3, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ece0c4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 22, y - 29 - bob); ctx.quadraticCurveTo(x - 18, y - 36 - bob, x - 13, y - 34 - bob); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 24, y - 24 - bob); ctx.quadraticCurveTo(x + 29, y - 16, x + 26, y - 10); ctx.stroke();
  ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 20, y - 33 - bob, 4, 14);
}
function drawLandmark(ctx, L, x, y, H, P) {
  const tone = (k) => rgb(mix(k, P.hor, 0.22));
  ctx.save();
  if (L.kind === 'rock' && L.shape === 'chimney') {
    ctx.fillStyle = tone([176, 138, 104]);
    ctx.beginPath(); ctx.moveTo(x - H * 0.3, y);
    ctx.quadraticCurveTo(x - H * 0.08, y - H * 0.12, x - H * 0.035, y - H * 0.2);
    ctx.lineTo(x - H * 0.025, y - H * 0.44); ctx.lineTo(x + H * 0.025, y - H * 0.45); ctx.lineTo(x + H * 0.035, y - H * 0.2);
    ctx.quadraticCurveTo(x + H * 0.08, y - H * 0.12, x + H * 0.3, y); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + 2, y - H * 0.44, H * 0.02, H * 0.24);
  } else if (L.kind === 'rock' && L.shape === 'courthouse') {
    ctx.fillStyle = tone([170, 140, 110]);
    ctx.beginPath(); ctx.moveTo(x - H * 0.36, y); ctx.lineTo(x - H * 0.3, y - H * 0.16); ctx.lineTo(x - H * 0.06, y - H * 0.2); ctx.lineTo(x + H * 0.02, y - H * 0.12); ctx.lineTo(x + H * 0.06, y); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + H * 0.1, y); ctx.lineTo(x + H * 0.14, y - H * 0.1); ctx.lineTo(x + H * 0.24, y - H * 0.1); ctx.lineTo(x + H * 0.3, y); ctx.fill();
  } else if (L.kind === 'rock' && L.shape === 'bluff') {
    ctx.fillStyle = tone([160, 130, 100]);
    ctx.beginPath(); ctx.moveTo(x - H * 0.55, y); ctx.lineTo(x - H * 0.4, y - H * 0.2); ctx.lineTo(x - H * 0.1, y - H * 0.26); ctx.lineTo(x + H * 0.05, y - H * 0.22); ctx.lineTo(x + H * 0.12, y - H * 0.08); ctx.lineTo(x + H * 0.22, y - H * 0.18); ctx.lineTo(x + H * 0.5, y - H * 0.14); ctx.lineTo(x + H * 0.6, y); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(x - H * 0.3, y - H * 0.16, H * 0.5, 3);
  } else if (L.kind === 'falls') {
    ctx.fillStyle = tone([120, 110, 100]); ctx.fillRect(x - H * 0.2, y - H * 0.1, H * 0.4, H * 0.1);
    const t = performance.now() / 300;
    ctx.strokeStyle = 'rgba(235,246,252,.85)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const xx = x - H * 0.18 + i * H * 0.045; ctx.beginPath(); ctx.moveTo(xx, y - H * 0.1); ctx.lineTo(xx + Math.sin(t + i) * 2, y); ctx.stroke(); }
  } else if (L.kind === 'meadow') {
    ctx.fillStyle = tone([110, 160, 90]); ctx.beginPath(); ctx.ellipse(x, y, H * 0.45, H * 0.05, 0, Math.PI, 0); ctx.fill();
  } else if (L.kind === 'rock') {
    ctx.fillStyle = tone([150, 140, 128]);
    ctx.beginPath(); ctx.ellipse(x, y, H * 0.42, H * 0.16, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,40,.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - H * 0.1 + i * H * 0.05, y - H * 0.06, H * 0.02, 0, 7); ctx.stroke(); }
  } else if (L.kind === 'fort') {
    const w = H * 0.55, h = H * 0.11;
    ctx.fillStyle = tone([140, 104, 72]); ctx.fillRect(x - w / 2, y - h, w, h);
    for (let i = 0; i <= 26; i++) { const px = x - w / 2 + (i * w) / 26; ctx.beginPath(); ctx.moveTo(px - w / 52, y - h); ctx.lineTo(px, y - h - 6); ctx.lineTo(px + w / 52, y - h); ctx.fill(); }
    ctx.fillStyle = tone([120, 86, 60]); ctx.fillRect(x - w / 2 - 8, y - h - 14, 22, h + 14); ctx.fillRect(x + w / 2 - 14, y - h - 14, 22, h + 14);
    ctx.fillStyle = tone([90, 60, 40]);
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 11, y - h - 14); ctx.lineTo(x - w / 2 + 3, y - h - 26); ctx.lineTo(x - w / 2 + 17, y - h - 14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w / 2 - 17, y - h - 14); ctx.lineTo(x + w / 2 - 3, y - h - 26); ctx.lineTo(x + w / 2 + 11, y - h - 14); ctx.fill();
    ctx.strokeStyle = '#3b2c20'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y - h - 40); ctx.stroke();
    ctx.fillStyle = '#b8423a'; ctx.fillRect(x + 1, y - h - 40, 18, 11);
    ctx.fillStyle = '#f2ede2'; ctx.fillRect(x + 1, y - h - 36, 18, 3);
  } else if (L.kind === 'town') {
    for (let i = 0; i < 6; i++) {
      const bx = x - H * 0.3 + i * H * 0.11, bh = H * (0.06 + hash1(i + 2) * 0.06), bw = H * 0.09;
      ctx.fillStyle = tone(i % 2 ? [150, 110, 80] : [176, 150, 120]); ctx.fillRect(bx, y - bh, bw, bh);
      ctx.fillStyle = tone([96, 66, 50]); ctx.beginPath(); ctx.moveTo(bx - 3, y - bh); ctx.lineTo(bx + bw / 2, y - bh - H * 0.04); ctx.lineTo(bx + bw + 3, y - bh); ctx.fill();
      ctx.fillStyle = 'rgba(255,226,150,.7)'; ctx.fillRect(bx + bw * 0.35, y - bh * 0.6, bw * 0.25, bh * 0.25);
    }
  } else if (L.kind === 'pass') {
    ctx.fillStyle = tone([120, 116, 104]);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x, y - 6 - i * 8, 14 - i * 2.5, 5, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#3b2c20'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 56); ctx.stroke();
  } else if (L.kind === 'spring') {
    ctx.fillStyle = 'rgba(120,180,200,.8)'; ctx.beginPath(); ctx.ellipse(x, y - 2, H * 0.12, H * 0.025, 0, 0, 7); ctx.fill();
    const t = performance.now() / 600;
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (let i = 0; i < 6; i++) { const k = (t + i * 0.7) % 3; ctx.beginPath(); ctx.arc(x - 10 + i * 4, y - 4 - k * 10, 2 + k, 0, 7); ctx.fill(); }
  } else if (L.kind === 'end') {
    ctx.fillStyle = tone([120, 84, 56]); ctx.fillRect(x - 30, y - 28, 60, 28);
    ctx.fillStyle = tone([80, 56, 40]); ctx.beginPath(); ctx.moveTo(x - 36, y - 28); ctx.lineTo(x, y - 50); ctx.lineTo(x + 36, y - 28); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,.85)'; ctx.fillRect(x - 6, y - 18, 12, 10);
    ctx.fillStyle = tone([70, 50, 36]); ctx.fillRect(x + 16, y - 58, 7, 16);
  }
  ctx.restore();
}

// ---------- trail finds: things to click while the wagon rolls ----------
export function spawnFind(kind) {
  const g = scene.geom;
  if (!g) return;
  const onTrail = kind === 'snake' || kind === 'boulder';
  const ahead = (g.wagonX + 40 * g.k) / pxm; // just off the left (west) edge
  scene.finds.push({ kind, mile: scene.disp + ahead + Math.random() * 6, yf: onTrail ? null : 0.12 + Math.random() * 0.8, t: Math.random() * 6, hit: false });
}
export function clearFinds() { scene.finds = []; scene.pops = []; }
/** The find under a click, in page coordinates, or null. */
export function findAt(clientX, clientY) {
  const c = scene.canvas, g = scene.geom;
  if (!c || !g) return null;
  const r = c.getBoundingClientRect();
  const x = ((clientX - r.left) / r.width) * g.W, y = ((clientY - r.top) / r.height) * g.H;
  let best = null, bd = 1e9;
  for (const f of scene.finds) {
    if (f.hit) continue;
    const fx = findX(f, g, scene.disp), fy = findY(f, g);
    const d = Math.hypot(fx - x, fy - 10 - y);
    if (d < Math.max(34, 30 * g.k + 16) && d < bd) { bd = d; best = { f, x: fx, y: fy }; }
  }
  return best;
}
export function popText(x, y, text, good = true) { scene.pops.push({ x, y, text, good, t: 0 }); }
const findX = (f, g, dm) => g.wagonX - (f.mile - dm) * pxm; // everything on the ground moves together
const findY = (f, g) => (f.yf === null ? g.ty + 2 : g.gy + 6 + f.yf * (g.H - g.gy - 12));

function drawFinds(ctx, W, H, wagonX, gy, dm, now) {
  const g = scene.geom;
  for (let i = scene.finds.length - 1; i >= 0; i--) {
    const f = scene.finds[i];
    const x = findX(f, g, dm), y = findY(f, g);
    if (!f.hit && f.yf === null && x > wagonX - 128 * g.k) { f.hit = true; scene.onHazard?.(f.kind); }
    if (x > W + 40 || f.hit) {
      if (!f.hit && f.yf !== null) scene.onMiss?.(f.kind);
      scene.finds.splice(i, 1);
      continue;
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(g.k, g.k);
    drawFind(ctx, f.kind, 0, 0, now + f.t);
    ctx.restore();
  }
  for (let i = scene.pops.length - 1; i >= 0; i--) {
    const p = scene.pops[i];
    p.t += 1 / 60;
    if (p.t > 1.4) { scene.pops.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, 1.6 - p.t);
    ctx.font = '700 15px "Libre Franklin", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,28,32,.85)';
    ctx.font = `700 ${Math.round(15 * g.k)}px "Libre Franklin", sans-serif`;
    ctx.strokeText(p.text, p.x, p.y - p.t * 40);
    ctx.fillStyle = p.good ? '#f6d48a' : '#ffb4a2';
    ctx.fillText(p.text, p.x, p.y - p.t * 40);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
  }
}
function drawFind(ctx, kind, x, y, t) {
  const bad = kind === 'snake' || kind === 'boulder';
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = bad ? `rgba(240,96,72,${0.55 + pulse * 0.4})` : `rgba(255,214,120,${0.5 + pulse * 0.4})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, -8, 22 + pulse * 3, 15 + pulse * 2, 0, 0, 7); ctx.stroke();
  if (kind === 'berries') {
    ctx.fillStyle = '#3e6a35'; ctx.beginPath(); ctx.ellipse(0, -8, 14, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9283a';
    for (const [a, b] of [[-6, -10], [3, -13], [7, -6], [-2, -4], [-8, -3], [5, -16]]) { ctx.beginPath(); ctx.arc(a, b, 2.6, 0, 7); ctx.fill(); }
  } else if (kind === 'herbs') {
    ctx.strokeStyle = '#4d7a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); for (const a of [-8, -3, 2, 7]) { ctx.moveTo(a * 0.4, 0); ctx.lineTo(a, -16); } ctx.stroke();
    ctx.fillStyle = '#f4f1e4'; for (const a of [-8, -3, 2, 7]) { ctx.beginPath(); ctx.arc(a, -17, 3, 0, 7); ctx.fill(); }
  } else if (kind === 'crate') {
    ctx.fillStyle = '#8a5d34'; ctx.fillRect(-11, -20, 22, 18);
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 1.5; ctx.strokeRect(-11, -20, 22, 18);
    ctx.beginPath(); ctx.moveTo(-11, -14); ctx.lineTo(11, -14); ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.stroke();
  } else if (kind === 'spring') {
    ctx.fillStyle = '#5fa8cf'; ctx.beginPath(); ctx.ellipse(0, -4, 15, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(-4 + pulse * 6, -6, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d7eef8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -20); ctx.moveTo(-4, -16); ctx.lineTo(4, -16); ctx.stroke();
  } else if (kind === 'pouch') {
    ctx.fillStyle = '#7a5532'; ctx.beginPath(); ctx.ellipse(0, -9, 9, 10, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d2a17'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, -18); ctx.lineTo(5, -18); ctx.stroke();
  } else if (kind === 'snake') {
    ctx.strokeStyle = '#9c8a4e'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -3); ctx.bezierCurveTo(-6, -14, 0, 6, 8, -6); ctx.quadraticCurveTo(12, -14, 6, -16); ctx.stroke();
    ctx.fillStyle = '#6c5d30'; ctx.beginPath(); ctx.ellipse(6, -16, 4.5, 3.2, -0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, -17); ctx.lineTo(-2, -19); ctx.stroke();
  } else if (kind === 'boulder') {
    ctx.fillStyle = '#7d7c76'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-11, -13); ctx.lineTo(-2, -19); ctx.lineTo(10, -15); ctx.lineTo(14, 0); ctx.fill();
    ctx.fillStyle = '#9a9992'; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-2, -17); ctx.lineTo(4, -14); ctx.lineTo(-4, -9); ctx.fill();
  }
  ctx.restore();
}

export function startSceneLoop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const loop = (t) => {
    const dt = Math.min(0.05, (t - (scene.last || t)) / 1000);
    scene.last = t;
    try { drawScene(reduce && !state ? 0 : dt); scene.hooks.forEach((h) => h(dt)); } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  addEventListener('resize', resizeScene);
}
