// A little voice: not words, the sound of someone saying something (as in FOB Super Commander). Syllables on a buzzing
// source through two vowel filters. One voice for every game that talks (GC 0.99.2, moved here from js/ground/audio.js):
// the ground fight's troopers, its radio and its machines, and the fleet battle's captains (js/space/sound.js), with the
// line itself on screen.
export const VOWELS = [[730, 1090], [270, 2290], [530, 1840], [570, 840], [440, 1020], [300, 870]];

// c: the AudioContext; dest: where it goes; t: when it starts. pitch: the speaker's voice. type 'square' and a flat pitch
// make a machine of it. Returns when it ends.
export function babble(c, dest, t, syll = 8, pitch = 150, vol = 0.18, type = 'sawtooth') {
  const flat = type === 'square';
  for (let i = 0; i < syll; i++) {
    const [f1, f2] = VOWELS[(Math.random() * VOWELS.length) | 0], len = 0.08 + Math.random() * 0.09, p = pitch * (flat ? 1 : 0.9 + Math.random() * 0.25);
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(p, t);
    if (!flat) o.frequency.linearRampToValueAtTime(p * (Math.random() < 0.3 ? 1.15 : 0.95), t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.linearRampToValueAtTime(0, t + len);
    for (const [ff, q] of [[f1, 6], [f2, 8]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; o.connect(bp); bp.connect(g); }
    g.connect(dest); o.start(t); o.stop(t + len + 0.02);
    t += len + (Math.random() < 0.18 ? 0.11 : 0.02);
  }
  return t;
}

// the same over a handset: a click before and after, and the thinner band. noise: a looping noise buffer for the clicks.
// Returns when it ends.
export function radio(c, noise, dest, t, { syll = 7, pitch = 150, vol = 0.16 } = {}) {
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9; bp.connect(dest);
  click(c, noise, dest, t, 0.05, 0.1, 3200, 2);
  const end = babble(c, bp, t + 0.06, syll, pitch, vol);
  click(c, noise, dest, end + 0.02, 0.06, 0.08, 2800, 2);
  return end;
}
function click(c, noise, dest, t, dur, vol, freq, q) {
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = freq; fl.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.03);
}
