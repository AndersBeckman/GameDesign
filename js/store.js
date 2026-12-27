// Saves. Local storage always; the artifact's private per-player database too when it is available.
import { UPGRADES, OLD_COST, FLOWERS, ISLES } from './data.js';
import { migrate } from './engine.js';
const PK = 'sg3-profile', RK = 'sg3-runs';
const blank = () => ({ v: 1, eco: 2, earned: 0, up: {}, stats: {}, seen: {}, done: [], best: { endless: 0, daily: {}, trials: {} }, sound: true, taught: false, p: 0, era: 0, isles: {}, under: {} });
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const total = (cost, n) => (cost || []).slice(0, n).reduce((a, b) => a + b, 0);
// Prices rose in economy 2. A save from before gets the difference for what it owns, so its nectar stays the same.
const paid = p => p.eco === 2 ? 0 : Object.entries(p.up || {}).reduce((s, [id, n]) => s + total(UPGRADES[id]?.cost, n) - total(OLD_COST[id], n), 0);
export const fix = p => { const b = blank(); return p && p.v === 1 ? { ...b, ...p, earned: (p.earned || 0) + paid(p), eco: 2, best: { ...b.best, ...p.best } } : b; };

export let me = fix(read(PK));
const upgrade = r => Object.fromEntries(Object.entries(r || {}).filter(([, S]) => S).map(([m, S]) => [m, migrate(S)]));
export let runs = upgrade(read(RK));
export const spent = () => Object.entries(me.up).reduce((s, [id, n]) => s + total(UPGRADES[id]?.cost, n), 0);
export const nectar = () => Math.max(0, me.earned - spent());
// Island flowers join once their island is won, or left behind by a prestige.
export const unlocked = () => Object.keys(FLOWERS).filter(f => { const i = FLOWERS[f].isle; return i ? me.isles[i] || me.p > i : (me.stats.blooms || 0) >= FLOWERS[f].unlock; });

/** Prestige: the greenhouse starts over, and the next island and perk open. */
export function prestige() {
  me.p++; me.earned = 0; me.up = {}; dropRun('isle'); save();
}
const isleGoal = id => /^i\d$/.test(id);

// Progress only ever goes up, so two devices merge by keeping the higher number of each pair.
const most = (a = {}, b = {}) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] ?? -Infinity, b[k]); return o; };
export function merge(a, b) {
  const t = { ...a.best.trials }; for (const k in b.best.trials) t[k] = Math.min(t[k] ?? 99, b.best.trials[k]);
  // A prestige lowers some numbers on purpose, so the save that is further along decides those.
  const d = a.era - b.era || a.p - b.p, w = d < 0 ? b : a, isles = { ...w.isles };
  if (a.era === b.era) for (const s of [a, b]) for (const k in s.isles) isles[k] = Math.min(isles[k] ?? 999, s.isles[k]);
  return { ...a, era: w.era, p: w.p, isles, earned: d ? w.earned : Math.max(a.earned, b.earned), up: d ? w.up : most(a.up, b.up), stats: most(a.stats, b.stats), seen: most(a.seen, b.seen), under: most(a.under, b.under), done: [...new Set([...a.done, ...b.done])].filter(id => a.era === b.era || !isleGoal(id) || w.done.includes(id)), taught: a.taught || b.taught, best: { endless: Math.max(a.best.endless, b.best.endless), daily: most(a.best.daily, b.best.daily), trials: t } };
}
// Moving progress to another device or address: a code to copy there and paste.
export const exportCode = () => 'SG1.' + btoa(JSON.stringify(me));
/** Adds a pasted save to this one. Everything is forced to plain numbers and known names. Returns false if it isn't a save. */
export function importCode(code) {
  let d; try { const t = String(code).replace(/\s/g, ''); if (!t.startsWith('SG1.')) return false; d = JSON.parse(atob(t.slice(4))); } catch { return false; }
  if (!d || d.v !== 1) return false;
  const num = (x, max = 1e7) => Math.min(max, Math.max(0, Math.floor(Number(x)) || 0)), map = (o, ok = () => true, max) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => /^\w{1,20}$/.test(k) && ok(k)).map(([k, v]) => [k, num(v, max?.(k))]));
  const clean = { ...blank(), earned: num(d.earned), up: map(d.up, k => Object.hasOwn(UPGRADES, k), k => UPGRADES[k].cost.length), stats: map(d.stats), seen: map(d.seen, k => Object.hasOwn(FLOWERS, k)), done: (Array.isArray(d.done) ? d.done : []).filter(x => /^\w{1,20}$/.test(x)),
    best: { endless: num(d.best?.endless), daily: map(d.best?.daily, k => /^\d+$/.test(k)), trials: map(d.best?.trials, k => /^\d+$/.test(k)) }, taught: !!d.taught, p: num(d.p, ISLES.length), era: num(d.era), isles: map(d.isles, k => /^[1-7]$/.test(k)), under: map(d.under, k => /^\d+$/.test(k)) };
  me = merge(me, fix({ ...clean, eco: d.eco })); save(); return true;
}
let doc = null, timer = 0, busy = false, again = false;
async function push() { if (!doc) return; if (busy) { again = true; return; } busy = true; try { await doc.set(JSON.parse(JSON.stringify(me))); } catch { /* stays saved on this device */ } busy = false; if (again) { again = false; push(); } }
export function save() { write(PK, me); clearTimeout(timer); timer = setTimeout(push, 2500); }
export function saveRun(S) { runs[S.mode] = S.over ? undefined : S; write(RK, runs); }
export function dropRun(mode) { delete runs[mode]; write(RK, runs); }
export function restore(d) { if (d?.me) me = merge(fix(d.me), me); if (d?.runs) runs = upgrade(d.runs); }
export async function connect(onMerged) {
  try {
    const c = window.claude; if (!c?.use) return;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const d = db.doc('data/users/' + id + '/profile'), snap = await d.get();
    if (snap.metadata?.fromCache) return; // never overwrite a save we have not really seen
    if (snap.exists) me = merge(me, fix(snap.data()));
    doc = d; save(); onMerged();
  } catch { /* offline or signed out: this device keeps the save */ }
}
