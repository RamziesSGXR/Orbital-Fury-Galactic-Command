// THE FLEET BATTLE'S EFFECTS, the pieces view.js draws with (GC 0.99.2; docs/vision/space-battle.md, section 4, "Effects"):
//   hullMaterial  the hull's paint and light, and its damage drawn on it where it is: holes (a dark pit with a glowing rim
//                 while it is hot), scorch round them, the parts knocked out gone dark, lights that flicker on a ship badly
//                 hurt, and for a wreck's piece the cut along its seam (the rest of the hull not drawn, the cut glowing)
//   Ribbons       drive plumes and trails: strips that turn to face the camera, bright at the head and fading behind
//   Glows         points of light, each its own size and colour (missile heads, drive points, sparks, muzzle gas)
//   Puffs         a few hundred particles at a time, flying and fading: sparks, the white jets of venting, muzzle gas
//   shieldMaterial our light shield: a clear pale skin that flares where it is hit, a ring spreading from it, and a
//                 flash over all of it when it drops
// Restraint, as the guide says: a short flash, then wreckage; busy in a battle's thick, never blinding.
import * as THREE from '../vendor/three.js';

export const MAXH = 12, MAXD = 6;      // holes and dark parts a hull can show at once

export function hullMaterial(env, share = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.5, envMap: env, envMapIntensity: 0.55 });
  m.defines = { GC_NOGLOW: '' };     // (GC 0.99.13: it lights its own, dimmed by damage; not again by surface.js)
  const U = m.userData;
  if (share) for (const k of ['glow', 'burn', 'flick', 'holes', 'heat', 'dark']) U[k] = share.userData[k];
  else {
    U.glow = { value: 2.4 }; U.burn = { value: 0 }; U.flick = { value: 1 };
    U.holes = { value: Array.from({ length: MAXH }, () => new THREE.Vector4()) }; U.heat = { value: new Float32Array(MAXH) };
    U.dark = { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) };
  }
  U.clip = { value: new THREE.Vector4(0, 0, 0, 0) }; U.seam = { value: 0 };
  m.customProgramCacheKey = () => 'sphull2';
  m.onBeforeCompile = (sh) => {
    const V = m.userData;
    Object.assign(sh.uniforms, { uGlow: V.glow, uBurn: V.burn, uFlick: V.flick, uHoles: V.holes, uHeat: V.heat, uDark: V.dark, uClip: V.clip, uSeam: V.seam });
    sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\nvarying vec3 vWorldP;\nvarying vec3 vLocalP;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGlow = aGlow;\nvLocalP = position;\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform float uGlow; uniform float uBurn; uniform float uFlick; uniform vec4 uHoles[${MAXH}]; uniform float uHeat[${MAXH}]; uniform vec4 uDark[${MAXD}]; uniform vec4 uClip; uniform float uSeam;
varying float vGlow; varying vec3 vWorldP; varying vec3 vLocalP;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
float dCore = 0.0, dScorch = 0.0, dHot = 0.0, dPit = 0.0, dDark = 0.0, dSeam = 0.0;
if (uClip.w > 0.5) {      // a wreck's piece: only its own length of the hull, cut raggedly
  float jag = (sin(vLocalP.x * 0.23 + vLocalP.y * 0.19) + sin(vLocalP.y * 0.37 - vLocalP.x * 0.29) + 0.6 * sin(vLocalP.x * 0.9 + vLocalP.y * 1.1)) * uClip.z;
  float zz = vLocalP.z + jag;
  if (zz < uClip.x || zz > uClip.y) discard;
  dSeam = 1.0 - smoothstep(0.0, 2.5, min(zz - uClip.x, uClip.y - zz));
}
for (int i = 0; i < ${MAXH}; i++) {
  vec4 h = uHoles[i]; if (h.w <= 0.0) continue;
  vec3 q = (vWorldP - h.xyz) / h.w;
  float d = length(q) + 0.11 * sin(q.x * 5.0 + q.y * 3.0) * sin(q.z * 4.0 - q.y * 2.0);
  float core = 1.0 - smoothstep(0.24, 0.32, d);
  dCore = max(dCore, core);
  dScorch = max(dScorch, 1.0 - smoothstep(0.34, 1.0, d));
  dHot = max(dHot, uHeat[i] * (1.0 - smoothstep(0.0, 0.09, abs(d - 0.3))));
  dPit = max(dPit, uHeat[i] * core);
}
for (int i = 0; i < ${MAXD}; i++) { vec4 z = uDark[i]; if (z.w <= 0.0) continue; dDark = max(dDark, 1.0 - smoothstep(0.55, 1.0, distance(vWorldP, z.xyz) / z.w)); }
if (!gl_FrontFacing) diffuseColor.rgb *= 0.1;
diffuseColor.rgb *= (1.0 - 0.5 * uBurn * (1.0 - vGlow)) * (1.0 - 0.6 * dScorch) * (1.0 - 0.94 * dCore) * (1.0 - 0.4 * dDark);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, max(dCore, 0.7 * dScorch));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - max(dCore, 0.5 * dScorch);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vColor.rgb * vGlow * uGlow * uFlick * (1.0 - dDark) * (1.0 - dCore);
totalEmissiveRadiance += vec3(1.0, 0.4, 0.09) * (dHot * 2.4 + dPit * 0.5 + dSeam * uSeam * 2.2);`);
  };
  return m;
}
// (GC 0.99.12) GRAPHICS LOW's hull: the same paint and the same damage (the very same uniforms, shared) but lit plainly, with no
// shine and no reflection; it costs a weak machine much less where the hulls fill the screen. Given a plain one, the shining
// one back
export function hullTwin(m, env) {
  const t = m.isMeshStandardMaterial ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.5, envMap: env, envMapIntensity: 0.55 });
  t.userData = m.userData; t.onBeforeCompile = m.onBeforeCompile; t.side = m.side; t.defines = { ...(m.defines || {}) }; t.customProgramCacheKey = () => (t.isMeshLambertMaterial ? 'sphull2L' : 'sphull2');
  return t;
}

// ---------------------------------------------------------------- ribbons: plumes and trails
// pts: an array of THREE.Vector3, tail first, head last. Width at the head and the tail (scene units); never thinner on
// screen than minPx pixels. Colour fades from the head (bright) to the tail (dark): additive, so dark is gone.
export class Ribbons {
  constructor(parent, max = 14000) {
    this.max = max; this.pos = new Float32Array(max * 18); this.col = new Float32Array(max * 18); this.n = 0;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false; parent.add(this.mesh);
    this._s = []; this._w = []; this._c = [];
  }
  begin(camera, h) { this.n = 0; this.cam = camera.position; this.pxk = 2 * Math.tan(camera.fov * Math.PI / 360) / h; }
  strip(pts, wHead, wTail, r, g, b, bright = 1, minPx = 1.2, pow = 1.6) {
    const n = pts.length; if (n < 2 || this.n + n > this.max) return;
    const C = this.cam, S = this._s, W = this._w, Cc = this._c, P = this.pos, Q = this.col;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
      const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, vx = C.x - p.x, vy = C.y - p.y, vz = C.z - p.z;
      let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const sl = Math.hypot(sx, sy, sz) || 1;
      const k = i / (n - 1), dist = Math.hypot(vx, vy, vz), wMin = dist * this.pxk * minPx, w0 = wTail + (wHead - wTail) * k, w = Math.max(w0, wMin) * 0.5;
      S[i * 3] = sx / sl * w; S[i * 3 + 1] = sy / sl * w; S[i * 3 + 2] = sz / sl * w;
      const f = Math.pow(k, pow) * bright * Math.min(1, w0 / Math.max(1e-6, w * 2) + 0.35);      // (thinner than a pixel: dimmer, not wider)
      Cc[i] = f;
    }
    let o = this.n * 18;
    for (let i = 1; i < n; i++) {
      const a = pts[i - 1], c = pts[i], j = (i - 1) * 3, l = i * 3, fa = Cc[i - 1], fc = Cc[i];
      const ax0 = a.x - S[j], ay0 = a.y - S[j + 1], az0 = a.z - S[j + 2], ax1 = a.x + S[j], ay1 = a.y + S[j + 1], az1 = a.z + S[j + 2];
      const cx0 = c.x - S[l], cy0 = c.y - S[l + 1], cz0 = c.z - S[l + 2], cx1 = c.x + S[l], cy1 = c.y + S[l + 1], cz1 = c.z + S[l + 2];
      P[o] = ax0; P[o + 1] = ay0; P[o + 2] = az0; P[o + 3] = ax1; P[o + 4] = ay1; P[o + 5] = az1; P[o + 6] = cx0; P[o + 7] = cy0; P[o + 8] = cz0;
      P[o + 9] = cx0; P[o + 10] = cy0; P[o + 11] = cz0; P[o + 12] = ax1; P[o + 13] = ay1; P[o + 14] = az1; P[o + 15] = cx1; P[o + 16] = cy1; P[o + 17] = cz1;
      for (let q = 0; q < 6; q++) { const f = q === 2 || q === 3 || q === 5 ? fc : fa; Q[o + q * 3] = r * f; Q[o + q * 3 + 1] = g * f; Q[o + q * 3 + 2] = b * f; }
      o += 18;
    }
    this.n += n - 1;
  }
  end() { this.geo.setDrawRange(0, this.n * 6); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; }
}

// ---------------------------------------------------------------- points of light, each its own size (scene units), colour and alpha
// (additive: light; normal blending: gas, white in the sun)
export class Glows {
  constructor(parent, tex, max = 6000, blending = THREE.AdditiveBlending) {
    this.max = max; this.n = 0; this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.sz = new Float32Array(max * 3);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aSz', new THREE.BufferAttribute(this.sz, 3));
    const normal = blending === THREE.NormalBlending;
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uScale: { value: 400 } }, transparent: true, depthWrite: false, blending, toneMapped: false, vertexColors: true,
      vertexShader: 'attribute vec3 aSz; uniform float uScale; varying vec3 vC; varying float vA; varying float vO; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float px = aSz.x * uScale / max(0.001, -mv.z); vA = clamp(px / max(aSz.y, 0.001), 0.0, 1.0); vO = aSz.z; gl_PointSize = max(px, aSz.y); vC = color; gl_Position = projectionMatrix * mv; }',
      fragmentShader: normal ? 'uniform sampler2D map; varying vec3 vC; varying float vA; varying float vO; void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * t.r * min(1.0, vA + 0.25) * vO); }'
        : 'uniform sampler2D map; varying vec3 vC; varying float vA; varying float vO; void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb * t.a * (0.35 + 0.65 * vA) * vO, 1.0); }' });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; parent.add(this.pts);
  }
  begin(camera, h) { this.n = 0; this.mat.uniforms.uScale.value = h / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  add(x, y, z, r, g, b, size, minPx = 2, alpha = 1) {
    if (this.n >= this.max) return; const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; this.sz[i * 3] = size; this.sz[i * 3 + 1] = minPx; this.sz[i * 3 + 2] = alpha;
  }
  end() { this.geo.setDrawRange(0, this.n); for (const k of ['position', 'color', 'aSz']) this.geo.attributes[k].needsUpdate = true; }
}

// ---------------------------------------------------------------- particles that fly and fade
// Each: where (scene units), its velocity, how long it lives, its size from start to end, its colour from start to end.
// drag: the share of its speed it keeps each second (gas slows as it spreads; sparks keep going).
export class Puffs {
  constructor(max = 3000) { this.max = max; this.list = []; this.free = []; }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, drag = 1) {
    if (this.list.length >= this.max) return;
    const p = this.free.pop() || {}; Object.assign(p, { x, y, z, vx, vy, vz, life, t: 0, s0, s1, c0, c1, drag }); this.list.push(p);
  }
  step(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) { L[i] = L[L.length - 1]; L.pop(); this.free.push(p); continue; }
      if (p.drag < 1) { const k = Math.pow(p.drag, dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
  }
  draw(glows, light = 1) {
    for (const p of this.list) { const k = p.t / p.life, a = (1 - k) * (k < 0.08 ? k / 0.08 : 1), s = p.s0 + (p.s1 - p.s0) * k, c0 = p.c0, c1 = p.c1;
      glows.add(p.x, p.y, p.z, (c0[0] + (c1[0] - c0[0]) * k) * light, (c0[1] + (c1[1] - c0[1]) * k) * light, (c0[2] + (c1[2] - c0[2]) * k) * light, s, 1.2, a); }
  }
}

// ---------------------------------------------------------------- our light shield
// hits: up to four places on the skin (directions on the unit sphere) with how fresh each is; drop: the whole skin
// flashing as it goes down. Seen only while something is lit on it.
// (GC 0.99.8) bubble: the Talon's strong shield, a full bubble always faintly there while it holds, rippling, thinner as it drains
export function shieldMaterial(col = '#9fe6ff', bubble = false) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(col) }, hits: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, charge: { value: 1 }, drop: { value: 0 }, bubble: { value: bubble ? 1 : 0 }, t: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 c; uniform vec4 hits[4]; uniform float charge; uniform float drop; uniform float bubble; uniform float t; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  float f = 1.0 - abs(dot(vN, vV)), s = 0.0;
  for (int i = 0; i < 4; i++) { vec4 h = hits[i]; if (h.w <= 0.0) continue; float d = distance(vP, h.xyz), age = 1.0 - h.w;
    s += h.w * (exp(-d * d * 14.0) * 1.1 + 0.9 * exp(-pow((d - 0.1 - age * 0.9) * 9.0, 2.0))); }
  float cell = 0.75 + 0.25 * sin(vP.x * 38.0) * sin(vP.y * 38.0 + 1.3) * sin(vP.z * 38.0 + 0.7);
  float a = s * cell * (0.35 + 0.65 * charge) * (0.6 + 0.6 * f) + drop * (0.12 + pow(f, 2.0) * 0.9);
  float rip = 0.7 + 0.3 * sin(vP.y * 9.0 + t * 2.3) * sin(vP.x * 7.0 - t * 1.7);
  a += bubble * charge * (0.02 + pow(f, 2.5) * 0.32) * rip;
  gl_FragColor = vec4(c * a * (0.9 + 0.6 * s), 1.0);
}` });
}

// a soft round glow, for engines, flashes and points
export function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a puff of gas: soft and round, its alpha in the red
export function puffTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// a thin bright ring, for the shock of a blast going out (a flash's sprite with this map)
export function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 40, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.9)'); g.addColorStop(0.82, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// small dark shards of plating (not boxes): a jagged wedge
export function shardGeo() {
  const g = new THREE.BufferGeometry(), v = [0, 0, 0.9, 0.55, 0.1, -0.3, -0.5, 0.15, -0.45, 0.05, -0.12, -0.2, 0.1, 0.35, -0.6];
  const idx = [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2, 1, 4, 2, 0, 4, 1, 0, 2, 4];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
