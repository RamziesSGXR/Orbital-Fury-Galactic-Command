// THE WAR MAP'S DOOR ON PLAY (the preview): carry on with the war in this browser, or start a new one on a map of a size
// (small, medium, large) at a difficulty. One save (SAVE_KEY), kept apart from the old campaign's. The last choices are remembered.
import { SAVE_KEY, LEVELS, MAPS } from './config.js';

const KEY = 'ofgc.warmap.setup';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* only a convenience */ } };
export function savedWar() {
  try { const s = localStorage.getItem(SAVE_KEY); if (!s) return null; const o = JSON.parse(s); return o && Array.isArray(o.worlds) && !o.over ? { day: o.day, level: o.level, size: o.size || 'small', fed: o.worlds.filter((w) => w.owner === 'fed').length, of: o.worlds.length } : null; } catch { return null; }
}

export function openSetup({ audio, modal }, go, capital = 'Solace') {
  const was = read() || {}, S = { level: LEVELS[was.level] ? was.level : 'normal', size: MAPS[was.size] ? was.size : 'small' };
  function draw() {
    const sv = savedWar();
    modal.innerHTML = `<div class="plate mbox wm-setup">
      <h2>THE WAR MAP <small>PREVIEW</small></h2>
      <p>The new campaign: worlds on lanes, in real time with pause. Build at your stations and on the ground, send your fleets down the lanes, and take <b>Crucible</b>, the Foundry's capital, before it takes yours. Every battle stops the map: fight it, resolve it, or pull back.</p>
      ${sv ? `<div class="wm-cont"><div><b>YOUR WAR</b><span>Day ${Math.floor(sv.day) + 1} · ${MAPS[sv.size] ? MAPS[sv.size].name : ''} · ${LEVELS[sv.level] ? LEVELS[sv.level].name : ''} · you hold ${sv.fed} of ${sv.of} worlds</span></div><button class="plate btn go" data-g="continue">CONTINUE</button></div>` : ''}
      <h3>A NEW WAR: THE MAP</h3><div class="row wrap">${Object.entries(MAPS).map(([k, m]) => `<button class="plate btn sm${S.size === k ? ' on' : ''}" data-g="size" data-k="${k}" title="${m.text}">${m.name} <small>${m.n} WORLDS</small></button>`).join('')}</div>
      <p class="dim">${MAPS[S.size].text}</p>
      <h3>HOW HARD</h3><div class="row wrap">${Object.entries(LEVELS).map(([k, l]) => `<button class="plate btn sm${S.level === k ? ' on' : ''}" data-g="level" data-k="${k}" title="${l.text}">${l.name}</button>`).join('')}</div>
      <p class="dim">${LEVELS[S.level].text}</p>
      <div class="row"><button class="plate btn${sv ? '' : ' go'}" data-g="new">${sv ? 'START A NEW WAR (THIS ONE IS LOST)' : 'START THE WAR'}</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; audio.click();
    const k = b.dataset.g;
    if (k === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (k === 'level') { S.level = b.dataset.k; write({ level: S.level, size: S.size }); return draw(); }
    if (k === 'size') { S.size = b.dataset.k; write({ level: S.level, size: S.size }); return draw(); }
    if (k === 'continue' || k === 'new') { modal.hidden = true; modal.onclick = null; write({ level: S.level, size: S.size }); return go(k === 'continue' ? { mode: 'continue' } : { mode: 'new', level: S.level, size: S.size, capital }); }
  };
  draw();
}
