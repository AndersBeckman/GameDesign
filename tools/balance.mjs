// node tools/balance.mjs [games] : plays many runs with the bot, one worker per setup.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as E from '../js/engine.js'; import { playTurn } from './bot.mjs'; import { FLOWERS } from '../js/data.js';
const all = Object.keys(FLOWERS), G = +process.argv[2] || 40;
const setups = [['new player', all.slice(0, 3), {}], ['all flowers', all, {}], ['all upgrades', all, { petals: 2, spark: 2, tools: 2, gift: 1, choice: 1 }]];
if (isMainThread) {
  for (const s of setups) for (const part of [0, 1]) new Worker(new URL(import.meta.url), { workerData: { s, part, G } }).on('message', m => {
    (got[m.label] ??= []).push(...m.rows);
    if (got[m.label].length < G) return;
    const q = (i, p) => got[m.label].map(r => r[i]).sort((a, b) => a - b)[Math.floor(G * p)];
    console.log(m.label.padEnd(13), ['blooms', 'turns', 'seasons', 'score', 'bloom-turn%', 'combo-turn%', 'longest-dry'].map((n, i) => `${n} ${q(i, .1)}/${q(i, .5)}/${q(i, .9)}`).join('  '), '(p10/50/90)');
  });
  var got = {};
} else {
  const { s: [label, flowers, upgrades], part, G } = workerData, rows = [];
  for (let g = part; g < G; g += 2) { let x = g + 1; const rand = () => (x = x * 16807 % 2147483647) / 2147483647;
    const S = E.newRun('endless', { seed: g * 977 + 5, flowers, upgrades }); let hit = 0, dry = 0, run = 0, multi = 0; while (!S.over && S.turn < 300) { const k = playTurn(S, rand).blooms.length; hit += k > 0; multi += k > 1; run = k ? 0 : run + 1; dry = Math.max(dry, run); } rows.push([S.bloom, S.turn, S.stage, S.score, Math.round(100 * hit / S.turn), Math.round(100 * multi / S.turn), dry]); }
  parentPort.postMessage({ label, rows });
}
