import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../js/engine.js'; import { BOONS, FLOWERS, TRIALS } from '../js/data.js'; import { playTurn } from './bot.mjs';
const run = (o = {}, m = 'zen') => { const S = E.newRun(m, o); S.buds = []; S.dew = []; return S; };
const bud = (S, n, type, t = 3) => { const b = { id: S.nid++, n, type, t, need: type === 'rose' ? 2 : 1 }; S.buds.push(b); return b; };

test('roots: adjacency, limit, crossing, undo', () => {
  const S = run();
  assert.equal(E.grow(S, 22, 17), ''); assert.match(E.grow(S, 22, 17), /Already/); assert.match(E.grow(S, 22, 12), /neighbors/);
  assert.equal(E.grow(S, 16, 22), ''); assert.match(E.grow(S, 22, 23), /No more/);
  assert.ok(E.ungrow(S)); assert.equal(E.growProblem(S, 17, 21), ''); E.grow(S, 17, 21); E.ungrow(S);
  E.grow(S, 16, 22); assert.match(E.growProblem(S, 17, 21), /cross/); S.boons.weave = 1; S.added = []; assert.equal(E.growProblem(S, 17, 21), '');
});
test('undoing a root trims the route that used it', () => {
  const S = run(); E.grow(S, 22, 17); E.grow(S, 17, 12); assert.equal(E.trace(S, 12), ''); assert.deepEqual(S.path, [22, 17, 12]);
  E.ungrow(S); assert.deepEqual(S.path, [22, 17]);
});
test('crossing thickens, idling thins', () => {
  const S = run(); E.grow(S, 22, 17); E.trace(S, 17); E.endTurn(S); assert.equal(S.links['17-22'].l, 2);
  E.endTurn(S); E.endTurn(S); assert.equal(S.links['17-22'].l, 1); E.endTurn(S); E.endTurn(S); assert.equal(S.links['17-22'], undefined);
});
test('energy, dew refill', () => {
  const S = run(); S.links = { '17-22': { l: 1, idle: 0 }, '12-17': { l: 1, idle: 0 }, '7-12': { l: 1, idle: 0 } };
  assert.match(E.trace(S, 7), /energy/); S.dew = [17]; assert.equal(E.trace(S, 7), ''); assert.equal(E.energyLeft(S, S.path), 1);
});
test('flower abilities and combo', () => {
  const S = run(); for (const k of ['17-22', '12-17', '7-12']) S.links[k] = { l: 3, idle: 0 }; S.links['7-8'] = { l: 1, idle: 0 };
  bud(S, 17, 'poppy'); bud(S, 12, 'dandelion'); bud(S, 7, 'lotus'); const r = bud(S, 0, 'rose');
  E.trace(S, 7); const ev = E.endTurn(S); assert.deepEqual(ev.blooms.map(b => b.pts), [1, 2, 6]);
  assert.equal(E.energyMax(S), 11); assert.equal(E.rootLimit(S), 4); assert.equal(S.links['7-8'].l, 3); assert.equal(r.need, 2);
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
