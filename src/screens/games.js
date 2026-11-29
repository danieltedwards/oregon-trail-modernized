// The new minigames: river crossing, wagon repair, foraging, fishing, and connect-the-dots sketching.
import { rnd, rint, chance, clamp, hash1, pick } from '../util.js';
import { state, region, date } from '../state.js';
import { miniGame, label, scoreboard } from './minigame.js';

// ---------- river crossing ----------
/** Steer the wagon across. depth (ft) and width (ft) set the current and the distance. */
export function crossingGame({ name, depth, width, method }, onEnd) {
  const current = clamp((depth - 1) * 22 + (method === 'float' ? 40 : 0), 30, 230);
  const dur = clamp(width / 60, 9, 16);
  miniGame({
    name: 'crossing', eyebrow: `${name} · ${depth} ft deep · ${width} ft wide`, title: method === 'float' ? 'Float the wagon across' : 'Ford the river',
    howto: 'The current pushes the wagon downstream (right). Steer left with ← and A, or the pad buttons, or hold on the water. Dodge the driftwood. If you drift off the right edge, the wagon is swept away.',
    hud: [['prog', 'Across'], ['hits', 'Hits']], pad: true, w: 960, h: 540,
    start(api) {
      const { W, H, keys, pointer } = api;
      let x = W * 0.35, vx = 0, y = H - 60, t = 0, hits = 0, inv = 0, spawn = 0.6, logs = [], swept = false, endT = null;
      const bankTop = 70, bankBot = H - 40;
      return {
        update(dt) {
          if (endT !== null) { endT -= dt; if (endT <= 0) api.end({ hits, swept }); return; }
          t += dt; inv = Math.max(0, inv - dt);
          const p = Math.min(1, t / dur);
          y = bankBot - (bankBot - bankTop) * p;
          // current is strongest mid-river
          const mid = Math.sin(p * Math.PI);
          let ax = current * (0.4 + mid);
          let steer = (keys.r - keys.l) * 520;
          if (pointer.down) steer = clamp((pointer.x - x) * 6, -520, 520);
          ax += steer;
          vx += ax * dt; vx *= Math.pow(0.12, dt); x += vx * dt;
          x = Math.max(40, x);
          spawn -= dt;
          if (spawn <= 0) { spawn = rnd(0.45, 0.9) - depth * 0.02; logs.push({ x: -80, y: rnd(bankTop + 40, bankBot - 60), w: rnd(50, 100), v: current * rnd(1.4, 2.2) + 80 }); }
          logs.forEach((l) => (l.x += l.v * dt));
          logs = logs.filter((l) => l.x < W + 120);
          if (inv <= 0) for (const l of logs) if (Math.abs(l.y - y) < 24 && Math.abs(l.x - x) < l.w / 2 + 26) { hits++; inv = 1; vx += 160; break; }
          if (x > W - 30) { swept = true; endT = 0.9; }
          if (p >= 1) endT = 0.6;
          api.hud('prog', Math.round(p * 100) + '%');
          api.hud('hits', hits);
        },
        draw(ctx) {
          ctx.fillStyle = '#6d8a4e'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#9b8659'; ctx.fillRect(0, bankTop - 18, W, 18); ctx.fillRect(0, bankBot, W, 14);
          const g = ctx.createLinearGradient(0, bankTop, 0, bankBot);
          g.addColorStop(0, '#4f8db0'); g.addColorStop(0.5, depth > 4 ? '#2c5f80' : '#3c7597'); g.addColorStop(1, '#4f8db0');
          ctx.fillStyle = g; ctx.fillRect(0, bankTop, W, bankBot - bankTop);
          ctx.strokeStyle = 'rgba(230,244,252,.4)'; ctx.lineWidth = 2;
          for (let i = 0; i < 40; i++) { const yy = bankTop + 10 + hash1(i) * (bankBot - bankTop - 20); const xx = ((hash1(i + 9) * W + t * (current + 60) * (0.8 + hash1(i))) % (W + 60)) - 30; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 22, yy); ctx.stroke(); }
          ctx.fillStyle = 'rgba(255,90,70,.25)'; ctx.fillRect(W - 30, bankTop, 30, bankBot - bankTop);
          label(ctx, 'DOWNSTREAM', W - 15, (bankTop + bankBot) / 2, 12, '#ffd2c8');
          for (const l of logs) { ctx.fillStyle = '#5b3f27'; ctx.fillRect(l.x - l.w / 2, l.y - 7, l.w, 14); ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.ellipse(l.x + l.w / 2, l.y, 5, 7, 0, 0, 7); ctx.fill(); }
          // wagon, top-down
          ctx.save(); ctx.translate(x, y); ctx.rotate(clamp(vx / 900, -0.4, 0.4));
          if (inv > 0 && Math.floor(inv * 10) % 2) ctx.globalAlpha = 0.5;
          ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(0, 24, 30, 9, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#7a4f2c'; ctx.fillRect(-9, -52, 6, 18); ctx.fillRect(3, -52, 6, 18);
          ctx.fillStyle = '#a8764a'; ctx.beginPath(); ctx.ellipse(-6, -58, 6, 9, 0, 0, 7); ctx.ellipse(6, -58, 6, 9, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#6b4428'; ctx.fillRect(-18, -34, 36, 56);
          ctx.fillStyle = '#efe6d2'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-20, -30, 40, 48, 12) : ctx.rect(-20, -30, 40, 48); ctx.fill();
          ctx.strokeStyle = 'rgba(120,100,70,.4)'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-20, i * 12 - 6); ctx.lineTo(20, i * 12 - 6); ctx.stroke(); }
          ctx.restore();
          if (endT !== null) label(ctx, swept ? 'Swept downstream!' : 'Made it across!', W / 2, H / 2, 34, swept ? '#ffb4a2' : '#f6d48a');
        },
      };
    },
  }, onEnd);
}

// ---------- wagon repair ----------
/** Bolts light up one at a time; click each before it goes dark. */
export function repairGame(part, onEnd) {
  const smith = state.prof === 'smith';
  const window = smith ? 1.5 : 1.05, need = 6, rounds = 8;
  miniGame({
    name: 'repair', eyebrow: `Broken wagon ${part}`, title: 'Repair the wagon',
    howto: `Click each glowing bolt before it goes dark. Hit ${need} of ${rounds} to make the ${part} hold.${smith ? ' Your blacksmith skill gives you more time.' : ''}`,
    hud: [['hit', 'Fixed'], ['left', 'Bolts left']], w: 960, h: 480,
    start(api) {
      const { W, H } = api;
      const bolts = [];
      for (let i = 0; i < rounds; i++) {
        const a = (i / rounds) * Math.PI * 2;
        bolts.push(part === 'wheel' ? { x: W / 2 + Math.cos(a) * 150, y: H / 2 + Math.sin(a) * 150 } : { x: 170 + i * ((W - 340) / (rounds - 1)), y: H / 2 + (i % 2 ? 40 : -40) });
      }
      const order = bolts.map((_, i) => i).sort(() => Math.random() - 0.5);
      let k = -1, timer = 0.8, hit = 0, fx = [], doneT = null, state2 = [];
      const next = () => { k++; timer = window; };
      return {
        update(dt) {
          if (doneT !== null) { doneT -= dt; if (doneT <= 0) api.end({ ok: hit >= need, hit }); return; }
          timer -= dt;
          if (timer <= 0) { if (k >= 0 && k < rounds && !state2[order[k]]) state2[order[k]] = 'miss'; if (k >= rounds - 1) doneT = 0.9; else next(); }
          fx = fx.filter((f) => (f.t += dt) < 0.4);
          api.hud('hit', `${hit}/${need}`);
          api.hud('left', Math.max(0, rounds - 1 - k));
        },
        tap(x, y) {
          if (k < 0 || k >= rounds || doneT !== null) return;
          const b = bolts[order[k]];
          if (Math.hypot(b.x - x, b.y - y) < 40 && !state2[order[k]]) { state2[order[k]] = 'ok'; hit++; fx.push({ x: b.x, y: b.y, t: 0 }); if (k >= rounds - 1) doneT = 0.9; else next(); timer = Math.min(timer, 0.25); }
        },
        draw(ctx) {
          ctx.fillStyle = '#3a2c20'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#4a3828'; for (let i = 0; i < 12; i++) ctx.fillRect(0, i * 42, W, 2);
          ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 26; ctx.lineCap = 'round';
          if (part === 'wheel') {
            ctx.beginPath(); ctx.arc(W / 2, H / 2, 150, 0, 7); ctx.stroke();
            ctx.lineWidth = 10; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.moveTo(W / 2, H / 2); ctx.lineTo(W / 2 + Math.cos(a) * 140, H / 2 + Math.sin(a) * 140); } ctx.stroke();
            ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 30, 0, 7); ctx.fill();
          } else {
            ctx.beginPath(); ctx.moveTo(130, H / 2); ctx.lineTo(W - 130, H / 2); ctx.stroke();
            ctx.strokeStyle = '#2a1d12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2 - 20, H / 2 - 14); ctx.lineTo(W / 2 + 10, H / 2 + 14); ctx.stroke();
          }
          bolts.forEach((b, i) => {
            const lit = k >= 0 && order[k] === i && doneT === null && !state2[i];
            const st = state2[i];
            ctx.fillStyle = st === 'ok' ? '#94c47e' : st === 'miss' ? '#7a3a30' : lit ? '#ffd36e' : '#5d5a54';
            if (lit) { ctx.shadowColor = '#ffd36e'; ctx.shadowBlur = 24; }
            ctx.beginPath(); ctx.arc(b.x, b.y, lit ? 22 + Math.sin(api.time * 18) * 3 : 16, 0, 7); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#2a2622'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x - 7, b.y); ctx.lineTo(b.x + 7, b.y); ctx.stroke();
            if (lit) { ctx.strokeStyle = 'rgba(255,211,110,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, 32, -Math.PI / 2, -Math.PI / 2 + (timer / window) * Math.PI * 2); ctx.stroke(); }
          });
          for (const f of fx) { ctx.strokeStyle = `rgba(255,240,200,${1 - f.t / 0.4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, 20 + f.t * 80, 0, 7); ctx.stroke(); }
          if (doneT !== null) label(ctx, hit >= need ? `The ${part} will hold!` : 'It won\'t hold. Try again tomorrow.', W / 2, 60, 28, hit >= need ? '#f6d48a' : '#ffb4a2');
        },
      };
    },
  }, onEnd);
}

// ---------- foraging ----------
/** Pick ripe berries and greens. Avoid the white and purple ones: they're poisonous. */
export function forageGame(onEnd) {
  const reg = region(), mo = date().getMonth();
  const rich = (mo >= 5 && mo <= 8 ? 1.3 : 0.8) * (reg === 'desert' ? 0.6 : 1);
  miniGame({
    name: 'forage', eyebrow: 'A day of gathering', title: 'Forage for food',
    howto: 'Click the red chokecherries and the blue serviceberries. Leave the white and purple baneberries alone: they make people sick.',
    hud: [['food', 'Food'], ['bad', 'Bad berries'], ['time', 'Time']], w: 960, h: 520,
    start(api) {
      const { W, H } = api;
      const bushes = [];
      for (let i = 0; i < 9; i++) bushes.push({ x: 110 + (i % 5) * 185 + (i > 4 ? 92 : 0), y: i > 4 ? 370 : 210, r: 70 });
      let berries = [], time = 22, spawn = 0, food = 0, bad = 0, fx = [];
      return {
        update(dt) {
          time -= dt;
          if (time <= 0) { api.end({ food: Math.round(food), bad }); return; }
          spawn -= dt;
          if (spawn <= 0) {
            spawn = rnd(0.18, 0.4) / rich;
            const b = pick(bushes), a = rnd(0, Math.PI * 2), d = rnd(10, b.r - 14);
            const kind = chance(0.24) ? (chance(0.5) ? 'white' : 'purple') : chance(0.6) ? 'red' : 'blue';
            berries.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d * 0.7, kind, life: rnd(1.4, 2.6), t: 0 });
          }
          berries.forEach((b) => (b.t += dt));
          berries = berries.filter((b) => b.t < b.life);
          fx = fx.filter((f) => (f.t += dt) < 0.8);
          api.hud('food', Math.round(food) + ' lbs');
          api.hud('bad', bad);
          api.hud('time', Math.ceil(time) + 's');
        },
        tap(x, y) {
          for (let i = berries.length - 1; i >= 0; i--) {
            const b = berries[i];
            if (Math.hypot(b.x - x, b.y - y) < 22) {
              berries.splice(i, 1);
              if (b.kind === 'white' || b.kind === 'purple') { bad++; fx.push({ x: b.x, y: b.y, t: 0, text: 'Poison!', good: false }); }
              else { const n = b.kind === 'red' ? 1.5 : 2; food += n; fx.push({ x: b.x, y: b.y, t: 0, text: `+${n}`, good: true }); }
              return;
            }
          }
        },
        draw(ctx) {
          ctx.fillStyle = '#7f9a58'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#8ea866'; for (let i = 0; i < 60; i++) ctx.fillRect(hash1(i) * W, hash1(i + 4) * H, 3, 8);
          for (const b of bushes) {
            ctx.fillStyle = '#3e6a35'; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.75, 0, 0, 7); ctx.fill();
            ctx.fillStyle = '#4d7c40'; ctx.beginPath(); ctx.ellipse(b.x - 18, b.y - 14, b.r * 0.55, b.r * 0.4, 0, 0, 7); ctx.fill();
          }
          for (const b of berries) {
            const fade = Math.min(1, b.t * 4, (b.life - b.t) * 3);
            ctx.globalAlpha = fade;
            const col = { red: '#c9283a', blue: '#3b4f9c', white: '#f2f0ea', purple: '#7b3f8c' }[b.kind];
            for (const [dx, dy] of [[0, 0], [-7, 5], [7, 5], [0, 10]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.x + dx, b.y + dy - 4, 6, 0, 7); ctx.fill(); }
            if (b.kind === 'white') { ctx.fillStyle = '#222'; for (const [dx, dy] of [[0, 0], [-7, 5], [7, 5], [0, 10]]) { ctx.beginPath(); ctx.arc(b.x + dx, b.y + dy - 4, 1.6, 0, 7); ctx.fill(); } }
            ctx.globalAlpha = 1;
          }
          for (const f of fx) { ctx.globalAlpha = 1 - f.t / 0.8; label(ctx, f.text, f.x, f.y - 20 - f.t * 40, 22, f.good ? '#f6d48a' : '#ffb4a2'); ctx.globalAlpha = 1; }
          scoreboard(ctx, [['Food', `${Math.round(food)} lbs`], ['Bad berries', bad], ['Time', `${Math.ceil(time)}s`]], fx.length && fx[fx.length - 1].t < 0.3 ? 1 - fx[fx.length - 1].t * 3 : 0);
        },
      };
    },
  }, onEnd);
}

// ---------- fishing ----------
/** Wait for the bobber to dip, then click. Too early scares the fish. */
export function fishGame(onEnd) {
  miniGame({
    name: 'fish', eyebrow: 'A day by the river', title: 'Go fishing',
    howto: 'Click anywhere (or press Space) the moment the bobber dips under. Pull too early and the fish swims off.',
    hud: [['fish', 'Fish'], ['lbs', 'Food'], ['time', 'Time']], w: 960, h: 480,
    start(api) {
      const { W, H } = api;
      let time = 25, phase = 'wait', wait = rnd(1.2, 3.5), bite = 0, fish = 0, lbs = 0, msg = null, msgT = 0, bob = 0, flash = 0, pops = [], leap = null;
      return {
        update(dt) {
          time -= dt;
          if (time <= 0) { api.end({ fish, lbs }); return; }
          bob += dt;
          if (msgT > 0) msgT -= dt;
          flash = Math.max(0, flash - dt * 1.5);
          pops = pops.filter((p) => (p.t += dt) < 1.3);
          if (leap && (leap.t += dt) > 0.9) leap = null;
          if (phase === 'wait') { wait -= dt; if (wait <= 0) { phase = 'bite'; bite = rnd(0.5, 0.8); } }
          else if (phase === 'bite') { bite -= dt; if (bite <= 0) { phase = 'wait'; wait = rnd(1.2, 3.2); msg = 'It got away'; msgT = 1; } }
          api.hud('fish', fish); api.hud('lbs', lbs + ' lbs'); api.hud('time', Math.ceil(time) + 's');
        },
        tap() {
          if (phase === 'bite') {
            const n = rint(2, 7); fish++; lbs += n; msg = `Caught a ${n} lb ${pick(['trout', 'catfish', 'whitefish', 'sucker'])}!`; msgT = 1.3;
            flash = 1; pops.push({ text: `+${n} lbs`, t: 0 }); leap = { t: 0 };
          } else { msg = 'Too soon! You scared it off.'; msgT = 1.1; }
          phase = 'wait'; wait = rnd(1.4, 3.6);
        },
        draw(ctx) {
          const g = ctx.createLinearGradient(0, 0, 0, H * 0.35); g.addColorStop(0, '#7fb0cf'); g.addColorStop(1, '#e8d6ac');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.35);
          ctx.fillStyle = '#6d8a4e'; ctx.fillRect(0, H * 0.3, W, H * 0.08);
          const w = ctx.createLinearGradient(0, H * 0.38, 0, H); w.addColorStop(0, '#4f8db0'); w.addColorStop(1, '#22506e');
          ctx.fillStyle = w; ctx.fillRect(0, H * 0.38, W, H * 0.62);
          ctx.strokeStyle = 'rgba(230,244,252,.3)'; ctx.lineWidth = 2;
          for (let i = 0; i < 24; i++) { const xx = (hash1(i) * W + bob * 20) % W, yy = H * 0.42 + hash1(i + 3) * H * 0.55; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 26, yy); ctx.stroke(); }
          const bx = W * 0.55, by = H * 0.6 + Math.sin(bob * 2.4) * 3 + (phase === 'bite' ? 12 : 0);
          ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(W * 0.12, H * 0.2); ctx.quadraticCurveTo(W * 0.4, H * 0.3, bx, by - 8); ctx.stroke();
          ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, H * 0.45); ctx.lineTo(W * 0.12, H * 0.2); ctx.stroke();
          if (phase === 'bite') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.ellipse(bx, by + 4, 16 + r * 12 + (bob * 40) % 12, 5 + r * 3, 0, 0, 7); ctx.stroke(); } }
          ctx.fillStyle = '#d9372b'; ctx.beginPath(); ctx.arc(bx, by - 4, 9, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.arc(bx, by - 4, 9, 0, Math.PI); ctx.fill();
          if (phase === 'bite') label(ctx, 'NOW!', bx, by - 30, 26, '#f6d48a');
          if (leap) {
            const t = leap.t / 0.9, fx2 = bx - 40 + t * 120, fy2 = by - Math.sin(t * Math.PI) * 120;
            ctx.save(); ctx.translate(fx2, fy2); ctx.rotate(-0.6 + t * 1.2);
            ctx.fillStyle = '#9fb7a8'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 10, 0, 0, 7); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-38, -10); ctx.lineTo(-38, 10); ctx.fill();
            ctx.fillStyle = '#20302a'; ctx.beginPath(); ctx.arc(14, -2, 2.4, 0, 7); ctx.fill(); ctx.restore();
          }
          for (const p of pops) { ctx.globalAlpha = Math.min(1, 1.6 - p.t); label(ctx, p.text, bx + 40, by - 60 - p.t * 60, 30, '#f6d48a'); ctx.globalAlpha = 1; }
          if (msgT > 0 && msg) label(ctx, msg, W / 2 - 60, 50, 24, /Caught/.test(msg) ? '#f6d48a' : '#ffb4a2');
          scoreboard(ctx, [['Fish caught', fish], ['Food', `${lbs} lbs`], ['Time', `${Math.ceil(time)}s`]], flash, W - 258);
        },
      };
    },
  }, onEnd);
}

// ---------- connect the dots (sketching and carving) ----------
const SHAPES = {
  // Chimney Rock outline
  sketch: [[150, 420], [300, 380], [400, 310], [440, 230], [450, 110], [472, 60], [500, 112], [512, 230], [550, 310], [650, 380], [810, 420]],
  // a wagon wheel and the year, as a carved mark
  carve: [[480, 120], [580, 160], [620, 260], [580, 360], [480, 400], [380, 360], [340, 260], [380, 160], [480, 120], [480, 260], [620, 260], [480, 400], [340, 260], [480, 260]],
};
export function dotsGame(kind, onEnd) {
  const pts = SHAPES[kind];
  const title = kind === 'sketch' ? 'Sketch Chimney Rock' : 'Carve your mark on Independence Rock';
  miniGame({
    name: 'dots', eyebrow: kind === 'sketch' ? 'Chimney Rock' : 'Independence Rock', title,
    howto: 'Click the dots in order, starting with the glowing one.',
    hud: [['n', 'Dots'], ['time', 'Time']], w: 960, h: 480, quit: 'Stop',
    start(api) {
      const { W, H } = api;
      let i = 0, time = 25, doneT = null, missFx = 0;
      return {
        quit() { api.end({ ok: false }); },
        update(dt) {
          if (doneT !== null) { doneT -= dt; if (doneT <= 0) api.end({ ok: true }); return; }
          time -= dt; missFx = Math.max(0, missFx - dt);
          if (time <= 0) api.end({ ok: false });
          api.hud('n', `${i}/${pts.length}`); api.hud('time', Math.ceil(Math.max(0, time)) + 's');
        },
        tap(x, y) {
          if (doneT !== null) return;
          const [px, py] = pts[i];
          if (Math.hypot(px - x, py - y) < 30) { i++; if (i >= pts.length) doneT = 1.4; } else missFx = 0.3;
        },
        draw(ctx) {
          if (kind === 'sketch') { ctx.fillStyle = '#efe6cf'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(90,70,40,.12)'; for (let y = 30; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
          else { ctx.fillStyle = '#8e8b84'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(60,56,50,.25)'; for (let k = 0; k < 40; k++) ctx.fillRect(hash1(k) * W, hash1(k + 2) * H, 40, 3); }
          ctx.strokeStyle = kind === 'sketch' ? '#3b2b1d' : '#2b2925'; ctx.lineWidth = kind === 'sketch' ? 3 : 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); for (let k = 0; k < i; k++) { const [x, y] = pts[k]; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
          pts.forEach(([x, y], k) => {
            if (k < i) return;
            const nextDot = k === i;
            ctx.fillStyle = nextDot ? '#e3a43c' : 'rgba(40,30,20,.55)';
            ctx.beginPath(); ctx.arc(x, y, nextDot ? 12 + Math.sin(api.time * 8) * 2 : 7, 0, 7); ctx.fill();
            label(ctx, String(k + 1), x + 16, y - 10, 13, nextDot ? '#f6d48a' : '#f6efe0', 'left');
          });
          if (missFx > 0) { ctx.fillStyle = `rgba(226,105,79,${missFx})`; ctx.fillRect(0, 0, W, 6); }
          if (doneT !== null) {
            if (kind === 'carve') label(ctx, `${(state.party[0].name.split(' ')[0][0] || '').toUpperCase()}${(state.party[0].name.split(' ').slice(-1)[0][0] || '').toUpperCase()} · 1848`, W / 2, H - 30, 34, '#f6efe0');
            label(ctx, kind === 'sketch' ? 'A fine sketch for your journal!' : 'Your mark is on the rock!', W / 2, 50, 28, '#f6d48a');
          }
        },
      };
    },
  }, onEnd);
}
