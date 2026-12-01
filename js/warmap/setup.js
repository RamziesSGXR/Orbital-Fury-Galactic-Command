// THE WAR MAP'S DOOR ON PLAY (the preview): carry on with the war in this browser, or start a new one on a map of a size
// (small, medium, large) at a difficulty. One save (SAVE_KEY), kept apart from the old campaign's. The last choices are remembered.
// (step 5) and against which enemies: the Foundry, the Molt, the Talon. (FEEDBACK.md, 1 December 2026: "the goal is all 3") A new
// war opens on all three at every size; one or two is the smaller war.
import { SAVE_KEY, LEVELS, MAPS, SIDE, ENEMIES } from './config.js';

const listOf = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const theOf = (s) => SIDE[s].name.replace(/^The /, 'the ');

const KEY = 'ofgc.warmap.setup', GUIDE_KEY = 'ofgc.warmap.guide';     // (the guided opening: on for a first war; 'off' once skipped, 'done' once finished)
const guideWas = () => { try { return localStorage.getItem(GUIDE_KEY); } catch { return null; } };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* only a convenience */ } };
export function savedWar() {
  try { const s = localStorage.getItem(SAVE_KEY); if (!s) return null; const o = JSON.parse(s); return o && Array.isArray(o.worlds) && !o.over ? { day: o.day, level: o.level, size: o.size || 'small', foes: Array.isArray(o.foes) ? o.foes : ['foundry'], fed: o.worlds.filter((w) => w.owner === 'fed').length, of: o.worlds.length } : null; } catch { return null; }
}

export function openSetup({ audio, modal }, go, capital = 'Solace') {
  const was = read() || {}, S = { level: LEVELS[was.level] ? was.level : 'normal', size: MAPS[was.size] ? was.size : 'small', foes: [...ENEMIES] };     // (the war opens on all three)
  const fix = () => { if (!S.foes.length) S.foes = [...ENEMIES]; };
  const keep = () => write({ level: S.level, size: S.size, foes: S.foes });
  fix(); S.guide = !['off', 'done'].includes(guideWas());
  function draw() {
    const sv = savedWar();
    modal.innerHTML = `<div class="plate mbox wm-setup">
      <h2>GALACTIC CAMPAIGN</h2>
      <p>Worlds on lanes, in real time with pause. Build at your stations and on the ground, send your fleets down the lanes, and take ${S.foes.length > 1 ? `the enemies' capitals, ${listOf(S.foes.map((s) => `<b>${SIDE[s].capital}</b>`))},` : `<b>${SIDE[S.foes[0]].capital}</b>, ${theOf(S.foes[0])}'s capital,`} before they take yours. Every battle stops the map: fight it, resolve it, or pull back.</p>
      ${sv ? `<div class="wm-cont"><div><b>YOUR WAR</b><span>Day ${Math.floor(sv.day) + 1} · ${MAPS[sv.size] ? MAPS[sv.size].name : ''} · ${LEVELS[sv.level] ? LEVELS[sv.level].name : ''} · against ${listOf(sv.foes.filter((s) => SIDE[s]).map(theOf))} · you hold ${sv.fed} of ${sv.of} worlds</span></div><button class="plate btn go" data-g="continue">CONTINUE</button></div>` : ''}
      <h3>A NEW WAR: THE MAP</h3><div class="row wrap">${Object.entries(MAPS).map(([k, m]) => `<button class="plate btn sm${S.size === k ? ' on' : ''}" data-g="size" data-k="${k}" title="${m.text}">${m.name} <small>${m.n} WORLDS</small></button>`).join('')}</div>
      <p class="dim">${MAPS[S.size].text}</p>
      <h3>THE ENEMY</h3><div class="row wrap">${ENEMIES.map((k) => `<button class="plate btn sm wm-foe-b ${k}${S.foes.includes(k) ? ' on' : ''}" data-g="foe" data-k="${k}" title="${SIDE[k].way}">${SIDE[k].short}</button>`).join('')}</div>
      <p class="dim">${S.foes.length === 3 ? 'All three: the war as it is meant to be fought. They fight each other too, with less appetite than they have for you.' : `${S.foes.length === 1 ? 'One enemy' : 'Two enemies'}: a smaller war. Pick all three for the whole of it.`} ${S.foes.map((s) => `${SIDE[s].name}: ${SIDE[s].way.replace(/^They /, 'they ')}`).join(' ')}</p>
      <h3>HOW HARD</h3><div class="row wrap">${Object.entries(LEVELS).map(([k, l]) => `<button class="plate btn sm${S.level === k ? ' on' : ''}" data-g="level" data-k="${k}" title="${l.text}">${l.name}</button>`).join('')}</div>
      <p class="dim">${LEVELS[S.level].text}</p>
      <h3>THE GUIDE</h3><div class="row wrap"><button class="plate btn sm${S.guide ? ' on' : ''}" data-g="guide" data-k="on">ON</button><button class="plate btn sm${S.guide ? '' : ' on'}" data-g="guide" data-k="off">OFF</button></div>
      <p class="dim">${S.guide ? 'A few short prompts on the map lead you through the war\'s first minutes, one at a time.' : 'No prompts: the war is yours to work out.'}</p>
      <div class="row"><button class="plate btn${sv ? '' : ' go'}" data-g="new">${sv ? 'START A NEW WAR (THIS ONE IS LOST)' : 'START THE WAR'}</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; audio.click();
    const k = b.dataset.g;
    if (k === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (k === 'level') { S.level = b.dataset.k; keep(); return draw(); }
    if (k === 'guide') { S.guide = b.dataset.k === 'on'; try { localStorage.setItem(GUIDE_KEY, S.guide ? 'on' : 'off'); } catch { /* only a convenience */ } return draw(); }
    if (k === 'size') { S.size = b.dataset.k; fix(); keep(); return draw(); }
    if (k === 'foe') { const f = b.dataset.k; S.foes = S.foes.includes(f) ? S.foes.filter((x) => x !== f) : ENEMIES.filter((x) => x === f || S.foes.includes(x)); fix(); keep(); return draw(); }
    if (k === 'continue' || k === 'new') { modal.hidden = true; modal.onclick = null; keep(); return go(k === 'continue' ? { mode: 'continue' } : { mode: 'new', level: S.level, size: S.size, foes: S.foes, guide: S.guide, capital }); }
  };
  draw();
}
