// CONTACT SHADOWS (GC 0.93 in the ground fight; GC 0.95 shared with FOB Commander). Where things meet (a trooper's boots on the
// ground, a crate against a wall, the foot of a rock or a building, under a vehicle) less of the sky's light gets in. The sun's
// shadow map is far too coarse to show that, so it is worked out from the picture's own depth: at half size, each pixel looks
// round itself within `r` metres for what stands over it (12 looks, turned a little differently pixel by pixel), then the
// speckle is blurred out along the screen's two ways without crossing from a thing onto what is behind it, and laid on as the
// picture is finished (AO_GLSL's aoAt(), before the film curve).
//   const ao = SSAO.make(renderer, W, H, unitsPerMetre)   null where the card cannot (no half-float targets)
//   ao.attach(rt)                                         keep the target's depth (resolved out of its samples) for it
//   ao.size(W, H); ao.run(camera, fog)                    each frame, after the scene is drawn onto the target
//   composite shader: AO_GLSL, with ao.uniforms (tD, tAo, uAoRes, uNF, uAoTol) merged into its own
// ?ao=0 turns them off (to compare), ?ao=<strength> and ?aor=<metres> tune them; window.__noao turns them off from the console.
import * as THREE from './vendor/three.js';

const AO_Q = (() => { try { return location.search + (parent !== self ? parent.location.search : ''); } catch { return ''; } })();
export const AO = { r: +(/[?&]aor=([\d.]+)/.exec(AO_Q) || [])[1] || 2.0, k: +(/[?&]ao=([\d.]+)/.exec(AO_Q) || [])[1] || 1.5 };
export const AO_OFF = /[?&]ao=0(?![.\d])/.test(AO_Q);
export const aoWanted = () => !AO_OFF && !window.__noao;

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LIN = 'uniform vec2 uNF; float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }';

// the half-size contact shadows brought up to the full picture: of the four nearest, those at this pixel's depth
export const AO_GLSL = `uniform sampler2D tD; uniform sampler2D tAo; uniform vec2 uAoRes; uniform vec2 uNF; uniform float uAoTol;
  float aoAt(vec2 uv) {
    float zf = uNF.x * uNF.y / (uNF.y - texture2D(tD, uv).x * (uNF.y - uNF.x)), tol = zf * 0.0012 + uAoTol;
    vec2 hp = uv * uAoRes - 0.5, b = floor(hp), f = fract(hp); float s = 0.0, w = 0.0;
    for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i - (i / 2) * 2), float(i / 2)); vec2 a = textureLod(tAo, (b + o + 0.5) / uAoRes, 0.0).rg;
      float k = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y) * (0.002 + 1.0 / (1.0 + pow(abs(a.g - zf) / tol, 2.0))); s += a.r * k; w += k; }     /* (a leaf half a metre over the ground does not take the ground's shadow) */
    return s / max(w, 1e-4); }`;

export class SSAO {
  static make(r, W, H, m = 1) {
    if (!(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'))) return null;
    try { return new SSAO(r, W, H, m); } catch (err) { console.warn('no contact shadows', err); return null; }
  }
  constructor(r, W, H, m) {
    this.r = r; this.m = m; this.W = W; this.H = H; const w = this.w = Math.max(1, W >> 1), h = this.h = Math.max(1, H >> 1);
    const tgt = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.a = tgt(); this.b = tgt();
    this.occ = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS,
      uniforms: { tD: { value: null }, uNF: { value: new THREE.Vector2(5, 6000) }, uP: { value: new THREE.Vector4(1, 1, 0, 0) }, uRes: { value: new THREE.Vector2(w, h) }, uFull: { value: new THREE.Vector2(W, H) }, uR: { value: AO.r * m }, uK: { value: AO.k }, uFog: { value: new THREE.Vector2(400, 1600) } },
      fragmentShader: `uniform sampler2D tD; uniform vec4 uP; uniform vec2 uRes; uniform vec2 uFull; uniform float uR; uniform float uK; uniform vec2 uFog; varying vec2 vUv; ${LIN}
        vec3 vp(vec2 uv, float z) { vec2 n = uv * 2.0 - 1.0; return vec3(z * (n.x + uP.z) / uP.x, z * (n.y + uP.w) / uP.y, -z); }     // (the lens may be off-centre: setViewOffset)
        vec3 at(vec2 uv) { return vp(uv, lin(textureLod(tD, uv, 0.0).x)); }     // (explicit level: looked up inside a loop and a branch)
        void main() {
          float d = texture2D(tD, vUv).x; if (d >= 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }     // the haze past the land: open sky
          float z = lin(d); vec3 p = vp(vUv, z); vec2 tx = 1.0 / uFull;
          vec3 pr = at(vUv + vec2(tx.x, 0.0)), pl = at(vUv - vec2(tx.x, 0.0)), pu = at(vUv + vec2(0.0, tx.y)), pd = at(vUv - vec2(0.0, tx.y));
          vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl, dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;     // (the face's own slope, not across an edge)
          vec3 n = normalize(cross(dx, dy)); if (dot(n, p) > 0.0) n = -n;
          float rpx = min(uR * uP.y * 0.5 * uRes.y / z, 40.0), occ = 0.0;
          if (rpx > 0.8) {
            float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;     // (turned pixel by pixel; the blur evens it out)
            for (int i = 0; i < 12; i++) {
              float t = (float(i) + 0.5) / 12.0, a = a0 + float(i) * 2.39996; vec2 su = vUv + vec2(cos(a), sin(a)) * t * rpx / uRes;
              vec3 v = at(su) - p; float L = length(v), c = dot(v / max(L, 1e-4), n);
              occ += max(0.0, c - 0.12) * clamp(1.0 - L / (uR * 1.6), 0.0, 1.0);
            }
            occ /= 12.0;
          }
          float ao = clamp(1.0 - occ * uK * 2.2, 0.48, 1.0);     // (never more than about half the light taken: deep in a plant, a leaf's own cut edge showed hard)
          ao = mix(1.0, ao, 1.0 - smoothstep(uFog.x, uFog.x + (uFog.y - uFog.x) * 0.6, z));     // (fading into the haze, as everything does)
          gl_FragColor = vec4(ao, z, 0.0, 1.0); }` });
    this.blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS,
      uniforms: { tA: { value: null }, uDir: { value: new THREE.Vector2(1 / w, 0) }, uTol: { value: 0.05 * m } },
      fragmentShader: `uniform sampler2D tA; uniform vec2 uDir; uniform float uTol; varying vec2 vUv;
        void main() {
          vec2 c = texture2D(tA, vUv).rg; if (c.g > 9e3) { gl_FragColor = vec4(c, 0.0, 1.0); return; }
          float tol = c.g * 0.0012 + uTol, s = c.r, w = 1.0;
          for (int i = 1; i <= 4; i++) { float g = exp(-float(i * i) / 10.0);
            for (int sd = -1; sd <= 1; sd += 2) { vec2 q = textureLod(tA, vUv + uDir * float(i * sd), 0.0).rg; float k = g / (1.0 + pow(abs(q.g - c.g) / tol, 2.0)); s += q.r * k; w += k; } }
          gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.occ); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // for the composite shader (AO_GLSL)
    this.uniforms = { tD: { value: null }, tAo: { value: this.a.texture }, uAoRes: { value: new THREE.Vector2(w, h) }, uNF: { value: new THREE.Vector2(5, 6000) }, uAoTol: { value: 0.05 * m } };
  }
  attach(rt) {
    rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
    this.occ.uniforms.tD.value = this.uniforms.tD.value = rt.depthTexture; return rt;
  }
  size(W, H) {
    if (W === this.W && H === this.H) return; this.W = W; this.H = H; const w = this.w = Math.max(1, W >> 1), h = this.h = Math.max(1, H >> 1);
    this.a.setSize(w, h); this.b.setSize(w, h); this.occ.uniforms.uRes.value.set(w, h); this.occ.uniforms.uFull.value.set(W, H); this.uniforms.uAoRes.value.set(w, h);
  }
  // only a perspective camera's depth is read here (the base's flat map view goes without)
  run(C, fog) {
    if (!C.isPerspectiveCamera) return false;
    const r = this.r, e = C.projectionMatrix.elements, u = this.occ.uniforms, m = this.m, prev = r.getRenderTarget();
    u.uNF.value.set(C.near, C.far); this.uniforms.uNF.value.set(C.near, C.far);
    u.uP.value.set(e[0], e[5], e[8], e[9]); u.uR.value = AO.r * m; u.uK.value = AO.k; u.uFog.value.set(fog ? fog.near : 1e5, fog ? fog.far : 2e5);
    this.quad.material = this.occ; r.setRenderTarget(this.a); r.render(this.qs, this.qc);
    const b = this.blur.uniforms; this.quad.material = this.blur;
    b.tA.value = this.a.texture; b.uDir.value.set(1 / this.w, 0); r.setRenderTarget(this.b); r.render(this.qs, this.qc);
    b.tA.value = this.b.texture; b.uDir.value.set(0, 1 / this.h); r.setRenderTarget(this.a); r.render(this.qs, this.qc);
    r.setRenderTarget(prev); return true;
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.occ.dispose(); this.blur.dispose(); }
}
