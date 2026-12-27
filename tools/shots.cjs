// node tools/shots.cjs <outdir> [name...] : drives the real game in a phone-sized browser and takes screenshots.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2], only = process.argv.slice(3);
const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b); }); });
const seeded = (g, stage) => async p => { await p.click('[data-m=endless]'); await p.evaluate(async ([bl, st]) => { const { playTurn } = await import('/tools/bot.mjs'); const G = window.__garden, S = G.S; S.flowers = ['daisy', 'poppy', 'bluebell', 'dandelion', 'rose', 'lotus', 'starlily']; S.lives = 99; while (S.bloom < bl) playTurn(S); if (S.offer) { S.offer = null; } S.season = st; S.lives = 4; S.wilt = 1; G.world.setSeason(st, true); G.draw(); }, [g, stage]); await p.waitForTimeout(3500); };
const isle = i => async p => { await p.evaluate(i => { localStorage['sg3-profile'] = JSON.stringify({ v: 1, p: i, earned: 0, up: {}, stats: { blooms: 90 }, seen: {}, done: [], best: { endless: 0, daily: {}, trials: {} }, isles: {} }); }, i); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=isle]'); await p.click(`[data-i="${i}"]`); if (process.env.CARD) return p.waitForTimeout(1200); await p.click('#sheetFoot .main'); if (await p.isVisible('[data-b]')) await p.locator('[data-b]').first().click(); await p.evaluate(async () => { const { playTurn } = await import('/tools/bot.mjs'); const G = window.__garden; let x = 5; const r = () => (x = x * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 11 && !G.S.over; k++) playTurn(G.S, r); G.S.offer = null; G.draw(); }); await p.waitForTimeout(2600); };
const shots = {
  weather: async p => { await p.click('[data-m=endless]'); await p.evaluate(() => { const G = window.__garden, S = G.S; S.stage = 7; S.big = true; S.bloom = 95; S.offer = null; const b = S.buds[0]; b.n = 31; S.links['31-38'] = { l: 3, idle: 0 }; S.path = [38, 31]; G.draw(); }); await p.click('#go'); await p.waitForSelector('[data-b]', { timeout: 60000 }); await p.waitForTimeout(800); },
  weatherhud: async p => { await shots.weather(p); await p.locator('[data-b]').first().click(); },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(i => ['isle' + i, isle(i)])), isles: async p => { await p.click('[data-m=isle]'); },
  title: async () => { }, start: async p => { await p.click('[data-m=endless]'); await p.waitForTimeout(2500); },
  spring: seeded(4, 0), summer: seeded(11, 1), autumn: seeded(20, 2), winter: seeded(31, 3),
  aim: async p => { await seeded(9, 0)(p); await p.evaluate(async () => { const G = window.__garden, { trace } = await import('/js/engine.js'); for (const b of G.S.buds) if (!trace(G.S, b.n)) break; if (G.S.path.length < 2) trace(G.S, +Object.keys(G.S.links)[0].split('-')[0]); G.draw(); console.log(JSON.stringify(G.world.stats())); }); },
  tip: async p => { await seeded(4, 0)(p); const [x, y] = await p.evaluate(() => { const G = window.__garden; return G.world.project(G.S.buds[0].n, .5); }); await p.mouse.move(x, y); await p.waitForTimeout(400); },
  book: async p => { await p.click('#openBook'); await p.waitForTimeout(1200); }, shed: async p => { await p.click('#openShed'); }, goals: async p => { await p.click('#openGoals'); }, trials: async p => { await p.click('[data-m=trials]'); },
  offer: async p => { await p.click('[data-m=endless]'); await p.evaluate(() => { const G = window.__garden; G.S.bloom = 4; G.S.offer = null; const b = G.S.buds[0]; b.n = 31; G.S.links['31-38'] = { l: 3, idle: 0 }; G.S.path = [38, 31]; G.draw(); }); await p.click('#go'); await p.waitForSelector('[data-b]', { timeout: 60000 }); await p.waitForTimeout(800); },
};
(async () => {
  await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/`; const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const n of only.length ? only : Object.keys(shots)) {
    const c = await b.newContext({ viewport: { width: +process.env.VW || 390, height: +process.env.VH || 844 }, deviceScaleFactor: +process.env.DPR || 1, hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => console.log(n, 'PAGEERROR', e.message)); p.on('console', m => (m.type() === 'error' || m.text()[0] === '{') && console.log(n, 'console', m.text().slice(0, 600)));
    await p.goto(url); await p.waitForTimeout(1800); try { await shots[n](p); await p.waitForTimeout(500); } catch (e) { console.log(n, 'FAILED', e.message.slice(0, 300)); }
    if (!p.isClosed()) await p.screenshot({ path: path.join(out, n + '.png') }); await c.close();
  }
  await b.close(); srv.close();
})();
