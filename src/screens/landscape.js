// Landscape mode for the minigames. On a phone held upright we ask the player to turn it. iPhones can't be
// rotated from a web page, and with the rotation lock on nothing happens, so we also offer to turn the game
// itself sideways on screen ("fake landscape"). On Android we try full screen with an orientation lock.
import { icon } from '../icons.js';

let skip = false, on = false, fake = false;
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
    <p class="muted">This game plays best in landscape.</p>
    <button class="btn primary bigbtn" id="rotFake">${icon('play', 18)} Rotate the game for me</button>
    <p class="muted small">Turning the phone does nothing? Your rotation lock is probably on. Use the button above, or turn off Portrait Orientation Lock in Control Center.</p>
    <button class="btn" id="rotSkip">Play upright anyway</button>`;
  document.body.appendChild(el);
  el.querySelector('#rotSkip').onclick = () => { skip = true; check(); };
  el.querySelector('#rotFake').onclick = () => setFake(true);
  return el;
}
function exitButton() {
  let b = document.getElementById('fakeExit');
  if (b) return b;
  b = document.createElement('button');
  b.id = 'fakeExit';
  b.className = 'btn';
  b.innerHTML = `${icon('close', 16)} Done`;
  b.onclick = () => {
    // use the screen's own exit button if it has one, otherwise just turn the game upright again
    const quit = document.getElementById('hEnd') || document.getElementById('mgQuit');
    if (quit) quit.click(); else setFake(false);
  };
  document.body.appendChild(b);
  return b;
}
function setFake(v) {
  fake = v;
  document.body.classList.toggle('fake-land', fake);
  if (fake) exitButton();
  check();
}
function check() {
  if (!on) return;
  if (fake && !portrait()) setFake(false); // the phone really turned: no need to fake it
  document.body.classList.toggle('rotate-wait', isPhone() && portrait() && !skip && !fake);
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
        .catch(() => { /* not allowed here (iPhone): the overlay offers to rotate the game instead */ });
    }
  } catch { /* ignore */ }
  addEventListener('resize', check);
  addEventListener('orientationchange', check);
  check();
}

export function exitLandscape() {
  if (!on) return;
  on = false;
  fake = false;
  document.body.classList.remove('game-landscape', 'rotate-wait', 'fake-land');
  removeEventListener('resize', check);
  removeEventListener('orientationchange', check);
  try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

/** True while the game should hold still because the phone is upright. */
export const waitingToRotate = () => document.body.classList.contains('rotate-wait');

/** A pointer position in canvas units, correct even when the game is turned sideways on screen. */
export function canvasPoint(cv, e, W, H) {
  const r = cv.getBoundingClientRect();
  if (document.body.classList.contains('fake-land')) {
    // the canvas is rotated 90° clockwise: its top edge runs down the right side of the screen
    return [((e.clientY - r.top) / r.height) * W, (1 - (e.clientX - r.left) / r.width) * H];
  }
  return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
}
