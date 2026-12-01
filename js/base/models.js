// Every building, person and vehicle, built in code from simple shapes. Faction colours and the logo come in
// through the materials, so the same standard-issue buildings look like they belong to whoever built them.
// A model's origin is the centre of its footprint at ground level, front facing +z, one tile = one unit.
import * as THREE from './vendor/three.js';
import { staticGeo, fetchJSON } from '../model3d.js';
import { pbr } from '../surface.js';
import { logoCanvas, lookOf } from './logo.js';
import { SLABS, SLAB_H } from './config.js';

const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; };

// ---------------------------------------------------------------- materials
export function makeMats(f) {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...o });
  const logo = new THREE.CanvasTexture(logoCanvas(f.logo, 256)); logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 4;
  const m = {
    concrete: std('#8d8f86'), wall: std('#a7a89c'), white: std('#d9dbd2'), dark: std('#2c302c'), metal: std('#6e7672', { metalness: 0.45, roughness: 0.5 }),
    steel: std('#4a514e', { metalness: 0.5, roughness: 0.45 }), sand: std('#b49a6a'), sandDark: std('#8e774f'), asphalt: std('#3f403d', { roughness: 0.95 }),
    prim: std(f.primary), primDark: std(shade(f.primary, 0.6)), sec: std(f.secondary), hazard: std('#ffd21f'), red: std('#b8322a'),
    glass: std('#9ad8ff', { metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.35 }),
    window: std('#1d2a33', { emissive: '#7fc8ff', emissiveIntensity: 0.25, roughness: 0.3 }),
    panel: std('#1b2a4a', { metalness: 0.6, roughness: 0.25 }), green: std('#4f8a3a'), green2: std('#77b84e'),
    water: std('#2a6d8f', { metalness: 0.5, roughness: 0.08 }), bronze: std('#8a6a3a', { metalness: 0.65, roughness: 0.35 }), gold: std('#d8b04a', { metalness: 0.8, roughness: 0.3 }),
    stone: std('#3b3d40'), e710: std('#1a1420', { metalness: 0.6, roughness: 0.15 }), rubber: std('#151515'),
    glowY: std('#3a2a00', { emissive: '#ffb020', emissiveIntensity: 1.4 }), glowB: std('#002033', { emissive: '#4db8ff', emissiveIntensity: 1.2 }),
    glowG: std('#002a10', { emissive: '#59ff8a', emissiveIntensity: 1.3 }), glowC: std('#002a30', { emissive: '#5ad6e8', emissiveIntensity: 1.35 }), glowP: std('#2a0030', { emissive: '#d35aff', emissiveIntensity: 1.25 }), glowR: std('#300', { emissive: '#ff3a2a', emissiveIntensity: 1.3 }),     // (FOB Commander's guide, item 7: glowC, the cyan light strips set into the plate. glowR, the red lights, was lost behind that comment from d3808b1: a building switched off or out of power had no lamp material and the base's view stopped drawing)
    cola: std('#b01f24'), colaFace: std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.55 }),
    logo: std('#ffffff', { map: logo, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, roughness: 0.9 }),
    logoLit: std('#ffffff', { map: logo, emissiveMap: logo, emissive: '#ffffff', emissiveIntensity: 0.6, transparent: true, alphaTest: 0.05 }),
    skin: std('#c99a78'), uniform: std(lookOf(f).uniform), helmet: std(lookOf(f).helmet), armband: std(lookOf(f).armband), crestOn: lookOf(f).crest, boots: std('#22251f'),
    vgArmour: std('#17181a', { metalness: 0.4, roughness: 0.5 }), vgGold: std('#e0b21c', { metalness: 0.5, roughness: 0.4 }), hair: std('#3b2f25'),
    civ0: std('#c9c2ad'), civ1: std('#7d8b99'), civ2: std('#a3b18a'), trim: std('#2a3038', { roughness: 0.7 }),
    floodPool: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      return new THREE.MeshBasicMaterial({ color: '#fff3d0', map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -24 }); })(),   // (GC 0.63) over every road layer
    coat: std('#141414'), cap: std('#e9e9e9'), paper: std('#f2f2ea'),
    dship: std('#4c5550', { metalness: 0.35, roughness: 0.6 }), olive: std('#4d5638', { metalness: 0.3, roughness: 0.7 }), oliveDark: std('#33392a', { metalness: 0.3, roughness: 0.7 }), lift: std('#e0b21c'), crate: std('#5d6a3e'), scaffold: new THREE.LineBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.8 }),
  };
  m.seflag = seFlagMat(f); m.hdbanner = vgBannerMat(f);
  m.signBurger = signMat('BIG VICTORY BURGER', '#c0392b', '#ffe600'); m.signChicken = signMat('PRIME TIME CLUCKS', '#1d3f8a', '#ffffff'); m.signCola = signMat('BUREAU COLA & FRIES', '#5a2a7a', '#ffd21f'); m.flag = flagMat(f, logo); m.banner = bannerMat(f); m.bill = billMat(f); m.tex = [logo, m.flag.map, m.banner.map, m.bill.map];
  // (GC 0.84) beauty: leaves, bark, lawn and flowers, flat-shaded like the ground's own trees
  m.leaf = std('#3f7a34', { flatShading: true, roughness: 1 }); m.leaf2 = std('#5f9a44', { flatShading: true, roughness: 1 }); m.hedge = std('#2f5f2a', { flatShading: true, roughness: 1 });
  m.bark = std('#5a4630'); m.lawn = std('#557a3a', { roughness: 1 }); m.gravel = std('#b9ab8c', { roughness: 1 }); m.bloomR = std('#d8453a'); m.bloomY = std('#f2c84a'); m.bloomW = std('#eeeeea');
  m.potty = std('#3d7fb0'); m.pottyRoof = std('#e8ecef'); m.grime = new THREE.MeshBasicMaterial({ color: '#3a2a12', transparent: true, opacity: 0, depthWrite: false });
  // construction standards and engineers (0.13)
  m.canvas = std('#7d7556', { roughness: 0.95 }); m.canvasDark = std('#5a5440', { roughness: 0.95 }); m.gravel = std('#857c6a', { roughness: 1 });
  m.ply = std('#a08560', { roughness: 0.9 }); m.hesco = std('#a89470', { roughness: 1 }); m.box1 = std('#5f6e7a', { metalness: 0.4, roughness: 0.55 }); m.box2 = std('#7a5a3a', { metalness: 0.4, roughness: 0.55 });
  m.lagoonW = std('#4a4a2a', { metalness: 0.3, roughness: 0.2 });
  // (GC 0.95) the models made in Blender: each triangle as rough and metallic as what it is made of (js/surface.js pbr), as in the
  // ground fight; the materials above, made here, keep the roughness and metal they are given
  m.model = pbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide }));
  m.engSuit = std('#5d6046'); m.hardhat = std('#e8b81a', { roughness: 0.5 }); m.vest = std('#ff7a1a', { emissive: '#ff5a00', emissiveIntensity: 0.15 }); m.cross = std('#1f9a5a');     // (GC 0.45: the aid mark is a green cross; a red one is a protected emblem)
  return m;
}
// The Vanguards banner: an original design for this game, a yellow helmet on black over hazard stripes.
function vgBannerMat(f) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 384; const g = c.getContext('2d');
  // (GC 0.43) the fleet's own: its colours, its crest, the Vanguards' name. (It was black and yellow chevrons under a helmet: another game's.)
  const P = (f && f.primary) || '#2f8f9c', S = (f && f.secondary) || '#f2efe4';
  g.fillStyle = '#1c2026'; g.fillRect(0, 0, 192, 384); g.fillStyle = P; g.fillRect(0, 0, 192, 46); g.fillRect(0, 330, 192, 54); g.fillStyle = S; g.fillRect(0, 46, 192, 6); g.fillRect(0, 324, 192, 6);
  try { g.drawImage(logoCanvas(f.logo, 128), 32, 84, 128, 128); } catch { /* no crest yet */ }
  g.fillStyle = S; g.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.fillText('VANGUARDS', 96, 262);
  g.fillRect(30, 276, 132, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 });
}
function signMat(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = fg; g.fillRect(0, 0, 512, 6); g.fillRect(0, 90, 512, 6);
  g.font = 'bold 40px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 490);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.6 });
}
// The Head Office flag: an original design for this game, a golden globe with wings on deep blue.
function seFlagMat(f) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d');
  // (GC 0.43) HEAD OFFICE FLIES THE COMPANY'S OWN FLAG: the fleet's colour, a band of its second colour at the hoist and the foot,
  // its crest in the middle. (It was a winged globe over three stars on navy: another game's flag.)
  const P = (f && f.primary) || '#2f8f9c', S = (f && f.secondary) || '#f2efe4';
  g.fillStyle = P; g.fillRect(0, 0, 384, 256); g.fillStyle = S; g.fillRect(0, 0, 54, 256); g.fillRect(54, 214, 330, 10);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(54, 224, 330, 32);
  try { g.drawImage(logoCanvas(f.logo, 160), 139, 30, 160, 160); } catch { /* no crest yet */ }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 });
}
function flagMat(f, logo) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = f.primary; g.fillRect(0, 0, 384, 256); g.fillStyle = f.secondary; g.fillRect(0, 0, 384, 18); g.fillRect(0, 238, 384, 18);
  g.drawImage(logo.image, 112, 48, 160, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 });
}
function bannerMat(f) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = f.primary; g.fillRect(0, 0, 192, 384);
  g.fillStyle = f.secondary; g.fillRect(14, 0, 10, 384); g.fillRect(168, 0, 10, 384);
  g.beginPath(); g.moveTo(0, 340); g.lineTo(96, 384); g.lineTo(192, 340); g.lineTo(192, 384); g.lineTo(0, 384); g.fill();
  const l = logoCanvas(f.logo, 160); g.drawImage(l, 16, 90, 160, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 });
}
function billMat(f) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#0b0f0c'; g.fillRect(0, 0, 512, 256); g.fillStyle = f.primary; g.fillRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 512, 256);
  g.drawImage(logoCanvas(f.logo, 200), 20, 28, 200, 200);
  g.fillStyle = f.secondary; g.fillRect(236, 60, 256, 4);
  g.fillStyle = '#ffffff'; g.font = 'bold 30px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'top';
  wrap(g, f.name.toUpperCase(), 238, 76, 260, 34, 3);
  g.fillStyle = f.secondary; g.font = 'italic 20px Georgia, serif'; wrap(g, `"${f.motto}"`, 238, 190, 260, 24, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.6 });
}
export function wrap(g, text, x, y, w, lh, max) {
  const words = text.split(' '); let line = '', n = 0;
  for (const word of words) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText(t).width > w && line) { g.fillText(line, x, y + n * lh); line = word; if (++n >= max) return; } else line = t;
  }
  if (line) g.fillText(line, x, y + n * lh);
}

// ---------------------------------------------------------------- shape helpers
function add(g, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true;
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  g.add(m); return m;
}
const box = (g, w, h, d, mat, x, y, z, o) => add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z, o);
const cyl = (g, rt, rb, h, mat, x, y, z, o = {}) => add(g, new THREE.CylinderGeometry(rt, rb, h, o.seg || 14), mat, x, y, z, o);
const ball = (g, r, mat, x, y, z, o = {}) => add(g, new THREE.SphereGeometry(r, o.seg || 12, o.seg ? o.seg / 2 : 8), mat, x, y, z, o);
const plane = (g, w, h, mat, x, y, z, o) => add(g, new THREE.PlaneGeometry(w, h), mat, x, y, z, { cast: false, ...o });
// (FOB Commander's guide, item 7) a cable strung between two points [x, y, z]
const cable = (g, mat, a, b, r = 0.007) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = add(g, new THREE.CylinderGeometry(r, r, d.length(), 4), mat, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, { cast: false }); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
function prism(g, len, w, h, mat, x, y, z) {   // a gable roof running along x
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2); geo.rotateY(Math.PI / 2);
  return add(g, geo, mat, x, y, z);
}
// (GC 0.67) A line of concrete barriers, len long, along x (turned ry): the fleet's way of walling a door or a yard. (It was
// sandbags, which belong to an old war.) Each section is the sloped barrier's own profile, a stripe of hazard paint along the top
// of every other one.
const BARRIER = (() => { const s = new THREE.Shape(); s.moveTo(-0.065, 0); s.lineTo(0.065, 0); s.lineTo(0.04, 0.05); s.lineTo(0.026, 0.17); s.lineTo(-0.026, 0.17); s.lineTo(-0.04, 0.05); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.27, bevelEnabled: false }); geo.translate(0, 0, -0.135); geo.rotateY(Math.PI / 2); return geo; })();
function barriers(g, m, x, z, len, ry = 0) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  const n = Math.max(1, Math.round(len / 0.29)), step = len / n;
  for (let i = 0; i < n; i++) { const bx = -len / 2 + (i + 0.5) * step; add(s, BARRIER.clone(), m.concrete, bx, 0, 0); if (i % 2 === 0) box(s, 0.2, 0.012, 0.04, m.hazard, bx, 0.176, 0, { cast: false }); }
}
function flagCloth(g, mat, w, h, x, y, z) {
  const geo = new THREE.PlaneGeometry(w, h, 10, 3); geo.translate(w / 2, 0, 0);
  const m = add(g, geo, mat, x, y, z); m.userData.wave = { w, base: geo.attributes.position.array.slice() };
  return m;
}
// A storey in the Head Office city style: pale concrete panels on a dark plinth, a recessed band of windows, a trim band in
// colour round the top and a dark roof lip. y0: the height of its floor. bays: window panes across the front
function block(g, m, w, h, d, x, y0, z, trim = m.prim, bays = 4) {
  box(g, w + 0.06, 0.1, d + 0.06, m.trim, x, y0 + 0.05, z);
  box(g, w, h - 0.1, d, m.wall, x, y0 + 0.1 + (h - 0.1) / 2, z);
  box(g, w + 0.05, 0.09, d + 0.05, trim, x, y0 + h - 0.1, z);
  box(g, w + 0.02, 0.04, d + 0.02, m.dark, x, y0 + h + 0.005, z, { cast: false });   // sits proud of the wall top so the two never share a plane
  const wy = y0 + h * 0.5, wh = Math.min(0.22, h * 0.3);
  box(g, w - 0.3, wh + 0.06, 0.02, m.trim, x, wy, z + d / 2 + 0.005, { cast: false });
  for (let i = 0; i < bays; i++) box(g, (w - 0.4) / bays - 0.05, wh, 0.03, m.window, x - (w - 0.4) / 2 + (i + 0.5) * (w - 0.4) / bays, wy, z + d / 2 + 0.008, { cast: false });
  for (const s of [-1, 1]) { box(g, 0.02, wh + 0.06, d - 0.4, m.trim, x + s * (w / 2 + 0.005), wy, z, { cast: false }); box(g, 0.03, wh, d - 0.6, m.window, x + s * (w / 2 + 0.008), wy, z, { cast: false }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.1, h - 0.1, 0.1, m.concrete, x + sx * (w / 2 - 0.02), y0 + 0.1 + (h - 0.1) / 2, z + sz * (d / 2 - 0.02));
}
function slab(g, m, w, d, mat = m.concrete) { box(g, w - 0.08, 0.08, d - 0.08, mat, 0, 0.04, 0, { cast: false }); }
// (FOB Commander's guide, item 7) A PREFAB MODULE: a box of painted plate, ribbed along its front like a container, the
// livery's band at its eaves, a dark roof lip, a cyan strip set in under the band. y0: its floor. Returns its roof's height.
function prefab(g, m, w, h, d, x, y0, z, mat = m.wall) {
  box(g, w, h, d, mat, x, y0 + h / 2, z);
  const n = Math.max(2, Math.round(w / 0.19)); for (let i = 0; i <= n; i++) box(g, 0.022, h - 0.04, 0.02, m.trim, x - w / 2 + 0.04 + i * (w - 0.08) / n, y0 + h / 2, z + d / 2 + 0.005);
  box(g, w + 0.04, 0.06, d + 0.04, m.prim, x, y0 + h + 0.03, z); box(g, w + 0.02, 0.03, d + 0.02, m.dark, x, y0 + h + 0.075, z);
  box(g, w - 0.1, 0.02, 0.02, m.glowC, x, y0 + h - 0.05, z + d / 2 + 0.012);
  return y0 + h + 0.09;
}

// ---------------------------------------------------------------- buildings
const MAKE = {
  // (FOB Commander's guide, section 9 item 7; decided by the direction, the hub, 1 December 2026) CYBERPUNK MILITARY PREFAB,
  // section 4's look: containers and prefab modules on concrete, painted steel, hazard yellow on edges and rails, the cyan
  // light strips set into the plate (not painted on), screens bolted to the prefab and a lit sign on a mast in the livery,
  // cables strung between. Low, one or two storeys; the slot buildings the most lit things in their part of the base.
  hq(g, m) {   // the command post: an armoured two-storey block of prefab modules, an ops room glazed on top, a comms mast and dish, a big lit sign
    slab(g, m, 3, 3);
    box(g, 2.6, 0.1, 2.2, m.trim, 0, 0.09, -0.2); for (const x of [-1.27, 1.27]) for (const z of [-1.27, 0.87]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.09, z);
    box(g, 2.5, 1.1, 2.1, m.wall, 0, 0.69, -0.2); box(g, 2.56, 0.08, 2.16, m.prim, 0, 1.28, -0.2);
    for (let i = 0; i < 12; i++) box(g, 0.025, 1.04, 0.02, m.trim, -1.15 + i * 0.21, 0.69, 0.855);     // ribbed like the containers it is made of
    for (const s of [-1, 1]) { box(g, 0.06, 1.0, 2.1, m.metal, s * 1.265, 0.69, -0.2); box(g, 0.065, 0.06, 2.12, m.hazard, s * 1.266, 0.22, -0.2); }     // armour plate at its ends, hazard along its foot
    box(g, 2.3, 0.14, 0.03, m.window, 0, 1.0, 0.865); box(g, 2.5, 0.025, 0.02, m.glowC, 0, 1.22, 0.865); box(g, 2.5, 0.025, 0.02, m.glowC, 0, 0.18, 0.865);
    box(g, 0.5, 0.62, 0.05, m.dark, 0, 0.45, 0.87); for (const x of [-0.27, 0.27]) box(g, 0.05, 0.66, 0.05, m.hazard, x, 0.47, 0.88); box(g, 0.74, 0.06, 0.3, m.prim, 0, 0.8, 1.0); box(g, 0.64, 0.015, 0.015, m.glowC, 0, 0.77, 1.15);
    for (const x of [-0.7, 0.7]) { box(g, 0.34, 0.22, 0.02, m.dark, x, 0.5, 0.875); plane(g, 0.3, 0.18, m.logoLit, x, 0.5, 0.887); }     // screens either side of the door
    // the ops room on top, glazed all round, its roof plant and the crest
    box(g, 1.5, 0.66, 1.3, m.wall, 0, 1.65, -0.4); box(g, 1.56, 0.07, 1.36, m.prim, 0, 2.01, -0.4); box(g, 1.52, 0.22, 1.32, m.window, 0, 1.72, -0.4);
    box(g, 1.56, 0.02, 1.36, m.glowC, 0, 1.6, -0.4); plane(g, 0.56, 0.56, m.logo, 0, 1.5, 0.268);
    box(g, 0.36, 0.16, 0.3, m.metal, 0.45, 2.12, -0.7); box(g, 0.3, 0.12, 0.26, m.metal, -0.15, 2.1, -0.75);
    // the comms mast, cables strung down, its red light; the dish
    cyl(g, 0.02, 0.03, 1.5, m.metal, 0.6, 2.75, -0.75); for (const y of [2.3, 2.8, 3.3]) box(g, 0.14, 0.012, 0.012, m.steel, 0.6, y, -0.75); ball(g, 0.04, m.glowR, 0.6, 3.52, -0.75);
    cable(g, m.rubber, [0.6, 3.1, -0.75], [0.76, 2.05, -1.06]); cable(g, m.rubber, [0.6, 3.1, -0.75], [-0.76, 2.05, -1.06], 0.006);     // its guy wires
    const dish = new THREE.Group(); dish.position.set(-0.5, 2.25, -0.65); g.add(dish);
    cyl(dish, 0.02, 0.02, 0.25, m.metal, 0, -0.1, 0); add(dish, new THREE.SphereGeometry(0.25, 14, 6, 0, Math.PI * 2, 0, 1.0), m.white, 0, 0.05, 0, { rx: -0.9 });
    g.userData.spin = dish;
    // the big sign at the corner, lit in the livery
    cyl(g, 0.025, 0.03, 1.5, m.steel, -1.35, 0.75, 1.05); box(g, 0.66, 0.42, 0.05, m.dark, -1.35, 1.55, 1.05); plane(g, 0.58, 0.34, m.logoLit, -1.35, 1.55, 1.078); box(g, 0.66, 0.015, 0.015, m.glowC, -1.35, 1.33, 1.08);
    barriers(g, m, -0.95, 1.3, 0.8); barriers(g, m, 0.95, 1.3, 0.8);
  },
  starter(g, m) {   // the HQ and its pad, side by side: the base's first footprint
    const a = new THREE.Group(); MAKE.hq(a, m); a.position.x = -1.5; const b = new THREE.Group(); MAKE.pad(b, m); b.position.x = 1.5; g.add(a, b);
  },
  pad(g, m) {
    box(g, 2.9, 0.1, 2.9, m.asphalt, 0, 0.05, 0, { cast: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 40), m.hazard); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.105; g.add(ring);
    box(g, 0.12, 0.01, 1.0, m.hazard, -0.32, 0.105, 0, { cast: false }); box(g, 0.12, 0.01, 1.0, m.hazard, 0.32, 0.105, 0, { cast: false }); box(g, 0.64, 0.01, 0.12, m.hazard, 0, 0.105, 0, { cast: false });
    for (const [x, z] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) box(g, 0.1, 0.08, 0.1, m.glowY, x, 0.14, z);
  },
  depot(g, m) {   // (FOB Commander's guide, item 7: what every base has) a container depot: two containers at the back, one in the livery stacked, an open canopy over the crate bays, hazard bay lines, a lit sign on the roof and a sodium lamp
    slab(g, m, 2, 2);
    box(g, 1.84, 0.5, 0.46, m.box1, 0, 0.33, -0.7); for (let i = 0; i < 13; i++) box(g, 0.022, 0.46, 0.02, m.trim, -0.84 + i * 0.14, 0.33, -0.466);     // the container, ribbed
    for (const s of [-1, 1]) box(g, 0.02, 0.46, 0.42, m.trim, s * 0.925, 0.33, -0.7);     // its doors' frames
    box(g, 0.9, 0.44, 0.44, m.prim, -0.45, 0.8, -0.7); for (let i = 0; i < 6; i++) box(g, 0.02, 0.4, 0.02, m.primDark, -0.85 + i * 0.16, 0.8, -0.476);
    for (const [x, z] of [[-0.88, -0.4], [0.88, -0.4], [-0.88, 0.62], [0.88, 0.62]]) { box(g, 0.07, 0.95, 0.07, m.steel, x, 0.555, z); box(g, 0.08, 0.2, 0.08, m.hazard, x, 0.18, z); }
    box(g, 1.9, 0.05, 1.12, m.dark, 0, 1.055, 0.11); box(g, 1.92, 0.09, 0.04, m.prim, 0, 1.01, 0.69); box(g, 1.8, 0.02, 0.02, m.glowC, 0, 0.955, 0.705);
    box(g, 1.72, 0.004, 0.03, m.hazard, 0, 0.082, 0.42, { cast: false }); box(g, 0.03, 0.004, 0.7, m.hazard, 0, 0.082, 0.05, { cast: false });
    for (const x of [-0.75, -0.35]) box(g, 0.03, 0.1, 0.03, m.steel, x, 1.12, 0.6); box(g, 0.52, 0.22, 0.04, m.dark, -0.55, 1.27, 0.6); plane(g, 0.46, 0.17, m.logoLit, -0.55, 1.27, 0.621);
    cyl(g, 0.015, 0.02, 1.3, m.steel, 0.93, 0.73, 0.9); box(g, 0.12, 0.06, 0.08, m.dark, 0.93, 1.38, 0.86); box(g, 0.1, 0.02, 0.02, m.glowY, 0.93, 1.35, 0.82);
    const crates = [];
    for (let i = 0; i < 12; i++) { const c = box(g, 0.32, 0.28, 0.32, i % 3 ? m.crate : m.e710, -0.55 + (i % 4) * 0.37, 0.22 + Math.floor(i / 8) * 0.29, -0.2 + (Math.floor(i / 4) % 2) * 0.37); crates.push(c); }
    g.userData.crates = crates;
  },
  solar(g, m) {   // (FOB Commander's guide, item 7: what every base has) three tables of panels on a gravel bed, framed, on posts on footings; an inverter with its status light and the cable run to it
    box(g, 1.9, 0.03, 0.86, m.gravel, 0, 0.015, 0, { cast: false });
    const T = Math.tan(0.45), at = (zl) => [0.42 + zl * Math.sin(0.45), zl * Math.cos(0.45)];
    for (const x of [-0.66, -0.12, 0.42]) {
      for (const [z, s] of [[0.27, 1], [-0.27, -1]]) for (const dx of [-0.2, 0.2]) { const top = 0.42 + s * 0.27 * T - 0.02; box(g, 0.08, 0.06, 0.08, m.concrete, x + dx, 0.06, z); box(g, 0.035, top - 0.09, 0.035, m.steel, x + dx, 0.09 + (top - 0.09) / 2, z); }
      box(g, 0.5, 0.02, 0.77, m.metal, x, 0.415, 0, { rx: -0.45 }); box(g, 0.48, 0.03, 0.73, m.panel, x, 0.42, 0, { rx: -0.45 });
      for (const zl of [-0.18, 0.18]) { const [y, z] = at(zl); box(g, 0.48, 0.032, 0.01, m.metal, x, y, z, { rx: -0.45 }); }
      { const [y, z] = at(0); box(g, 0.01, 0.032, 0.73, m.metal, x, y, z, { rx: -0.45 }); }
    }
    box(g, 0.2, 0.34, 0.24, m.dark, 0.82, 0.2, 0.05); box(g, 0.22, 0.03, 0.26, m.steel, 0.82, 0.385, 0.05);
    box(g, 0.12, 0.015, 0.01, m.glowC, 0.82, 0.3, 0.172); box(g, 0.08, 0.06, 0.008, m.hazard, 0.82, 0.17, 0.172);
    box(g, 1.5, 0.014, 0.04, m.rubber, -0.13, 0.037, -0.38, { cast: false }); cable(g, m.rubber, [0.62, 0.04, -0.38], [0.8, 0.1, -0.07], 0.012);
  },
  gen(g, m) {   // (FOB Commander's guide, item 7: what every base has) a containerised generator set: ribbed and louvred, a radiator and fan at one end, two stacks with soot on their lips, a fuel tank on saddles behind barriers, a lit gauge and a screen
    slab(g, m, 2, 2);
    box(g, 1.52, 0.08, 1.0, m.trim, -0.08, 0.12, -0.25); for (const x of [-0.82, 0.66]) for (const z of [-0.73, 0.23]) box(g, 0.07, 0.085, 0.07, m.hazard, x, 0.12, z);
    box(g, 1.4, 0.72, 0.9, m.wall, -0.08, 0.52, -0.25); box(g, 1.44, 0.07, 0.94, m.prim, -0.08, 0.875, -0.25); box(g, 1.42, 0.03, 0.92, m.dark, -0.08, 0.925, -0.25);
    for (let i = 0; i < 11; i++) box(g, 0.022, 0.68, 0.02, m.trim, -0.73 + i * 0.13, 0.52, 0.205);
    for (const x of [-0.55, -0.2]) { box(g, 0.3, 0.32, 0.02, m.dark, x, 0.45, 0.212); for (let k = 0; k < 5; k++) box(g, 0.3, 0.018, 0.03, m.steel, x, 0.32 + k * 0.065, 0.218); }
    box(g, 1.4, 0.02, 0.02, m.glowC, -0.08, 0.83, 0.215);
    box(g, 0.26, 0.2, 0.02, m.dark, 0.32, 0.45, 0.212); plane(g, 0.22, 0.16, m.logoLit, 0.32, 0.45, 0.224);
    const glow = box(g, 0.26, 0.05, 0.02, m.glowY.clone(), 0.32, 0.68, 0.214); g.userData.glow = glow;     // (its own: a generator running or not no longer dims every sodium lamp in the base)
    box(g, 0.1, 0.62, 0.82, m.dark, -0.83, 0.5, -0.25); cyl(g, 0.22, 0.22, 0.02, m.steel, -0.885, 0.52, -0.25, { rz: Math.PI / 2, seg: 18 }); cyl(g, 0.05, 0.05, 0.03, m.dark, -0.895, 0.52, -0.25, { rz: Math.PI / 2 });
    for (const x of [-0.45, -0.1]) { cyl(g, 0.06, 0.07, 0.6, m.steel, x, 1.24, -0.52); cyl(g, 0.066, 0.066, 0.08, m.dark, x, 1.5, -0.52); box(g, 0.16, 0.02, 0.16, m.dark, x, 1.58, -0.5, { rx: 0.35 }); }
    box(g, 0.32, 0.12, 0.3, m.metal, 0.3, 1.0, -0.4); cyl(g, 0.1, 0.1, 0.02, m.dark, 0.3, 1.07, -0.4);
    cyl(g, 0.2, 0.2, 0.75, m.white, 0.5, 0.36, 0.62, { rz: Math.PI / 2, seg: 16 }); cyl(g, 0.205, 0.205, 0.07, m.hazard, 0.5, 0.36, 0.62, { rz: Math.PI / 2, seg: 16 });
    for (const x of [0.25, 0.75]) box(g, 0.06, 0.18, 0.34, m.dark, x, 0.17, 0.62);
    cable(g, m.steel, [0.2, 0.3, 0.6], [0.22, 0.3, 0.22], 0.015);
    barriers(g, m, -0.45, 0.82, 0.8);
  },
  barracks(g, m) {   // two stacked accommodation modules with an outside stair and walkway, plant and a sign mast on the roof
    slab(g, m, 3, 2);
    box(g, 2.8, 0.1, 1.66, m.trim, 0, 0.09, -0.08);     // the plinth, hazard on its corners
    for (const x of [-1.37, 1.37]) for (const z of [-0.88, 0.72]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.09, z);
    // the lower module: a long prefab, ribbed like a container, a lit strip under its eaves
    box(g, 2.66, 0.6, 1.46, m.wall, 0, 0.44, -0.08);
    for (let i = 0; i < 13; i++) box(g, 0.025, 0.56, 0.02, m.trim, -1.26 + i * 0.21, 0.44, 0.655);
    box(g, 2.72, 0.06, 1.52, m.dark, 0, 0.77, -0.08); box(g, 2.66, 0.022, 0.02, m.glowC, 0, 0.73, 0.66);
    for (const x of [-0.82, 0.82]) { box(g, 0.78, 0.16, 0.02, m.window, x, 0.5, 0.66); box(g, 0.82, 0.02, 0.03, m.trim, x, 0.59, 0.665); }
    // the door: hazard frame, a lit canopy, a screen beside it in the livery
    box(g, 0.42, 0.52, 0.03, m.dark, 0, 0.4, 0.66); for (const x of [-0.23, 0.23]) box(g, 0.04, 0.56, 0.04, m.hazard, x, 0.42, 0.67);
    box(g, 0.66, 0.04, 0.34, m.trim, 0, 0.71, 0.82); box(g, 0.56, 0.015, 0.015, m.glowC, 0, 0.69, 0.98);
    box(g, 0.22, 0.14, 0.02, m.dark, 0.38, 0.5, 0.67); plane(g, 0.19, 0.11, m.logoLit, 0.38, 0.5, 0.682);
    // the upper module, set back, the crest on it; a walkway along its front and the stair up the side
    box(g, 1.7, 0.46, 1.02, m.white, -0.4, 1.03, -0.3); box(g, 1.76, 0.05, 1.08, m.prim, -0.4, 1.28, -0.3);
    for (let i = 0; i < 8; i++) box(g, 0.022, 0.42, 0.02, m.trim, -1.2 + i * 0.23, 1.03, 0.215);
    box(g, 0.9, 0.12, 0.02, m.window, -0.72, 1.07, 0.215); plane(g, 0.3, 0.3, m.logo, 0.12, 1.05, 0.215);
    box(g, 1.76, 0.03, 0.3, m.steel, -0.4, 0.8, 0.36); for (let i = 0; i <= 6; i++) cyl(g, 0.01, 0.01, 0.2, m.steel, -1.26 + i * 0.29, 0.92, 0.5, { seg: 5 });
    box(g, 1.76, 0.015, 0.015, m.hazard, -0.4, 1.02, 0.5);
    for (let i = 0; i < 5; i++) box(g, 0.24, 0.025, 0.1, m.steel, 0.76, 0.12 + i * 0.14, 0.42 - i * 0.07);     // the stair
    cyl(g, 0.01, 0.01, 0.76, m.hazard, 0.88, 0.5, 0.2, { rx: 0.45, seg: 5 });
    // on the roofs: plant, a sign mast with the lit crest, cables strung to it, a red light on top
    box(g, 0.36, 0.18, 0.32, m.metal, 0.85, 0.89, -0.42); cyl(g, 0.11, 0.11, 0.04, m.dark, 0.85, 1.0, -0.42); box(g, 0.28, 0.12, 0.24, m.metal, 0.85, 0.86, 0.12);
    cyl(g, 0.02, 0.025, 0.9, m.steel, 1.15, 1.25, -0.7); box(g, 0.5, 0.32, 0.04, m.dark, 1.15, 1.6, -0.7); plane(g, 0.42, 0.26, m.logoLit, 1.15, 1.6, -0.677);
    box(g, 0.5, 0.012, 0.012, m.glowC, 1.15, 1.43, -0.68); ball(g, 0.025, m.glowR, 1.15, 1.79, -0.7);
    cable(g, m.rubber, [0.85, 1.0, -0.42], [1.15, 1.42, -0.7]); cable(g, m.rubber, [0.35, 1.3, -0.62], [1.13, 1.5, -0.7]);
    // a floodlight on its pole at the corner, sodium
    cyl(g, 0.015, 0.02, 1.2, m.steel, -1.35, 0.6, 0.75); box(g, 0.12, 0.06, 0.08, m.dark, -1.35, 1.2, 0.72); box(g, 0.1, 0.02, 0.02, m.glowY, -1.35, 1.17, 0.76);
    barriers(g, m, -0.9, 0.92, 0.9); barriers(g, m, 0.9, 0.92, 0.9);
  },
  parade(g, m) {   // (FOB Commander's guide, item 7: the training grounds) the square: its markings, a reviewing dais of concrete steps under an armoured canopy on its own posts, two big screens either side, flags, floodlight masts at the corners
    box(g, 3.9, 0.06, 2.9, m.asphalt, 0, 0.03, 0, { cast: false });
    for (const [w, d, x, z] of [[3.7, 0.04, 0, 1.35], [3.7, 0.04, 0, -1.0], [0.04, 2.35, -1.85, 0.18], [0.04, 2.35, 1.85, 0.18]]) box(g, w, 0.01, d, m.sec, x, 0.065, z, { cast: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.45, 32), m.sec); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.066, 0.2); g.add(ring);
    box(g, 1.4, 0.25, 0.5, m.concrete, 0, 0.13, -1.2); box(g, 1.0, 0.2, 0.35, m.concrete, 0, 0.35, -1.27); box(g, 1.42, 0.02, 0.02, m.hazard, 0, 0.25, -0.95);
    for (const x of [-0.7, 0.7]) box(g, 0.05, 0.7, 0.05, m.steel, x, 0.6, -1.25); box(g, 1.5, 0.05, 0.6, m.dark, 0, 0.97, -1.25); box(g, 1.52, 0.04, 0.03, m.prim, 0, 0.97, -0.94); box(g, 1.4, 0.012, 0.012, m.glowC, 0, 0.94, -0.94);
    for (const x of [-1.25, 1.25]) { for (const dx of [-0.25, 0.25]) box(g, 0.04, 0.9, 0.04, m.steel, x + dx, 0.5, -1.3); box(g, 0.62, 0.38, 0.05, m.dark, x, 0.82, -1.3); plane(g, 0.56, 0.32, m.logoLit, x, 0.82, -1.273); }
    for (const x of [-1.7, 1.7]) { cyl(g, 0.02, 0.025, 1.6, m.metal, x, 0.8, -1.3); flagCloth(g, m.flag, 0.6, 0.4, x, 1.4, -1.3); }
    for (const [x, z] of [[-1.88, 1.38], [1.88, 1.38]]) { cyl(g, 0.02, 0.025, 1.5, m.steel, x, 0.8, z); box(g, 0.14, 0.07, 0.09, m.dark, x, 1.55, z - 0.04); box(g, 0.12, 0.02, 0.02, m.glowY, x, 1.52, z - 0.09); }
  },
  armory(g, m) {   // (GC 0.67) an armoured vault: slab-sided steel, armour plate leaning on its flanks, a raised roof with vents, a blast door under chevrons and a light, barriers along its sides (it was a shed, sandbagged)
    slab(g, m, 2, 2);
    box(g, 1.7, 0.1, 1.6, m.trim, 0, 0.09, -0.05); box(g, 1.5, 0.66, 1.4, m.steel, 0, 0.47, -0.05);
    for (const s of [-1, 1]) box(g, 0.08, 0.6, 1.3, m.primDark, s * 0.78, 0.42, -0.05, { rz: s * 0.22 });
    box(g, 1.62, 0.08, 1.5, m.dark, 0, 0.84, -0.05); box(g, 1.2, 0.14, 1.0, m.primDark, 0, 0.95, -0.15);
    for (const x of [-0.42, 0.42]) box(g, 0.22, 0.12, 0.22, m.metal, x, 1.08, -0.25);
    box(g, 0.8, 0.6, 0.06, m.trim, 0, 0.42, 0.66); box(g, 0.64, 0.5, 0.05, m.metal, 0, 0.38, 0.69);
    for (let i = 0; i < 6; i++) box(g, 0.1, 0.07, 0.01, i % 2 ? m.dark : m.hazard, -0.25 + i * 0.1, 0.58, 0.72);
    box(g, 0.6, 0.025, 0.02, m.glowB, 0, 0.665, 0.7);
    cyl(g, 0.015, 0.015, 0.8, m.metal, 0.6, 1.4, -0.5); ball(g, 0.03, m.glowR, 0.6, 1.82, -0.5);
    for (const x of [-0.95, 0.95]) barriers(g, m, x, -0.05, 1.4, Math.PI / 2);
  },
  hab(g, m) {   // (FOB Commander's guide, item 7: the living quarters) a prefab accommodation module: ribbed, a lit strip under its eaves, the door under a lit canopy with a step, windows, a screen in the livery, an air unit, solar panels on the roof
    slab(g, m, 2, 2);
    box(g, 1.8, 0.1, 1.1, m.trim, 0, 0.13, -0.15); for (const x of [-0.86, 0.86]) for (const z of [-0.66, 0.36]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.13, z);
    box(g, 1.75, 0.66, 1.05, m.white, 0, 0.51, -0.15); for (let i = 0; i < 10; i++) box(g, 0.022, 0.62, 0.02, m.trim, -0.82 + i * 0.182, 0.51, 0.38);
    box(g, 1.79, 0.06, 1.09, m.prim, 0, 0.87, -0.15); box(g, 1.77, 0.03, 1.07, m.dark, 0, 0.915, -0.15); box(g, 1.7, 0.02, 0.02, m.glowC, 0, 0.815, 0.39);
    box(g, 0.32, 0.5, 0.02, m.dark, -0.45, 0.43, 0.385); for (const x of [-0.63, -0.27]) box(g, 0.035, 0.54, 0.035, m.hazard, x, 0.45, 0.39);
    box(g, 0.5, 0.03, 0.26, m.trim, -0.45, 0.72, 0.51); box(g, 0.44, 0.012, 0.012, m.glowC, -0.45, 0.705, 0.64); box(g, 0.4, 0.06, 0.22, m.metal, -0.45, 0.11, 0.5);
    box(g, 0.56, 0.18, 0.02, m.window, 0.3, 0.58, 0.385); box(g, 0.2, 0.12, 0.02, m.dark, 0.72, 0.42, 0.385); plane(g, 0.17, 0.1, m.logoLit, 0.72, 0.42, 0.397);
    box(g, 0.12, 0.24, 0.3, m.metal, 0.935, 0.32, -0.3); cyl(g, 0.08, 0.08, 0.012, m.dark, 0.997, 0.34, -0.3, { rz: Math.PI / 2 });
    for (const x of [-0.45, 0.42]) { box(g, 0.77, 0.02, 0.87, m.metal, x, 0.995, -0.15, { rx: -0.3 }); box(g, 0.75, 0.03, 0.85, m.panel, x, 1.0, -0.15, { rx: -0.3 }); }
  },
  vend(g, m) {
    box(g, 0.34, 0.6, 0.26, m.cola, 0, 0.3, -0.05); box(g, 0.22, 0.38, 0.02, m.colaFace, -0.03, 0.35, 0.09);
    box(g, 0.05, 0.2, 0.02, m.glowB, 0.12, 0.38, 0.09); box(g, 0.36, 0.07, 0.28, m.hazard, 0, 0.63, -0.05);
  },
  mess(g, m) {   // (GC 0.67) the canteen: a long flat-roofed hall glazed along its front, a lit sign, a cantilevered canopy over the tables, kitchen extract on the roof (it was a Quonset hut)
    slab(g, m, 3, 2);
    box(g, 2.7, 0.1, 1.42, m.trim, 0, 0.09, -0.15); box(g, 2.6, 0.6, 1.3, m.wall, 0, 0.44, -0.15); box(g, 2.72, 0.08, 1.44, m.prim, 0, 0.78, -0.15);
    box(g, 1.7, 0.36, 0.02, m.window, -0.35, 0.42, 0.505);
    for (let i = 0; i < 6; i++) box(g, 0.03, 0.38, 0.03, m.trim, -1.2 + i * 0.34, 0.42, 0.51);
    box(g, 0.4, 0.5, 0.04, m.dark, 0.85, 0.39, 0.51); box(g, 0.9, 0.11, 0.03, m.glowY, -0.35, 0.67, 0.52);
    box(g, 2.4, 0.05, 0.5, m.trim, -0.1, 0.74, 0.75); for (const x of [-1.25, 1.05]) box(g, 0.04, 0.7, 0.04, m.steel, x, 0.37, 0.97);
    box(g, 2.4, 0.02, 0.02, m.glowB, -0.1, 0.71, 0.995);
    for (const x of [-0.8, 0.2]) { box(g, 0.6, 0.04, 0.22, m.metal, x, 0.22, 0.8); box(g, 0.6, 0.03, 0.08, m.steel, x, 0.13, 0.65); box(g, 0.6, 0.03, 0.08, m.steel, x, 0.13, 0.95); for (const sx of [-0.26, 0.26]) box(g, 0.03, 0.2, 0.03, m.steel, x + sx, 0.1, 0.8); }
    for (const x of [-0.6, 0.4]) { cyl(g, 0.13, 0.13, 0.1, m.metal, x, 0.87, -0.4); cyl(g, 0.1, 0.1, 0.02, m.dark, x, 0.93, -0.4); }
    cyl(g, 0.06, 0.06, 0.4, m.steel, -1.0, 1.02, -0.5);
  },
  dome(g, m) {   // (FOB Commander's guide, item 7: the living quarters) the hydroponics dome: a concrete ring edged in hazard, troughs of crops under magenta grow lights, the glass on its steel ribs, an airlock with its door and a cyan strip, nutrient tanks
    cyl(g, 0.88, 0.92, 0.14, m.concrete, 0, 0.07, 0, { seg: 24 }); cyl(g, 0.885, 0.885, 0.02, m.hazard, 0, 0.13, 0, { seg: 24 });
    for (const z of [-0.35, 0, 0.35]) box(g, 1.2 - Math.abs(z) * 0.9, 0.1, 0.18, m.dark, 0, 0.19, z);
    for (let i = 0; i < 9; i++) { const z = [-0.35, 0, 0.35][i % 3], x = (Math.floor(i / 3) - 1) * 0.3; add(g, new THREE.ConeGeometry(0.1 + (i % 2) * 0.04, 0.3 + (i % 3) * 0.08, 7), i % 2 ? m.green : m.green2, x, 0.38, z); }
    for (const z of [-0.18, 0.18]) box(g, 1.0, 0.02, 0.03, m.glowP, 0, 0.62, z);
    add(g, new THREE.SphereGeometry(0.84, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass, 0, 0.14, 0, { cast: false });
    for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.84, 0.014, 4, 24, Math.PI), m.steel, 0, 0.14, 0, { ry: i * Math.PI / 4 });
    box(g, 0.4, 0.42, 0.24, m.wall, 0, 0.35, 0.88); box(g, 0.44, 0.04, 0.28, m.prim, 0, 0.58, 0.88); box(g, 0.18, 0.32, 0.012, m.dark, 0, 0.3, 1.0); box(g, 0.36, 0.012, 0.012, m.glowC, 0, 0.52, 1.005);
    for (const x of [-0.62, -0.42]) cyl(g, 0.08, 0.08, 0.3, m.white, x, 0.15, 0.7, { seg: 10 });
  },
  truth(g, m) {   // (FOB Commander's guide, item 7: operations) the publicity studio: a ribbed module with a screen wall across its front framed in cyan, ON AIR in red, an uplink dish on the roof, a mast with its red light
    slab(g, m, 2, 2);
    const top = prefab(g, m, 1.6, 0.92, 1.3, 0, 0.08, -0.15, m.white);
    box(g, 1.2, 0.62, 0.04, m.dark, 0, 0.6, 0.52); plane(g, 1.12, 0.54, m.logoLit, 0, 0.6, 0.542); for (const y of [0.28, 0.92]) box(g, 1.24, 0.02, 0.02, m.glowC, 0, y, 0.545);
    box(g, 0.28, 0.08, 0.02, m.dark, -0.5, 0.18, 0.515); box(g, 0.24, 0.05, 0.01, m.glowR, -0.5, 0.18, 0.527);
    box(g, 0.3, 0.2, 0.02, m.dark, 0.55, 0.2, 0.515);
    cyl(g, 0.02, 0.025, 0.21, m.steel, 0.4, top + 0.105, -0.308); add(g, new THREE.SphereGeometry(0.22, 14, 6, 0, Math.PI * 2, 0, 1.0), m.white, 0.4, top + 0.38, -0.45, { rx: Math.PI - 0.7 });     // (the mast under the dish's back)
    cyl(g, 0.015, 0.02, 1.0, m.metal, -0.6, top + 0.5, -0.5); ball(g, 0.05, m.glowR, -0.6, top + 1.02, -0.5);
  },
  seflag(g, m) {
    box(g, 1.9, 0.12, 1.9, m.white, 0, 0.06, 0, { cast: false }); box(g, 0.9, 0.22, 0.9, m.concrete, 0, 0.23, 0); box(g, 0.6, 0.1, 0.6, m.stone, 0, 0.39, 0);
    cyl(g, 0.03, 0.04, 3.2, m.metal, 0, 2.0, 0); ball(g, 0.07, m.gold, 0, 3.63, 0);
    flagCloth(g, m.seflag, 1.3, 0.86, 0.03, 3.1, 0);
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { cyl(g, 0.02, 0.025, 0.5, m.steel, x, 0.37, z); ball(g, 0.05, m.glowY, x, 0.64, z); }
  },
  shed(g, m) {   // (FOB Commander's guide, item 7: what every base has) the infantry's store: a hardened prefab block between concrete pilasters, an armoured roof edged in hazard, a roll door under chevrons and a cyan strip, a lit screen and a placard, ammunition on a pallet, a drum, a sodium lamp
    slab(g, m, 2, 2);
    box(g, 1.7, 0.1, 1.36, m.trim, 0, 0.13, -0.12); for (const x of [-0.82, 0.82]) for (const z of [-0.77, 0.53]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.13, z);
    box(g, 1.6, 0.66, 1.26, m.wall, 0, 0.51, -0.12);
    for (const x of [-0.8, -0.27, 0.27, 0.8]) box(g, 0.1, 0.68, 1.3, m.concrete, x, 0.51, -0.12);
    box(g, 1.72, 0.07, 1.4, m.dark, 0, 0.875, -0.12); box(g, 1.72, 0.025, 0.02, m.hazard, 0, 0.87, 0.585);
    box(g, 0.44, 0.5, 0.02, m.dark, 0, 0.43, 0.52); for (let i = 0; i < 6; i++) box(g, 0.44, 0.012, 0.03, m.steel, 0, 0.22 + i * 0.08, 0.525);
    for (let i = 0; i < 5; i++) box(g, 0.09, 0.06, 0.02, i % 2 ? m.dark : m.hazard, -0.18 + i * 0.09, 0.72, 0.525);
    box(g, 1.5, 0.02, 0.02, m.glowC, 0, 0.815, 0.535);
    box(g, 0.3, 0.16, 0.02, m.dark, -0.55, 0.56, 0.525); plane(g, 0.26, 0.12, m.logoLit, -0.55, 0.56, 0.537);
    box(g, 0.26, 0.1, 0.012, m.hazard, 0.55, 0.6, 0.522);
    box(g, 0.5, 0.04, 0.34, m.ply, 0.55, 0.1, 0.76); for (let i = 0; i < 4; i++) box(g, 0.22, 0.12, 0.15, m.olive, 0.43 + (i % 2) * 0.24, 0.18 + Math.floor(i / 2) * 0.12, 0.76);
    cyl(g, 0.07, 0.07, 0.2, m.olive, -0.6, 0.18, 0.76, { seg: 12 }); cyl(g, 0.072, 0.072, 0.02, m.hazard, -0.6, 0.22, 0.76, { seg: 12 });
    box(g, 0.03, 0.03, 0.15, m.steel, -0.8, 0.83, 0.605); box(g, 0.1, 0.05, 0.07, m.dark, -0.8, 0.81, 0.69); box(g, 0.08, 0.015, 0.02, m.glowY, -0.8, 0.785, 0.71);
  },
  shelter(g, m) {   // (FOB Commander's guide, item 7: the defences in darker plate, hazard edges) a blockhouse half sunk in a six-sided concrete berm: a dark armoured cap ringed in hazard, a portal to a blast door between wing walls, a lit strip and a red light over it, vents, a hatch and a whip aerial
    slab(g, m, 2, 2, m.asphalt);
    add(g, new THREE.CylinderGeometry(0.78, 0.96, 0.42, 6), m.concrete, 0, 0.29, -0.15, { ry: Math.PI / 6 });
    add(g, new THREE.CylinderGeometry(0.76, 0.79, 0.05, 6), m.hazard, 0, 0.525, -0.15, { ry: Math.PI / 6 });
    add(g, new THREE.CylinderGeometry(0.66, 0.73, 0.1, 6), m.dark, 0, 0.6, -0.15, { ry: Math.PI / 6 });
    box(g, 0.36, 0.015, 0.36, m.hazard, 0, 0.655, -0.25); box(g, 0.32, 0.04, 0.32, m.steel, 0, 0.67, -0.25);
    for (const x of [-0.36, 0.36]) { cyl(g, 0.05, 0.05, 0.3, m.steel, x, 0.8, -0.38); add(g, new THREE.ConeGeometry(0.09, 0.08, 8), m.dark, x, 0.98, -0.38, { rx: Math.PI }); }
    box(g, 0.08, 0.06, 0.08, m.dark, -0.4, 0.68, 0.12); cyl(g, 0.008, 0.012, 0.9, m.steel, -0.4, 1.16, 0.12, { seg: 5 });
    box(g, 0.72, 0.46, 0.42, m.concrete, 0, 0.31, 0.52); box(g, 0.78, 0.05, 0.48, m.dark, 0, 0.565, 0.52); box(g, 0.78, 0.03, 0.02, m.hazard, 0, 0.555, 0.765);
    box(g, 0.4, 0.32, 0.03, m.dark, 0, 0.24, 0.74); for (const y of [0.17, 0.3]) box(g, 0.36, 0.02, 0.02, m.steel, 0, y, 0.757);
    for (const x of [-0.23, 0.23]) box(g, 0.05, 0.36, 0.035, m.hazard, x, 0.26, 0.742);
    for (let i = 0; i < 5; i++) box(g, 0.09, 0.06, 0.02, i % 2 ? m.dark : m.hazard, -0.18 + i * 0.09, 0.45, 0.745);
    box(g, 0.5, 0.02, 0.02, m.glowC, 0, 0.5, 0.75); ball(g, 0.035, m.glowR, 0.3, 0.47, 0.755);
    for (const s of [-1, 1]) { box(g, 0.08, 0.3, 0.32, m.concrete, s * 0.44, 0.23, 0.82, { ry: s * 0.35 }); box(g, 0.085, 0.02, 0.32, m.hazard, s * 0.44, 0.39, 0.82, { ry: s * 0.35 }); }
  },
  potty(g, m) {
    box(g, 0.42, 0.04, 0.42, m.concrete, 0, 0.02, 0, { cast: false });
    box(g, 0.34, 0.66, 0.34, m.potty, 0, 0.37, -0.02);
    box(g, 0.38, 0.05, 0.38, m.pottyRoof, 0, 0.72, -0.02);
    box(g, 0.24, 0.52, 0.02, m.pottyRoof, 0, 0.34, 0.155); box(g, 0.04, 0.04, 0.02, m.dark, 0.08, 0.36, 0.17);
    box(g, 0.08, 0.025, 0.01, m.hazard, 0, 0.56, 0.17);
    cyl(g, 0.02, 0.02, 0.18, m.steel, 0.1, 0.83, -0.1);
    g.userData.dirt = box(g, 0.35, 0.3, 0.35, m.grime, 0, 0.2, -0.02, { cast: false }); g.userData.dirt.scale.set(1.01, 1, 1.01);
  },
  flag(g, m) {
    box(g, 0.4, 0.1, 0.4, m.concrete, 0, 0.05, 0);
    cyl(g, 0.02, 0.025, 2.2, m.metal, 0, 1.15, 0); ball(g, 0.05, m.gold, 0, 2.27, 0);
    flagCloth(g, m.flag, 0.9, 0.6, 0.02, 1.88, 0);
  },
  banner(g, m) {
    for (const x of [-0.35, 0.35]) cyl(g, 0.02, 0.025, 1.6, m.steel, x, 0.8, 0);
    box(g, 0.8, 0.03, 0.03, m.steel, 0, 1.55, 0);
    const b = flagCloth(g, m.banner, 0.55, 1.1, -0.275, 0.98, 0.02); b.userData.wave.soft = true;
  },
  hdbanner(g, m) {
    for (const x of [-0.35, 0.35]) cyl(g, 0.02, 0.025, 1.6, m.dark, x, 0.8, 0);
    box(g, 0.8, 0.03, 0.03, m.dark, 0, 1.55, 0);
    const b = flagCloth(g, m.hdbanner, 0.55, 1.1, -0.275, 0.98, 0.02); b.userData.wave.soft = true;
  },
  hdbarracks(g, m) {   // (FOB Commander's guide, item 7: operations) the Vanguards' barracks: a block in dark armour plate edged in hazard, chevrons along its foot, the Vanguards' banner by the blast door, their cryo tanks banded in cyan on a rack with a pipe across their tops, a lit sign
    slab(g, m, 3, 2);
    box(g, 2.0, 0.8, 1.5, m.dark, -0.4, 0.48, -0.1); box(g, 2.04, 0.08, 1.54, m.hazard, -0.4, 0.92, -0.1); box(g, 2.02, 0.04, 1.52, m.steel, -0.4, 0.98, -0.1);
    for (let i = 0; i < 12; i++) box(g, 0.14, 0.06, 0.02, i % 2 ? m.dark : m.hazard, -1.27 + i * 0.158, 0.14, 0.66);
    box(g, 0.45, 0.55, 0.05, m.steel, -0.4, 0.36, 0.66); for (let k = 0; k < 3; k++) box(g, 0.43, 0.02, 0.02, m.dark, -0.4, 0.2 + k * 0.15, 0.69); box(g, 0.5, 0.02, 0.02, m.glowC, -0.4, 0.68, 0.69);
    plane(g, 0.32, 0.6, m.hdbanner, 0.3, 0.5, 0.661);
    box(g, 0.08, 0.06, 1.4, m.steel, 1.05, 0.11, -0.05);
    for (let i = 0; i < 3; i++) { const z = -0.55 + i * 0.5; cyl(g, 0.2, 0.2, 1.1, m.metal, 1.05, 0.69, z); box(g, 0.05, 0.6, 0.18, m.glowC, 1.25, 0.69, z); cyl(g, 0.22, 0.22, 0.06, m.dark, 1.05, 1.26, z); }
    box(g, 0.25, 0.08, 1.2, m.steel, 1.05, 1.33, -0.05);
    for (const x of [-0.9, -0.5]) box(g, 0.03, 0.12, 0.03, m.steel, x, 1.06, 0.5); box(g, 0.6, 0.22, 0.04, m.dark, -0.7, 1.23, 0.5); plane(g, 0.54, 0.17, m.logoLit, -0.7, 1.23, 0.521);
  },
  burger(g, m) {
    slab(g, m, 2, 2);
    box(g, 1.6, 0.7, 1.3, m.white, 0, 0.42, -0.1); box(g, 1.64, 0.1, 1.34, m.red, 0, 0.8, -0.1);
    box(g, 1.2, 0.35, 0.03, m.window, 0, 0.45, 0.56); box(g, 1.5, 0.28, 0.06, m.dark, 0, 0.98, 0.56); plane(g, 1.46, 0.26, m.signBurger, 0, 0.98, 0.595);
    // the mascot burger on the roof
    cyl(g, 0.32, 0.3, 0.1, m.bronze, 0, 0.92, -0.35); cyl(g, 0.34, 0.34, 0.05, m.green2, 0, 0.99, -0.35); cyl(g, 0.31, 0.31, 0.09, m.crate, 0, 1.06, -0.35);
    cyl(g, 0.33, 0.33, 0.03, m.hazard, 0, 1.12, -0.35); add(g, new THREE.SphereGeometry(0.32, 16, 8, 0, 6.3, 0, 1.4), m.bronze, 0, 1.12, -0.35);
    for (const x of [-0.5, 0.5]) { box(g, 0.4, 0.04, 0.2, m.red, x, 0.22, 0.85); box(g, 0.04, 0.2, 0.04, m.steel, x, 0.11, 0.85); }
  },
  chicken(g, m) {
    slab(g, m, 2, 2);
    box(g, 1.6, 0.7, 1.3, m.white, 0, 0.42, -0.1); prism(g, 1.66, 1.4, 0.35, m.prim, 0, 0.77, -0.1);
    box(g, 1.2, 0.35, 0.03, m.window, 0, 0.45, 0.56); box(g, 1.5, 0.28, 0.06, m.dark, 0, 0.98, 0.56); plane(g, 1.46, 0.26, m.signChicken, 0, 0.98, 0.595);
    // a giant drumstick, flying a tiny flag
    add(g, new THREE.ConeGeometry(0.16, 0.5, 10), m.bronze, 0.5, 1.3, -0.4, { rz: 0.5 }); ball(g, 0.2, m.bronze, 0.38, 1.18, -0.4);
    cyl(g, 0.01, 0.01, 0.4, m.metal, 0.7, 1.55, -0.4); box(g, 0.16, 0.1, 0.005, m.red, 0.79, 1.68, -0.4);
  },
  cola(g, m) {
    slab(g, m, 2, 2);
    box(g, 1.3, 0.55, 0.9, m.white, -0.1, 0.33, -0.25); box(g, 1.34, 0.08, 0.94, m.cola, -0.1, 0.64, -0.25);
    box(g, 1.0, 0.3, 0.03, m.colaFace, -0.1, 0.4, 0.21); box(g, 1.5, 0.28, 0.06, m.dark, 0, 0.9, 0.3); plane(g, 1.46, 0.26, m.signCola, 0, 0.9, 0.335);
    cyl(g, 0.22, 0.22, 0.7, m.cola, 0.55, 1.0, -0.4); cyl(g, 0.2, 0.2, 0.04, m.metal, 0.55, 1.37, -0.4); box(g, 0.45, 0.12, 0.01, m.white, 0.55, 1.0, -0.17);
    for (const x of [-0.6, 0.2]) { cyl(g, 0.18, 0.18, 0.03, m.white, x, 0.3, 0.65); cyl(g, 0.02, 0.02, 0.3, m.steel, x, 0.15, 0.65); cyl(g, 0.01, 0.01, 0.5, m.steel, x, 0.55, 0.65); add(g, new THREE.ConeGeometry(0.28, 0.12, 12), m.cola, x, 0.82, 0.65); }
  },
  fueldepot(g, m) {   // (FOB Commander's guide, item 7: what every base has) two upright tanks in a concrete bund, banded in the livery and hazard, ladders and a railed catwalk across their tops, a pipe on its post to a lit dispenser behind bollards, a sodium lamp
    slab(g, m, 2, 2);
    for (const [x0, z0, x1, z1] of [[-0.92, -0.86, 0.92, -0.8], [-0.92, 0.12, 0.92, 0.18], [-0.92, -0.86, -0.86, 0.18], [0.86, -0.86, 0.92, 0.18]]) box(g, x1 - x0, 0.14, z1 - z0, m.concrete, (x0 + x1) / 2, 0.15, (z0 + z1) / 2);
    for (const x of [-0.45, 0.45]) {
      cyl(g, 0.36, 0.36, 0.9, m.white, x, 0.53, -0.35, { seg: 18 });
      add(g, new THREE.SphereGeometry(0.36, 16, 6, 0, Math.PI * 2, 0, 0.9), m.white, x, 0.98 - 0.36 * Math.cos(0.9), -0.35);
      cyl(g, 0.365, 0.365, 0.1, m.prim, x, 0.8, -0.35, { seg: 18 }); cyl(g, 0.365, 0.365, 0.05, m.hazard, x, 0.27, -0.35, { seg: 18 });
      for (let y = 0.2; y < 0.95; y += 0.1) box(g, 0.12, 0.012, 0.012, m.steel, x, y, 0.02); for (const dx of [-0.06, 0.06]) box(g, 0.012, 0.85, 0.012, m.steel, x + dx, 0.55, 0.02);
    }
    box(g, 0.36, 0.025, 0.14, m.steel, 0, 0.995, -0.35); for (const z of [-0.29, -0.41]) { box(g, 0.36, 0.012, 0.012, m.hazard, 0, 1.14, z); for (const x of [-0.15, 0.15]) box(g, 0.012, 0.14, 0.012, m.steel, x, 1.07, z); }
    box(g, 0.04, 0.04, 0.61, m.steel, 0.6, 0.3, 0.255); box(g, 0.03, 0.22, 0.03, m.steel, 0.6, 0.19, 0.35);
    box(g, 0.3, 0.45, 0.22, m.prim, 0.6, 0.305, 0.66); box(g, 0.2, 0.12, 0.012, m.dark, 0.6, 0.4, 0.776); plane(g, 0.17, 0.1, m.logoLit, 0.6, 0.4, 0.783); box(g, 0.28, 0.015, 0.01, m.glowC, 0.6, 0.5, 0.776);
    cable(g, m.rubber, [0.74, 0.3, 0.7], [0.8, 0.12, 0.84], 0.012); box(g, 0.04, 0.03, 0.08, m.dark, 0.8, 0.105, 0.86);
    for (const x of [0.3, 0.9]) cyl(g, 0.03, 0.03, 0.22, m.hazard, x, 0.19, 0.88, { seg: 8 });
    box(g, 0.24, 0.1, 0.01, m.hazard, -0.45, 0.17, 0.185);
    cyl(g, 0.015, 0.02, 1.2, m.steel, -0.88, 0.68, 0.8); box(g, 0.12, 0.06, 0.08, m.dark, -0.84, 1.28, 0.8); box(g, 0.1, 0.02, 0.02, m.glowY, -0.84, 1.25, 0.84);
  },
  motorpool(g, m) {   // (FOB Commander's guide, item 7: what every base has) a prefab garage of two bays: ribbed, hazard-framed roll doors under cyan strips, a lit sign on the roof, the apron's bay lines and an inspection pit, tyres, drums, a lube cabinet, vents and a sodium lamp
    slab(g, m, 3, 2, m.asphalt);
    box(g, 2.76, 0.1, 1.26, m.trim, 0, 0.13, -0.33); for (const x of [-1.34, 1.34]) for (const z of [-0.92, 0.26]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.13, z);
    box(g, 2.66, 0.78, 1.16, m.wall, 0, 0.57, -0.33); for (let i = 0; i < 16; i++) box(g, 0.022, 0.74, 0.02, m.trim, -1.3 + i * 0.173, 0.57, 0.255);
    box(g, 2.72, 0.07, 1.22, m.prim, 0, 0.995, -0.33); box(g, 2.7, 0.03, 1.2, m.dark, 0, 1.045, -0.33);
    for (const x of [-0.65, 0.65]) {
      box(g, 1.0, 0.62, 0.02, m.dark, x, 0.5, 0.265); for (let i = 0; i < 7; i++) box(g, 1.0, 0.012, 0.03, m.steel, x, 0.24 + i * 0.08, 0.27);
      for (const s of [-1, 1]) { box(g, 0.045, 0.66, 0.035, m.hazard, x + s * 0.52, 0.51, 0.27); box(g, 0.03, 0.004, 0.62, m.hazard, x + s * 0.52, 0.082, 0.6, { cast: false }); }
      box(g, 1.0, 0.02, 0.02, m.glowC, x, 0.85, 0.27);
    }
    box(g, 0.3, 0.005, 0.5, m.dark, 0.65, 0.083, 0.62, { cast: false }); box(g, 0.34, 0.004, 0.03, m.hazard, 0.65, 0.084, 0.36, { cast: false }); box(g, 0.34, 0.004, 0.03, m.hazard, 0.65, 0.084, 0.88, { cast: false });
    for (const x of [-0.25, 0.25]) box(g, 0.03, 0.1, 0.03, m.steel, x, 1.1, 0.2); box(g, 0.7, 0.2, 0.04, m.dark, 0, 1.24, 0.2); plane(g, 0.64, 0.15, m.logoLit, 0, 1.24, 0.221);
    for (const x of [-0.8, 0.4]) { cyl(g, 0.08, 0.08, 0.12, m.metal, x, 1.12, -0.6); cyl(g, 0.1, 0.1, 0.02, m.dark, x, 1.19, -0.6); }
    for (let i = 0; i < 4; i++) cyl(g, 0.1, 0.1, 0.07, m.rubber, -1.25, 0.115 + i * 0.07, 0.8, { seg: 12 });
    for (const z of [0.7, 0.88]) { cyl(g, 0.07, 0.07, 0.2, m.olive, 1.3, 0.18, z, { seg: 12 }); cyl(g, 0.072, 0.072, 0.02, m.hazard, 1.3, 0.22, z, { seg: 12 }); }
    box(g, 0.1, 0.4, 0.3, m.prim, 1.38, 0.38, -0.5); box(g, 0.012, 0.06, 0.2, m.hazard, 1.433, 0.5, -0.5);
    cyl(g, 0.015, 0.02, 1.3, m.steel, 1.42, 0.73, 0.92); box(g, 0.12, 0.06, 0.08, m.dark, 1.38, 1.38, 0.88); box(g, 0.1, 0.02, 0.02, m.glowY, 1.36, 1.35, 0.84);
  },
  range(g, m) {   // (FOB Commander's guide, item 7: the training grounds) six lanes to their targets, a backstop of concrete T-walls, the firing line behind barriers, a control booth with its window onto the lanes, floodlights
    box(g, 3.9, 0.05, 1.9, m.sand, 0, 0.025, 0, { cast: false });
    for (let i = 0; i < 6; i++) { const x = -1.6 + i * 0.64; box(g, 0.04, 0.006, 1.3, m.white, x + 0.32, 0.053, -0.1, { cast: false }); box(g, 0.3, 0.4, 0.03, m.white, x, 0.35, -0.7); add(g, new THREE.RingGeometry(0.05, 0.1, 16), m.red, x, 0.37, -0.684, { cast: false }); cyl(g, 0.015, 0.015, 0.15, m.steel, x, 0.1, -0.7, { seg: 6 }); }
    for (let i = 0; i < 13; i++) { const x = -1.8 + i * 0.3; box(g, 0.29, 0.6, 0.07, m.concrete, x, 0.35, -0.9); box(g, 0.29, 0.06, 0.18, m.concrete, x, 0.08, -0.88); }
    box(g, 3.9, 0.02, 0.075, m.hazard, 0, 0.66, -0.9);
    barriers(g, m, -0.3, 0.72, 3.0);
    box(g, 0.6, 0.5, 0.45, m.wall, 1.6, 0.3, 0.6); box(g, 0.64, 0.05, 0.49, m.prim, 1.6, 0.575, 0.6); box(g, 0.62, 0.03, 0.47, m.dark, 1.6, 0.615, 0.6);
    box(g, 0.012, 0.14, 0.35, m.window, 1.298, 0.4, 0.6); box(g, 0.16, 0.36, 0.012, m.dark, 1.72, 0.23, 0.826); box(g, 0.56, 0.015, 0.012, m.glowC, 1.6, 0.54, 0.828);
    box(g, 0.2, 0.12, 0.012, m.dark, 1.45, 0.4, 0.826); plane(g, 0.17, 0.1, m.logoLit, 1.45, 0.4, 0.833);
    for (const x of [-1.85, 1.1]) { cyl(g, 0.015, 0.02, 1.2, m.steel, x, 0.65, 0.85); box(g, 0.12, 0.06, 0.08, m.dark, x, 1.26, 0.81); box(g, 0.1, 0.02, 0.02, m.glowY, x, 1.23, 0.77); }
  },
  course(g, m) {   // (FOB Commander's guide, item 7: the training grounds) a climbing wall of concrete panels capped in hazard, a cargo net on its steel frame, tyres, balance beams, a tower with its ladder and railed deck, a crawl under wire, the lap board lit on a post
    box(g, 2.9, 0.04, 2.9, m.sandDark, 0, 0.02, 0, { cast: false });
    box(g, 0.9, 0.6, 0.12, m.concrete, -0.7, 0.34, -0.9); for (let i = 0; i < 3; i++) box(g, 0.012, 0.58, 0.122, m.dark, -1.0 + i * 0.3, 0.34, -0.9); box(g, 0.92, 0.03, 0.14, m.hazard, -0.7, 0.655, -0.9);
    for (const x of [0.1, 0.9]) box(g, 0.06, 0.8, 0.06, m.steel, x, 0.44, -0.9); box(g, 0.86, 0.04, 0.04, m.steel, 0.5, 0.84, -0.9);
    for (let i = 0; i < 5; i++) box(g, 0.8, 0.012, 0.012, m.dark, 0.5, 0.2 + i * 0.13, -0.9); for (let i = 0; i < 5; i++) box(g, 0.012, 0.62, 0.012, m.dark, 0.18 + i * 0.16, 0.5, -0.9);
    for (let i = 0; i < 6; i++) cyl(g, 0.13, 0.13, 0.1, m.rubber, -0.9 + (i % 3) * 0.3, 0.09, 0.2 + Math.floor(i / 3) * 0.3, { seg: 12 });
    for (const z of [0.15, 0.45]) { box(g, 0.9, 0.06, 0.08, m.steel, -0.05, 0.3, z - 0.75); for (const x of [-0.45, 0.35]) box(g, 0.05, 0.26, 0.05, m.steel, x, 0.17, z - 0.75); }
    for (const [x, z] of [[0.6, 0.3], [1.1, 0.3], [0.6, 0.8], [1.1, 0.8]]) box(g, 0.08, 0.5, 0.08, m.steel, x, 0.29, z); box(g, 0.7, 0.04, 0.7, m.ply, 0.85, 0.56, 0.55);
    for (const s of [-1, 1]) box(g, 0.7, 0.015, 0.015, m.hazard, 0.85, 0.75, 0.55 + s * 0.34); box(g, 0.015, 0.015, 0.7, m.hazard, 1.19, 0.75, 0.55); for (const [x, z] of [[0.52, 0.21], [1.18, 0.21], [0.52, 0.89], [1.18, 0.89]]) box(g, 0.015, 0.18, 0.015, m.steel, x, 0.67, z);
    for (let i = 0; i < 4; i++) box(g, 0.012, 0.012, 0.2, m.steel, 0.5, 0.12 + i * 0.12, 0.55); for (const dz of [-0.1, 0.1]) box(g, 0.012, 0.5, 0.012, m.steel, 0.5, 0.3, 0.55 + dz);
    for (let i = 0; i < 6; i++) box(g, 0.025, 0.16, 0.025, m.steel, -1.2 + i * 0.5, 0.12, 1.15); for (const dz of [-0.04, 0.04]) box(g, 2.5, 0.006, 0.006, m.dark, 0.05, 0.18, 1.15 + dz);
    cyl(g, 0.02, 0.025, 0.9, m.steel, 1.35, 0.47, -0.35); box(g, 0.34, 0.22, 0.04, m.dark, 1.35, 1.0, -0.35); plane(g, 0.3, 0.18, m.logoLit, 1.35, 1.0, -0.328);
  },
  patrol(g, m) {   // (FOB Commander's guide, item 7: operations) the patrol office: a prefab module, its door under a lit canopy, the patrol map on a lit screen with its red marks, barriers before it, a radio mast with its crossbars and red light
    slab(g, m, 2, 2);
    const top = prefab(g, m, 1.6, 0.72, 1.2, 0, 0.08, -0.2);
    box(g, 0.36, 0.52, 0.02, m.dark, -0.4, 0.34, 0.405); for (const x of [-0.6, -0.2]) box(g, 0.035, 0.56, 0.035, m.hazard, x, 0.36, 0.41); box(g, 0.5, 0.03, 0.24, m.trim, -0.4, 0.64, 0.52);
    box(g, 0.62, 0.42, 0.03, m.dark, 0.38, 0.45, 0.41); plane(g, 0.56, 0.36, m.logoLit, 0.38, 0.45, 0.427); for (let i = 0; i < 3; i++) box(g, 0.035, 0.035, 0.01, m.glowR, 0.25 + i * 0.13, 0.5 - i * 0.05, 0.432);
    cyl(g, 0.02, 0.025, 1.5, m.steel, 0.6, top + 0.75, -0.6); for (const y of [0.8, 1.0, 1.2]) box(g, 0.3, 0.015, 0.015, m.steel, 0.6, top + y, -0.6); ball(g, 0.04, m.glowR, 0.6, top + 1.52, -0.6);
    barriers(g, m, 0, 0.75, 1.4);
  },
  comms(g, m) {   // (FOB Commander's guide, item 7: what every base has) a lattice mast, braced, hazard at its feet, sector panels and a dish, the crest lit on it, red warning lights; its equipment module ribbed, a screen and a cyan strip, cables up to the mast
    slab(g, m, 2, 2);
    box(g, 0.8, 0.5, 0.6, m.wall, -0.45, 0.33, 0.45); box(g, 0.84, 0.05, 0.64, m.prim, -0.45, 0.6, 0.45); box(g, 0.82, 0.02, 0.62, m.dark, -0.45, 0.635, 0.45);
    for (let i = 0; i < 6; i++) box(g, 0.02, 0.46, 0.02, m.trim, -0.8 + i * 0.14, 0.33, 0.755);
    box(g, 0.22, 0.4, 0.02, m.dark, -0.22, 0.28, 0.757); for (const x of [-0.34, -0.1]) box(g, 0.03, 0.42, 0.03, m.hazard, x, 0.29, 0.76);
    box(g, 0.26, 0.16, 0.02, m.dark, -0.6, 0.38, 0.757); plane(g, 0.22, 0.12, m.logoLit, -0.6, 0.38, 0.769);
    box(g, 0.8, 0.02, 0.02, m.glowC, -0.45, 0.565, 0.765);
    box(g, 0.14, 0.2, 0.3, m.metal, -0.92, 0.2, 0.45); cyl(g, 0.07, 0.07, 0.02, m.dark, -0.995, 0.22, 0.45, { rz: Math.PI / 2 });
    const H = 3.6, L = [[0.05, -0.45], [0.55, -0.45], [0.05, 0.05], [0.55, 0.05]], th = Math.atan2(0.5, 0.45);
    for (const [x, z] of L) { box(g, 0.12, 0.1, 0.12, m.concrete, x, 0.13, z); box(g, 0.05, H, 0.05, m.steel, x, H / 2, z); box(g, 0.058, 0.32, 0.058, m.hazard, x, 0.34, z); }
    for (let y = 0.4, k = 0; y < H; y += 0.45, k++) {
      box(g, 0.55, 0.025, 0.025, m.steel, 0.3, y, -0.45); box(g, 0.55, 0.025, 0.025, m.steel, 0.3, y, 0.05); box(g, 0.025, 0.025, 0.55, m.steel, 0.05, y, -0.2); box(g, 0.025, 0.025, 0.55, m.steel, 0.55, y, -0.2);
      if (y + 0.45 < H) { const d = k % 2 ? 1 : -1; for (const z of [-0.45, 0.05]) box(g, 0.016, 0.67, 0.016, m.steel, 0.3, y + 0.225, z, { rz: d * th }); for (const x of [0.05, 0.55]) box(g, 0.016, 0.67, 0.016, m.steel, x, y + 0.225, -0.2, { rx: d * th }); }
    }
    for (const y of [2.1, 2.9]) for (const s of [-1, 1]) box(g, 0.12, 0.3, 0.06, m.white, 0.3 + s * 0.34, y, -0.2);
    box(g, 0.12, 0.3, 0.06, m.white, 0.3, 2.9, 0.1);
    box(g, 0.08, 0.03, 0.03, m.steel, 0.59, 2.45, -0.2); add(g, new THREE.SphereGeometry(0.22, 14, 6, 0, Math.PI * 2, 0, 1.0), m.white, 0.84, 2.45, -0.2, { rz: Math.PI / 2 });     // (the dish on the mast's flank, facing out)
    box(g, 0.42, 0.3, 0.03, m.dark, 0.3, 1.45, 0.08); plane(g, 0.36, 0.26, m.logoLit, 0.3, 1.45, 0.097);
    for (const dx of [0, 0.03, 0.06]) cable(g, m.rubber, [-0.2 + dx, 0.64, 0.32], [0.08 + dx, 1.3, 0.03], 0.008);
    box(g, 0.56, 0.04, 0.56, m.steel, 0.3, H, -0.2); cyl(g, 0.015, 0.02, 0.8, m.metal, 0.3, H + 0.4, -0.2);     // (the mast capped, and the whip on the cap)
    const lights = [ball(g, 0.06, m.glowR, 0.3, H + 0.82, -0.2), ball(g, 0.05, m.glowR, 0.05, H * 0.6, -0.45), ball(g, 0.05, m.glowR, 0.55, H * 0.6, 0.05)];
    g.userData.blink = lights;
  },
  lab(g, m) {   // (FOB Commander's guide, item 7: a slot building) the science lab: a white prefab block, ribbed, its window band lit, a glass door under a canopy and a cyan strip, a sensor dome on its drum, a dish on its own mast turned to the sky, a cooling unit, a lit sign on a mast
    slab(g, m, 3, 2);
    box(g, 2.7, 0.1, 1.6, m.trim, 0, 0.13, -0.1); for (const x of [-1.31, 1.31]) for (const z of [-0.86, 0.66]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.13, z);
    box(g, 2.6, 0.8, 1.5, m.white, 0, 0.58, -0.1); for (let i = 0; i < 14; i++) box(g, 0.022, 0.76, 0.02, m.trim, -1.24 + i * 0.19, 0.58, 0.655);
    box(g, 2.66, 0.06, 1.56, m.prim, 0, 1.01, -0.1); box(g, 2.64, 0.03, 1.54, m.dark, 0, 1.055, -0.1);
    box(g, 1.7, 0.2, 0.02, m.window, -0.35, 0.68, 0.66); box(g, 2.5, 0.02, 0.02, m.glowC, 0, 0.93, 0.665);
    box(g, 0.45, 0.6, 0.04, m.glass, 0.9, 0.48, 0.67); for (const x of [0.66, 1.14]) box(g, 0.04, 0.64, 0.04, m.hazard, x, 0.5, 0.67);
    box(g, 0.6, 0.04, 0.3, m.trim, 0.9, 0.82, 0.8); box(g, 0.5, 0.012, 0.012, m.glowC, 0.9, 0.8, 0.95);
    box(g, 0.26, 0.16, 0.02, m.dark, 0.45, 0.5, 0.665); plane(g, 0.22, 0.12, m.logoLit, 0.45, 0.5, 0.677);
    cyl(g, 0.3, 0.3, 0.4, m.metal, -0.7, 1.27, -0.3, { seg: 16 }); cyl(g, 0.305, 0.305, 0.04, m.hazard, -0.7, 1.14, -0.3, { seg: 16 }); add(g, new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.white, -0.7, 1.47, -0.3);
    cyl(g, 0.02, 0.025, 0.18, m.steel, 0.6, 1.16, -0.242); add(g, new THREE.SphereGeometry(0.22, 14, 6, 0, Math.PI * 2, 0, 1.0), m.white, 0.6, 1.4, -0.4, { rx: Math.PI - 0.8 });     // (the dish on its mast, its bowl to the sky)
    box(g, 0.4, 0.16, 0.3, m.metal, 0.05, 1.15, -0.5); cyl(g, 0.1, 0.1, 0.02, m.dark, 0.05, 1.24, -0.5);
    cyl(g, 0.02, 0.025, 1.3, m.steel, -1.35, 0.73, 0.75); box(g, 0.5, 0.32, 0.05, m.dark, -1.35, 1.5, 0.75); plane(g, 0.44, 0.26, m.logoLit, -1.35, 1.5, 0.777); box(g, 0.5, 0.015, 0.015, m.glowC, -1.35, 1.32, 0.78);
    cable(g, m.rubber, [-1.35, 1.2, 0.73], [-1.2, 1.07, 0.5]);
  },
  vbay(g, m) {   // a prefab hangar of ribbed panels: two lit roll-up doors, a gantry crane over the apron, a fuel bowser, a sign mast
    slab(g, m, 3, 3, m.asphalt);
    box(g, 2.74, 1.06, 1.36, m.metal, 0, 0.6, -0.74); box(g, 2.8, 0.08, 1.42, m.prim, 0, 1.17, -0.74);
    for (let i = 0; i < 14; i++) box(g, 0.02, 1.0, 1.38, m.trim, -1.3 + i * 0.2, 0.6, -0.74);     // the ribs
    box(g, 2.8, 0.03, 0.03, m.glowC, 0, 1.12, -0.04);     // a strip under the eaves
    for (const x of [-0.66, 0.66]) {     // the doors: roll-up slats in a hazard frame, lit across the top
      box(g, 1.08, 0.86, 0.03, m.dark, x, 0.47, -0.05); for (let i = 0; i < 9; i++) box(g, 1.06, 0.012, 0.035, m.steel, x, 0.08 + i * 0.1, -0.04);
      for (const s of [-1, 1]) box(g, 0.05, 0.92, 0.05, m.hazard, x + s * 0.56, 0.48, -0.03); box(g, 1.1, 0.02, 0.02, m.glowC, x, 0.94, -0.02);
    }
    for (let i = 0; i < 6; i++) box(g, 0.3, 0.012, 0.08, m.hazard, -1.2 + i * 0.48, 0.09, 1.3, { cast: false });
    for (const x of [-1.25, 1.25]) box(g, 0.04, 0.01, 1.3, m.hazard, x, 0.088, 0.62, { cast: false });
    // the gantry over the apron
    for (const x of [-1.3, 1.3]) { box(g, 0.06, 1.4, 0.06, m.steel, x, 0.7, 0.9); box(g, 0.08, 0.04, 0.9, m.steel, x, 1.4, 0.48); }
    box(g, 2.66, 0.08, 0.08, m.hazard, 0, 1.42, 0.9); box(g, 0.22, 0.14, 0.16, m.dark, 0.3, 1.32, 0.9); cyl(g, 0.006, 0.006, 0.6, m.rubber, 0.3, 0.95, 0.9, { seg: 4 });
    // a fuel bowser by the side, a screen on the wall, a sign mast at the corner
    cyl(g, 0.13, 0.13, 0.5, m.olive, 1.2, 0.2, 0.38, { rz: Math.PI / 2, seg: 10 }); box(g, 0.14, 0.12, 0.16, m.dark, 1.5, 0.12, 0.38);
    box(g, 0.24, 0.16, 0.02, m.dark, 1.28, 0.7, -0.04); plane(g, 0.21, 0.13, m.logoLit, 1.28, 0.7, -0.028);
    cyl(g, 0.02, 0.025, 1.0, m.steel, -1.3, 1.7, -1.35); box(g, 0.52, 0.32, 0.04, m.dark, -1.3, 2.05, -1.35); plane(g, 0.44, 0.26, m.logoLit, -1.3, 2.05, -1.327); ball(g, 0.025, m.glowR, -1.3, 2.25, -1.35);
    box(g, 0.4, 0.3, 0.3, m.e710, 1.15, 0.25, -0.2 + 0.8);
  },
  medbay(g, m) {   // (FOB Commander's guide, item 7: what every base has) a white prefab ward, ribbed, the green aid cross on its wall and roof and lit on a mast, a glass door under a canopy with a cyan strip, a screen, oxygen bottles racked at its end, a gurney waiting
    slab(g, m, 3, 2);
    box(g, 2.7, 0.1, 1.4, m.trim, 0, 0.09, -0.15); for (const x of [-1.32, 1.32]) for (const z of [-0.82, 0.52]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.09, z);
    box(g, 2.6, 0.72, 1.3, m.white, 0, 0.5, -0.15); box(g, 2.64, 0.06, 1.34, m.prim, 0, 0.87, -0.15); box(g, 2.66, 0.03, 1.36, m.dark, 0, 0.915, -0.15);
    for (let i = 0; i < 12; i++) if (i < 5 || i > 7) box(g, 0.022, 0.68, 0.02, m.trim, -1.2 + i * 0.218, 0.5, 0.505);
    box(g, 0.66, 0.16, 0.02, m.window, -0.6, 0.58, 0.508); box(g, 0.44, 0.16, 0.02, m.window, 1.02, 0.58, 0.508); box(g, 0.02, 0.16, 0.9, m.window, 1.308, 0.58, -0.15);     // (the ward's windows: lit at night)
    box(g, 0.24, 0.07, 0.02, m.cross, -1.12, 0.6, 0.512); box(g, 0.07, 0.24, 0.02, m.cross, -1.12, 0.6, 0.512);
    box(g, 0.56, 0.5, 0.04, m.glass, 0.0, 0.39, 0.52); box(g, 0.62, 0.04, 0.05, m.trim, 0, 0.66, 0.52);
    box(g, 1.0, 0.05, 0.46, m.white, 0, 0.82, 0.77); for (const x of [-0.45, 0.45]) box(g, 0.04, 0.68, 0.04, m.steel, x, 0.46, 0.97); box(g, 0.9, 0.015, 0.015, m.glowC, 0, 0.79, 1.0);
    box(g, 0.24, 0.16, 0.02, m.dark, 0.72, 0.4, 0.51); plane(g, 0.2, 0.12, m.logoLit, 0.72, 0.4, 0.521);
    box(g, 0.42, 0.02, 0.13, m.cross, -0.2, 0.94, -0.3); box(g, 0.13, 0.02, 0.42, m.cross, -0.2, 0.94, -0.3);
    box(g, 0.5, 0.18, 0.3, m.metal, 0.75, 1.02, -0.45); cyl(g, 0.1, 0.1, 0.02, m.dark, 0.75, 1.12, -0.45);
    for (let i = 0; i < 4; i++) { cyl(g, 0.045, 0.045, 0.42, m.white, -1.39, 0.31, -0.62 + i * 0.12); cyl(g, 0.03, 0.03, 0.05, m.oliveDark, -1.39, 0.54, -0.62 + i * 0.12); }
    box(g, 0.02, 0.03, 0.46, m.steel, -1.39, 0.42, -0.44);
    cyl(g, 0.02, 0.025, 1.3, m.steel, -1.35, 0.73, 0.82); box(g, 0.42, 0.42, 0.05, m.dark, -1.35, 1.48, 0.82); box(g, 0.3, 0.09, 0.02, m.glowG, -1.35, 1.48, 0.852); box(g, 0.09, 0.3, 0.02, m.glowG, -1.35, 1.48, 0.852);
    box(g, 0.55, 0.12, 0.22, m.white, 1.0, 0.2, 0.85); box(g, 0.5, 0.03, 0.2, m.cross, 1.0, 0.275, 0.85); for (const x of [0.77, 1.23]) for (const z of [0.77, 0.93]) box(g, 0.025, 0.07, 0.025, m.steel, x, 0.115, z);     // (the gurney on its own legs)
  },
  block(g, m) {   // (FOB Commander's guide, item 7: the living quarters) three storeys of stacked accommodation modules, each ribbed with its lit window band and a cyan strip, walkways with rails along the front, a stair tower, a lit sign and plant on the roof, a red light
    slab(g, m, 3, 3);
    for (let f = 0; f < 3; f++) {
      const y0 = 0.08 + f * 0.8;
      box(g, 2.5, 0.76, 2.0, f % 2 ? m.wall : m.white, -0.15, y0 + 0.38, -0.3); box(g, 2.54, 0.05, 2.04, m.prim, -0.15, y0 + 0.775, -0.3);
      for (let i = 0; i < 14; i++) box(g, 0.022, 0.7, 0.02, m.trim, -1.35 + i * 0.185, y0 + 0.38, 0.705);
      box(g, 2.2, 0.16, 0.02, m.window, -0.25, y0 + 0.47, 0.708); box(g, 2.4, 0.018, 0.018, m.glowC, -0.15, y0 + 0.72, 0.712);
      if (f > 0) { box(g, 2.5, 0.04, 0.3, m.steel, -0.15, y0 + 0.02, 0.86); box(g, 2.5, 0.015, 0.015, m.hazard, -0.15, y0 + 0.26, 1.0); for (let i = 0; i <= 8; i++) box(g, 0.015, 0.24, 0.015, m.steel, -1.4 + i * 0.3125, y0 + 0.14, 1.0); }
      box(g, 0.24, 0.03, 1.0, m.steel, 1.28, y0 + 0.4, 0.68, { rx: (f % 2 ? 1 : -1) * 0.927 }); box(g, 0.3, 0.03, 0.3, m.steel, 1.28, y0 + 0.8, f % 2 ? 0.36 : 1.0);
    }
    for (const x of [1.16, 1.4]) for (const z of [0.25, 1.12]) box(g, 0.03, 2.42, 0.03, m.steel, x, 1.29, z);
    box(g, 0.4, 0.55, 0.02, m.dark, -0.15, 0.36, 0.71); box(g, 0.7, 0.04, 0.3, m.trim, -0.15, 0.72, 0.86); box(g, 0.6, 0.012, 0.012, m.glowC, -0.15, 0.7, 1.0);
    box(g, 0.5, 0.22, 0.4, m.metal, -0.7, 2.59, -0.6); box(g, 0.35, 0.18, 0.35, m.metal, 0.4, 2.57, -0.2);
    for (const x of [-0.8, 0.0]) box(g, 0.03, 0.12, 0.03, m.steel, x, 2.54, 0.55); box(g, 1.0, 0.3, 0.05, m.dark, -0.4, 2.75, 0.55); plane(g, 0.92, 0.24, m.logoLit, -0.4, 2.75, 0.577);
    cyl(g, 0.015, 0.02, 0.9, m.metal, 0.9, 2.93, -1.1); g.userData.blink = [ball(g, 0.05, m.glowR, 0.9, 3.4, -1.1)];
  },
  command(g, m) {   // (FOB Commander's guide, item 7: operations) the command tower: a ribbed podium, three stacked modules with their lit window bands, the ops crown glazed all round under a cyan ring, the crest lit on its face, the dish turning on the roof, masts with red lights
    slab(g, m, 3, 3);
    prefab(g, m, 2.6, 0.87, 2.6, 0, 0.08, 0); box(g, 2.3, 0.18, 0.02, m.window, 0, 0.62, 1.306);
    box(g, 0.6, 0.6, 0.02, m.dark, 0, 0.38, 1.31); for (const x of [-0.33, 0.33]) box(g, 0.045, 0.64, 0.035, m.hazard, x, 0.4, 1.315); box(g, 1.0, 0.05, 0.4, m.trim, 0, 0.8, 1.5); box(g, 0.9, 0.015, 0.015, m.glowC, 0, 0.78, 1.69);
    for (let f = 0; f < 3; f++) { const y0 = 1.04 + f * 0.8; prefab(g, m, 1.55, 0.71, 1.55, 0, y0, -0.2, f % 2 ? m.wall : m.white); box(g, 1.35, 0.16, 0.02, m.window, 0, y0 + 0.42, 0.581); }
    box(g, 1.95, 0.08, 1.95, m.dark, 0, 3.48, -0.2); box(g, 1.85, 0.42, 1.85, m.window, 0, 3.73, -0.2); box(g, 1.9, 0.42, 1.9, m.glass, 0, 3.73, -0.2); box(g, 1.98, 0.025, 1.98, m.glowC, 0, 3.93, -0.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, 0.44, 0.05, m.steel, sx * 0.93, 3.73, -0.2 + sz * 0.93);
    box(g, 2.05, 0.1, 2.05, m.prim, 0, 4.0, -0.2); box(g, 1.2, 0.12, 1.2, m.dark, 0, 4.11, -0.2);
    plane(g, 0.8, 0.8, m.logoLit, 0, 2.3, 0.585);
    const dish = new THREE.Group(); dish.position.set(-0.3, 4.3, -0.4); g.add(dish);
    cyl(dish, 0.02, 0.02, 0.3, m.metal, 0, -0.1, 0); add(dish, new THREE.SphereGeometry(0.3, 14, 6, 0, Math.PI * 2, 0, 1.0), m.white, 0, 0.08, 0, { rx: -0.9 });
    g.userData.spin = dish;
    cyl(g, 0.02, 0.03, 1.4, m.metal, 0.4, 4.85, 0.1); cyl(g, 0.015, 0.02, 0.9, m.metal, 0.1, 4.6, 0.25);
    g.userData.blink = [ball(g, 0.06, m.glowR, 0.4, 5.57, 0.1), ball(g, 0.05, m.glowR, 0.1, 5.07, 0.25), ball(g, 0.05, m.glowR, -1.25, 1.1, -1.25), ball(g, 0.05, m.glowR, 1.25, 1.1, 1.25)];
  },
  mast(g, m) {   // (FOB Commander's guide, item 7: operations) the broadcast mast: twice a Comms Tower, its legs closing as they rise from footings with hazard at their feet, ringed and capped, hung with dishes and loudspeakers on arms, the crest lit on it, red lights; its equipment hut a ribbed module with cables up to it
    slab(g, m, 2, 2);
    prefab(g, m, 0.9, 0.56, 0.7, -0.48, 0.08, 0.58); box(g, 0.2, 0.4, 0.02, m.dark, -0.65, 0.28, 0.935); box(g, 0.26, 0.14, 0.02, m.dark, -0.28, 0.42, 0.935); plane(g, 0.22, 0.1, m.logoLit, -0.28, 0.42, 0.947);     // (the hut clear of the legs' footings)
    const H = 6.4, cx = 0.25, cz = -0.2, hw = (y) => 0.33 - y * 0.0225;     // (the half-width at a height: the legs close as the rings do)
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      box(g, 0.14, 0.1, 0.14, m.concrete, cx + x * 0.33, 0.13, cz + z * 0.33);
      const leg = box(g, 0.07, H, 0.07, m.steel, cx + x * hw(H / 2), H / 2, cz + z * hw(H / 2)); leg.rotation.set(-z * 0.0225, 0, x * 0.0225);
      const hz = box(g, 0.078, 0.3, 0.078, m.hazard, cx + x * hw(0.33), 0.33, cz + z * hw(0.33)); hz.rotation.set(-z * 0.0225, 0, x * 0.0225);
    }
    for (let y = 0.5; y < H; y += 0.55) { const w = hw(y) * 2; for (const s of [-1, 1]) { box(g, w, 0.03, 0.03, m.steel, cx, y, cz + s * w / 2); box(g, 0.03, 0.03, w, m.steel, cx + s * w / 2, y, cz); } }
    box(g, hw(H) * 2 + 0.06, 0.04, hw(H) * 2 + 0.06, m.steel, cx, H, cz);
    for (const [y, s] of [[3.25, 1], [4.35, -1], [4.9, 1]]) {
      box(g, 0.14, 0.4, 0.07, m.white, cx + s * 0.36, y, cz); box(g, 0.36 - hw(y) + 0.02, 0.03, 0.03, m.steel, cx + s * (hw(y) + 0.36) / 2, y, cz);
      add(g, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, 1.0), m.white, cx - s * 0.36, y, cz, { rz: -s * 1.57 });
    }
    for (const s of [-1, 1]) box(g, 0.3, 0.18, 0.2, m.dark, cx, 2.3, cz + s * 0.38);
    box(g, 0.42, 0.32, 0.03, m.dark, cx, 1.6, cz + hw(1.6) + 0.02); plane(g, 0.36, 0.26, m.logoLit, cx, 1.6, cz + hw(1.6) + 0.037);
    cable(g, m.rubber, [-0.2, 0.74, 0.4], [cx - hw(1.3), 1.3, cz + hw(1.3)], 0.01); cable(g, m.rubber, [-0.15, 0.74, 0.4], [cx - hw(1.1) + 0.04, 1.1, cz + hw(1.1)], 0.01);
    cyl(g, 0.02, 0.03, 1.2, m.metal, cx, H + 0.6, cz);
    g.userData.blink = [ball(g, 0.08, m.glowR, cx, H + 1.22, cz), ball(g, 0.06, m.glowR, cx - 0.3, H * 0.66, cz - 0.3), ball(g, 0.06, m.glowR, cx + 0.3, H * 0.66, cz + 0.3), ball(g, 0.06, m.glowR, cx + 0.3, H * 0.33, cz - 0.3)];
  },
  lookout(g, m) {
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box(g, 0.07, 1.7, 0.07, m.steel, x, 0.85, z);
    box(g, 0.85, 0.07, 0.85, m.dark, 0, 1.7, 0); for (const [x, z, w, d] of [[0, -0.4, 0.85, 0.05], [0, 0.4, 0.85, 0.05], [-0.4, 0, 0.05, 0.85], [0.4, 0, 0.05, 0.85]]) box(g, w, 0.3, d, m.wall, x, 1.9, z);
    for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) box(g, 0.04, 0.7, 0.04, m.steel, x, 2.1, z);
    box(g, 1.0, 0.06, 1.0, m.prim, 0, 2.47, 0); box(g, 0.05, 1.7, 0.05, m.steel, 0.3, 0.85, 0, { rz: 0 });
    for (let y = 0.25; y < 1.7; y += 0.25) box(g, 0.2, 0.025, 0.04, m.steel, 0.3, y, 0.33);
    const lamp = ball(g, 0.07, m.glowY, 0, 2.38, 0.42); void lamp;
  },
  lecture(g, m) {   // (FOB Commander's guide, item 7: propaganda) the orientation hall: a ribbed prefab hall, a big screen over the doors framed in cyan, a canopy on posts, a flat roof with its plant, the crest lit
    slab(g, m, 3, 2);
    box(g, 2.6, 0.1, 1.4, m.trim, 0, 0.13, -0.15); box(g, 2.5, 0.8, 1.3, m.white, 0, 0.58, -0.15); for (let i = 0; i < 13; i++) box(g, 0.022, 0.76, 0.02, m.trim, -1.18 + i * 0.197, 0.58, 0.505);
    box(g, 2.56, 0.06, 1.36, m.prim, 0, 1.01, -0.15); box(g, 2.54, 0.03, 1.34, m.dark, 0, 1.055, -0.15);
    box(g, 1.2, 0.5, 0.04, m.dark, 0, 0.72, 0.52); plane(g, 1.12, 0.42, m.logoLit, 0, 0.72, 0.542); for (const y of [0.46, 0.98]) box(g, 1.24, 0.02, 0.02, m.glowC, 0, y, 0.545);
    box(g, 0.5, 0.26, 0.02, m.dark, 0, 0.31, 0.515);
    box(g, 2.6, 0.05, 0.4, m.trim, 0, 1.03, 0.72); for (let i = 0; i < 5; i++) box(g, 0.05, 0.925, 0.05, m.steel, -1.2 + i * 0.6, 0.5425, 0.9);
    box(g, 0.5, 0.2, 0.4, m.metal, -0.8, 1.17, -0.45); cyl(g, 0.12, 0.12, 0.02, m.dark, -0.8, 1.28, -0.45);
  },
  speaker(g, m) {   // (GC 0.67) a PA mast: three stacked line-array cabinets facing out round a slim pole, a ring light on top (it was an air-raid siren)
    box(g, 0.25, 0.08, 0.25, m.concrete, 0, 0.04, 0); cyl(g, 0.025, 0.03, 1.5, m.steel, 0, 0.78, 0);
    box(g, 0.12, 0.3, 0.12, m.dark, 0, 1.52, 0);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.3, h = new THREE.Group(); h.position.set(0, 1.42, 0); h.rotation.y = a; g.add(h);
      for (let k = 0; k < 3; k++) { box(h, 0.16, 0.08, 0.1, m.dark, 0, k * 0.085, 0.1, { rx: 0.06 * k }); box(h, 0.13, 0.055, 0.012, m.metal, 0, k * 0.085, 0.152, { rx: 0.06 * k }); } }
    cyl(g, 0.06, 0.06, 0.03, m.glowB, 0, 1.69, 0); cyl(g, 0.015, 0.015, 0.2, m.steel, 0, 1.8, 0);
  },
  billboard(g, m) {
    for (const x of [-0.7, 0.7]) box(g, 0.08, 1.2, 0.08, m.steel, x, 0.6, 0);
    box(g, 1.85, 0.95, 0.08, m.dark, 0, 1.45, 0); plane(g, 1.78, 0.89, m.bill, 0, 1.45, 0.045);
    box(g, 1.85, 0.06, 0.25, m.steel, 0, 1.95, 0.1); for (const x of [-0.6, 0, 0.6]) box(g, 0.08, 0.05, 0.08, m.glowY, x, 1.92, 0.22);
  },
  // ---------------------------------------------------------------- (GC 0.84) BEAUTY
  tree(g, m) {
    box(g, 0.9, 0.03, 0.9, m.lawn, 0, 0.015, 0, { cast: false });
    cyl(g, 0.06, 0.09, 0.62, m.bark, 0, 0.31, 0, { seg: 6 });
    add(g, new THREE.IcosahedronGeometry(0.38, 0), m.leaf, 0, 0.86, 0);
    add(g, new THREE.IcosahedronGeometry(0.27, 0), m.leaf2, 0.08, 1.14, -0.05);
  },
  planter(g, m) {
    for (const [x, z] of [[-0.22, 0], [0.22, 0]]) {
      box(g, 0.36, 0.22, 0.7, m.prim, x, 0.11, z); box(g, 0.3, 0.04, 0.64, m.lawn, x, 0.23, z, { cast: false });
      for (let i = 0; i < 4; i++) ball(g, 0.07, i % 2 ? m.bloomY : m.sec, x + (i % 2 ? 0.06 : -0.06), 0.29, z - 0.24 + i * 0.16, { seg: 6 });
    }
  },
  garden(g, m) {
    box(g, 1.9, 0.03, 1.9, m.lawn, 0, 0.015, 0, { cast: false });
    box(g, 0.5, 0.025, 1.9, m.gravel, 0, 0.035, 0, { cast: false });                            // the path from the road
    for (const [w, d, x, z] of [[1.8, 0.22, 0, -0.84], [0.22, 1.2, -0.84, -0.2], [0.22, 1.2, 0.84, -0.2]]) box(g, w, 0.34, d, m.hedge, x, 0.17, z);
    for (const x of [-0.55, 0.55]) { box(g, 0.5, 0.08, 0.9, m.dark, x, 0.07, 0.25); for (let i = 0; i < 5; i++) ball(g, 0.075, [m.bloomR, m.bloomY, m.bloomW][i % 3], x - 0.12 + (i % 2) * 0.24, 0.16, -0.1 + i * 0.17, { seg: 6 }); }
    box(g, 0.56, 0.05, 0.16, m.bark, 0, 0.2, -0.5); box(g, 0.56, 0.16, 0.04, m.bark, 0, 0.3, -0.58);       // a bench
    for (const x of [-0.24, 0.24]) box(g, 0.04, 0.18, 0.14, m.steel, x, 0.09, -0.5);
    cyl(g, 0.05, 0.07, 0.5, m.bark, -0.62, 0.25, -0.6, { seg: 6 }); add(g, new THREE.IcosahedronGeometry(0.28, 0), m.leaf2, -0.62, 0.68, -0.6);
  },
  fountain(g, m) {
    box(g, 1.92, 0.04, 1.92, m.gravel, 0, 0.02, 0, { cast: false });
    cyl(g, 0.86, 0.9, 0.26, m.white, 0, 0.15, 0, { seg: 24 }); cyl(g, 0.76, 0.76, 0.02, m.water, 0, 0.27, 0, { seg: 24, cast: false });
    cyl(g, 0.1, 0.14, 0.55, m.white, 0, 0.5, 0, { seg: 10 }); cyl(g, 0.3, 0.12, 0.08, m.white, 0, 0.78, 0, { seg: 14 });
    cyl(g, 0.25, 0.25, 0.015, m.water, 0, 0.82, 0, { seg: 14, cast: false });
    cyl(g, 0.025, 0.05, 0.42, m.glass, 0, 1.03, 0, { seg: 6, cast: false });                        // the jet
  },
  park(g, m) {
    box(g, 2.9, 0.03, 2.9, m.lawn, 0, 0.015, 0, { cast: false });
    box(g, 0.42, 0.025, 2.9, m.gravel, 0, 0.035, 0, { cast: false }); box(g, 2.9, 0.025, 0.42, m.gravel, 0, 0.036, 0, { cast: false });
    cyl(g, 0.38, 0.38, 0.03, m.gravel, 0, 0.04, 0, { seg: 16, cast: false }); ball(g, 0.16, m.bloomR, 0, 0.1, 0, { seg: 8 });
    for (const [x, z, s] of [[-0.95, -0.95, 1], [0.95, -0.95, 0.85], [-0.95, 0.95, 0.9], [0.95, 0.95, 1.1], [-1.2, 0.2, 0.7], [1.2, -0.3, 0.75]]) {
      cyl(g, 0.06 * s, 0.09 * s, 0.6 * s, m.bark, x, 0.3 * s, z, { seg: 6 });
      add(g, new THREE.IcosahedronGeometry(0.36 * s, 0), m.leaf, x, 0.84 * s, z); add(g, new THREE.IcosahedronGeometry(0.25 * s, 0), m.leaf2, x + 0.06, 1.1 * s, z - 0.04);
    }
    for (const [x, z, r] of [[-0.45, 0.62, 0], [0.45, -0.62, Math.PI]]) {     // benches either side of the path
      const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = r; g.add(b);
      box(b, 0.5, 0.05, 0.15, m.bark, 0, 0.2, 0); box(b, 0.5, 0.15, 0.04, m.bark, 0, 0.3, 0.07); for (const lx of [-0.21, 0.21]) box(b, 0.04, 0.18, 0.13, m.steel, lx, 0.09, 0);
    }
    cyl(g, 0.025, 0.03, 0.9, m.steel, 0.32, 0.45, 0.32, { seg: 6 }); box(g, 0.12, 0.08, 0.12, m.glowY, 0.32, 0.92, 0.32);
  },
  pool(g, m) {
    box(g, 2.85, 0.06, 1.85, m.white, 0, 0.03, 0, { cast: false });
    for (const [w, d, x, z] of [[2.6, 0.1, 0, 0.72], [2.6, 0.1, 0, -0.72], [0.1, 1.54, -1.25, 0], [0.1, 1.54, 1.25, 0]]) box(g, w, 0.16, d, m.concrete, x, 0.1, z);
    box(g, 2.4, 0.02, 1.34, m.water, 0, 0.11, 0, { cast: false });
    add(g, new THREE.CylinderGeometry(0.05, 0.13, 1.1, 4), m.white, 0, 0.6, -0.84, { ry: Math.PI / 4 });
    for (const x of [-0.9, 0.9]) box(g, 0.45, 0.06, 0.15, m.stone, x, 0.15, 0.87);
  },
  // ---------------------------------------------------------------- Fort Sanctuary
  plaque(g, m) {   // a dark stone slab holding a lens of Talon glass, the poem lit inside it
    slab(g, m, 2, 1);
    box(g, 1.5, 0.12, 0.5, m.stone, 0, 0.14, 0); box(g, 1.3, 0.85, 0.16, m.stone, 0, 0.62, -0.05);
    box(g, 1.08, 0.62, 0.04, m.glowB, 0, 0.64, 0.04); box(g, 1.14, 0.03, 0.06, m.gold, 0, 0.97, 0.03); box(g, 1.14, 0.03, 0.06, m.gold, 0, 0.31, 0.03);
    for (let i = 0; i < 6; i++) box(g, 0.7 - (i % 3) * 0.12, 0.018, 0.01, m.white, 0, 0.84 - i * 0.07, 0.065, { cast: false });
    for (const s of [-1, 1]) { cyl(g, 0.02, 0.02, 1.5, m.metal, s * 0.85, 0.75, 0); flagCloth(g, m.prim, 0.3, 0.45, s * 0.85, 1.25, 0.02); }
  },
  flood(g, m) {   // (FOB Commander's guide, item 7: the defences in darker plate, hazard edges) a braced lattice mast in dark steel on a concrete footing, a railed platform and a bank of sodium lamps tilted at the wall, a cable down to its box, a red light on top
    box(g, 0.66, 0.12, 0.66, m.concrete, 0, 0.06, 0); for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box(g, 0.07, 0.125, 0.07, m.hazard, x, 0.065, z);
    for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { box(g, 0.05, 2.3, 0.05, m.dark, x, 1.27, z); box(g, 0.056, 0.26, 0.056, m.hazard, x, 0.26, z); }
    const th = Math.atan2(0.36, 0.4);
    for (let y = 0.5, k = 0; y < 2.4; y += 0.4, k++) {
      for (const s of [-1, 1]) { box(g, 0.4, 0.025, 0.025, m.steel, 0, y, s * 0.18); box(g, 0.025, 0.025, 0.4, m.steel, s * 0.18, y, 0); }
      if (y + 0.4 < 2.4) { const d = k % 2 ? 1 : -1; for (const s of [-1, 1]) { box(g, 0.016, 0.54, 0.016, m.steel, 0, y + 0.2, s * 0.18, { rz: d * th }); box(g, 0.016, 0.54, 0.016, m.steel, s * 0.18, y + 0.2, 0, { rx: d * th }); } }
    }
    for (const x of [-0.08, 0.08]) box(g, 0.018, 2.1, 0.018, m.steel, x, 1.33, -0.215); for (let y = 0.4; y < 2.35; y += 0.2) box(g, 0.16, 0.018, 0.018, m.steel, 0, y, -0.215);
    box(g, 0.74, 0.05, 0.56, m.dark, 0, 2.445, 0.06); box(g, 0.74, 0.03, 0.02, m.hazard, 0, 2.445, 0.345); for (const s of [-1, 1]) box(g, 0.02, 0.03, 0.56, m.hazard, s * 0.375, 2.445, 0.06);
    for (const [x, z] of [[-0.36, -0.21], [0.36, -0.21], [-0.36, 0.33], [0.36, 0.33]]) box(g, 0.02, 0.27, 0.02, m.steel, x, 2.6, z);
    box(g, 0.74, 0.02, 0.02, m.steel, 0, 2.73, -0.21); for (const s of [-1, 1]) box(g, 0.02, 0.02, 0.56, m.steel, s * 0.36, 2.73, 0.06);
    box(g, 0.6, 0.02, 0.02, m.glowC, 0, 2.41, 0.35);
    box(g, 0.7, 0.05, 0.05, m.dark, 0, 2.58, 0.16);
    const lamps = []; for (let i = 0; i < 4; i++) { const x = -0.24 + i * 0.16; box(g, 0.15, 0.13, 0.11, m.dark, x, 2.68, 0.2, { rx: 0.35 }); lamps.push(box(g, 0.12, 0.1, 0.02, m.glowY, x, 2.659, 0.256, { rx: 0.35 })); }
    box(g, 0.18, 0.24, 0.1, m.dark, 0, 0.24, 0.27); box(g, 0.05, 0.02, 0.01, m.glowC, 0, 0.32, 0.325); box(g, 0.06, 0.05, 0.006, m.hazard, 0, 0.2, 0.323);
    cable(g, m.rubber, [0.06, 0.36, 0.26], [0.17, 0.62, 0.21], 0.01); box(g, 0.018, 1.8, 0.018, m.rubber, 0.207, 1.52, 0.207);
    cyl(g, 0.012, 0.012, 0.3, m.steel, 0.3, 2.88, -0.18, { seg: 5 }); g.userData.blink = [ball(g, 0.035, m.glowR, 0.3, 3.05, -0.18)];
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), m.floodPool); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.035, 1.6); pool.receiveShadow = false; pool.castShadow = false; g.add(pool);
    g.userData.night = pool;
  },
  shield(g, m) {   // (GC 0.98) a projector on a concrete plinth: a ring of emitter masts round a glowing core (until the model comes)
    cyl(g, 0.85, 0.95, 0.3, m.concrete, 0, 0.15, 0, { seg: 12 }); cyl(g, 0.45, 0.55, 0.55, m.metal, 0, 0.57, 0, { seg: 10 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(g, 0.09, 0.8, 0.09, m.steel, Math.cos(a) * 0.66, 0.7, Math.sin(a) * 0.66); box(g, 0.12, 0.06, 0.12, m.glowB, Math.cos(a) * 0.66, 1.12, Math.sin(a) * 0.66); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), m.glowB); core.position.y = 1.05; g.add(core);
  },
  mortar(g, m) {   // (FOB Commander's guide, item 8) a pit walled with barrier baskets, two tubes on their baseplates, ammunition and a spotter's screen
    slab(g, m, 2, 2, m.asphalt);
    for (let i = 0; i < 16; i++) { if (i === 12) continue; const a = i / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = c * 0.8, z = s * 0.8, ry = -a - Math.PI / 2;     // (a ring of barrier baskets, sand to their brims, open at the back for the crew)
      box(g, 0.32, 0.3, 0.24, m.hesco, x, 0.23, z, { ry }); box(g, 0.3, 0.012, 0.22, m.sandDark, x, 0.384, z, { ry, cast: false });
      for (const t of [-0.155, 0.155]) box(g, 0.01, 0.3, 0.01, m.steel, x - s * t + c * 0.122, 0.23, z + c * t + s * 0.122); }
    for (const x of [-0.28, 0.28]) { box(g, 0.24, 0.03, 0.24, m.steel, x, 0.1, 0.05); cyl(g, 0.05, 0.05, 0.62, m.oliveDark, x, 0.38, 0.12, { rx: 0.62, seg: 10 }); for (const s of [-1, 1]) cyl(g, 0.012, 0.012, 0.3, m.steel, x + s * 0.07, 0.24, 0.2, { rx: -0.5, rz: s * 0.3, seg: 5 }); }
    for (let i = 0; i < 3; i++) box(g, 0.2, 0.12, 0.13, m.olive, -0.15 + i * 0.16, 0.14, -0.45); box(g, 0.5, 0.012, 0.13, m.hazard, 0.01, 0.205, -0.45);
    box(g, 0.24, 0.16, 0.03, m.dark, 0.44, 0.42, -0.34, { ry: -0.6 }); plane(g, 0.2, 0.12, m.logoLit, 0.451, 0.42, -0.327, { ry: -0.6 }); cyl(g, 0.012, 0.012, 0.3, m.steel, 0.44, 0.2, -0.34, { seg: 5 });
    box(g, 0.2, 0.01, 0.01, m.glowC, 0.44, 0.51, -0.34, { ry: -0.6 });     // (a lit strip along the screen's top)
  },
  turret(g, m) {   // a rotary gun on a concrete ring, turning to watch the approaches
    cyl(g, 0.45, 0.5, 0.35, m.concrete, 0, 0.18, 0, { seg: 10 }); cyl(g, 0.36, 0.36, 0.06, m.dark, 0, 0.38, 0, { seg: 10 });
    const t = new THREE.Group(); t.position.set(0, 0.42, 0); g.add(t);
    box(t, 0.42, 0.26, 0.42, m.metal, 0, 0.13, 0); box(t, 0.44, 0.04, 0.44, m.prim, 0, 0.27, 0); box(t, 0.3, 0.16, 0.1, m.dark, 0, 0.14, 0.24);
    for (const x of [-0.05, 0.05]) for (const y of [0.1, 0.18]) cyl(t, 0.022, 0.022, 0.7, m.steel, x, y, 0.6, { rx: Math.PI / 2, seg: 6 });
    cyl(t, 0.05, 0.05, 0.12, m.dark, 0.14, 0.32, -0.08); box(t, 0.06, 0.03, 0.02, m.glowR || m.red, 0.14, 0.4, -0.02);
    g.userData.spin = t;
  },
  eob(g, m) {   // (FOB Commander's guide, item 7: operations) the emergency operations bunker: a low concrete blockhouse in its berms, an armoured cap edged in hazard, a ramp down to a roll door under chevrons and a cyan strip, its own generators, masts with red lights, sodium lamps along its front
    slab(g, m, 4, 3);
    box(g, 3.5, 0.75, 2.2, m.concrete, 0, 0.45, -0.35); box(g, 3.65, 0.08, 2.35, m.hazard, 0, 0.8, -0.35); box(g, 3.6, 0.12, 2.3, m.dark, 0, 0.88, -0.35);
    for (const s of [-1, 1]) box(g, 0.3, 0.6, 2.2, m.concrete, s * 1.82, 0.3, -0.35, { rz: s * 0.4 });
    box(g, 1.4, 0.05, 1.4, m.asphalt || m.dark, 0, 0.14, 1.0, { rx: -0.18 }); for (const s of [-1, 1]) box(g, 0.06, 0.2, 1.1, m.concrete, s * 0.73, 0.2, 0.85);
    box(g, 1.1, 0.55, 0.06, m.dark, 0, 0.3, 0.76); for (let i = 0; i < 6; i++) box(g, 1.1, 0.012, 0.07, m.steel, 0, 0.08 + i * 0.09, 0.78);
    for (let i = 0; i < 7; i++) box(g, 0.21, 0.06, 0.04, i % 2 ? m.dark : m.hazard, -0.63 + i * 0.21, 0.62, 0.77); box(g, 1.3, 0.02, 0.02, m.glowC, 0, 0.67, 0.79);
    for (const s of [-1, 1]) { box(g, 0.5, 0.35, 0.4, m.metal, s * 1.2, 1.115, -0.9); cyl(g, 0.06, 0.06, 0.3, m.dark, s * 1.2, 1.44, -0.9); box(g, 0.4, 0.04, 0.012, m.hazard, s * 1.2, 1.05, -0.694); }
    cyl(g, 0.02, 0.03, 1.6, m.metal, 0.4, 1.74, -0.6); cyl(g, 0.015, 0.02, 1.1, m.metal, -0.3, 1.49, -0.4);
    g.userData.blink = [ball(g, 0.05, m.glowR, 0.4, 2.56, -0.6), ball(g, 0.04, m.glowR, -0.3, 2.06, -0.4)];
    for (const x of [-1.5, -0.9, 0.9, 1.5]) box(g, 0.22, 0.08, 0.04, m.glowY, x, 0.5, 0.77);
  },
  vault(g, m) {   // (FOB Commander's guide, item 7: operations) the server vault: a windowless armoured block between concrete pilasters, rack bays with their cyan status strips, the vault door under chevrons, cooling units with their fans on the roof, conduit, a lit sign
    slab(g, m, 3, 3);
    box(g, 2.6, 1.0, 2.4, m.metal, 0, 0.58, -0.1); for (const x of [-1.27, -0.5, 0.5, 1.27]) box(g, 0.12, 1.02, 2.44, m.concrete, x, 0.59, -0.1);
    box(g, 2.66, 0.06, 2.46, m.prim, 0, 1.11, -0.1); box(g, 2.64, 0.03, 2.44, m.dark, 0, 1.155, -0.1);
    for (const x of [-0.88, 0.88]) { box(g, 0.6, 0.62, 0.02, m.dark, x, 0.52, 1.105); for (let k = 0; k < 4; k++) box(g, 0.5, 0.015, 0.012, m.glowC, x, 0.3 + k * 0.13, 1.118); }
    box(g, 0.8, 0.8, 0.05, m.steel, 0, 0.48, 1.12); for (let k = 0; k < 4; k++) box(g, 0.78, 0.02, 0.02, m.dark, 0, 0.2 + k * 0.18, 1.15); for (let i = 0; i < 5; i++) box(g, 0.16, 0.08, 0.02, i % 2 ? m.dark : m.hazard, -0.32 + i * 0.16, 0.95, 1.13);
    for (const x of [-0.7, 0, 0.7]) { box(g, 0.5, 0.3, 0.5, m.metal, x, 1.32, -0.6); cyl(g, 0.18, 0.18, 0.04, m.dark, x, 1.49, -0.6, { seg: 12 }); }
    box(g, 2.4, 0.08, 0.08, m.steel, 0, 1.21, 0.4); box(g, 0.08, 0.08, 1.2, m.steel, 1.1, 1.21, -0.2);
    for (const x of [-0.3, 0.3]) box(g, 0.03, 0.12, 0.03, m.steel, x, 1.23, 0.9); box(g, 0.8, 0.22, 0.04, m.dark, 0, 1.4, 0.9); plane(g, 0.74, 0.17, m.logoLit, 0, 1.4, 0.921);
  },
  warroom(g, m) {   // (FOB Commander's guide, item 7: operations) the war room: a broad ribbed command block, a second module set back, the glass drum where the strat map turns between its rings and mullions, a canopy over the doors on its posts, the crest lit, masts with red lights
    slab(g, m, 4, 4);
    prefab(g, m, 3.6, 0.92, 3.2, 0, 0.08, -0.2); box(g, 3.3, 0.2, 0.02, m.window, 0, 0.62, 1.406);
    prefab(g, m, 2.6, 0.72, 2.2, 0, 1.09, -0.3, m.white); box(g, 2.3, 0.16, 0.02, m.window, 0, 1.5, 0.806);
    cyl(g, 1.0, 1.0, 0.08, m.dark, 0, 1.94, -0.3, { seg: 24 }); cyl(g, 0.95, 0.95, 0.52, m.glass, 0, 2.24, -0.3, { seg: 24 }); cyl(g, 1.0, 1.0, 0.08, m.dark, 0, 2.54, -0.3, { seg: 24 }); cyl(g, 1.01, 1.01, 0.02, m.glowC, 0, 2.5, -0.3, { seg: 24 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(g, 0.04, 0.54, 0.04, m.steel, Math.cos(a) * 0.97, 2.24, -0.3 + Math.sin(a) * 0.97); }
    const holo = new THREE.Group(); holo.position.set(0, 2.24, -0.3); g.add(holo);
    add(holo, new THREE.SphereGeometry(0.42, 16, 10), m.glowB, 0, 0, 0); add(holo, new THREE.TorusGeometry(0.6, 0.015, 6, 32), m.glowY, 0, 0, 0, { rx: Math.PI / 2 });
    g.userData.spin = holo;
    box(g, 1.2, 0.75, 0.06, m.dark, 0, 0.455, 1.42); for (const x of [-0.63, 0.63]) box(g, 0.05, 0.8, 0.04, m.hazard, x, 0.48, 1.43);
    box(g, 1.6, 0.08, 0.6, m.prim, 0, 0.98, 1.6); for (const x of [-0.7, 0.7]) box(g, 0.08, 0.95, 0.08, m.steel, x, 0.5, 1.85); box(g, 1.5, 0.015, 0.015, m.glowC, 0, 0.93, 1.9);
    plane(g, 0.9, 0.9, m.logoLit, 0, 1.45, 0.815);
    for (const [x, z] of [[-1.6, -1.7], [1.6, -1.7]]) cyl(g, 0.02, 0.03, 1.4, m.metal, x, 1.8, z);
    g.userData.blink = [ball(g, 0.05, m.glowR, -1.6, 2.52, -1.7), ball(g, 0.05, m.glowR, 1.6, 2.52, -1.7)];
  },
  halls(g, m) {   // two wings and a colonnade, with holographic panels for the fallen
    slab(g, m, 4, 3, m.stone);
    for (const s of [-1, 1]) block(g, m, 1.3, 1.15, 2.2, s * 1.25, 0.08, -0.25, m.gold, 2);
    box(g, 1.2, 1.5, 2.2, m.white, 0, 0.83, -0.35); box(g, 1.3, 0.12, 2.3, m.gold, 0, 1.6, -0.35);
    add(g, new THREE.CylinderGeometry(0.55, 0.55, 0.3, 20, 1, false, 0, Math.PI), m.white, 0, 1.75, -0.35, { rz: Math.PI / 2, ry: Math.PI / 2 });
    for (let i = 0; i < 6; i++) cyl(g, 0.07, 0.08, 1.2, m.white, -1.6 + i * 0.64, 0.68, 1.0, { seg: 10 });
    box(g, 3.6, 0.1, 0.5, m.white, 0, 1.33, 1.0); box(g, 3.7, 0.12, 0.6, m.stone, 0, 0.08, 1.05);
    for (let i = 0; i < 4; i++) box(g, 0.42, 0.7, 0.02, m.glowB, -1.35 + i * 0.9, 0.62, 0.79);
    for (const s of [-1, 1]) { cyl(g, 0.1, 0.12, 0.15, m.dark, s * 0.4, 0.2, 1.3, { seg: 10 }); ball(g, 0.06, m.glowY, s * 0.4, 0.3, 1.3, { seg: 8 }); }
  },
  mart(g, m) {   // a bright store: glass front, a canopy and the BRAND-MART sign
    slab(g, m, 3, 3);
    block(g, m, 2.7, 1.0, 2.3, 0, 0.08, -0.25, m.hazard, 0);
    box(g, 2.4, 0.6, 0.04, m.glass, 0, 0.45, 0.92); for (let i = 0; i < 5; i++) box(g, 0.04, 0.62, 0.05, m.steel, -1.2 + i * 0.6, 0.45, 0.93);
    box(g, 2.9, 0.06, 0.7, m.prim, 0, 0.9, 1.2); for (const x of [-1.35, 1.35]) box(g, 0.05, 0.85, 0.05, m.steel, x, 0.45, 1.5);
    box(g, 2.0, 0.32, 0.08, m.dark, 0, 1.25, 0.94); box(g, 1.85, 0.2, 0.02, m.glowY, 0, 1.25, 0.99);
    for (let i = 0; i < 3; i++) { box(g, 0.25, 0.3, 0.2, m.white, -0.8 + i * 0.8, 0.25, 1.35); box(g, 0.2, 0.06, 0.15, m.red, -0.8 + i * 0.8, 0.43, 1.35); }
    box(g, 0.8, 0.3, 0.6, m.metal, 0.7, 1.25, -0.8);
  },
  casino(g, m) {   // lights, gold, a marquee: luck, supervised
    slab(g, m, 3, 3);
    block(g, m, 2.6, 1.3, 2.3, 0, 0.08, -0.25, m.gold, 0);
    box(g, 2.0, 0.08, 0.6, m.dark, 0, 0.95, 1.15); for (const x of [-0.95, 0.95]) box(g, 0.06, 0.95, 0.06, m.gold, x, 0.47, 1.4);
    const bulbs = []; for (let i = 0; i < 12; i++) bulbs.push(ball(g, 0.035, m.glowY, -0.92 + i * 0.167, 1.0, 1.44, { seg: 6 }));
    box(g, 0.9, 0.6, 0.04, m.glass, 0, 0.4, 0.92); box(g, 1.6, 0.42, 0.08, m.red, 0, 1.6, 0.92); box(g, 1.5, 0.3, 0.02, m.glowY, 0, 1.6, 0.97);
    for (const s of [-1, 1]) { cyl(g, 0.22, 0.22, 0.05, m.gold, s * 0.9, 1.6, 0.94, { rx: Math.PI / 2, seg: 16 }); }
    g.userData.blink = bulbs.filter((_, i) => i % 2 === 0);
  },
  cryo(g, m) {   // (FOB Commander's guide, item 7: operations) the cryo hall: a white ribbed hall, a row of upright pods under a canopy lit in cyan, frost-white cooling units on the roof with their cyan vents, pipes down to the pods
    slab(g, m, 3, 2);
    const top = prefab(g, m, 2.6, 0.87, 1.4, 0, 0.08, -0.2, m.white);
    for (let i = 0; i < 5; i++) { const x = -0.96 + i * 0.48; cyl(g, 0.17, 0.17, 0.7, m.glass, x, 0.45, 0.66, { seg: 10 }); cyl(g, 0.12, 0.12, 0.55, m.white, x, 0.43, 0.66, { seg: 10 }); cyl(g, 0.19, 0.19, 0.06, m.metal, x, 0.83, 0.66, { seg: 10 }); cyl(g, 0.19, 0.19, 0.06, m.metal, x, 0.11, 0.66, { seg: 10 }); box(g, 0.04, 0.04, 0.16, m.steel, x, 0.83, 0.57); }
    box(g, 2.6, 0.04, 0.45, m.trim, 0, 0.92, 0.72); box(g, 2.5, 0.015, 0.015, m.glowC, 0, 0.895, 0.94);
    for (const x of [-0.8, 0, 0.8]) { box(g, 0.45, 0.22, 0.4, m.white, x, top + 0.11, -0.4); box(g, 0.4, 0.03, 0.35, m.glowC, x, top + 0.235, -0.4); }
  },
  brig(g, m) {   // (FOB Commander's guide, item 7: operations) the brig: a cell block in dark plate, barred cell windows, a fenced yard with wire along its top, a searchlight on a pole, a lit strip over its door
    slab(g, m, 3, 2);
    box(g, 2.0, 0.88, 1.4, m.metal, -0.35, 0.52, -0.2); box(g, 2.04, 0.06, 1.44, m.hazard, -0.35, 0.99, -0.2); box(g, 2.02, 0.04, 1.42, m.dark, -0.35, 1.04, -0.2);
    for (let i = 0; i < 4; i++) { box(g, 0.3, 0.32, 0.02, m.dark, -1.05 + i * 0.47, 0.6, 0.51); for (let k = 0; k < 4; k++) box(g, 0.015, 0.32, 0.02, m.steel, -1.15 + i * 0.47 + k * 0.07, 0.6, 0.53); }
    box(g, 0.3, 0.5, 0.02, m.steel, 0.5, 0.33, 0.51); box(g, 0.34, 0.015, 0.012, m.glowC, 0.5, 0.6, 0.522);
    for (const [x, z, w, d] of [[1.2, 0, 0.03, 1.6], [0.95, -0.8, 0.5, 0.03], [0.95, 0.8, 0.5, 0.03]]) { box(g, w, 0.05, d, m.steel, x, 0.62, z); box(g, w, 0.05, d, m.steel, x, 0.15, z); }
    for (const [x, z] of [[1.2, -0.8], [1.2, 0], [1.2, 0.8], [0.7, -0.8], [0.7, 0.8]]) box(g, 0.035, 0.66, 0.035, m.steel, x, 0.41, z);
    for (const dz of [-0.02, 0.02]) box(g, 0.012, 0.012, 1.6, m.dark, 1.2, 0.7 + dz * 2, 0);
    cyl(g, 0.02, 0.025, 0.9, m.metal, -1.1, 1.51, -0.6); box(g, 0.14, 0.1, 0.12, m.dark, -1.1, 1.98, -0.55); box(g, 0.12, 0.07, 0.02, m.glowY, -1.1, 1.98, -0.485);
  },
  extractor(g, m) {   // a pump jack nodding over the seep, a lit gauge cabin, pipe runs to a banded tank on a catwalk
    slab(g, m, 2, 2, m.asphalt);
    box(g, 0.5, 0.2, 0.9, m.dark, -0.3, 0.12, 0); for (const z of [-0.2, 0.2]) box(g, 0.06, 0.9, 0.06, m.steel, -0.3, 0.6, z, { rx: z * 0.4 });
    const beam = new THREE.Group(); beam.position.set(-0.3, 1.02, 0); g.add(beam);
    box(beam, 0.1, 0.1, 1.2, m.hazard, 0, 0, 0); box(beam, 0.14, 0.32, 0.18, m.hazard, 0, -0.05, 0.62); box(beam, 0.02, 0.02, 1.0, m.glowC, 0, 0.06, -0.05);
    g.userData.nod = beam;
    cyl(g, 0.04, 0.04, 0.5, m.steel, -0.3, 0.35, 0.62);
    // the tank, banded in the livery, lit round its waist, on a catwalk with a rail
    cyl(g, 0.36, 0.36, 0.72, m.e710, 0.5, 0.46, -0.2, { seg: 16 }); cyl(g, 0.37, 0.37, 0.05, m.prim, 0.5, 0.8, -0.2, { seg: 16 }); cyl(g, 0.368, 0.368, 0.02, m.glowC, 0.5, 0.5, -0.2, { seg: 16 });
    box(g, 0.9, 0.03, 0.22, m.steel, 0.5, 0.86, 0.26); for (const x of [0.08, 0.92]) box(g, 0.035, 0.84, 0.035, m.steel, x, 0.43, 0.34);     // (on its legs)
    for (let i = 0; i < 4; i++) cyl(g, 0.01, 0.01, 0.2, m.steel, 0.1 + i * 0.27, 0.96, 0.36, { seg: 5 }); box(g, 0.9, 0.015, 0.015, m.hazard, 0.5, 1.06, 0.36);
    // the pipes from the head to the tank
    cyl(g, 0.03, 0.03, 0.7, m.metal, 0.05, 0.1, 0.4, { rz: Math.PI / 2, seg: 8 }); cyl(g, 0.03, 0.03, 0.5, m.metal, 0.4, 0.1, 0.15, { rx: Math.PI / 2, seg: 8 });
    // the gauge cabin: a prefab box with a lit screen
    box(g, 0.32, 0.32, 0.3, m.wall, 0.58, 0.18, 0.58); box(g, 0.36, 0.03, 0.34, m.prim, 0.58, 0.35, 0.58); box(g, 0.18, 0.1, 0.02, m.dark, 0.58, 0.22, 0.735); plane(g, 0.15, 0.08, m.logoLit, 0.58, 0.22, 0.747);
  },
  mine(g, m) {   // a lit steel headframe over the shaft, the winding house, a covered conveyor to a hopper over the ore heap
    slab(g, m, 2, 2, m.asphalt);
    for (const [x, z] of [[-0.6, -0.5], [-0.0, -0.5], [-0.6, 0.1], [-0.0, 0.1]]) box(g, 0.06, 1.7, 0.06, m.steel, x, 0.85, z);
    for (const y of [0.55, 1.1]) { box(g, 0.66, 0.04, 0.04, m.steel, -0.3, y, -0.5); box(g, 0.66, 0.04, 0.04, m.steel, -0.3, y, 0.1); box(g, 0.04, 0.04, 0.66, m.steel, -0.6, y, -0.2); box(g, 0.04, 0.04, 0.66, m.steel, 0, y, -0.2); }
    for (const [x, z] of [[-0.6, -0.5], [0, -0.5], [-0.6, 0.1], [0, 0.1]]) box(g, 0.02, 1.6, 0.02, m.glowC, x + (x < -0.3 ? 0.035 : -0.035), 0.85, z + 0.035);     // lit along its legs
    box(g, 0.7, 0.06, 0.7, m.hazard, -0.3, 1.7, -0.2); cyl(g, 0.2, 0.2, 0.06, m.dark, -0.3, 1.82, -0.2, { rx: Math.PI / 2, seg: 14 });
    const wheel = new THREE.Group(); wheel.position.set(-0.3, 1.82, -0.2); g.add(wheel); box(wheel, 0.04, 0.38, 0.04, m.hazard, 0, 0, 0.04); g.userData.spinZ = wheel;
    box(g, 0.5, 0.42, 0.46, m.wall, -0.3, 0.21, -0.2); for (let i = 0; i < 4; i++) box(g, 0.02, 0.4, 0.48, m.trim, -0.5 + i * 0.13, 0.21, -0.2);
    box(g, 0.2, 0.12, 0.02, m.dark, -0.3, 0.3, 0.035); plane(g, 0.17, 0.09, m.logoLit, -0.3, 0.3, 0.047);
    // the covered conveyor to a hopper, and the heap under it
    box(g, 1.1, 0.12, 0.2, m.metal, 0.35, 0.62, 0.45, { rz: -0.42 }); box(g, 1.1, 0.02, 0.21, m.hazard, 0.35, 0.69, 0.45, { rz: -0.42 });
    box(g, 0.3, 0.26, 0.3, m.steel, 0.78, 0.48, 0.45); for (const [x, z] of [[0.66, 0.33], [0.9, 0.33], [0.66, 0.57], [0.9, 0.57]]) box(g, 0.03, 0.36, 0.03, m.steel, x, 0.18, z);
    add(g, new THREE.ConeGeometry(0.36, 0.34, 7), m.sandDark, 0.78, 0.17, 0.45);
    // a floodlight over the yard
    cyl(g, 0.015, 0.02, 1.1, m.steel, 0.8, 0.55, -0.75); box(g, 0.12, 0.06, 0.08, m.dark, 0.8, 1.1, -0.72); box(g, 0.1, 0.02, 0.02, m.glowY, 0.8, 1.07, -0.68);
  },
  partyhq(g, m) {   // three storeys of offices behind a portico, red banners down the front
    slab(g, m, 3, 3);
    for (let f = 0; f < 3; f++) block(g, m, 2.6, 0.75, 2.0, 0, 0.08 + f * 0.75, -0.3, m.red, 5);
    box(g, 1.4, 0.1, 0.5, m.white, 0, 1.12, 0.95); for (const x of [-0.6, -0.2, 0.2, 0.6]) cyl(g, 0.06, 0.07, 1.04, m.white, x, 0.6, 1.1, { seg: 8 });
    box(g, 0.5, 0.65, 0.05, m.dark, 0, 0.42, 0.71);
    for (const x of [-1.05, 1.05]) box(g, 0.32, 1.6, 0.02, m.red, x, 1.3, 0.72);
    plane(g, 0.6, 0.6, m.logoLit, 0, 1.85, 0.72);
    cyl(g, 0.02, 0.025, 1.0, m.metal, 0, 2.8, -0.3); flagCloth(g, m.red, 0.5, 0.3, 0, 3.15, -0.3);
  },
  palace(g, m) {   // stepped tower, wings, a spire with a star
    slab(g, m, 5, 5, m.stone);
    for (const s of [-1, 1]) block(g, m, 1.2, 1.4, 3.6, s * 1.8, 0.08, -0.2, m.gold, 4);
    block(g, m, 2.4, 1.3, 2.4, 0, 0.08, -0.4, m.gold, 5);
    block(g, m, 1.9, 1.1, 1.9, 0, 1.38, -0.4, m.gold, 4);
    block(g, m, 1.4, 1.0, 1.4, 0, 2.48, -0.4, m.gold, 3);
    block(g, m, 0.9, 0.9, 0.9, 0, 3.48, -0.4, m.gold, 2);
    cyl(g, 0.12, 0.35, 1.4, m.wall, 0, 5.08, -0.4, { seg: 8 }); cyl(g, 0.02, 0.08, 1.0, m.gold, 0, 6.28, -0.4, { seg: 8 });
    add(g, new THREE.OctahedronGeometry(0.16), m.glowR, 0, 6.85, -0.4);
    box(g, 2.0, 0.08, 0.7, m.white, 0, 1.0, 1.4); for (let i = 0; i < 6; i++) cyl(g, 0.07, 0.08, 0.92, m.white, -0.85 + i * 0.34, 0.54, 1.6, { seg: 8 });
    for (let i = 0; i < 3; i++) box(g, 2.4 - i * 0.3, 0.06, 0.3, m.white, 0, 0.03 + i * 0.06, 2.1 - i * 0.12);
    plane(g, 0.9, 0.9, m.logoLit, 0, 2.0, 0.81);
    g.userData.blink = [ball(g, 0.05, m.glowR, -1.8, 1.55, -1.9), ball(g, 0.05, m.glowR, 1.8, 1.55, -1.9)];
  },
  club(g, m) {   // a small hall with a porch and a lit sign
    slab(g, m, 2, 2);
    block(g, m, 1.6, 0.8, 1.2, 0, 0.08, -0.15, m.sec, 3);
    box(g, 1.3, 0.05, 0.4, m.prim, 0, 0.75, 0.62); for (const x of [-0.6, 0.6]) box(g, 0.04, 0.7, 0.04, m.steel, x, 0.38, 0.8);
    box(g, 0.9, 0.16, 0.04, m.dark, 0, 1.0, 0.47); box(g, 0.8, 0.09, 0.02, m.glowY, 0, 1.0, 0.5);
    for (const x of [-0.35, 0.35]) box(g, 0.25, 0.25, 0.25, m.sand, x, 0.15, 0.75);
  },
  monument(g, m) {   // (GC 0.45) the fleet's own: THE VOICE OF HEAD OFFICE, a microphone in bronze on a stepped plinth. (It was a fist at the chin on an upright forearm: another game's salute.)
    slab(g, m, 2, 2, m.stone);
    box(g, 1.5, 0.25, 1.5, m.stone, 0, 0.15, 0); box(g, 1.1, 0.5, 1.1, m.concrete, 0, 0.52, 0); box(g, 1.15, 0.05, 1.15, m.gold, 0, 0.8, 0);
    cyl(g, 0.3, 0.38, 0.12, m.bronze, 0, 0.89, 0, { seg: 12 }); cyl(g, 0.07, 0.09, 1.25, m.bronze, 0, 1.55, 0, { seg: 10 });     // a foot and a stem
    cyl(g, 0.2, 0.13, 0.5, m.bronze, 0, 2.4, 0, { seg: 12 }); cyl(g, 0.24, 0.24, 0.07, m.gold, 0, 2.68, 0, { seg: 12 });     // the body and its band
    ball(g, 0.3, m.bronze, 0, 2.95, 0); cyl(g, 0.31, 0.31, 0.04, m.gold, 0, 2.95, 0, { seg: 12 });     // the head, with a band round it
    plane(g, 0.5, 0.5, m.logo, 0, 0.55, 0.56);
  },

  factory(g, m) {   // (FOB Commander's guide, item 7) a prefab works: a long ribbed hall under a sawtooth roof of skylights, a two-storey office with its lit sign, a concrete chimney banded in hazard with its red light, a conveyor on its own posts, a fuel tank behind barriers, cyan strips and sodium lamps
    slab(g, m, 4, 3, m.asphalt);
    box(g, 2.5, 0.1, 1.9, m.trim, -0.6, 0.13, -0.4); box(g, 2.4, 0.9, 1.8, m.wall, -0.6, 0.63, -0.4); box(g, 2.46, 0.06, 1.86, m.prim, -0.6, 1.11, -0.4);
    for (let i = 0; i < 15; i++) box(g, 0.022, 0.86, 0.02, m.trim, -1.75 + i * 0.165, 0.63, 0.505);
    for (let i = 0; i < 4; i++) { const x0 = -1.8 + i * 0.6; box(g, Math.hypot(0.6, 0.26), 0.03, 1.8, m.dark, x0 + 0.3, 1.27, -0.4, { rz: Math.atan2(0.26, 0.6) }); box(g, 0.02, 0.26, 1.78, m.window, x0 + 0.59, 1.27, -0.4); }
    box(g, 0.9, 0.7, 0.02, m.dark, -1.1, 0.53, 0.51); for (let i = 0; i < 8; i++) box(g, 0.9, 0.012, 0.03, m.steel, -1.1, 0.24 + i * 0.08, 0.515); for (const s of [-1, 1]) box(g, 0.045, 0.74, 0.035, m.hazard, -1.1 + s * 0.47, 0.55, 0.515);
    box(g, 2.3, 0.02, 0.02, m.glowC, -0.6, 1.0, 0.515);
    box(g, 1.1, 0.6, 1.1, m.wall, 1.3, 0.38, -0.45); box(g, 1.0, 0.55, 1.0, m.white, 1.3, 0.955, -0.5); box(g, 1.14, 0.05, 1.14, m.prim, 1.3, 0.68, -0.45); box(g, 1.04, 0.05, 1.04, m.prim, 1.3, 1.25, -0.5);
    box(g, 0.8, 0.14, 0.012, m.window, 1.3, 0.45, 0.106); box(g, 0.8, 0.14, 0.012, m.window, 1.3, 1.0, 0.006); box(g, 1.0, 0.015, 0.015, m.glowC, 1.3, 0.62, 0.11);
    for (const x of [1.0, 1.6]) box(g, 0.03, 0.1, 0.03, m.steel, x, 1.32, -0.1); box(g, 0.8, 0.28, 0.05, m.dark, 1.3, 1.5, -0.1); plane(g, 0.72, 0.22, m.logoLit, 1.3, 1.5, -0.073);
    cyl(g, 0.13, 0.18, 2.4, m.concrete, 1.6, 1.28, -1.2, { seg: 12 }); for (const [y, r] of [[2.0, 0.148], [2.25, 0.142]]) cyl(g, r, r, 0.09, m.hazard, 1.6, y, -1.2, { seg: 12 }); cyl(g, 0.135, 0.135, 0.06, m.dark, 1.6, 2.45, -1.2, { seg: 12 });
    box(g, 1.6, 0.06, 0.3, m.steel, 0.3, 0.55, 0.9, { rz: 0.15 }); for (const [x, top] of [[-0.4, 0.44], [0.3, 0.52], [0.95, 0.62]]) box(g, 0.05, top, 0.05, m.steel, x, top / 2, 0.9);
    for (let i = 0; i < 4; i++) { const x = -0.3 + i * 0.38; box(g, 0.22, 0.18, 0.22, m.crate, x, 0.67 + (x - 0.3) * Math.tan(0.15), 0.9, { rz: 0.15 }); }     // (riding on the belt)
    cyl(g, 0.35, 0.35, 0.7, m.white, -1.55, 0.43, 1.0, { seg: 14 }); cyl(g, 0.355, 0.355, 0.1, m.prim, -1.55, 0.6, 1.0, { seg: 14 }); cyl(g, 0.355, 0.355, 0.05, m.hazard, -1.55, 0.2, 1.0, { seg: 14 });
    box(g, 0.04, 0.04, 0.2, m.steel, -1.55, 0.3, 0.57); barriers(g, m, -1.55, 1.42, 0.7);
    for (const x of [-1.8, 0.5]) { box(g, 0.03, 0.03, 0.12, m.steel, x, 0.98, 0.56); box(g, 0.1, 0.05, 0.07, m.dark, x, 0.96, 0.63); box(g, 0.08, 0.015, 0.02, m.glowY, x, 0.935, 0.65); }
    g.userData.blink = [ball(g, 0.05, m.glowR, 1.6, 2.55, -1.2)];
  },
  substation(g, m) {   // (FOB Commander's guide, item 7: the utilities) two transformers with their fins and bushings, a control cabinet with a cyan status light, a pole with its crossarm and cables down, an open steel fence with a high-voltage placard
    box(g, 0.94, 0.05, 0.94, m.concrete, 0, 0.025, 0, { cast: false });
    for (const x of [-0.18, 0.18]) { box(g, 0.24, 0.3, 0.2, m.metal, x, 0.2, -0.12); for (let i = 0; i < 4; i++) box(g, 0.012, 0.24, 0.24, m.dark, x - 0.09 + i * 0.06, 0.19, -0.12); box(g, 0.25, 0.02, 0.21, m.prim, x, 0.36, -0.12); for (const dx of [-0.06, 0.06]) cyl(g, 0.02, 0.025, 0.12, m.white, x + dx, 0.43, -0.12, { seg: 6 }); }
    box(g, 0.14, 0.26, 0.1, m.dark, -0.28, 0.18, 0.25); box(g, 0.06, 0.015, 0.006, m.glowC, -0.28, 0.27, 0.303);
    cyl(g, 0.03, 0.035, 1.3, m.steel, 0.3, 0.7, 0.25, { seg: 6 }); box(g, 0.4, 0.03, 0.03, m.steel, 0.3, 1.2, 0.25); for (const x of [-0.15, 0, 0.15]) cyl(g, 0.02, 0.02, 0.06, m.white, 0.3 + x, 1.24, 0.25, { seg: 6 });
    cable(g, m.rubber, [0.15, 1.22, 0.25], [0.12, 0.48, -0.12], 0.008); cable(g, m.rubber, [0.45, 1.22, 0.25], [0.24, 0.48, -0.12], 0.008);
    for (const s of [-1, 1]) for (const t of [-0.44, 0, 0.44]) { box(g, 0.025, 0.4, 0.025, m.steel, s * 0.44, 0.22, t); box(g, 0.025, 0.4, 0.025, m.steel, t, 0.22, s * 0.44); }
    for (const y of [0.12, 0.41]) for (const s of [-1, 1]) { box(g, 0.9, 0.015, 0.015, m.steel, 0, y, s * 0.44); box(g, 0.015, 0.015, 0.9, m.steel, s * 0.44, y, 0); }
    box(g, 0.2, 0.12, 0.012, m.hazard, -0.1, 0.35, 0.452);     // (the placard on the fence's top rail and post)
  },
  well(g, m) {   // (FOB Commander's guide, item 7: the utilities) the borehole head with its valve under a tripod hoist, a pump hut with its status light, a pipe between, the chlorine drum, hazard bollards
    box(g, 0.8, 0.05, 0.8, m.concrete, 0, 0.025, 0, { cast: false });
    cyl(g, 0.1, 0.12, 0.22, m.steel, -0.15, 0.16, -0.1, { seg: 10 }); cyl(g, 0.105, 0.105, 0.03, m.hazard, -0.15, 0.24, -0.1, { seg: 10 }); cyl(g, 0.05, 0.05, 0.012, m.dark, -0.15, 0.17, 0.026, { rx: Math.PI / 2, seg: 10 });
    for (const a of [0.5, 2.594, 4.689]) cable(g, m.steel, [-0.15 + Math.cos(a) * 0.3, 0.05, -0.1 + Math.sin(a) * 0.3], [-0.15, 0.76, -0.1], 0.013);
    box(g, 0.07, 0.08, 0.05, m.dark, -0.15, 0.72, -0.1); cable(g, m.steel, [-0.15, 0.68, -0.1], [-0.15, 0.27, -0.1], 0.004);
    box(g, 0.3, 0.26, 0.24, m.wall, 0.2, 0.18, -0.1); box(g, 0.32, 0.03, 0.26, m.prim, 0.2, 0.325, -0.1); box(g, 0.08, 0.16, 0.006, m.dark, 0.28, 0.13, 0.023); box(g, 0.1, 0.015, 0.006, m.glowC, 0.14, 0.26, 0.023);
    box(g, 0.2, 0.03, 0.03, m.steel, -0.02, 0.12, -0.1);
    cyl(g, 0.08, 0.08, 0.24, m.panel, 0.22, 0.17, 0.25, { seg: 10 }); cyl(g, 0.082, 0.082, 0.02, m.hazard, 0.22, 0.24, 0.25, { seg: 10 });
    for (const x of [-0.3, 0.0]) cyl(g, 0.025, 0.025, 0.2, m.hazard, x, 0.15, 0.32, { seg: 8 });
  },
  tower(g, m) {   // (FOB Commander's guide, item 7: the utilities) the water tank on braced legs over concrete footings, hazard at their feet, a railed platform round its base, the livery's band and the crest lit on it, a ladder, the riser, a red light on its roof
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(g, 0.1, 0.08, 0.1, m.concrete, sx * 0.28, 0.04, sz * 0.28); box(g, 0.05, 1.52, 0.05, m.steel, sx * 0.28, 0.84, sz * 0.28); box(g, 0.056, 0.2, 0.056, m.hazard, sx * 0.28, 0.2, sz * 0.28); }
    const th = Math.atan2(0.56, 0.75);
    for (const s of [-1, 1]) { for (const y of [0.85, 1.58]) { box(g, 0.56, 0.025, 0.025, m.steel, 0, y, s * 0.28); box(g, 0.025, 0.025, 0.56, m.steel, s * 0.28, y, 0); }
      for (const [y, d] of [[0.47, 1], [1.22, -1]]) { box(g, 0.016, 0.935, 0.016, m.steel, 0, y, s * 0.28, { rz: d * th }); box(g, 0.016, 0.935, 0.016, m.steel, s * 0.28, y, 0, { rx: d * th }); } }
    cyl(g, 0.04, 0.04, 1.52, m.steel, 0, 0.84, 0, { seg: 8 });
    cyl(g, 0.54, 0.54, 0.03, m.dark, 0, 1.615, 0, { seg: 20 }); add(g, new THREE.TorusGeometry(0.52, 0.01, 4, 28), m.hazard, 0, 1.76, 0, { rx: Math.PI / 2 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(g, 0.015, 0.15, 0.015, m.steel, Math.cos(a) * 0.52, 1.69, Math.sin(a) * 0.52); }
    cyl(g, 0.4, 0.4, 0.5, m.white, 0, 1.88, 0, { seg: 18 }); cyl(g, 0.405, 0.405, 0.07, m.prim, 0, 1.75, 0, { seg: 18 }); cyl(g, 0.05, 0.42, 0.14, m.metal, 0, 2.2, 0, { seg: 18 });
    plane(g, 0.28, 0.28, m.logoLit, 0, 1.94, 0.402);
    for (let i = 0; i < 8; i++) box(g, 0.12, 0.012, 0.012, m.steel, 0.3, 0.2 + i * 0.18, 0.32); for (const dx of [-0.06, 0.06]) box(g, 0.012, 1.45, 0.012, m.steel, 0.3 + dx, 0.85, 0.32);
    cyl(g, 0.008, 0.008, 0.2, m.steel, 0, 2.36, 0, { seg: 5 }); g.userData.blink = [ball(g, 0.035, m.glowR, 0, 2.47, 0)];
  },
  rowpu(g, m) {   // (FOB Commander's guide, item 7: the utilities) the purification container with its screen and a cyan strip, filter columns banded on a skid under their manifold, the clean-water bladder in a curb, hoses, a sodium lamp
    slab(g, m, 2, 2, m.gravel || m.concrete);
    container(g, m, -0.15, -0.45, 0, m.box1, 0.08, 1.3); box(g, 0.24, 0.14, 0.012, m.dark, 0.2, 0.36, -0.217); plane(g, 0.2, 0.1, m.logoLit, 0.2, 0.36, -0.21); box(g, 1.2, 0.015, 0.01, m.glowC, -0.15, 0.53, -0.217);
    box(g, 0.8, 0.05, 0.25, m.steel, -0.3, 0.105, 0.1);
    for (let i = 0; i < 3; i++) { cyl(g, 0.08, 0.08, 0.5, m.white, -0.55 + i * 0.25, 0.38, 0.1, { seg: 10 }); cyl(g, 0.082, 0.082, 0.04, m.hazard, -0.55 + i * 0.25, 0.22, 0.1, { seg: 10 }); }
    box(g, 0.6, 0.03, 0.03, m.steel, -0.3, 0.64, 0.1); box(g, 0.03, 0.03, 0.3, m.steel, -0.05, 0.64, -0.06);
    for (const [x0, z0, x1, z1] of [[0.0, 0.05, 0.92, 0.1], [0.0, 0.82, 0.92, 0.87], [0.0, 0.05, 0.05, 0.87], [0.87, 0.05, 0.92, 0.87]]) box(g, x1 - x0, 0.07, z1 - z0, m.concrete, (x0 + x1) / 2, 0.115, (z0 + z1) / 2);
    const bl = cyl(g, 0.38, 0.4, 0.14, m.panel, 0.46, 0.15, 0.46, { seg: 16 }); bl.scale.z = 0.85;
    cable(g, m.rubber, [-0.05, 0.13, 0.2], [0.2, 0.18, 0.4], 0.015); cable(g, m.rubber, [0.6, 0.16, 0.25], [0.85, 0.12, -0.6], 0.015);
    cyl(g, 0.015, 0.02, 1.2, m.steel, -0.88, 0.68, 0.85); box(g, 0.12, 0.06, 0.08, m.dark, -0.84, 1.28, 0.81); box(g, 0.1, 0.02, 0.02, m.glowY, -0.82, 1.25, 0.77);
  },
  lagoon(g, m) {   // (FOB Commander's guide, item 7: the utilities) a lined pit in its berm, the liner's dark lip, two aerators turning the water, a pump hut on the corner with its status light, hazard tape on posts along the front, a warning sign
    for (const [x, z, w, d] of [[0, -0.88, 2.9, 0.2], [0, 0.88, 2.9, 0.2], [-1.38, 0, 0.2, 1.6], [1.38, 0, 0.2, 1.6]]) box(g, w, 0.2, d, m.sandDark, x, 0.1, z);
    for (const [x, z, w, d] of [[0, -0.77, 2.56, 0.03], [0, 0.77, 2.56, 0.03], [-1.27, 0, 0.03, 1.56], [1.27, 0, 0.03, 1.56]]) box(g, w, 0.02, d, m.dark, x, 0.205, z);
    box(g, 2.55, 0.03, 1.55, m.lagoonW || m.dark, 0, 0.06, 0, { cast: false });
    for (const x of [-0.55, 0.45]) { cyl(g, 0.13, 0.13, 0.04, m.white, x, 0.09, 0, { seg: 12 }); box(g, 0.07, 0.07, 0.07, m.dark, x, 0.145, 0); }
    box(g, 0.3, 0.24, 0.24, m.wall, 1.2, 0.32, -0.82); box(g, 0.32, 0.03, 0.26, m.prim, 1.2, 0.455, -0.82); box(g, 0.1, 0.015, 0.006, m.glowC, 1.2, 0.38, -0.697);
    for (let i = 0; i < 5; i++) box(g, 0.02, 0.24, 0.02, m.steel, -1.2 + i * 0.55, 0.32, 0.88); box(g, 2.22, 0.015, 0.006, m.hazard, -0.1, 0.4, 0.888);
    box(g, 0.03, 0.4, 0.03, m.steel, 1.2, 0.4, 0.88); box(g, 0.3, 0.18, 0.02, m.hazard, 1.2, 0.58, 0.88);
  },
  treatment(g, m) {   // (FOB Commander's guide, item 7: the utilities) two clarifiers with their bridges and drives, an aeration basin with its walkway, the blowers, a ribbed control block with its window, screen, sign and cyan strip, a pipe between, a sodium lamp
    slab(g, m, 3, 3);
    for (const x of [-0.7, 0.7]) { cyl(g, 0.55, 0.55, 0.32, m.concrete, x, 0.16, -0.65, { seg: 20 }); cyl(g, 0.48, 0.48, 0.02, m.water, x, 0.31, -0.65, { seg: 20, cast: false });
      box(g, 1.0, 0.04, 0.08, m.steel, x, 0.36, -0.65); for (const dz of [-0.04, 0.04]) box(g, 1.0, 0.012, 0.012, m.hazard, x, 0.44, -0.65 + dz); for (const dx of [-0.45, 0, 0.45]) for (const dz of [-0.04, 0.04]) box(g, 0.012, 0.08, 0.012, m.steel, x + dx, 0.4, -0.65 + dz);
      cyl(g, 0.08, 0.08, 0.12, m.dark, x, 0.44, -0.65, { seg: 10 }); }
    box(g, 1.3, 0.25, 0.7, m.concrete, -0.55, 0.205, 0.65); box(g, 1.2, 0.02, 0.6, m.lagoonW || m.water, -0.55, 0.33, 0.65, { cast: false });
    box(g, 0.08, 0.03, 0.7, m.steel, -0.55, 0.345, 0.65); for (const dx of [-0.04, 0.04]) box(g, 0.012, 0.012, 0.7, m.hazard, -0.55 + dx, 0.42, 0.65);
    box(g, 0.04, 0.04, 0.4, m.steel, -0.6, 0.3, 0.1);
    box(g, 0.18, 0.2, 0.3, m.metal, 0.2, 0.18, 0.62); cyl(g, 0.05, 0.05, 0.15, m.dark, 0.2, 0.35, 0.62, { seg: 8 });
    box(g, 0.9, 0.6, 0.7, m.wall, 0.75, 0.38, 0.65); for (let i = 0; i < 6; i++) box(g, 0.022, 0.56, 0.02, m.trim, 0.36 + i * 0.156, 0.38, 1.005);
    box(g, 0.94, 0.05, 0.74, m.prim, 0.75, 0.705, 0.65); box(g, 0.92, 0.03, 0.72, m.dark, 0.75, 0.745, 0.65);
    box(g, 0.5, 0.14, 0.012, m.window, 0.65, 0.48, 1.006); box(g, 0.14, 0.36, 0.012, m.dark, 1.05, 0.26, 1.006); box(g, 0.86, 0.015, 0.012, m.glowC, 0.75, 0.66, 1.008);
    for (const x of [0.55, 0.95]) box(g, 0.03, 0.08, 0.03, m.steel, x, 0.8, 0.9); box(g, 0.5, 0.18, 0.04, m.dark, 0.75, 0.93, 0.9); plane(g, 0.45, 0.14, m.logoLit, 0.75, 0.93, 0.921);
    cyl(g, 0.015, 0.02, 1.3, m.steel, 1.4, 0.73, 0.05); box(g, 0.12, 0.06, 0.08, m.dark, 1.36, 1.38, 0.09); box(g, 0.1, 0.02, 0.02, m.glowY, 1.34, 1.35, 0.13);
  },
  fuelfarm(g, m) {   // (FOB Commander's guide, item 7: the utilities) fuel bladders in their berms, a manifold on posts with hoses to each, a ribbed pump house with its door, screen and cyan strip, a fill stand behind bollards, a no-flames placard, a sodium lamp
    slab(g, m, 3, 3, m.gravel || m.concrete);
    for (const [x, z, w, d] of [[0, -1.35, 2.8, 0.18], [-1.35, 0, 0.18, 2.8], [1.35, -0.3, 0.18, 2.2]]) box(g, w, 0.22, d, m.sandDark, x, 0.11, z);
    for (const [x, z] of [[-0.6, -0.65], [0.6, -0.65], [-0.6, 0.45]]) { const b = cyl(g, 0.48, 0.52, 0.2, m.rubber, x, 0.11, z, { seg: 16 }); b.scale.z = 0.7; cyl(g, 0.04, 0.04, 0.05, m.dark, x + 0.3, 0.23, z, { seg: 8 }); }
    box(g, 0.05, 0.05, 1.3, m.steel, 0, 0.2, -0.2); for (const z of [-0.75, -0.2, 0.35]) box(g, 0.03, 0.12, 0.03, m.steel, 0, 0.12, z);     // (the manifold, in the gap between the bladders)
    cable(g, m.rubber, [0, 0.2, -0.65], [-0.3, 0.23, -0.65], 0.012); cable(g, m.rubber, [0, 0.2, -0.6], [0.9, 0.23, -0.65], 0.012); cable(g, m.rubber, [0, 0.2, 0.35], [-0.3, 0.23, 0.45], 0.012);
    box(g, 0.6, 0.45, 0.5, m.wall, 0.65, 0.305, 0.6); for (let i = 0; i < 4; i++) box(g, 0.022, 0.42, 0.02, m.trim, 0.41 + i * 0.16, 0.305, 0.855);
    box(g, 0.64, 0.05, 0.54, m.prim, 0.65, 0.555, 0.6); box(g, 0.62, 0.03, 0.52, m.dark, 0.65, 0.595, 0.6);
    box(g, 0.16, 0.34, 0.012, m.dark, 0.5, 0.25, 0.856); for (const dx of [-0.09, 0.09]) box(g, 0.025, 0.36, 0.02, m.hazard, 0.5 + dx, 0.26, 0.858);
    box(g, 0.16, 0.1, 0.012, m.dark, 0.78, 0.36, 0.856); plane(g, 0.14, 0.08, m.logoLit, 0.78, 0.36, 0.863); box(g, 0.56, 0.015, 0.012, m.glowC, 0.65, 0.5, 0.858);
    box(g, 0.3, 0.3, 0.15, m.prim, -0.5, 0.23, 1.15); cyl(g, 0.06, 0.06, 0.16, m.rubber, -0.5, 0.3, 1.24, { rx: Math.PI / 2, seg: 10 }); for (const x of [-0.8, -0.2]) cyl(g, 0.03, 0.03, 0.22, m.hazard, x, 0.19, 1.35, { seg: 8 });
    box(g, 0.24, 0.1, 0.012, m.hazard, -0.3, 0.17, -1.255);
    cyl(g, 0.015, 0.02, 1.3, m.steel, 1.38, 0.73, 1.3); box(g, 0.12, 0.06, 0.08, m.dark, 1.34, 1.38, 1.26); box(g, 0.1, 0.02, 0.02, m.glowY, 1.32, 1.35, 1.22);
  },
  yard(g, m) {   // (FOB Commander's guide, item 7: what every base has) the engineers' yard: a ribbed vehicle shed with a roll door under hazard and a cyan strip, a lit sign on its roof; a bulldozer, barrier baskets ready, steel beams on dunnage, a cable drum, plywood, a sodium lamp
    slab(g, m, 3, 2, m.asphalt);
    box(g, 1.52, 0.1, 1.32, m.trim, -0.65, 0.13, -0.25); for (const x of [-1.37, 0.07]) for (const z of [-0.87, 0.37]) box(g, 0.08, 0.1, 0.08, m.hazard, x, 0.13, z);
    box(g, 1.44, 0.8, 1.24, m.wall, -0.65, 0.58, -0.25); for (let i = 0; i < 9; i++) box(g, 0.022, 0.76, 0.02, m.trim, -1.33 + i * 0.17, 0.58, 0.375);
    box(g, 1.5, 0.07, 1.3, m.prim, -0.65, 1.015, -0.25); box(g, 1.48, 0.03, 1.28, m.dark, -0.65, 1.065, -0.25);
    box(g, 0.9, 0.62, 0.02, m.dark, -0.65, 0.5, 0.385); for (let i = 0; i < 7; i++) box(g, 0.9, 0.012, 0.03, m.steel, -0.65, 0.24 + i * 0.08, 0.39);
    for (const s of [-1, 1]) box(g, 0.045, 0.66, 0.035, m.hazard, -0.65 + s * 0.47, 0.51, 0.39); box(g, 1.3, 0.02, 0.02, m.glowC, -0.65, 0.88, 0.39);
    for (const x of [-0.9, -0.4]) box(g, 0.03, 0.1, 0.03, m.steel, x, 1.12, 0.3); box(g, 0.66, 0.2, 0.04, m.dark, -0.65, 1.26, 0.3); plane(g, 0.6, 0.15, m.logoLit, -0.65, 1.26, 0.321);
    hesco(g, m, 0.95, -0.7, 3); dozer(g, m, 0.75, 0.45, -0.3);
    for (const x of [0.35, 0.95]) box(g, 0.06, 0.05, 0.34, m.ply, x, 0.105, -0.25); for (const z of [-0.36, -0.25, -0.14]) { box(g, 0.9, 0.06, 0.02, m.steel, 0.65, 0.16, z); box(g, 0.9, 0.012, 0.06, m.steel, 0.65, 0.134, z); box(g, 0.9, 0.012, 0.06, m.steel, 0.65, 0.186, z); }
    for (const z of [0.0, 0.2]) cyl(g, 0.16, 0.16, 0.03, m.ply, 1.3, 0.24, z, { rx: Math.PI / 2, seg: 16 }); cyl(g, 0.09, 0.09, 0.2, m.rubber, 1.3, 0.24, 0.1, { rx: Math.PI / 2, seg: 12 });
    for (let i = 0; i < 3; i++) box(g, 0.5, 0.05, 0.34, m.ply, 0.3, 0.105 + i * 0.05, 0.76, { ry: 0.05 * i });
    cyl(g, 0.015, 0.02, 1.3, m.steel, 1.42, 0.73, -0.9); box(g, 0.12, 0.06, 0.08, m.dark, 1.38, 1.38, -0.86); box(g, 0.1, 0.02, 0.02, m.glowY, 1.36, 1.35, -0.82);
  },
  batch(g, m) {   // (FOB Commander's guide, item 7: what every base has) a concrete batch plant: two cement silos on braced legs, banded, a ladder and a catwalk; the aggregate hopper on its frame; a conveyor up to it from the gravel heap on its own posts; the mixer drum on its cradle; a control cabin with a lit strip; a sodium lamp
    slab(g, m, 3, 2, m.gravel || m.asphalt);
    for (const x of [-1.0, -0.5]) {
      cyl(g, 0.2, 0.2, 0.9, m.white, x, 1.0, -0.5); cyl(g, 0.2, 0.03, 0.22, m.steel, x, 0.44, -0.5);
      cyl(g, 0.205, 0.205, 0.06, m.prim, x, 1.3, -0.5); cyl(g, 0.205, 0.205, 0.04, m.hazard, x, 0.6, -0.5);
      for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) box(g, 0.035, 0.5, 0.035, m.steel, x + dx, 0.33, -0.5 + dz);
      for (const dz of [-0.15, 0.15]) box(g, 0.3, 0.02, 0.02, m.steel, x, 0.3, -0.5 + dz); for (const dx of [-0.15, 0.15]) box(g, 0.02, 0.02, 0.3, m.steel, x + dx, 0.3, -0.5);
    }
    for (let y = 0.6; y < 1.42; y += 0.1) box(g, 0.1, 0.012, 0.012, m.steel, -1.0, y, -0.29); for (const dx of [-0.05, 0.05]) box(g, 0.012, 0.85, 0.012, m.steel, -1.0 + dx, 1.0, -0.29);
    box(g, 0.7, 0.025, 0.12, m.steel, -0.75, 1.46, -0.5);
    box(g, 0.6, 0.3, 0.5, m.prim, 0.3, 0.85, -0.45); box(g, 0.62, 0.03, 0.52, m.hazard, 0.3, 0.735, -0.45);
    cyl(g, 0.3, 0.1, 0.2, m.steel, 0.3, 0.6, -0.45, { seg: 4, ry: Math.PI / 4 });
    for (const dx of [-0.26, 0.26]) for (const dz of [-0.21, 0.21]) box(g, 0.04, 0.62, 0.04, m.steel, 0.3 + dx, 0.39, -0.45 + dz);
    { const a = [1.1, 0.24], b = [0.5, 1.02], L = Math.hypot(b[0] - a[0], b[1] - a[1]), th = Math.atan2(b[1] - a[1], b[0] - a[0]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;     // (the conveyor, from the heap up over the hopper)
      box(g, L, 0.04, 0.16, m.dark, mx, my, -0.45, { rz: th }); for (const s of [-1, 1]) box(g, L, 0.06, 0.02, m.steel, mx, my, -0.45 + s * 0.09, { rz: th });
      for (const x of [0.95, 0.72]) { const y = a[1] + (a[0] - x) / (a[0] - b[0]) * (b[1] - a[1]) - 0.02; box(g, 0.035, y - 0.08, 0.035, m.steel, x, (y + 0.08) / 2, -0.45); } }
    add(g, new THREE.ConeGeometry(0.3, 0.34, 9), m.gravel || m.stone, 1.15, 0.17, -0.45);
    cyl(g, 0.2, 0.14, 0.5, m.steel, -0.3, 0.4, 0.45, { rz: Math.PI / 2 - 0.25 }); cyl(g, 0.205, 0.205, 0.04, m.hazard, -0.4, 0.42, 0.45, { rz: Math.PI / 2 - 0.25 });
    for (const x of [-0.5, -0.12]) box(g, 0.05, 0.16, 0.3, m.dark, x, 0.16, 0.45); box(g, 0.25, 0.03, 0.08, m.steel, 0.02, 0.3, 0.45, { rz: -0.4 });
    box(g, 0.5, 0.42, 0.4, m.wall, 0.8, 0.29, 0.5); box(g, 0.54, 0.05, 0.44, m.prim, 0.8, 0.525, 0.5); box(g, 0.52, 0.02, 0.42, m.dark, 0.8, 0.56, 0.5);
    box(g, 0.3, 0.1, 0.012, m.window, 0.74, 0.36, 0.706); box(g, 0.12, 0.3, 0.012, m.dark, 0.98, 0.23, 0.706); box(g, 0.5, 0.015, 0.012, m.glowC, 0.8, 0.48, 0.708);
    cyl(g, 0.015, 0.02, 1.3, m.steel, 1.42, 0.73, 0.9); box(g, 0.12, 0.06, 0.08, m.dark, 1.38, 1.38, 0.86); box(g, 0.1, 0.02, 0.02, m.glowY, 1.36, 1.35, 0.82);
  },
  memorial(g, m) {
    box(g, 2.8, 0.08, 0.9, m.white, 0, 0.04, 0.05, { cast: false });
    box(g, 2.7, 0.8, 0.22, m.stone, 0, 0.48, -0.25); box(g, 2.78, 0.06, 0.28, m.dark, 0, 0.9, -0.25);
    plane(g, 0.3, 0.3, m.logo, 0, 0.62, -0.135);
    for (const s of [-1, 1]) { box(g, 0.16, 0.95, 0.3, m.dark, s * 1.38, 0.5, -0.25); box(g, 0.5, 0.5, 0.2, m.stone, s * 1.1, 0.33, 0.28, { ry: -s * 0.5 }); }
    cyl(g, 0.16, 0.1, 0.12, m.dark, 0, 0.14, 0.3, { seg: 10 }); ball(g, 0.07, m.glowY, 0, 0.24, 0.3, { seg: 8 });   // the eternal flame
    const pl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.05, 0.01), m.gold, 64); pl.count = 0;
    for (let i = 0; i < 64; i++) { const r = Math.floor(i / 16), c = i % 16, mx = new THREE.Matrix4(); mx.setPosition(c < 8 ? -1.2 + c * 0.135 : 0.255 + (c - 8) * 0.135, 0.74 - r * 0.1, -0.132); pl.setMatrixAt(i, mx); }
    g.add(pl); g.userData.plaques = pl;
    add(g, new THREE.TorusGeometry(0.1, 0.03, 6, 14), m.green, 0, 0.3, -0.12);
  },
  statue(g, m) {
    box(g, 1.7, 0.2, 1.7, m.concrete, 0, 0.1, 0); box(g, 1.1, 0.7, 1.1, m.white, 0, 0.55, 0);
    plane(g, 0.5, 0.5, m.logo, 0, 0.55, 0.56); box(g, 1.2, 0.06, 1.2, m.concrete, 0, 0.93, 0);
    // (GC 0.43) THE FLEET'S OWN STATUE: the Employee of the Quarter, in bronze, holding the award up for the cameras. (It was a
    // caped figure at the salute, which belonged to another game.)
    const f = new THREE.Group(); f.position.set(0, 0.96, 0); f.scale.setScalar(2.1); g.add(f);
    box(f, 0.07, 0.22, 0.08, m.bronze, -0.05, 0.11, 0); box(f, 0.07, 0.22, 0.08, m.bronze, 0.05, 0.11, 0);
    box(f, 0.2, 0.24, 0.12, m.bronze, 0, 0.34, 0); ball(f, 0.06, m.bronze, 0, 0.52, 0); box(f, 0.13, 0.03, 0.15, m.bronze, 0, 0.575, 0.01);     // (a cap with a peak)
    box(f, 0.05, 0.2, 0.05, m.bronze, -0.13, 0.34, 0.01, { rz: -0.12 });   // left arm at its side, a folder under it
    box(f, 0.03, 0.12, 0.09, m.bronze, -0.165, 0.3, 0.01);
    box(f, 0.05, 0.22, 0.05, m.bronze, 0.14, 0.55, 0, { rz: 0.16 });   // right arm straight up
    cyl(f, 0.012, 0.012, 0.06, m.gold, 0.16, 0.69, 0, { seg: 6 }); add(f, new THREE.OctahedronGeometry(0.05), m.gold, 0.16, 0.76, 0);     // the award: a gilded star on its stem
  },
};

// ---------------------------------------------------------------- pictures for the tool cards: small dioramas the build
// bar photographs the same way it photographs buildings, so roads, zones and earthworks get a picture, not an icon
const TM = {}, tm = (c, o = {}) => TM[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, ...o });
const tile = (g, c, w = 3, d = 3) => box(g, w, 0.16, d, tm(c), 0, -0.08, 0, { cast: false });
const ZPIC = { life: ['barracks', '#4fb4ff'], logi: ['depot', '#f0c84a'], comm: ['club', '#59e08a'], train: ['range', '#ff9a3a'], ops: ['patrol', '#c98bff'], ind: ['factory', '#c8705a'] };
Object.assign(MAKE, {
  t_road1(g) { tile(g, '#8f8358'); box(g, 3, 0.03, 0.9, tm('#7a6346'), 0, 0.015, 0, { cast: false }); for (const z of [-0.22, 0.22]) box(g, 3, 0.012, 0.14, tm('#5d4a33'), 0, 0.036, z, { cast: false });
    for (const [x, z, r] of [[-1.1, 0.75, 0.09], [0.4, -0.8, 0.07], [1.1, 0.9, 0.06], [-0.5, -1.05, 0.05]]) ball(g, r, tm('#7b766a'), x, r * 0.5, z); for (const [x, z] of [[0.9, -1.1], [-1.2, -0.7], [0.2, 1.15]]) ball(g, 0.13, tm('#59703a'), x, 0.08, z); },
  t_road2(g, m) { tile(g, '#6f8148'); box(g, 3, 0.04, 1.7, tm('#3e3f3c'), 0, 0.02, 0, { cast: false }); for (const z of [-0.78, 0.78]) box(g, 3, 0.07, 0.16, tm('#a7a69c'), 0, 0.035, z);
    for (let x = -1.2; x <= 1.21; x += 0.6) box(g, 0.32, 0.01, 0.05, tm('#d8c35a'), x, 0.046, 0, { cast: false });
    cyl(g, 0.025, 0.03, 0.9, m.dark, 0.6, 0.45, -0.95); box(g, 0.3, 0.03, 0.05, m.dark, 0.6, 0.9, -0.82); ball(g, 0.06, m.glowY, 0.6, 0.87, -0.68); },
  t_path(g, m) { tile(g, '#6f8148'); box(g, 3, 0.03, 0.6, tm('#b3b1a6'), 0, 0.015, 0, { cast: false }); for (let x = -1.2; x <= 1.21; x += 0.4) box(g, 0.02, 0.01, 0.6, tm('#8f8d83'), x, 0.034, 0, { cast: false });
    for (const x of [-0.9, 0.9]) { cyl(g, 0.03, 0.035, 0.3, m.dark, x, 0.15, 0.42); ball(g, 0.045, m.glowY, x, 0.32, 0.42); } for (const [x, z] of [[-0.4, -0.9], [0.7, -1.0], [-1.1, 1.0], [0.2, 1.05]]) ball(g, 0.16, tm('#4f6b34'), x, 0.1, z); },
  t_bridge(g, m) { box(g, 3, 0.06, 3, tm('#2a6d8f', { roughness: 0.15, metalness: 0.4 }), 0, -0.5, 0, { cast: false }); for (const x of [-1.25, 1.25]) box(g, 0.5, 0.56, 3, tm('#7d7556'), x, -0.28, 0);
    box(g, 3, 0.08, 1.1, tm('#3e3f3c'), 0, 0.04, 0); for (const z of [-0.52, 0.52]) { box(g, 3, 0.05, 0.06, tm('#c9c7bc'), 0, 0.26, z); for (let x = -1.3; x <= 1.31; x += 0.52) box(g, 0.05, 0.22, 0.05, tm('#c9c7bc'), x, 0.15, z); }
    for (const x of [-0.45, 0.45]) box(g, 0.22, 0.52, 0.8, m.concrete, x, -0.24, 0); for (let x = -1.2; x <= 1.21; x += 0.6) box(g, 0.3, 0.01, 0.05, tm('#d8c35a'), x, 0.086, 0, { cast: false }); },
  t_wall(g, m) { tile(g, '#8f8358'); box(g, 2.8, 0.7, 0.2, m.concrete, 0, 0.35, 0); for (const x of [-1.4, 0, 1.4]) box(g, 0.28, 0.85, 0.3, m.stone, x, 0.425, 0);
    for (let x = -1.25; x <= 1.26; x += 0.25) box(g, 0.02, 0.14, 0.02, m.metal, x, 0.77, 0); box(g, 2.8, 0.015, 0.02, m.metal, 0, 0.83, 0); ball(g, 0.05, m.glowR, 0, 0.9, 0); },
  // (GC 0.89) the walls' cards show the shared models once they have come; till then, a sketch
  t_fence(g, m) { if (wallPic(g, 'prop_cover1', 0.9 / 1.53)) return; tile(g, '#8f8358'); for (let x = -1.2; x <= 1.21; x += 0.6) box(g, 0.06, 0.75, 0.06, m.steel, x, 0.375, 0); box(g, 2.6, 0.03, 0.03, m.steel, 0, 0.74, 0); box(g, 2.5, 0.62, 0.015, tm('#9aa09c', { transparent: true, opacity: 0.55 }), 0, 0.38, 0, { cast: false }); },     // (GC 0.89)
  t_cwall(g, m) { if (wallPic(g, 'prop_cover2', 1.45 / 1.5)) return; tile(g, '#8f8358'); box(g, 2.8, 0.14, 0.7, tm('#9b9a90'), 0, 0.07, 0); box(g, 2.8, 1.3, 0.22, tm('#9b9a90'), 0, 0.79, 0); for (let x = -1.05; x <= 1.06; x += 0.7) box(g, 0.03, 1.25, 0.24, tm('#5f5e57'), x, 0.8, 0, { cast: false }); },
  t_rampart(g, m) { if (wallPic(g, 'prop_fortwall', 1.9 / 1.03, '#8e8f88')) return; box(g, 3, 0.4, 3, tm('#8b8c85'), 0, -0.2, 0, { cast: false }); box(g, 2.8, 1.2, 0.8, tm('#7d7e77'), 0, 0.6, 0); box(g, 2.8, 0.04, 0.5, tm('#5a5b55'), 0, 1.22, 0); for (const z of [-0.32, 0.32]) for (let x = -1.15; x <= 1.16; x += 0.55) box(g, 0.3, 0.22, 0.16, tm('#7d7e77'), x, 1.33, z); },
  t_unroad(g, m) { tile(g, '#8f8358'); box(g, 1.3, 0.04, 1.2, tm('#3e3f3c'), -0.85, 0.02, 0, { cast: false }); for (const [x, z, ry] of [[0.1, 0.3, 0.5], [0.25, -0.35, -0.3], [-0.05, -0.05, 1.1]]) box(g, 0.35, 0.06, 0.3, tm('#3e3f3c'), x, 0.05, z, { ry, rz: 0.25 });
    box(g, 0.8, 0.3, 0.6, m.lift, 0.95, 0.3, 0); box(g, 0.4, 0.28, 0.5, m.dark, 1.05, 0.58, 0); box(g, 0.08, 0.4, 0.9, m.steel, 0.45, 0.22, 0); for (const z of [-0.36, 0.36]) box(g, 0.9, 0.2, 0.14, m.rubber, 0.95, 0.1, z); },
  t_clear(g, m) { tile(g, '#7d8050'); for (const [x, z, r] of [[-0.9, -0.7, 0.3], [-0.3, -1.0, 0.22], [-1.0, 0.2, 0.26], [-0.4, -0.3, 0.2], [-1.1, 0.9, 0.2]]) { ball(g, r, tm('#4f6b34'), x, r * 0.7, z); ball(g, r * 0.7, tm('#5f7d3e'), x + r * 0.5, r * 0.5, z + r * 0.3); }
    for (const [x, z] of [[0.5, 0.6], [1.0, -0.2], [0.3, -0.5]]) cyl(g, 0.09, 0.11, 0.12, tm('#6b4f33'), x, 0.06, z); box(g, 0.4, 0.3, 0.4, m.crate, 0.95, 0.15, 0.85); box(g, 0.3, 0.22, 0.3, m.crate, 0.55, 0.11, 1.05, { ry: 0.4 });
    cyl(g, 0.06, 0.06, 0.7, tm('#6b4f33'), 0.2, 0.08, 0.2, { rz: Math.PI / 2 }); },
  t_land(g, m) { tile(g, '#6f8148'); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) box(g, 0.92, 0.02, 0.92, tm(i === 1 && j === 0 ? '#f5d547' : i <= 0 && j <= 0 ? '#93a56b' : '#586a3c'), i, 0.01, j, { cast: false });
    for (const [x, z] of [[0.5, -0.5], [1.5, -0.5], [0.5, 0.5], [1.5, 0.5]]) { cyl(g, 0.02, 0.02, 0.5, m.metal, x, 0.25, z); box(g, 0.2, 0.12, 0.01, m.glowY, x + 0.1, 0.44, z); } box(g, 0.5, 0.3, 0.4, m.concrete, -0.6, 0.15, -0.6); },
  t_snap(g, m) { tile(g, '#3a4636'); for (let i = -1.5; i <= 1.51; i += 0.5) { box(g, 3, 0.006, 0.02, tm('#7fe9e0'), 0, 0.004, i, { cast: false }); box(g, 0.02, 0.006, 3, tm('#7fe9e0'), i, 0.004, 0, { cast: false }); }
    box(g, 1.6, 0.03, 0.4, tm('#7a6346'), -0.5, 0.02, 0.5, { cast: false }); box(g, 1.5, 0.03, 0.4, tm('#7a6346'), 0.75, 0.02, 0.02, { ry: Math.PI / 4, cast: false }); for (const [x, z] of [[-1.3, 0.5], [0.25, 0.5], [1.25, -0.5]]) ball(g, 0.1, m.glowY, x, 0.08, z); },
  t_tf_shift(g) { tile(g, '#7d8050'); const h = ball(g, 1, tm('#7d8050'), 0, 0, 0, { seg: 20 }); h.scale.set(1, 0.75, 1); const a = add(g, new THREE.ConeGeometry(0.16, 0.34, 10), tm('#f5d547'), 0, 1.35, 0); void a; box(g, 0.07, 0.3, 0.07, tm('#f5d547'), 0, 1.05, 0); },
  t_tf_level(g, m) { tile(g, '#7d8050'); cyl(g, 0.95, 1.2, 0.5, tm('#857c5a'), 0, 0.25, 0, { seg: 24 }); cyl(g, 0.93, 0.93, 0.02, tm('#93a56b'), 0, 0.51, 0, { seg: 24, cast: false }); for (const a of [0.5, 2.6, 4.7]) { const x = Math.cos(a) * 0.75, z = Math.sin(a) * 0.75; cyl(g, 0.015, 0.015, 0.4, m.metal, x, 0.7, z); box(g, 0.14, 0.09, 0.01, m.glowY, x + 0.07, 0.86, z); } },
  t_tf_soften(g) { tile(g, '#7d8050'); const a = ball(g, 0.8, tm('#7d8050'), -0.4, 0, 0, { seg: 20 }); a.scale.set(1.3, 0.45, 1.2); const b = ball(g, 0.6, tm('#7d8050'), 0.7, 0, 0.3, { seg: 20 }); b.scale.set(1.2, 0.3, 1.1); add(g, new THREE.ConeGeometry(0.22, 0.7, 5), tm('#6e6a5c', { transparent: true, opacity: 0.45 }), -0.4, 0.5, 0); },
  t_tf_slope(g, m) { tile(g, '#7d8050'); const s = new THREE.Shape(); s.moveTo(-1.3, 0); s.lineTo(1.3, 0); s.lineTo(1.3, 0.9); s.closePath(); const geo = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }); geo.translate(0, 0, -0.8); add(g, geo, tm('#857c5a'));
    box(g, 2.76, 0.02, 0.5, tm('#7a6346'), 0, 0.47, 0, { rz: Math.atan2(0.9, 2.6), cast: false }); for (const [x, y] of [[-1.3, 0.1], [1.3, 1.0]]) ball(g, 0.1, m.glowY, x, y, 0); },
  t_unzone(g, m) { tile(g, '#586a3c'); for (const r of [Math.PI / 4, -Math.PI / 4]) box(g, 2.6, 0.05, 0.3, m.glowR, 0, 0.05, 0, { ry: r, cast: false }); },
  t_zone_buffer(g) { tile(g, '#586a3c'); box(g, 2.7, 0.02, 2.7, tm('#9aa3a0', { transparent: true, opacity: 0.55 }), 0, 0.012, 0, { cast: false }); for (let x = -1.1; x <= 1.11; x += 0.55) { ball(g, 0.2, tm('#4f6b34'), x, 0.18, -1.05); ball(g, 0.2, tm('#4f6b34'), x, 0.18, 1.05); }
    for (const [x, z] of [[-0.5, 0], [0.6, 0.2]]) { cyl(g, 0.05, 0.06, 0.5, tm('#6b4f33'), x, 0.25, z); ball(g, 0.34, tm('#5f7d3e'), x, 0.7, z); } },
});
function wallPic(g, f, ky, tint = null) {
  const d = BLD.shared[f]; if (!d) return false;
  tile(g, '#8f8358');
  const geo = staticGeo(d), mat = pbr(new THREE.MeshStandardMaterial({ vertexColors: true, color: tint || '#ffffff', roughness: 0.85, side: THREE.DoubleSide }));
  for (const x of [-0.7, 0.7]) { const me = new THREE.Mesh(geo, mat); me.scale.set(0.7, ky, 0.8); me.position.x = x; me.castShadow = true; g.add(me); }
  return true;
}
// ---------------------------------------------------------------- (GC 0.87) foundations: a concrete slab w x d tiles, its top at y = 0
// (the view stands it on the levelled ground, or lifts it to its top once it is down), a skirt below it into the ground,
// expansion joints every tile, grit and stains; a raised one has a steel edge, and every one a painted line in its kind's
// colour, the only colour on it (Ramzies: grittier, less cartoonish)
let SLABTEX = null;
function slabTex() {
  if (SLABTEX) return SLABTEX;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#8b8c85'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 9; i++) { const px = rnd() * S, pz = rnd() * S, r = 10 + rnd() * 30, gr = x.createRadialGradient(px, pz, 0, px, pz, r); gr.addColorStop(0, `rgba(${rnd() < 0.5 ? '60,56,48' : '150,148,138'},${0.08 + rnd() * 0.12})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S); }
  for (let i = 0; i < 2200; i++) { const v = 100 + rnd() * 70 | 0; x.fillStyle = `rgba(${v},${v},${v - 8},0.4)`; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
  for (let i = 0; i < 3; i++) { x.strokeStyle = 'rgba(55,54,50,0.35)'; x.lineWidth = 0.8; x.beginPath(); let px = rnd() * S, pz = rnd() * S; x.moveTo(px, pz); for (let k = 0; k < 5; k++) { px += (rnd() - 0.5) * 30; pz += (rnd() - 0.5) * 30; x.lineTo(px, pz); } x.stroke(); }   // hairline cracks
  x.strokeStyle = 'rgba(45,45,42,0.5)'; x.lineWidth = 1.6; x.strokeRect(0, 0, S, S);   // the joint round each tile
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (SLABTEX = t);
}
const KINDM = {};
// (GC 0.90) the foundation from its Blender pieces (tools/blender/works.py): a top tile on every tile (now and then one with a
// drain grate, a tie-down ring or lifting anchors, by where it is), an edge piece along every side stretched to its height, a
// steel guard at each corner. Merged into one mesh, so a foundation batches like any building. Null till the pieces have come
function slabPieces(w, d, m) {
  const P = SLABP.map((f) => (BLD.shared[f] ? sharedGeo(m, f) : null)); if (P.some((g) => !g)) return null;
  const H = SLAB_H + 0.3, list = [], R = (a) => new THREE.Matrix4().makeRotationY(a), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), S = (y) => new THREE.Matrix4().makeScale(1, y, 1);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const h = (Math.imul(i + 7, 73856093) ^ Math.imul(j + 3, 19349663)) >>> 0, v = h % 19 === 0 ? 1 : h % 23 === 0 ? 2 : h % 13 === 0 ? 3 : 0;
    list.push([P[v], T(i - w / 2 + 0.5, 0, j - d / 2 + 0.5).multiply(R((h >>> 3) % 4 * Math.PI / 2))]);
  }
  const side = (x, z, a) => list.push([P[4], T(x, 0, z).multiply(R(a)).multiply(S(H))]);
  for (let i = 0; i < w; i++) { side(i - w / 2 + 0.5, d / 2 - 0.5, 0); side(i - w / 2 + 0.5, -d / 2 + 0.5, Math.PI); }
  for (let j = 0; j < d; j++) { side(w / 2 - 0.5, j - d / 2 + 0.5, Math.PI / 2); side(-w / 2 + 0.5, j - d / 2 + 0.5, -Math.PI / 2); }
  for (const [x, z, a] of [[-w / 2 + 0.5, d / 2 - 0.5, 0], [w / 2 - 0.5, d / 2 - 0.5, Math.PI / 2], [w / 2 - 0.5, -d / 2 + 0.5, Math.PI], [-w / 2 + 0.5, -d / 2 + 0.5, -Math.PI / 2]]) list.push([P[5], T(x, 0, z).multiply(R(a)).multiply(S(H))]);
  return mergeAt(list);
}
// geometries with the same attributes, each placed by its matrix, as one
function mergeAt(list) {
  const names = Object.keys(list[0][0].attributes); let n = 0; for (const [g] of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(), arr = {}; for (const a of names) arr[a] = new Float32Array(n * list[0][0].attributes[a].itemSize);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0;
  for (const [g, M] of list) {
    nm.getNormalMatrix(M); const c = g.attributes.position.count;
    for (const a of names) {
      const src = g.attributes[a], sz = src.itemSize, dst = arr[a];
      for (let q = 0; q < c; q++) {
        if (a === 'position' || a === 'aRest') { v.fromBufferAttribute(src, q).applyMatrix4(M); dst[(o + q) * 3] = v.x; dst[(o + q) * 3 + 1] = v.y; dst[(o + q) * 3 + 2] = v.z; }
        else if (a === 'normal') { v.fromBufferAttribute(src, q).applyMatrix3(nm).normalize(); dst[(o + q) * 3] = v.x; dst[(o + q) * 3 + 1] = v.y; dst[(o + q) * 3 + 2] = v.z; }
        else for (let e = 0; e < sz; e++) dst[(o + q) * sz + e] = src.array[q * sz + e];
      }
    }
    o += c;
  }
  for (const a of names) out.setAttribute(a, new THREE.BufferAttribute(arr[a], list[0][0].attributes[a].itemSize));
  return out;
}
// THE FOUR FOUNDATIONS, told apart at a glance (docs/vision/fob-commander.md section 4): dirt is the land's own colour,
// scraped and tracked; gravel pale and speckled in a timber edge; concrete poured bays with joints (the ground fight's
// own slab pieces); reinforced concrete the same pour, darker, edged in steel with hazard paint at its corners.
let GTEX = null;
function groundTex(kind) {
  GTEX ||= {}; if (GTEX[kind]) return GTEX[kind];
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = kind === 'dirt' ? 23 : 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (kind === 'dirt') {
    x.fillStyle = '#7d6145'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 14; i++) { const px = rnd() * S, pz = rnd() * S, r = 14 + rnd() * 34, gr = x.createRadialGradient(px, pz, 0, px, pz, r); gr.addColorStop(0, `rgba(${rnd() < 0.5 ? '52,38,26' : '150,120,88'},${0.1 + rnd() * 0.14})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, S, S); }
    for (let i = 0; i < 1600; i++) { const v = 70 + rnd() * 60 | 0; x.fillStyle = `rgba(${v + 30},${v + 8},${v - 18},0.35)`; x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
    // the roller's passes and a pair of wheel tracks
    for (let y = 6; y < S; y += 16) { x.strokeStyle = 'rgba(48,36,24,0.22)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, y + rnd() * 2); x.lineTo(S, y + rnd() * 2); x.stroke(); }
    for (const tx of [44, 58]) { x.strokeStyle = 'rgba(40,30,20,0.3)'; x.lineWidth = 3; x.setLineDash([5, 3]); x.beginPath(); x.moveTo(tx, 0); x.lineTo(tx + 6, S); x.stroke(); x.setLineDash([]); }
  } else {
    x.fillStyle = '#a39d8f'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 4200; i++) { const v = 105 + rnd() * 110 | 0, r = 0.6 + rnd() * 1.5; x.fillStyle = `rgba(${v},${v - 3},${v - 12},0.85)`; x.beginPath(); x.arc(rnd() * S, rnd() * S, r, 0, 6.3); x.fill(); }
    for (let i = 0; i < 500; i++) { x.fillStyle = 'rgba(52,50,46,0.5)'; x.fillRect(rnd() * S, rnd() * S, 1, 1); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (GTEX[kind] = t);
}
// a foundation of loose ground (dirt, gravel): a low pad with its own texture, tile for tile; gravel in a timber edge
function slabLoose(w, d, k, m) {
  const g = new THREE.Group(), H = SLAB_H + 0.3;
  const mat = m['_gnd_' + k] ||= new THREE.MeshStandardMaterial({ map: groundTex(k), roughness: 1, metalness: 0 });
  const geo = new THREE.BoxGeometry(w, H, d); geo.translate(0, -H / 2, 0);
  const uv = geo.attributes.uv, sc = [[d, H], [d, H], [w, d], [w, d], [w, H], [w, H]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * sc[f][0] * 0.5, uv.getY(i) * sc[f][1] * 0.5); }
  const body = new THREE.Mesh(geo, mat); body.receiveShadow = true; g.add(body);
  if (k === 'gravel') { const tim = m._timber ||= new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 0.95 });
    for (const [sx, sz, lx, lz] of [[0, -d / 2 + 0.04, w, 0.08], [0, d / 2 - 0.04, w, 0.08], [-w / 2 + 0.04, 0, 0.08, d], [w / 2 - 0.04, 0, 0.08, d]]) box(g, lx, 0.05, lz, tim, sx, 0.004, sz, { cast: false }); }
  mergeStatic(g); return g;
}
export function slabModel(w, d, k, m) {
  if (k === 'dirt' || k === 'gravel') return slabLoose(w, d, k, m);
  const rc = k === 'rcon', pc = slabPieces(w, d, m);
  const g = pc ? new THREE.Group() : slabDrawn(w, d, m);
  if (pc) { m.model ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
    const mat = rc ? (m._rcon ||= new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8d9399', roughness: 0.78, metalness: 0.1, side: THREE.DoubleSide })) : m.model;
    const me = new THREE.Mesh(pc, mat); me.receiveShadow = true; me.userData.model3 = true; g.add(me); }
  if (rc) {     // the steel edge, and hazard paint at the corners
    for (const [sx, sz, lx, lz] of [[0, -d / 2 + 0.035, w, 0.07], [0, d / 2 - 0.035, w, 0.07], [-w / 2 + 0.035, 0, 0.07, d], [w / 2 - 0.035, 0, 0.07, d]]) box(g, lx, 0.03, lz, m.steel, sx, 0.0, sz, { cast: false });
    if (w > 1.2 && d > 1.2) for (const cx of [-1, 1]) for (const cz of [-1, 1]) { box(g, 0.5, 0.008, 0.09, m.hazard, cx * (w / 2 - 0.36), 0.004, cz * (d / 2 - 0.14), { cast: false }); box(g, 0.09, 0.008, 0.5, m.hazard, cx * (w / 2 - 0.14), 0.004, cz * (d / 2 - 0.36), { cast: false }); }
  }
  mergeStatic(g); return g;
}
function slabDrawn(w, d, m) {
  const g = new THREE.Group(), H = SLAB_H + 0.3;
  m._slab ||= new THREE.MeshStandardMaterial({ map: slabTex(), roughness: 0.96, metalness: 0.02 });
  const geo = new THREE.BoxGeometry(w, H, d); geo.translate(0, -H / 2, 0);
  const uv = geo.attributes.uv, sc = [[d, H], [d, H], [w, d], [w, d], [w, H], [w, H]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * sc[f][0], uv.getY(i) * sc[f][1]); }
  const body = new THREE.Mesh(geo, m._slab); body.receiveShadow = true; g.add(body);
  return g;
}
for (const k of Object.keys(SLABS)) MAKE['t_slab_' + k] = (g, m) => {
  const W = 3, sl = slabModel(W, W, k, m); sl.position.y = SLAB_H + 0.02; g.add(sl);
  box(g, W + 1.4, 0.1, W + 1.4, tm('#6f6a55'), 0, -0.05, 0, { cast: false });
};
for (const [k, [type, col]] of Object.entries(ZPIC)) MAKE['t_zone_' + k] = (g, m) => { const sub = new THREE.Group(); (MAKE[type] || MAKE.hab)(sub, m); g.add(sub);
  const b = new THREE.Box3().setFromObject(sub), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), W = Math.max(sz.x, sz.z) + 1.1;
  box(g, W, 0.12, W, tm('#586a3c'), c.x, -0.07, c.z, { cast: false }); box(g, W - 0.15, 0.02, W - 0.15, tm(col, { transparent: true, opacity: 0.6 }), c.x, 0.004, c.z, { cast: false }); };
for (let i = 0; i < 5; i++) MAKE['t_paint_' + i] = g => { const c = ['#7d8050', '#cebA8e', '#a8926c', '#608042', '#765c44'][i]; tile(g, c); for (const [x, z, r] of [[-0.6, -0.5, 0.7], [0.7, 0.4, 0.55], [-0.2, 0.9, 0.4]]) { const h = ball(g, r, tm(c), x, 0, z, { seg: 16 }); h.scale.y = 0.3; }
  if (i === 3) for (const [x, z] of [[-1, 0.6], [0.9, -0.9], [0.2, -0.3], [1.1, 1.0]]) ball(g, 0.12, tm('#4f6b34'), x, 0.1, z); if (i === 0) for (const r of [Math.PI / 4, -Math.PI / 4]) box(g, 1.6, 0.03, 0.14, tm('#d9d9d2'), 0, 0.3, 0, { ry: r, cast: false }); };


// ---------------------------------------------------------------- construction standards (0.13): tents and prefabs
// Every building with standards has a tent and a prefab version, drawn from its footprint (w x d before rotation) with a
// few props that say what it is. Permanent is the building's own model above.
function hesco(g, m, x, z, n = 2, ry = 0) {   // wire-mesh bastions full of sand
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  for (let i = 0; i < n; i++) { box(s, 0.3, 0.32, 0.3, m.hesco, (i - (n - 1) / 2) * 0.31, 0.16, 0); box(s, 0.31, 0.012, 0.31, m.steel, (i - (n - 1) / 2) * 0.31, 0.32, 0, { cast: false }); }
}
function dozer(g, m, x, z, ry = 0) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  box(s, 0.42, 0.12, 0.28, m.rubber, 0, 0.06, 0); box(s, 0.32, 0.16, 0.22, m.hazard, -0.03, 0.2, 0); box(s, 0.14, 0.14, 0.18, m.glass, -0.1, 0.34, 0);
  box(s, 0.05, 0.16, 0.36, m.steel, 0.26, 0.1, 0); cyl(s, 0.015, 0.015, 0.12, m.dark, 0.08, 0.34, 0.06, { seg: 6 });
}
function tent(g, m, len, wid, x, z, ry = 0, h = 0.72, mat = m.canvas) {   // a GP-medium: low walls, a ridge roof, a door flap
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry; g.add(t);
  box(t, len, h * 0.42, wid, mat, 0, h * 0.21, 0);
  prism(t, len + 0.04, wid + 0.1, h * 0.58, mat, 0, h * 0.42, 0);
  box(t, Math.min(0.3, len * 0.3), h * 0.36, 0.02, m.canvasDark, 0, h * 0.18, wid / 2 + 0.012, { cast: false });
  for (const sx of [-1, 1]) box(t, 0.012, h * 0.4, wid + 0.12, m.canvasDark, sx * len / 2, h * 0.2, 0, { cast: false });
  return t;
}
function hut(g, m, len, wid, x, z, ry = 0, h = 0.62) {   // a SEA hut: plywood on a raised floor, tin roof, trim in your colour
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry; g.add(t);
  box(t, len, 0.08, wid, m.dark, 0, 0.04, 0);
  box(t, len - 0.02, h, wid - 0.02, m.ply, 0, 0.08 + h / 2, 0);
  box(t, len + 0.01, 0.07, wid + 0.01, m.prim, 0, 0.08 + h - 0.06, 0);
  prism(t, len + 0.14, wid + 0.16, 0.2, m.metal, 0, 0.08 + h, 0);
  const n = Math.max(1, Math.floor(len / 0.6));
  for (let i = 0; i < n; i++) { const wx = -len / 2 + (i + 0.5) * len / n; if (n > 1 && i === Math.floor(n / 2)) continue; box(t, 0.2, 0.13, 0.02, m.window, wx, 0.08 + h * 0.62, wid / 2 + 0.002, { cast: false }); }
  box(t, 0.2, 0.38, 0.02, m.trim, n > 1 ? -len / 2 + (Math.floor(n / 2) + 0.5) * len / n : 0, 0.08 + 0.19, wid / 2 + 0.004, { cast: false });
  box(t, 0.3, 0.06, 0.14, m.dark, n > 1 ? -len / 2 + (Math.floor(n / 2) + 0.5) * len / n : 0, 0.03, wid / 2 + 0.08);
  return t;
}
function container(g, m, x, z, ry = 0, mat = m.box1, y = 0, len = 1.2) {
  const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = ry; g.add(t);
  box(t, len, 0.48, 0.46, mat, 0, 0.24, 0);
  for (let i = 0; i < 6; i++) box(t, 0.025, 0.44, 0.47, m.dark, -len / 2 + 0.1 + i * (len - 0.2) / 5, 0.24, 0, { cast: false });
  box(t, 0.02, 0.44, 0.44, m.steel, len / 2 + 0.005, 0.24, 0, { cast: false });
  return t;
}
function canopy(g, m, w, d, h, mat = m.canvas) {   // posts and a flat tarp or tin roof over open ground
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, h, 0.06, m.steel, sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05));
  box(g, w, 0.04, d, mat, 0, h, 0);
}
function signPost(g, m, x, z, mat = m.prim) { box(g, 0.035, 0.5, 0.035, m.steel, x, 0.25, z); box(g, 0.34, 0.18, 0.02, mat, x, 0.48, z + 0.02); box(g, 0.24, 0.04, 0.021, m.white, x, 0.48, z + 0.025, { cast: false }); }
function redCross(g, m, x, y, z) { box(g, 0.24, 0.24, 0.015, m.white, x, y, z, { cast: false }); box(g, 0.16, 0.05, 0.02, m.cross, x, y, z + 0.004, { cast: false }); box(g, 0.05, 0.16, 0.02, m.cross, x, y, z + 0.004, { cast: false }); }
const SIGN_OF = { burger: 'signBurger', chicken: 'signChicken', cola: 'signCola' };
// rows of tents (or huts) filling the back of the plot, leaving a strip at the front for the street side
function rows(g, m, w, d, k, front = 0.35) {
  const W = w - 0.3, D = d - 0.25 - front, n = D > 1.5 ? 2 : 1, wid = D / n - (n > 1 ? 0.18 : 0);
  for (let i = 0; i < n; i++) { const z = -d / 2 + 0.15 + (i + 0.5) * D / n; k === 0 ? tent(g, m, W, wid, 0, z) : hut(g, m, W, wid, 0, z); }
}
function stdModel(type, k, w, d, m) {
  const g = new THREE.Group(), fz = d / 2 - 0.2;
  box(g, w - 0.08, 0.03, d - 0.08, k === 0 ? m.gravel : m.concrete, 0, 0.015, 0, { cast: false });
  const corners = () => { barriers(g, m, -w / 2 + 0.4, fz, 0.6); barriers(g, m, w / 2 - 0.4, fz, 0.6); };
  switch (type) {
    case 'range': case 'course': {   // the training ground is the same at every standard; the shelter beside it is not
      MAKE[type](g, m);
      if (k === 0) tent(g, m, 0.8, 0.6, w / 2 - 0.55, -d / 2 + 0.45, 0, 0.55); else hut(g, m, 0.8, 0.55, w / 2 - 0.55, -d / 2 + 0.42, 0, 0.5);
      break;
    }
    case 'depot': case 'shed': {
      const crates = [];
      if (k === 0) { for (let i = 0; i < 4; i++) { const x = -0.45 + (i % 2) * 0.9, z = -0.4 + Math.floor(i / 2) * 0.75; for (let j = 0; j < 4; j++) crates.push(box(g, 0.3, 0.26, 0.3, j % 3 ? m.crate : m.e710, x - 0.16 + (j % 2) * 0.32, 0.16, z - 0.16 + Math.floor(j / 2) * 0.32)); box(g, 0.72, 0.04, 0.72, m.canvas, x, 0.31, z); } }
      else { container(g, m, -0.1, -0.55, 0, m.box1); container(g, m, -0.1, 0.0, 0, m.box2); container(g, m, -0.1, -0.28, 0, m.box1, 0.48); for (let i = 0; i < 6; i++) crates.push(box(g, 0.26, 0.24, 0.26, m.crate, 0.7, 0.14 + Math.floor(i / 2) * 0.25, -0.5 + (i % 2) * 0.3)); }
      if (type === 'depot') g.userData.crates = crates.slice(0, 12);
      break;
    }
    case 'fueldepot': {   // bladders in a berm, then horizontal tanks on cradles
      box(g, w - 0.2, 0.14, 0.1, m.sandDark, 0, 0.07, -d / 2 + 0.15); box(g, w - 0.2, 0.14, 0.1, m.sandDark, 0, 0.07, d / 2 - 0.15); box(g, 0.1, 0.14, d - 0.2, m.sandDark, -w / 2 + 0.15, 0.07, 0); box(g, 0.1, 0.14, d - 0.2, m.sandDark, w / 2 - 0.15, 0.07, 0);
      if (k === 0) for (const z of [-0.38, 0.38]) { const b = cyl(g, 0.55, 0.6, 0.18, m.rubber, 0, 0.1, z, { seg: 18 }); b.scale.z = 0.62; }
      else for (const z of [-0.38, 0.38]) { cyl(g, 0.26, 0.26, 1.4, m.white, 0, 0.36, z, { rz: Math.PI / 2, seg: 14 }); for (const x of [-0.5, 0.5]) box(g, 0.08, 0.12, 0.4, m.steel, x, 0.06, z); }
      break;
    }
    case 'motorpool': case 'vbay': {
      if (k === 0) canopy(g, m, w - 0.3, d - 0.5, 0.85); else { canopy(g, m, w - 0.3, d - 0.5, 0.95, m.metal); box(g, w - 0.3, 0.8, 0.04, m.ply, 0, 0.5, -(d - 0.5) / 2); }
      for (let i = 0; i < 3; i++) cyl(g, 0.12, 0.12, 0.1, m.rubber, -w / 2 + 0.4 + i * 0.13, 0.1 + (i % 2) * 0.05, d / 2 - 0.2, { rx: Math.PI / 2, seg: 10 });
      container(g, m, w / 2 - 0.5, -(d - 0.5) / 2 + 0.3, 0, m.box2, 0, 0.7);
      break;
    }
    case 'burger': case 'chicken': case 'cola': {   // a stall, then a container kiosk, under the chain's own sign
      if (k === 0) { canopy(g, m, w - 0.4, d - 0.6, 0.8, m.red); box(g, w - 0.6, 0.38, 0.3, m.ply, 0, 0.19, 0.2); tent(g, m, w - 0.5, 0.6, 0, -d / 2 + 0.45); }
      else { container(g, m, 0, -0.1, 0, m.box1, 0, w - 0.4); box(g, (w - 0.6), 0.2, 0.03, m.window, 0, 0.32, 0.14); box(g, w - 0.4, 0.04, 0.4, m.red, 0, 0.6, 0.32); }
      plane(g, 1.2, 0.24, m[SIGN_OF[type]], 0, k === 0 ? 1.0 : 0.82, k === 0 ? 0.15 : 0.13);
      for (let i = 0; i < 2; i++) box(g, 0.4, 0.05, 0.16, m.ply, -0.4 + i * 0.8, 0.18, d / 2 - 0.2);
      break;
    }
    case 'hq': {   // the command post: tents or huts round a radio mast, the flag of the faction
      rows(g, m, w, d, k, 0.55);
      cyl(g, 0.02, 0.03, k === 0 ? 2.0 : 2.6, m.steel, w / 2 - 0.3, (k === 0 ? 2.0 : 2.6) / 2, -d / 2 + 0.3, { seg: 6 }); ball(g, 0.04, m.glowR, w / 2 - 0.3, k === 0 ? 2.02 : 2.62, -d / 2 + 0.3);
      box(g, 0.34, 0.24, 0.22, m.olive, -w / 2 + 0.35, 0.12, d / 2 - 0.3); cyl(g, 0.02, 0.02, 1.3, m.steel, 0.9, 0.65, d / 2 - 0.25, { seg: 6 }); flagCloth(g, m.flag, 0.45, 0.28, 0.91, 1.15, d / 2 - 0.25);
      corners(); break;
    }
    case 'mess': {
      rows(g, m, w, d, k, 0.5);
      box(g, 0.5, 0.36, 0.3, m.olive, w / 2 - 0.45, 0.18, d / 2 - 0.25); cyl(g, 0.035, 0.035, 0.45, m.steel, w / 2 - 0.3, 0.55, d / 2 - 0.25, { seg: 6 });
      for (let i = 0; i < 2; i++) box(g, 0.6, 0.05, 0.12, m.ply, -0.55 + i * 0.75, 0.16, d / 2 - 0.22);
      break;
    }
    case 'medbay': {
      rows(g, m, w, d, k, 0.4);
      redCross(g, m, 0.6, k === 0 ? 0.42 : 0.5, (k === 0 ? -0.15 : -0.15) + (d - 0.65) / 2 + 0.03);
      signPost(g, m, -w / 2 + 0.35, fz, m.white); break;
    }
    case 'yard': {
      if (k === 0) tent(g, m, 1.4, 1.0, -0.6, -0.25); else hut(g, m, 1.4, 0.95, -0.6, -0.25);
      hesco(g, m, 0.95, -0.6, k === 0 ? 2 : 3); dozer(g, m, 0.85, 0.3, -0.5);
      if (k === 1) container(g, m, 0.75, -0.15, Math.PI / 2, m.box2, 0, 0.7);
      break;
    }
    default: rows(g, m, w, d, k); signPost(g, m, -w / 2 + 0.3, fz); if (k === 0) barriers(g, m, w / 2 - 0.45, fz, 0.6);
  }
  // the prefab years: an asphalt hardstand with parking bays painted along the front and chain-link round the back and sides
  if (k === 1 && type !== 'range' && type !== 'course' && w >= 2 && d >= 2) {
    const post = tm('#8a8f8c', { metalness: 0.6, roughness: 0.5 }), mesh = tm('#aab0ad', { transparent: true, opacity: 0.28, side: THREE.DoubleSide }), paint = tm('#d9d9d2'), H = 0.34;
    const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(z0 - z1, x1 - x0), n = Math.max(1, Math.round(L / 0.5));
      box(g, L, H, 0.006, mesh, (x0 + x1) / 2, H / 2 + 0.03, (z0 + z1) / 2, { ry, cast: false }); box(g, L, 0.012, 0.012, post, (x0 + x1) / 2, H + 0.03, (z0 + z1) / 2, { ry, cast: false });
      for (let i = 0; i <= n; i++) box(g, 0.02, H + 0.04, 0.02, post, x0 + (x1 - x0) * i / n, H / 2 + 0.03, z0 + (z1 - z0) * i / n); };
    const a = w / 2 - 0.06, b = d / 2 - 0.06; run(-a, -b, a, -b); run(-a, -b, -a, b * 0.35); run(a, -b, a, b * 0.35);
    for (let x = -a + 0.3; x <= a - 0.29; x += 0.3) box(g, 0.015, 0.004, 0.26, paint, x, 0.033, b - 0.14, { cast: false });
  }
  return g;
}
// the debris a site is cleared of, for the picture of the ground: a few low shapes per tile, coloured by biome
export const SCRUB_COL = { desert: ['#8a7550', '#6e5d44'], steppe: ['#6b7a3e', '#55623a'], ice: ['#cfd8de', '#a8b6c0'], jungle: ['#3f6a2c', '#2f5222'], ash: ['#4a4442', '#3a3432'] };
// (GC 0.43) THE BUILDINGS ARE MODELS MADE IN BLENDER. Each building's solid, plain-coloured structure is a model file
// (in assets/models/buildings.json, made by tools/blender/base.py from the plans tools/blender/dump_base.py writes), drawn with the
// same material as the people and the ground's models. What moves, lights up, is glass, or carries a picture (a flag with your
// crest, a sign) is still made here and stands on the model. plain: the old all-code building, as the plans are taken from.
export const BLD = { data: new Map(), veh: {}, shared: {}, asked: false };
// (GC 0.64) SHARED WITH THE GROUND FIGHT. A building that is the same thing as one of the ground fight's posts is drawn with that
// post's model (tools/blender/fleet.py), so the two games show one Defence Turret, one Lookout Tower, one Landing Pad.
//   file: the model; k: its size here (the models have a footprint radius of about one); spin: a second model on it that turns
// Until the files come the building is drawn as before. LINES: the ground fight's field works laid along a line (the view lays them).
const SLABP = ['prop_slab_top_a', 'prop_slab_top_b', 'prop_slab_top_c', 'prop_slab_top_d', 'prop_slab_side', 'prop_slab_corner'];     // (GC 0.90)
export const LINES = ['prop_wire', 'prop_cover0', 'prop_trench', 'prop_cover1', 'prop_cover2', 'prop_fortwall',     // (GC 0.89: the walls' too)
  'prop_hesco', ...SLABP, 'prop_ramp'];     // (GC 0.90: the barrier wall, the foundation's pieces and the ramp, tools/blender/works.py)
// one of those models as it was made (a footprint radius of about one), for the view to lay out
export function sharedGeo(m, f) { const c = m._sharedRaw ||= new Map(); let g = c.get(f); if (!g && BLD.shared[f]) { g = staticGeo(BLD.shared[f]); c.set(f, g); } return g || null; }
export const SHARED = {
  turret: { file: 'prop_post_mg', k: 0.6, spin: 'prop_post_mggun' },
  shield: { file: 'prop_shieldgen', k: 0.95 },     // (GC 0.98) the ground fight's shield generator: the base's Shield Generator
  lookout: { file: 'prop_post_lookout', k: 0.56 },
  pad: { file: 'site_pad', k: 1.56 },
  silo: { file: 'site_silo', k: 1.45 },     // (the ground fight's launch site: the Missile Silo)
};
export function loadBuildings(done) {
  if (BLD.asked || typeof fetch !== 'function') return; BLD.asked = true;
  fetchJSON('assets/models/buildings.json').then((pack) => {     // (every building and its early forms, in one file)
    for (const [k, d] of Object.entries(pack || {})) if (d && d.frames) BLD.data.set(k, d);
    const files = new Set(LINES); for (const s of Object.values(SHARED)) { files.add(s.file); if (s.spin) files.add(s.spin); }
    return Promise.all([...['veh_lrv', 'veh_dropship'].map((f) => fetchJSON(`assets/models/${f}.json`).then((d) => { if (d && d.frames) BLD.veh[f] = d; }).catch(() => {})),
      ...[...files].map((f) => fetchJSON(`assets/models/${f}.json`).then((d) => { if (d && d.frames) BLD.shared[f] = d; }).catch(() => {}))]);
  }).then(() => { if (BLD.data.size && done) done(); }).catch(() => {});
}
// the meshes of a building that are its plain structure (the rest is alive in some way and stays as made)
export function structural(root) {
  const keep = new Set(), mark = o => o && o.isObject3D && o.traverse(c => keep.add(c)), out = new Set();
  for (const v of Object.values(root.userData)) (Array.isArray(v) ? v : [v]).forEach(mark);
  root.traverse(o => { if (o !== root && o.userData.veh) mark(o); });     // (a vehicle parked in a building is its own thing, not part of the building)
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || keep.has(o) || Array.isArray(o.material) || o.userData.wave || o.morphTargetInfluences) return;
    const g = o.geometry, t = o.material; if (!g.attributes.normal || !g.attributes.uv) return;
    if (t.map || t.alphaMap || t.transparent || t.wireframe || !t.color || (t.emissive && t.emissiveIntensity > 0 && t.emissive.r + t.emissive.g + t.emissive.b > 0.01)) return;
    out.add(o);
  });
  return out;
}
// (GC 0.66) WHAT HOLDS UP the pieces of a structure file that stood in the air once the building was put together (the check:
// FOB buildings whole, as built here; test/bldsheet.html shows them). Each: a post [x, z, y0, y1, width], a trestle under a
// bench or table [x0, x1, z0, z1, y] (a leg at each end), a neck [x, z, r, y0, y1] (a short drum under a dome), a plate
// [x0, x1, z0, z1, y] (a thin cap across a tower's legs), an arm [x0, x1, y, z] (a bracket from a mast to what hangs on it), a
// rod [x0, y0, x1, y1, z] (a slanting bar, as up a raised arm). In the steel of the frames, the white of the tanks.
const FAST = { post: [[-0.45, 0.15, 0, 0.9], [0.45, 0.15, 0, 0.9]], bench: [[-0.6, -0.2, 0.72, 0.88, 0.17], [0.2, 0.6, 0.72, 0.88, 0.17]] };
const FAST1 = { post: [[-0.45, 0.13, 0, 0.72], [0.45, 0.13, 0, 0.72], [-0.77, 0.49, 0, 0.6], [0.77, 0.49, 0, 0.6]], bench: FAST.bench };
const MESS = (z0, z1, xs, y) => ({ bench: xs.map((x) => [x, x + 0.6, z0, z1, y]) });
const HOLD = {
  halls: { plate: [[-0.55, 0.55, -0.5, -0.2, 1.7, 0.1]] },
  hq: { post: [[-0.45, -0.68, 2.05, 2.4, 0.05]] },
  'medbay-s0-2x3': { post: [[0.6, 1.045, 0, 0.32]] }, 'medbay-s1-2x3': { post: [[0.6, 1.045, 0, 0.4]] },
  'mess-s0-2x3': MESS(1.22, 1.34, [-0.85], 0.15), 'mess-s1-2x3': MESS(1.22, 1.34, [-0.85], 0.14),
  'mess-s0-3x2': MESS(0.72, 0.84, [-0.1, -0.85], 0.15), 'mess-s1-3x2': MESS(0.72, 0.84, [-0.1, -0.85], 0.14),
  statue: { rod: [[0.2, 1.78, 0.34, 2.5, 0]] },
  vbay: { post: [[1.15, 0.2, 0, 0.42, 0.04]] },
};
for (const k of ['burger', 'chicken', 'cola']) { HOLD[`${k}-s0-2x2`] = FAST; HOLD[`${k}-s1-2x2`] = FAST1; }
function holdUp(g, m, file) {
  const H = HOLD[file]; if (!H) return;
  for (const [x, z, y0, y1, w = 0.035] of H.post || []) box(g, w, y1 - y0, w, m.steel, x, (y0 + y1) / 2, z);
  for (const [x0, x1, z0, z1, y] of H.bench || []) for (const x of [x0 + 0.05, x1 - 0.05]) box(g, 0.03, y, (z1 - z0) * 0.8, m.dark, x, y / 2, (z0 + z1) / 2);
  for (const [x, z, r, y0, y1] of H.neck || []) cyl(g, r, r, y1 - y0, m.white, x, (y0 + y1) / 2, z);
  for (const [x0, x1, z0, z1, y, h = 0.04] of [...(H.plate || []), ...(H.plate2 || [])]) box(g, x1 - x0, h, z1 - z0, m.steel, (x0 + x1) / 2, y, (z0 + z1) / 2);
  for (const [x0, x1, y, z] of H.arm || []) box(g, x1 - x0, 0.03, 0.03, m.steel, (x0 + x1) / 2, y, z);
  for (const [x0, y0, x1, y1, z, w = 0.03] of H.rod || []) { const L = Math.hypot(x1 - x0, y1 - y0), o = box(g, w, L, w, m.steel, (x0 + x1) / 2, (y0 + y1) / 2, z); if (o) o.rotation.z = -Math.atan2(x1 - x0, y1 - y0); }
}
function modelled(g, m, type) {
  for (const o of structural(g)) o.parent.remove(o);
  const cache = m._bld ||= new Map(); let geo = cache.get(type);
  if (!geo) {
    const d = BLD.data.get(type), remap = {};
    for (const nm of d.pal || []) { const t = nm.startsWith('b_') ? m[nm.slice(2)] : null; if (t && t.isMaterial && t.color) remap[nm] = t.color; }     // (each part in the base's own colour for it, so a new livery dresses the buildings too)
    geo = staticGeo(d, remap); cache.set(type, geo);
  }
  m.model ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, m.model); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.model3 = true; g.add(mesh);
  holdUp(g, m, type);
}
// a building drawn with the ground fight's model (SHARED): the model, and the part that turns in a group of its own
function sharedModel(g, m, sh) {
  const cache = m._shared ||= new Map(), geo = (f) => { let x = cache.get(f); if (!x) { x = staticGeo(BLD.shared[f]); x.scale(sh.k, sh.k, sh.k); cache.set(f, x); } return x; };
  m.model ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
  const put = (f, to) => { const o = new THREE.Mesh(geo(f), m.model); o.castShadow = true; o.receiveShadow = true; o.userData.model3 = true; to.add(o); return o; };
  put(sh.file, g);
  if (sh.spin && BLD.shared[sh.spin]) { const t = new THREE.Group(); g.add(t); put(sh.spin, t); g.userData.spin = t; }
}
export function buildModel(type, m, merge = false, spec = null, plain = false) {
  const g = new THREE.Group(), std = spec?.std != null && spec.std < 2, sh = !plain && !std && SHARED[type];
  if (sh && BLD.shared[sh.file]) { sharedModel(g, m, sh); if (spec && (spec.design || spec.parts?.length)) decorate(g, m, spec); if (merge) mergeStatic(g); return g; }
  if (std) g.add(stdModel(type, spec.std, spec.w, spec.d, m)); else (MAKE[type] || MAKE.hab)(g, m);
  if (g.children.length === 1 && g.children[0].userData.crates) g.userData.crates = g.children[0].userData.crates;
  const file = std ? `${type}-s${spec.std}-${spec.w}x${spec.d}` : type;     // (the early standards, tents and prefabs, are models of their own, each way round)
  if (!plain && BLD.data.has(file)) modelled(g, m, file);
  if (spec && (spec.design || spec.parts?.length)) decorate(g, m, spec);
  if (merge) mergeStatic(g); return g;
}
// Designs and parts, added round any building's required shape. The building faces +z; its door is on that side.
function decorate(g, m, spec) {
  const bb = new THREE.Box3().setFromObject(g), x0 = bb.min.x + 0.1, x1 = bb.max.x - 0.1, z0 = bb.min.z + 0.1, z1 = bb.max.z - 0.1;
  const top = Math.max(0.6, Math.min(bb.max.y, 2.4)), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const roofZ = cz - D * 0.15, wg = spec.wing || 0;
  if (wg && spec.design === 1) {   // Fortified wings: a walled yard each side with an ammo crate stack and a sandbagged post
    for (const s of [-1, 1]) {
      const wx = cx + s * (W / 2 + 0.1 + wg / 2), ox = cx + s * (W / 2 + 0.1 + wg - 0.08);
      box(g, 0.16, 0.5, D + 0.1, m.concrete, ox, 0.25, cz);                  // outer blast wall
      box(g, wg - 0.05, 0.5, 0.16, m.concrete, wx, 0.25, z0 - 0.02);          // back
      box(g, wg * 0.45, 0.5, 0.16, m.concrete, wx + s * wg * 0.22, 0.25, z1 + 0.02);   // front, with a gap by the building
      box(g, wg - 0.2, 0.03, D - 0.1, m.dirt || m.concrete, wx, 0.015, cz);   // the yard
      for (let i = 0; i < 3; i++) box(g, 0.22, 0.16, 0.16, m.oliveDark || m.dark, wx - s * 0.1, 0.08 + i * 0.165, cz - D * 0.25);
      barriers(g, m, wx, cz + D * 0.15, wg * 0.5);
      box(g, wg * 0.5, 0.04, 0.05, m.hazard, wx + s * wg * 0.22, 0.52, z1 + 0.02);
    }
  } else if (wg && spec.design === 2) {   // Monumental wings: a lower colonnaded pavilion each side, gold-roofed
    const h = top * 0.65;
    for (const s of [-1, 1]) {
      const wx = cx + s * (W / 2 + 0.1 + wg / 2), ww = wg - 0.12;
      box(g, ww * 0.7, h, D * 0.7, m.white, wx, h / 2, cz - D * 0.1);
      box(g, ww + 0.04, 0.08, D * 0.95, m.gold, wx, h + 0.04, cz);
      box(g, ww * 0.9, 0.1, D * 0.9, m.white, wx, h + 0.13, cz);
      for (let i = 0; i < 3; i++) cyl(g, 0.045, 0.055, h, m.white, wx - ww * 0.4 + i * ww * 0.4, h / 2, z1 - 0.02, { seg: 8 });
      box(g, ww, 0.05, 0.3, m.white, wx, 0.025, z1 + 0.1);
    }
  }
  if (spec.design === 1) {   // Fortified: blast walls along the sides and back, sandbags at the door, armour plate on the corners
    for (const s of [-1, 1]) box(g, 0.14, 0.42, D * 0.85, m.concrete, cx + s * (W / 2 + 0.02), 0.21, cz - D * 0.05);
    box(g, W * 0.9, 0.42, 0.14, m.concrete, cx, 0.21, z0 - 0.02);
    for (const s of [-1, 1]) barriers(g, m, cx + s * W * 0.32, z1 + 0.05, W * 0.22);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.18, top * 0.9, 0.18, m.oliveDark || m.dark, cx + sx * W / 2, top * 0.45, cz + sz * D / 2);
    box(g, W * 0.6, 0.05, 0.06, m.hazard, cx, 0.46, z0 - 0.06);
  } else if (spec.design === 2) {   // Monumental: a colonnade in front, gold trim, tall banners, steps
    const n = Math.max(3, Math.round(W / 0.55));
    for (let i = 0; i < n; i++) cyl(g, 0.055, 0.065, top * 0.85, m.white, x0 + 0.1 + i * (W - 0.2) / (n - 1), top * 0.425 + 0.06, z1 + 0.05, { seg: 8 });
    box(g, W + 0.1, 0.08, 0.3, m.gold, cx, top * 0.85 + 0.1, z1 + 0.05);
    box(g, W * 0.7, 0.06, 0.4, m.white, cx, 0.03, z1 + 0.25); box(g, W * 0.6, 0.06, 0.25, m.white, cx, 0.09, z1 + 0.18);
    const fo = wg ? W / 2 + wg : W / 2 + 0.15;
    for (const s of [-1, 1]) { cyl(g, 0.02, 0.025, top + 1.1, m.gold, cx + s * fo, (top + 1.1) / 2, z1 + 0.15); flagCloth(g, m.prim, 0.3, 0.6, cx + s * fo, top + 0.7, z1 + 0.16); }
  }
  for (const p of spec.parts || []) {
    if (p === 'antenna') { for (const [dx, h] of [[-0.3, 1.2], [0.25, 0.8]]) { cyl(g, 0.015, 0.02, h, m.metal, cx + dx * W * 0.5, top + h / 2, roofZ); } add(g, new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, 1.0), m.white, cx + W * 0.3, top + 0.2, roofZ + 0.2, { rx: -0.8 }); (g.userData.blink ||= []).push(ball(g, 0.04, m.glowR, cx - 0.15 * W, top + 1.22, roofZ)); }
    else if (p === 'floods') { for (const s of [-1, 1]) { cyl(g, 0.02, 0.02, 0.5, m.steel, cx + s * W * 0.42, top + 0.25, z1 - 0.1); box(g, 0.16, 0.1, 0.08, m.glowY, cx + s * W * 0.42, top + 0.52, z1 - 0.06); } const pl = new THREE.Mesh(new THREE.CircleGeometry(Math.max(W, D) * 0.9, 20), m.floodPool); pl.rotation.x = -Math.PI / 2; pl.position.set(cx, 0.036, z1 + D * 0.4); g.add(pl); g.userData.night = g.userData.night ? [].concat(g.userData.night, pl) : pl; }
    else if (p === 'sign') { box(g, W * 0.6, 0.26, 0.06, m.dark, cx, top + 0.18, z1 - 0.05); box(g, W * 0.55, 0.16, 0.02, m.glowY, cx, top + 0.18, z1 - 0.01); }
    else if (p === 'flags') { for (let i = 0; i < 3; i++) { const x = cx - W * 0.35 + i * W * 0.35; cyl(g, 0.015, 0.02, 1.2, m.metal, x, top + 0.6, roofZ - D * 0.2); flagCloth(g, i === 1 ? m.seflag || m.prim : m.prim, 0.28, 0.18, x, top + 1.08, roofZ - D * 0.2); } }
    else if (p === 'solar') { for (let i = 0; i < 3; i++) box(g, W * 0.24, 0.03, D * 0.45, m.panel, cx - W * 0.3 + i * W * 0.3, top + 0.12, roofZ, { rx: -0.35 }); }
    else if (p === 'guns') { const t = new THREE.Group(); t.position.set(cx + W * 0.25, top, roofZ); g.add(t); cyl(t, 0.18, 0.2, 0.14, m.concrete, 0, 0.07, 0); box(t, 0.22, 0.14, 0.22, m.metal, 0, 0.2, 0); for (const x of [-0.04, 0.04]) cyl(t, 0.018, 0.018, 0.45, m.steel, x, 0.22, 0.3, { rx: Math.PI / 2, seg: 6 }); g.userData.spin = g.userData.spin || t; }
    else if (p === 'planter') { for (const s of [-1, 1]) { box(g, 0.45, 0.18, 0.3, m.concrete, cx + s * W * 0.38, 0.09, z1 + 0.35); ball(g, 0.2, m.green || m.olive, cx + s * W * 0.38, 0.32, z1 + 0.35, { seg: 8 }); } }
    else if (p === 'vents') { for (let i = 0; i < 2; i++) { box(g, 0.4, 0.3, 0.4, m.metal, cx - W * 0.2 + i * W * 0.4, top + 0.15, roofZ - D * 0.15); cyl(g, 0.14, 0.14, 0.04, m.dark, cx - W * 0.2 + i * W * 0.4, top + 0.32, roofZ - D * 0.15, { seg: 10 }); } }
    else if (p === 'holo') { const h = new THREE.Group(); h.position.set(cx - W * 0.25, top + 0.55, roofZ); g.add(h); add(h, new THREE.OctahedronGeometry(0.22), m.glowB, 0, 0, 0); add(h, new THREE.TorusGeometry(0.34, 0.012, 6, 24), m.glowY, 0, 0, 0, { rx: Math.PI / 2 }); cyl(g, 0.12, 0.16, 0.12, m.dark, cx - W * 0.25, top + 0.06, roofZ); if (!g.userData.spin) g.userData.spin = h; else (g.userData.spin2 = h); }
  }
}
// Fold every part that never moves into one mesh per material, so a building costs a handful of draw calls instead of
// dozens. Anything an animation reaches through userData (dishes, crates, flags, lights) is left alone.
export function mergeStatic(root) {
  const keep = new Set(), mark = o => o && o.isObject3D && o.traverse(c => keep.add(c));
  for (const v of Object.values(root.userData)) (Array.isArray(v) ? v : [v]).forEach(mark);
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), drop = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || keep.has(o) || Array.isArray(o.material) || o.userData.wave || o.morphTargetInfluences) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.normal || !g.attributes.uv) return;
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = o.material.uuid + (o.castShadow ? 's' : '');
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, list: [] });
    groups.get(key).list.push(g); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const { mat, cast, list } of groups.values()) {
    const n = list.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of list) { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); uv.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.userData.merged = true; root.add(mesh);
  }
}

// ---------------------------------------------------------------- people and vehicles
// ONE FIGURE FOR THE WHOLE GAME (GC 0.27). The look is the station's people (js/orbit/parts.js buildFigure): a 1.8 m person of
// rounded parts, tapered limbs, a face, hair, hands and shoes, each job in its own clothes and kit. The joints are the base's:
// hips, knees, shoulders, elbows and a head that turn, so one figure can walk, run, salute, work, and bring a rifle up to aim.
// It is modelled in metres and built at the base's size (half a unit tall). Soldiers carry a rifle: slung on the back at ease,
// across the chest at the ready, at the shoulder to aim (poseKit).
const PK = 0.5 / 1.8;
const PGEO = new Map(), pgeo = (key, make) => { let g = PGEO.get(key); if (!g) PGEO.set(key, (g = make())); return g; };     // every person shares these shapes
const limbG = (rt, rb, len) => pgeo(`l${rt},${rb},${len}`, () => new THREE.CylinderGeometry(rt * PK, rb * PK, len * PK, 8).translate(0, -len * PK / 2, 0));     // hangs from its joint
const tubeG = (rt, rb, h, sz = 1, seg = 10) => pgeo(`t${rt},${rb},${h},${sz},${seg}`, () => new THREE.CylinderGeometry(rt * PK, rb * PK, h * PK, seg).scale(1, 1, sz));
const ballG = (r, sx = 1, sy = 1, sz = 1, th = Math.PI) => pgeo(`b${r},${sx},${sy},${sz},${th}`, () => new THREE.SphereGeometry(r * PK, 10, 7, 0, Math.PI * 2, 0, th).scale(sx, sy, sz));
const boxG = (w, h, d) => pgeo(`x${w},${h},${d}`, () => new THREE.BoxGeometry(w * PK, h * PK, d * PK));
const pput = (g, geo, mat, x = 0, y = 0, z = 0, o) => add(g, geo, mat, x * PK, y * PK, z * PK, o);
const joint = (parent, x, y, z) => { const p = new THREE.Group(); p.position.set(x * PK, y * PK, z * PK); parent.add(p); return p; };
// the people's own colours, made once for a set of materials: skin and hair in a few tones, and what is worked out from the uniform
function peopleMats(m) {
  if (m._people) return m._people;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...o }), of = (mat, k) => std('#' + mat.color.clone().multiplyScalar(k).getHexString());
  return (m._people = {
    skin: ['#e0b48c', '#8d5a3c', '#f0c8a4', '#b97f58', '#c99670'].map((c) => std(c)), hair: ['#3a2a1c', '#17120e', '#b98a4a', '#8a8a90'].map((c) => std(c)), eye: std('#1c1a1a'),
    legs: of(m.uniform, 0.78), kit: of(m.uniform, 0.62), trousers: ['#4a4f58', '#33415a', '#6a5a48'].map((c) => std(c)), shoe: std('#26262a'),
    gun: std('#1c1e20', { metalness: 0.5, roughness: 0.45 }), wood: std('#5a4630'), visor: std('#1a2228', { metalness: 0.4, roughness: 0.25 }),
    plate: std('#3a4048', { metalness: 0.45, roughness: 0.45 }), plateDark: std('#262b31', { metalness: 0.4, roughness: 0.5 }), lamp: std('#06202a', { emissive: '#59e0ff', emissiveIntensity: 1.2 }),
    belt: std('#3a3026'),
  });
}
const CIVS = { civ0: { skin: 0, hair: 0, style: 'short', legs: 0 }, civ1: { skin: 1, hair: 1, style: 'long', legs: 1 }, civ2: { skin: 2, hair: 2, style: 'bun', legs: 2, skirt: true } };
// kind: 'troop' (the infantry), 'vg' (a Vanguard), 'eng' (an engineer), 'inspector', 'civ0' 'civ1' 'civ2' (citizens)
export function makePerson(m, kind = 'troop') {
  const P = peopleMats(m), vg = kind === 'vg', civ = kind.startsWith('civ'), eng = kind === 'eng', insp = kind === 'inspector', armed = !civ && !eng && !insp;
  const C = civ ? CIVS[kind] || CIVS.civ0 : null;
  const skin = P.skin[civ ? C.skin : vg ? 3 : eng ? 0 : insp ? 2 : 4];
  const top = insp ? m.coat : vg ? P.plate : civ ? m[kind] || m.civ0 : eng ? m.engSuit : m.uniform;
  const legs = insp ? m.coat : vg ? P.plateDark : civ ? P.trousers[C.legs] : eng ? m.engSuit : P.legs;
  const kit = vg ? m.prim : P.kit, shoes = armed ? m.boots : P.shoe, glove = armed ? m.boots : skin;
  const g = new THREE.Group();
  // a leg: the thigh from the hip, the shin and the shoe from the knee
  const leg = (s) => {
    const p = joint(g, s * 0.1, 0.9, 0); pput(p, limbG(0.09, 0.074, 0.44), legs);
    const kn = joint(p, 0, -0.42, 0); p.userData.knee = kn;
    pput(kn, limbG(0.072, 0.058, 0.42), legs); pput(kn, pgeo('shoe', () => new THREE.SphereGeometry(0.075 * PK, 8, 5).scale(1, 0.62, 1.75)), shoes, 0, -0.4, 0.05);
    if (armed) pput(kn, boxG(0.12, 0.13, 0.05), kit, 0, -0.03, 0.06);     // a knee pad
    return p;
  };
  // an arm: the shoulder and upper arm, then the forearm and hand from the elbow
  const arm = (s) => {
    const p = joint(g, s * 0.235, 1.41, 0); pput(p, ballG(0.085, 1, 0.9, 0.9), top); pput(p, limbG(0.058, 0.05, 0.3), top);
    const el = joint(p, 0, -0.29, 0); p.userData.elbow = el;
    pput(el, limbG(0.05, 0.044, 0.28), top); pput(el, ballG(0.05), glove, 0, -0.3, 0);
    if (vg) pput(p, ballG(0.125, 1, 0.75, 1.1), m.prim, s * 0.02, 0.03, 0);     // a Vanguard's shoulder plate, in the fleet's colour
    return p;
  };
  const parts = { legL: leg(-1), legR: leg(1), armL: arm(-1), armR: arm(1) };
  if (!civ && !insp && !vg) {     // the armband on both arms, the crest on the left shoulder
    for (const a of [parts.armL, parts.armR]) pput(a, tubeG(0.064, 0.062, 0.07, 1, 8), m.armband, 0, -0.17, 0, { cast: false });
    if (m.crestOn && !eng) { const c = plane(parts.armL, 0.09 * PK, 0.09 * PK, m.logo, -0.07 * PK, -0.07 * PK, 0); c.rotation.y = -Math.PI / 2; }
  }
  pput(g, tubeG(0.158, 0.15, 0.18, 0.72), legs, 0, 0.88, 0);
  parts.torso = pput(g, tubeG(0.2, 0.158, 0.56, 0.62), top, 0, 1.16, 0);
  pput(g, tubeG(0.05, 0.056, 0.1, 1, 8), skin, 0, 1.47, 0);
  const head = parts.head = joint(g, 0, 1.63, 0);
  pput(head, ballG(0.118, 1, 1.12, 1), skin); for (const s of [-1, 1]) pput(head, boxG(0.026, 0.03, 0.02), P.eye, s * 0.045, 0.02, 0.108, { cast: false });
  if (civ) {
    const hair = P.hair[C.hair];
    pput(head, ballG(0.126, 1, 1.1, 1, 1.7), hair, 0, 0.025, -0.018);
    if (C.style === 'long') pput(head, boxG(0.2, 0.3, 0.07), hair, 0, -0.13, -0.1);
    if (C.style === 'bun') pput(head, ballG(0.06), hair, 0, 0.13, -0.09);
    if (C.skirt) pput(g, tubeG(0.16, 0.25, 0.46, 0.78), top, 0, 0.7, 0);
    pput(g, tubeG(0.166, 0.164, 0.05, 0.72), P.belt, 0, 0.95, 0, { cast: false });
  } else if (insp) {     // a long coat, a peaked cap, a clipboard
    pput(g, tubeG(0.17, 0.24, 0.5, 0.72), m.coat, 0, 0.68, 0);
    pput(head, tubeG(0.126, 0.118, 0.07, 1, 10), m.cap, 0, 0.115, 0); pput(head, tubeG(0.148, 0.134, 0.03, 1, 10), m.cap, 0, 0.165, 0); pput(head, boxG(0.17, 0.016, 0.1), m.coat, 0, 0.085, 0.13);
    pput(parts.armR.userData.elbow, boxG(0.2, 0.26, 0.015), m.paper, 0, -0.2, 0.08);
  } else if (eng) {     // a hard hat, a hi-vis vest with its band, a tool belt
    pput(head, ballG(0.138, 1, 0.95, 1.05, Math.PI / 2), m.hardhat, 0, 0.055, 0); pput(head, tubeG(0.16, 0.16, 0.014, 1.1), m.hardhat, 0, 0.06, 0.01);
    pput(g, tubeG(0.207, 0.168, 0.36, 0.64), m.vest, 0, 1.22, 0); pput(g, tubeG(0.209, 0.2, 0.045, 0.64), m.white, 0, 1.2, 0, { cast: false });
    pput(g, tubeG(0.172, 0.17, 0.07, 0.74), P.belt, 0, 0.93, 0); pput(g, boxG(0.08, 0.1, 0.06), P.wood, 0.15, 0.9, 0.06);
  } else {
    // a soldier: a helmet with a dark visor band, a vest, a pack; the Vanguard heavier, plated, trimmed in the fleet's colour, a lamp on the pack
    const helmet = vg ? P.plate : m.helmet;
    pput(head, ballG(0.142, 1, 1.06, 1.06, vg ? 2.35 : 2.1), helmet, 0, 0.02, -0.005); pput(head, boxG(0.2, 0.05, 0.04), vg ? P.lamp : P.visor, 0, -0.01, 0.115, { cast: false });
    pput(g, tubeG(0.216, 0.18, 0.36, 0.72), vg ? P.plateDark : kit, 0, 1.24, 0); pput(g, boxG(0.26, 0.36, 0.14), vg ? P.plateDark : kit, 0, 1.22, -0.17);
    for (const s of [-1, 1]) pput(g, boxG(0.1, 0.11, 0.05), kit, s * 0.1, 0.99, 0.12);     // pouches on the belt
    if (vg) {
      pput(head, boxG(0.045, 0.035, 0.27), m.prim, 0, 0.165, -0.01, { cast: false });     // a stripe over the helmet
      pput(g, tubeG(0.22, 0.21, 0.06, 0.72), m.prim, 0, 1.39, 0, { cast: false }); pput(g, tubeG(0.174, 0.172, 0.06, 0.74), m.prim, 0, 0.95, 0, { cast: false });     // collar and belt
      pput(g, tubeG(0.008, 0.008, 0.5, 1, 5), P.gun, 0.1, 1.62, -0.2, { cast: false }); pput(g, boxG(0.06, 0.05, 0.03), P.lamp, -0.07, 1.36, -0.245, { cast: false });     // an aerial and a lamp on the pack
    }
  }
  if (armed) {     // the rifle: receiver, barrel, stock, magazine, sight; built along +z about its grip. Where it is held is the pose's business (poseKit)
    const gun = parts.gun = new THREE.Group(); g.add(gun);
    pput(gun, boxG(0.05, 0.09, 0.44), P.gun, 0, 0, 0.1); pput(gun, pgeo('barrel', () => new THREE.CylinderGeometry(0.016 * PK, 0.016 * PK, 0.3 * PK, 6).rotateX(Math.PI / 2)), P.gun, 0, 0.015, 0.46);
    pput(gun, boxG(0.045, 0.1, 0.24), vg ? P.gun : P.wood, 0, -0.02, -0.22); pput(gun, boxG(0.04, 0.14, 0.06), P.gun, 0, -0.1, 0.12); pput(gun, boxG(0.02, 0.035, 0.1), P.gun, 0, 0.06, 0.08);
    if (vg) pput(gun, boxG(0.03, 0.03, 0.03), P.lamp, 0, 0.015, 0.6, { cast: false });
  }
  g.userData.parts = parts; poseKit(g, 'stand');
  return g;
}
// What a pose needs beyond the joints the view turns itself: the knees, and where the rifle is.
//   act: 'aim' (the rifle at the shoulder), 'ready' (held across the chest: this also places the arms), anything else (slung on the back)
//   ph: the stride's phase for 'walk' and 'run', the same number the hips swing by (the leg coming forward bends at the knee)
export function poseKit(g, act, ph = 0, legs = act) {
  const p = g.userData.parts, kL = p.legL.userData.knee, kR = p.legR.userData.knee;
  const k = legs === 'run' ? 1.25 : legs === 'walk' ? 0.85 : 0, q = legs === 'run' ? ph * 1.4 : ph;
  kL.rotation.x = k ? Math.max(0, -Math.cos(q)) * k + 0.08 : 0; kR.rotation.x = k ? Math.max(0, Math.cos(q)) * k + 0.08 : 0;
  const gun = p.gun; if (!gun) return;
  // the angles put the right hand on the grip and the left under the barrel (worked out against the joints' own lengths)
  const A = (arm, x, z, ex, ez = 0) => { arm.rotation.set(x, 0, z); arm.userData.elbow.rotation.set(ex, 0, ez); };
  if (act === 'aim') { gun.position.set(0.12 * PK, 1.39 * PK, 0.2 * PK); gun.rotation.set(0, 0, 0); A(p.armR, -0.3, 0.3, -2.45, -0.5); A(p.armL, -1.4, 0.6, -0.15); p.head.rotation.set(0.08, 0, -0.12); }
  else if (act === 'ready') { gun.position.set(0.16 * PK, 1.13 * PK, 0.17 * PK); gun.rotation.set(0.3, -0.45, 0, 'YXZ'); A(p.armR, 0.45, -0.3, -1.75); A(p.armL, -0.6, 0.55, -0.25); }
  else { gun.position.set(0.02 * PK, 1.25 * PK, -0.275 * PK); gun.rotation.set(-0.95, Math.PI / 2, 0, 'YXZ'); }
}
function makeForklift0(m) {
  const g = new THREE.Group();
  box(g, 0.3, 0.16, 0.42, m.lift, 0, 0.13, -0.04);
  for (const [x, z] of [[-0.15, 0.1], [0.15, 0.1], [-0.15, -0.18], [0.15, -0.18]]) cyl(g, 0.06, 0.06, 0.05, m.rubber, x, 0.06, z, { rz: Math.PI / 2, seg: 10 });
  for (const x of [-0.1, 0.1]) box(g, 0.03, 0.55, 0.03, m.steel, x, 0.32, 0.19);
  for (const x of [-0.07, 0.07]) box(g, 0.03, 0.02, 0.3, m.steel, x, 0.06, 0.34);
  for (const [x, z] of [[-0.13, -0.02], [0.13, -0.02], [-0.13, -0.22], [0.13, -0.22]]) box(g, 0.02, 0.32, 0.02, m.dark, x, 0.37, z);
  box(g, 0.3, 0.02, 0.24, m.lift, 0, 0.53, -0.12);
  box(g, 0.1, 0.12, 0.07, m.civ1, 0, 0.3, -0.12); ball(g, 0.04, m.skin || m.civ0, 0, 0.4, -0.12, { seg: 8 }); box(g, 0.085, 0.025, 0.085, m.lift, 0, 0.44, -0.12);   // a citizen driver in a hard hat
  box(g, 0.05, 0.05, 0.05, m.glowY, 0, 0.56, -0.12);
  const cargo = new THREE.Group(); g.add(cargo); box(cargo, 0.22, 0.18, 0.2, m.crate, 0, 0.17, 0.36); g.userData.cargo = cargo;
  return g;
}
function makeTruck0(m) {
  const g = new THREE.Group();
  box(g, 0.34, 0.06, 0.82, m.dark, 0, 0.12, 0);
  box(g, 0.34, 0.13, 0.24, m.prim, 0, 0.195, 0.28); box(g, 0.34, 0.03, 0.24, m.prim, 0, 0.385, 0.28); box(g, 0.34, 0.12, 0.03, m.prim, 0, 0.31, 0.175);
  for (const x of [-0.16, 0.16]) for (const z of [0.39, 0.17]) box(g, 0.02, 0.12, 0.02, m.prim, x, 0.31, z);
  box(g, 0.3, 0.11, 0.012, m.glass, 0, 0.315, 0.397); box(g, 0.1, 0.1, 0.07, m.civ1, -0.07, 0.3, 0.27); ball(g, 0.038, m.skin || m.civ0, -0.07, 0.345, 0.28, { seg: 8 }); box(g, 0.08, 0.04, 0.01, m.glowY, -0.1, 0.2, 0.405); box(g, 0.08, 0.04, 0.01, m.glowY, 0.1, 0.2, 0.405);   // a citizen at the wheel; the headlights (hidden behind this comment since 0.1.0)
  box(g, 0.36, 0.06, 0.5, m.primDark, 0, 0.18, -0.12);
  const cargo = new THREE.Group(); g.add(cargo); for (let i = 0; i < 4; i++) box(cargo, 0.15, 0.13, 0.2, m.crate, -0.08 + (i % 2) * 0.16, 0.28, -0.24 + Math.floor(i / 2) * 0.22);
  g.userData.cargo = cargo;
  for (const [x, z] of [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.1], [0.18, -0.1], [-0.18, -0.28], [0.18, -0.28]]) cyl(g, 0.07, 0.07, 0.06, m.rubber, x, 0.07, z, { rz: Math.PI / 2, seg: 10 });
  return g;
}
function makeLRV0(m) {   // fast recon vehicle: open frame, roll cage, a mounted gun
  const g = new THREE.Group();
  box(g, 0.36, 0.1, 0.7, m.olive, 0, 0.16, 0); box(g, 0.34, 0.08, 0.2, m.oliveDark, 0, 0.24, 0.24);
  for (const x of [-0.15, 0.15]) { box(g, 0.025, 0.24, 0.025, m.steel, x, 0.33, 0.05); box(g, 0.025, 0.2, 0.025, m.steel, x, 0.31, -0.25); box(g, 0.025, 0.025, 0.32, m.steel, x, 0.45, -0.1); }
  box(g, 0.34, 0.02, 0.02, m.glass, 0, 0.36, 0.13);
  cyl(g, 0.04, 0.04, 0.06, m.steel, 0, 0.5, -0.12); box(g, 0.025, 0.025, 0.28, m.dark, 0, 0.52, 0.0);
  for (const [x, z] of [[-0.2, 0.23], [0.2, 0.23], [-0.2, -0.23], [0.2, -0.23]]) cyl(g, 0.09, 0.09, 0.07, m.rubber, x, 0.09, z, { rz: Math.PI / 2, seg: 12 });
  box(g, 0.06, 0.03, 0.01, m.glowY, -0.12, 0.2, 0.355); box(g, 0.06, 0.03, 0.01, m.glowY, 0.12, 0.2, 0.355);
  return g;
}
function makeTank0(m) {
  const g = new THREE.Group();
  for (const x of [-0.24, 0.24]) { box(g, 0.14, 0.16, 0.95, m.rubber, x, 0.09, 0); box(g, 0.15, 0.04, 0.9, m.oliveDark, x, 0.19, 0); }
  box(g, 0.38, 0.16, 0.85, m.olive, 0, 0.22, 0); box(g, 0.4, 0.04, 0.3, m.oliveDark, 0, 0.3, 0.32, { rx: -0.3 });
  const turret = new THREE.Group(); turret.position.set(0, 0.32, -0.05); g.add(turret);
  box(turret, 0.32, 0.14, 0.38, m.olive, 0, 0.07, 0); cyl(turret, 0.03, 0.035, 0.6, m.oliveDark, 0, 0.08, 0.45, { rx: Math.PI / 2 });
  cyl(turret, 0.05, 0.05, 0.05, m.steel, 0.08, 0.17, -0.06); box(turret, 0.08, 0.02, 0.01, m.hazard, -0.1, 0.1, 0.19);
  g.userData.turret = turret;
  return g;
}
function makeCrate0(m) {
  const g = new THREE.Group(); box(g, 0.3, 0.26, 0.3, m.crate, 0, 0.13, 0); box(g, 0.31, 0.05, 0.31, m.hazard, 0, 0.19, 0); return g;
}
function makeDropship0(m) {
  const g = new THREE.Group();
  box(g, 0.8, 0.65, 2.3, m.dship, 0, 0.75, 0); box(g, 0.7, 0.45, 0.5, m.glass, 0, 0.85, 1.25, { rx: 0.3 });
  box(g, 0.35, 0.3, 1.4, m.dship, 0, 0.95, -1.7); box(g, 0.06, 0.6, 0.6, m.dship, 0, 1.3, -2.25);
  box(g, 1.2, 0.05, 0.4, m.dship, 0, 1.05, -2.25);
  box(g, 3.0, 0.08, 0.6, m.dship, 0, 1.05, -0.2);
  const engines = [];
  for (const x of [-1.5, 1.5]) { const e = cyl(g, 0.22, 0.22, 0.7, m.steel, x, 1.0, -0.2, { rx: Math.PI / 2 }); engines.push(e); box(g, 0.3, 0.06, 0.3, m.glowB, x, 0.78, -0.2); }
  for (const x of [-0.35, 0.35]) box(g, 0.05, 0.4, 1.5, m.steel, x, 0.22, 0);
  box(g, 0.82, 0.04, 2.0, m.hazard, 0, 0.42, 0.05);
  box(g, 0.08, 0.06, 0.08, m.glowR, -1.5, 1.1, 0.15); box(g, 0.08, 0.06, 0.08, m.glowG, 1.5, 1.1, 0.15);
  g.userData.engines = engines;
  return g;
}

// (GC 0.46) THE BASE'S VEHICLES ARE MODELS TOO. The scout car and the dropship are the very ones the ground game shows
// (veh_lrv, veh_dropship), fitted to the size the base draws them at and dressed in the fleet's colours. The truck, the forklift,
// the tank and the crate are made in Blender from their plans, like the buildings. Wheels that turn, turrets, cargo, lights and
// glass stay the game's own. plain: the old all-code vehicle, as the plans are taken from.
const VEH_FILE = { lrv: 'veh_lrv', dropship: 'veh_dropship' };
function vehicle(kind, g, m, plain) {
  g.userData.veh = kind; if (plain) return g;
  const d = BLD.veh[VEH_FILE[kind]];
  if (d) {
    const solid = structural(g); if (!solid.size) return g;
    g.updateMatrixWorld(true); const was = new THREE.Box3(); for (const o of solid) was.expandByObject(o);
    const cache = m._bld ||= new Map(); let geo = cache.get('fit-' + kind);
    if (!geo) {
      const u = m.uniform ? m.uniform.color : new THREE.Color('#6b7a5a'), dk = (f) => u.clone().multiplyScalar(f), remap = { uniform: u, uniform_dark: dk(0.78), kit: dk(0.62) };
      if (m.prim) remap.trim = m.prim.color; if (m.armband) remap.armband = m.armband.color;
      geo = staticGeo(d, remap); geo.computeBoundingBox(); const b = geo.boundingBox, k = (was.max.z - was.min.z) / (b.max.z - b.min.z);     // (the same length, nose to tail)
      geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(k, k, k); geo.translate((was.min.x + was.max.x) / 2, was.min.y, (was.min.z + was.max.z) / 2);
      cache.set('fit-' + kind, geo);
    }
    for (const o of solid) o.parent.remove(o);
    // (player feedback on 0.99.12: the supply craft "looks like the old model and the new model are there at the same time
    // overlapping"; Ramzies, 1 December 2026: "use the nicer looking model for the pelican") the dropship is its model alone:
    // the old craft's engines, canopy and lights were kept as live parts and went on being drawn over it
    if (kind === 'dropship') { for (const o of [...g.children]) g.remove(o); g.userData.engines = []; }
    m.model ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m.model); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.model3 = true; g.add(mesh);
  } else if (BLD.data.has('veh-' + kind)) modelled(g, m, 'veh-' + kind);
  return g;
}
export const makeForklift = (m, plain) => vehicle('forklift', makeForklift0(m), m, plain);
export const makeTruck = (m, plain) => vehicle('truck', makeTruck0(m), m, plain);
export const makeLRV = (m, plain) => vehicle('lrv', makeLRV0(m), m, plain);
export const makeTank = (m, plain) => vehicle('tank', makeTank0(m), m, plain);
export const makeCrate = (m, plain) => vehicle('crate', makeCrate0(m), m, plain);
export const makeDropship = (m, plain) => vehicle('dropship', makeDropship0(m), m, plain);
