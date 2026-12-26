import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../js/engine.js'; import { BOONS, FLOWERS, TRIALS } from '../js/data.js'; import { playTurn } from './bot.mjs';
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
  const go = () => { const S = E.newRun('daily', { seed: 20260101, flowers: Object.keys(FLOWERS) }); let x = 7; while (!S.over) playTurn(S, () => (x = x * 16807 % 2147483647) / 2147483647); return S; };
  const a = go(), b = go(); assert.deepEqual(a, b); assert.equal(a.turn, 21);
});
test('fuzz: random runs stay valid, survive save/load, and never overlap pieces', () => {
  for (let g = 0; g < 12; g++) {
    let S = E.newRun('endless', { seed: g, flowers: Object.keys(FLOWERS), upgrades: { gift: 1 } });
    while (!S.over && S.turn < 60) {
      S = JSON.parse(JSON.stringify(S)); playTurn(S);
      const at = [...S.hearts, ...S.stones, ...S.dew, ...S.buds.map(b => b.n)]; assert.equal(new Set(at).size, at.length);
      for (const [id, v] of Object.entries(S.boons)) assert.ok(v <= BOONS[id].max);
      for (const e of Object.values(S.links)) assert.ok(e.l >= 1 && e.l <= 3);
    }
  }
});
test('trial data: 12 boards, 3 stars at par', () => { assert.equal(TRIALS.length, 12); TRIALS.forEach((t, i) => { assert.ok(t.par > 0 && t.buds.length); assert.equal(E.trialStars(i, t.par), 3); }); });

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
