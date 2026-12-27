# Synapse Garden

A turn-based 3D puzzle game for phones. Grow inky roots across a lake island, drawn in pencil and watercolor, then send sparks along them to open flowers before they wilt.

It is a plain web app with no build step: `npm start`, then open http://localhost:8080. Serve the folder over https (GitHub Pages works) and "Add to Home Screen" installs it full screen, with offline play.

| File | What it holds |
| --- | --- |
| `js/data.js` | Flowers, boons, powers, upgrades, milestones and trials. Start here to change the game. |
| `js/engine.js` | The rules. No drawing, so it runs in Node. |
| `js/scene.js`, `js/flowers.js` | The 3D island and the procedural flowers (three.js, in `vendor/`). |
| `js/main.js` | Touch controls, menus and progress. |
| `js/store.js`, `js/audio.js` | Saves and synthesised sound. |

`npm test` checks the rules, proves every trial can be solved at par, and plays the game by touch in a phone-sized browser (needs Playwright). `npm run balance` has a bot play many runs and prints how long they last. `node tools/shots.cjs <folder>` takes screenshots.

When you change files, raise `CACHE` in `sw.js`.

## Prestige and the Archipelago

- The bar for the first prestige is `PRESTIGE_BAR` in `js/data.js`. Each later prestige needs the newest island won.
- Four Seasons gets harder by year: weather from the second, a tiring heart from the third, hastier buds from the fourth. `node tools/expert.mjs` plays it as a strong player; `tools/late.mjs` as an average one.
- When a greenhouse price changes, keep the old one in `OLD_COST` so existing saves are paid the difference.
- Beating a trial's par pays nectar once per turn under (`under` in the profile) and unlocks lasting power charges. `node tools/under.mjs <trial>` looks for a way to beat a par.
- A prestige resets nectar and greenhouse upgrades, and grants the next entry in `PERKS` and `ISLES`.
- `node tools/isles.mjs` reports how often a careful and a careless bot win each island.

## Hosting on GitHub Pages

The site is the repository root, with no build step (Settings, Pages, Deploy from a branch, `/ (root)`). Bump `CACHE` in `sw.js` when files change. Progress moves between addresses with the code under Rules.
- `node tools/late.mjs` reports whether Four Seasons stays a challenge late on, for eight kinds of player.
