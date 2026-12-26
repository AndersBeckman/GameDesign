// Pure game rules: no drawing, no storage, no clock. The whole run is the plain JSON object `S`.
import { FLOWERS, BOONS, TRIALS } from './data.js';

export const W = 5, H = 7, N = W * H;
export const col = n => n % W, row = n => Math.floor(n / W);
export const dist = (a, b) => Math.max(Math.abs(col(a) - col(b)), Math.abs(row(a) - row(b)));
export const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
export const DAILY_TURNS = 20;
const ALL = [...Array(N).keys()];

function rnd(S) { // mulberry32, state kept in S so runs can be saved and dailies repeat exactly
  let t = S.rng = (S.rng + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const boon = (S, id) => S.boons[id] || 0;

export function newRun(mode, { seed = 1, flowers = ['daisy', 'poppy', 'bluebell'], upgrades = {}, trial = 0 } = {}) {
  const up = mode === 'endless' || mode === 'zen' ? upgrades : {}, u = id => up[id] || 0;
  const tools = mode === 'trials' ? 0 : 1 + u('tools');
  const S = {
    v: 1, mode, trial, rng: seed | 0, flowers, choices: 3 + u('choice'),
    hearts: [22], links: {}, buds: [], stones: [], dew: [], grown: [],
    bloom: 0, score: 0, wilt: 0, lives: 3 + u('petals'), turn: 1, season: 0, stage: 0,
    baseEnergy: 8 + u('spark'), bonusEnergy: 0, nextEnergy: 0, bonusRoots: 0, nextRoots: 0,
    powers: { water: tools, sun: tools, seeds: tools }, boons: {}, offer: null,
    added: [], path: [], over: false, won: false, combo: 0, dewDrunk: 0, nid: 1,
  };
  if (mode === 'trials') {
    const t = TRIALS[trial];
    S.hearts = [t.heart]; S.stones = [...t.stones]; S.dew = [...t.dew];
    S.buds = t.buds.map(b => makeBud(S, b.n, b.type));
  } else {
    if (u('gift')) S.offer = makeOffer(S);
    spawn(S);
  }
  S.path = [S.hearts[0]];
  return S;
}

function makeBud(S, n, type) {
  const far = Math.min(...S.hearts.map(h => dist(h, n))) >= 3 ? 1 : 0;
  // From the second year on, buds grow less patient.
  const t = Math.max(2, 3 + far + FLOWERS[type].turns + boon(S, 'patience') - (S.mode === 'endless' && S.stage >= 7 ? 1 : 0) - (S.mode === 'endless' && S.stage >= 11 ? 1 : 0));
  return { id: S.nid++, n, type, t, need: type === 'rose' ? 2 : 1 };
}

export const rootLimit = S => 2 + boon(S, 'thumb') + S.bonusRoots;
export const energyMax = S => S.baseEnergy + boon(S, 'bright') + S.bonusEnergy;
export const dewValue = S => boon(S, 'dew') ? 3 : 2;
export const idleLimit = S => 2 + boon(S, 'deep');
export const linkCost = l => 4 - l.l;
export const seasonGoal = stage => [5, 12, 21, 32, 45, 60][stage] ?? 60 + (stage - 5) * 18;
const newLevel = S => boon(S, 'fertile') ? 2 : 1;

function crosses(S, a, b) {
  if (boon(S, 'weave') || col(a) === col(b) || row(a) === row(b)) return false;
  return !!S.links[key(row(a) * W + col(b), row(b) * W + col(a))];
}

/** Why a root cannot be grown between a and b, or '' when it can. */
export function growProblem(S, a, b) {
  if (dist(a, b) !== 1) return 'Roots only reach neighbors.';
  if (S.links[key(a, b)]) return 'Already joined.';
  if (S.stones.includes(a) || S.stones.includes(b)) return 'Roots can’t grow through stone.';
  if (crosses(S, a, b)) return 'Roots can’t cross.';
  if (S.added.length >= rootLimit(S)) return 'No more roots this turn.';
  return '';
}
export function grow(S, a, b) {
  const p = growProblem(S, a, b);
  if (p) return p;
  S.links[key(a, b)] = { l: newLevel(S), idle: 0 };
  S.added.push(key(a, b));
  return '';
}
export function ungrow(S, k = S.added[S.added.length - 1]) {
  if (!S.added.includes(k)) return false;
  delete S.links[k];
  S.added = S.added.filter(x => x !== k);
  // Keep the part of the spark route that is still connected.
  const cut = S.path.findIndex((n, i) => i && key(S.path[i - 1], n) === k);
  if (cut > 0) S.path.length = cut;
  while (energyLeft(S, S.path) < 0) S.path.pop();
  return true;
}

/** Energy left after walking a route, or -1 if it runs out on the way (dew refills on arrival). */
export function energyLeft(S, path) {
  let e = energyMax(S);
  for (let i = 1; i < path.length; i++) {
    const l = S.links[key(path[i - 1], path[i])];
    if (!l || (e -= linkCost(l)) < 0) return -1;
    if (S.dew.includes(path[i])) e += dewValue(S);
  }
  return e;
}

export function neighbors(S, n) {
  const out = [];
  for (let r = -1; r < 2; r++) for (let c = -1; c < 2; c++) {
    const x = col(n) + c, y = row(n) + r;
    if ((r || c) && x >= 0 && x < W && y >= 0 && y < H && S.links[key(n, y * W + x)]) out.push(y * W + x);
  }
  return out;
}

/** Best route that extends `from` to `target`: the one that arrives with the most energy. */
export function routeTo(S, from, target) {
  let best = null, bestE = -1;
  const walk = p => {
    const e = energyLeft(S, p), last = p[p.length - 1];
    if (e < 0) return;
    if (last === target) { if (e > bestE) { bestE = e; best = [...p]; } return; }
    for (const n of neighbors(S, last)) if (!p.includes(n)) { p.push(n); walk(p); p.pop(); }
  };
  walk([...from]);
  return best;
}

/** Tap in spark mode. Extends, trims or re-aims the route. Returns a problem or ''. */
export function trace(S, n) {
  const at = S.path.indexOf(n);
  if (at >= 0) { S.path.length = at + 1; return ''; }
  if (S.hearts.includes(n)) { S.path = [n]; return ''; }
  let best = routeTo(S, S.path, n);
  if (!best) for (const h of S.hearts) { // the current route can't get there, so try a fresh one
    const p = routeTo(S, [h], n);
    if (p && (!best || energyLeft(S, p) > energyLeft(S, best))) best = p;
  }
  if (best) { S.path = best; return ''; }
  return connected(S, n) ? 'Not enough energy to get there.' : 'No roots lead there yet.';
}
function connected(S, target) {
  const seen = new Set(S.hearts), q = [...S.hearts];
  while (q.length) for (const n of neighbors(S, q.pop())) if (!seen.has(n)) { seen.add(n); q.push(n); }
  return seen.has(target);
}

export function usePower(S, id, n) {
  if (!S.powers[id] || S.over) return false;
  if (id === 'water') {
    const b = S.buds.find(b => b.n === n);
    if (!b) return false;
    b.t += 2;
  } else if (id === 'sun') S.bonusEnergy += 4;
  else S.bonusRoots += 2;
  S.powers[id]--;
  return true;
}

function free(S) {
  return ALL.filter(n => !S.hearts.includes(n) && !S.stones.includes(n) && !S.dew.includes(n) && !S.buds.some(b => b.n === n));
}
function budTarget(S) {
  if (S.mode === 'zen') return 2;
  if (S.mode === 'daily') return S.turn < 3 ? 1 : S.turn < 10 ? 2 : 3;
  return S.turn < 4 ? 1 : S.stage < 2 ? 2 : S.stage < 5 ? 3 : S.stage < 8 ? 4 : S.stage < 11 ? 5 : 6 + Math.floor((S.stage - 11) / 4);
}
function spawn(S) {
  const max = S.bloom < 3 ? 2 : S.bloom < 8 ? 3 : 4, made = [];
  while (S.buds.length < budTarget(S)) {
    const near = n => Math.min(...S.hearts.map(h => dist(h, n)));
    const spots = free(S).filter(n => near(n) >= 2 && near(n) <= max);
    if (!spots.length) break;
    // The first bud of a run is always a plain daisy.
    const bag = S.nid === 1 ? ['daisy'] : S.flowers.filter(f => !(f === 'starlily' && S.stage < 1)).flatMap(f => Array(FLOWERS[f].weight).fill(f));
    const n = pick(S, spots), b = makeBud(S, n, pick(S, bag));
    S.grown = S.grown.filter(g => g.n !== n);
    S.buds.push(b); made.push(b);
  }
  return made;
}

function addStone(S) {
  const ok = free(S).filter(n => S.hearts.every(h => dist(h, n) > 1) && !ALL.some(m => S.links[key(m, n)])
    && !ALL.some(m => S.stones.includes(m) && dist(m, n) === 1)); // never adjacent, so nothing gets walled in
  if (!ok.length) return null;
  const n = pick(S, ok);
  S.stones.push(n); S.grown = S.grown.filter(g => g.n !== n);
  return n;
}

function makeOffer(S) {
  const ids = Object.keys(BOONS).filter(b => boon(S, b) < BOONS[b].max && !(b === 'mend' && !S.wilt)
    && !(S.mode === 'zen' && ['mend', 'patience', 'encore', 'moth'].includes(b)));
  const out = [];
  while (out.length < S.choices && ids.length) out.push(ids.splice(Math.floor(rnd(S) * ids.length), 1)[0]);
  return out;
}
export function takeBoon(S, id) {
  if (!S.offer?.includes(id)) return false;
  S.offer = null;
  S.boons[id] = boon(S, id) + 1;
  if (id === 'mend') S.wilt = Math.max(0, S.wilt - 1);
  if (id === 'sister') {
    const c = free(S).filter(n => dist(n, S.hearts[0]) >= 3);
    const h = pick(S, c.length ? c : free(S));
    S.hearts.push(h); S.grown = S.grown.filter(g => g.n !== h);
  }
  return true;
}

/** Fire the traced route and end the turn. Returns the events to animate, in order. */
export function endTurn(S) {
  if (S.over || S.offer) return null;
  const path = [...S.path], ev = { path, blooms: [], hits: [], dew: [], wilts: [], spawned: [], thinned: [], moth: null, season: null, stone: null, encore: false };
  const used = path.slice(1).map((n, i) => key(path[i], n));
  for (const k in S.links) {
    const e = S.links[k];
    if (used.includes(k)) { e.l = Math.min(3, e.l + 1); e.idle = 0; }
    else if (S.added.includes(k)) e.idle = 0;
    else if (++e.idle >= idleLimit(S)) { e.idle = 0; ev.thinned.push(k); if (!--e.l) delete S.links[k]; }
  }
  S.nextEnergy = 0; S.nextRoots = 0;
  const open = b => {
    S.buds = S.buds.filter(x => x !== b);
    const mult = ev.blooms.length + 1, pts = FLOWERS[b.type].pts * mult;
    S.bloom++; S.score += pts;
    S.grown.push({ n: b.n, type: b.type });
    ev.blooms.push({ n: b.n, id: b.id, type: b.type, pts, mult });
    if (b.type === 'poppy') S.nextEnergy += 3;
    if (b.type === 'dandelion') S.nextRoots += 2;
    if (b.type === 'bluebell') S.buds.forEach(o => o.t++);
    if (b.type === 'lotus') for (const n of neighbors(S, b.n)) S.links[key(n, b.n)].l = 3;
  };
  for (const n of path) {
    if (S.dew.includes(n)) { S.dew = S.dew.filter(d => d !== n); ev.dew.push(n); S.dewDrunk++; }
    const b = S.buds.find(b => b.n === n);
    if (b && --b.need < 1) open(b); else if (b) { b.t++; ev.hits.push({ n, id: b.id }); }
  }
  S.combo = Math.max(S.combo, ev.blooms.length);
  ev.encore = !!boon(S, 'encore') && ev.blooms.length > 1;
  if (boon(S, 'moth') && S.turn % 5 === 0 && S.buds.length) {
    const b = [...S.buds].sort((a, b) => a.t - b.t)[0];
    ev.moth = b.n; open(b);
  }
  if (S.mode !== 'zen' && S.mode !== 'trials' && !ev.encore) S.buds = S.buds.filter(b => {
    if (--b.t > 0) return true;
    ev.wilts.push({ n: b.n, id: b.id }); S.wilt++;
    return false;
  });
  S.turn++; S.added = []; S.path = [S.hearts[0]];
  S.bonusEnergy = S.nextEnergy; S.bonusRoots = S.nextRoots;

  if (S.mode === 'trials') {
    if (!S.buds.length) S.over = S.won = true;
    return ev;
  }
  if (S.mode === 'endless' && S.wilt >= S.lives) { S.over = true; return ev; }
  if (S.mode === 'daily') {
    if (ev.wilts.length) S.score = Math.max(0, S.score - ev.wilts.length);
    if (S.turn > DAILY_TURNS) { S.over = true; return ev; }
  }
  if (S.bloom >= seasonGoal(S.stage)) {
    S.stage++; S.season = S.stage % 4; ev.season = S.season;
    for (const p in S.powers) S.powers[p]++;
    if (S.mode !== 'zen' && S.stones.length < 5) ev.stone = addStone(S);
    S.offer = makeOffer(S);
    if (!S.offer.length) S.offer = null;
  }
  ev.spawned = spawn(S);
  if (S.dew.length < 2 && rnd(S) < (boon(S, 'dew') ? .5 : .25)) {
    const spots = free(S);
    if (spots.length) { const n = pick(S, spots); S.dew.push(n); S.grown = S.grown.filter(g => g.n !== n); }
  }
  return ev;
}

export const trialStars = (trial, turns) => { const p = TRIALS[trial].par; return turns <= p ? 3 : turns <= p + 1 ? 2 : 1; };
export const daySeed = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayKey = d => String(daySeed(d));
