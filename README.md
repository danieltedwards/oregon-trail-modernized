# Westbound 1848

A modern wagon-trail survival game. Outfit a wagon in Independence, Missouri, and lead five people 2,009 miles to Oregon's Willamette Valley. Ford rivers, hunt for food, nurse the sick and race the mountain snows.

It's an original game in the spirit of the classic trail games, built on the real 1848 route: Fort Kearny, Chimney Rock, Fort Laramie, Independence Rock, South Pass, Fort Hall, The Dalles and more.

## Features

The game is built to be played by clicking, with reading second.

- **A full-screen trail map, one tap away.** Real geography from Missouri to Oregon: rivers, mountain ranges, the homelands of the nations along the route, and 24 landmarks. The wagon moves along the path. Drag to pan, pinch or use the buttons to zoom, and click a landmark for details. Both forks show until you choose one.
- **The trail view is the main screen.** Zoom in or out on the wagon. A progress bar under it shows every stop.
- **Things to click while you travel.** Pick up berries, herbs, lost cargo, springs and shot pouches. Chase off rattlesnakes and clear boulders before the wagon reaches them.
- **Interactive tasks:**
  - Steer the wagon across rivers.
  - Fix broken wheels and axles by clicking the bolts.
  - Forage, but avoid the poisonous baneberries.
  - Fish.
  - Hunt.
  - Raft the Columbia.
  - Sketch Chimney Rock and carve your mark on Independence Rock.
- **Camp.** Give each traveler a job for the night with one click: rest, forage, tend oxen, fix the wagon, find herbs, scout ahead or cook.
- **17 trail goals** with badges and bonus points, from reaching Independence Rock by the Fourth of July to bringing everyone to Oregon.
- **Party cards.** Click a traveler to give medicine or let them ride in the wagon.
- **Choice events.** A stranger's shortcut, an abandoned wagon, a family in need, a wagon stuck in mud.
- **Four leaders** with different purses, skills and score multipliers. You also manage pace, rations, weather, illness, oxen and spare parts.
- **Installable and offline-capable.** It's a progressive web app, and the journey saves automatically in the browser.

## Run it

Requires Node 20 or newer.

```sh
npm install
npm run dev       # local dev server at http://localhost:5173
npm test          # unit tests plus 300 simulated games
npm run build     # production build in dist/
npm run preview   # serve the production build
```

## Controls

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Travel or stop | Space | The round button on the trail strip |
| Confirm a dialog | Enter | Tap the highlighted choice |
| Shoot while hunting | | Click or tap the animal |
| Steer the raft or the wagon at a river | ← → or A D | Drag on the water, or hold the arrow buttons |
| Fishing | Space | Click when the bobber dips |

## Project layout

```
src/
  data.js        landmarks, route, professions, diseases, goods, animals
  state.js       game state, derived values and the save slot
  sim.js         the daily tick, events, rivers, camp, finds, trading and scoring (no DOM)
  goals.js       trail goals and badges
  map.js         the interactive SVG trail map
  scene.js       the procedural trail scene and clickable finds
  icons.js       icon set and party portraits
  modal.js       dialog queue and toasts
  screens/       title, setup, store, travel, camp, hunt, raft, minigames and endings
test/
  sim.test.js    unit tests and whole-game balance checks
  bot.js         a headless player used by the tests
sw-template.js   service worker; the build fills in the precache list
```

## Deploying

`.github/workflows/deploy.yml` tests and builds every push and pull request. Pushes to `main` deploy to GitHub Pages. To turn it on, open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.

The build uses relative paths, so `dist/` can also be served from any static host.
