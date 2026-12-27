// node tools/powers.mjs : on what share of turns would a power have made a real difference?
import * as E from '../js/engine.js'; import { playTurn, bestSpark, growAll } from './bot.mjs'; import { FLOWERS } from '../js/data.js';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const G = 40;
if (isMainThread) {
  const sum = {}; let left = 3;
  for (let part = 0; part < 3; part++) new Worker(new URL(import.meta.url), { workerData: part }).on('message', m => {
    for (const k in m) { sum[k] ??= [0, 0, 0, 0]; m[k].forEach((v, i) => sum[k][i] += v); }
    if (--left === 0) for (const k in sum) { const [n, w, s, r] = sum[k], p = x => (100 * x / n).toFixed(0).padStart(3) + '%'; console.log(k.padEnd(12), 'water saves a bud', p(w), ' sun opens more', p(s), ' seeds open more', p(r)); }
  });
} else {
  const out = {};
  for (let g = workerData; g < G; g += 3) {
    const S = E.newRun('endless', { seed: g * 31 + 9, flowers: Object.keys(FLOWERS).slice(0, 4) }); let x = g + 1; const rand = () => (x = x * 16807 % 2147483647) / 2147483647;
    while (!S.over && S.turn < 60) {
      if (S.offer) E.takeBoon(S, S.offer[Math.floor(rand() * S.offer.length)]);
      const t = (power, n) => { const C = structuredClone(S); C.powers = { water: 9, sun: 9, seeds: 9 }; if (power) E.usePower(C, power, n); growAll(C); const p = bestSpark(C); return { n: p.filter(n => C.buds.some(b => b.n === n && b.need < 2)).length, dying: C.buds.filter(b => b.t < 2 && !p.includes(b.n)).length }; };
      const a = t(), k = S.turn <= 15 ? 'turns 1-15' : S.turn <= 30 ? 'turns 16-30' : 'turns 31-60', r = out[k] ??= [0, 0, 0, 0];
      r[0]++; r[1] += a.dying > 0; r[2] += t('sun').n > a.n; r[3] += S.buds.some(b => t('seeds', b.n).n > a.n);
      playTurn(S, rand, false);
    }
  }
  parentPort.postMessage(out);
}
