// Small shared helpers: randomness, formatting, noise and color math.

export const $ = (s, r = document) => r.querySelector(s);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const chance = (p) => Math.random() < p;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtDate = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
export const fmtShort = (d) => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
export const money = (n) => '$' + (Math.round(n * 100) / 100).toFixed(2);
export const plural = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;

/** Pick from a list of objects weighted by their `w` (default 1). */
export function pickW(list) {
  const t = list.reduce((s, x) => s + (x.w ?? 1), 0);
  let r = Math.random() * t;
  for (const x of list) {
    r -= x.w ?? 1;
    if (r <= 0) return x;
  }
  return list[list.length - 1];
}

export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vnoise(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const a = hash1(i), b = hash1(i + 1);
  return a + (b - a) * u;
}
export function fbm(x) {
  return vnoise(x) * 0.6 + vnoise(x * 2.13 + 7.1) * 0.28 + vnoise(x * 4.7 + 13.3) * 0.12;
}

export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const rgb = (c, k = 1) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
