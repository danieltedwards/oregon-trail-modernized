import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/libre-franklin/latin-400.css';
import '@fontsource/libre-franklin/latin-600.css';
import '@fontsource/libre-franklin/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './styles.css';

import { $ } from './util.js';
import { ui } from './state.js';
import { modalOpen } from './modal.js';
import { startSceneLoop, scene } from './scene.js';
import { mapFrame } from './map.js';
import { titleScreen } from './screens/title.js';

// Keyboard: Enter confirms the main dialog choice; Space travels or stops on the trail.
addEventListener('keydown', (e) => {
  if (modalOpen()) {
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      const b = $('#mbtns .btn.primary:not(:disabled)');
      if (b) { e.preventDefault(); b.click(); }
    }
    return;
  }
  if (ui.screen === 'travel' && e.key === ' ' && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) {
    e.preventDefault();
    const b = $('#bGo');
    if (b && !b.disabled) b.click();
  }
});

scene.hooks.push(mapFrame);
try { const z = +localStorage.getItem('westbound1848.zoom'); if ([0.55, 0.7, 0.85, 1, 1.25].includes(z)) scene.zoom = z; } catch { /* ignore */ }
startSceneLoop();

// iOS Safari ignores user-scalable=no, so also cancel its pinch gestures. Double-tap zoom is turned off
// in CSS with touch-action: manipulation, which keeps every tap as a click.
// The map and minigames handle their own pinch and drag; this only stops the page itself zooming.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
titleScreen();

// Offline support in production builds. A new version waits until the player chooses to reload.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      const offer = (worker) => {
        if (document.querySelector('.update-bar')) return;
        const bar = document.createElement('div');
        bar.className = 'update-bar';
        bar.setAttribute('role', 'status');
        bar.innerHTML = '<span>A new version is ready.</span><button class="btn primary" type="button">Reload</button>';
        bar.querySelector('button').onclick = () => worker.postMessage('skipWaiting');
        document.body.appendChild(bar);
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
        });
      });
    }).catch(() => { /* offline support is optional */ });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
  });
}
