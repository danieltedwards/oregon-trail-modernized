import { ui } from '../state.js';

/** Replace the main view and record which screen is showing. */
export function show(name, html) {
  ui.screen = name;
  const app = document.getElementById('app');
  app.innerHTML = html;
  window.scrollTo(0, 0);
  const h = app.querySelector('h1, h2');
  if (h) document.title = name === 'title' ? 'Westbound 1848' : `${h.textContent} · Westbound 1848`;
}
