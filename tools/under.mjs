// node tools/under.mjs <trial> [beam] : looks for a way to beat a trial's par, trying far more ways to grow than solve.mjs.
import * as E from '../js/engine.js'; import { TRIALS } from '../js/data.js'; import { plan } from './bot.mjs';
const copy = S => ({ ...S, links: Object.fromEntries(Object.entries(S.links).map(([k, l]) => [k, { ...l }])), buds: S.buds.map(b => ({ ...b })), dew: [...S.dew], grown: [...S.grown], added: [...S.added], path: [...S.path] });
const sig = S => JSON.stringify([Object.entries(S.links).map(([k, l]) => k + l.l + l.idle).sort(), S.buds.map(b => [b.n, b.need]), S.dew, S.bonusEnergy, S.bonusRoots]);
/** What is left to do: a tree of roots over the buds, so shared trunks count once. */
function left(S) {
  const paths = S.buds.map(b => plan(S, b.n)), seen = new Set(); let c = 0, far = 0;
  for (const [i, p] of paths.entries()) { if (!p) return 999; let d = 0; for (let j = 1; j < p.length; j++) { const k = E.key(p[j - 1], p[j]), l = S.links[k], w = l ? 3 - l.l : 5; d += l ? 4 - l.l : 3; if (!seen.has(k)) { seen.add(k); c += w; } } far += Math.max(0, d - 8) + d * .3 + (S.buds[i].need - 1) * 5; }
  return c + far + S.buds.length * 5 - S.bonusRoots * 2.5 - S.bonusEnergy * .8 - S.dew.length * .5;
}
/** Every set of roots worth growing now: steps along the way to any bud, from the heart or from another bud. */
function growths(S0) {
  const want = new Map();
  for (const gc of [0, 1, 3]) for (const b of S0.buds) {
    const add = p => { for (let i = 1; p && i < p.length; i++) if (!S0.links[E.key(p[i - 1], p[i])]) want.set(E.key(p[i - 1], p[i]), [p[i - 1], p[i]]); };
    add(plan(S0, b.n, gc)); for (const o of S0.buds) if (o !== b && E.dist(o.n, b.n) < 5) add(plan({ ...S0, hearts: [o.n] }, b.n, gc));
  }
  const out = new Map(); let layer = [S0];
  for (let r = E.rootLimit(S0); r > 0; r--) { const next = new Map(); for (const S of layer) for (const [a, b] of want.values()) { if (E.growProblem(S, a, b)) continue; const C = copy(S); E.grow(C, a, b); next.set(Object.keys(C.links).sort().join(), C); }
    if (!next.size) break; layer = [...next.values()]; if (r > 1 && layer.length > 40) layer = layer.map(S => [left(S), S]).sort((a, b) => a[0] - b[0]).slice(0, 40).map(x => x[1]); }
  for (const S of layer) out.set(Object.keys(S.links).sort().join(), S);
  return layer.length > 120 ? layer.map(S => [left(S), S]).sort((a, b) => a[0] - b[0]).slice(0, 120).map(x => x[1]) : [...out.values()];
}
export function under(trial, beam, max) {
  let layer = [E.newRun('trials', { trial })];
  for (let t = 1; t <= max; t++) {
    const next = new Map();
    for (const S0 of layer) for (const S of growths(S0)) {
      let budget = 150;
      const walk = (p, e) => { let on = false;
        for (const n of E.neighbors(S, p.at(-1))) { if (p.includes(n) || budget < 0) continue; const f = E.step(S, p.at(-1), n, e); if (f < 0) continue; on = true; p.push(n); walk(p, f); p.pop(); }
        if (!on || S.buds.some(b => b.n === p.at(-1))) { budget--; const C = copy(S); C.path = [...p]; E.endTurn(C); if (C.won) throw t; const k = sig(C); if (!next.has(k)) next.set(k, [left(C), C]); } };
      try { walk([...S.hearts], E.energyMax(S)); } catch (x) { if (x === t) return t; throw x; }
    }
    layer = [...next.values()].sort((a, b) => a[0] - b[0]).slice(0, beam).map(x => x[1]);
  }
  return null;
}
if (process.argv[1].endsWith('under.mjs')) { const i = +process.argv[2], p = TRIALS[i].par, t = p > 1 ? under(i, +process.argv[3] || 20, p - 1) : null; console.log(i, TRIALS[i].name, 'par', p, t ? `beaten in ${t}` : 'not beaten'); }
