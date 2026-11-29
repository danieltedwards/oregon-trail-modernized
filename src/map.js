// The interactive trail map: real geography from Missouri to Oregon drawn as SVG, with the route,
// landmarks you can click, the wagon moving along the path, and pan/zoom.
import { LM, buildRoute } from './data.js';
import { state, route, curLm, nextLm, atLm } from './state.js';
import { scene } from './scene.js';
import { icon } from './icons.js';
import { esc, plural, clamp } from './util.js';

const W = 1600, H = 710;
const LON0 = -124.8, LON1 = -92.8, LAT0 = 37.3, LAT1 = 47.7;
const proj = ([lat, lon]) => [((lon - LON0) / (LON1 - LON0)) * W, ((LAT1 - lat) / (LAT1 - LAT0)) * H];
const pts = (list) => list.map(proj);
const pathD = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const smoothD = (p) => {
  if (p.length < 3) return pathD(p);
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    d += `Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const l = p[p.length - 1];
  return d + `L${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
};

// ---------- geography (latitude, longitude) ----------
const POS = {
  independence: [39.09, -94.42], kansas: [39.06, -95.68], bigblue: [39.8, -96.65], kearny: [40.64, -99.0],
  ashhollow: [41.29, -102.12], courthouse: [41.6, -103.11], chimney: [41.7, -103.35], scotts: [41.83, -103.71], laramie: [42.2, -104.56],
  indrock: [42.49, -107.13], iceslough: [42.5, -107.95], southpass: [42.36, -108.92], salmonfalls: [42.71, -114.85], granderonde: [45.32, -117.95], deschutes: [45.63, -120.91],
  'green@A': [42.1, -110.12], 'green@B': [41.72, -109.78], bridger: [41.32, -110.39], soda: [42.65, -111.6],
  hall: [43.02, -112.43], snake: [42.95, -115.31], boise: [43.81, -117.0], bluemts: [45.62, -118.55],
  dalles: [45.6, -121.18], valley: [45.36, -122.6],
};
const VIA = {
  'independence-kansas': [[38.96, -95.05]],
  'kansas-bigblue': [[39.3, -96.2]],
  'bigblue-kearny': [[40.15, -97.6], [40.55, -98.4]],
  'kearny-ashhollow': [[40.78, -100.3], [41.13, -101.3]],
  'ashhollow-courthouse': [[41.45, -102.6]],
  'scotts-laramie': [[42.05, -104.2]],
  'laramie-indrock': [[42.45, -105.2], [42.86, -106.3], [42.62, -106.85]],
  'indrock-iceslough': [[42.45, -107.6]],
  'southpass-green@A': [[42.3, -109.5]],
  'southpass-green@B': [[42.1, -109.35]],
  'green@A-soda': [[42.3, -110.7], [42.55, -111.2]],
  'green@B-bridger': [[41.5, -110.05]],
  'bridger-soda': [[41.75, -110.85], [42.25, -111.2]],
  'soda-hall': [[42.85, -112.0]],
  'hall-salmonfalls': [[42.78, -112.85], [42.6, -113.7], [42.6, -114.4]],
  'snake-boise': [[43.4, -116.2]],
  'boise-granderonde': [[44.3, -117.25], [45.0, -117.75]],
  'bluemts-deschutes': [[45.65, -119.2], [45.7, -120.2]],
  'dalles-valley@raft': [[45.7, -121.55], [45.62, -121.95], [45.58, -122.35], [45.62, -122.66], [45.45, -122.62]],
  'dalles-valley@barlow': [[45.25, -121.4], [45.28, -121.75], [45.3, -122.05], [45.35, -122.35]],
};
const SHORT = {
  independence: 'Independence', kansas: 'Kansas River', bigblue: 'Big Blue', kearny: 'Fort Kearny', chimney: 'Chimney Rock',
  laramie: 'Fort Laramie', indrock: 'Independence Rock', ashhollow: 'Ash Hollow', courthouse: 'Courthouse Rock', scotts: 'Scotts Bluff',
  iceslough: 'Ice Slough', salmonfalls: 'Salmon Falls', granderonde: 'Grande Ronde', deschutes: 'Deschutes River', southpass: 'South Pass', green: 'Green River', bridger: 'Fort Bridger',
  soda: 'Soda Springs', hall: 'Fort Hall', snake: 'Snake River', boise: 'Fort Boise', bluemts: 'Blue Mountains', dalles: 'The Dalles', valley: 'Willamette Valley',
};
// label placement: [dx, dy, anchor]
const LABEL = {
  independence: [0, 24, 'middle'], kansas: [0, -16, 'middle'], bigblue: [0, -16, 'middle'], kearny: [0, 25, 'middle'],
  chimney: [-8, -12, 'end'], laramie: [0, -16, 'middle'], indrock: [0, 25, 'middle'], southpass: [-6, 25, 'end'],
  ashhollow: [0, 25, 'middle'], courthouse: [8, -12, 'start'], scotts: [0, 25, 'middle'], iceslough: [0, -16, 'middle'],
  salmonfalls: [0, -16, 'middle'], granderonde: [0, 25, 'middle'], deschutes: [0, 25, 'middle'],
  green: [-14, 22, 'end'], bridger: [0, 25, 'middle'], soda: [0, -16, 'middle'], hall: [0, -16, 'middle'], snake: [0, 25, 'middle'],
  boise: [0, -16, 'middle'], bluemts: [0, -16, 'middle'], dalles: [0, -16, 'middle'], valley: [0, 25, 'middle'],
};
const KIND_ICON = { town: 'town', river: 'river', fort: 'fort', rock: 'rock', pass: 'pass', spring: 'spring', mountain: 'mountain', end: 'home', falls: 'fish', meadow: 'herbs' };

const COAST = [[47.7, -124.6], [47, -124.2], [46.25, -124.05], [45.5, -123.95], [44.6, -124.05], [43.7, -124.2], [42.8, -124.5], [42, -124.25], [41.2, -124.1], [40.4, -124.4], [39.6, -123.8], [38.9, -123.7], [38.3, -123.05], [37.8, -122.5], [37.3, -122.4]];
const RIVERS = [
  { name: 'Missouri R.', w: 4, lab: [40.3, -95.3, -62], p: [[37.3, -93.1], [38.75, -93.0], [39.1, -94.6], [39.6, -95.0], [40.5, -95.6], [41.26, -95.93], [42.5, -96.4], [43.5, -98.5], [45.0, -100.4], [46.8, -100.8], [47.7, -101.6]] },
  { name: 'Kansas R.', w: 2.5, p: [[39.1, -94.6], [39.06, -95.68], [39.2, -96.6], [39.0, -97.6], [38.8, -98.8]] },
  { name: '', w: 2, p: [[39.06, -96.6], [39.8, -96.65], [40.55, -97.1]] },
  { name: 'Platte R.', w: 3.5, lab: [40.82, -99.6, 0], p: [[41.03, -95.88], [41.2, -96.8], [40.9, -98.3], [40.68, -99.0], [40.95, -100.3], [41.12, -100.77], [41.3, -101.7], [41.6, -102.9], [41.85, -103.7], [42.1, -104.3], [42.75, -105.4], [42.86, -106.3], [42.4, -106.8], [41.8, -106.9], [41.3, -106.5]] },
  { name: '', w: 2.5, p: [[41.12, -100.77], [41.0, -102.0], [40.6, -103.2], [40.0, -104.8], [39.6, -105.3]] },
  { name: 'Sweetwater', w: 2, lab: [42.68, -108.1, 0], p: [[42.45, -106.9], [42.49, -107.13], [42.45, -108.2], [42.5, -108.9]] },
  { name: 'Green R.', w: 2.5, lab: [40.6, -109.3, 70], p: [[43.3, -110.1], [42.1, -110.15], [41.5, -109.5], [41.0, -109.6], [40.0, -109.5], [38.5, -110.1], [37.3, -110.5]] },
  { name: 'Bear R.', w: 2, p: [[40.9, -110.9], [41.9, -111.0], [42.4, -111.3], [42.65, -111.6], [42.3, -111.9], [41.6, -112.1]] },
  { name: 'Snake R.', w: 3.5, lab: [42.45, -114.2, 0], p: [[43.6, -110.7], [43.5, -111.0], [43.2, -112.0], [43.02, -112.43], [42.78, -112.85], [42.6, -114.0], [42.95, -115.31], [43.5, -116.5], [43.81, -117.0], [44.3, -117.2], [45.0, -116.8], [46.4, -117.0], [46.2, -119.0]] },
  { name: 'Columbia R.', w: 4.5, lab: [46.05, -120.2, 0], p: [[47.7, -119.6], [46.2, -119.0], [45.95, -119.3], [45.7, -120.2], [45.6, -121.18], [45.7, -121.6], [45.6, -122.4], [46.1, -122.9], [46.25, -124.05]] },
  { name: 'Willamette R.', w: 2.5, p: [[45.62, -122.72], [45.36, -122.6], [44.9, -123.05], [44.05, -123.1], [43.7, -122.9]] },
  { name: '', w: 2, p: [[42.2, -104.56], [41.6, -105.3]] },
];
const RANGES = [
  [43.0, -109.6, 0.7, 9, 1.1], [43.75, -110.8, 0.4, 5, 1.2], [44.4, -107.2, 0.6, 6, 0.9], [41.8, -105.4, 0.5, 5, 0.8], [40.3, -105.7, 0.8, 8, 1.1],
  [39.2, -106.2, 0.8, 8, 1.1], [40.75, -110.4, 0.5, 6, 0.9], [40.9, -111.6, 0.6, 5, 0.9], [45.2, -118.2, 0.5, 7, 0.8], [45.3, -117.3, 0.35, 5, 0.9],
  [46.5, -114.3, 0.8, 8, 1], [44.1, -115.0, 0.6, 7, 1], [45.0, -114.8, 0.6, 7, 0.9], [44.0, -103.7, 0.3, 3, 0.6], [45.5, -110.5, 0.7, 7, 1],
  [47.2, -112.5, 0.6, 6, 1], [38.4, -107.5, 0.8, 7, 1], [45.0, -123.6, 0.6, 5, 0.55], [43.2, -123.4, 0.6, 5, 0.6], [41.6, -123.2, 0.6, 5, 0.7],
];
const VOLCANOES = [[46.85, -121.76, 1.6, 'Mt. Rainier'], [46.2, -121.5, 1.25], [46.2, -122.19, 1.1], [45.37, -121.7, 1.5, 'Mt. Hood'], [44.67, -121.8, 1.15], [44.1, -121.77, 1.0], [43.0, -122.1, 1.0], [41.4, -122.2, 1.5, 'Mt. Shasta']];
const FORESTS = [[45.3, -118.4, 0.7], [45.8, -121.9, 0.9], [44.6, -122.2, 1.0], [46.6, -122.6, 0.9], [44.2, -123.6, 0.6], [43.0, -122.6, 0.8], [46.8, -115.5, 0.9], [44.8, -115.4, 0.8]];
const NATIONS = [['Kansa', 38.75, -96.3], ['Pawnee', 41.5, -98.0], ['Lakota', 43.6, -102.4], ['Cheyenne', 40.2, -102.8], ['Arapaho', 40.9, -106.2], ['Shoshone', 41.9, -113.2], ['Bannock', 43.7, -112.6], ['Nez Perce', 46.0, -116.3], ['Cayuse', 45.75, -118.7], ['Kalapuya', 44.55, -123.05], ['Chinook', 46.5, -123.4]];
const REGIONS = [['GREAT PLAINS', 40.25, -100.4, 0, 30], ['ROCKY MOUNTAINS', 45.6, -108.4, 0, 26], ['SNAKE RIVER PLAIN', 43.65, -114.6, 0, 20], ['OREGON COUNTRY', 46.95, -119.2, 0, 22], ['GREAT BASIN', 39.4, -116.0, 0, 22], ['PACIFIC OCEAN', 42.6, -124.45, -90, 20]];

// seeded randomness so the map looks the same every time
let seed = 7;
const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function staticLayers() {
  seed = 7;
  const ocean = pathD([...pts(COAST), proj([37.3, -124.8]), proj([47.7, -124.8])]) + 'Z';
  const lonStop = (lon) => (((lon - LON0) / (LON1 - LON0)) * 100).toFixed(1) + '%';
  const stops = [[-124.8, '#86a465'], [-122.3, '#6e9156'], [-121.4, '#5f8250'], [-120.6, '#b7a978'], [-117.5, '#c9b585'], [-112.5, '#c2ad7c'], [-110.5, '#b4a679'], [-106, '#b8aa7b'], [-103.5, '#aeb078'], [-99, '#9caf6c'], [-92.8, '#8faa62']];
  let peaks = '';
  for (const [lat, lon, spread, n, sc] of RANGES) {
    for (let i = 0; i < n; i++) {
      const [x, y] = proj([lat + (srand() - 0.5) * spread * 1.6, lon + (srand() - 0.5) * spread * 2.2]);
      const h = (12 + srand() * 10) * sc, w = h * 1.1;
      peaks += `<path d="M${x - w} ${y}L${x} ${y - h}L${x + w} ${y}Z" fill="#8a7a63"/><path d="M${x} ${y - h}L${x + w} ${y}L${x + w * 0.2} ${y}Z" fill="#6f614f"/>`;
      if (sc >= 0.9) peaks += `<path d="M${x - w * 0.33} ${y - h * 0.67}L${x} ${y - h}L${x + w * 0.33} ${y - h * 0.67}L${x + w * 0.1} ${y - h * 0.58}L${x - w * 0.08} ${y - h * 0.7}Z" fill="#f2efe6"/>`;
    }
  }
  for (const [lat, lon, sc, name] of VOLCANOES) {
    const [x, y] = proj([lat, lon]), h = 22 * sc, w = h * 1.15;
    peaks += `<path d="M${x - w} ${y}L${x - 3} ${y - h}L${x + 3} ${y - h}L${x + w} ${y}Z" fill="#8f8577"/><path d="M${x - w * 0.36} ${y - h * 0.64}L${x - 3} ${y - h}L${x + 3} ${y - h}L${x + w * 0.38} ${y - h * 0.62}L${x + w * 0.1} ${y - h * 0.7}L${x - w * 0.1} ${y - h * 0.6}Z" fill="#f5f3ee"/>`;
    if (name) peaks += `<text x="${x}" y="${y + 13}" class="m-peak">${name}</text>`;
  }
  let trees = '';
  for (const [lat, lon, spread] of FORESTS) {
    for (let i = 0; i < 26; i++) {
      const [x, y] = proj([lat + (srand() - 0.5) * spread * 1.4, lon + (srand() - 0.5) * spread * 2]);
      const r = 3 + srand() * 3;
      trees += `<path d="M${x} ${y - r * 2.2}L${x - r} ${y}L${x + r} ${y}Z" fill="#3f6440" opacity=".75"/>`;
    }
  }
  let grass = '';
  for (let i = 0; i < 260; i++) {
    const lon = -104 + srand() * 11, lat = 37.6 + srand() * 9.8;
    const [x, y] = proj([lat, lon]);
    grass += `<path d="M${x} ${y}l-2 -5M${x} ${y}l0 -6M${x} ${y}l2 -5"/>`;
  }
  let sage = '';
  for (let i = 0; i < 160; i++) {
    const lon = -119.5 + srand() * 9, lat = 37.6 + srand() * 8;
    const [x, y] = proj([lat, lon]);
    sage += `<circle cx="${x}" cy="${y}" r="${1.5 + srand() * 1.5}"/>`;
  }
  const [lx, ly] = proj([41.1, -112.55]);
  const rivers = RIVERS.map((r) => `<path d="${smoothD(pts(r.p))}" stroke-width="${r.w}"/>`).join('');
  const rlabels = RIVERS.filter((r) => r.name && r.lab).map((r) => {
    const [x, y] = proj([r.lab[0], r.lab[1]]);
    return `<text x="${x}" y="${y}" transform="rotate(${r.lab[2]} ${x} ${y})" class="m-river">${r.name}</text>`;
  }).join('');
  const nations = NATIONS.map(([n, lat, lon]) => { const [x, y] = proj([lat, lon]); return `<text x="${x}" y="${y}" class="m-nation">${n}</text>`; }).join('');
  const regions = REGIONS.map(([n, lat, lon, rot, size]) => { const [x, y] = proj([lat, lon]); return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" class="m-region" font-size="${size}">${n}</text>`; }).join('');
  return `
  <defs>
    <linearGradient id="landGrad" x1="0" x2="1" y1="0" y2="0">${stops.map(([lon, c]) => `<stop offset="${lonStop(lon)}" stop-color="${c}"/>`).join('')}</linearGradient>
    <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.12  0 0 0 0.5 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <radialGradient id="vignette" cx="50%" cy="50%" r="75%"><stop offset="70%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".28"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#landGrad)"/>
  <rect width="${W}" height="${H}" fill="#fff" filter="url(#paper)" opacity=".55"/>
  <g stroke="#6d7f4a" stroke-width="1.1" fill="none" opacity=".55">${grass}</g>
  <g fill="#8c9468" opacity=".6">${sage}</g>
  <path d="${ocean}" fill="#4d7c96"/>
  <path d="${pathD(pts(COAST))}" fill="none" stroke="#e9e1c9" stroke-width="2" opacity=".55"/>
  <ellipse cx="${lx}" cy="${ly}" rx="26" ry="20" fill="#6f9cb4" transform="rotate(-25 ${lx} ${ly})"/>
  <text x="${lx}" y="${ly + 34}" class="m-river">Great Salt Lake</text>
  <g fill="none" stroke="#4f86a8" stroke-linecap="round" stroke-linejoin="round">${rivers}</g>
  ${rlabels}
  <g>${trees}</g>
  <g>${peaks}</g>
  ${regions}${nations}
  <rect width="${W}" height="${H}" fill="url(#vignette)" pointer-events="none"/>`;
}

// ---------- route geometry ----------
function legKey(a, b, branch, final) {
  const fa = a === 'green' ? `green@${branch}` : a, fb = b === 'green' ? `green@${branch}` : b;
  return b === 'valley' ? `dalles-valley@${final || 'barlow'}` : `${fa}-${fb}`;
}
const posOf = (id, branch) => POS[id === 'green' ? `green@${branch}` : id];
function legPoints(a, b, branch, final) {
  return pts([posOf(a, branch), ...(VIA[legKey(a, b, branch, final)] || []), posOf(b, branch)]);
}
function polyLen(p) { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }
function alongPoly(p, f) {
  const total = polyLen(p);
  let want = clamp(f, 0, 1) * total;
  for (let i = 1; i < p.length; i++) {
    const seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (want <= seg || i === p.length - 1) { const t = seg ? Math.min(1, want / seg) : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }
    want -= seg;
  }
  return p[p.length - 1];
}
function routeLegs() {
  const s = state, r = route(), branch = s.branch || 'B';
  return r.slice(1).map((l, i) => ({ from: r[i], to: l, pts: legPoints(r[i].id, l.id, branch, s.final) }));
}
/** Map point for a mileage along the current route, plus the traveled polyline up to it. */
function pointAt(miles) {
  const legs = routeLegs();
  const traveled = [legs[0].pts[0]];
  for (const leg of legs) {
    if (miles >= leg.to.mile) { traveled.push(...leg.pts.slice(1)); continue; }
    const f = (miles - leg.from.mile) / (leg.to.mile - leg.from.mile);
    // walk the polyline to f
    const p = leg.pts, total = polyLen(p);
    let want = Math.max(0, f) * total;
    for (let i = 1; i < p.length; i++) {
      const seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (want <= seg) { const t = seg ? want / seg : 0; const pt = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; traveled.push(pt); return { pt, traveled }; }
      traveled.push(p[i]);
      want -= seg;
    }
    return { pt: p[p.length - 1], traveled };
  }
  const last = legs[legs.length - 1].pts;
  return { pt: last[last.length - 1], traveled };
}

// ---------- the map widget ----------
let M = null; // current map instance

export function mountMap(host, { onLandmark } = {}) {
  host.innerHTML = `<div class="map" id="mapBox">
    <svg id="mapSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the trail from Independence, Missouri to the Willamette Valley">
      ${staticLayers()}
      <g id="mRoutes"></g><g id="mDeaths"></g><g id="mMarks"></g>
      <g id="mWagon"><circle class="m-pulse" r="14"/><circle r="15" fill="#17232a" stroke="#e3a43c" stroke-width="3"/>${icon('wagon', 18).replace('<svg ', '<svg x="-9" y="-10" color="#e3a43c" ')}</g>
    </svg>
    <div class="map-tools">
      <button class="mbtn" id="mZoomIn" aria-label="Zoom in">${icon('plus', 18)}</button>
      <button class="mbtn" id="mZoomOut" aria-label="Zoom out">${icon('minus', 18)}</button>
      <button class="mbtn" id="mFit" aria-label="Show the whole trail">${icon('fit', 18)}</button>
      <button class="mbtn" id="mFollow" aria-label="Follow the wagon" aria-pressed="true">${icon('target', 18)}</button>
    </div>
    <div class="map-pop" id="mapPop" hidden></div>
  </div>`;
  const box = host.querySelector('#mapBox'), svg = host.querySelector('#mapSvg');
  M = { box, svg, view: { cx: W / 2, cy: H / 2, z: 1 }, follow: true, onLandmark, lastMiles: -1, sel: null };
  const narrowFit = () => {
    if (!M) return;
    const cw = box.clientWidth, ch = box.clientHeight;
    if (!cw || (cw >= 640 && !box.closest('#mapView'))) return;
    const A = cw / ch, zFit = Math.max(W, H * A) / (H * A);
    if (M.view.z < zFit) { M.view.z = zFit; setFollow(true); }
  };
  narrowFit();
  // pan and pinch
  const ptrs = new Map();
  let drag = null, moved = false;
  svg.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = { x: e.clientX, y: e.clientY, cx: M.view.cx, cy: M.view.cy, z: M.view.z, d: null };
    moved = false;
  });
  svg.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId) || !drag) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const k = unitsPerPx();
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (!drag.d) drag.d = d;
      M.view.z = clamp(drag.z * (d / drag.d), 1, 8);
      moved = true;
    } else {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      setFollow(false);
      M.view.cx = drag.cx - dx * k;
      M.view.cy = drag.cy - dy * k;
      svg.setPointerCapture?.(e.pointerId);
    }
    applyView();
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) drag = null; };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('click', (e) => {
    if (moved) return;
    const mark = e.target.closest('[data-lm]');
    if (mark) showPop(+mark.dataset.lm);
    else hidePop();
  });
  svg.addEventListener('dblclick', (e) => { e.preventDefault(); zoomBy(1.6); });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); setFollow(false); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  host.querySelector('#mZoomIn').onclick = () => zoomBy(1.5);
  host.querySelector('#mZoomOut').onclick = () => zoomBy(1 / 1.5);
  host.querySelector('#mFit').onclick = () => { setFollow(false); M.view = { cx: W / 2, cy: H / 2, z: 1 }; applyView(); };
  host.querySelector('#mFollow').onclick = () => { setFollow(true); if (M.view.z < 1.6) M.view.z = 2.2; applyView(); };
  const ro = new ResizeObserver(() => { if (!M || M.box !== box) { ro.disconnect(); return; } narrowFit(); M.lastMiles = -1; applyView(); mapFrame(); });
  ro.observe(box);
  updateMap();
  applyView();
}
function setFollow(on) { M.follow = on; M.box.querySelector('#mFollow')?.setAttribute('aria-pressed', on); }
function zoomBy(k) { M.view.z = clamp(M.view.z * k, 1, 8); applyView(); }
function vbSize() {
  const cw = M.box.clientWidth || 1000, ch = M.box.clientHeight || 440, A = cw / ch;
  const fitW = Math.max(W, H * A);
  const vw = fitW / M.view.z;
  return [vw, vw / A];
}
function unitsPerPx() { return vbSize()[0] / (M.box.clientWidth || 1000); }
function applyView() {
  if (!M || !M.svg.isConnected) return;
  const [vw, vh] = vbSize();
  const v = M.view;
  const padX = Math.max(0, (vw - W) / 2), padY = Math.max(0, (vh - H) / 2);
  v.cx = vw >= W ? W / 2 : clamp(v.cx, vw / 2, W - vw / 2);
  v.cy = vh >= H ? H / 2 : clamp(v.cy, vh / 2, H - vh / 2);
  M.svg.setAttribute('viewBox', `${(v.cx - vw / 2).toFixed(1)} ${(v.cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  void padX; void padY;
  if (M.sel !== null) placePop();
}

/** Redraw the route, landmark states and graves. Call when the game state changes. */
export function updateMap() {
  if (!M || !M.svg.isConnected || !state) return;
  const s = state, r = route(), legs = routeLegs();
  // routes: chosen path, plus alternatives not yet decided
  let routes = '';
  const alt = [];
  if (!s.branch) alt.push(legPoints('southpass', 'green', 'A'), legPoints('green', 'soda', 'A'));
  if (!s.final) alt.push(legPoints('dalles', 'valley', 'B', 'raft'));
  routes += alt.map((p) => `<path d="${smoothD(p)}" class="m-alt"/>`).join('');
  const full = legs.map((l) => smoothD(l.pts)).join('');
  routes += `<path d="${full}" class="m-trail-case"/><path d="${full}" class="m-trail"/><path id="mDone" class="m-done" d=""/>`;
  M.svg.querySelector('#mRoutes').innerHTML = routes;
  // landmarks
  const next = s.legIdx + 1;
  const branch = s.branch || 'B';
  const marks = r.map((l, i) => {
    const [x, y] = proj(posOf(l.id, branch));
    const L = LM[l.id], st = i <= s.legIdx ? 'done' : i === next ? 'next' : 'ahead';
    const [dx, dy, anchor] = LABEL[l.id];
    return `<g class="m-mark ${st} k-${L.kind}" data-lm="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(L.name)}">
      ${st === 'next' ? '<circle class="m-ring" r="13"/>' : ''}
      <circle r="11" class="m-dot"/>${icon(KIND_ICON[L.kind] || 'info', 14).replace('<svg ', '<svg x="-7" y="-7" ')}
      <text x="${dx}" y="${dy}" text-anchor="${anchor}" class="m-label">${SHORT[l.id]}</text></g>`;
  }).join('');
  // the alternate branch landmarks (undecided)
  let altMarks = '';
  if (!s.branch) { const [x, y] = proj(POS['green@A']); altMarks += `<g class="m-mark ahead alt" transform="translate(${x} ${y})"><circle r="7" class="m-dot"/></g>`; }
  M.svg.querySelector('#mMarks').innerHTML = altMarks + marks;
  M.svg.querySelectorAll('.m-mark[data-lm]').forEach((g) => g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showPop(+g.dataset.lm); } }));
  // graves
  M.svg.querySelector('#mDeaths').innerHTML = s.deaths.map((d) => {
    const { pt } = pointAt(d.mile);
    return `<g transform="translate(${pt[0].toFixed(1)} ${(pt[1] + 14).toFixed(1)})" class="m-grave"><title>${esc(d.name)}</title><path d="M0 -7V7M-4.5 -3H4.5"/></g>`;
  }).join('');
  M.lastMiles = -1;
  mapFrame();
}

/** Called every animation frame: glide the wagon along the route and keep it in view. */
export function mapFrame() {
  if (!M || !M.svg.isConnected || !state) return;
  const miles = scene.disp;
  if (Math.abs(miles - M.lastMiles) < 0.01) return;
  M.lastMiles = miles;
  const { pt, traveled } = pointAt(miles);
  M.svg.querySelector('#mWagon').setAttribute('transform', `translate(${pt[0].toFixed(1)} ${pt[1].toFixed(1)})`);
  M.svg.querySelector('#mWagon').classList.toggle('moving', !!state.traveling);
  const done = M.svg.querySelector('#mDone');
  if (done) done.setAttribute('d', smoothD(traveled.length > 1 ? traveled : [traveled[0], traveled[0]]));
  if (M.follow) {
    const [vw, vh] = vbSize();
    const v = M.view;
    // keep the wagon a little right of center so the trail ahead (west) shows
    const tx = pt[0] - vw * 0.12, ty = pt[1];
    v.cx += (tx - v.cx) * 0.15;
    v.cy += (ty - v.cy) * 0.15;
    if (Math.abs(tx - v.cx) > 0.5 || Math.abs(ty - v.cy) > 0.5) M.lastMiles = -1;
    void vh;
    applyView();
  }
}

// ---------- landmark popover ----------
function showPop(i) {
  const s = state, r = route(), l = r[i], L = LM[l.id];
  M.sel = i;
  const away = Math.round(l.mile - s.miles);
  const status = i <= s.legIdx ? (i === s.legIdx && atLm() ? 'You are here' : 'Visited')
    : `${away} mi ahead · about ${plural(Math.max(1, Math.round(away / 15)), 'day')}`;
  const pop = M.box.querySelector('#mapPop');
  pop.innerHTML = `<div class="pop-head">${icon(KIND_ICON[L.kind], 22)}<div><b>${esc(L.name)}</b><span>${status}</span></div>
    <button class="mbtn" aria-label="Close">${icon('close', 16)}</button></div>
    <p>${esc(L.desc.split('. ')[0])}.</p>
    ${L.store ? `<span class="chip">${icon('store', 14)} Store${L.store > 1 ? ` · prices ×${L.store}` : ''}</span>` : ''}
    ${L.kind === 'river' ? `<span class="chip">${icon('river', 14)} River crossing</span>` : ''}`;
  pop.querySelector('button').onclick = hidePop;
  pop.hidden = false;
  placePop();
  if (M.onLandmark) M.onLandmark(i);
}
function hidePop() { if (!M) return; M.sel = null; M.box.querySelector('#mapPop').hidden = true; }
function placePop() { /* the info card sits at the bottom of the map; nothing to position */ }
export const nextStop = () => nextLm();
export const current = () => curLm();
export { buildRoute };

// ---------- the standalone full-screen map ----------
/** Open the map over everything. focus: optional { lat, lon, z } to start zoomed on a spot. */
export function openMapView(focus) {
  document.getElementById('mapView')?.remove();
  const el = document.createElement('div');
  el.id = 'mapView';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Trail map');
  el.innerHTML = `<div class="mv-head"><h2>${icon('map', 22)} Trail map</h2>
    <div class="mv-legend"><span><i class="lg done"></i>Traveled</span><span><i class="lg ahead"></i>Ahead</span><span><i class="lg alt"></i>Other road</span><span>Tap a stop for details</span></div>
    <button class="btn" id="mvClose">${icon('close', 16)} Close</button></div><div class="mv-body" id="mvHost"></div>`;
  document.body.appendChild(el);
  document.body.classList.add('map-open');
  mountMap(el.querySelector('#mvHost'));
  if (focus) {
    const [x, y] = proj([focus.lat, focus.lon]);
    setFollow(false);
    M.view = { cx: x, cy: y, z: focus.z || 3 };
    applyView();
  }
  const close = () => { el.remove(); document.body.classList.remove('map-open'); M = null; removeEventListener('keydown', esc1); };
  const esc1 = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esc1);
  el.querySelector('#mvClose').onclick = close;
  return close;
}

/** A small map comparing two roads, for the fork at South Pass ('fork') and the last leg ('final'). */
export function routeCompareSVG(kind) {
  const join = (...legs) => legs.reduce((all, p, i) => all.concat(i ? p.slice(1) : p), []);
  const roads = kind === 'fork'
    ? [
      { p: join(legPoints('southpass', 'green', 'A'), legPoints('green', 'soda', 'A')), col: '#d9822b', name: 'Sublette Cutoff', sub: '255 mi · 50 mi with no water' },
      { p: join(legPoints('southpass', 'green', 'B'), legPoints('green', 'bridger', 'B'), legPoints('bridger', 'soda', 'B')), col: '#2f86c0', name: 'Fort Bridger road', sub: '340 mi · water, grass, store' },
    ]
    : [
      { p: legPoints('dalles', 'valley', 'B', 'raft'), col: '#2f86c0', name: 'Raft the Columbia', sub: 'about 100 mi by water' },
      { p: legPoints('dalles', 'valley', 'B', 'barlow'), col: '#d9822b', name: 'Barlow Road', sub: 'about 100 mi over the mountains' },
    ];
  const all = roads.flatMap((r) => r.p);
  const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const padX = (x1 - x0) * 0.35 + 20, padY = (y1 - y0) * 0.6 + 24;
  x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
  // keep a wide shape
  const w = x1 - x0, h = Math.max(y1 - y0, w * 0.5);
  const cy = (y0 + y1) / 2;
  y0 = cy - h / 2;
  const fs = w / 26;
  const ends = kind === 'fork' ? ['southpass', 'soda'] : ['dalles', 'valley'];
  const endMarks = ends.map((id) => { const [x, y] = proj(posOf(id, 'B')); return `<circle cx="${x}" cy="${y}" r="${fs * 0.5}" fill="#f6efdd" stroke="#5b4128" stroke-width="${fs * 0.15}"/><text x="${x}" y="${y - fs * 0.9}" text-anchor="middle" font-size="${fs}" class="mm-label">${SHORT[id]}</text>`; }).join('');
  const lines = roads.map((r, i) => {
    const mid = r.p[Math.floor(r.p.length / 2)];
    const dy = i === 0 ? -fs * 1.6 : fs * 2.4;
    return `<path d="${smoothD(r.p)}" fill="none" stroke="${r.col}" stroke-width="${fs * 0.42}" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="${mid[0]}" y="${mid[1] + dy}" text-anchor="middle" font-size="${fs * 1.05}" class="mm-label" fill="${r.col}">${r.name}</text>
      <text x="${mid[0]}" y="${mid[1] + dy + fs * 1.15}" text-anchor="middle" font-size="${fs * 0.8}" class="mm-sub">${r.sub}</text>`;
  }).join('');
  return `<svg class="mini-map" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="Map comparing the two roads">${staticLayers()}${lines}${endMarks}</svg>`;
}
export const focusOf = (id) => { const [lat, lon] = posOf(id, 'B'); return { lat, lon }; };
