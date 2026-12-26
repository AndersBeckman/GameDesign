// A sensible (not perfect) player, used to balance the game.
import * as E from '../js/engine.js';
import { FLOWERS } from '../js/data.js';
export function plan(S, target, growCost = 1) {
  const D = Array(E.N).fill(99), P = [], q = new Set(D.keys());
  for (const h of S.hearts) D[h] = 0;
  while (q.size) {
    let u = -1; for (const x of q) if (u < 0 || D[x] < D[u]) u = x;
    q.delete(u); if (D[u] > 98) break;
    for (let v = 0; v < E.N; v++) if (E.dist(u, v) === 1) {
      const l = S.links[E.key(u, v)];
      if (!l) { const p = E.growProblem(S, u, v); if (p && !p.startsWith('No more')) continue; }
      const c = l ? 4 - l.l : 3 + growCost;
      if (D[u] + c < D[v]) { D[v] = D[u] + c; P[v] = u; }
    }
  }
  if (D[target] > 98) return null;
  const p = [target]; while (!S.hearts.includes(p[0])) p.unshift(P[p[0]]);
  return p;
}
export function playTurn(S, rand = Math.random) {
  if (S.offer) E.takeBoon(S, S.offer[Math.floor(rand() * S.offer.length)]);
  const order = [...S.buds].sort((a, b) => a.t - b.t || FLOWERS[b.type].pts - FLOWERS[a.type].pts);
  for (const b of order) { const p = plan(S, b.n); if (p) for (let i = 1; i < p.length; i++) E.grow(S, p[i - 1], p[i]); }
  // consider every affordable route
  let best = [S.hearts[0]], bs = -1;
  const walk = p => {
    if (E.energyLeft(S, p) < 0) return;
    let s = 0, k = 0;
    for (const n of p) { const b = S.buds.find(b => b.n === n); if (b) s += 100 * ++k + (b.t < 2 ? 80 : 0); if (S.dew.includes(n)) s += 3; }
    for (const b of order) { const q = plan(S, b.n) || []; for (let i = 1; i < q.length; i++) for (let j = 1; j < p.length; j++) if (E.key(q[i - 1], q[i]) === E.key(p[j - 1], p[j])) s += 4 - S.links[E.key(p[j - 1], p[j])].l; }
    if (s > bs) { bs = s; best = [...p]; }
    if (p.length < 9) for (const n of E.neighbors(S, p[p.length - 1])) if (!p.includes(n)) { p.push(n); walk(p); p.pop(); }
  };
  for (const h of S.hearts) walk([h]);
  S.path = best;
  return E.endTurn(S);
}
