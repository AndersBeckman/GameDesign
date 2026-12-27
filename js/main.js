import * as E from './engine.js';
import { FLOWERS, BOONS, POWERS, UPGRADES, MILESTONES, MODES, SEASONS, WEATHER, TRIALS, COMMON, ISLES, PERKS, PRESTIGE_BAR, FIRST_SET, UNDER_NECTAR } from './data.js';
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
  snow: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 3.500l3 3 3-3M9 20.500l3-3 3 3"/>', heat: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-9z"/>',
  pond: '<path d="M12 2c2.500 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1.500-4 4-7z"/><path d="M8 15.500c-3 .5-5 1.500-5 2.800C3 20.300 7 22 12 22s9-1.700 9-3.700c0-1.300-2-2.300-5-2.800M9 18.500h6"/>', swap: '<path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5"/>',
  check: '<path d="m5 13 4 4L19 7"/>', lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>', petal: '<path class="f" d="M12 2c5 5 6 9 6 12a6 6 0 0 1-12 0c0-3 1-7 6-12z"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM17 9c1.500 2 1.500 4 0 6M19.500 6.500c3 3.500 3 7.500 0 11"/>',
};
// Pencil doodles for the title buttons.
const DOODLE = {
  endless: ['0 0 92 104', '<path d="M46 104c-2-16 2-26-1-40M45 65c0-2 1-4 1-6M44 88c-10-1-17-7-19-15 10 0 17 5 19 15zM46 92c8-3 15-10 16-18-9 1-15 8-16 18zM27 75l15 11M60 77 47 90"/><circle cx="46" cy="40" r="8"/><circle cx="45.500" cy="40.500" r="6.500"/><path d="M43 38h.1M47 41h.1M44 43h.1M49 38h.1M46 36h.1"/>' + Array.from({ length: 11 }, (_, i) => `<g transform="rotate(${i * 32.7} 46 40)"><path d="M43 31c-4-8-3-17 3-21 5 4 7 13 3 21M46 29c0-5 0-9 .5-13"/></g>`).join('')],
  daily: ['0 0 46 46', '<circle cx="23" cy="23" r="9"/><path d="M15 20c4 3 12 3 16-1M16 26c4 2 10 2 14 0M23 4v6M23 36v6M4 23h6M36 23h6M9.500 9.500l4.500 4.500M32 32l4.500 4.500M36.500 9.500 32 14M14 32l-4.500 4.500M16 5l1.500 5M41 16l-5 1.500M30 41l-1.500-5"/>'],
  trials: ['0 0 46 46', '<path d="M6 38c4-10 10-4 14-12s-2-12 6-15M26 11l3-7 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-4zM29 8l1 11M25 12l10 4"/><circle cx="6" cy="38" r="2.500"/><circle cx="19" cy="28" r="2.500"/><path d="M34 34l3 3M37 34l-3 3M10 24l2 2M12 24l-2 2"/>'],
  isle: ['0 0 60 46', '<path d="M3 34c5-3 8 2 13 0s8 2 13 0 8 2 13 0 8 2 15-1M8 31c3-9 9-11 13-3M27 31c2-15 14-18 20 0M37 19V8l8 3-8 3M13 25V14M13 14c-4-3-7-1-8 2M13 14c4-3 7-1 8 2M12 41c5-2 9 2 14 0s9 1 14-1"/>'],
  zen: ['0 0 46 46', '<path d="M23 30c-9 0-15-4-17-9 6-1 10 1 13 4-2-6 0-12 4-17 4 5 6 11 4 17 3-3 7-5 13-4-2 5-8 9-17 9zM23 12v14M13 23l7 5M33 23l-7 5M3 35c6-3 11 3 18 0s13 3 22-1M10 41c6-2 10 2 15 0s8 1 12-1"/>'],
};
const doodle = m => `<svg class="doodle" viewBox="${DOODLE[m][0]}" aria-hidden="true">${DOODLE[m][1]}</svg>`;
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
let S = null, ui = { sel: null, busy: false, aim: false }, world, msg = '', sheetClose = null, toastT = 0;
const me = () => store.me;

// ---------- progress
const bump = (k, v) => { me().stats[k] = Math.max(me().stats[k] || 0, v); }, add = (k, v) => { me().stats[k] = (me().stats[k] || 0) + v; };
const earn = n => { me().earned += n; };
const toasts = [];
function toast(title, sub = '') { toasts.push([title, sub]); if (toasts.length === 1) nextToast(); }
function nextToast() { const [a, b] = toasts[0], t = $('toast'); t.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; t.append(s); } t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => { toasts.shift(); if (toasts.length) nextToast(); }, 350); }, 2300); }
/** Nectar for each turn under par, once: `under` remembers how many turns of each trial were paid for. */
function payUnder(i, t) {
  const n = E.underPar(i, t) - (me().under[i] || 0); if (n <= 0) return;
  me().under[i] = E.underPar(i, t); earn(n * UNDER_NECTAR); toast(`${TRIALS[i].name}: ${me().under[i]} under par`, `+${n * UNDER_NECTAR} nectar`);
}
const charges = () => MILESTONES.filter(m => m.charge && me().done.includes(m.id)).map(m => m.charge);
function checkMilestones() {
  me().stats.kinds = COMMON.filter(f => me().seen[f]).length; me().stats.isles = Object.keys(me().isles).length;
  me().stats.firstSet = Object.entries(me().best.trials).filter(([i, t]) => i < FIRST_SET && E.trialStars(+i, t) >= 2).length;
  me().stats.stars = Object.entries(me().best.trials).reduce((s, [i, t]) => s + E.trialStars(+i, t), 0);
  me().stats.under = Object.entries(me().best.trials).filter(([i, t]) => E.underPar(+i, t)).length;
  for (const [i, t] of Object.entries(me().best.trials)) payUnder(+i, t); // also pays for pars beaten before this reward existed
  for (const m of MILESTONES) if (!me().done.includes(m.id) && (me().stats[m.stat] || 0) >= m.goal) {
    me().done.push(m.id); earn(m.nectar);
    toast(m.name, (m.flower ? FLOWERS[m.flower].name + ' can now grow. ' : '') + (m.charge ? `Gardens start with 1 more ${POWERS[m.charge].name.toLowerCase()} charge. ` : '') + `+${m.nectar} nectar`);
    if (m.flower && S && !S.over && (S.mode === 'endless' || S.mode === 'zen') && !S.flowers.includes(m.flower)) S.flowers.push(m.flower);
  }
  store.save();
}

// ---------- runs
function begin(mode, trial = 0, isle = 0) {
  const now = new Date();
  const seed = mode === 'daily' ? E.daySeed(now) : (Math.random() * 2 ** 31) | 0;
  S = E.newRun(mode, { seed, trial, isle, perks: me().p, charges: charges(), flowers: mode === 'daily' ? COMMON : store.unlocked(), upgrades: me().up });
  if (mode === 'daily') S.day = E.dayKey(now);
  enter();
}
function enter() {
  closeSheet(); Object.assign(ui, { sel: null, busy: false, aim: false });
  document.body.classList.remove('title', 'busy'); world.setBoard(!!S.big); world.setTheme(S.isle || 0); world.setSeason(S.isle ? 3 + S.isle : S.season, false); world.setView('play'); hideTip();
  msg = S.isle ? ISLES[S.isle - 1].text : !me().taught ? 'Drag from the heart to the bud.' : S.mode === 'trials' ? `${TRIALS[S.trial].name}: open every bud. 3 stars in ${TRIALS[S.trial].par}.` : 'Drag to grow roots. Tap to aim the spark.';
  store.saveRun(S); draw(); layout(); if (S.offer) offer();
}
function goHome() { closeSheet(); if (S) store.saveRun(S); S = null; document.body.classList.add('title'); world.setTheme(0); world.setView('title'); world.setSeason(0); home(); }

async function end() {
  if (!S || ui.busy || S.offer || S.over) return;
  unlock(); hideTip(); ui.busy = true; ui.sel = null; ui.aim = false; document.body.classList.add('busy');
  const run = S, before = { buds: run.buds }, ev = E.endTurn(run); shownBuds = before.buds;
  add('blooms', ev.blooms.length); add('dew', ev.dew.length); bump('combo', run.combo); if (run.mode === 'endless') bump('season', run.stage);
  for (const b of ev.blooms) me().seen[b.type] = (me().seen[b.type] || 0) + 1;
  if (run.mode !== 'zen' && run.mode !== 'trials') { let n = ev.blooms.length + (ev.blooms.length > 1 ? ev.blooms.length - 1 : 0) + (ev.season !== null ? 5 : 0); if (run.isle ? me().p >= 5 : me().p >= 5 && run.mode === 'endless') n = Math.ceil(n * 1.5); earn(n); run.nectar = (run.nectar || 0) + n; } // combos pay extra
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
  shownBuds = null; ui.busy = false; document.body.classList.remove('busy');
  if (S !== run) return;
  const last = ev.blooms[ev.blooms.length - 1];
  msg = ev.wilts.length ? (run.mode === 'daily' ? 'A bud wilted: 1 point lost.' : 'A bud wilted.') : ev.encore ? 'Encore! The other buds did not age.' : ev.blooms.length > 1 ? `${ev.blooms.length} in one spark!`
    : last ? FLOWERS[last.type].name + (['poppy', 'bluebell', 'dandelion', 'lotus'].includes(last.type) ? ': ' + { poppy: '+3 energy this turn.', bluebell: 'other buds wait longer.', dandelion: '+2 roots this turn.', lotus: 'its roots are thick now.' }[last.type] : ' opened.')
    : ev.hits.length ? 'The rose loosens. One more spark.' : ev.stone !== null ? 'A stone has surfaced.' : 'The garden rests.';
  const sp = { iris: 'its roots are thick now.', aster: 'no bud aged this turn.', twin: 'a root reached out to a new bud.', hush: 'the most urgent bud waits longer.', dahlia: `${last?.pts} points this time!`, plum: 'old thin roots cleared for energy.', forget: 'it repeated the last ability.' }[last?.type];
  if (sp && ev.blooms.length === 1 && !ev.wilts.length && !ev.encore) msg = `${FLOWERS[last.type].name}: ${sp}`;
  if (ev.quiet?.length && !ev.wilts.length) msg += ' All is quiet: no bud aged.';
  if (ev.gift) { msg += ` ${E.STREAK} blooming turns in a row: +1 ${POWERS[ev.gift].name.toLowerCase()}!`; play.season(); }
  if (ev.season !== null) { world.setSeason(ev.season); play.season(); world.celebrate(); }
  checkMilestones(); store.saveRun(run); draw();
  if (run.over) setTimeout(() => S === run && finish(run), calm ? 0 : 500); else if (run.offer || ev.season !== null && run.weather?.length) setTimeout(() => S === run && offer(ev.grew), calm ? 0 : ev.grew ? 1500 : 500);
  if (ev.grew) { msg = 'The garden is growing!'; draw(); }
}
function settle(run) {
  const b = me().best; run.record = false;
  if (run.mode === 'endless' && run.score > b.endless) { b.endless = run.score; run.record = true; }
  if (run.mode === 'daily') { if (!(run.day in b.daily)) add('dailies', 1); if (run.score > (b.daily[run.day] ?? -1)) { b.daily[run.day] = run.score; run.record = true; } }
  if (run.isle && run.won) { const t = run.turn - 1, old = me().isles[run.isle]; run.record = !old || t < old; if (!old) { earn(40); run.nectar = (run.nectar || 0) + 40; } me().isles[run.isle] = Math.min(old || 999, t); }
  if (run.mode === 'trials') { const t = run.turn - 1, old = b.trials[run.trial], was = old ? E.trialStars(run.trial, old) : 0, now = E.trialStars(run.trial, t); if (!old || t < old) b.trials[run.trial] = t; earn(Math.max(0, now - was) * 5); run.stars = now; }
}

// ---------- drawing the interface
let shownBuds = null;
function draw() {
  if (!S) return;
  if (!ui.busy) world.sync(S, ui);
  const t = S.mode === 'trials', z = S.mode === 'zen';
  const $s = q => $('score').querySelector(q); const goal = S.isle && ISLES[S.isle - 1].goal; $s('b').textContent = t ? S.turn : goal ? S[goal.stat] : S.score;
  $('petals').hidden = S.mode !== 'endless' && !S.isle; $('petals').innerHTML = Array.from({ length: S.lives }, (_, i) => icon('petal').replace('class="i"', `class="i ${i < S.lives - S.wilt ? '' : 'lost'}"`)).join('');
  $('petals').setAttribute('aria-label', `${Math.max(0, S.lives - S.wilt)} of ${S.lives} heart petals left`);
  const g = E.seasonGoal(S.stage), p = S.stage ? E.seasonGoal(S.stage - 1) : 0, tot = t ? TRIALS[S.trial].buds.length : 0;
  $s('u').style.width = (goal ? Math.min(1, S[goal.stat] / goal.n) : S.mode === 'daily' ? Math.min(1, S.turn / E.DAILY_TURNS) : t ? S.bloom / tot : Math.min(1, (S.bloom - p) / (g - p))) * 100 + '%';
  const togo = Math.max(0, g - S.bloom);
  $s('span').textContent = t ? `Turn (par ${TRIALS[S.trial].par})` : S.mode === 'daily' ? `Turn ${Math.min(S.turn, E.DAILY_TURNS)} of ${E.DAILY_TURNS}` : goal ? `of ${goal.n} ${goal.stat === 'score' ? 'points' : 'flowers'}` : `${togo} to ${SEASONS[(S.season + 1) % 4].toLowerCase()}`;
  $s('em')?.remove(); $s('i').insertAdjacentHTML('afterend', S.weather?.length ? `<em role="img" aria-label="Weather: ${S.weather.map(w => WEATHER[w].name).join(', ')}">${S.weather.map(w => icon(WEATHER[w].icon)).join('')}</em>` : '');
  $s('i').setAttribute('aria-label', t ? `${S.bloom} of ${tot} open` : goal ? `${S[goal.stat]} of ${goal.n}` : `${SEASONS[S.season]}, ${togo} more bloom${togo === 1 ? '' : 's'} until the season turns`);
  $('msg').textContent = msg;
  const max = E.energyMax(S), left = Math.max(0, E.energyLeft(S, S.path)), top = Math.max(max, left);
  const roots = E.rootLimit(S) - S.added.length, k = E.opens(S, S.path).filter(b => !E.hidden(S, b)).length;
  $('energy').innerHTML = `<span class="pips" role="img" aria-label="${left} energy left">${icon('bolt')}${Array.from({ length: top }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}<b>${left}</b></span><span class="roots ${roots ? '' : 'none'}" role="img" aria-label="${roots} roots left">${icon('sprout')}${roots}</span><button id="undo" aria-label="Undo" ${S.added.length || S.path.length > 1 ? '' : 'disabled'}>${icon('undo')}</button>`;
  $('powers').hidden = t;
  $('powers').innerHTML = Object.entries(POWERS).map(([id, w]) => `<button data-p="${id}" class="${ui.aim === id || id === 'sun' && S.sunny ? 'on' : ''}" ${S.powers[id] && !(id === 'sun' && S.sunny) ? '' : 'disabled'} title="${w.text}" aria-label="${w.name}: ${w.text} ${S.powers[id]} left">${icon(w.icon)}<span>${{ water: 'Water', sun: 'Sun', seeds: 'Seeds' }[id]}</span><b>${S.powers[id]}</b></button>`).join('');
  $('go').textContent = k ? (k > 1 ? `Bloom ×${k}` : 'Bloom') : S.path.length > 1 ? 'Spark' : 'End turn'; $('go').classList.toggle('fire', S.path.length > 1);
  tags();
}
const tagEls = new Map();
function tags() {
  const list = S ? (shownBuds || S.buds).filter(b => shownBuds ? tagEls.has(b.id) : !E.hidden(S, b)) : [], old = S && (S.mode === 'zen' || S.mode === 'trials');
  for (const [id, e] of tagEls) if (!list.some(b => b.id === id)) { e.remove(); tagEls.delete(id); }
  for (const b of list) { let e = tagEls.get(b.id); if (old && b.need < 2) { if (e) { e.remove(); tagEls.delete(b.id); } continue; } if (!e) { e = document.createElement('div'); e.style.setProperty('--c', FLOWERS[b.type].color); $('tags').append(e); tagEls.set(b.id, e); } e.textContent = old ? '×' + b.need : b.t; e.classList.toggle('pair', !!b.pair && S.buds.some(o => o !== b && o.pair === b.pair)); if (S.rule === 'dopamine') { const w = document.createElement('small'); w.textContent = b.type === 'dahlia' ? '+?' : '+' + E.worth(S, b.type); e.append(w); } e.classList.toggle('now', !old && b.t < 2); e.classList.toggle('ready', !ui.busy && !S.path.includes(b.n) && S.hearts.some(h => E.routeTo(S, [h], b.n))); }
}
function placeTags() { if (!S) return; for (const [id, e] of tagEls) { const p = world.budTop(id); e.style.display = p ? '' : 'none'; if (p) e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; } }
function floatPts(d) { const e = document.createElement('div'), [x, y] = world.project(d.n, 1.2); e.className = 'pts'; e.textContent = S?.mode === 'trials' ? '' : `+${d.pts}`; e.style.transform = `translate(${x}px,${y}px)`; $('tags').append(e); setTimeout(() => e.remove(), 1250); }
function layout() { const h = $('hud').getBoundingClientRect(), d = $('deck').getBoundingClientRect(); world.resize({ top: h.bottom + 6, bottom: innerHeight - d.top + 2 }); }

// ---------- touch: drag or tap, in either tool
const say = (m, bad) => { msg = m; if (bad) play.no(); };
// The card above a flower: hover with a mouse, press and hold on a phone.
let hold = 0, tipTimer = 0, tipKey = '';
function hideTip(after = 0) { clearTimeout(tipTimer); if (after) tipTimer = setTimeout(hideTip, after); else { $('tip').hidden = true; tipKey = ''; } }
function showTip(t) {
  clearTimeout(tipTimer); if (!S || !t) return hideTip();
  const b = t.kind === 'bud' && S.buds.find(b => b.id === t.id), f = FLOWERS[t.type]; if (t.kind === 'bud' && !b) return hideTip();
  const plain = { dew: ['Dewdrop', `A spark that passes gains ${E.dewValue(S)} energy.`], stone: ['Stone', 'Roots can’t pass here.'], heart: ['Heart', 'Every spark starts here.'], quiet: ['Quiet cap', `Passing it costs ${E.QUIET_COST} extra energy, but no bud ages that turn.`, S.quiet?.includes(t.n) && !E.quietAwake(S, t.n) ? `Rests for ${S.rested[t.n] - S.turn} more` : 'Awake'] }[t.kind];
  const [name, text, note] = plain || [f.name, f.text, !b ? 'In bloom' : S.mode === 'zen' || S.mode === 'trials' ? (b.need > 1 ? 'Two sparks to go' : '') : `${b.t} turn${b.t === 1 ? '' : 's'} left${b.type === 'rose' && b.need < 2 ? ', one spark to go' : ''}`];
  const k = [t.kind, t.n, note].join(), el = $('tip'); if (k !== tipKey) { tipKey = k; el.innerHTML = `<b>${name}</b>${text}${note ? `<em>${note}</em>` : ''}`; }
  el.hidden = false; const w = el.offsetWidth, h = el.offsetHeight, up = t.y - h - 52 > 60;
  el.style.transform = `translate(${Math.round(Math.min(innerWidth - w - 8, Math.max(8, t.x - w / 2)))}px,${Math.round(up ? t.y - h - 52 : t.y + 34)}px)`;
}
function hover(e) { if (e.pointerType !== 'mouse' || drag || !S || ui.busy || !$('sheet').hidden) return; const t = world.thingAt(e.clientX, e.clientY); $('world').style.cursor = t || world.pick(e.clientX, e.clientY) >= 0 ? 'pointer' : ''; if (t) showTip(t); else hideTip(); }
const buds = p => { const o = E.opens(S, p); return S.buds.filter(b => !E.hidden(S, b) && p.includes(b.n) && (b.need > 1 || o.includes(b))).length; };
const half = p => S.buds.some(b => b.pair && p.includes(b.n) && S.buds.some(o => o !== b && o.pair === b.pair && !p.includes(o.n)));
function growTo(a, b) { const bad = E.grow(S, a, b); if (!bad) play.grow(S.added.length); return bad; }
/** Point the spark at n. If the route ends next to n and a root would join them, grow it. */
function aimAt(n) {
  const last = S.path[S.path.length - 1];
  let bad = E.trace(S, n);
  if (bad && E.dist(last, n) === 1 && !E.growProblem(S, last, n)) { growTo(last, n); bad = E.trace(S, n); }
  if (bad) return partWay(n) ? '' : bad;
  play.trace(S.path.length); const k = buds(S.path);
  msg = k > 1 ? `${k} buds in one spark!` : k ? 'In reach!' : half(S.path) ? 'Now carry on to its twin. They open together.' : S.path.length > 1 ? 'Each root the spark crosses grows thicker and cheaper.' : 'Drag to grow roots. Tap to aim the spark.';
  return '';
}
/** Out of reach: spark as much of the way as the energy allows, unless that would give up a bud. Unfired roots only wither. */
function partWay(n) {
  const before = [...S.path], had = buds(before);
  if (!E.aimToward(S, n)) return false;
  if (buds(S.path) < had) { S.path = before; return false; }
  play.trace(S.path.length); msg = 'Too far for now. Spark part of the way to thicken these roots.'; return true;
}
/** After a drag, aim along what was drawn, unless that would give up a bud the spark already reaches. */
function aimAfterDrag(n) {
  const before = [...S.path], had = buds(before), left = E.rootLimit(S) - S.added.length;
  if (E.trace(S, n)) { S.path = before; if (partWay(n)) return; if (!msg.startsWith('Roots')) msg = 'Grown. The spark can’t get that far yet.'; return; }
  const now = buds(S.path); if (now < had) { S.path = before; msg = left ? `${left} more root${left > 1 ? 's' : ''} this turn.` : 'Grown. The spark keeps its aim.'; return; }
  msg = now > 1 ? `${now} buds in one spark!` : now ? 'In reach!' : half(S.path) ? 'Now carry on to its twin. They open together.' : left ? `${left} more root${left > 1 ? 's' : ''} this turn.` : 'Spark it now to thicken these roots.';
}
// One gesture each: drag grows roots, tap aims the spark, press and hold explains.
let drag = null;
function down(e) {
  if (!S || ui.busy || S.over || S.offer || drag) return;
  unlock(); hideTip(); const n0 = world.pick(e.clientX, e.clientY), thing = world.thingAt(e.clientX, e.clientY), bud = thing?.kind === 'bud' ? thing.n : -1, n = n0 < 0 ? bud : n0;
  if (n < 0) { if (thing) showTip(thing); return; }
  drag = { id: e.pointerId, from: n, bud, moved: false }; try { $('world').setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  if (thing) hold = setTimeout(() => { if (drag && !drag.moved) { drag.held = true; showTip(thing); } }, 350);
}
function move(e) {
  if (!drag || e.pointerId !== drag.id || ui.aim || !S || ui.busy) return;
  const n = world.pick(e.clientX, e.clientY, .4); if (n < 0 || n === drag.from) return;
  clearTimeout(hold); if (drag.held) { drag.held = false; hideTip(); } // a drag always wins over the info card
  if (E.dist(drag.from, n) !== 1) return;
  drag.moved = true;
  if (!S.links[E.key(drag.from, n)]) { const bad = growTo(drag.from, n); if (bad) { if (drag.bad !== n) { say(bad, true); drag.bad = n; draw(); } return; } msg = ''; }
  drag.from = ui.sel = n; drag.drew = true; draw();
}
function up(e) {
  if (!drag || e.pointerId !== drag.id) return;
  clearTimeout(hold); const { from, moved, bud, held, drew } = drag, n = bud < 0 || moved ? from : bud; drag = null; ui.sel = null; if (!S || ui.busy) return;
  if (held) { hideTip(2200); return; }
  if (moved) { if (drew) aimAfterDrag(from); draw(); store.saveRun(S); return; }
  const b = S.buds.find(b => b.n === n);
  if (ui.aim) {
    const id = ui.aim; ui.aim = false;
    if (!b) say('That needs a bud. Nothing was used.', true);
    else if (!E.usePower(S, id, n)) say(id === 'seeds' ? 'Roots already lead there, or stones block the way.' : 'Nothing was used.', true);
    else if (id === 'water') { play.dew(); msg = `${FLOWERS[b.type].name} will wait 3 turns longer.`; }
    else { play.season(); msg = E.trace(S, n) ? 'Joined! It needs more energy: spark part of the way, or use Sun.' : 'Joined, and in reach!'; }
  } else {
    const bad = aimAt(n);
    if (bad) say(bad === 'No roots lead there yet.' ? 'No roots lead there yet. Drag to grow some.' : bad, true);
  }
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

const weatherRows = S => (S.weather || []).map(w => rowHtml({ pic: icon(WEATHER[w].icon), name: WEATHER[w].name, text: WEATHER[w].text })).join('');
const weatherHtml = S => S.weather?.length ? `<h3 class="part">This season’s weather</h3><div class="rows wx">${weatherRows(S)}</div><p class="soft" style="margin-top:8px">Braving it pays: flowers are worth ${S.weather.length} more point${S.weather.length > 1 ? 's' : ''}.${E.tired(S) ? ` Year ${E.year(S)}: the heart tires, ${E.tired(S)} less energy a turn${E.hasty(S) ? `, and new buds wait ${E.hasty(S)} turn${E.hasty(S) > 1 ? 's' : ''} less` : ''}.` : ''}</p>` : '';
function offer(grew) {
  if (!S?.offer) { if (S?.weather?.length) openSheet(`${SEASONS[S.season]} arrives`, `<p>You have every boon there is. Every power gains a charge.</p>${weatherHtml(S)}`, { foot: [['Carry on', closeSheet, true]] }); return; }
  openSheet(S.turn === 1 ? 'Head start' : S.isle ? 'A boon washes ashore' : `${SEASONS[S.season]} arrives`, `<p>Choose a boon to keep for this garden.${S.turn > 1 ? ' Every power also gains a charge.' : ''}${grew ? ' The garden has grown, and new spots woke up at each end.' : ''}</p>${weatherHtml(S)}${S.weather?.length ? '<h3 class="part">Your boon</h3>' : ''}<div class="rows">` + S.offer.map(id => rowHtml({ pic: icon(BOONS[id].icon), name: BOONS[id].name, text: BOONS[id].text, side: S.boons[id] ? `Level ${S.boons[id] + 1}` : '', tag: 'button', attr: `data-b="${id}"` })).join('') + '</div>',
    { close: false, foot: S.rerolls > 0 ? [[`Swap these (${S.rerolls} left)`, () => { if (E.reroll(S)) { store.saveRun(S); offer(grew); } else toast('No other boons left'); }]] : [], onBody: e => { const b = e.target.closest('[data-b]'); if (!b) return; unlock(); play.bloom(1); E.takeBoon(S, b.dataset.b); msg = BOONS[b.dataset.b].name + ': ' + BOONS[b.dataset.b].text; closeSheet(); store.saveRun(S); draw(); } });
}
function finish(run) {
  const again = () => run.mode === 'trials' ? begin('trials', run.trial) : begin(run.mode, 0, run.isle);
  if (run.mode === 'trials') {
    const t = run.turn - 1; play.season(); world.celebrate();
    openSheet(TRIALS[run.trial].name, `<div class="cells" style="margin:8px 0">${[1, 2, 3].map(i => `<div style="text-align:center;font-size:44px" class="${i <= run.stars ? 'stars' : 'off'}">${icon('star')}</div>`).join('')}</div><p style="text-align:center">Opened in ${t} turn${t > 1 ? 's' : ''}. Three stars: ${TRIALS[run.trial].par}.</p>${E.underPar(run.trial, t) ? `<p class="beat">${E.underPar(run.trial, t)} under par!</p>` : ''}`,
      { close: false, foot: [['Trials', () => { goHome(); trials(); }], ['Again', again, run.stars < 3], ...(run.trial < (moreTrials() ? TRIALS.length : FIRST_SET) - 1 ? [['Next', () => begin('trials', run.trial + 1), run.stars === 3]] : [])] });
    return;
  }
  if (run.isle) return isleDone(run, again);
  play.end();
  openSheet(run.record ? 'Your best garden yet' : run.mode === 'daily' ? 'Day’s end' : 'The garden sleeps', `<div class="sum"><div><b>${run.score}</b>points</div><div><b>${run.bloom}</b>blooms</div><div><b>${run.combo}</b>best spark</div></div><p style="margin-top:12px">${run.mode === 'daily' ? `Today’s best: ${me().best.daily[run.day]}. A new garden grows tomorrow.` : `Best: ${me().best.endless} points. This garden earned ${run.nectar || 0} nectar; you have ${store.nectar()}.`}</p>${nextGoal()}`,
    { close: false, foot: [['Home', goHome], ...(run.mode === 'endless' ? [['Greenhouse', () => { goHome(); shed(); }]] : []), ['Play again', again, true]] });
}
function nextGoal() { // something to look forward to: the closest unfinished milestone
  const m = MILESTONES.filter(m => !me().done.includes(m.id)).map(m => ({ ...m, v: (me().stats[m.stat] || 0) / m.goal })).sort((a, b) => b.v - a.v)[0];
  return m ? `<div class="next">Next: <b>${m.name}</b>, ${me().stats[m.stat] || 0} of ${m.goal}${m.flower ? `, unlocks ${FLOWERS[m.flower].name}` : ''}<div class="bar"><i style="width:${m.v * 100}%"></i></div></div>` : '';
}
function shed() {
  openSheet('Greenhouse', `<p>You have <b>${store.nectar()} nectar</b>. Upgrades help in Four Seasons, Stillwater and the Archipelago, until you prestige.</p><div class="rows">` + Object.entries(UPGRADES).map(([id, u]) => { const n = me().up[id] || 0, c = u.cost[n]; return rowHtml({ pic: icon(u.icon), name: u.name, text: u.text + (u.cost.length > 1 ? ` Level ${n} of ${u.cost.length}.` : ''), side: c === undefined ? 'Owned' : `<button class="buy" data-u="${id}" ${c > store.nectar() ? 'disabled' : ''} aria-label="Buy ${u.name} for ${c} nectar">${c}</button>`, cls: c === undefined ? 'done' : '' }); }).join('') + '</div>',
    { foot: [['Close', closeSheet, true]], onBody: e => { const b = e.target.closest('[data-u]'); if (!b || b.disabled) return; const id = b.dataset.u, n = me().up[id] || 0; if (UPGRADES[id].cost[n] > store.nectar()) return; me().up[id] = n + 1; unlock(); play.bloom(2); store.save(); home(); shed(); } });
}
function goals() {
  openSheet('Milestones', '<div class="rows">' + MILESTONES.map(m => { const v = Math.min(m.goal, me().stats[m.stat] || 0), d = me().done.includes(m.id); const what = { blooms: `Open ${m.goal} flowers`, combo: 'Reach them with a single spark', season: 'In Four Seasons', dew: 'Pass sparks through dew', stars: 'In Trials', under: `Beat par in ${m.goal} trial${m.goal > 1 ? 's' : ''}`, dailies: 'One per day counts', kinds: 'Open each kind once', isles: 'In the Archipelago' }[m.stat]; return rowHtml({ pic: icon(d ? 'check' : m.flower ? 'sprout' : 'flag'), cls: d ? 'done' : '', name: m.name, text: what + (m.charge ? `. Every garden starts with 1 more ${POWERS[m.charge].name.toLowerCase()} charge, for good` : '') + (m.flower ? `. Unlocks ${FLOWERS[m.flower].name}` : ''), side: d ? 'Done' : `+${m.nectar}`, extra: d ? '' : `<span class="bar" style="display:block" role="img" aria-label="${v} of ${m.goal}"><i style="width:${v / m.goal * 100}%"></i></span>` }); }).join('') + '</div>', { foot: [['Close', closeSheet, true]] });
}
function book() {
  let pics = {}; try { pics = world.portraits(Object.keys(FLOWERS)); } catch { /* icons instead */ }
  const own = store.unlocked();
  openSheet('Flower book', '<div class="rows">' + Object.entries(FLOWERS).map(([id, f]) => { const ok = own.includes(id); return rowHtml({ pic: pics[id] ? `<img src="${pics[id]}" alt="">` : icon('sprout'), cls: ok ? '' : 'locked', name: f.name, text: ok ? f.text : f.isle ? `Native to ${ISLES[f.isle - 1].name}. ${f.text}` : `Unlocks after ${f.unlock} blooms. ${f.text}`, side: me().seen[id] ? `${me().seen[id]} grown` : '' }); }).join('') + '</div>', { foot: [['Close', closeSheet, true]] });
}
function help() {
  openSheet('How to play', `<div class="how"><h3>Drag to grow</h3><p>Draw roots from spot to spot, starting at the heart. You get 2 new roots a turn. Diagonals count, but roots can’t cross each other or pass stones.</p>
    <h3>Tap to aim</h3><p>Tap a bud, or any joined spot, to send the spark there, then press the big button. Tap a second bud to carry on to it. A green number means the bud is in reach right now.</p>
    <h3>Energy</h3><p>You have 8 a turn. A thin root costs 3, a medium one 2, a thick one 1. Every flower you open gives 1 back, so sparks can chain.</p>
    <h3>Tend</h3><p>Every root a spark crosses gets thicker. A root left idle for 2 turns gets thinner, and thin ones disappear.</p>
    <h3>Buds</h3><p>Press and hold any flower to see its name and what it does. The number is the turns a bud has left. When it runs out the bud wilts and the heart loses a petal. Open several flowers with one spark and the second counts double, the third triple. Four blooming turns in a row earn a free power.</p>
    <h3>Dew</h3><p>A spark that passes a dewdrop gains 2 energy on the way.</p>
    <h3>Powers</h3><p>Water gives one bud 3 more turns. Sun makes every root cost 1 energy for a turn. Seeds sends roots all the way to a bud you tap. You gain one of each when the season turns, up to 3.</p>
    <h3>Seasons</h3><p>As flowers open the season turns. The garden grows after the first one. You pick a boon and gain powers, but more buds and stones appear. From the second year every season also brings weather, such as a drought or a gale. Later years bring more at once, and flowers are worth more while it lasts. From the third year the heart slowly tires, and from the fourth new buds wait less, so see how far you can get.</p>
    <h3>The Archipelago</h3><p>Once you have mastered the garden you can prestige. Your nectar and greenhouse start over. In return you gain a lasting perk and passage to a new island with its own rule. Win there to prestige again.</p></div>
    ${S ? '' : `<h3 class="part">Move your progress</h3><p class="soft">Copy this code, then paste it into the game on another device or address. Unfinished gardens stay behind.</p><div class="move"><button data-copy>Copy my code</button><textarea id="code" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Progress code" placeholder="Paste a code here"></textarea><button data-load>Load pasted code</button><p id="moved" role="status"></p></div>`}`, { foot: [['Got it', closeSheet, true]], onBody: async e => {
      const b = e.target.closest('button'), t = $('code'); if (!b || !t) return; const say = m => { $('moved').textContent = m; };
      if ('copy' in b.dataset) { t.value = store.exportCode(); t.select(); try { await navigator.clipboard.writeText(t.value); say('Copied.'); } catch { say('Your code is in the box. Select all of it and copy.'); } }
      else if (store.importCode(t.value)) { t.value = ''; checkMilestones(); home(); play.season(); say('Done. Your progress is here now.'); } else say('That isn’t a complete progress code.');
    } });
}
const moreTrials = () => (me().stats.firstSet || 0) >= FIRST_SET;
function trials() {
  const open = moreTrials(), cell = (t, i) => { const b = me().best.trials[i], s = b ? E.trialStars(i, b) : 0, no = i >= FIRST_SET && !open; return `<button data-t="${i}" ${no ? 'disabled' : ''} aria-label="${t.name}, ${no ? 'locked' : s + ' of 3 stars' + (E.underPar(i, b) ? `, ${E.underPar(i, b)} under par` : '')}">${t.name}<span class="stars">${no ? icon('lock') : [1, 2, 3].map(k => `<span class="${k <= s ? '' : 'off'}">${icon('star')}</span>`).join('')}</span>${E.underPar(i, b) ? `<span class="under">${E.underPar(i, b)} under</span>` : ''}</button>`; }, all = TRIALS.map(cell);
  const n = me().stats.firstSet || 0;
  openSheet('Trials', `<p>${MODES.trials.text} Nothing wilts here. Some pars can be beaten: each turn under pays ${UNDER_NECTAR} nectar, once.</p><div class="cells">${all.slice(0, FIRST_SET).join('')}</div><h3 class="part">Harder trials</h3><p class="soft">${open ? 'Bigger tangles. Par is tight.' : `Opens when the first ${FIRST_SET} all have 2 stars or more: ${n} of ${FIRST_SET} so far.`}</p><div class="cells">${all.slice(FIRST_SET).join('')}</div>`,
    { foot: [['Close', closeSheet]], onBody: e => { const b = e.target.closest('[data-t]'); if (b && !b.disabled) { unlock(); play.tap(); begin('trials', +b.dataset.t); } } });
}

// ---------- the Archipelago: prestige, then win the island, then prestige again
const bar = () => me().p ? [{ name: `Win ${ISLES[me().p - 1].name}`, v: me().isles[me().p] ? 1 : 0, goal: 1 }] : PRESTIGE_BAR.map(b => ({ ...b, v: Math.min(b.goal, me().stats[b.stat] || 0) }));
const canPrestige = () => me().p < ISLES.length && bar().every(b => b.v >= b.goal);
const isleLine = () => { const p = me().p, r = store.runs.isle; return canPrestige() ? 'Ready to prestige' : r ? `Continue: ${ISLES[r.isle - 1].name}` : !p ? `Prestige to set sail: ${bar().filter(b => b.v >= b.goal).length} of ${PRESTIGE_BAR.length} done` : me().isles[ISLES.length] ? 'All seven islands won' : `Island ${p} of ${ISLES.length}: ${ISLES[p - 1].name}`; };
function isles() {
  const p = me().p, ready = canPrestige();
  openSheet('The Archipelago', `<p>${p ? `Prestige ${p} of ${ISLES.length}. Win the newest island, then prestige to reach the next.` : 'Seven islands, each with a rule borrowed from real neurons. Your first prestige opens the way.'}</p>`
    + (p < ISLES.length ? `<div class="goalbox"><b>${ready ? 'You are ready to prestige' : p ? 'To prestige again' : 'To prestige'}</b>${bar().map(b => `<div class="need ${b.v >= b.goal ? 'met' : ''}">${icon(b.v >= b.goal ? 'check' : 'flag')}<span>${b.name}</span><span>${b.v} of ${b.goal}</span></div>`).join('')}</div>` : '')
    + '<div class="rows">' + ISLES.map((l, i) => { const n = i + 1, ok = n <= p, won = me().isles[n]; return rowHtml({ pic: ok ? won ? icon('check') : n : icon('lock'), name: ok ? l.name : `Island ${n}`, text: ok ? l.idea : i ? `Opens with prestige ${n}` : 'Opens with your first prestige', side: won ? `${won} turns` : ok ? 'Sail' : '', cls: ok ? won ? 'done' : '' : 'locked', tag: ok ? 'button' : 'div', attr: ok ? `data-i="${n}"` : '' }); }).join('') + '</div>'
    + (p ? `<h3 class="part">Your perks</h3><div class="rows">${PERKS.slice(0, p).map(k => rowHtml({ pic: icon(k.icon), name: k.name, text: k.text })).join('')}</div>` : ''),
    { foot: [['Close', closeSheet, !ready], ...(ready ? [['Prestige', () => askPrestige(), true]] : [])], onBody: e => { const b = e.target.closest('button'); if (!b || b.disabled) return; unlock(); play.tap(); if (b.dataset.i) isleCard(+b.dataset.i); } });
}
function askPrestige() {
  const n = me().p + 1, k = PERKS[n - 1], l = ISLES[n - 1], ups = Object.values(me().up).reduce((a, b) => a + b, 0);
  openSheet(`Prestige ${n}`, `<h3 class="part">You gain, for good</h3><div class="rows">${rowHtml({ pic: icon(k.icon), name: k.name, text: k.text })}${rowHtml({ pic: icon('flag'), name: l.name, text: `A new island: ${l.idea.toLowerCase()}` })}</div><h3 class="part">You give up</h3><p>${store.nectar()} nectar and ${ups} greenhouse upgrade${ups === 1 ? '' : 's'}. Flowers, stars, milestones and best scores all stay.</p>`,
    { foot: [['Not yet', isles], ['Prestige', () => { if (!canPrestige()) return isles(); store.prestige(); checkMilestones(); play.season(); world.celebrate(); toast(`Prestige ${n}`, `${k.name}: ${k.text}`); home(); isleCard(n); }, true]] });
}
const scienceHtml = l => `<div class="goalbox science"><b>The real science: ${l.idea.toLowerCase()}</b><p>${l.science}</p></div>`;
function isleCard(n) {
  const l = ISLES[n - 1], f = FLOWERS[l.native], saved = store.runs.isle?.isle === n && store.runs.isle; let pics = {}; try { pics = world.portraits(Object.keys(FLOWERS)); } catch { /* icon instead */ }
  openSheet(l.name, `<div class="rows">${rowHtml({ pic: icon('bolt'), name: 'The rule here', text: l.text })}${rowHtml({ pic: icon('flag'), name: 'To win', text: `${l.goal.stat === 'score' ? `Reach ${l.goal.n} points` : `Open ${l.goal.n} flowers`} before the heart loses its petals.` })}${rowHtml({ pic: pics[l.native] ? `<img src="${pics[l.native]}" alt="">` : icon('sprout'), name: f.name, text: `Grows only here until you win. ${f.text}` })}</div>${scienceHtml(l)}`,
    { foot: [['Back', isles], ...(saved ? [['Start over', () => begin('isle', 0, n)]] : []), [saved ? 'Continue' : 'Set sail', () => { if (saved) { S = saved; enter(); } else begin('isle', 0, n); }, true]] });
}
function isleDone(run, again) {
  const l = ISLES[run.isle - 1], t = run.turn - 1, go = run.won && canPrestige() && run.isle === me().p;
  if (run.won) { play.season(); world.celebrate(); } else play.end();
  openSheet(run.won ? `${l.name} is yours` : 'The tide comes in', `<div class="sum"><div><b>${run.bloom}</b>blooms</div><div><b>${run.score}</b>points</div><div><b>${t}</b>turns</div></div><p style="margin-top:12px">${run.won ? `${FLOWERS[l.native].name} now grows in Four Seasons too. ${run.record ? 'Your fastest win here.' : `Your fastest win: ${me().isles[run.isle]} turns.`}` : `You reached ${run[l.goal.stat]} of ${l.goal.n}. ${l.text}`} This garden earned ${run.nectar || 0} nectar.</p>${run.won ? scienceHtml(l) : ''}`,
    { close: false, foot: [['Islands', () => { goHome(); isles(); }], ['Again', again, !go && !run.won], ...(go ? [['Prestige', () => { goHome(); askPrestige(); }, true]] : [])] });
}
function pause() {
  if (!S || ui.busy) return; play.tap();
  const have = Object.keys(S.boons);
  openSheet('Paused', `<p>${S.isle ? `${ISLES[S.isle - 1].name}: ${ISLES[S.isle - 1].text}` : MODES[S.mode].name + '.'} Your garden is saved, so you can come back any time.</p>${weatherHtml(S)}` + (have.length ? '<div class="rows">' + have.map(id => rowHtml({ pic: icon(BOONS[id].icon), name: BOONS[id].name, text: BOONS[id].text, side: S.boons[id] > 1 ? '×' + S.boons[id] : '' })).join('') + '</div>' : S.mode === 'trials' ? '' : `<p>You have no boons yet. The first comes when ${S.isle ? 'you open 8 flowers' : 'the season turns'}.</p>`) + `<div class="rows" style="margin-top:9px">${rowHtml({ pic: icon('sound'), name: 'Sound', text: 'Music, chimes and vibration', side: `<button class="buy" data-s>${me().sound ? 'On' : 'Off'}</button>` })}${rowHtml({ pic: icon('help'), name: 'How to play', text: 'Rules in one page', tag: 'button', attr: 'data-h' })}${rowHtml({ pic: icon('undo'), name: 'Start over', text: 'Give up this garden and plant a new one', side: '<button class="buy" data-r>Restart</button>' })}</div>`,
    { foot: [['Home', goHome], ['Keep playing', closeSheet, true]], onBody: e => {
      if (e.target.closest('[data-s]')) { me().sound = !me().sound; setSound(me().sound); unlock(); store.save(); e.target.textContent = me().sound ? 'On' : 'Off'; }
      else if (e.target.closest('[data-h]')) help();
      else if (e.target.closest('[data-r]')) { const b = e.target; if (b.dataset.sure || S.turn < 3 || S.mode === 'trials') begin(S.mode, S.trial, S.isle); else { b.dataset.sure = 1; b.textContent = 'Sure?'; } }
    } });
}
function home() {
  const r = store.runs, today = E.dayKey(new Date()), d = me().best.daily[today]; if (r.daily && r.daily.day !== today) store.dropRun('daily');
  const stars = me().stats.stars || 0;
  $('modes').innerHTML = `<button class="main" data-m="endless">${doodle('endless')}Four Seasons<small>${r.endless ? `Continue: ${SEASONS[r.endless.season].toLowerCase()}, turn ${r.endless.turn}, ${r.endless.score} points` : me().best.endless ? `Best ${me().best.endless} points` : 'Grow, spark, bloom'}</small></button>
    <button data-m="daily">${doodle('daily')}Daily<small>${r.daily ? `Turn ${r.daily.turn} of ${E.DAILY_TURNS}` : d !== undefined ? `Best ${d}` : 'New today'}</small></button><button data-m="trials">${doodle('trials')}Trials<small>${stars} of ${(moreTrials() ? TRIALS.length : FIRST_SET) * 3} stars</small></button><button data-m="zen">${doodle('zen')}Stillwater<small>${r.zen ? `${r.zen.bloom} blooms` : 'No wilting'}</small></button>
    <button class="wide ${canPrestige() ? 'dot' : ''}" data-m="isle">${doodle('isle')}<span>The Archipelago<small>${isleLine()}</small></span></button>`;
  const can = Object.entries(UPGRADES).some(([id, u]) => u.cost[me().up[id] || 0] <= store.nectar());
  $('openShed').innerHTML = icon('house') + 'Greenhouse'; $('openShed').classList.toggle('dot', can); $('openGoals').innerHTML = icon('flag') + 'Milestones'; $('openBook').innerHTML = icon('book') + 'Flowers'; $('openHelp').innerHTML = icon('help') + 'Rules';
}

// ---------- start
function boot(d) {
  store.restore(d); setSound(me().sound);
  try { world = createScene($('world')); } catch (e) { console.error(e); $('fail').hidden = false; return; }
  $('menu').innerHTML = icon('menu');
  $('modes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; unlock(); play.tap(); const m = b.dataset.m; if (m === 'trials') trials(); else if (m === 'isle') isles(); else if (store.runs[m]) { S = store.runs[m]; enter(); msg = 'Welcome back.'; draw(); } else begin(m); };
  for (const [id, f] of [['openShed', shed], ['openGoals', goals], ['openBook', book], ['openHelp', help]]) $(id).onclick = () => { unlock(); play.tap(); f(); };
  $('menu').onclick = pause; $('go').onclick = end; $('veil').onclick = () => sheetClose && closeSheet();
  $('energy').onclick = e => { if (!e.target.closest('#undo') || !S || ui.busy) return; if (S.added.length) E.ungrow(S); else S.path = [S.path[0]]; play.tap(); msg = 'Undone.'; draw(); store.saveRun(S); };
  $('powers').onclick = e => { const b = e.target.closest('[data-p]'); if (!b || b.disabled || ui.busy) return; unlock(); const id = b.dataset.p; if (id !== 'sun') { ui.aim = ui.aim === id ? false : id; msg = ui.aim ? (id === 'water' ? 'Tap a bud to give it 3 more turns.' : 'Tap a bud and roots will race to it.') : 'Saved for later.'; } else { E.usePower(S, id); play.bloom(0); msg = 'Every root costs 1 this turn. Aim far!'; } draw(); store.saveRun(S); };
  const c = $('world'); c.addEventListener('pointerdown', down); c.addEventListener('pointermove', e => { move(e); hover(e); }); c.addEventListener('pointerleave', () => hideTip()); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { clearTimeout(hold); drag = null; ui.sel = null; draw(); });
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (S) store.saveRun(S); }); c.addEventListener('webglcontextrestored', () => location.reload());
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('sheet').hidden) sheetClose && closeSheet(); else pause(); } });
  new ResizeObserver(() => { if (world) S ? layout() : world.resize(); }).observe(c); world.onFrame(placeTags); world.onLite(() => document.body.classList.add('lite'));
  home(); checkMilestones(); store.connect(() => { setSound(me().sound); checkMilestones(); if (!S) home(); });
  if (d?.playing && store.runs[d.playing]) { S = store.runs[d.playing]; enter(); }
  window.__garden = { get S() { return S; }, ui, world, draw }; // handy in the console and used by tools/shots.cjs
  if ('serviceWorker' in navigator && !window.claude && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ me: store.me, runs: store.runs, playing: S?.mode }));
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
