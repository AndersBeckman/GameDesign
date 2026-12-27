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
test('a progress code moves a save, survives line breaks, and refuses junk', () => {
  const code = 'SG1.' + btoa(JSON.stringify(P({ eco: 2, era: 5, earned: 528, up: { spark: 99, evil: 1 }, stats: { blooms: '<img src=x>', season: 4 }, p: 99, best: { endless: '<b>', daily: {}, trials: { 0: 1 } } })));
  assert.equal(store.importCode(code.slice(0, 20) + '\n' + code.slice(20)), true); assert.equal(store.me.earned, 528); assert.equal(store.me.up.spark, 2); assert.equal(store.me.up.evil, undefined); assert.equal(store.me.p, 7); assert.equal(typeof store.me.best.endless, 'number'); assert.equal(typeof store.me.stats.blooms, 'number'); assert.equal(store.me.best.trials[0], 1);
  const was = store.exportCode(); for (const bad of ['', 'hello', 'SG1.', 'SG1.%%%', code.slice(0, 60), 'SG1.' + btoa('null')]) assert.equal(store.importCode(bad), false); assert.equal(store.exportCode(), was);
});
test('dearer upgrades never cost an older save its nectar, and the difference is paid only once', () => {
  const old = P({ earned: 300, up: { petals: 2, tools: 1 } }), now = store.fix(old); // it had paid 180 + 30, so 90 was left
  assert.equal(now.earned - (60 + 280) - 40, 90); assert.deepEqual(store.fix(now), now); assert.deepEqual(old.up, now.up);
});
test('par rewards already paid are remembered by both devices and through a prestige', () => {
  assert.deepEqual(store.merge(P({ under: { 11: 1 } }), P({ under: { 11: 2, 13: 1 } })).under, { 11: 2, 13: 1 }); assert.deepEqual(store.merge(P(), P({ under: { 3: 1 } })).under, { 3: 1 }); assert.deepEqual(store.fix(P()).under, {});
  store.me.under = { 11: 1 }; store.prestige(); assert.deepEqual(store.me.under, { 11: 1 });
});
