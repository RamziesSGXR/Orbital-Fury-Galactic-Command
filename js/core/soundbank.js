// THE SOUND BANK (December 2026; docs/FEEDBACK.md, 3 December: "more realistic audio than just computer generated chirps
// and some more Grand style music"; docs/BEST-PRACTICES.md, section 6). Recorded sound effects and music, shared by every
// game, with the made-in-code sounds kept as the fallback: a sound with no file in assets/audio plays its synth voice as
// before, so the game sounds the same until files are added, and gets better one file at a time.
//
// What is in the bank is listed in assets/audio/manifest.json (see assets/audio/README.md for how to add a file):
//   "sfx":   { "<id>": { "files": ["sfx/a.ogg", "sfx/b.ogg"], "vol": 0.8, "max": 4, "rate": 0.06 } }
//   "music": { "<state>": { "files": ["music/x.ogg"], "vol": 0.7 } }      states: menu, calm, tension, combat, victory, defeat
// files: one is picked at random each time (no repeat twice running when there are several); vol: its level, 0 to 1;
// max: how many copies may play at once (a big fight stays clear, not mush); rate: how far each copy's pitch may wander.
//
// Each game keeps its own AudioContext and buses; it passes them in:
//   import { sfx, music, preload } from '../core/soundbank.js';
//   if (!sfx(ctx, fxBus, 'cannon', { vol: 0.9, pan: -0.3 })) synthCannon();      false: no file (yet), play the synth
//   music(ctx, musicBus, 'combat');      true while a track for that state plays; false: keep the synth score going
//   preload(ctx, ['cannon', 'explosion_big']);      fetch and decode ahead of the first shot (optional)
const BASE = new URL('../../assets/audio/', import.meta.url).href;
let man = null, manP = null;
const bufs = new Map(), loading = new Map(), playing = new Map(), lastPick = new Map();
const decks = new WeakMap();     // per AudioContext: the music that is playing { state, src, gain }

// the manifest, fetched once; an empty bank when it is missing or broken
function manifest() {
  if (man) return Promise.resolve(man);
  if (!manP) manP = fetch(BASE + 'manifest.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    .then((m) => (man = { sfx: m.sfx || {}, music: m.music || {} }));
  return manP;
}
manifest();

function load(ctx, file) {
  const key = file;
  if (bufs.has(key)) return Promise.resolve(bufs.get(key));
  if (!loading.has(key)) loading.set(key, fetch(BASE + file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => { bufs.set(key, b); return b; })
    .catch(() => { bufs.set(key, null); return null; }));
  return loading.get(key);
}
function pick(id, files) {
  if (files.length < 2) return files[0];
  let i = (Math.random() * files.length) | 0;
  if (i === lastPick.get(id)) i = (i + 1) % files.length;
  lastPick.set(id, i); return files[i];
}

// true when the bank has this sound listed (its files may still be loading)
export function has(id) { return !!(man && man.sfx[id] && (man.sfx[id].files || []).length); }
export function hasMusic(state) { return !!(man && man.music[state] && (man.music[state].files || []).length); }

// fetch and decode some sounds ahead of time, so the first one plays on time
export function preload(ctx, ids = null) {
  return manifest().then((m) => Promise.all(Object.entries(m.sfx).filter(([id]) => !ids || ids.includes(id))
    .flatMap(([, e]) => (e.files || []).map((f) => load(ctx, f)))));
}

// play a sound effect. Returns true when the bank has it (it plays, or will as soon as it has loaded the first time),
// false when the caller should play its own synth voice instead.
export function sfx(ctx, dest, id, { vol = 1, pan = 0, rate = 1, when = 0 } = {}) {
  if (!ctx || !man) return false;
  const e = man.sfx[id];
  if (!e || !(e.files || []).length) return false;
  const file = pick(id, e.files), b = bufs.get(file);
  if (b === null) return false;
  const live = playing.get(id) || 0;
  if (live >= (e.max || 4)) return true;
  if (b === undefined) { load(ctx, file); return false; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * (e.rate ?? 0.05));
  g.gain.value = Math.max(0, vol * (e.vol ?? 1));
  let out = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
  src.connect(g); out.connect(dest);
  playing.set(id, live + 1);
  src.onended = () => { playing.set(id, Math.max(0, (playing.get(id) || 1) - 1)); try { out.disconnect(); } catch { /* gone */ } };
  src.start(ctx.currentTime + Math.max(0, when));
  return true;
}

// move the music to a state (menu, calm, tension, combat, victory, defeat), crossfading over fade seconds. Returns true
// while a recorded track plays for that state; false when there is none, so the game's own score carries on.
// music(ctx, dest, null) fades the recorded music out.
export function music(ctx, dest, state, { fade = 2.5, vol = 1 } = {}) {
  if (!ctx) return false;
  const d = decks.get(ctx) || {}, now = ctx.currentTime;
  if (d.state === state && d.src) return true;
  const stop = () => { if (d.src) { const old = d; old.gain.gain.cancelScheduledValues(now); old.gain.gain.setValueAtTime(old.gain.gain.value, now); old.gain.gain.linearRampToValueAtTime(0, now + fade); try { old.src.stop(now + fade + 0.1); } catch { /* stopped */ } } decks.set(ctx, {}); };
  const e = state && man && man.music[state];
  if (!e || !(e.files || []).length) { stop(); return false; }
  const file = pick('music:' + state, e.files), b = bufs.get(file);
  if (b === null) { stop(); return false; }
  if (b === undefined) { load(ctx, file).then((x) => { if (x) music(ctx, dest, state, { fade, vol }); }); return d.state === state; }
  stop();
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.loop = e.loop !== false; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol * (e.vol ?? 0.8), now + fade);
  src.connect(g); g.connect(dest); src.start(now);
  decks.set(ctx, { state, src, gain: g });
  return true;
}

// for the tests and the debug overlay
export function info() { return { ready: !!man, sfx: man ? Object.keys(man.sfx) : [], music: man ? Object.keys(man.music) : [], loaded: [...bufs.entries()].filter(([, b]) => b).map(([f]) => f) }; }
