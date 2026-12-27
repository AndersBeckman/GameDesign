// Pure game rules: no drawing, no storage, no clock. The whole run is the plain JSON object `S`.
import { FLOWERS, BOONS, TRIALS, ISLES, WEATHER } from './data.js';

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
const sky = (S, id) => S.weather?.includes(id) ? 1 : 0;
/** Four Seasons only: 1 for the first four seasons, then 2, 3... */
export const year = S => S.mode === 'endless' ? 1 + Math.floor(S.stage / 4) : 1;
/** From the third year the heart tires, a little more each year. No garden lasts forever. */
export const tired = S => Math.max(0, year(S) - 2);
/** From the fourth year buds wait less and less. Long chains refund their energy, so time is what ends a strong garden. */
export const hasty = S => Math.max(0, year(S) - 3);
/** How many kinds of weather a season brings: one in the second year, two from the third, three from halfway through it. */
export const weathers = S => S.mode !== 'endless' || S.stage < 4 ? 0 : S.stage < 8 ? 1 : S.stage < 10 ? 2 : 3;

export function newRun(mode, { seed = 1, flowers = ['daisy', 'poppy', 'bluebell'], upgrades = {}, trial = 0, isle = 0, perks = 0, charges = [] } = {}) {
  const land = mode === 'isle' ? ISLES[isle - 1] : null;
  if (mode === 'daily' || mode === 'trials') perks = 0;
  const up = mode === 'endless' || mode === 'zen' || land ? upgrades : {}, u = id => up[id] || 0;
  const tools = mode === 'trials' ? 0 : 1 + u('tools');
  const S = {
    v: 3, streak: 0, nectar: 0, big: mode === 'daily' || !!land, isle, rule: land ? land.rule : '', sunny: false, mode, trial, rng: seed | 0, flowers: land ? land.flowers : flowers, maxCharge: MAX_CHARGE + (perks >= 3 ? 1 : 0), choices: 3 + u('choice'), pond: u('pond'), rerolls: u('look'),
    hearts: [HEART], links: {}, buds: [], stones: [], dew: [], grown: [],
    bloom: 0, score: 0, wilt: 0, lives: 3 + u('petals') + (perks >= 1 ? 1 : 0), turn: 1, season: 0, stage: 0,
    baseEnergy: 8 + u('spark') + (perks >= 4 ? 1 : 0), bonusEnergy: 0, nextEnergy: 0, bonusRoots: perks >= 2 ? 2 : 0, nextRoots: 0,
    powers: { water: tools, sun: tools, seeds: tools }, boons: {}, offer: null,
    added: [], path: [], over: false, won: false, combo: 0, dewDrunk: 0, nid: 1,
  };
  if (mode !== 'trials' && mode !== 'daily') for (const id of charges) S.powers[id]++; // earned by beating par
  if (mode === 'trials') {
    const t = TRIALS[trial];
    S.hearts = [t.heart]; S.stones = [...t.stones]; S.dew = [...t.dew];
    S.buds = t.buds.map(b => makeBud(S, b.n, b.type));
  } else {
    if (S.rule === 'quiet') { S.quiet = [from5(7), from5(9), from5(26), from5(28)]; S.rested = {}; }
    if (S.rule === 'dopamine') S.expect = {};
    if (S.rule === 'prune') { // an overgrown wood: most straight roots, and a few slanted ones
      for (const a of ALL) for (const b of ALL) if (a < b && dist(a, b) === 1 && rnd(S) < (col(a) === col(b) || row(a) === row(b) ? .72 : .16) && !growProblem({ ...S, added: [] }, a, b)) S.links[key(a, b)] = { l: 1, idle: 0 };
    }
    if (perks >= 6) for (const [a, b] of [[HEART, HEART - W], [HEART, HEART + W], [HEART, HEART - 1], [HEART, HEART + 1]]) S.links[key(a, b)] = { l: 2, idle: 0 };
    if (u('gift') || perks >= 7) S.offer = makeOffer(S);
    spawn(S);
  }
  S.path = [S.hearts[0]];
  return S;
}

function makeBud(S, n, type) {
  const d = Math.min(...S.hearts.map(h => dist(h, n))), far = d >= 5 ? 2 : d >= 3 ? 1 : 0;
  // From the second year on, buds grow less patient.
  const slack = S.mode === 'isle' ? ISLES[S.isle - 1].turns : 0;
  const t = Math.max(S.mode === 'endless' && S.stage >= 8 ? 1 : 2, 3 + far + FLOWERS[type].turns + slack + boon(S, 'patience') - sky(S, 'haze') - (S.mode === 'endless' && S.stage >= 3 ? 1 : 0) - (S.mode === 'endless' && S.stage >= 6 ? 1 : 0) - hasty(S));
  return { id: S.nid++, n, type, t, born: S.turn, need: type === 'rose' ? 2 : 1 };
}

export const rootLimit = S => (S.rule === 'prune' ? 1 : 2) + boon(S, 'thumb') + S.bonusRoots;
export const energyMax = S => Math.max(4, S.baseEnergy + boon(S, 'bright') + S.bonusEnergy - 2 * sky(S, 'drought') - tired(S));
export const BLOOM_ENERGY = 1; // each flower a spark opens gives it a little energy to go on
export const dewValue = S => boon(S, 'dew') ? 3 : 2;
export const idleLimit = S => Math.max(1, ({ refractory: 3, prune: 5 }[S.rule] || 2) + boon(S, 'deep') - sky(S, 'frost') - (S.mode === 'endless' && S.stage >= 8 ? 1 : 0)); // the third year is harsh
export const linkCost = (l, S) => { const c = S.rule === 'myelin' ? [0, 4, 2, 0][l.l] : 4 - l.l; return S.sunny ? Math.min(1, c) : c; };
export const QUIET_COST = 2, QUIET_REST = 4;
/** Is this quiet cap awake (Quiet Atoll)? */
export const quietAwake = (S, n) => !!S.quiet?.includes(n) && !(S.rested[n] > S.turn);
/** Has this root just fired, so it must rest (Refractory Shoals)? */
export const isTired = (S, k) => !!S.tired?.includes(k);
/** Lost in the fog (Hippocampus Harbor)? */
export const hidden = (S, b) => S.rule === 'memory' && S.turn > b.born && b.t > 1;
const partner = (S, b) => b.pair ? S.buds.find(o => o.pair === b.pair && o !== b) : null;
/** The buds a spark along `path` would open. */
export const opens = (S, path) => S.buds.filter(b => { if (b.need > 1 || !path.includes(b.n)) return false; const p = partner(S, b); return !p || path.includes(p.n); });
/** What opening this kind pays right now, before combos. */
export const worth = (S, type) => S.rule === 'dopamine' && type !== 'dahlia' ? 4 - (S.expect[type] || 0) : FLOWERS[type].pts;
/** Blooms needed for the next boon. */
export const nextGoal = S => S.mode === 'isle' ? (S.stage + 1) * 8 : seasonGoal(S.stage);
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
export const pickup = (S, n) => (S.dew.includes(n) ? dewValue(S) : 0) + (S.buds.some(b => b.n === n && b.need < 2 && !partner(S, b)) ? BLOOM_ENERGY : 0);
/** Energy after stepping from a to its neighbor b with e in hand, or -1 if the spark can't. */
export function step(S, a, b, e) {
  const k = key(a, b), l = S.links[k];
  if (!l || isTired(S, k)) return -1;
  e -= linkCost(l, S) + (quietAwake(S, b) ? QUIET_COST : 0);
  return e < 0 ? -1 : e + pickup(S, b);
}
/** Energy left after walking a route, or -1 if it runs out on the way (dew and flowers refill on arrival). */
export function energyLeft(S, path) {
  let e = energyMax(S);
  for (let i = 1; i < path.length && e >= 0; i++) e = step(S, path[i - 1], path[i], e);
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
      const left = step(S, last, n, e);
      if (left >= 0 && !p.includes(n)) open.push({ p: [...p, n], e: left });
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
  return connected(S, n) ? (S.tired?.length ? 'Can’t get there: too far, or the roots are still resting.' : 'Not enough energy to get there.') : 'No roots lead there yet.';
}
/** Aim as far towards n as the energy goes, so an out-of-reach bud still gets thicker roots. False if the spark can't leave the heart. */
export function aimToward(S, n) {
  const cost = Object.fromEntries(S.hearts.map(h => [h, 0])), from = {}, todo = new Set(S.hearts);
  while (todo.size) { // cheapest route, whatever it costs
    const u = [...todo].reduce((a, b) => cost[b] < cost[a] ? b : a);
    todo.delete(u); if (u === n) break;
    for (const v of neighbors(S, u)) {
      const k = key(u, v); if (isTired(S, k)) continue;
      const c = cost[u] + linkCost(S.links[k], S) + (quietAwake(S, v) ? QUIET_COST : 0);
      if (!(cost[v] <= c)) { cost[v] = c; from[v] = u; todo.add(v); }
    }
  }
  if (!(n in from)) return false;
  const path = [n]; while (path[0] in from) path.unshift(from[path[0]]);
  while (energyLeft(S, path) < 0) path.pop();
  if (path.length < 2) return false;
  S.path = path; return true;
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
  return ALL.filter(n => inPlay(S, n) && !S.quiet?.includes(n) && !S.hearts.includes(n) && !S.stones.includes(n) && !S.dew.includes(n) && !S.buds.some(b => b.n === n));
}
function budTarget(S) {
  if (S.mode === 'zen') return 2;
  if (S.mode === 'isle') { const g = ISLES[S.isle - 1].goal, p = S[g.stat] / g.n; return S.rule === 'hebb' ? (p < .4 ? 3 : 4) : S.turn < 3 ? 2 : p < .3 ? 3 : p < .7 || S.rule === 'memory' ? 4 : 5; }
  if (S.mode === 'daily') return S.turn < 3 ? 1 : S.turn < 10 ? 2 : 3;
  return (S.turn < 3 ? 1 : S.stage < 1 ? 2 : S.stage < 2 ? 3 : S.stage < 4 ? 4 : S.stage < 6 ? 5 : S.stage < 9 ? 6 : 7) + sky(S, 'rush');
}
function spawn(S) {
  const max = S.mode === 'isle' ? 4 : S.bloom < 3 ? 2 : S.bloom < 8 ? 3 : S.bloom < 21 ? 4 : 5, made = [];
  while (S.buds.length < budTarget(S)) {
    const near = n => Math.min(...S.hearts.map(h => dist(h, n)));
    const spots = free(S).filter(n => near(n) >= 2 && near(n) <= max);
    if (!spots.length) break;
    // The first bud of a run is always a plain daisy.
    const bag = S.nid === 1 ? ['daisy'] : S.flowers.filter(f => !(f === 'starlily' && S.stage < 1)).flatMap(f => Array(FLOWERS[f].weight).fill(f));
    const n = pick(S, spots), b = makeBud(S, n, pick(S, bag));
    S.grown = S.grown.filter(g => g.n !== n);
    S.buds.push(b); made.push(b);
    if (S.rule === 'hebb' && b.type !== 'rose' && !S.buds.some(o => o.pair) && S.buds.length < budTarget(S) + 1) { // one pair at a time, never far apart
      const close = free(S).filter(m => dist(m, n) <= 2 && near(m) >= 1);
      if (close.length) { const o = makeBud(S, pick(S, close), pick(S, bag)); b.pair = o.pair = b.id; b.t = o.t = Math.max(b.t, o.t) + 1; S.grown = S.grown.filter(g => g.n !== o.n); S.buds.push(o); made.push(o); }
    }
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

/** New weather each season from the second year: one kind, then two, then three. Never the same kinds twice running. */
function changeWeather(S) {
  if (S.brambles?.length) S.stones = S.stones.filter(n => !S.brambles.includes(n));
  const last = S.weather || [], pool = Object.keys(WEATHER).filter(w => !last.includes(w)); S.weather = []; S.brambles = [];
  for (let i = weathers(S); i > 0 && pool.length; i--) S.weather.push(pool.splice(Math.floor(rnd(S) * pool.length), 1)[0]);
  if (sky(S, 'bramble')) for (let i = 0; i < 3; i++) { const n = addStone(S); if (n !== null) S.brambles.push(n); }
}

function makeOffer(S, not = []) {
  const ids = Object.keys(BOONS).filter(b => boon(S, b) < BOONS[b].max && !(b === 'mend' && !S.wilt)
    && !(S.rule === 'hebb' && b === 'moth') && !(S.mode === 'zen' && ['mend', 'patience', 'encore', 'moth'].includes(b)));
  if (ids.some(b => !not.includes(b))) for (const b of not) if (ids.includes(b)) ids.splice(ids.indexOf(b), 1);
  const out = [];
  while (out.length < S.choices && ids.length) out.push(ids.splice(Math.floor(rnd(S) * ids.length), 1)[0]);
  return out;
}
/** Second look: swap the boons on offer for ones not shown just now. False if there is nothing else to show. */
export function reroll(S) {
  if (!S.offer || !(S.rerolls > 0)) return false;
  const next = makeOffer(S, S.offer); if (next.every(b => S.offer.includes(b))) return false;
  S.offer = next; S.rerolls--; return true;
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
  if (sky(S, 'gale')) for (const k of Object.keys(S.links).filter(k => !used.includes(k) && !S.added.includes(k)).sort((a, b) => S.links[b].l - S.links[a].l).slice(0, 2)) { ev.thinned.push(k); if (!--S.links[k].l) delete S.links[k]; }
  S.nextEnergy = 0; S.nextRoots = 0;
  let calm = path.some(n => quietAwake(S, n)); // a quiet cap or a Rest aster stops the clock
  ev.quiet = path.filter(n => quietAwake(S, n));
  for (const n of ev.quiet) S.rested[n] = S.turn + 1 + QUIET_REST;
  let chimed = false; // several chimes in one spark count once, or a crowd of them would never wilt
  const open = b => {
    S.buds = S.buds.filter(x => x !== b);
    const mult = ev.blooms.length + 1, pts = (b.type === 'dahlia' ? 1 + Math.floor(rnd(S) * 6) : worth(S, b.type) + (S.weather?.length || 0)) * mult; // braving bad weather pays
    if (S.expect) S.expect[b.type] = Math.min(4, (S.expect[b.type] || 0) + 2);
    S.bloom++; S.score += pts;
    S.grown.push({ n: b.n, type: b.type }); if (S.grown.length > KEEP) S.grown.shift();
    ev.blooms.push({ n: b.n, id: b.id, type: b.type, pts, mult });
    // Forget-me-not borrows the last flower's ability.
    const type = b.type === 'forget' ? S.last || 'daisy' : b.type;
    if (b.type !== 'forget') S.last = b.type;
    if (type === 'iris') for (const k of used) if (S.links[k]) S.links[k].l = 3;
    if (type === 'aster') calm = true;
    if (type === 'hush' && S.buds.length) [...S.buds].sort((a, o) => a.t - o.t)[0].t += 3;
    if (type === 'twin') { const far = S.buds.filter(o => !connected(S, o.n)).sort((a, o) => dist(a.n, b.n) - dist(o.n, b.n))[0]; if (far) raceRoots(S, far.n); }
    if (type === 'plum') for (const k of Object.keys(S.links).filter(k => S.links[k].l === 1 && S.links[k].idle > 0 && !used.includes(k)).slice(0, 5)) { delete S.links[k]; S.nextEnergy++; }
    if (type === 'poppy') S.nextEnergy += 3;
    if (type === 'dandelion') S.nextRoots += 2;
    if (type === 'bluebell' && !chimed) { chimed = true; S.buds.forEach(o => { if (o.t < 6) o.t++; }); }
    if (type === 'lotus') for (const n of neighbors(S, b.n)) S.links[key(n, b.n)].l = 3;
  };
  for (const n of path) {
    if (S.dew.includes(n)) { S.dew = S.dew.filter(d => d !== n); ev.dew.push(n); S.dewDrunk++; }
    const b = S.buds.find(b => b.n === n), p = b && partner(S, b);
    if (p && !path.includes(p.n)) continue; // half of a pair: it waits for the other
    if (p) for (let i = path.indexOf(n); i < path.indexOf(p.n); i++) { const l = S.links[key(path[i], path[i + 1])]; if (l) l.l = 3; } // fired together, wired together
    if (b && --b.need < 1) open(b); else if (b) { b.t++; ev.hits.push({ n, id: b.id }); }
  }
  // A flower every turn builds a streak, and every fourth one earns a charge of the scarcest power.
  S.streak = ev.blooms.length ? S.streak + 1 : 0;
  if (S.streak && S.streak % STREAK === 0 && S.mode !== 'trials') { const p = Object.keys(S.powers).sort((a, b) => S.powers[a] - S.powers[b])[0]; if (S.powers[p] < (S.maxCharge || MAX_CHARGE)) { S.powers[p]++; ev.gift = p; } }
  S.combo = Math.max(S.combo, ev.blooms.length);
  ev.encore = !!boon(S, 'encore') && ev.blooms.length > 1 && !(S.encoreRest > S.turn);
  if (ev.encore) S.encoreRest = S.turn + 3; // it rests for two turns, or time would stand still
  if (boon(S, 'moth') && S.turn % 5 === 0 && S.buds.length) {
    const b = [...S.buds].sort((a, b) => a.t - b.t)[0];
    ev.moth = b.n; open(b);
  }
  if (S.mode !== 'zen' && S.mode !== 'trials' && !ev.encore && !calm) S.buds = S.buds.filter(b => {
    if (--b.t > 0) return true;
    ev.wilts.push({ n: b.n, id: b.id }); S.wilt++;
    return false;
  });
  ev.calm = calm;
  if (S.expect) for (const f in S.expect) if (!ev.blooms.some(b => b.type === f)) S.expect[f] = Math.max(0, S.expect[f] - 1);
  if (S.rule === 'refractory') S.tired = used.filter(k => S.links[k]);
  S.turn++; S.added = []; S.path = [S.hearts[0]];
  S.bonusEnergy = S.nextEnergy; S.bonusRoots = S.nextRoots; S.sunny = false;

  if (S.mode === 'trials') {
    if (!S.buds.length) S.over = S.won = true;
    return ev;
  }
  if (S.mode === 'isle') { const g = ISLES[S.isle - 1].goal; if (S[g.stat] >= g.n) { S.over = S.won = true; return ev; } }
  if ((S.mode === 'endless' || S.mode === 'isle') && S.wilt >= S.lives) { S.over = true; return ev; }
  if (S.mode === 'daily') {
    if (ev.wilts.length) S.score = Math.max(0, S.score - ev.wilts.length);
    if (S.turn > DAILY_TURNS) { S.over = true; return ev; }
  }
  if (S.bloom >= nextGoal(S)) {
    S.stage++; if (S.mode !== 'isle') { S.season = S.stage % 4; ev.season = S.season; }
    for (const p in S.powers) S.powers[p] = Math.min(Math.max(S.maxCharge || MAX_CHARGE, S.powers[p]), S.powers[p] + 1);
    if (!S.big) S.big = ev.grew = true;
    if (S.mode !== 'zen' && S.stones.length < (S.mode === 'isle' ? 2 : 4)) ev.stone = addStone(S);
    if (S.mode === 'endless') changeWeather(S);
    S.offer = makeOffer(S);
    if (!S.offer.length) S.offer = null;
  }
  ev.spawned = spawn(S);
  if (S.dew.length < 2 + (S.pond || 0) && !sky(S, 'drought') && rnd(S) < (boon(S, 'dew') ? .5 : .25) + .1 * (S.pond || 0)) {
    const spots = free(S);
    if (spots.length) { const n = pick(S, spots); S.dew.push(n); S.grown = S.grown.filter(g => g.n !== n); }
  }
  return ev;
}

export const trialStars = (trial, turns) => { const p = TRIALS[trial].par; return turns <= p ? 3 : turns <= p + 1 ? 2 : 1; };
/** Turns under par, or 0. */
export const underPar = (trial, turns) => TRIALS[trial] && turns > 0 ? Math.max(0, TRIALS[trial].par - turns) : 0;
export const daySeed = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayKey = d => String(daySeed(d));
