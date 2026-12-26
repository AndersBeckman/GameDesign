import test from 'node:test'; import assert from 'node:assert/strict';
const fake = nav => { let vis; const log = [], ctx = { state: 'suspended', currentTime: 0, resume: async () => { ctx.state = 'running'; }, suspend: async () => { ctx.state = 'suspended'; } }; const node = () => ({ gain: {}, delayTime: {}, connect: x => x }); Object.assign(ctx, { createGain: node, createDelay: node });
  const doc = { hidden: false, addEventListener: (_, f) => { vis = f; } };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true }); globalThis.document = doc; globalThis.window = { AudioContext: function () { return ctx; } };
  globalThis.setTimeout = Object.assign(() => 1, {}); globalThis.Audio = class { paused = true; async play() { this.paused = false; log.push('play'); } pause() { this.paused = true; log.push('pause'); } };
  return { ctx, log, hide: h => { doc.hidden = h; vis(); } }; };
const real = setTimeout; test.afterEach(() => { globalThis.setTimeout = real; });
test('sound counts as media on a silenced iPhone, and steps back when switched off', async () => {
  const session = { type: 'auto' }, f = fake({ audioSession: session, userAgent: 'iPhone' }), a = await import('../js/audio.js?1');
  a.unlock(); assert.equal(session.type, 'playback'); assert.equal(f.ctx.state, 'running'); f.hide(true); assert.equal(f.ctx.state, 'suspended'); f.hide(false); assert.equal(f.ctx.state, 'running');
  a.setSound(false); assert.equal(session.type, 'ambient'); assert.equal(f.ctx.state, 'suspended'); a.unlock(); assert.equal(f.ctx.state, 'suspended'); a.setSound(true); a.unlock(); assert.equal(session.type, 'playback'); assert.equal(f.ctx.state, 'running');
});
test('older iPhones get a silent clip instead; other phones get nothing', async () => {
  let f = fake({ userAgent: 'iPhone OS 15' }), a = await import('../js/audio.js?2'); a.unlock(); a.unlock(); assert.deepEqual(f.log, ['play']); f.hide(true); assert.equal(f.log.at(-1), 'pause');
  f = fake({ userAgent: 'Android' }); a = await import('../js/audio.js?3'); a.unlock(); assert.deepEqual(f.log, []);
});
