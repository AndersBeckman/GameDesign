// Plays the real page with real touches: node --test tools/play.test.cjs (CASE=0..8 runs one case)
const test = require('node:test'), assert = require('node:assert/strict'), { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const o = n => (Math.floor(n / 5) + 1) * 7 + n % 5 + 1, K = (a, b) => [o(a), o(b)].sort((x, y) => x - y).join('-'); // old 5x7 numbering -> board
const root = path.join(__dirname, '..'), types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
test('phone playthrough', async t => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(b || ''); }); });
  await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(12000); p.errs = []; await p.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 90); }); /* software GL is slow: ~10 fps is plenty here */ p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); await p.goto(url); await p.waitForFunction(() => window.__garden); return p; };
  const spot = (p, n) => p.evaluate(n => window.__garden.world.project(n, .12), n), st = (p, f, a) => p.evaluate(f, a);
  const idle = p => p.waitForFunction(() => !window.__garden.ui.busy);
  const only = process.env.CASE, cases = [], add = (name, fn) => cases.push([name, fn]);
    add('drag grows, tap aims, fire blooms, reload resumes', async () => {
      const p = await open(); await p.click('[data-m=endless]'); await p.waitForTimeout(700);
      await st(p, () => { const G = __garden; G.S.buds[0].n = 24; G.draw(); });
      const [a, m, z] = [await spot(p, 38), await spot(p, 31), await spot(p, 24)];
      await p.mouse.move(...a); await p.mouse.down(); await p.waitForSelector('#tip:not([hidden])'); /* a pause shows the card, and the drag must still work */ await p.mouse.move(...m, { steps: 4 }); await p.mouse.move(...z, { steps: 4 }); await p.mouse.up();
      assert.deepEqual(await st(p, () => Object.keys(__garden.S.links).sort()), [K(12, 17), K(17, 22)]); assert.deepEqual(await st(p, () => __garden.S.path), [38, 31, 24], 'a drag aims by itself');
      await p.touchscreen.tap(...z); assert.deepEqual(await st(p, () => __garden.S.path), [38, 31, 24]); assert.equal(await p.textContent('#go'), 'Bloom');
      await p.click('#go'); await idle(p); assert.equal(await st(p, () => __garden.S.bloom), 1); assert.equal(await st(p, () => __garden.S.links['24-31'].l), 2);
      await p.reload(); await p.waitForFunction(() => window.__garden); assert.match(await p.textContent('.main'), /Continue/); await p.click('[data-m=endless]'); assert.equal(await st(p, () => __garden.S.bloom), 1);
      assert.deepEqual(p.errs, []);
    });
    add('powers, undo, tap growing, pause and restart', async () => {
      const p = await open(); await p.click('[data-m=endless]'); await p.waitForTimeout(700);
      const n = await st(p, () => { __garden.S.buds[0].n = 24; __garden.draw(); return 24; }), t0 = await st(p, () => __garden.S.buds[0].t);
      await p.click('[data-p=water]'); await p.touchscreen.tap(...await spot(p, n)); assert.equal(await st(p, () => __garden.S.buds[0].t), t0 + 3);
      await p.click('[data-p=sun]'); assert.equal(await p.textContent('#energy b'), '8'); assert.equal(await st(p, () => __garden.S.sunny), true); await p.click('[data-p=seeds]'); await p.touchscreen.tap(...await spot(p, n)); assert.equal(await st(p, () => __garden.S.path.length), 3); await st(p, () => { __garden.S.links = {}; __garden.S.path = [38]; __garden.draw(); });
      await p.touchscreen.tap(...await spot(p, 39)); assert.ok(await st(p, () => __garden.S.links['38-39'])); await p.click('#undo'); assert.equal(await st(p, () => Object.keys(__garden.S.links).length), 0);
      await p.click('#menu'); await p.click('[data-h]'); await p.click('#sheetFoot .main'); await p.click('#menu'); await p.click('[data-r]'); assert.equal(await st(p, () => __garden.S.powers.water), 1);
      assert.deepEqual(p.errs, []);
    });
    add('a whole run ends on the results sheet and pays nectar; greenhouse sells', async () => {
      const p = await open(); await p.click('[data-m=endless]');
      for (let i = 0; i < 12 && !(await st(p, () => __garden.S.over)); i++) { await p.click('#go'); await idle(p); }
      await p.waitForSelector('.sum'); await st(p, () => { const k = 'sg3-profile', v = JSON.parse(localStorage[k]); v.earned = 100; localStorage[k] = JSON.stringify(v); }); await p.reload(); await p.waitForFunction(() => window.__garden);
      await p.click('#openShed'); assert.equal(await p.locator('#sheetBody .row .pic svg:has(path, circle)').count(), await p.locator('#sheetBody .row').count(), 'every upgrade has an icon'); await p.click('[data-u=petals]'); await p.click('#sheetFoot .main'); await p.click('[data-m=endless]'); assert.equal(await st(p, () => __garden.S.lives), 4); assert.deepEqual(p.errs, []);
    });
    add('seasons, boons, daily, trials, book, on a small phone', async () => {
      const p = await open({ viewport: { width: 360, height: 640 } }); await p.click('[data-m=trials]'); await p.click('[data-t="0"]'); await p.waitForTimeout(500);
      const pts = [await spot(p, 38), await spot(p, 31), await spot(p, 24)]; await p.mouse.move(...pts[0]); await p.mouse.down(); await p.mouse.move(...pts[1], { steps: 3 }); await p.mouse.move(...pts[2], { steps: 3 }); await p.mouse.up(); await p.touchscreen.tap(...pts[2]); await p.click('#go');
      await p.waitForSelector('#sheetFoot .main'); assert.equal(await p.textContent('#sheetFoot .main'), 'Next'); await p.click('#sheetFoot .main'); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('#openBook'); assert.equal(await p.locator('.row img').count(), 14); await p.click('#sheetFoot .main'); await p.click('#openGoals'); await p.click('#sheetFoot .main');
      await p.click('[data-m=daily]'); assert.equal(await st(p, () => __garden.S.mode), 'daily'); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('[data-m=endless]'); await st(p, () => { const G = __garden, S = G.S; S.bloom = 4; S.buds[0].n = 31; S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; G.draw(); }); await p.click('#go'); await p.click('[data-b]'); assert.equal(await st(p, () => Object.keys(__garden.S.boons).length), 1); assert.equal(await st(p, () => __garden.S.big), true);
      await st(p, () => { const S = __garden.S; S.stage = 11; S.bloom = 999; S.offer = null; S.wilt = 0; __garden.draw(); }); await p.click('#go'); await p.waitForSelector('.wx .row'); assert.equal(await p.locator('.wx .row').count(), 3); await p.locator('[data-b]').first().click();
      assert.equal(await p.locator('#score em svg').count(), 3); assert.equal(await st(p, () => { const e = document.querySelector('#score em').getBoundingClientRect(), s = document.querySelector('#score').getBoundingClientRect(); return e.right <= s.right - 4; }), true, 'weather fits the top bar'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }); await p.click('#menu'); assert.equal(await p.locator('.wx .row').count(), 3); await p.click('#sheetFoot .main');
      assert.equal(await st(p, () => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(p.errs, []);
    });
    add('hover and press-and-hold name a flower; top-row flowers clear the top bar on every size', async () => {
      const p = await open(); await p.click('[data-m=endless]'); await p.waitForTimeout(700); await st(p, () => { const b = __garden.S.buds[0]; b.type = 'poppy'; b.n = 24; b.id = 77; __garden.draw(); }); await p.waitForTimeout(300);
      const [x, y] = await spot(p, 24); await p.mouse.move(x, y - 14); await p.waitForSelector('#tip:not([hidden])'); assert.match(await p.textContent('#tip'), /Sunpoppy.*energy/); await p.mouse.move(x + 150, y + 220); assert.equal(await p.isHidden('#tip'), true);
      const c = await p.context().newCDPSession(p), at = [{ x, y: y - 14 }]; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at }); await p.waitForSelector('#tip:not([hidden])'); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); assert.equal(await st(p, () => __garden.S.path.length), 1);
      for (const [width, height] of [[360, 640], [390, 844], [430, 932], [1100, 760]]) for (const big of [false, true]) {
        await p.setViewportSize({ width, height }); await st(p, b => { const S = __garden.S; S.big = b; S.buds = [1, 3, 5].map((c, i) => ({ id: 90 + i + b * 9, n: (b ? 0 : 7) + c, type: ['bluebell', 'starlily', 'rose'][i], t: 3, need: 1 })); __garden.draw(); }, big); await p.waitForTimeout(500);
        const r = await st(p, () => ({ hud: document.getElementById('hud').getBoundingClientRect().bottom, tags: [...document.querySelectorAll('#tags div')].map(e => e.getBoundingClientRect().top), deck: document.getElementById('panel').getBoundingClientRect().top, low: __garden.world.project(__garden.S.big ? 59 : 52, .1)[1], gap: __garden.world.project(39, .1)[0] - __garden.world.project(38, .1)[0] }));
        assert.ok(Math.min(...r.tags) >= r.hud, `${width}x${height} big=${big} ${JSON.stringify(r)}`); assert.ok(r.low < r.deck, `${width}x${height} ${JSON.stringify(r)}`); assert.ok(r.gap > 40, `spots too close at ${width}x${height} big=${big}: ${r.gap}`);
      }
      assert.deepEqual(p.errs, []);
    });
    add('harder trials open at 2 stars each; the first prestige has a real bar', async () => {
      const p = await open(); const put = (n, blooms, season) => st(p, ([n, blooms, season]) => { const v = JSON.parse(localStorage['sg3-profile'] || '{"v":1}'); v.best = { endless: 0, daily: {}, trials: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 1])) }; v.stats = { blooms, season }; v.earned = 500; v.up = { petals: 1 }; v.done = []; localStorage['sg3-profile'] = JSON.stringify(v); }, [n, blooms, season]);
      await put(11, 300, 4); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=trials]'); assert.equal(await p.isDisabled('[data-t="12"]'), true); await p.click('#sheetFoot button'); await p.click('[data-m=isle]'); assert.equal(await p.locator('#sheetFoot button').count(), 1); assert.equal(await p.locator('[data-i]').count(), 0); await p.click('#sheetFoot .main');
      await put(12, 300, 4); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=trials]'); await p.click('[data-t="12"]'); assert.equal(await st(p, () => __garden.S.trial), 12); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('[data-m=isle]'); await p.click('#sheetFoot .main'); await p.click('#sheetFoot .main'); const v = await st(p, () => JSON.parse(localStorage['sg3-profile'])); assert.equal(v.p, 1); assert.deepEqual(v.up, {}); assert.equal(v.earned, 0); assert.equal(await p.textContent('#sheetFoot .main'), 'Set sail'); assert.deepEqual(p.errs, []);
    });
    add('beating par pays once, also for older records, and starts gardens with an extra charge', async () => {
      const p = await open({ viewport: { width: 360, height: 640 } }), prof = () => st(p, () => JSON.parse(localStorage['sg3-profile']));
      await st(p, () => { localStorage['sg3-profile'] = JSON.stringify({ v: 1, eco: 2, taught: true, earned: 0, up: {}, stats: {}, seen: {}, done: [], best: { endless: 0, daily: {}, trials: { 11: 9 } } }); });
      await p.reload(); await p.waitForFunction(() => window.__garden); let v = await prof(); assert.equal(v.earned, 15 + 40); assert.deepEqual(v.under, { 11: 1 }); assert.ok(v.done.includes('u1'));
      await p.reload(); await p.waitForFunction(() => window.__garden); assert.equal((await prof()).earned, 55, 'paid once');
      await p.click('[data-m=endless]'); assert.deepEqual(await st(p, () => __garden.S.powers), { water: 2, sun: 1, seeds: 1 }); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('[data-m=trials]'); assert.equal(await p.textContent('[data-t="11"] .under'), '1 under'); if (process.env.SHOT) { await st(p, () => { document.getElementById('toast').style.display = 'none'; }); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOT }); }
      await p.click('[data-t="11"]'); await st(p, () => { const S = __garden.S; S.turn = 8; S.buds.length = 1; Object.assign(S.buds[0], { n: 31, need: 1 }); S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; __garden.draw(); });
      await p.click('#go'); await p.waitForSelector('.beat'); assert.match(await p.textContent('.beat'), /2 under par/); assert.equal((await prof()).earned, 70, 'only the extra turn is paid'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '2.png' }); assert.deepEqual(p.errs, []);
    });
    add('islands 1 to 4 play', async () => {
      const p = await open({ viewport: { width: 360, height: 640 } }); const at = async i => { await st(p, i => { localStorage['sg3-profile'] = JSON.stringify({ v: 1, p: i, earned: 0, up: {}, stats: {}, seen: {}, done: [], best: { endless: 0, daily: {}, trials: {} }, isles: {} }); delete localStorage['sg3-runs']; }, i); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=isle]'); await p.click(`[data-i="${i}"]`); await p.click('#sheetFoot .main'); };
      for (let i = 1; i <= 4; i++) { await at(i); assert.equal(await st(p, () => __garden.S.isle), i); if (await p.isVisible('[data-b]')) await p.locator('[data-b]').first().click(); await st(p, () => { const S = __garden.S; S.offer = null; S.buds[0].pair = 0; S.buds.length = 1; S.buds[0].n = 31; S.stones = []; S.quiet = S.quiet && [23]; S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; S.bloom = S.score = 200; __garden.draw(); }); if (i < 7) { await p.click('#menu'); await p.click('#sheetFoot button'); } }
      assert.deepEqual(p.errs, []);
    });
    add('islands 5 to 7 play, only a win allows the next prestige, and no test buttons remain', async () => {
      const p = await open({ viewport: { width: 360, height: 640 } }); const at = async i => { await st(p, i => { localStorage['sg3-profile'] = JSON.stringify({ v: 1, p: i, earned: 0, up: {}, stats: {}, seen: {}, done: [], best: { endless: 0, daily: {}, trials: {} }, isles: {} }); delete localStorage['sg3-runs']; }, i); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=isle]'); await p.click(`[data-i="${i}"]`); await p.click('#sheetFoot .main'); };
      for (let i = 5; i <= 7; i++) { await at(i); assert.equal(await st(p, () => __garden.S.isle), i); if (await p.isVisible('[data-b]')) await p.locator('[data-b]').first().click(); await st(p, () => { const S = __garden.S; S.offer = null; S.buds[0].pair = 0; S.buds.length = 1; S.buds[0].n = 31; S.stones = []; S.quiet = S.quiet && [23]; S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; S.bloom = S.score = 200; __garden.draw(); }); if (i < 7) { await p.click('#menu'); await p.click('#sheetFoot button'); } }
      await p.click('#go'); await p.waitForSelector('.science'); await p.click('#sheetFoot button'); assert.equal(await p.locator('[data-i]').count(), 7); assert.equal(await p.getByText(/test/i).count(), 0);
      await at(1); await p.click('#menu'); await p.click('#sheetFoot button'); await p.click('[data-m=isle]'); assert.equal(await p.locator('#sheetFoot button').count(), 1, 'no prestige before the win'); await p.click('[data-i="1"]'); await p.click('#sheetFoot .main'); await st(p, () => { const S = __garden.S; S.buds.length = 1; S.buds[0].n = 31; S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; S.bloom = 200; __garden.draw(); }); await p.click('#go'); await p.waitForSelector('.science'); assert.equal(await p.textContent('#sheetFoot .main'), 'Prestige'); await p.click('#sheetFoot .main'); await p.click('#sheetFoot .main'); assert.equal(await st(p, () => JSON.parse(localStorage['sg3-profile']).p), 2);
      assert.equal(await st(p, () => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(p.errs, []);
    });
  for (const [i, [name, fn]] of cases.entries()) if (!only || i === +only) await t.test(name, { timeout: 45000 }, fn);
  await b.close(); srv.close();
});
