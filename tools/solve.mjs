// Beam-search solver: finds a short solution for each trial, which sets `par`.
import * as E from '../js/engine.js'; import { TRIALS } from '../js/data.js'; import { plan } from './bot.mjs';
const clone = S => structuredClone(S);
const val = S => S.buds.reduce((s, b) => { const p = plan(S, b.n); if (!p) return s + 99; let c = 0; for (let i = 1; i < p.length; i++) { const l = S.links[E.key(p[i - 1], p[i])]; c += l ? 4 - l.l : 6; } return s + 8 + c + (b.need - 1) * 7; }, 0) - S.bonusRoots * 2 - S.bonusEnergy;
const sig = S => JSON.stringify([S.links, S.buds.map(b => [b.n, b.need]), S.dew, S.bonusEnergy, S.bonusRoots]);
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map(p => [x, ...p]));
export function solve(trial, beam = 60, max = 14) {
  let layer = [E.newRun('trials', { trial })];
  for (let t = 1; t <= max; t++) {
    const next = new Map();
    for (const S0 of layer) {
      const grows = new Map();
      for (const order of perms(S0.buds.map(b => b.n)).slice(0, 24)) for (const gc of [0, 2]) for (const back of [0, 1]) {
        const S = clone(S0);
        for (const n of order) { const p = plan(S, n, gc); if (!p) continue; const idx = [...p.keys()].slice(1); if (back) idx.reverse(); for (const i of idx) E.grow(S, p[i - 1], p[i]); }
        grows.set(sig(S), S);
      }
      for (const S of grows.values()) {
        const walk = p => {
          if (E.energyLeft(S, p) < 0) return;
          const C = clone(S); C.path = [...p]; E.endTurn(C); next.set(sig(C), C);
          for (const n of E.neighbors(S, p[p.length - 1])) if (!p.includes(n)) { p.push(n); walk(p); p.pop(); }
        };
        walk([...S.hearts]);
      }
    }
    const all = [...next.values()];
    if (all.some(S => S.won)) return t;
    layer = all.map(S => [val(S), S]).sort((a, b) => a[0] - b[0]).slice(0, beam).map(x => x[1]);
  }
  return null;
}
if (process.argv[1].endsWith('solve.mjs')) { const i = +process.argv[2]; console.log(i, TRIALS[i].name, solve(i, +process.argv[3] || 60)); }
