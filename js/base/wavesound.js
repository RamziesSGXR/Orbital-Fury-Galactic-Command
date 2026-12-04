// THE BASE'S SOUND OF A WAVE (4 December 2026; docs/FEEDBACK.md, 3 December: "depth that needs to be added in the sense of
// effects and audio", "more realistic audio than just computer generated chirps and some more Grand style music";
// docs/BEST-PRACTICES.md section 6). Until now a wave at the base was silent but for the siren: the guns, the kills and the
// blasts made no sound. Every sound here goes to the sound bank first (js/core/soundbank.js, the shared ids in
// assets/audio/README.md), and when the bank has no file for it, to the game's own synth voices (app.audio, the same
// voices the ground fight uses: js/ground/audio.js), so it sounds now and gets better as recordings are added.
//   - each shot from where it is: panned by where it is on screen, quieter off the middle and the further out the view is
//     zoomed; no more than three new sounds a frame, and each id capped in the bank (a busy wall stays clear, not mush)
//   - kills, shells, breaches, dropships and the silo's warhead as blasts sized by what blew up
//   - the siren; a wave broken (a sting) or the base overrun
//   - the music by the moment: calm while building, tension when a wave is close, combat in a wave, victory or defeat
//     as it ends, then calm again (music states in the bank; with none recorded the base keeps its quiet)
import { sfx, music } from '../core/soundbank.js';

const START_CAP = 3;     // new sounds a frame, at most

export function makeWaveSound(audio) {
  let started = 0, mState = null, after = 0, afterState = null;
  const ok = () => !!(audio && audio.ctx);
  // where a sound is: [volume 0..1, pan -1..1], from the view
  function place(view, x, z) {
    const p = view?.toScreenAny?.(x, z, 0.5); if (!p) return [0.7, 0];
    const r = view.canvas.getBoundingClientRect(), dx = (p[0] - r.left) / r.width * 2 - 1, dy = (p[1] - r.top) / r.height * 2 - 1;
    const off = Math.min(1, Math.hypot(dx, dy * 0.8) / 1.4), zoom = Math.max(0.35, Math.min(1, 16 / Math.max(8, view.zoom || 16)));
    return [Math.max(0.12, (1 - off * 0.65) * zoom) * (p[2] ? 0.3 : 1), Math.max(-0.85, Math.min(0.85, dx * 0.8))];
  }
  // one sound: the bank's recording, or the synth. id: the bank's id; synth(v, pan): the fallback
  function play(id, v, pan, synth) {
    if (!ok() || started >= START_CAP || v <= 0.02) return;
    started++;
    if (id && sfx(audio.ctx, audio.sfxBus, id, { vol: v, pan })) return;
    synth?.(v, pan);
  }
  function siren() { if (!ok()) return; if (!sfx(audio.ctx, audio.sfxBus, 'siren', { vol: 0.9 })) audio.siren(); }
  function blast(view, x, z, r, id) { const [v, pan] = place(view, x, z); play(id, Math.min(1, v * (0.6 + r / 20)), pan, (vv, pp) => audio.boom(r, vv, pp)); }

  // the music: the state the base is in now
  function setMusic(state) { if (!ok() || state === mState) return; mState = state; music(audio.ctx, audio.musBus, state); }

  return {
    siren,
    // a sound of the base's own (a building placed, finished): the bank's id, or the synth's voice by name
    cue(id, synth, vol = 0.7) { if (!ok()) return; if (!sfx(audio.ctx, audio.sfxBus, id, { vol })) audio[synth]?.(); },
    event(ev, sim, view) {
      if (!ok()) return;
      if (ev.t === 'kill') { const r = { L: 3, J: 4, M: 6, A: 7, H: 12 }[ev.k] || 4, foe = sim.foe(); if (foe === 'bots' || r >= 6) blast(view, ev.x, ev.z, r, r >= 12 ? 'explosion_big' : 'explosion_small'); else { const [v, pan] = place(view, ev.x, ev.z); play(null, v, pan, (vv, pp) => audio.snd('thud', vv, pp)); } }
      else if (ev.t === 'breach') { const N = sim.N; blast(view, ev.i % N, Math.floor(ev.i / N), 12, 'explosion_big'); }
      else if (ev.t === 'dropLand') { const [v, pan] = place(view, ev.x, ev.z); play('dropship', v, pan, (vv, pp) => audio.dropDown(vv, pp)); }
      else if (ev.t === 'siloFired') { siren(); play('explosion_huge', 1, 0, () => audio.nukeBlast()); }
      else if (ev.t === 'waveEnd') { const won = ev.out !== 'overrun'; after = won ? 9 : 12; afterState = won ? 'victory' : 'defeat'; setMusic(afterState);
        if (!sfx(audio.ctx, audio.sfxBus, won ? 'wave_cleared' : 'wave_lost', { vol: 0.9 })) audio[won ? 'win' : 'lose'](); }
    },
    // each frame: the wave's shots and shells as they happen, and the music for the moment
    frame(sim, view, dt) {
      started = 0;
      if (!ok() || !sim) return;
      const w = sim.wave;
      if (w) {
        const foe = sim.foe(), byId = new Map(w.foes.map((f) => [f.id, f]));
        for (const sh of w.shots) {
          if (started >= START_CAP) break;
          if (sh.foe) { const f = byId.get(+String(sh.src).slice(1)); if (!f || foe === 'bugs') continue; const [v, pan] = place(view, f.x, f.z); play(null, v * 0.8, pan, (vv, pp) => audio.snd(foe + (f.k === 'H' ? 'H' : f.k === 'M' ? 'M' : 'L'), vv, pp)); continue; }
          const f = byId.get(sh.f); if (!f) continue;
          if (String(sh.src)[0] === 'b') { const b = sim.byId(+String(sh.src).slice(1)); if (!b) continue; const [v, pan] = place(view, b.x + 0.5, b.z + 0.5); play('gun_heavy', v, pan, (vv, pp) => audio.snd('ac', vv, pp)); }
          else if (Math.random() < 0.5) { const [v, pan] = place(view, f.x, f.z); play('gun_rifle', v * 0.7, pan, (vv, pp) => audio.snd('rifle', vv, pp)); }
        }
        // the bugs bite at the wall: their own skitter
        if (foe === 'bugs' && started < START_CAP && Math.random() < dt * 4) { const at = w.foes.find((f) => f.st === 'atk'); if (at) { const [v, pan] = place(view, at.x, at.z); play(null, v * 0.7, pan, (vv, pp) => audio.snd('bugs' + (at.k === 'H' ? 'H' : at.k === 'M' ? 'M' : 'L'), vv, pp)); } }
        // shells landing (the view drains w.booms; these are seen here first)
        for (const bm of w.booms) if (!bm.heard) { bm.heard = true; if (bm.k === 'shell') blast(view, bm.x, bm.z, 6, 'explosion_small'); else if (bm.k === 'nuke') blast(view, bm.x, bm.z, 30, 'explosion_huge'); }
      }
      if (after > 0) { after -= dt; if (after <= 0) afterState = null; }
      const left = sim.waveIn?.();
      setMusic(w ? 'combat' : afterState || (sim.raid && !sim.raid.live && (left != null ? left <= 40 : sim.raid.alarm) ? 'tension' : 'calm'));
    },
    // leaving the base: the music fades
    stop() { if (ok()) music(audio.ctx, audio.musBus, null); mState = null; after = 0; afterState = null; },
    state: () => mState,
  };
}
