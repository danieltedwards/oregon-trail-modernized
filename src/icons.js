// A small hand-drawn icon set (24×24, stroked with currentColor) and party portraits.

const P = {
  food: '<path d="M8 4h8l-1.5 3c3 1.5 4.5 4.5 4.5 8 0 3.3-2.7 5-7 5s-7-1.7-7-5c0-3.5 1.5-6.5 4.5-8z"/><path d="M9.5 7h5"/>',
  oxen: '<path d="M3 5c0 3 2 4.5 5 4.5M21 5c0 3-2 4.5-5 4.5"/><path d="M8 9h8l-1 8a3 3 0 0 1-3 2.5A3 3 0 0 1 9 17z"/><circle cx="10.2" cy="13" r=".9" fill="currentColor"/><circle cx="13.8" cy="13" r=".9" fill="currentColor"/>',
  clothing: '<path d="M8 3L3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c0 2-1.5 3-4 3S8 5 8 3z"/>',
  ammo: '<path d="M6 21V10l2.5-6L11 10v11zM13 21V12l2.5-5 2.5 5v9z"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7M5.6 5.6l5 5M13.4 13.4l5 5M18.4 5.6l-5 5M10.6 13.4l-5 5"/>',
  axle: '<path d="M5 12h14"/><circle cx="4" cy="12" r="2.5"/><circle cx="20" cy="12" r="2.5"/>',
  tongue: '<path d="M4 20L18 6"/><path d="M14 4h6v6"/>',
  parts: '<circle cx="9" cy="14" r="6"/><circle cx="9" cy="14" r="1.5"/><path d="M9 8v4.5M9 15.5V20M3 14h4.5M10.5 14H15"/><path d="M15 3l6 6M17 7l-3 3"/>',
  money: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.9 2.5 2.2-1.1 2-2.5 2c-1.1 0-2.1-.5-2.6-1.5M12 6v1.5M12 16.5V18"/>',
  medicine: '<path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3z"/><path d="M12 11v6M9 14h6"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  camp: '<path d="M12 3c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-2-1-4 0-7z"/><path d="M4 21l16-3M20 21L4 18"/>',
  hunt: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  fish: '<path d="M6 12c3-4 6-5 9-5 3 0 5 2 6.5 5-1.5 3-3.5 5-6.5 5-3 0-6-1-9-5z"/><path d="M6 12L2 8v8z"/><circle cx="17" cy="11" r=".9" fill="currentColor"/>',
  forage: '<circle cx="8" cy="15" r="3"/><circle cx="15.5" cy="16" r="3"/><circle cx="12" cy="9.5" r="3"/><path d="M12 6.5c0-2 1-3 3-4"/>',
  trade: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  rest: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  pace: '<path d="M7 3h5v9l7 3c1 .5 2 1.5 2 3v2H5V8z"/><path d="M5 16.5h16"/>',
  rations: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  repair: '<path d="M14 3.5l6.5 6.5-2.5 2.5L11.5 6z"/><path d="M12.7 7.2L3.5 16.5l4 4 9.3-9.3"/>',
  herbs: '<path d="M12 21V9"/><path d="M12 14c-4 0-6-2-6-5.5 3.5 0 6 2 6 5.5zM12 11c0-4 2-6.5 5.5-6.5 0 3.5-2 6.5-5.5 6.5z"/>',
  scout: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  talk: '<path d="M4 5h16v11H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  store: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/>',
  fast: '<path d="M3 5.5l8.5 6.5L3 18.5zM12.5 5.5L21 12l-8.5 6.5z" fill="currentColor" stroke="none"/>',
  sick: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
  injury: '<rect x="2.5" y="9" width="19" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="M10.8 11.2h.1M13.2 12.8h.1"/>',
  grave: '<path d="M12 3v18M7 8h10"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  river: '<path d="M3 8c3-2 6 2 9 0s6-2 9 0M3 13c3-2 6 2 9 0s6-2 9 0M3 18c3-2 6 2 9 0s6-2 9 0"/>',
  fort: '<path d="M4 21V9l2-2 2 2v3h8V9l2-2 2 2v12z"/><path d="M12 12V3.5l4.5 1.7L12 7"/>',
  rock: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
  town: '<path d="M4 11l8-7 8 7v10H4z"/><path d="M10 21v-6h4v6"/>',
  pass: '<path d="M12 21V4M12 5h7l2 2.5-2 2.5h-7M12 12H5l-2 2.5L5 17h7"/>',
  spring: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  mountain: '<path d="M2 20l6-10 3 4 4-8 7 14z"/><path d="M13.3 9.5l1.7-3.5 1.7 3.5"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/>',
  pencil: '<path d="M4 20l1.2-4.5L16 4.7l3.3 3.3L8.5 18.8z"/><path d="M14 6.7l3.3 3.3"/>',
  chisel: '<path d="M14 3l7 7-3 3-7-7z"/><path d="M11 9l-8 8 4 4 8-8"/>',
  letter: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 7l9 6 9-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2L19 19M5 19l1.8-1.8M17.2 6.8L19 5"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 0 9z"/>',
  rain: '<path d="M7 15a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 6a4.5 4.5 0 0 1 0 9z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  storm: '<path d="M7 14a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 5a4.5 4.5 0 0 1 0 9z"/><path d="M12.5 14l-2.5 4h3l-2 4"/>',
  snow: '<path d="M7 14a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 5a4.5 4.5 0 0 1 0 9z"/><path d="M8 18h.1M12 20h.1M16 18h.1M10 22h.1M14 22h.1"/>',
  snake: '<path d="M4 18c3 0 3-3 6-3s3 3 6 3 3-5 0-6-5 1-5-2 3-4 5-4"/><circle cx="18" cy="6" r="1" fill="currentColor"/>',
  crate: '<rect x="4" y="6" width="16" height="13"/><path d="M4 10.5h16M10 10.5V19"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1.5V4M12 20v2.5M1.5 12H4M20 12h2.5"/>',
  journal: '<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M5 18a3 3 0 0 1 3-3h11M9 7h6M9 10h4"/>',
  party: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15.5 14c3 0 5.5 2 5.5 6"/>',
  wagon: '<path d="M3 14h17v3H3z"/><path d="M4 14c0-6 2.5-8.5 7.5-8.5S19 8 19 14"/><path d="M8 6.3V14M15 6.3V14"/><circle cx="7" cy="19" r="2"/><circle cx="16" cy="19" r="2"/>',
  raft: '<path d="M2 16h20M3 13h18v6H3z"/><path d="M7 13V7l6-2v8"/><path d="M2 21c2-1 3 1 5 0s3 1 5 0 3 1 5 0 3 1 5 0"/>',
  ride: '<path d="M3 14h17v3H3z"/><path d="M4 14c0-6 2.5-8.5 7.5-8.5S19 8 19 14"/><circle cx="11.5" cy="10" r="2"/><circle cx="7" cy="19" r="2"/><circle cx="16" cy="19" r="2"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M13 7l-2 6 3 3 1 5M11 13l-3 7M12 8l-4 2-1 3M13 9l4 2 1 3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  timber: '<path d="M3 16l3-8 3 8zM9 16l3-10 3 10zM15 16l3-8 3 8z"/><path d="M6 16v4M12 16v4M18 16v4"/>',
  bison: '<path d="M3 15c0-4 2-7 6-7h3c2-2 4-3 6-2 2 1 3 3 3 5 0 1-1 2-2 2v4h-2v-3H9v3H7v-3c-2 0-4 1-4 1z"/><path d="M17 6l1-2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13 13l-4.5 2.5L11 11z"/>',
};

export function icon(name, size = 20, cls = '') {
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.info}</svg>`;
}
export const hasIcon = (n) => !!P[n];

// ---------- portraits ----------
const SKIN = ['#e9c39e', '#c99067', '#f1d2b4', '#a86d48', '#ddb08a'];
const BG = ['#40606c', '#6b5643', '#4d5c3d', '#5b4a63', '#3f5a57'];
const HAIR = ['#3b2a1e', '#7a4b26', '#c9a15c', '#1f1a17', '#8c3f22'];

/** A small round portrait. style 0..4 picks hat or bonnet. */
export function portrait(i, size = 56) {
  const k = i % 5, skin = SKIN[k], hair = HAIR[(i * 2 + 1) % 5];
  const hats = [
    // wide-brim hat
    `<ellipse cx="28" cy="20" rx="17" ry="4" fill="#3a2b20"/><path d="M19 20c0-7 3-10 9-10s9 3 9 10z" fill="#4a3829"/><rect x="19" y="17" width="18" height="2.5" fill="#7b5a3a"/>`,
    // sunbonnet
    `<path d="M14 30c0-12 6-18 14-18s14 6 14 18c-3-2-4-8-14-8s-11 6-14 8z" fill="#d9c7a4"/><path d="M15 29c2 1 4 2 4 5" stroke="#b9a37c" stroke-width="1.5" fill="none"/>`,
    // flat cap
    `<path d="M18 20c0-6 4-9 10-9s10 3 10 8c3 0 5 1 5 2H18z" fill="#5a4a3c"/>`,
    // blue bonnet
    `<path d="M14 30c0-12 6-18 14-18s14 6 14 18c-3-2-4-8-14-8s-11 6-14 8z" fill="#7d93a8"/><path d="M24 36l-3 6M32 36l3 6" stroke="#7d93a8" stroke-width="2"/>`,
    // bare head, hair
    `<path d="M19 24c0-7 4-11 9-11s9 4 9 11c-2-3-5-5-9-5s-7 2-9 5z" fill="${hair}"/>`,
  ];
  return `<svg class="portrait" width="${size}" height="${size}" viewBox="0 0 56 56" aria-hidden="true">
    <circle cx="28" cy="28" r="28" fill="${BG[k]}"/>
    <path d="M10 56c1-10 8-15 18-15s17 5 18 15z" fill="${['#5b4636', '#7a5f8a', '#4e6a7a', '#8a5a44', '#56704a'][(i + 2) % 5]}"/>
    <rect x="24" y="34" width="8" height="8" fill="${skin}"/>
    <ellipse cx="28" cy="27" rx="9" ry="10.5" fill="${skin}"/>
    ${k === 0 || k === 2 ? `<path d="M19 24c1-5 4-7 9-7s8 2 9 7" fill="${hair}"/>` : ''}
    <circle cx="24.5" cy="27" r="1.2" fill="#2a1d14"/><circle cx="31.5" cy="27" r="1.2" fill="#2a1d14"/>
    <path d="M25 32c2 1.3 4 1.3 6 0" stroke="#7a4a35" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    ${hats[k]}
  </svg>`;
}
