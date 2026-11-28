# Westbound 1848

A modern wagon-trail survival game. Outfit a wagon in Independence, Missouri, and lead five people 2,009 miles to Oregon's Willamette Valley. Ford rivers, hunt for food, nurse the sick and race the mountain snows.

It's an original game in the spirit of the classic trail games, built on the real 1848 route: Fort Kearny, Chimney Rock, Fort Laramie, Independence Rock, South Pass, Fort Hall, The Dalles and more.

## Features

- **Four leaders** with different purses, skills and score multipliers: Merchant, Doctor, Blacksmith and Farmer.
- **A daily simulation** of food, weather, health, sickness, injuries, oxen and wagon parts. Pace and rations are your main levers.
- **16 landmarks** with forts, stores (prices rise going west), local advice and a choice between the Sublette Cutoff and Fort Bridger.
- **River crossings** with real depth and width: ford, caulk and float, take a ferry or hire a guide.
- **Hunting**, a 30-second shooting game where the game animals change by region.
- **Rafting the Columbia**, a steering game, or the Barlow Road toll route.
- **An ending** with each survivor's fate, a score breakdown and a "Trail legends" board.
- **A painted scene** drawn procedurally, with terrain that changes by region and season, plus rain, snow and blizzards.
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
| Travel on or stop | Space | The main button |
| Confirm a dialog | Enter | Tap the highlighted choice |
| Shoot while hunting | | Click or tap the animal |
| Steer the raft | ← → or A D | Drag on the river, or hold the arrow buttons |

## Project layout

```
src/
  data.js        landmarks, route, professions, diseases, goods, animals
  state.js       game state, derived values and the save slot
  sim.js         the daily tick, events, rivers, trading and scoring (no DOM)
  modal.js       dialog queue
  scene.js       the procedural trail scene
  screens/       title, setup, store, travel, hunt, raft and ending screens
test/
  sim.test.js    unit tests and whole-game balance checks
  bot.js         a headless player used by the tests
sw-template.js   service worker; the build fills in the precache list
```

## Deploying

`.github/workflows/deploy.yml` tests and builds every push and pull request. Pushes to `main` deploy to GitHub Pages. To turn it on, open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.

The build uses relative paths, so `dist/` can also be served from any static host.
