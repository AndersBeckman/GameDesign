import test from 'node:test'; import assert from 'node:assert/strict'; import * as store from '../js/store.js';
const P = o => ({ v: 1, earned: 0, up: {}, stats: {}, seen: {}, done: [], best: { endless: 0, daily: {}, trials: {} }, p: 0, era: 0, isles: {}, ...o });
test('syncing: the newer prestige decides nectar and upgrades, both ways round', () => {
  const old = P({ earned: 500, up: { petals: 2 }, stats: { blooms: 400 } }), now = P({ earned: 12, p: 1, stats: { blooms: 390 } });
  for (const m of [store.merge(old, now), store.merge(now, old)]) { assert.equal(m.p, 1); assert.equal(m.earned, 12); assert.deepEqual(m.up, {}); assert.equal(m.stats.blooms, 400); }
});
test('syncing: same prestige keeps the best of both, and island wins from both', () => {
  const m = store.merge(P({ p: 3, earned: 5, isles: { 1: 30 } }), P({ p: 3, earned: 9, isles: { 1: 28, 2: 40 } })); assert.equal(m.earned, 9); assert.deepEqual(m.isles, { 1: 28, 2: 40 });
});
test('a prestige resets nectar and upgrades, and an older synced copy cannot bring them back', () => {
  Object.assign(store.me, { earned: 90, up: { petals: 1 } }); const cloud = JSON.parse(JSON.stringify(store.me)); store.prestige();
  const m = store.merge(store.me, cloud); assert.equal(m.p, 1); assert.equal(m.earned, 0); assert.deepEqual(m.up, {});
});
test('a save that undid its test prestiges still wins over an older copy that had not', () => {
  const m = store.merge(P({ era: 1, earned: 90 }), P({ p: 2, isles: { 1: 20 }, done: ['i1'] })); assert.equal(m.p, 0); assert.equal(m.earned, 90); assert.deepEqual(m.isles, {}); assert.deepEqual(m.done, []);
});
