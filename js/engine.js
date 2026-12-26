// Pure game rules: no drawing, no storage, no clock. The whole run is the plain JSON object `S`.
import { FLOWERS, BOONS, TRIALS } from './data.js';

// The grid is 7x9. A garden starts on the inner 5x7; S.big opens a row at each end (5x9), so it grows without getting wider.
export const W = 7, H = 9, N = W * H, HEART = 38;
export const col = n => n % W, row = n => Math.floor(n / W);
export const dist = (a, b) => Math.max(Math.abs(col(a) - col(b)), Math.abs(row(a) - row(b)));
export const key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
export const DAILY_TURNS = 20, KEEP = 10, STREAK = 4, MAX_CHARGE = 3; // KEEP: how many opened flowers stay on the board
const ALL = [...Array(N).keys()];
export const inPlay = (S, n) => col(n) > 0 && col(n) < W - 1 && (S.big || (row(n) > 0 && row(n) < H - 1));
/** Index on the old 5x7 grid -> index on this one. */
export const from5 = n => (Math.floor(n / 5) + 1) * W + n % 5 + 1;
/** Bring a run saved by the first version onto the new grid. */
export function migrate(S) {
  if (S?.v === 1) S = fromV1(S);
  if (S?.v === 2) S = fromV2(S);
  return S;
}
/** Version 2 gardens were 7 wide: whatever stood on the outer columns is cleared away, at no cost to the player. */
function fromV2(S) {
  const ok = n => col(n) > 0 && col(n) < W - 1, on = a => a.filter(o => ok(o.n)), links = Object.fromEntries(Object.entries(S.links).filter(([k]) => k.split('-').every(n => ok(+n))));
  const T = { ...S, v: 3, streak: 0, nectar: 0, hearts: S.hearts.filter(ok), stones: S.stones.filter(ok).slice(0, 4), dew: S.dew.filter(ok), buds: on(S.buds), grown: on(S.grown).slice(-KEEP), links, added: S.added.filter(k => links[k]), path: [HEART] };
  if (!T.buds.length && !T.over) spawn(T);
  return T;
}
function fromV1(S) {
  const k5 = k => key(...k.split('-').map(n => from5(+n))), on = a => a.map(o => ({ ...o, n: from5(o.n) }));
  return { ...S, v: 2, big: false, sunny: false, hearts: S.hearts.map(from5), stones: S.stones.map(from5), dew: S.dew.map(from5), path: S.path.map(from5), added: S.added.map(k5),
    buds: on(S.buds), grown: on(S.grown), links: Object.fromEntries(Object.entries(S.links).map(([k, l]) => [k5(k), l])) };
}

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
    v: 3, streak: 0, nectar: 0, big: mode === 'daily', sunny: false, mode, trial, rng: seed | 0, flowers, choices: 3 + u('choice'),
    hearts: [HEART], links: {}, buds: [], stones: [], dew: [], grown: [],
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
  const d = Math.min(...S.hearts.map(h => dist(h, n))), far = d >= 5 ? 2 : d >= 3 ? 1 : 0;
  // From the second year on, buds grow less patient.
  const t = Math.max(S.mode === 'endless' && S.stage >= 9 ? 1 : 2, 3 + far + FLOWERS[type].turns + boon(S, 'patience') - (S.mode === 'endless' && S.stage >= 3 ? 1 : 0) - (S.mode === 'endless' && S.stage >= 6 ? 1 : 0));
  return { id: S.nid++, n, type, t, need: type === 'rose' ? 2 : 1 };
}

export const rootLimit = S => 2 + boon(S, 'thumb') + S.bonusRoots;
export const energyMax = S => S.baseEnergy + boon(S, 'bright') + S.bonusEnergy;
export const BLOOM_ENERGY = 1; // each flower a spark opens gives it a little energy to go on
export const dewValue = S => boon(S, 'dew') ? 3 : 2;
export const idleLimit = S => Math.max(1, 2 + boon(S, 'deep') - (S.mode === 'endless' && S.stage >= 8 ? 1 : 0)); // the third year is harsh
export const linkCost = (l, S) => S.sunny ? 1 : 4 - l.l;
export const seasonGoal = stage => [5, 12, 21, 32, 45, 60][stage] ?? 60 + (stage - 5) * 18;
const newLevel = S => boon(S, 'fertile') ? 2 : 1;

function crosses(S, a, b) {
  if (boon(S, 'weave') || col(a) === col(b) || row(a) === row(b)) return false;
  return !!S.links[key(row(a) * W + col(b), row(b) * W + col(a))];
}

/** Why a root cannot be grown between a and b, or '' when it can. */
export function growProblem(S, a, b) {
  if (dist(a, b) !== 1) return 'Roots only reach neighbors.';
  if (!inPlay(S, a) || !inPlay(S, b)) return 'That part of the garden is still asleep.';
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

/** Energy a spark picks up on reaching n. */
export const pickup = (S, n) => (S.dew.includes(n) ? dewValue(S) : 0) + (S.buds.some(b => b.n === n && b.need < 2) ? BLOOM_ENERGY : 0);
/** Energy left after walking a route, or -1 if it runs out on the way (dew and flowers refill on arrival). */
export function energyLeft(S, path) {
  let e = energyMax(S);
  for (let i = 1; i < path.length; i++) {
    const l = S.links[key(path[i - 1], path[i])];
    if (!l || (e -= linkCost(l, S)) < 0) return -1;
    e += pickup(S, path[i]);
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

/** Best route that extends `from` to `target`: the one that arrives with the most energy (dew aside). */
export function routeTo(S, from, target) {
  // Best-first search. A place is only revisited when different dew and flowers were passed on the way.
  const open = [{ p: [...from], e: energyLeft(S, from) }], seen = new Set();
  if (open[0].e < 0) return null;
  while (open.length) {
    let i = 0; for (let j = 1; j < open.length; j++) if (open[j].e > open[i].e) i = j;
    const { p, e } = open.splice(i, 1)[0], last = p[p.length - 1];
    if (last === target) return p;
    const id = last + ':' + p.filter(d => pickup(S, d));
    if (seen.has(id)) continue;
    seen.add(id);
    for (const n of neighbors(S, last)) {
      const left = e - linkCost(S.links[key(last, n)], S);
      if (left >= 0 && !p.includes(n)) open.push({ p: [...p, n], e: left + pickup(S, n) });
    }
  }
  return null;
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
    b.t += 3;
  } else if (id === 'sun') { if (S.sunny) return false; S.sunny = true; }
  else if (!raceRoots(S, n)) return false;
  S.powers[id]--;
  return true;
}

/** Seed packet: roots run all the way from the heart's network to a bud, however far. */
function raceRoots(S, n) {
  if (!S.buds.some(b => b.n === n) || connected(S, n)) return false;
  const from = {}, q = [], limit = S.added; S.added = []; // the packet ignores this turn's root limit
  for (const m of ALL) if (connected(S, m)) { from[m] = m; q.push(m); }
  for (let i = 0; i < q.length && !(n in from); i++) for (const m of ALL) if (!(m in from) && dist(q[i], m) === 1 && !growProblem(S, q[i], m)) { from[m] = q[i]; q.push(m); }
  S.added = limit;
  if (!(n in from)) return false;
  for (let m = n; from[m] !== m; m = from[m]) S.links[key(m, from[m])] = { l: 2, idle: 0 };
  return true;
}

function free(S) {
  return ALL.filter(n => inPlay(S, n) && !S.hearts.includes(n) && !S.stones.includes(n) && !S.dew.includes(n) && !S.buds.some(b => b.n === n));
}
function budTarget(S) {
  if (S.mode === 'zen') return 2;
  if (S.mode === 'daily') return S.turn < 3 ? 1 : S.turn < 10 ? 2 : 3;
  return S.turn < 3 ? 1 : S.stage < 1 ? 2 : S.stage < 2 ? 3 : S.stage < 4 ? 4 : S.stage < 6 ? 5 : S.stage < 9 ? 6 : 7;
}
function spawn(S) {
  const max = S.bloom < 3 ? 2 : S.bloom < 8 ? 3 : S.bloom < 21 ? 4 : 5, made = [];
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
  const path = [...S.path], ev = { path, blooms: [], hits: [], dew: [], wilts: [], spawned: [], thinned: [], moth: null, season: null, stone: null, encore: false, grew: false, gift: null };
  const used = path.slice(1).map((n, i) => key(path[i], n));
  for (const k in S.links) {
    const e = S.links[k];
    if (used.includes(k)) { e.l = Math.min(3, e.l + 1); e.idle = 0; }
    else if (S.added.includes(k)) e.idle = 0;
    else if (++e.idle >= idleLimit(S)) { e.idle = 0; ev.thinned.push(k); if (!--e.l) delete S.links[k]; }
  }
  S.nextEnergy = 0; S.nextRoots = 0;
  let chimed = false; // several chimes in one spark count once, or a crowd of them would never wilt
  const open = b => {
    S.buds = S.buds.filter(x => x !== b);
    const mult = ev.blooms.length + 1, pts = FLOWERS[b.type].pts * mult;
    S.bloom++; S.score += pts;
    S.grown.push({ n: b.n, type: b.type }); if (S.grown.length > KEEP) S.grown.shift();
    ev.blooms.push({ n: b.n, id: b.id, type: b.type, pts, mult });
    if (b.type === 'poppy') S.nextEnergy += 3;
    if (b.type === 'dandelion') S.nextRoots += 2;
    if (b.type === 'bluebell' && !chimed) { chimed = true; S.buds.forEach(o => { if (o.t < 6) o.t++; }); }
    if (b.type === 'lotus') for (const n of neighbors(S, b.n)) S.links[key(n, b.n)].l = 3;
  };
  for (const n of path) {
    if (S.dew.includes(n)) { S.dew = S.dew.filter(d => d !== n); ev.dew.push(n); S.dewDrunk++; }
    const b = S.buds.find(b => b.n === n);
    if (b && --b.need < 1) open(b); else if (b) { b.t++; ev.hits.push({ n, id: b.id }); }
  }
  // A flower every turn builds a streak, and every fourth one earns a charge of the scarcest power.
  S.streak = ev.blooms.length ? S.streak + 1 : 0;
  if (S.streak && S.streak % STREAK === 0 && S.mode !== 'trials') { const p = Object.keys(S.powers).sort((a, b) => S.powers[a] - S.powers[b])[0]; if (S.powers[p] < MAX_CHARGE) { S.powers[p]++; ev.gift = p; } }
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
  S.bonusEnergy = S.nextEnergy; S.bonusRoots = S.nextRoots; S.sunny = false;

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
    for (const p in S.powers) S.powers[p] = Math.min(Math.max(MAX_CHARGE, S.powers[p]), S.powers[p] + 1);
    if (!S.big) S.big = ev.grew = true;
    if (S.mode !== 'zen' && S.stones.length < 4) ev.stone = addStone(S);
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
