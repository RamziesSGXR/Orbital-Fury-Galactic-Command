// THE STATION, PLAYED ALONE: ITS SETUP (docs/vision/station.md sections 2 and 9, item 2; decided by the direction, the hub,
// 1 December 2026). A new station is placed for a job, and the job is chosen here: a Shipyard, a Fortress or a Harbour. Any
// type builds any part; another type's own parts cost more, and changing type later is a long, costly refit. The last
// choice is remembered. go({ type }) founds the station.
import { C } from './config.js';
const KEY = 'ofgc.orbit.setup';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* only a convenience */ } };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

export function openSetup({ audio, modal }, go) {
  const was = read() || {};
  const S = { type: C.types[was.type] ? was.type : C.typeDefault };
  function draw() {
    modal.innerHTML = `<div class="plate mbox wm-setup or-setup">
      <h2>A NEW STATION</h2>
      <p>The Head Office wants it built for a job. Choose the job; the hull will show it.</p>
      <h3>BUILT FOR</h3><div class="row wrap">${Object.entries(C.types).map(([k, x]) => `<button class="plate btn sm${S.type === k ? ' on' : ''}" data-g="type" data-k="${k}">${esc(x.name.toUpperCase())}</button>`).join('')}</div>
      <p class="dim">${esc(C.types[S.type].text)} Another type's own parts cost ${Math.round((C.typeOff - 1) * 100)}% more; a refit to another type takes ${C.refit.days} days and ${C.refit.cost} CR a level.</p>
      <div class="row"><button class="plate btn go" data-g="go">FOUND THE STATION</button><button class="plate btn" data-g="back">BACK</button></div></div>`;
    modal.hidden = false;
  }
  modal.onclick = (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; audio.click();
    const g = b.dataset.g;
    if (g === 'back') { modal.hidden = true; modal.onclick = null; return; }
    if (g === 'go') { modal.hidden = true; modal.onclick = null; write(S); return go({ ...S }); }
    S[g] = b.dataset.k; write(S); draw();
  };
  draw();
}
