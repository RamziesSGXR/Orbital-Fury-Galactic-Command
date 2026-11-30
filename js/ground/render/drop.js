// (the ground fight's guide, item 5) THE DROP FROM ORBIT. Six to eight seconds, any key or click skips it: the camera beside
// the fleet in orbit (the fleet battle's own ship models, js/fleet3d.js, by class), the world's curve below (the station's
// planet painter, js/orbit/planets.js, by the world's type), the pods falling away from the transports in streaks, the
// camera following them down into the cloud, and a white-out into the gunner's view as they land (main.js picks it up from
// there, with "Boots down." and the one-line briefing). It plays over the ground fight's page while the mission is built.
import * as THREE from '../../vendor/three.js';
import { fleetGeo, fleetMaterial } from '../../fleet3d.js';
import { paintWorld, WORLDS } from '../../orbit/planets.js';

// the ground's world type as the planet painter's (the city outskirts: a lived-on desert world, lit at night)
const PAINT = { grass: 'highlands', desert: 'desert', mars: 'mars', jungle: 'jungle', ice: 'ice', moon: 'moon', city: 'desert' };
// each class as the fleet battle's model (the flagship flies as a cruiser)
const MODEL = { flagship: 'fed_cruiser', corvette: 'fed_corvette', frigate: 'fed_frigate', destroyer: 'fed_destroyer', cruiser: 'fed_cruiser', carrier: 'fed_carrier', transport: 'fed_transport' };
export const DROP_SEC = 7.2;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export class DropFilm {
  constructor(host) {
    this.host = host; this.on = false;
    this.cv = document.createElement('canvas'); this.cv.id = 'dropcv'; host.appendChild(this.cv);
    this.fade = document.createElement('div'); this.fade.id = 'dropfade'; host.appendChild(this.fade);
    this.skip = document.createElement('div'); this.skip.id = 'dropskip'; this.skip.textContent = 'ANY KEY TO SKIP'; host.appendChild(this.skip);
  }
  // cut it short (the mission started under it)
  stopNow() { if (this.on && this._stop) this._stop('stopped'); }
  // fleet: the classes overhead; biome: the ground's world; seed; glow: our side's colour (the pods' trails)
  async play({ fleet = ['flagship', 'frigate', 'transport'], biome = 'grass', seed = 1, glow = '#7fe9e0', models = 'assets/models/' } = {}) {
    let R;
    try { R = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true }); } catch { return 'skipped'; }
    this.on = true; this.host.classList.remove('hidden'); this.host.classList.add('on');
    const W = this.host.clientWidth || innerWidth, H = this.host.clientHeight || innerHeight;
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H, false); R.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, W / H, 5, 600000);
    scene.background = new THREE.Color('#020306');
    const sunDir = new THREE.Vector3(0.6, 0.35, -0.7).normalize();
    const sun = new THREE.DirectionalLight('#fff4e4', 3.0); sun.position.copy(sunDir).multiplyScalar(1000); scene.add(sun);
    scene.add(new THREE.HemisphereLight('#9fb6d8', '#3a4a5a', 1.1)); scene.add(new THREE.AmbientLight('#8090a0', 0.5));     // (the world's light coming up off it)
    // the stars
    { const n = 1600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(400000); p.set([v.x, v.y, v.z], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfd8e8', size: 1.4, sizeAttenuation: false }))); }
    // the world below: its type's surface, cloud and air, the curve filling the lower half
    const type = PAINT[biome] || 'highlands', Wd = WORLDS[type] || WORLDS.highlands, tex = paintWorld(type, seed % 9999, 1024);
    const mapT = new THREE.CanvasTexture(tex.map); mapT.colorSpace = THREE.SRGBColorSpace;
    const PR = 60000, planet = new THREE.Mesh(new THREE.SphereGeometry(PR, 128, 64), new THREE.MeshStandardMaterial({ map: mapT, roughness: 1, metalness: 0 }));
    planet.position.set(0, -PR - 9000, -6000); planet.rotation.set(0.3, seed % 6, 0.1); scene.add(planet);
    let clouds = null;
    if (tex.clouds) { const ct = new THREE.CanvasTexture(tex.clouds); ct.colorSpace = THREE.SRGBColorSpace; clouds = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.006, 128, 64), new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false })); planet.add(clouds); }
    if (Wd.atmo) planet.add(new THREE.Mesh(new THREE.SphereGeometry(PR * 1.012, 96, 48), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(Wd.atmo) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(c * 0.8 + 0.2, pow(f, 4.0) * 0.6); }' })));
    // the fleet: a loose line along the orbit, the biggest at the back, the transports in front with the pods
    const mat = fleetMaterial({ glow: 2.2 }), ships = [], order = fleet.slice().sort((a, b) => (a === 'transport') - (b === 'transport'));
    const geos = await Promise.all(order.map((c) => fleetGeo(MODEL[c] || 'fed_frigate', models).catch(() => null)));
    let x = -260;
    order.forEach((c, i) => {
      const g = geos[i]; if (!g) return;
      const m = new THREE.Mesh(g, mat), L = (g.boundingBox ? g.boundingBox.max.z - g.boundingBox.min.z : 120);
      m.position.set(x + L / 2, (i % 2 ? 40 : -30) + (c === 'transport' ? -60 : 0), (i % 3) * -120 - (c === 'transport' ? -80 : 0));
      m.rotation.y = Math.PI / 2;     // the bow along +x, the way the orbit goes
      x += L + 60; scene.add(m); ships.push({ m, c, L });
    });
    const mid = ships.length ? ships.reduce((a, s) => a + s.m.position.x, 0) / ships.length : 0;
    const lift = ships.filter((s) => s.c === 'transport'); if (!lift.length) lift.push(ships.length ? ships[ships.length - 1] : { m: { position: new THREE.Vector3() } });
    // the pods: small bright points with a trail, falling away toward the world
    const pods = [], podMat = new THREE.MeshBasicMaterial({ color: '#ffffff' }), trailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(glow), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const from = lift[i % lift.length].m.position, p = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), podMat), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, 1, 6, 1, true), trailMat);
      p.position.copy(from); scene.add(p); scene.add(tr);
      pods.push({ p, tr, o: from.clone().add(new THREE.Vector3((i - 4) * 18, -20, (i % 3) * 14)), d: new THREE.Vector3((Math.random() - 0.5) * 0.25, -1, (Math.random() - 0.5) * 0.25).normalize(), t0: 1.0 + i * 0.12 });
    }
    this.R = R; let done = null; const end = new Promise((res) => { done = res; });
    const t0 = performance.now(), stop = (why) => { if (!this.on) return; this.on = false; done(why); };
    this._stop = stop;
    const key = (e) => { if (e.type === 'keydown' && (e.repeat || e.code === 'F5')) return; stop('skipped'); };
    addEventListener('keydown', key, true); this.host.addEventListener('pointerdown', key);
    const camA = new THREE.Vector3(mid - 260, 420, 640), camB = new THREE.Vector3(mid + 40, -400, 160);
    const frame = () => {
      if (!this.on) return;
      const s = (performance.now() - t0) / 1000;
      // the pods leave the transports at a second, and fall faster and faster
      for (const q of pods) { const u = Math.max(0, s - q.t0), dist = 30 * u + 260 * u * u; q.p.position.copy(q.o).addScaledVector(q.d, dist); q.p.visible = u > 0;
        const len = Math.min(dist, 30 + 120 * u); q.tr.visible = u > 0.05; q.tr.scale.set(1, len, 1); q.tr.position.copy(q.p.position).addScaledVector(q.d, -len / 2); q.tr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.d.clone().negate()); }
      // the camera: beside the fleet, then turning down after the pods, then falling with them into the cloud
      const a = ease((s - 0.9) / 2.6), b = ease((s - 2.8) / 4.0);     // (a moment on the fleet first)
      const pc = pods[3] ? pods[3].p.position : camB;
      cam.position.lerpVectors(camA, camB, a).lerp(pc.clone().add(new THREE.Vector3(40, 80 - 3000 * b * b, 120)), b * 0.85);
      cam.lookAt(new THREE.Vector3(mid, -260, -200).lerp(pc, Math.min(1, a * 1.2)).add(new THREE.Vector3(0, -1500 * b, 0)));     // (down at the fleet, the world's curve under it)
      if (clouds) clouds.rotation.y += 0.0002;
      this.fade.style.opacity = String(Math.max(0, Math.min(1, (s - (DROP_SEC - 1.6)) / 1.3)));
      R.render(scene, cam);
      if (s >= DROP_SEC) stop('done'); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    const why = await end;
    removeEventListener('keydown', key, true); this.host.removeEventListener('pointerdown', key);
    this.fade.style.opacity = '1';
    setTimeout(() => { this.host.classList.remove('on'); this.host.classList.add('hidden'); this.fade.style.opacity = '0'; try { R.dispose(); R.forceContextLoss(); } catch { /* gone */ } }, 450);
    return why;
  }
}
