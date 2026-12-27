// Every trial must be solvable at its par. One process per trial, a few at a time.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFile } from 'node:child_process'; import { TRIALS } from '../js/data.js';
test('trials are solvable at par', { concurrency: 3 }, async t => {
  await Promise.all(TRIALS.map((tr, i) => t.test(tr.name, () => new Promise((ok, no) => execFile('node', ['tools/solve.mjs', i, 25], (e, out) => { if (e) return no(e); try { assert.ok(+out.trim().split(' ').pop() <= tr.par, out); ok(); } catch (x) { no(x); } })))));
});
