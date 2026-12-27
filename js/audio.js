// Every sound is synthesised, so there is nothing to download.
let ctx, out, on = true, padTimer;
const SCALE = [0, 2, 4, 7, 9], hz = i => 261.63 * Math.pow(2, (SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
function note(f, t = 0, dur = .9, vol = .16, type = 'sine') {
  if (!ctx || !on) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + dur);
  o.connect(g).connect(out); o.start(s); o.stop(s + dur + .05);
}
// An iPhone on silent mutes web sound unless the page says it plays media. With sound switched off we step back, so other apps' music can play.
let silent;
function session() {
  const s = navigator.audioSession;
  if (s) { try { s.type = on ? 'playback' : 'ambient'; } catch { /* older browser */ } return; }
  // Before iOS 17: a silent looping clip has the same effect.
  if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return;
  if (!silent) { const n = 4000, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer), w = (at, t) => [...t].forEach((c, i) => { b[at + i] = c.charCodeAt(0); }); w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); silent = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silent.loop = true; }
  if (on && !document.hidden) { if (silent.paused) silent.play().catch(() => { }); } else silent.pause();
}
globalThis.document?.addEventListener('visibilitychange', () => { // no sound from the background
  if (!ctx) return; if (document.hidden) { ctx.suspend(); silent?.pause(); } else if (on) { ctx.resume().catch(() => { }); session(); }
});
/** Browsers only allow sound after a touch, so call this from one. */
export function unlock() {
  try {
    if (!on) return;
    session();
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .8;
      const d = ctx.createDelay(), f = ctx.createGain(); d.delayTime.value = .27; f.gain.value = .32; out.connect(ctx.destination); out.connect(d); d.connect(f); f.connect(d); f.connect(ctx.destination);
      const hum = () => { if (!document.hidden) { const r = Math.floor(Math.random() * 5) - 5; note(hz(r), 0, 5, .035); note(hz(r + 2), 1.1, 5, .028); if (Math.random() < .5) note(hz(r + 9), 2.4, 3, .016); } padTimer = setTimeout(hum, 4200 + Math.random() * 2500); };
      padTimer ??= setTimeout(hum, 800);
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { /* the game is fine without sound */ }
}
export const setSound = v => { on = v; if (ctx) { session(); if (on) ctx.resume().catch(() => { }); else ctx.suspend(); } };
const buzz = p => { try { if (on) navigator.vibrate?.(p); } catch { /* not supported */ } };
export const play = {
  tap: () => note(hz(5), 0, .12, .05, 'triangle'),
  grow: i => { note(hz(3 + i), 0, .5, .12, 'triangle'); buzz(8); },
  trace: i => note(hz(5 + i), 0, .3, .07),
  no: () => { note(150, 0, .18, .09, 'triangle'); buzz([12, 40, 12]); },
  step: i => note(hz(5 + i), 0, .5, .11, 'triangle'),
  bloom: k => { [0, 2, 4, 7].forEach((n, i) => note(hz(5 + n + k * 2), i * .06, 1.4, .11)); buzz(25); },
  dew: () => { note(1400, 0, .16, .08); note(1900, .07, .3, .07); },
  wilt: () => { note(hz(1), 0, .8, .13, 'triangle'); note(hz(-1), .18, 1.1, .13, 'triangle'); buzz([30, 60, 30]); },
  season: () => [0, 2, 4, 5, 7, 9].forEach((n, i) => note(hz(4 + n), i * .11, 2, .09)),
  end: () => [7, 5, 4, 2, 0].forEach((n, i) => note(hz(n), i * .22, 1.8, .1)),
};
