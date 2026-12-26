// node tools/late.mjs [games] : does Four Seasons stay a challenge late on? Per setup: how far runs get, and buds lost per 10 turns in each year.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as E from '../js/engine.js'; import { playTurn } from './bot.mjs'; import { COMMON } from '../js/data.js';
const G = +process.argv[2] || 24, CAP = 260, some = { gift: 1, spark: 2, tools: 2 }, all = { ...some, petals: 2, choice: 1 };
const setups = [['no upgrades, careful', {}, 0, 0], ['no upgrades, casual', {}, 0, .15], ['some upgrades, careful', some, 0, 0], ['some upgrades, casual', some, 0, .15], ['all upgrades, careful', all, 0, 0], ['all upgrades, casual', all, 0, .15], ['all + 7 perks, careful', all, 7, 0], ['all + 7 perks, casual', all, 7, .15]];
if (isMainThread) { const got = []; let next = 0; const go = () => { if (next >= setups.length) return; const i = next++; new Worker(new URL(import.meta.url), { workerData: { i, G } }).on('message', m => { got[i] = m; if (got.filter(Boolean).length === setups.length) got.forEach(l => console.log(l)); go(); }); }; for (let k = 0; k < 4; k++) go(); }
else {
  const [label, upgrades, perks, slip] = setups[workerData.i], turns = [], stages = [], lost = [], spent = []; let endless = 0;
  for (let g = 0; g < workerData.G; g++) { let x = g + 1; const rand = () => (x = x * 16807 % 2147483647) / 2147483647, S = E.newRun('endless', { seed: g * 977 + 5, flowers: COMMON, upgrades, perks });
    while (!S.over && S.turn < CAP) { const y = Math.min(4, S.stage >> 2), w = S.wilt; if (rand() < slip && !S.offer) E.endTurn(S); else playTurn(S, rand); spent[y] = (spent[y] || 0) + 1; lost[y] = (lost[y] || 0) + Math.max(0, S.wilt - w); }
    turns.push(S.turn); stages.push(S.stage); endless += !S.over; }
  const q = (a, p) => a.sort((m, n) => m - n)[Math.floor(a.length * p)];
  parentPort.postMessage(`${label.padEnd(24)} turns ${q(turns, .1)}/${q(turns, .5)}/${q(turns, .9)}  seasons ${q(stages, .5)}  never ends ${Math.round(100 * endless / workerData.G)}%  lost/10 turns by year ${[...spent.keys()].map(y => spent[y] ? (10 * (lost[y] || 0) / spent[y]).toFixed(1) : '-').join(' ')}`);
}
