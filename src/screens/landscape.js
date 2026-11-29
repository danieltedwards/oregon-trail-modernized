// Landscape mode for the minigames. On a phone held upright, ask the player to turn it sideways
// and pause the game until they do. On Android we also try full screen plus an orientation lock.
import { icon } from '../icons.js';

let skip = false, on = false;
const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const portrait = () => innerHeight > innerWidth;

function overlay() {
  let el = document.getElementById('rotate');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'rotate';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Turn your phone sideways');
  el.innerHTML = `<div class="rot-phone"><span></span></div>
    <h2>Turn your phone sideways</h2>
    <p class="muted">This game plays best in landscape. It starts as soon as you turn.</p>
    <button class="btn" id="rotSkip">${icon('close', 16)} Play upright anyway</button>`;
  document.body.appendChild(el);
  el.querySelector('#rotSkip').onclick = () => { skip = true; check(); };
  return el;
}
function check() {
  if (!on) return;
  document.body.classList.toggle('rotate-wait', isPhone() && portrait() && !skip);
}

export function enterLandscape() {
  on = true;
  skip = false;
  document.body.classList.add('game-landscape');
  if (!isPhone()) return;
  overlay();
  try {
    const el = document.documentElement;
    if (portrait() && el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => { /* not allowed here (iPhone): the overlay asks instead */ });
    }
  } catch { /* ignore */ }
  addEventListener('resize', check);
  addEventListener('orientationchange', check);
  check();
}

export function exitLandscape() {
  if (!on) return;
  on = false;
  document.body.classList.remove('game-landscape', 'rotate-wait');
  removeEventListener('resize', check);
  removeEventListener('orientationchange', check);
  try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

/** True while the game should hold still because the phone is upright. */
export const waitingToRotate = () => document.body.classList.contains('rotate-wait');
