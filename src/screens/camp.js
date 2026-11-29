// Make camp: give each traveler a job for the night with one click, then sleep and see what got done.
import { $, esc, hash1, rnd } from '../util.js';
import { state, ui, alive } from '../state.js';
import { campNight, DUTIES } from '../sim.js';
import { icon, portrait } from '../icons.js';
import { queueModal } from '../modal.js';
import { show } from './show.js';
import { stopTravel, backToTrail } from './travel.js';

function defaults() {
  const s = state;
  const order = [s.broken ? 'repair' : null, s.oxenHealth < 60 ? 'oxen' : null, s.food < 150 ? 'forage' : null, 'forage', 'herbs', 'scout', 'cook'].filter(Boolean);
  let k = 0;
  return s.party.map((p) => (!p.alive ? null : p.sick || p.health < 45 ? 'rest' : order[k++ % order.length]));
}

export function campScreen() {
  stopTravel();
  const s = state;
  const assign = defaults();
  show('camp', `<div class="mini-head"><div><p class="eyebrow">Evening</p><h2>Make camp</h2></div></div>
  <div class="mini-wrap camp-scene"><canvas id="campC" width="960" height="300" aria-label="The camp at night"></canvas></div>
  <p class="howto">${icon('info', 16)}<span>Pick one job for each person. Sick people can only rest.</span></p>
  <section class="duties" id="duties"></section>
  <div class="actions"><button class="btn primary bigbtn" id="bSleep">${icon('rest', 22)} Sleep (1 day)</button><button class="btn" id="bLeave">Break camp</button></div>`);
  const draw = () => {
    $('#duties').innerHTML = s.party.map((p, i) => {
      if (!p.alive) return '';
      return `<div class="duty-row"><div class="who">${portrait(i, 44)}<span><b>${esc(p.name.split(' ')[0])}</b><small>${Math.round(p.health)}% ${p.sick ? '· ' + esc(p.sick.name.replace(/^a /, '')) : ''}</small></span></div>
      <div class="duty-opts">${DUTIES.map((d) => {
        const off = (p.sick || p.health < 25) && d.id !== 'rest';
        return `<button class="dopt ${assign[i] === d.id ? 'on' : ''}" data-i="${i}" data-d="${d.id}" ${off ? 'disabled' : ''} title="${esc(d.note)}" aria-pressed="${assign[i] === d.id}">${icon(d.icon, 22)}<span>${d.label}</span></button>`;
      }).join('')}</div></div>`;
    }).join('');
    document.querySelectorAll('.dopt').forEach((b) => (b.onclick = () => { assign[+b.dataset.i] = b.dataset.d; draw(); }));
  };
  draw();
  // a small animated campfire
  const cv = $('#campC'), ctx = cv.getContext('2d');
  const sparks = [];
  const loop = (t) => {
    if (ui.screen !== 'camp') return;
    const W = 960, H = 300, k = t / 1000;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0f1a2a'); sky.addColorStop(1, '#2a3346');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,255,240,${0.4 + 0.5 * Math.abs(Math.sin(k + i))})`; ctx.fillRect(hash1(i) * W, hash1(i + 7) * H * 0.55, 2, 2); }
    ctx.fillStyle = '#f2ecd8'; ctx.beginPath(); ctx.arc(820, 60, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b2418'; ctx.beginPath(); ctx.moveTo(0, 220); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 210 - 18 * Math.sin(x / 140)); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // wagon silhouette
    ctx.fillStyle = '#2b2a2a'; ctx.fillRect(110, 190, 150, 30);
    ctx.fillStyle = '#4a4a46'; ctx.beginPath(); ctx.moveTo(105, 190); ctx.bezierCurveTo(105, 120, 260, 120, 265, 190); ctx.fill();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(140, 228, 18, 0, 7); ctx.arc(232, 228, 18, 0, 7); ctx.stroke();
    // fire
    const fx = W / 2, fy = 240;
    const glow = ctx.createRadialGradient(fx, fy, 5, fx, fy, 200);
    glow.addColorStop(0, 'rgba(255,170,80,.45)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 200, fy - 200, 400, 300);
    ctx.strokeStyle = '#4a2f1c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(fx - 34, fy + 14); ctx.lineTo(fx + 34, fy); ctx.moveTo(fx + 34, fy + 14); ctx.lineTo(fx - 34, fy); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const h = 50 + 14 * Math.sin(k * 9 + i * 2);
      ctx.fillStyle = ['#ff8a2b', '#ffb347', '#ffe08a'][i];
      ctx.beginPath(); ctx.moveTo(fx - 26 + i * 9, fy + 4); ctx.quadraticCurveTo(fx - 10 + Math.sin(k * 7 + i) * 8, fy - h, fx + i * 3, fy - h - 10 + i * 12); ctx.quadraticCurveTo(fx + 14 - i * 4, fy - h * 0.6, fx + 26 - i * 9, fy + 4); ctx.fill();
    }
    if (Math.random() < 0.3) sparks.push({ x: fx + rnd(-10, 10), y: fy - 30, v: rnd(30, 70), l: 0 });
    for (let i = sparks.length - 1; i >= 0; i--) { const sp = sparks[i]; sp.l += 1 / 60; sp.y -= sp.v / 60; sp.x += Math.sin(sp.l * 6) * 0.6; if (sp.l > 1.4) { sparks.splice(i, 1); continue; } ctx.fillStyle = `rgba(255,200,120,${1.4 - sp.l})`; ctx.fillRect(sp.x, sp.y, 2, 2); }
    // people around the fire
    alive().forEach((p, i) => {
      const slot = [-150, 150, -90, 90, -210][i % 5];
      const px = fx + slot, py = fy + 18 - (Math.abs(slot) < 100 ? 10 : 0);
      ctx.fillStyle = '#211a15'; ctx.beginPath(); ctx.arc(px, py - 34, 9, 0, 7); ctx.fill(); ctx.fillRect(px - 10, py - 26, 20, 28);
    });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  $('#bLeave').onclick = () => backToTrail();
  $('#bSleep').onclick = () => {
    const out = campNight(assign);
    queueModal({ title: 'Morning in camp', icon: 'sun', tone: 'good', body: `<ul class="results">${out.map((o) => `<li>${icon(o.icon, 20)}<span>${esc(o.text)}</span></li>`).join('')}</ul>` });
    backToTrail();
  };
}
