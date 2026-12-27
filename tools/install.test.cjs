// The hosted app: runs from a sub-folder like GitHub Pages, moves a save in by code, and opens offline.
const test = require('node:test'), assert = require('node:assert/strict'), { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
test('installs from a sub-folder, takes a progress code, works offline', { timeout: 60000 }, async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = u.startsWith('/GameDesign/') && path.join(root, u.slice(12) || 'index.html'); fs.readFile(f || '/none', (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f || '')] || 'text/plain' }); r.end(b || ''); }); });
  await new Promise(k => srv.listen(0, k)); const url = `http://localhost:${srv.address().port}/GameDesign/`, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, reducedMotion: 'reduce' }), p = await c.newPage(), errs = [], missing = []; p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && missing.push(r.url()));
  await p.goto(url); await p.waitForFunction(() => window.__garden); await p.evaluate(() => navigator.serviceWorker.ready);
  await p.click('#openHelp'); await p.fill('#code', 'nonsense'); await p.click('[data-load]'); assert.match(await p.textContent('#moved'), /isn’t/);
  await p.fill('#code', 'SG1.' + btoa(JSON.stringify({ v: 1, era: 1, earned: 528, up: { spark: 2 }, stats: { blooms: 88 }, best: { endless: 0, daily: {}, trials: { 0: 1 } }, done: ['b10'] }))); await p.click('[data-load]'); assert.match(await p.textContent('#moved'), /Done/); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.click('[data-copy]'); assert.match(await p.inputValue('#code'), /^SG1\./);
  await c.setOffline(true); srv.close(); srv.closeAllConnections(); await p.reload(); await p.waitForFunction(() => window.__garden); await p.click('[data-m=endless]'); assert.equal(await p.evaluate(() => __garden.S.baseEnergy), 10); assert.equal(await p.evaluate(() => document.fonts.check('20px Sketch')), true);
  assert.deepEqual(errs, []); assert.deepEqual(missing, []); await b.close();
});
test('an update never mixes old and new files, though the host lets browsers keep files for 10 minutes', { timeout: 45000 }, async () => {
  // Like GitHub Pages, except main.js has just expired: the old site had no icon names in data.js, the new one does.
  let updated = false;
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].slice(1) || 'index.html'; fs.readFile(path.join(root, u), (e, b) => {
    if (u === 'js/data.js' && !updated) b = Buffer.from(String(b).replace(/ icon: '(petal|sun|can|sprout|star|pond|swap)',(?= +cost)/g, ''));
    r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(u)] || 'text/plain', 'cache-control': `max-age=${u === 'js/main.js' ? 0 : 600}` }); r.end(b || ''); }); });
  await new Promise(k => srv.listen(0, k)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 360, height: 640 }, reducedMotion: 'reduce' })).newPage(), icons = async () => { await p.waitForFunction(() => window.__garden); await p.click('#openShed'); return p.locator('#sheetBody .pic svg:has(path, circle)').count(); }; p.setDefaultTimeout(15000);
  await p.goto(`http://localhost:${srv.address().port}/`); assert.equal(await icons(), 0, 'the old data has no icons'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
  updated = true; await p.reload(); assert.equal(await icons(), 7, 'the update arrives whole'); await b.close(); srv.close(); srv.closeAllConnections();
});
