// A sensible (not perfect) player, used to balance the game.
import * as E from '../js/engine.js';
import { FLOWERS } from '../js/data.js';
export function plan(S, target, growCost = 1) {
  const D = Array(E.N).fill(99), P = [], q = new Set([...D.keys()].filter(n => E.inPlay(S, n)));
  for (const h of S.hearts) D[h] = 0;
  while (q.size) {
    let u = -1; for (const x of q) if (u < 0 || D[x] < D[u]) u = x;
    q.delete(u); if (D[u] > 98) break;
    for (const v of q) if (E.dist(u, v) === 1) {
      const l = S.links[E.key(u, v)];
      if (!l) { const p = E.growProblem(S, u, v); if (p && !p.startsWith('No more')) continue; }
      const c = l ? E.linkCost(l, S) + (E.isTired(S, E.key(u, v)) ? 3 : 0) : 3 + growCost;
      if (D[u] + c < D[v]) { D[v] = D[u] + c; P[v] = u; }
    }
  }
  if (D[target] > 98) return null;
  const p = [target]; while (!S.hearts.includes(p[0])) p.unshift(P[p[0]]);
  return p;
}
const byNeed = S => [...S.buds].sort((a, b) => a.t - b.t || FLOWERS[b.type].pts - FLOWERS[a.type].pts);
export function growAll(S) {
  for (const b of byNeed(S)) { const p = plan(S, b.n); if (p) for (let i = 1; i < p.length; i++) E.grow(S, p[i - 1], p[i]); }
}
export function bestSpark(S) {
  const plans = byNeed(S).map(b => plan(S, b.n) || []), worth = {};
  for (const q of plans) for (let i = 1; i < q.length; i++) { const k = E.key(q[i - 1], q[i]); if (S.links[k]) worth[k] = (worth[k] || 0) + 4 - S.links[k].l; }
  let best = [S.hearts[0]], bs = -1, budget = 6000;
  const mate = b => b.pair && S.buds.find(o => o.pair === b.pair && o !== b);
  const gain = (b, p, k) => { const m = mate(b); if (m && !p.includes(m.n)) return 5; return (m ? 230 : 100) * (k + 1) * (S.rule === 'dopamine' ? E.worth(S, b.type) / 3 : 1) + (b.t < 2 ? 80 : 0); };
  const walk = (p, e, s, k) => {
    if (s > bs) { bs = s; best = [...p]; }
    if (p.length > 11) return;
    const last = p[p.length - 1];
    for (const n of E.neighbors(S, last)) {
      if (p.includes(n) || --budget < 0) continue;
      const left = E.step(S, last, n, e); if (left < 0) continue;
      const b = S.buds.find(b => b.n === n), d = S.dew.includes(n);
      p.push(n); walk(p, left, s + (worth[E.key(last, n)] || 0) + (d ? 3 : 0) + (b ? gain(b, p, k) : 0) + (E.quietAwake(S, n) ? 15 + 25 * S.buds.filter(b => b.t < 3).length : 0), k + (b && (!mate(b) || p.includes(mate(b).n)) ? 1 : 0)); p.pop();
    }
  };
  for (const h of S.hearts) walk([h], E.energyMax(S), 0, 0);
  return best;
}
export function playTurn(S, rand = Math.random, powers = true) {
  if (S.offer) E.takeBoon(S, S.offer[Math.floor(rand() * S.offer.length)]);
  if (powers) { // spend a power only when it opens an extra flower or saves a dying one
    const see = (p, n) => { const C = structuredClone(S); if (p && !E.usePower(C, p, n)) return -1; growAll(C); const r = bestSpark(C); return C.buds.reduce((s, b) => s + (r.includes(b.n) ? (b.t < 2 ? 3 : 1) : 0), 0); };
    const base = see(), dying = S.buds.find(b => b.t < 3 && plan(S, b.n)?.length > 3);
    if (S.powers.sun && see('sun') > base + 1) E.usePower(S, 'sun'); else if (S.powers.seeds && dying && see('seeds', dying.n) > base) E.usePower(S, 'seeds', dying.n);
  }
  growAll(S); S.path = bestSpark(S);
  if (powers) for (const b of S.buds) if (b.t < 2 && !S.path.includes(b.n)) E.usePower(S, 'water', b.n);
  return E.endTurn(S);
}
