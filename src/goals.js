// Trail goals: badges earned along the way, each worth bonus points at the end.
import { state, alive, date } from './state.js';

export const GOALS = [
  { id: 'outfit', icon: 'store', title: 'Well outfitted', desc: 'Leave Independence with 3 yoke of oxen and 2 sets of clothing each.', pts: 50 },
  { id: 'letter', icon: 'letter', title: 'Letter home', desc: 'Mail a letter from Fort Kearny.', pts: 50 },
  { id: 'sketch', icon: 'pencil', title: 'Trail artist', desc: 'Sketch Chimney Rock.', pts: 100 },
  { id: 'laramie', icon: 'fort', title: 'All hands at Laramie', desc: 'Reach Fort Laramie with everyone alive.', pts: 150 },
  { id: 'fourth', icon: 'star', title: 'On schedule', desc: 'Reach Independence Rock by the Fourth of July.', pts: 300 },
  { id: 'carve', icon: 'chisel', title: 'Leave your mark', desc: 'Carve your mark on Independence Rock.', pts: 100 },
  { id: 'divide', icon: 'spring', title: 'Pacific waters', desc: 'Drink from Pacific Springs at South Pass.', pts: 50 },
  { id: 'ice', icon: 'spring', title: 'Ice in summer', desc: 'Dig ice out of the ground at Ice Slough.', pts: 75 },
  { id: 'soda', icon: 'spring', title: 'Fizzy water', desc: 'Taste the water at Soda Springs.', pts: 50 },
  { id: 'bison', icon: 'bison', title: 'Buffalo hunter', desc: 'Bring down a bison.', pts: 150 },
  { id: 'fish', icon: 'fish', title: 'Angler', desc: 'Catch 6 fish.', pts: 100 },
  { id: 'finds', icon: 'crate', title: 'Sharp eyes', desc: 'Pick up 20 trail finds.', pts: 150 },
  { id: 'snakes', icon: 'snake', title: 'Snake chaser', desc: 'Chase 5 rattlesnakes off the trail.', pts: 100 },
  { id: 'healer', icon: 'medicine', title: 'Trail doctor', desc: 'Treat 3 illnesses with medicine.', pts: 150 },
  { id: 'storyteller', icon: 'talk', title: 'Storyteller', desc: 'Hear 12 stories from people along the trail.', pts: 100 },
  { id: 'trader', icon: 'trade', title: 'Horse trader', desc: 'Make 3 trades.', pts: 100 },
  { id: 'rivers', icon: 'river', title: 'River master', desc: 'Cross every river without a mishap.', pts: 200 },
  { id: 'early', icon: 'sun', title: 'Ahead of the snow', desc: 'Reach Oregon before September 15.', pts: 250 },
  { id: 'all5', icon: 'party', title: 'Nobody left behind', desc: 'Reach Oregon with all five travelers.', pts: 500 },
];

/** Mark a goal done. Returns true the first time. New goals wait in state.newGoals for the UI. */
export function award(id) {
  const s = state;
  if (!s || s.goals[id]) return false;
  s.goals[id] = s.day || 0;
  s.newGoals.push(id);
  return true;
}

/** Bump a counter and award its goal when the target is reached. */
const TARGETS = { finds: 20, snakes: 5, fish: 6, cures: 3, trades: 3, stories: 12 };
const GOAL_OF = { finds: 'finds', snakes: 'snakes', fish: 'fish', cures: 'healer', trades: 'trader', stories: 'storyteller' };
export function bump(stat, n = 1) {
  const s = state;
  s.stats[stat] = (s.stats[stat] || 0) + n;
  if (TARGETS[stat] && s.stats[stat] >= TARGETS[stat]) award(GOAL_OF[stat]);
}
export const progress = (stat) => `${Math.min(state.stats[stat] || 0, TARGETS[stat])}/${TARGETS[stat]}`;
export const PROGRESS_OF = { finds: 'finds', snakes: 'snakes', fish: 'fish', healer: 'cures', trader: 'trades', storyteller: 'stories' };

/** Goals that depend on where you arrive. Call after reaching a landmark. */
export function checkArrival(id) {
  const s = state, d = date();
  if (id === 'laramie' && alive().length === s.party.length) award('laramie');
  if (id === 'indrock' && (d.getMonth() < 6 || (d.getMonth() === 6 && d.getDate() <= 4))) award('fourth');
  if (id === 'valley') {
    if (d.getMonth() < 8 || (d.getMonth() === 8 && d.getDate() < 15)) award('early');
    if (alive().length === s.party.length) award('all5');
    if (!s.stats.riverMishap) award('rivers');
  }
}

export const goalPoints = () => GOALS.filter((g) => state.goals[g.id] !== undefined).reduce((t, g) => t + g.pts, 0);
