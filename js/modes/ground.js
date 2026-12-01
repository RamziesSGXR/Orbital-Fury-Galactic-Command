// THE GROUND: a battle of the war fought on the planet, with fire support from orbit. This is Orbital Fury whole: its
// armoury, briefing, mission (tactical panel, squads, building, supply pod, Demolition Charge, the planning pause, the map) and its
// debrief, running in its own page (ground.html) inside the theatre. This file hands it the fight the war room chose
// (`window.gcGround`) and takes the result back. The campaign's armoury and credits are the very objects it plays with.
import { GROUND_FOE, GROUND_OBJ } from '../core/game.js';     // (step 6: the old war room's tables)

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WON = (o) => o === 'victory' || o === 'complete';
const hash = (a, b, c) => { let h = (a * 2654435761) ^ (b * 40503) ^ (c * 97); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };

let app, ui, frame = null, snap = null, credits0 = 0;

const mode = {
  off: true,
  init(a, f) { app = a; ui = f; },
  // (step 6) a landing is only ever the war map's now: the old war room's path is gone with it
  enter(a) { mode.off = false; return mode.enterWarmap(a); },
  // (the war map) a landing played from the new map: everything it needs comes in `a.warmap` (attack or defence, the enemy,
  // the world's ground, how hard, the fleet overhead's worth); the result goes back as { win, ground } (abandon if called off)
  enterWarmap(a) {
    const W = a.warmap, g = app.camp, atk = W.side === 'atk';
    credits0 = g.wallet.bal; snap = JSON.stringify({ kit: g.kit, wallet: g.wallet });
    const objs = GROUND_OBJ[atk ? 'atk' : 'def'];
    window.gcGround = {
      kit: g.kit, wallet: g.wallet, tier: W.tier || 0, hints: app.settings.hints, level: W.level || 3, support: W.support || null, livery: app.faction,     // (tier: the war map's clearance opens the armoury)
      faction: GROUND_FOE[W.faction] || 'bots', biome: W.biome || 'grass', seed: W.seed, obj: objs[W.seed % objs.length], post: null, fleet: W.fleet || null, team: W.team || null, troopsOnly: !!W.troopsOnly, blight: W.blight ?? null,     // (the ground fight's item 3: the fleet in orbit, if the map sends it)
      op: atk ? `Landing at ${W.place}` : `Defence of ${W.place}`, side: atk ? 'atk' : 'def', place: W.place,
      callsign: (app.faction.name || '').toUpperCase().replace(/[^\w \-.]/g, '').slice(0, 16),
      preview: () => ({ chips: [], notes: [] }),
      onResult: (r) => { const win = WON(r.outcome); snap = null; setTimeout(() => ui.leave({ ground: true, win, livesLeft: r.livesLeft, livesMax: r.livesMax, credits: g.wallet.bal - credits0, team: W.team ? (r.team || []) : null }), 0); },     // (team: CAMPAIGN.md step 4, each member sent: { id, letter, name, state, downs, cause, kills })
      onAbort: () => { mode.undo(); setTimeout(() => ui.leave({ ground: true, abandon: true }), 0); },
    };
    $('s-theatre').classList.add('bare');
    frame = document.createElement('iframe'); frame.id = 'g-frame'; frame.title = 'Ground battle'; frame.setAttribute('allow', 'autoplay; fullscreen');
    const ready = new Promise((res) => { frame.onload = () => res(); });
    frame.src = 'ground.html' + (new URLSearchParams(location.search).has('debug') ? '?debug' : '');
    document.body.appendChild(frame);
    return ready.then(() => { try { frame.contentWindow.focus(); } catch { /* not focusable yet */ } });
  },
  undo() { if (!snap) return; const o = JSON.parse(snap); snap = null; Object.assign(app.camp.kit, o.kit); Object.assign(app.camp.wallet, o.wallet); },
  report() { mode.undo(); return { abandon: true }; },
  leave() { mode.off = true; if (frame) { frame.remove(); frame = null; } window.gcGround = null; $('s-theatre').classList.remove('bare'); },
  frame() { /* the ground runs on its own clock */ },
  // for the browser checks
  get game() { try { return frame && frame.contentWindow.__game; } catch { return null; } },
};
export default mode;
