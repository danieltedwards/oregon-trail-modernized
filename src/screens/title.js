import { $, pick, esc } from '../util.js';
import { setState, ui, loadGame, clearSave } from '../state.js';
import { attachScene } from '../scene.js';
import { openModal } from '../modal.js';
import { LM, buildRoute } from '../data.js';
import { show } from './show.js';
import { setupScreen } from './setup.js';
import { travelScreen, stopTravel } from './travel.js';
import { legendsHtml } from './end.js';

export const HOW_TO = `<p><b>Outfit the wagon.</b> Choose who leads the party, name your companions and pick a departure month. Spend your money at the outfitter on oxen, food, clothing, ammunition and spare parts.</p>
<p><b>Travel.</b> Press <span class="kbd">Travel on</span> (or <span class="kbd">Space</span>) and the days roll by. Stop at any time to change pace, change rations, rest, hunt or trade.</p>
<p><b>Keep people alive.</b> Hard pace and thin rations wear people down. Worn-down people catch dysentery, cholera and fevers. Resting helps the sick heal. Cold weather without two sets of clothing each is dangerous.</p>
<p><b>Rivers.</b> Check the depth. Fording is safe under about 2½ feet. Caulking and floating risks the current. Ferries cost money and time.</p>
<p><b>Reach Oregon.</b> At The Dalles, raft the Columbia (you steer) or pay for the Barlow Road. Your score counts the survivors, their health, what's left in the wagon, and your leader's profession.</p>
<p class="muted">Your journey saves automatically in this browser.</p>`;

export const HISTORY = `<p>Between 1840 and 1860 roughly 300,000 to 400,000 people traveled overland to Oregon, California and Utah. The Oregon route ran about 2,000 miles from the Missouri River to the Willamette Valley and took four to six months at roughly 15 miles a day.</p>
<p>Most emigrants walked beside their wagons. Oxen were the usual team: slow, but cheap and able to live on prairie grass. A wagon carried around a ton of supplies, and the standard advice was about 200 pounds of flour per adult.</p>
<p>Disease killed far more travelers than anything else, especially cholera, which swept the trail from 1849 into the early 1850s. Drownings at river crossings and wagon accidents were next. Conflict with Native nations was rare compared with how often it was feared. Trading with Native peoples for food, horses and guidance was common.</p>
<p>The trail ran through the homelands of many nations, including the Kansa, Pawnee, Lakota, Cheyenne, Shoshone, Bannock, Cayuse and Kalapuya. The migration brought disease, the loss of game and grass along the route, and the settlement of their lands.</p>`;

export function titleScreen() {
  stopTravel();
  setState(null);
  ui.demoRegion = pick(['plains', 'highplains', 'rockies', 'forest']);
  const saved = loadGame();
  show('title', `<div class="scene-wrap title-scene" id="sceneSlot"></div>
  <section class="hero">
    <h1 class="wordmark">Westbound<span>1848</span></h1>
    <p class="lede">Load a wagon in Independence, Missouri, and lead five people two thousand miles west to Oregon's Willamette Valley. Ford rivers, hunt for food, nurse the sick and race the mountain snows.</p>
    <p class="route-line">Independence → Fort Kearny → Chimney Rock → Fort Laramie → South Pass → Fort Hall → The Dalles → Willamette Valley · 2,009 mi</p>
    <div class="actions">
      ${saved ? '<button class="btn primary" id="bCont">Continue the journey</button>' : ''}
      <button class="btn ${saved ? '' : 'primary'}" id="bStart">${saved ? 'Start a new journey' : 'Start the journey'}</button>
      <button class="btn" id="bHow">How to play</button>
      <button class="btn" id="bHist">About the trail</button>
      <button class="btn" id="bLeg">Trail legends</button>
    </div>
    ${saved ? `<p class="muted" style="font-size:13px">Saved journey: the ${esc(saved.party[0].name.split(' ').slice(-1)[0])} party, ${saved.miles} miles out, past ${esc(LM[buildRoute(saved.branch || 'B')[saved.legIdx].id].name)}.</p>` : ''}
  </section>`);
  attachScene($('#sceneSlot'));
  if (saved) {
    $('#bCont').onclick = () => { setState(saved); travelScreen(); };
  }
  $('#bStart').onclick = () => {
    if (!saved) return setupScreen();
    openModal({ title: 'Start over?', body: '<p>Starting a new journey replaces your saved one.</p>', buttons: [
      { label: 'Start a new journey', cls: 'primary', act: () => { clearSave(); setupScreen(); } },
      { label: 'Keep my saved journey' },
    ] });
  };
  $('#bHow').onclick = () => openModal({ title: 'How to play', body: HOW_TO });
  $('#bHist').onclick = () => openModal({ title: 'The Oregon Trail, 1848', body: HISTORY });
  $('#bLeg').onclick = () => openModal({ title: 'Trail legends', body: legendsHtml() });
}
