import * as E from './engine.js';
import { FLOWERS, BOONS, POWERS, UPGRADES, MILESTONES, MODES, SEASONS, TRIALS } from './data.js';
import { createScene, calm } from './scene.js';
import * as store from './store.js';
import { play, unlock, setSound } from './audio.js';

const $ = id => document.getElementById(id);
const ICON = {
  menu: '<path d="M8 5v14M16 5v14"/>', undo: '<path d="M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2"/>', bolt: '<path class="f" d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  root: '<path d="M12 3v6M12 9c0 5-6 4-7 11M12 9c0 5 6 4 7 11M12 9v12"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  sprout: '<path d="M12 21v-9M12 12c0-5-4-7-8-7 0 5 3 7 8 7zM12 15c0-4 3-6 8-6 0 4-3 6-8 6z"/>', soil: '<path d="M3 11c3-3 6-3 9 0s6 3 9 0M3 17c3-3 6-3 9 0s6 3 9 0"/>', moon: '<path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
  heart: '<path class="f" d="M12 21C5 15 3 12 3 8.500A4.700 4.700 0 0 1 12 6a4.700 4.700 0 0 1 9 2.500C21 12 19 15 12 21z"/>', weave: '<path d="M4 4l16 16M20 4l-6 6M10 14l-6 6"/>', star: '<path class="f" d="m12 2 3 7 7 .6-5.400 4.700 1.700 7.200L12 17.600 5.700 21.500l1.700-7.200L2 9.600 9 9z"/>',
  moth: '<path d="M12 7v11M12 9C9 3 3 4 3 8s4 5 9 4M12 9c3-6 9-5 9-1s-4 5-9 4M12 13c-4 0-6 3-5 6 3 1 5-2 5-4M12 13c4 0 6 3 5 6-3 1-5-2-5-4"/>', drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  rain: '<path d="M7 14a4 4 0 0 1 0-8 5 5 0 0 1 9-1 4 4 0 0 1 1 9M8 18l-1 3M13 17l-1 4M18 18l-1 3"/>', can: '<path d="M6 10h9v10H6zM15 13l6-5M19 6l4 4M8 10c0-5 6-5 6 0"/>',
  house: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>', flag: '<path d="M6 21V4c5-3 8 3 13 0v9c-5 3-8-3-13 0"/>', book: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.400c-.8.4-1 .9-1 1.600M12 17v.1"/>',
  check: '<path d="m5 13 4 4L19 7"/>', lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>', petal: '<path class="f" d="M12 2c5 5 6 9 6 12a6 6 0 0 1-12 0c0-3 1-7 6-12z"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM17 9c1.500 2 1.500 4 0 6M19.500 6.500c3 3.500 3 7.500 0 11"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
let S = null, ui = { mode: 'grow', sel: null, busy: false, aim: false }, world, msg = '', sheetClose = null, toastT = 0;
const me = () => store.me;

// ---------- progress
const bump = (k, v) => { me().stats[k] = Math.max(me().stats[k] || 0, v); }, add = (k, v) => { me().stats[k] = (me().stats[k] || 0) + v; };
const earn = n => { me().earned += n; };
const toasts = [];
function toast(title, sub = '') { toasts.push([title, sub]); if (toasts.length === 1) nextToast(); }
function nextToast() { const [a, b] = toasts[0], t = $('toast'); t.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; t.append(s); } t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => { toasts.shift(); if (toasts.length) nextToast(); }, 350); }, 2300); }
function checkMilestones() {
  me().stats.kinds = Object.keys(me().seen).length;
  me().stats.stars = Object.entries(me().best.trials).reduce((s, [i, t]) => s + E.trialStars(+i, t), 0);
  for (const m of MILESTONES) if (!me().done.includes(m.id) && (me().stats[m.stat] || 0) >= m.goal) {
    me().done.push(m.id); earn(m.nectar);
    toast(m.name, (m.flower ? FLOWERS[m.flower].name + ' can now grow. ' : '') + `+${m.nectar} nectar`);
    if (m.flower && S && !S.over && S.mode !== 'daily' && S.mode !== 'trials' && !S.flowers.includes(m.flower)) S.flowers.push(m.flower);
  }
  store.save();
}

// ---------- runs
function begin(mode, trial = 0) {
  const now = new Date();
  const seed = mode === 'daily' ? E.daySeed(now) : (Math.random() * 2 ** 31) | 0;
  S = E.newRun(mode, { seed, trial, flowers: mode === 'daily' ? Object.keys(FLOWERS) : store.unlocked(), upgrades: me().up });
  if (mode === 'daily') S.day = E.dayKey(now);
  enter();
}
function enter() {
  closeSheet(); Object.assign(ui, { mode: 'grow', sel: null, busy: false, aim: false });
  document.body.classList.remove('title', 'busy'); world.setSeason(S.season, false); world.setView('play');
  msg = !me().taught ? 'Drag from the golden heart to grow roots toward the bud.' : S.mode === 'trials' ? `${TRIALS[S.trial].name}: open every bud. 3 stars in ${TRIALS[S.trial].par}.` : 'Grow roots toward the buds.';
  store.saveRun(S); draw(); layout(); if (S.offer) offer();
}
function goHome() { closeSheet(); if (S) store.saveRun(S); S = null; document.body.classList.add('title'); world.setView('title'); world.setSeason(0); home(); }

async function end() {
  if (!S || ui.busy || S.offer || S.over) return;
  unlock(); ui.busy = true; ui.sel = null; ui.aim = false; document.body.classList.add('busy');
  const run = S, before = { buds: run.buds }, ev = E.endTurn(run); shownBuds = before.buds;
  add('blooms', ev.blooms.length); add('dew', ev.dew.length); bump('combo', run.combo); if (run.mode === 'endless') bump('season', run.stage);
  for (const b of ev.blooms) me().seen[b.type] = (me().seen[b.type] || 0) + 1;
  if (run.mode !== 'zen' && run.mode !== 'trials') earn(ev.blooms.length + (ev.season !== null ? 5 : 0));
  if (ev.blooms.length) me().taught = true;
  if (run.over) settle(run);
  store.save(); store.saveRun(run); // saved before the animation, so closing the app mid-turn loses nothing
  await world.fire(ev, (kind, d) => {
    if (kind === 'step') play.step(d);
    if (kind === 'dew') { play.dew(); }
    if (kind === 'bloom') { play.bloom(d.mult); floatPts(d); shownBuds = shownBuds.filter(b => b.id !== d.id); }
    if (kind === 'hit') play.dew();
    if (kind === 'wilt') { play.wilt(); shownBuds = shownBuds.filter(b => !d.some(w => w.id === b.id)); }
  });
  shownBuds = null; ui.busy = false; document.body.classList.remove('busy'); ui.mode = 'grow';
  if (S !== run) return;
  const last = ev.blooms[ev.blooms.length - 1];
  msg = ev.wilts.length ? (run.mode === 'daily' ? 'A bud wilted: 1 point lost.' : 'A bud wilted.') : ev.encore ? 'Encore! The other buds did not age.' : ev.blooms.length > 1 ? `${ev.blooms.length} in one spark!`
    : last ? FLOWERS[last.type].name + (['poppy', 'bluebell', 'dandelion', 'lotus'].includes(last.type) ? ': ' + { poppy: '+3 energy this turn.', bluebell: 'other buds wait longer.', dandelion: '+2 roots this turn.', lotus: 'its roots are thick now.' }[last.type] : ' opened.')
    : ev.hits.length ? 'The rose loosens. One more spark.' : ev.stone !== null ? 'A stone has surfaced.' : 'The garden rests.';
  if (ev.season !== null) { world.setSeason(ev.season); play.season(); world.celebrate(); }
  checkMilestones(); store.saveRun(run); draw();
  if (run.over) setTimeout(() => S === run && finish(run), calm ? 0 : 500); else if (run.offer) setTimeout(() => S === run && offer(), calm ? 0 : 900);
}
function settle(run) {
  const b = me().best; run.record = false;
  if (run.mode === 'endless' && run.score > b.endless) { b.endless = run.score; run.record = true; }
  if (run.mode === 'daily') { if (!(run.day in b.daily)) add('dailies', 1); if (run.score > (b.daily[run.day] ?? -1)) { b.daily[run.day] = run.score; run.record = true; } }
  if (run.mode === 'trials') { const t = run.turn - 1, old = b.trials[run.trial], was = old ? E.trialStars(run.trial, old) : 0, now = E.trialStars(run.trial, t); if (!old || t < old) b.trials[run.trial] = t; earn(Math.max(0, now - was) * 5); run.stars = now; }
}

// ---------- drawing the interface
let shownBuds = null;
function draw() {
  if (!S) return;
  if (!ui.busy) world.sync(S, ui);
  const t = S.mode === 'trials', z = S.mode === 'zen';
  $('score').innerHTML = t ? `<b>${S.turn}</b><span>turn, par ${TRIALS[S.trial].par}</span>` : `<b>${S.score}</b><span>${S.mode === 'daily' ? `turn ${Math.min(S.turn, E.DAILY_TURNS)} of ${E.DAILY_TURNS}` : `turn ${S.turn}`}</span>`;
  $('petals').hidden = S.mode !== 'endless'; $('petals').innerHTML = Array.from({ length: S.lives }, (_, i) => icon('petal').replace('class="i"', `class="i ${i < S.lives - S.wilt ? '' : 'lost'}"`)).join('');
  $('petals').setAttribute('aria-label', `${Math.max(0, S.lives - S.wilt)} of ${S.lives} heart petals left`);
  const g = E.seasonGoal(S.stage), p = S.stage ? E.seasonGoal(S.stage - 1) : 0, tot = t ? TRIALS[S.trial].buds.length : 0;
  $('year').firstElementChild.style.width = (t ? S.bloom / tot : Math.min(1, (S.bloom - p) / (g - p))) * 100 + '%';
  $('year').lastElementChild.textContent = t ? `${S.bloom} of ${tot} open` : `${SEASONS[S.season]}: ${Math.max(0, g - S.bloom)} bloom${g - S.bloom === 1 ? '' : 's'} to ${SEASONS[(S.season + 1) % 4].toLowerCase()}`;
  $('msg').textContent = msg;
  const max = E.energyMax(S), left = Math.max(0, E.energyLeft(S, S.path)), top = Math.max(max, left);
  $('energy').innerHTML = icon('bolt') + Array.from({ length: top }, (_, i) => `<i class="${i < left ? 'on' : 'use'}"></i>`).join('') + `<b>${left}</b>`; $('energy').setAttribute('aria-label', `${left} energy left`);
  $('powers').hidden = t;
  $('powers').innerHTML = Object.entries(POWERS).map(([id, w]) => `<button data-p="${id}" class="${ui.aim && id === 'water' ? 'on' : ''}" ${S.powers[id] ? '' : 'disabled'} aria-label="${w.name}: ${w.text} ${S.powers[id]} left">${icon(w.icon)}<span>${{ water: 'Water', sun: 'Sun', seeds: 'Seeds' }[id]}</span><b>${S.powers[id]}</b></button>`).join('');
  const roots = E.rootLimit(S) - S.added.length;
  $('grow').innerHTML = icon('sprout') + ` Grow ${roots}`; $('spark').innerHTML = icon('bolt') + ' Spark';
  for (const m of ['grow', 'spark']) { $(m).classList.toggle('on', ui.mode === m); $(m).setAttribute('aria-pressed', ui.mode === m); }
  $('undo').disabled = !S.added.length && S.path.length < 2;
  const fire = S.path.length > 1; $('go').textContent = fire ? 'Fire' : 'End turn'; $('go').classList.toggle('fire', fire);
  tags();
}
const tagEls = new Map();
function tags() {
  const list = S ? shownBuds || S.buds : [], old = S && (S.mode === 'zen' || S.mode === 'trials');
  for (const [id, e] of tagEls) if (!list.some(b => b.id === id)) { e.remove(); tagEls.delete(id); }
  for (const b of list) { let e = tagEls.get(b.id); if (old && b.type !== 'rose') continue; if (!e) { e = document.createElement('div'); e.style.setProperty('--c', FLOWERS[b.type].color); $('tags').append(e); tagEls.set(b.id, e); } e.textContent = old ? '×' + b.need : b.t; e.classList.toggle('now', !old && b.t < 2); }
}
function placeTags() { if (!S) return; for (const [id, e] of tagEls) { const p = world.budTop(id); e.style.display = p ? '' : 'none'; if (p) e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; } }
function floatPts(d) { const e = document.createElement('div'), [x, y] = world.project(d.n, 1.2); e.className = 'pts'; e.textContent = S?.mode === 'trials' ? '' : `+${d.pts}`; e.style.transform = `translate(${x}px,${y}px)`; $('tags').append(e); setTimeout(() => e.remove(), 1250); }
function layout() { const h = $('hud').getBoundingClientRect(), d = $('deck').getBoundingClientRect(); world.resize({ top: h.bottom + 6, bottom: innerHeight - d.top + 2 }); }

// ---------- touch: drag or tap, in either tool
const say = (m, bad) => { msg = m; if (bad) play.no(); };
const describe = b => { const f = FLOWERS[b.type]; return `${f.name}: ${f.text}`; };
function growTo(a, b) {
  const bad = E.grow(S, a, b); if (bad) return bad;
  play.grow(S.added.length); const left = E.rootLimit(S) - S.added.length;
  if (left) msg = `${left} more root${left > 1 ? 's' : ''} this turn.`; else { ui.mode = 'spark'; ui.sel = null; msg = me().taught ? 'Roots done. Tap where the spark should go.' : 'Now tap the furthest root you can reach, then Fire.'; }
  return '';
}
function traceTo(n, tapped) {
  const last = S.path[S.path.length - 1];
  let bad = E.trace(S, n);
  if (bad && !tapped && E.dist(last, n) === 1 && !E.growProblem(S, last, n)) { growTo(last, n); bad = E.trace(S, n); }
  if (bad) { say(bad, true); return; }
  play.trace(S.path.length);
  const k = S.path.filter(x => S.buds.some(b => b.n === x)).length;
  msg = k ? (k > 1 ? `This spark reaches ${k} buds. Fire!` : 'This spark reaches a bud. Fire!') : S.path.length > 1 ? 'Each root the spark crosses grows thicker and cheaper.' : 'Tap where the spark should go.';
}
let drag = null;
function down(e) {
  if (!S || ui.busy || S.over || S.offer || drag) return;
  unlock(); const n = world.pick(e.clientX, e.clientY); if (n < 0) return;
  drag = { id: e.pointerId, from: n, moved: false, prevSel: ui.sel }; try { $('world').setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  if (!ui.aim && ui.mode === 'grow') { ui.sel = n; draw(); }
}
function move(e) {
  if (!drag || e.pointerId !== drag.id || ui.aim || !S || ui.busy) return;
  const n = world.pick(e.clientX, e.clientY, .4); if (n < 0 || n === drag.from) return;
  if (ui.mode === 'grow') {
    if (E.dist(drag.from, n) !== 1) return;
    if (!S.links[E.key(drag.from, n)]) { const bad = growTo(drag.from, n); if (bad) { if (drag.bad !== n) say(bad, true); drag.bad = n; drag.moved = true; draw(); return; } }
    if (ui.mode === 'spark') drag.done = true; else ui.sel = n;
  } else if (!drag.done) { if (!drag.moved && !S.path.includes(n) && S.path.includes(drag.from)) E.trace(S, drag.from); traceTo(n, false); } else return;
  drag.from = n; drag.moved = true; draw();
}
function up(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { from: n, moved, prevSel } = drag; drag = null; if (!S || ui.busy) return;
  if (moved) { if (ui.mode === 'grow') ui.sel = null; draw(); store.saveRun(S); return; }
  const b = S.buds.find(b => b.n === n);
  if (ui.aim) { ui.aim = false; if (b && E.usePower(S, 'water', n)) { play.dew(); msg = `${FLOWERS[b.type].name} will wait 2 turns longer.`; } else say('Tap a bud to water it.', true); }
  else if (ui.mode === 'grow') {
    if (prevSel === n) ui.sel = null;
    else if (prevSel != null && E.dist(prevSel, n) === 1 && !S.links[E.key(prevSel, n)]) { const bad = growTo(prevSel, n); if (bad) say(bad, true); else if (ui.mode === 'grow') ui.sel = n; }
    else { play.tap(); if (b) msg = describe(b); else if (S.dew.includes(n)) msg = `Dewdrop: a spark that passes gets +${E.dewValue(S)} energy.`; else if (S.stones.includes(n)) { msg = 'Stone: roots can’t pass here.'; ui.sel = null; } else msg = 'Tap or drag to a neighbor to grow a root.'; }
  } else traceTo(n, true);
  draw(); store.saveRun(S);
}

// ---------- sheets
function openSheet(title, body, { foot = [], close = true, onBody } = {}) {
  sheetClose = close; $('sheetTitle').textContent = title; $('sheetBody').innerHTML = body; $('sheetFoot').innerHTML = '';
  for (const [label, fn, main] of foot) { const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main'; b.onclick = () => { unlock(); play.tap(); fn(); }; $('sheetFoot').append(b); }
  $('sheetBody').onclick = onBody || null; $('veil').hidden = $('sheet').hidden = false; $('sheet').style.animation = 'none'; void $('sheet').offsetWidth; $('sheet').style.animation = ''; $('sheetBody').scrollTop = 0;
  ($('sheet').querySelector('#sheetFoot .main') || $('sheet').querySelector('button'))?.focus({ preventScroll: true });
}
function closeSheet() { $('veil').hidden = $('sheet').hidden = true; sheetClose = null; }
const rowHtml = ({ pic, name, text, side = '', cls = '', tag = 'div', attr = '', extra = '' }) => `<${tag} class="row ${cls}" ${attr}><span class="pic">${pic}</span><span><b>${name}</b><small>${text}</small>${extra}</span><span class="side">${side}</span></${tag}>`;

function offer() {
  if (!S?.offer) return;
  openSheet(S.turn === 1 ? 'Head start' : `${SEASONS[S.season]} arrives`, `<p>Choose a boon to keep for this garden.${S.turn > 1 ? ' Every power also gains a charge.' : ''}</p><div class="rows">` + S.offer.map(id => rowHtml({ pic: icon(BOONS[id].icon), name: BOONS[id].name, text: BOONS[id].text, side: S.boons[id] ? `Level ${S.boons[id] + 1}` : '', tag: 'button', attr: `data-b="${id}"` })).join('') + '</div>',
    { close: false, onBody: e => { const b = e.target.closest('[data-b]'); if (!b) return; unlock(); play.bloom(1); E.takeBoon(S, b.dataset.b); msg = BOONS[b.dataset.b].name + ': ' + BOONS[b.dataset.b].text; closeSheet(); store.saveRun(S); draw(); } });
}
function finish(run) {
  const again = () => run.mode === 'trials' ? begin('trials', run.trial) : begin(run.mode);
  if (run.mode === 'trials') {
    const t = run.turn - 1; play.season(); world.celebrate();
    openSheet(TRIALS[run.trial].name, `<div class="cells" style="margin:8px 0">${[1, 2, 3].map(i => `<div style="text-align:center;font-size:44px" class="${i <= run.stars ? 'stars' : 'off'}">${icon('star')}</div>`).join('')}</div><p style="text-align:center">Opened in ${t} turn${t > 1 ? 's' : ''}. Three stars: ${TRIALS[run.trial].par}.</p>`,
      { close: false, foot: [['Trials', () => { goHome(); trials(); }], ['Again', again, run.stars < 3], ...(run.trial < 11 ? [['Next', () => begin('trials', run.trial + 1), run.stars === 3]] : [])] });
    return;
  }
  play.end();
  openSheet(run.record ? 'Your best garden yet' : run.mode === 'daily' ? 'Day’s end' : 'The garden sleeps', `<div class="sum"><div><b>${run.score}</b>points</div><div><b>${run.bloom}</b>blooms</div><div><b>${run.combo}</b>best spark</div></div><p style="margin-top:12px">${run.mode === 'daily' ? `Today’s best: ${me().best.daily[run.day]}. A new garden grows tomorrow.` : `Best: ${me().best.endless} points. You have ${store.nectar()} nectar for the greenhouse.`}</p>`,
    { close: false, foot: [['Home', goHome], ...(run.mode === 'endless' ? [['Greenhouse', () => { goHome(); shed(); }]] : []), ['Play again', again, true]] });
}
function shed() {
  openSheet('Greenhouse', `<p>You have <b>${store.nectar()} nectar</b>. Upgrades are permanent in Four Seasons and Stillwater.</p><div class="rows">` + Object.entries(UPGRADES).map(([id, u]) => { const n = me().up[id] || 0, c = u.cost[n]; return rowHtml({ pic: icon({ petals: 'petal', spark: 'sun', tools: 'can', gift: 'sprout', choice: 'star' }[id]), name: u.name, text: u.text + (u.cost.length > 1 ? ` Level ${n} of ${u.cost.length}.` : ''), side: c === undefined ? 'Owned' : `<button class="buy" data-u="${id}" ${c > store.nectar() ? 'disabled' : ''} aria-label="Buy ${u.name} for ${c} nectar">${c}</button>`, cls: c === undefined ? 'done' : '' }); }).join('') + '</div>',
    { foot: [['Close', closeSheet, true]], onBody: e => { const b = e.target.closest('[data-u]'); if (!b || b.disabled) return; const id = b.dataset.u, n = me().up[id] || 0; if (UPGRADES[id].cost[n] > store.nectar()) return; me().up[id] = n + 1; unlock(); play.bloom(2); store.save(); home(); shed(); } });
}
function goals() {
  openSheet('Milestones', '<div class="rows">' + MILESTONES.map(m => { const v = Math.min(m.goal, me().stats[m.stat] || 0), d = me().done.includes(m.id); const what = { blooms: `Open ${m.goal} flowers`, combo: 'Reach them with a single spark', season: 'In Four Seasons', dew: 'Pass sparks through dew', stars: 'In Trials', dailies: 'One per day counts', kinds: 'Open each kind once' }[m.stat]; return rowHtml({ pic: icon(d ? 'check' : m.flower ? 'sprout' : 'flag'), cls: d ? 'done' : '', name: m.name, text: what + (m.flower ? `. Unlocks ${FLOWERS[m.flower].name}` : ''), side: d ? 'Done' : `+${m.nectar}`, extra: d ? '' : `<span class="bar" style="display:block" role="img" aria-label="${v} of ${m.goal}"><i style="width:${v / m.goal * 100}%"></i></span>` }); }).join('') + '</div>', { foot: [['Close', closeSheet, true]] });
}
function book() {
  let pics = {}; try { pics = world.portraits(Object.keys(FLOWERS)); } catch { /* icons instead */ }
  const own = store.unlocked();
  openSheet('Flower book', '<div class="rows">' + Object.entries(FLOWERS).map(([id, f]) => { const ok = own.includes(id); return rowHtml({ pic: pics[id] ? `<img src="${pics[id]}" alt="">` : icon('sprout'), cls: ok ? '' : 'locked', name: f.name, text: ok ? f.text : `Unlocks after ${f.unlock} blooms. ${f.text}`, side: me().seen[id] ? `${me().seen[id]} grown` : '' }); }).join('') + '</div>', { foot: [['Close', closeSheet, true]] });
}
function help() {
  openSheet('How to play', `<div class="how"><h3>Grow</h3><p>Drag from light to light to grow roots, starting at the golden heart. You get 2 new roots a turn. Diagonals count, but roots can’t cross each other or pass stones.</p>
    <h3>Spark</h3><p>Tap a bud, or any joined light, to aim the spark there, then press Fire. You get one spark a turn, with 8 energy. A thin root costs 3, a medium one 2, a thick one 1.</p>
    <h3>Tend</h3><p>Every root a spark crosses gets thicker. A root left idle for 2 turns gets thinner, and thin ones disappear.</p>
    <h3>Buds</h3><p>The number is the turns a bud has left. When it runs out the bud wilts and the heart loses a petal. Open several flowers with one spark and the second counts double, the third triple. Tap a bud in Grow to see what it does.</p>
    <h3>Dew</h3><p>A spark that passes a dewdrop gains 2 energy on the way.</p>
    <h3>Seasons</h3><p>As flowers open the season turns. You pick a boon and gain powers, but more buds and stones appear.</p></div>`, { foot: [['Got it', closeSheet, true]] });
}
function trials() {
  openSheet('Trials', `<p>${MODES.trials.text} Nothing wilts here.</p><div class="cells">` + TRIALS.map((t, i) => { const b = me().best.trials[i], s = b ? E.trialStars(i, b) : 0; return `<button data-t="${i}" aria-label="${t.name}, ${s} of 3 stars">${t.name}<span class="stars">${[1, 2, 3].map(k => `<span class="${k <= s ? '' : 'off'}">${icon('star')}</span>`).join('')}</span></button>`; }).join('') + '</div>',
    { foot: [['Close', closeSheet]], onBody: e => { const b = e.target.closest('[data-t]'); if (b) { unlock(); play.tap(); begin('trials', +b.dataset.t); } } });
}
function pause() {
  if (!S || ui.busy) return; play.tap();
  const have = Object.keys(S.boons);
  openSheet('Paused', `<p>${MODES[S.mode].name}. Your garden is saved, so you can come back any time.</p>` + (have.length ? '<div class="rows">' + have.map(id => rowHtml({ pic: icon(BOONS[id].icon), name: BOONS[id].name, text: BOONS[id].text, side: S.boons[id] > 1 ? '×' + S.boons[id] : '' })).join('') + '</div>' : S.mode === 'trials' ? '' : '<p>You have no boons yet. The first comes when the season turns.</p>') + `<div class="rows" style="margin-top:9px">${rowHtml({ pic: icon('sound'), name: 'Sound', text: 'Music, chimes and vibration', side: `<button class="buy" data-s>${me().sound ? 'On' : 'Off'}</button>` })}${rowHtml({ pic: icon('help'), name: 'How to play', text: 'Rules in one page', tag: 'button', attr: 'data-h' })}${rowHtml({ pic: icon('undo'), name: 'Start over', text: 'Give up this garden and plant a new one', side: '<button class="buy" data-r>Restart</button>' })}</div>`,
    { foot: [['Home', goHome], ['Keep playing', closeSheet, true]], onBody: e => {
      if (e.target.closest('[data-s]')) { me().sound = !me().sound; setSound(me().sound); store.save(); e.target.textContent = me().sound ? 'On' : 'Off'; }
      else if (e.target.closest('[data-h]')) help();
      else if (e.target.closest('[data-r]')) { const b = e.target; if (b.dataset.sure || S.turn < 3 || S.mode === 'trials') begin(S.mode, S.trial); else { b.dataset.sure = 1; b.textContent = 'Sure?'; } }
    } });
}
function home() {
  const r = store.runs, today = E.dayKey(new Date()), d = me().best.daily[today]; if (r.daily && r.daily.day !== today) store.dropRun('daily');
  const stars = me().stats.stars || 0;
  $('modes').innerHTML = `<button class="main" data-m="endless">${r.endless ? 'Continue' : 'Play'} Four Seasons<small>${r.endless ? `${SEASONS[r.endless.season]}, turn ${r.endless.turn}, ${r.endless.score} points` : me().best.endless ? `Best ${me().best.endless} points` : 'Grow, spark, bloom'}</small></button>
    <button data-m="daily">Daily<small>${r.daily ? `Turn ${r.daily.turn} of ${E.DAILY_TURNS}` : d !== undefined ? `Best ${d}` : 'New today'}</small></button><button data-m="trials">Trials<small>${stars} of 36 stars</small></button><button data-m="zen">Stillwater<small>${r.zen ? `${r.zen.bloom} blooms` : 'No wilting'}</small></button>`;
  const can = Object.entries(UPGRADES).some(([id, u]) => u.cost[me().up[id] || 0] <= store.nectar());
  $('openShed').innerHTML = icon('house') + 'Greenhouse'; $('openShed').classList.toggle('dot', can); $('openGoals').innerHTML = icon('flag') + 'Milestones'; $('openBook').innerHTML = icon('book') + 'Flowers'; $('openHelp').innerHTML = icon('help') + 'Rules';
}

// ---------- start
function boot(d) {
  store.restore(d); setSound(me().sound);
  try { world = createScene($('world')); } catch (e) { console.error(e); $('fail').hidden = false; return; }
  $('menu').innerHTML = icon('menu'); $('undo').innerHTML = icon('undo');
  $('modes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; unlock(); play.tap(); const m = b.dataset.m; if (m === 'trials') trials(); else if (store.runs[m]) { S = store.runs[m]; enter(); msg = 'Welcome back.'; draw(); } else begin(m); };
  for (const [id, f] of [['openShed', shed], ['openGoals', goals], ['openBook', book], ['openHelp', help]]) $(id).onclick = () => { unlock(); play.tap(); f(); };
  $('menu').onclick = pause; $('go').onclick = end; $('veil').onclick = () => sheetClose && closeSheet();
  for (const m of ['grow', 'spark']) $(m).onclick = () => { if (!S) return; unlock(); play.tap(); ui.mode = m; ui.sel = null; ui.aim = false; msg = m === 'grow' ? 'Drag between lights to grow roots.' : 'Tap where the spark should go.'; draw(); };
  $('undo').onclick = () => { if (!S || ui.busy) return; if (S.path.length > 1) S.path = [S.path[0]]; else E.ungrow(S); ui.sel = null; play.tap(); msg = 'Undone.'; draw(); store.saveRun(S); };
  $('powers').onclick = e => { const b = e.target.closest('[data-p]'); if (!b || b.disabled || ui.busy) return; unlock(); const id = b.dataset.p; if (id === 'water') { ui.aim = !ui.aim; msg = ui.aim ? 'Tap the bud to water.' : 'Put the can away.'; } else { E.usePower(S, id); play.bloom(0); ui.mode = id === 'seeds' ? 'grow' : 'spark'; msg = POWERS[id].text; } draw(); store.saveRun(S); };
  const c = $('world'); c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { drag = null; ui.sel = null; draw(); });
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (S) store.saveRun(S); }); c.addEventListener('webglcontextrestored', () => location.reload());
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('sheet').hidden) sheetClose && closeSheet(); else pause(); } });
  new ResizeObserver(() => { if (world) S ? layout() : world.resize(); }).observe(c); world.onFrame(placeTags);
  home(); checkMilestones(); store.connect(() => { setSound(me().sound); checkMilestones(); if (!S) home(); });
  if (d?.playing && store.runs[d.playing]) { S = store.runs[d.playing]; enter(); }
  window.__garden = { get S() { return S; }, ui, world, draw }; // handy in the console and used by tools/shots.cjs
  if ('serviceWorker' in navigator && !window.claude && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ me: store.me, runs: store.runs, playing: S?.mode }));
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
