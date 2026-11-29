// Small illustrated scenes for event dialogs, drawn as SVG from a few reusable pieces.
// Each scene is 560×210: a sky, a horizon, the ground, and a few props that tell the story.

const W = 560, H = 210, G = 150; // G: ground line

const sky = (kind) => {
  const c = {
    day: ['#6f9fc4', '#ecd3a2'], dusk: ['#3f4f78', '#e7a56a'], night: ['#0f1a2a', '#2a3346'],
    storm: ['#2e3440', '#6b6f73'], fog: ['#b7bcbd', '#d9d8d0'], grey: ['#7d8a93', '#c4c2b8'],
  }[kind];
  let extra = '';
  if (kind === 'night') {
    for (let i = 0; i < 40; i++) extra += `<circle cx="${(i * 97) % W}" cy="${(i * 53) % 110}" r="${i % 3 ? 0.8 : 1.3}" fill="#fff" opacity="${0.4 + (i % 5) / 8}"/>`;
    extra += '<circle cx="470" cy="40" r="16" fill="#f2ecd8"/>';
  }
  if (kind === 'day' || kind === 'dusk') extra += `<circle cx="90" cy="48" r="20" fill="${kind === 'day' ? '#fbe7b0' : '#f3b26b'}" opacity=".9"/>`;
  return `<defs><linearGradient id="sk-${kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#sk-${kind})"/>${extra}`;
};
const hills = (col = '#8ea06a', y = G - 24) => `<path d="M0 ${y} C 90 ${y - 18} 170 ${y + 6} 260 ${y - 10} S 420 ${y - 22} ${W} ${y - 6} V ${H} H 0 Z" fill="${col}" opacity=".85"/>`;
const ground = (col = '#7e9658') => `<rect y="${G}" width="${W}" height="${H - G}" fill="${col}"/><path d="M0 ${G + 22} H ${W}" stroke="#9c8a62" stroke-width="10" opacity=".55"/>`;

function wagon(x, y = G + 26, s = 1, { broken = false, tilt = 0, fire = false, color = '#efe6d2' } = {}) {
  const wheel = (cx, cy, r, brk) => `<g stroke="#2a1d12" fill="none"><circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="3" ${brk ? 'stroke-dasharray="40 14"' : ''}/>
    ${[0, 1, 2, 3, 4].map((i) => { const a = (i * Math.PI) / 5; return `<path d="M${cx - Math.cos(a) * r} ${cy - Math.sin(a) * r}L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}" stroke-width="1.6"/>`; }).join('')}</g>`;
  return `<g transform="translate(${x} ${y}) scale(${s}) rotate(${tilt})">
    <rect x="-44" y="-38" width="88" height="22" fill="#6b4428"/>
    <path d="M-48 -38 C -52 -84 -30 -88 0 -88 S 52 -84 48 -38 Z" fill="${color}"/>
    <path d="M-16 -38 Q -15 -62 -14 -87 M0 -38 V -88 M16 -38 Q 15 -62 14 -87" stroke="rgba(120,100,70,.4)" stroke-width="1.4" fill="none"/>
    ${fire ? '<path d="M-30 -60 q 10 -30 18 -10 q 6 -26 16 -4 q 10 -22 16 6 q 10 -10 10 20 z" fill="#ff8a2b"/><path d="M-20 -50 q 8 -20 12 -4 q 6 -16 12 4 z" fill="#ffd36e"/>' : ''}
    ${wheel(-28, -10, 14, false)}${broken ? `<g transform="translate(30 4) rotate(70)">${wheel(0, 0, 16, true)}</g>` : wheel(28, -12, 16, false)}
  </g>`;
}
function ox(x, y = G + 24, s = 1, { lying = false } = {}) {
  if (lying) return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="-8" rx="30" ry="11" fill="#a8764a"/><ellipse cx="-30" cy="-6" rx="9" ry="7" fill="#a8764a"/>
    <path d="M-34 -12 q -6 -8 -12 -6 M-26 -12 q 4 -9 10 -8" stroke="#ece0c4" stroke-width="2" fill="none"/><path d="M-2 0 h28" stroke="#3d2817" stroke-width="4"/><path d="M-37 -7 l4 2" stroke="#2a1d12" stroke-width="2"/></g>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-16 -12 v12 M-9 -12 v12 M12 -12 v12 M19 -12 v12" stroke="#3d2817" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="2" cy="-21" rx="22" ry="11" fill="#a8764a"/><ellipse cx="-24" cy="-23" rx="8" ry="6.5" fill="#a8764a"/>
    <path d="M-22 -29 q 4 -7 9 -5" stroke="#ece0c4" stroke-width="2" fill="none"/></g>`;
}
function person(x, y = G + 26, s = 1, { lying = false, kneel = false, shirt = '#5a3e2e', hat = true, arm = 0 } = {}) {
  if (lying) return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-30" y="-10" width="56" height="12" rx="5" fill="#7a5f8a"/><circle cx="-34" cy="-6" r="6" fill="#e0bd98"/><rect x="-12" y="-14" width="36" height="8" rx="3" fill="#cdbd99"/></g>`;
  const legs = kneel ? '<path d="M0 -14 l-8 10 h-6 M0 -14 l6 12" stroke="#3b2b20" stroke-width="3" fill="none"/>' : '<path d="M0 -14 l-4 14 M0 -14 l4 14" stroke="#3b2b20" stroke-width="3"/>';
  return `<g transform="translate(${x} ${y + (kneel ? 6 : 0)}) scale(${s})">${legs}<rect x="-5" y="-30" width="10" height="17" fill="${shirt}"/>
    <path d="M4 -27 l ${8 + arm} ${-6 - arm}" stroke="${shirt}" stroke-width="3"/><circle cx="0" cy="-35" r="5" fill="#e0bd98"/>${hat ? '<rect x="-8" y="-41" width="16" height="2.4" fill="#3a2c22"/><rect x="-5" y="-45" width="10" height="5" fill="#3a2c22"/>' : ''}</g>`;
}
const fire = (x, y = G + 30) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-6" rx="70" ry="40" fill="rgba(255,170,80,.22)"/><path d="M-14 0 l28 -6 M14 0 l-28 -6" stroke="#4a2f1c" stroke-width="4"/>
  <path d="M-12 -2 q 4 -22 12 -26 q 8 14 12 26 z" fill="#ff8a2b"/><path d="M-6 -2 q 3 -12 6 -14 q 4 8 6 14 z" fill="#ffe08a"/></g>`;
const pine = (x, y, s = 1, col = '#3f6440') => `<path d="M${x} ${y - 46 * s} L${x - 14 * s} ${y} L${x + 14 * s} ${y} Z" fill="${col}"/>`;
const bush = (x, y, berries = '#c9283a') => `<g><ellipse cx="${x}" cy="${y - 10}" rx="26" ry="16" fill="#3e6a35"/>${berries ? [[-10, -14], [4, -20], [12, -8], [-2, -6], [-14, -4]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="3" fill="${berries}"/>`).join('') : ''}</g>`;
const grave = (x, y = G + 24) => `<g transform="translate(${x} ${y})"><path d="M-18 4 q 18 -12 36 0 z" fill="#6a5a44"/><path d="M0 2 V -34 M-11 -24 H 11" stroke="#d9ccb0" stroke-width="5" stroke-linecap="round"/>
  <circle cx="-14" cy="0" r="2.4" fill="#e3a43c"/><circle cx="12" cy="-1" r="2.4" fill="#f2f0ea"/></g>`;
const rain = (n = 60) => `<g stroke="rgba(210,225,240,.6)" stroke-width="1.2">${Array.from({ length: n }, (_, i) => { const x = (i * 37) % W, y = (i * 61) % H; return `<path d="M${x} ${y} l-4 12"/>`; }).join('')}</g>`;
const bolt = (x) => `<path d="M${x} 0 l-14 40 h10 l-12 36" stroke="#fff6c8" stroke-width="3" fill="none"/>`;
const fog = () => `<rect width="${W}" height="${H}" fill="rgba(232,232,226,.62)"/><path d="M0 120 q 140 -20 280 0 t 280 0" stroke="rgba(255,255,255,.6)" stroke-width="18" fill="none"/>`;
const water = (y = G, col = '#4f8db0') => `<rect y="${y}" width="${W}" height="${H - y}" fill="${col}"/><g stroke="rgba(235,246,252,.5)" stroke-width="2">${Array.from({ length: 14 }, (_, i) => `<path d="M${(i * 83) % W} ${y + 10 + ((i * 29) % (H - y - 14))} h22"/>`).join('')}</g>`;
const crate = (x, y) => `<g><rect x="${x - 10}" y="${y - 16}" width="20" height="16" fill="#8a5d34" stroke="#5a3a1e"/><path d="M${x - 10} ${y - 8} h20" stroke="#5a3a1e"/></g>`;
const bison = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-18 -10 v10 M-10 -10 v10 M10 -10 v10 M16 -10 v10" stroke="#2e1f14" stroke-width="4"/>
  <ellipse cx="0" cy="-20" rx="24" ry="12" fill="#4a3424"/><ellipse cx="8" cy="-26" rx="14" ry="12" fill="#3a271a"/><ellipse cx="24" cy="-16" rx="8" ry="7" fill="#2e1f14"/></g>`;
const signpost = (x) => `<g transform="translate(${x} ${G + 24})"><path d="M0 0 V -60" stroke="#5a3e2e" stroke-width="5"/><path d="M0 -56 h34 l8 6 l-8 6 h-34 z M0 -38 h-34 l-8 6 l8 6 h34 z" fill="#b08a5a" stroke="#5a3e2e"/></g>`;
const lantern = (x, y) => `<g><circle cx="${x}" cy="${y}" r="26" fill="rgba(255,210,120,.25)"/><rect x="${x - 4}" y="${y - 6}" width="8" height="12" fill="#ffd36e"/></g>`;
const slope = () => `<path d="M0 60 L 300 ${G + 10} L ${W} ${G + 10} V ${H} H 0 Z" fill="#8a7a58"/><path d="M0 60 L 300 ${G + 10}" stroke="#6f614f" stroke-width="3"/>`;

const SCENES = {
  sick: () => sky('night') + hills('#1b2418') + ground('#24301f') + wagon(120, G + 26, 0.9, { color: '#9a9a90' }) + fire(330) + person(290, G + 30, 1, { lying: true }) + person(370, G + 24, 1, { kneel: true, shirt: '#7a5f8a', hat: false }),
  hurt: () => sky('day') + hills() + ground() + wagon(130) + person(320, G + 30, 1, { lying: true }) + person(370, G + 26, 1, { kneel: true, shirt: '#4e6a7a' }),
  broken: () => sky('day') + hills() + ground() + wagon(250, G + 30, 1.1, { broken: true, tilt: 8 }) + person(380, G + 26, 1, { arm: 6 }) + crate(170, G + 34) + crate(150, G + 34),
  ox: () => sky('day') + hills() + ground() + wagon(110, G + 26, 0.85) + ox(300, G + 30, 1.3, { lying: true }) + person(390, G + 26, 1, { kneel: true }),
  search: () => sky('night') + hills('#1b2418') + ground('#24301f') + person(280, G + 26, 1.1, { arm: 4 }) + lantern(296, G - 10) + pine(80, G + 10, 1.2, '#16210f') + pine(480, G + 8, 1.4, '#16210f'),
  thief: () => sky('night') + hills('#1b2418') + ground('#24301f') + wagon(170, G + 26, 1, { color: '#9a9a90' }) + `<g transform="translate(380 ${G + 26})"><path d="M0 -14 l-10 14 M0 -14 l10 12" stroke="#0c0c0c" stroke-width="4"/><rect x="-6" y="-32" width="12" height="19" fill="#0c0c0c"/><circle cx="0" cy="-37" r="6" fill="#0c0c0c"/><ellipse cx="14" cy="-26" rx="10" ry="8" fill="#5a4a3c"/></g>`,
  lost: () => sky('dusk') + hills('#8a8a5e') + ground('#8a8a5e') + wagon(140, G + 26, 0.9) + signpost(360),
  berries: () => sky('day') + hills() + ground() + bush(140, G + 30) + bush(260, G + 26, '#3b4f9c') + bush(420, G + 32) + person(320, G + 30, 0.8, { hat: false, shirt: '#8a5a44', arm: 4 }),
  wagon: () => sky('day') + hills() + ground() + wagon(280, G + 30, 1.15) + ox(150, G + 30, 1) + ox(110, G + 34, 1),
  fog: () => sky('fog') + hills('#a9ad9a') + ground('#a3a890') + wagon(280, G + 30, 1.1, { color: '#e5e2d6' }) + fog(),
  storm: () => sky('storm') + hills('#4a5240') + ground('#4c5a3a') + bolt(420) + wagon(220, G + 30, 1.1, { color: '#c9c6ba' }) + rain(),
  water: () => sky('grey') + hills('#8a8a5e') + ground('#8a8a5e') + `<ellipse cx="300" cy="${G + 32}" rx="120" ry="18" fill="#6b7a4a"/><ellipse cx="300" cy="${G + 32}" rx="90" ry="12" fill="#5a6a3a" opacity=".7"/>` + person(160, G + 30, 1, { kneel: true }),
  fire: () => sky('dusk') + hills('#6a5a40') + ground('#6c6a44') + wagon(280, G + 30, 1.15, { fire: true }) + person(140, G + 30, 1, { arm: 8 }) + person(420, G + 30, 1, { shirt: '#7a5f8a', hat: false, arm: 8 }),
  grave: () => sky('dusk') + hills('#7d7a52') + ground('#7d7a52') + grave(300) + wagon(470, G + 18, 0.55) + person(230, G + 26, 1, { hat: false }),
  bison: () => sky('day') + hills('#a6a46a') + ground('#a6a46a') + [60, 150, 230, 320, 400, 480].map((x, i) => bison(x, G + 20 + (i % 2) * 14, 0.9 + (i % 3) * 0.12)).join(''),
  train: () => sky('day') + hills() + ground() + [80, 210, 340, 470].map((x, i) => wagon(x, G + 24 + (i % 2) * 6, 0.7)).join(''),
  river: () => sky('day') + hills() + water(G - 6) + wagon(280, G + 30, 1.1),
  hill: () => sky('day') + slope() + `<g transform="rotate(26 220 104)">${wagon(220, 120, 0.9)}</g>` + `<path d="M150 70 L 60 50" stroke="#d9c9a2" stroke-width="2"/>` + person(60, 70, 0.9, { arm: 6 }),
  trade: () => sky('day') + hills() + ground() + person(220, G + 28, 1.2, { arm: 10 }) + person(340, G + 28, 1.2, { shirt: '#8a5a44', hat: false, arm: 10 }) + crate(280, G + 34),
  food: () => sky('grey') + hills() + ground() + wagon(200, G + 30, 1) + `<g transform="translate(380 ${G + 32})"><path d="M-16 0 q -4 -24 6 -30 h20 q 10 6 6 30 z" fill="#c9b48a" stroke="#7a6440"/><path d="M-10 -30 q 10 6 20 0" stroke="#7a6440" fill="none"/></g>`,
};

/** Which picture goes with which dialog icon. */
export const ART_OF = {
  sick: 'sick', injury: 'hurt', repair: 'broken', oxen: 'ox', crate: 'thief', compass: 'lost', forage: 'berries', wagon: 'wagon',
  cloud: 'fog', storm: 'storm', spring: 'water', camp: 'fire', grave: 'grave', bison: 'bison', party: 'train', scout: 'search',
  river: 'river', mountain: 'hill', trade: 'trade', food: 'food', journal: 'wagon',
};

export function art(kind) {
  const f = SCENES[kind];
  if (!f) return '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${f()}</svg>`;
}
