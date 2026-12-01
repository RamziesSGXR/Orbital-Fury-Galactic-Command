// THE FLEET'S SHIPS, FOR EVERY GAME (GC 0.99.1, docs/ASSETS.md: one model for one thing). A warship is the space battle's
// class wherever it is drawn: the menu's war room, the station's drydock, the line-art pictures. Each class is its model
// (assets/models/sp_<key>.json, made by tools/blender/space.py) with its turrets and point-defence mounts set where the
// model's own list of parts puts them (sp_parts.json), at rest: barrels to the bow, each on its deck (a belly turret hangs
// under the keel, a side mount looks outboard). The same places the space battle turns them from (js/space/view.js).
//   fleetGeo(key) gives one geometry for all of it, read once and shared: metres in the model's frame (+Z the bow, +Y up,
// starboard -X), the box's middle at the origin, colours from the model, aSurf for the surface detail and aGlow on what gives
// light (windows, engines, lamps). fleetMaterial() lights those up.
import * as THREE from './vendor/three.js';
import { staticGeo, modelJSON } from './model3d.js';
import { noGlow } from './surface.js';

export const GLOW_RE = /glow|light|lamp|emit|vent|engine|neon|window|run|beacon|furnace|thrust/i;     // (as js/space/view.js)
const PATH = 'assets/models/', GEOS = new Map(), UP = new THREE.Vector3(0, 1, 0);
const mountFor = (key, kind) => (kind === 'pd' ? 'sp_pd' : kind === 'artillery' ? 'sp_foundry_artillery' : key.startsWith('foundry') ? 'sp_foundry_turret' : 'sp_fed_turret');

// a model file to a geometry with aGlow (1 on the triangles whose material gives light)
function lit(d, remap = null) {
  const g = staticGeo(d, remap), glow = new Float32Array(d.nt * 3);
  if (d.pal && d.mi) { const b = atob(d.mi), on = d.pal.map((n) => GLOW_RE.test(n)); for (let t = 0; t < d.nt; t++) if (on[b.charCodeAt(t)]) glow[t * 3] = glow[t * 3 + 1] = glow[t * 3 + 2] = 1; }
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  return g;
}
// several geometries (the same attributes, no index) into one
function merge(list) {
  const out = new THREE.BufferGeometry(), names = Object.keys(list[0].attributes);
  for (const n of names) {
    const size = list[0].attributes[n].itemSize, arr = new Float32Array(list.reduce((a, g) => a + g.attributes[n].count * size, 0)); let o = 0;
    for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].array.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

// key: a class as js/space/config.js names it ('fed_cruiser', 'foundry_destroyer'). A promise of the geometry, or null if the
// model is not there. The geometry is shared: clone it before changing it.
// remap (GC 0.99, the menu's fleet): colours by material name, as staticGeo takes them (the player's livery on our hulls:
// sp_fed_livery, sp_fed_livery_accent, sp_fed_glow, as the space battle sets them); each remap is a geometry of its own.
export function fleetGeo(key, path = PATH, remap = null) {
  const id = path + key + (remap ? JSON.stringify(remap) : ''); let p = GEOS.get(id); if (p) return p;
  p = Promise.all([modelJSON(`${path}sp_${key}.json`), modelJSON(`${path}sp_parts.json`)]).then(async ([d, parts]) => {
    if (!d || !d.frames) return null;
    const list = [lit(d, remap)], at = (parts && parts[key]) || [], info = (parts && parts._parts && parts._parts[key]) || [];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < info.length; i++) {
      const it = info[i] || {}; if (!/^(turret|artillery|pd)$/.test(it.kind) || !at[i]) continue;
      const m = await modelJSON(`${path}${it.mount || mountFor(key, it.kind)}.json`); if (!m || !m.frames) continue;
      const g = lit(m, remap), up = it.up ? V.set(it.up[0], it.up[1], it.up[2]).normalize() : V.copy(UP);
      Q.setFromUnitVectors(UP, up); M.compose(V.set(at[i][0], at[i][1], at[i][2]), Q, S); g.applyMatrix4(M); list.push(g);
    }
    return merge(list);
  }).catch(() => null);
  GEOS.set(id, p); p.then((g) => { if (!g) GEOS.delete(id); });     // (GC 0.99.13) not read: asked for again next time
  return p;
}

// A hull's material: the model's own colours, satin metal, and what gives light lit (glow: how bright).
export function fleetMaterial({ glow = 2.4, roughness = 0.52, metalness = 0.5, envMap = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMap, envMapIntensity: 0.55 });
  m.userData.glow = { value: glow };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = m.userData.glow;
    sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = 'uniform float uGlow;\nvarying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlow;');
  };
  m.customProgramCacheKey = () => 'fleethull';
  return noGlow(m);     // (GC 0.99.13: it lights its own, above; not again by surface.js)
}
