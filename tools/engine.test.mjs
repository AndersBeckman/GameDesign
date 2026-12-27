import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../js/engine.js'; import { BOONS, COMMON, ISLES, FLOWERS, TRIALS, FIRST_SET } from '../js/data.js'; import { playTurn, plan } from './bot.mjs';
const o = E.from5, K = (a, b) => E.key(o(a), o(b));
const run = (o = {}, m = 'zen') => { const S = E.newRun(m, o); S.buds = []; S.dew = []; return S; };
const bud = (S, n, type, t = 3) => { const b = { id: S.nid++, n, type, t, need: type === 'rose' ? 2 : 1 }; S.buds.push(b); return b; };

test('roots: adjacency, limit, crossing, undo', () => {
  const S = run();
  assert.equal(E.grow(S, o(22), o(17)), ''); assert.match(E.grow(S, o(22), o(17)), /Already/); assert.match(E.grow(S, o(22), o(12)), /neighbors/);
  assert.equal(E.grow(S, o(16), o(22)), ''); assert.match(E.grow(S, o(22), o(23)), /No more/);
  assert.ok(E.ungrow(S)); assert.equal(E.growProblem(S, o(17), o(21)), ''); E.grow(S, o(17), o(21)); E.ungrow(S);
  E.grow(S, o(16), o(22)); assert.match(E.growProblem(S, o(17), o(21)), /cross/); S.boons.weave = 1; S.added = []; assert.equal(E.growProblem(S, o(17), o(21)), '');
});
test('undoing a root trims the route that used it', () => {
  const S = run(); E.grow(S, o(22), o(17)); E.grow(S, o(17), o(12)); assert.equal(E.trace(S, o(12)), ''); assert.deepEqual(S.path, [22, 17, 12].map(o));
  E.ungrow(S); assert.deepEqual(S.path, [22, 17].map(o));
});
test('crossing thickens, idling thins', () => {
  const S = run(); E.grow(S, o(22), o(17)); E.trace(S, o(17)); E.endTurn(S); assert.equal(S.links[K(17, 22)].l, 2);
  E.endTurn(S); E.endTurn(S); assert.equal(S.links[K(17, 22)].l, 1); E.endTurn(S); E.endTurn(S); assert.equal(S.links[K(17, 22)], undefined);
});
test('out of reach: the spark goes part of the way', () => {
  const S = run(); S.links = { [K(17, 22)]: { l: 1, idle: 0 }, [K(12, 17)]: { l: 1, idle: 0 }, [K(7, 12)]: { l: 1, idle: 0 } };
  assert.equal(E.aimToward(S, o(7)), true); assert.deepEqual(S.path, [22, 17, 12].map(o)); assert.equal(E.aimToward(S, o(0)), false); assert.deepEqual(S.path, [22, 17, 12].map(o));
});
test('every trial ends for a player who only drags towards one bud at a time', () => {
  for (const [trial] of TRIALS.entries()) for (const pick of [0, -1]) {
    const S = E.newRun('trials', { trial });
    while (!S.over && S.turn < 40) {
      const n = S.buds.at(pick).n, p = plan(S, n);
      for (let i = 1; i < p.length; i++) E.grow(S, p[i - 1], p[i]);
      const end = p.findLast((m, i) => !i || p.slice(1, i + 1).every((x, j) => S.links[E.key(p[j], x)]));
      if (E.trace(S, end)) E.aimToward(S, end);
      E.endTurn(S);
    }
    assert.ok(S.won, TRIALS[trial].name);
  }
});
test('energy, dew refill', () => {
  const S = run(); S.links = { [K(17, 22)]: { l: 1, idle: 0 }, [K(12, 17)]: { l: 1, idle: 0 }, [K(7, 12)]: { l: 1, idle: 0 } };
  assert.match(E.trace(S, o(7)), /energy/); S.dew = [o(17)]; assert.equal(E.trace(S, o(7)), ''); assert.equal(E.energyLeft(S, S.path), 1);
});
test('flower abilities and combo', () => {
  const S = run(); for (const k of [K(17, 22), K(12, 17), K(7, 12)]) S.links[k] = { l: 3, idle: 0 }; S.links[K(7, 8)] = { l: 1, idle: 0 };
  bud(S, o(17), 'poppy'); bud(S, o(12), 'dandelion'); bud(S, o(7), 'lotus'); const r = bud(S, o(0), 'rose');
  E.trace(S, o(7)); const ev = E.endTurn(S); assert.deepEqual(ev.blooms.map(b => b.pts), [1, 2, 6]);
  assert.equal(E.energyMax(S), 11); assert.equal(E.rootLimit(S), 4); assert.equal(S.links[K(7, 8)].l, 3); assert.equal(r.need, 2);
  E.endTurn(S); assert.equal(E.energyMax(S), 8); assert.equal(E.rootLimit(S), 2);
});
test('wilting ends an endless run; zen never wilts', () => {
  const S = E.newRun('endless', { seed: 3 }); while (!S.over) E.endTurn(S); assert.equal(S.wilt >= 3, true);
  const Z = E.newRun('zen', { seed: 3 }); for (let i = 0; i < 50; i++) E.endTurn(Z); assert.equal(Z.wilt, 0); assert.equal(Z.over, false);
});
test('daily repeats exactly and lasts 20 turns', () => {
  const go = () => { const S = E.newRun('daily', { seed: 20260101, flowers: COMMON }); let x = 7; while (!S.over) playTurn(S, () => (x = x * 16807 % 2147483647) / 2147483647); return S; };
  const a = go(), b = go(); assert.deepEqual(a, b); assert.equal(a.turn, 21);
});
test('fuzz: random runs stay valid, survive save/load, and never overlap pieces', () => {
  for (let g = 0; g < 12; g++) {
    let S = E.newRun('endless', { seed: g, flowers: COMMON, upgrades: { gift: 1 } });
    while (!S.over && S.turn < 60) {
      S = JSON.parse(JSON.stringify(S)); playTurn(S);
      const at = [...S.hearts, ...S.stones, ...S.dew, ...S.buds.map(b => b.n)]; assert.equal(new Set(at).size, at.length);
      for (const [id, v] of Object.entries(S.boons)) assert.ok(v <= BOONS[id].max);
      for (const e of Object.values(S.links)) assert.ok(e.l >= 1 && e.l <= 3);
    }
  }
});
test('trial data: 24 boards, 3 stars at par', () => { assert.equal(TRIALS.length, 24); assert.equal(FIRST_SET, 12); TRIALS.forEach((t, i) => { assert.ok(t.par > 0 && t.buds.length); assert.equal(E.trialStars(i, t.par), 3); }); });

test('powers: water, sunbeam, seed packet', () => {
  const S = run(); S.powers = { water: 1, sun: 2, seeds: 2 }; const b = bud(S, o(0), 'daisy');
  assert.ok(E.usePower(S, 'water', b.n)); assert.equal(b.t, 6);
  assert.ok(E.usePower(S, 'seeds', b.n)); assert.equal(Object.keys(S.links).length, 4); assert.equal(E.rootLimit(S) - S.added.length, 2);
  assert.equal(E.usePower(S, 'seeds', b.n), false, 'no charge wasted on a joined bud'); assert.equal(S.powers.seeds, 1);
  assert.equal(E.energyLeft(S, E.routeTo(S, [E.HEART], b.n)), E.BLOOM_ENERGY); assert.ok(E.usePower(S, 'sun')); assert.equal(E.usePower(S, 'sun'), false);
  assert.equal(E.energyLeft(S, E.routeTo(S, [E.HEART], b.n)), 4 + E.BLOOM_ENERGY); E.endTurn(S); assert.equal(S.sunny, false);
});
test('the garden grows with the first season, and nothing uses the ring before that', () => {
  const S = E.newRun('endless', { seed: 4 }), ring = n => [0, 8].includes(E.row(n));
  assert.match(E.growProblem(S, 10, 3), /asleep/);
  while (!S.big && !S.over) { assert.ok(!S.buds.some(b => ring(b.n))); const ev = playTurn(S, () => .5); if (S.big) assert.ok(ev.grew); }
  assert.ok(S.big && S.stage === 1); assert.equal(E.growProblem(S, 10, 3), ''); assert.match(E.growProblem(S, 8, 7), /asleep/);
});
test('runs saved by the first version still load', () => {
  const old = { v: 1, mode: 'endless', hearts: [22], stones: [0], dew: [34], path: [22, 17], added: ['17-22'], buds: [{ id: 1, n: 12, type: 'daisy', t: 3, need: 1 }], grown: [], links: { '17-22': { l: 1, idle: 0 } } }, S = E.migrate(old);
  assert.deepEqual([S.hearts[0], S.stones[0], S.dew[0], S.buds[0].n, S.added[0]], [38, 8, 54, 24, '31-38']); assert.ok(S.links['31-38']); assert.equal(E.migrate(S), S);
});

test('an opened flower refunds energy, so sparks can chain; a half-open rose does not', () => {
  const S = run(); for (const k of [K(17, 22), K(12, 17), K(7, 12)]) S.links[k] = { l: 1, idle: 0 };
  assert.match(E.trace(S, o(7)), /energy/); bud(S, o(17), 'rose'); assert.match(E.trace(S, o(7)), /energy/);
  S.buds = []; bud(S, o(17), 'daisy'); assert.equal(E.trace(S, o(7)), ''); assert.equal(E.energyLeft(S, S.path), E.BLOOM_ENERGY - 1);
});
test('four blooming turns in a row earn a charge of the scarcest power', () => {
  const S = run(); S.powers = { water: 2, sun: 0, seeds: 1 }; S.links[K(17, 22)] = { l: 3, idle: 0 };
  for (let i = 1; i <= E.STREAK; i++) { S.buds = []; bud(S, o(17), 'daisy'); S.offer = null; S.stage = 9; E.trace(S, o(17)); const ev = E.endTurn(S); assert.equal(ev.gift, i === E.STREAK ? 'sun' : null); }
  assert.equal(S.powers.sun, 1); S.buds = []; E.endTurn(S); assert.equal(S.streak, 0);
});
test('wide version 2 gardens load on the narrower board without losing hearts or lives', () => {
  const V = { ...E.newRun('endless', { seed: 2 }), v: 2, big: true, wilt: 1, bloom: 9, hearts: [38, 13], buds: [{ id: 5, n: 7, type: 'daisy', t: 2, need: 1 }], links: { '31-38': { l: 2, idle: 0 }, '7-15': { l: 1, idle: 0 } }, added: [], path: [38, 31] }, S = E.migrate(V);
  assert.deepEqual([S.hearts, S.wilt, Object.keys(S.links)], [[38], 1, ['31-38']]); assert.ok(S.buds.length && S.buds.every(b => E.inPlay(S, b.n)));
});

const land = (i, o = {}) => { const S = E.newRun('isle', { isle: i, seed: 5, ...o }); S.buds = []; S.dew = []; S.stones = []; S.links = {}; S.offer = null; return S; }, L = (S, a, b, l = 1) => { S.links[K(a, b)] = { l, idle: 0 }; };
test('Myelin Isle: thick roots are free, thin ones cost 4', () => {
  const S = land(1); L(S, 17, 22, 3); L(S, 12, 17, 1); E.trace(S, o(12)); assert.equal(E.energyLeft(S, S.path), 4);
});
test('Refractory Shoals: a root rests for exactly one turn after firing', () => {
  const S = land(2); L(S, 17, 22); E.trace(S, o(17)); E.endTurn(S); assert.match(E.trace(S, o(17)), /resting/); E.endTurn(S); assert.equal(E.trace(S, o(17)), '');
});
test('Hebb’s Reef: a pair opens only together, and wires together', () => {
  const S = land(3); L(S, 17, 22); L(S, 12, 17); const a = bud(S, o(17), 'daisy', 5), b = bud(S, o(12), 'daisy', 5); a.pair = b.pair = 1;
  S.path = [22, 17].map(o); assert.equal(E.opens(S, S.path).length, 0); assert.equal(E.endTurn(S).blooms.length, 0);
  S.path = [22, 17, 12].map(o); assert.equal(E.opens(S, S.path).length, 2); assert.equal(E.endTurn(S).blooms.length, 2); assert.equal(S.links[K(12, 17)].l, 3);
});
test('Hebb’s Reef: when one of a pair is gone the other opens alone', () => {
  const S = land(3); L(S, 17, 22); bud(S, o(17), 'daisy', 5).pair = 1; S.path = [22, 17].map(o); assert.equal(E.endTurn(S).blooms.length, 1);
});
test('Quiet Atoll: a cap costs 2, stops the clock, then rests 4 turns', () => {
  const S = land(4), q = S.quiet[0], n = E.HEART; S.links[E.key(n, n - 8)] = { l: 3, idle: 0 }; S.links[E.key(n - 8, n - 15)] = { l: 3, idle: 0 }; S.quiet = [n - 8]; const b = bud(S, o(0), 'daisy', 9);
  S.path = [n, n - 8]; assert.equal(E.energyLeft(S, S.path), 8 - 1 - 2); E.endTurn(S); assert.equal(b.t, 9); let k = 0; while (!E.quietAwake(S, n - 8)) { E.endTurn(S); k++; } assert.equal(k, 4); assert.equal(b.t, 5);
});
test('Dopamine Dunes: repeating a kind pays less, and it recovers', () => {
  const S = land(5); L(S, 17, 22, 3); const go = () => { S.buds = []; S.offer = null; const b = bud(S, o(17), 'daisy', 9); S.path = [22, 17].map(o); return E.endTurn(S).blooms[0].pts; };
  assert.deepEqual([go(), go(), go()], [4, 2, 0]); for (let i = 0; i < 4; i++) { S.buds = []; E.endTurn(S); } assert.equal(E.worth(S, 'daisy'), 4);
});
test('Pruning Wood starts overgrown and allows one root a turn', () => { const S = E.newRun('isle', { isle: 6, seed: 5 }); assert.ok(Object.keys(S.links).length > 30); assert.equal(E.rootLimit(S), 1); });
test('Hippocampus Harbor: buds hide after their first turn and show again on the last', () => {
  const S = land(7), b = { id: 99, n: o(0), type: 'daisy', t: 3, need: 1, born: S.turn }; S.buds.push(b); assert.equal(E.hidden(S, b), false); E.endTurn(S); assert.equal(E.hidden(S, b), true); E.endTurn(S); assert.equal(b.t, 1); assert.equal(E.hidden(S, b), false);
});
test('island flowers: forget-me-not repeats, twinflower joins, aster rests, plum clears', () => {
  const S = run(); L(S, 17, 22, 3); L(S, 12, 17, 3); L(S, 7, 12, 3); L(S, 22, 28); S.links[K(22, 28)].idle = 1; S.boons.deep = 2; const far = bud(S, o(4), 'daisy', 9);
  bud(S, o(17), 'poppy'); bud(S, o(12), 'forget'); bud(S, o(7), 'plum'); S.path = [22, 17, 12, 7].map(o); E.endTurn(S); assert.equal(S.bonusEnergy, 3 + 3 + 1); assert.equal(S.links[K(22, 28)], undefined);
  S.buds = [far, { id: 77, n: o(17), type: 'twin', t: 5, need: 1 }]; S.offer = null; S.path = [22, 17].map(o); E.endTurn(S); assert.equal(E.routeTo({ ...S, bonusEnergy: 90 }, [E.HEART], far.n)?.at(-1), far.n);
});
test('fuzz: every island stays valid through whole runs', () => {
  for (let i = 1; i < 8; i++) for (let g = 0; g < 4; g++) { let S = E.newRun('isle', { isle: i, seed: g, perks: 7, upgrades: { spark: 2 } }), x = g + 3; const rand = () => (x = x * 16807 % 2147483647) / 2147483647;
    while (!S.over && S.turn < 80) { S = JSON.parse(JSON.stringify(S)); playTurn(S, rand); const at = [...S.hearts, ...S.stones, ...S.dew, ...(S.quiet || []), ...S.buds.map(b => b.n)]; assert.equal(new Set(at).size, at.length); for (const e of Object.values(S.links)) assert.ok(e.l >= 1 && e.l <= 3); } }
});

const late = stage => { const S = E.newRun('endless', { seed: 4 }); S.stage = stage - 1; S.big = true; S.bloom = E.seasonGoal(stage - 1); E.endTurn(S); S.offer = null; return S; };
test('weather: none in year one, then one, two, three kinds, never a repeat from the season before', () => {
  assert.deepEqual([3, 4, 7, 8, 10, 20].map(s => late(s).weather.length), [0, 1, 1, 2, 3, 3]);
  const S = late(8), was = S.weather; S.wilt = 0; S.bloom = 999; E.endTurn(S); assert.ok(!S.weather.some(w => was.includes(w)));
});
test('weather: drought and tired hearts cost energy, never below 4', () => {
  const S = late(4); S.weather = []; const e = E.energyMax(S); S.weather = ['drought']; assert.equal(E.energyMax(S), e - 2); S.stage = 80; assert.equal(E.energyMax(S), 4);
});
test('weather: brambles crumble when the season ends, and older stones stay', () => {
  for (let seed = 1; seed < 80; seed++) { const S = E.newRun('endless', { seed }); S.stage = 3; S.bloom = 999; E.endTurn(S); S.offer = null; if (!S.weather.includes('bramble')) continue; const br = [...S.brambles], old = S.stones.filter(n => !br.includes(n)); assert.ok(br.length > 0); S.wilt = 0; E.endTurn(S); assert.ok(old.every(n => S.stones.includes(n))); assert.deepEqual(S.brambles, []); return; }
  assert.fail('no brambles in 80 gardens');
});
test('weather: a gale wears the 2 thickest idle roots', () => {
  const S = run(); S.weather = ['gale']; S.boons.deep = 2; L(S, 17, 22, 3); L(S, 22, 27, 2); L(S, 21, 22, 1); S.buds = []; E.endTurn(S); assert.deepEqual([K(17, 22), K(22, 27), K(21, 22)].map(k => S.links[k].l), [2, 1, 1]);
});
test('encore rests for two turns after it plays', () => {
  const S = run(); S.boons.encore = 1; const go = () => { S.buds = []; S.offer = null; S.links = {}; S.stones = []; L(S, 17, 22, 3); L(S, 12, 17, 3); bud(S, o(17), 'daisy', 9); bud(S, o(12), 'daisy', 9); S.path = [22, 17, 12].map(o); return E.endTurn(S).encore; }; assert.deepEqual([go(), go(), go(), go()], [true, false, false, true]);
});

test('late years: the heart tires from the third, buds hurry from the fourth', () => {
  const at = stage => ({ mode: 'endless', stage }); assert.deepEqual([0, 7, 8, 12, 16].map(s => [E.tired(at(s)), E.hasty(at(s))]), [[0, 0], [0, 0], [1, 0], [2, 1], [3, 2]]);
  assert.equal(E.hasty({ mode: 'isle', stage: 20 }), 0);
});
test('second look swaps the offer for boons not just shown, as often as was bought', () => {
  const S = E.newRun('endless', { seed: 3, upgrades: { gift: 1, look: 1 } }), was = S.offer; assert.equal(E.reroll(S), true);
  assert.equal(S.offer.length, 3); assert.ok(S.offer.every(b => !was.includes(b))); assert.equal(E.reroll(S), false);
  assert.equal(E.reroll(E.newRun('endless', { seed: 3, upgrades: { gift: 1 } })), false);
});
test('a saved run from before the new upgrades still plays', () => {
  const S = E.newRun('endless', { seed: 3 }); delete S.pond; delete S.rerolls; for (let i = 0; i < 12 && !S.over; i++) playTurn(S, () => .4); assert.ok(S.turn > 3); assert.equal(E.reroll(S), false);
});

test('beating par: turns under, and lasting charges everywhere but Daily and Trials', () => {
  const long = TRIALS.findIndex(t => t.name === 'Long night'); assert.deepEqual([8, 9, 10, 11, 0, undefined].map(t => E.underPar(long, t)), [2, 1, 0, 0, 0, 0]); assert.equal(E.underPar(99, 1), 0);
  const p = m => E.newRun(m, { isle: 1, charges: ['water', 'sun'] }).powers; for (const m of ['endless', 'zen', 'isle']) assert.deepEqual(p(m), { water: 2, sun: 2, seeds: 1 });
  assert.deepEqual(p('daily'), { water: 1, sun: 1, seeds: 1 }); assert.deepEqual(p('trials'), { water: 0, sun: 0, seeds: 0 });
});
