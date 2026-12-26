// Plays the real page with real touches: node --test tools/play.test.cjs (CASE=0..3 runs one case)
const test = require('node:test'), assert = require('node:assert/strict'), { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
test('phone playthrough', async t => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(b || ''); }); });
  await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(12000); p.errs = []; await p.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 90); }); /* software GL is slow: ~10 fps is plenty here */ p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); await p.goto(url); await p.waitForFunction(() => window.__garden); return p; };
  const spot = (p, n) => p.evaluate(n => window.__garden.world.project(n, .12), n), st = (p, f) => p.evaluate(f);
  const idle = p => p.waitForFunction(() => !window.__garden.ui.busy);
  const only = process.env.CASE, cases = [], add = (name, fn) => cases.push([name, fn]);
    add('drag grows, tap aims, fire blooms, reload resumes', async () => {
      const p = await open(); await p.click('[data-m=endless]'); await p.waitForTimeout(700);
      await st(p, () => { const G = __garden; G.S.buds[0].n = 12; G.draw(); });
      const [a, m, z] = [await spot(p, 22), await spot(p, 17), await spot(p, 12)];
      await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...m, { steps: 4 }); await p.mouse.move(...z, { steps: 4 }); await p.mouse.up();
      assert.deepEqual(await st(p, () => Object.keys(__garden.S.links).sort()), ['12-17', '17-22']); assert.equal(await st(p, () => __garden.ui.mode), 'spark');
      await p.touchscreen.tap(...z); assert.deepEqual(await st(p, () => __garden.S.path), [22, 17, 12]); assert.equal(await p.textContent('#go'), 'Fire');
      await p.click('#go'); await idle(p); assert.equal(await st(p, () => __garden.S.bloom), 1); assert.equal(await st(p, () => __garden.S.links['12-17'].l), 2);
      await p.reload(); await p.waitForFunction(() => window.__garden); assert.match(await p.textContent('.main'), /Continue/); await p.click('[data-m=endless]'); assert.equal(await st(p, () => __garden.S.bloom), 1);
      assert.deepEqual(p.errs, []);
    });
    add('powers, undo, tap-tap growing, pause and restart', async () => {
      const p = await open(); await p.click('[data-m=endless]'); await p.waitForTimeout(700);
      const n = await st(p, () => __garden.S.buds[0].n), t0 = await st(p, () => __garden.S.buds[0].t);
      await p.click('[data-p=water]'); await p.touchscreen.tap(...await spot(p, n)); assert.equal(await st(p, () => __garden.S.buds[0].t), t0 + 2);
      await p.click('[data-p=sun]'); assert.equal(await p.textContent('#energy b'), '12'); await p.click('[data-p=seeds]'); assert.match(await p.textContent('#grow'), /4/);
      await p.touchscreen.tap(...await spot(p, 22)); await p.touchscreen.tap(...await spot(p, 23)); assert.ok(await st(p, () => __garden.S.links['22-23'])); await p.click('#undo'); assert.equal(await st(p, () => Object.keys(__garden.S.links).length), 0);
      await p.click('#menu'); await p.click('[data-h]'); await p.click('#sheetFoot .main'); await p.click('#menu'); await p.click('[data-r]'); assert.equal(await st(p, () => __garden.S.powers.water), 1);
      assert.deepEqual(p.errs, []);
    });
    add('a whole run ends on the results sheet and pays nectar; greenhouse sells', async () => {
      const p = await open(); await p.click('[data-m=endless]');
      for (let i = 0; i < 12 && !(await st(p, () => __garden.S.over)); i++) { await p.click('#go'); await idle(p); }
      await p.waitForSelector('.sum'); await st(p, () => { const k = 'sg3-profile', v = JSON.parse(localStorage[k]); v.earned = 100; localStorage[k] = JSON.stringify(v); }); await p.reload(); await p.waitForFunction(() => window.__garden);
      await p.click('#openShed'); await p.click('[data-u=petals]'); await p.click('#sheetFoot .main'); await p.click('[data-m=endless]'); assert.equal(await st(p, () => __garden.S.lives), 4); assert.deepEqual(p.errs, []);
    });
    add('seasons, boons, daily, trials, book, on a small phone', async () => {
      const p = await open({ viewport: { width: 360, height: 640 } }); await p.click('[data-m=trials]'); await p.click('[data-t="0"]'); await p.waitForTimeout(500);
      const pts = [await spot(p, 22), await spot(p, 17), await spot(p, 12)]; await p.mouse.move(...pts[0]); await p.mouse.down(); await p.mouse.move(...pts[1], { steps: 3 }); await p.mouse.move(...pts[2], { steps: 3 }); await p.mouse.up(); await p.touchscreen.tap(...pts[2]); await p.click('#go');
      await p.waitForSelector('#sheetFoot .main'); assert.equal(await p.textContent('#sheetFoot .main'), 'Next'); await p.click('#sheetFoot .main'); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('#openBook'); assert.equal(await p.locator('.row img').count(), 7); await p.click('#sheetFoot .main'); await p.click('#openGoals'); await p.click('#sheetFoot .main');
      await p.click('[data-m=daily]'); assert.equal(await st(p, () => __garden.S.mode), 'daily'); await p.click('#menu'); await p.click('#sheetFoot button');
      await p.click('[data-m=endless]'); await st(p, () => { const G = __garden, S = G.S; S.bloom = 4; S.buds[0].n = 17; S.links['17-22'] = { l: 3, idle: 0 }; S.path = [22, 17]; G.draw(); }); await p.click('#go'); await p.click('[data-b]'); assert.equal(await st(p, () => Object.keys(__garden.S.boons).length), 1);
      assert.equal(await st(p, () => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(p.errs, []);
    });
  for (const [i, [name, fn]] of cases.entries()) if (!only || i === +only) await t.test(name, { timeout: 45000 }, fn);
  await b.close(); srv.close();
});
