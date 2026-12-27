// node tools/expert.mjs [games] : Four Seasons in the hands of a strong player, who tries many ways to grow and goes for long chains.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as E from '../js/engine.js'; import { plan } from './bot.mjs'; import { COMMON } from '../js/data.js';
const G = +process.argv[2] || 16, TRIES = 10, CAP = 160, LIKES = ['bright', 'thumb', 'fertile', 'encore', 'patience', 'sister', 'deep', 'mend', 'moth', 'dew', 'weave'];
const cost = (S, n) => { const p = plan(S, n); let c = 0; if (!p) return 30; for (let i = 1; i < p.length; i++) { const l = S.links[E.key(p[i - 1], p[i])]; c += l ? 4 - l.l : 5; } return c; };
/** The best chain through the roots as they stand: points, with a premium on buds about to wilt. */
function chain(S) {
  let best = [S.hearts[0]], top = -1, left = 2500;
  const walk = (p, e, s, k) => {
    if (s > top) { top = s; best = [...p]; }
    if (p.length > 13) return;
    for (const n of E.neighbors(S, p.at(-1))) {
      if (p.includes(n) || --left < 0) continue;
      const e2 = E.step(S, p.at(-1), n, e); if (e2 < 0) continue;
      const b = S.buds.find(b => b.n === n), hit = b && b.need < 2;
      p.push(n); walk(p, e2, s + .3 * (3 - S.links[E.key(p.at(-2), n)].l) + (hit ? 4 + E.worth(S, b.type) * (k + 1) + (b.t < 2 ? 25 : 0) : b ? 5 : 0), k + (hit ? 1 : 0)); p.pop();
    }
  };
  for (const h of S.hearts) walk([h], E.energyMax(S), 0, 0);
  return [best, top];
}
function turn(S, rand) {
  if (S.offer) E.takeBoon(S, [...S.offer].sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0]);
  let best = null, top = -Infinity;
  const attempt = power => { for (let i = 0; i < TRIES; i++) {
    const C = structuredClone(S); if (power && !E.usePower(C, ...power)) return;
    const order = [...C.buds].sort((a, b) => i ? rand() - .5 : a.t - b.t);
    for (const b of order) { const p = plan(C, b.n, i % 3); if (p) for (let j = 1; j < p.length; j++) E.grow(C, p[j - 1], p[j]); }
    const [path, v] = chain(C), used = new Set(path.slice(1).map((n, j) => E.key(path[j], n))), fading = Object.keys(C.links).filter(k => !used.has(k) && !C.added.includes(k) && C.links[k].idle + 1 >= E.idleLimit(C)).reduce((s, k) => s + C.links[k].l, 0), rest = C.buds.filter(b => !path.includes(b.n)), late = rest.filter(b => b.t < 2);
    const score = v - .5 * fading - rest.reduce((s, b) => s + cost(C, b.n) * (b.t < 4 ? .8 : .4), 0) - 25 * late.length - (power ? 14 : 0);
    if (score > top) { top = score; best = C; best.path = path; }
  } };
  attempt(); attempt(['sun']); const u = S.buds.filter(b => b.t < 3).sort((a, b) => cost(S, b.n) - cost(S, a.n))[0]; if (u) { attempt(['seeds', u.n]); attempt(['water', u.n]); }
  Object.assign(S, best); return E.endTurn(S);
}
const all = { petals: 2, spark: 2, tools: 2, gift: 1, choice: 1, pond: 2, look: 2 }, setups = [['no upgrades', {}, 0], ['all upgrades', all, 0], ['all + 7 perks', all, 7]];
if (isMainThread) for (const [label, upgrades, perks] of setups) {
  const rows = []; let left = 2;
  for (const part of [0, 1]) new Worker(new URL(import.meta.url), { workerData: { upgrades, perks, part, G } }).on('message', m => { rows.push(...m); if (--left) return;
    const q = i => { const a = rows.map(r => r[i]).filter(x => x !== null).sort((x, y) => x - y); return [.1, .5, .9].map(p => a[Math.floor(a.length * p)] ?? '-').join('/'); };
    console.log(label.padEnd(13), `turns ${q(0)}  score ${q(1)}  seasons ${q(2)}  nectar ${q(3)}  at turn 77: ${rows.filter(r => r[4] !== null).length} of ${G} alive, score ${q(4)}, season ${q(5)}  never ends ${rows.filter(r => r[0] >= CAP).length}`); });
} else {
  const { upgrades, perks, part, G } = workerData, rows = [];
  for (let g = part; g < G; g += 2) { let x = g + 1, n = 0, at = [null, null]; const rand = () => (x = x * 16807 % 2147483647) / 2147483647, S = E.newRun('endless', { seed: g * 977 + 5, flowers: COMMON, upgrades, perks });
    while (!S.over && S.turn < CAP) { const ev = turn(S, rand), b = ev.blooms.length; n += b + Math.max(0, b - 1) + (ev.season !== null ? 5 : 0); if (S.turn === 77 && !S.over) at = [S.score, S.stage]; }
    rows.push([S.turn, S.score, S.stage, n, ...at]); }
  parentPort.postMessage(rows);
}
