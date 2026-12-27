// node tools/isles.mjs [games] : can each island be won, and how hard is it? No upgrades, and only the perks you'd have.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as E from '../js/engine.js'; import { ISLES } from '../js/data.js'; import { playTurn } from './bot.mjs';
const G = +process.argv[2] || 40;
if (isMainThread) { const out = []; for (let w = 0; w < 4; w++) new Worker(new URL(import.meta.url), { workerData: { w, G } }).on('message', m => { out.push(...m); if (out.length === ISLES.length) out.sort((a, b) => a[0] - b[0]).forEach(r => console.log(r.slice(1).join('  '))); }); }
else {
  const rows = [];
  for (let i = workerData.w; i < ISLES.length; i += 4) {
    const turns = [], prog = []; let won = 0, lax = 0;
    for (let g = 0; g < workerData.G; g++) { let x = g + 7; const rand = () => (x = x * 16807 % 2147483647) / 2147483647, S = E.newRun('isle', { isle: i + 1, perks: i + 1, seed: g * 77 + 3 }); while (!S.over && S.turn < 150) playTurn(S, rand); won += S.won;
      const L = E.newRun('isle', { isle: i + 1, perks: i + 1, seed: g * 77 + 3 }); while (!L.over && L.turn < 150) { if (rand() < .15) { if (L.offer) E.takeBoon(L, L.offer[0]); E.endTurn(L); } else playTurn(L, rand); } lax += L.won; turns.push(S.turn); prog.push(S[ISLES[i].goal.stat]); }
    const med = a => a.sort((p, q) => p - q)[a.length >> 1];
    rows.push([i, ISLES[i].name.padEnd(20), `careful ${Math.round(100 * won / workerData.G)}%`, `careless ${Math.round(100 * lax / workerData.G)}%`, `median turns ${med(turns)}`, `median ${ISLES[i].goal.stat} ${med(prog)}/${ISLES[i].goal.n}`]);
  }
  parentPort.postMessage(rows);
}
