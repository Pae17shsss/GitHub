// Visual effects: GPU-light particle pool, anime slash arcs, shockwaves, pillars, telegraphs, loot beams.
import * as THREE from 'three';

const ADD = THREE.AdditiveBlending;

// ---------------- Particles ----------------
class Particles {
  constructor(scene, cap = 1400) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap); this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.s0 = new Float32Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({
      uniforms: { scale: { value: window.innerHeight * 0.5 } },
      vertexShader: /* glsl */`
        attribute float size; attribute float alpha; attribute vec3 color;
        varying vec3 vC; varying float vA; uniform float scale;
        void main() {
          vC = color; vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vA;
        void main() {
          vec2 d = gl_PointCoord - 0.5; float r = length(d);
          float a = smoothstep(0.5, 0.0, r);
          a = a * a + smoothstep(0.18, 0.0, r);
          gl_FragColor = vec4(vC * a * 2.2, a * vA);
        }`,
      transparent: true, depthWrite: false, blending: ADD,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    window.addEventListener('resize', () => { m.uniforms.scale.value = window.innerHeight * 0.5; });
  }
  emit(x, y, z, vx, vy, vz, life, size, color, grav = 0, drag = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = color.r; this.col[i3 + 1] = color.g; this.col[i3 + 2] = color.b;
    this.life[i] = this.max[i] = life; this.size[i] = this.s0[i] = size; this.alpha[i] = 1;
    this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const i3 = i * 3, k = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= k; this.vel[i3 + 1] = this.vel[i3 + 1] * k - this.grav[i] * dt; this.vel[i3 + 2] *= k;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.03 && this.grav[i] > 0) { this.pos[i3 + 1] = 0.03; this.vel[i3 + 1] *= -0.3; }
      const f = this.life[i] / this.max[i];
      this.alpha[i] = Math.min(1, f * 2.5);
      this.size[i] = this.s0[i] * (0.35 + 0.65 * f);
      i++;
    }
    const g = this.geo;
    g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
  }
  kill(i) {
    const j = --this.n; if (i === j) return;
    const i3 = i * 3, j3 = j * 3;
    for (let k = 0; k < 3; k++) { this.pos[i3 + k] = this.pos[j3 + k]; this.vel[i3 + k] = this.vel[j3 + k]; this.col[i3 + k] = this.col[j3 + k]; }
    this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.size[i] = this.size[j]; this.s0[i] = this.s0[j];
    this.alpha[i] = this.alpha[j]; this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
  }
}

// ---------------- Arc (slash) geometry + shader ----------------
function arcGeometry(rIn, rOut, arc, seg = 28) {
  const g = new THREE.BufferGeometry();
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, a = -arc / 2 + arc * u;
    const s = Math.sin(a), c = Math.cos(a);
    // taper: blade-shaped crescent (thin at ends, thick in the middle)
    const thick = Math.sin(u * Math.PI) * 0.85 + 0.15;
    const ri = rOut - (rOut - rIn) * thick;
    pos.push(s * ri, 0, c * ri, s * rOut, 0, c * rOut);
    uv.push(u, 0, u, 1);
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const arcVS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const arcFS = /* glsl */`
  varying vec2 vUv; uniform vec3 color; uniform float progress; uniform float opacity; uniform float dir;
  void main(){
    float u = dir > 0.0 ? vUv.x : 1.0 - vUv.x;
    if (u > progress) discard;
    float tail = smoothstep(progress - 0.75, progress, u);
    float edge = pow(vUv.y, 2.5);
    vec3 col = mix(color, vec3(1.0), edge * 0.85);
    float a = tail * (0.25 + edge) * opacity;
    gl_FragColor = vec4(col * (1.4 + edge * 1.5), a);
  }`;
function arcMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, progress: { value: 0 }, opacity: { value: 1 }, dir: { value: 1 } },
    vertexShader: arcVS, fragmentShader: arcFS, transparent: true, depthWrite: false, blending: ADD, side: THREE.DoubleSide, toneMapped: false,
  });
}

// ground telegraph (sector / circle)
const teleFS = /* glsl */`
  varying vec2 vUv; uniform vec3 color; uniform float arc; uniform float fill; uniform float opacity; uniform float time;
  void main(){
    vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
    float a = atan(p.x, -p.y);
    if (abs(a) > arc * 0.5) discard;
    float rim = smoothstep(0.9, 1.0, r) + smoothstep(arc*0.5-0.05, arc*0.5, abs(a)) * step(arc, 6.2);
    float inner = step(r, fill) * 0.55;
    float stripes = (sin((r - time * 0.8) * 30.0) * 0.5 + 0.5) * 0.12;
    gl_FragColor = vec4(color * 1.6, (0.12 + rim * 0.8 + inner + stripes) * opacity);
  }`;

export class VFX {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera;
    this.p = new Particles(scene);
    this.list = [];
    this.tmpC = new THREE.Color();
    // fixed impact lights (constant light count = no shader recompiles)
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0x8fd9ff, 0, 10, 1.6); scene.add(l); return { l, t: 0, max: 0, i: 0 }; });
    this.lightIdx = 0;
    this.time = 0;
  }
  add(fx) { this.list.push(fx); return fx; }
  /** drop short-lived effects and impact lights (used before cutscene shots, which freeze time) */
  clearTransient() {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i]; if (fx.dur > 5) continue;
      if (fx.obj) { this.scene.remove(fx.obj); fx.dispose?.(); }
      this.list.splice(i, 1);
    }
    for (const L of this.lights) { L.t = 0; L.l.intensity = 0; }
  }
  update(dt) {
    this.time += dt;
    this.p.update(dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i];
      fx.t += dt;
      if (fx.update(fx, dt) === false || fx.t >= fx.dur) {
        if (fx.obj) { this.scene.remove(fx.obj); fx.dispose?.(); }
        this.list.splice(i, 1);
      }
    }
    for (const L of this.lights) {
      if (L.t > 0) { L.t -= dt; L.l.intensity = Math.max(0, L.t / L.max) * L.i; }
      else L.l.intensity = 0;
    }
  }
  flashLight(pos, color, intensity = 30, dur = 0.25, dist = 12) {
    const L = this.lights[this.lightIdx++ % this.lights.length];
    L.l.position.copy(pos); L.l.position.y += 1.2; L.l.color.set(color); L.l.distance = dist;
    L.t = L.max = dur; L.i = intensity;
  }

  // ---- particle helpers ----
  burst(pos, color, n = 16, speed = 6, life = 0.45, size = 0.25, grav = 6, spreadY = 1) {
    const c = this.tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.4 + Math.random() * 0.6);
      const r = Math.sqrt(1 - u * u);
      this.p.emit(pos.x, pos.y, pos.z, Math.cos(a) * r * s, (Math.abs(u) * spreadY + 0.2) * s, Math.sin(a) * r * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), c, grav, 2);
    }
  }
  sparks(pos, dir, color = 0xfff1c4, n = 14) {
    const c = this.tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const s = 8 + Math.random() * 10;
      const vx = dir.x * s + (Math.random() - 0.5) * 9, vz = dir.z * s + (Math.random() - 0.5) * 9, vy = Math.random() * 7 + 1;
      this.p.emit(pos.x, pos.y, pos.z, vx, vy, vz, 0.25 + Math.random() * 0.25, 0.12 + Math.random() * 0.1, c, 18, 3);
    }
  }
  embers(pos, color, n = 1, radius = 1, up = 2, size = 0.2, life = 1.2) {
    const c = this.tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius;
      this.p.emit(pos.x + Math.cos(a) * r, pos.y + Math.random() * 0.4, pos.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.6, up * (0.5 + Math.random()), (Math.random() - 0.5) * 0.6, life * (0.5 + Math.random() * 0.6), size, c, -0.5, 0.5);
    }
  }
  streak(from, to, color, n = 24, size = 0.3) {
    const c = this.tmpC.set(color);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.p.emit(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + Math.random() * 0.8, from.z + (to.z - from.z) * t,
        (Math.random() - 0.5), Math.random() * 0.8, (Math.random() - 0.5), 0.3 + t * 0.35, size * (0.5 + Math.random()), c, 0, 1);
    }
  }

  // ---- mesh effects ----
  slash({ pos, yaw, roll = 0, pitch = 0, radius = 2.2, width = 0.9, arc = 2.6, color = 0x6fd4ff, dur = 0.32, dir = 1, y = 1.1, sweep = 0.45 }) {
    const g = arcGeometry(radius - width, radius, arc);
    const m = arcMaterial(color); m.uniforms.dir.value = dir;
    const mesh = new THREE.Mesh(g, m);
    const obj = new THREE.Group(); obj.add(mesh);
    obj.position.set(pos.x, (pos.y || 0) + y, pos.z);
    obj.rotation.set(0, yaw, 0); mesh.rotation.set(pitch, 0, roll, 'YXZ');
    obj.renderOrder = 11;
    this.scene.add(obj);
    return this.add({ obj, t: 0, dur, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      const k = f.t / f.dur;
      m.uniforms.progress.value = Math.min(1.6, k / sweep * 1.0 + 0.05);
      m.uniforms.opacity.value = k < sweep ? 1 : Math.max(0, 1 - (k - sweep) / (1 - sweep));
      mesh.scale.setScalar(1 + k * 0.12);
    } });
  }
  /** a traveling crescent (projectile visual); position driven by caller via fx.obj */
  crescent({ pos, yaw, color = 0x6fd4ff, radius = 2.4, width = 0.9, dur = 0.7 }) {
    const g = arcGeometry(radius - width, radius, 2.2);
    const m = arcMaterial(color); m.uniforms.progress.value = 1.6;
    const mesh = new THREE.Mesh(g, m); mesh.position.z = -radius + 0.6;
    const obj = new THREE.Group(); obj.add(mesh);
    obj.position.copy(pos); obj.rotation.y = yaw;
    const mesh2 = mesh.clone(); mesh2.rotation.z = Math.PI / 2; mesh2.scale.setScalar(0.65); obj.add(mesh2);
    this.scene.add(obj);
    return this.add({ obj, t: 0, dur, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      const k = f.t / f.dur; m.uniforms.opacity.value = k < 0.75 ? 1 : (1 - k) * 4;
    } });
  }
  ring(pos, color, { r0 = 0.3, r1 = 4, dur = 0.5, width = 0.25, y = 0.06, opacity = 1 } = {}) {
    const g = new THREE.RingGeometry(1 - width, 1, 48);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const obj = new THREE.Mesh(g, m); obj.rotation.x = -Math.PI / 2; obj.position.set(pos.x, y, pos.z);
    this.scene.add(obj);
    return this.add({ obj, t: 0, dur, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      const k = f.t / f.dur, e = 1 - Math.pow(1 - k, 3);
      obj.scale.setScalar(r0 + (r1 - r0) * e); m.opacity = (1 - k) * opacity;
    } });
  }
  pillar(pos, color, { radius = 1.4, height = 14, dur = 0.8, y = 0 } = {}) {
    const g = new THREE.CylinderGeometry(radius, radius * 1.15, height, 24, 1, true).translate(0, height / 2, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
      fragmentShader: `varying vec2 vUv; uniform vec3 color; uniform float opacity;
        void main(){ float a = (1.0 - vUv.y) * opacity; a *= 0.6 + 0.4 * sin(vUv.x * 60.0); gl_FragColor = vec4(mix(color, vec3(1.0), 0.35) * 2.0, a); }`,
      transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const obj = new THREE.Mesh(g, m); obj.position.set(pos.x, y, pos.z);
    this.scene.add(obj);
    return this.add({ obj, t: 0, dur, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      const k = f.t / f.dur;
      obj.scale.set(1 + k * 0.6 * (k > 0.5 ? 1 : 0) - (k > 0.5 ? (k - 0.5) * 1.6 : 0), Math.min(1, k * 6), 1 + k * 0.6 * (k > 0.5 ? 1 : 0) - (k > 0.5 ? (k - 0.5) * 1.6 : 0));
      m.uniforms.opacity.value = k < 0.2 ? 1 : 1 - (k - 0.2) / 0.8;
      obj.rotation.y += 0.1;
    } });
  }
  /** giant glowing sword falling from the sky (Azure Sky Splitter) */
  skyBlade(pos, color = 0x6fd4ff, dur = 0.5, scale = 1) {
    const g = new THREE.Group();
    const bladeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4), transparent: true, blending: ADD, depthWrite: false, toneMapped: false });
    const coreM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(2.5), transparent: true, blending: ADD, depthWrite: false, toneMapped: false });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9, 0.18), bladeM);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.2, 0.2), coreM);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.99, 2.2, 4), bladeM); tip.rotation.set(Math.PI, Math.PI / 4, 0); tip.scale.z = 0.18; tip.position.y = -5.6;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.5), bladeM); guard.position.y = 4.6;
    g.add(blade, core, tip, guard);
    g.position.set(pos.x, 22 * scale, pos.z); g.scale.setScalar(scale);
    this.scene.add(g);
    return this.add({ obj: g, t: 0, dur: dur + 0.5, dispose: () => { bladeM.dispose(); coreM.dispose(); }, update: (f) => {
      const k = Math.min(1, f.t / dur);
      g.position.y = (22 - (22 - 5.8) * (k * k)) * scale;
      const fade = f.t > dur ? 1 - (f.t - dur) / 0.5 : 1;
      bladeM.opacity = fade; coreM.opacity = fade;
    } });
  }
  /** ground telegraph: returns fx; caller sets fx.fill (0..1) */
  telegraph(pos, yaw, radius, arc, color) {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const m = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, arc: { value: arc }, fill: { value: 0 }, opacity: { value: 1 }, time: { value: 0 } },
      vertexShader: arcVS, fragmentShader: teleFS, transparent: true, depthWrite: false, blending: ADD, toneMapped: false,
    });
    const obj = new THREE.Mesh(g, m);
    obj.rotation.order = 'YXZ'; obj.rotation.set(-Math.PI / 2, yaw, 0);
    obj.position.set(pos.x, 0.05, pos.z);
    obj.renderOrder = 2;
    this.scene.add(obj);
    const fx = this.add({ obj, t: 0, dur: 999, fill: 0, alive: true, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      m.uniforms.fill.value = f.fill; m.uniforms.time.value = f.t;
      if (!f.alive) { m.uniforms.opacity.value -= 0.12; if (m.uniforms.opacity.value <= 0) return false; }
    } });
    return fx;
  }
  /** rarity loot beam */
  lootBeam(pos, color) {
    const g = new THREE.CylinderGeometry(0.12, 0.3, 6, 10, 1, true).translate(0, 3, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
      fragmentShader: `varying vec2 vUv; uniform vec3 color; void main(){ gl_FragColor = vec4(color * 2.0, (1.0 - vUv.y) * 0.7); }`,
      transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const obj = new THREE.Mesh(g, m); obj.position.copy(pos);
    this.scene.add(obj);
    return { obj, dispose: () => { this.scene.remove(obj); g.dispose(); m.dispose(); } };
  }
  /** expanding wall of fire ring (boss phase 2) */
  fireWave(pos, maxR, dur, style) {
    const c1 = style === 'tide' ? 'vec3(0.1, 0.6, 1.0)' : 'vec3(1.0, 0.25, 0.05)', c2 = style === 'tide' ? 'vec3(0.6, 1.0, 0.95)' : 'vec3(1.0, 0.85, 0.3)';
    const g = new THREE.CylinderGeometry(1, 1, 1.6, 48, 1, true).translate(0, 0.8, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, opacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
      fragmentShader: `varying vec2 vUv; uniform float t; uniform float opacity;
        void main(){ float f = sin(vUv.x * 80.0 + t * 10.0) * 0.5 + 0.5; float a = (1.0 - vUv.y) * (0.5 + f * 0.5) * opacity;
          vec3 c = mix(${c1}, ${c2}, (1.0 - vUv.y) * f); gl_FragColor = vec4(c * 2.2, a); }`,
      transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const obj = new THREE.Mesh(g, m); obj.position.set(pos.x, 0, pos.z); obj.scale.set(0.5, 1, 0.5);
    this.scene.add(obj);
    return this.add({ obj, t: 0, dur, r: 0.5, dispose: () => { g.dispose(); m.dispose(); }, update: (f) => {
      const k = f.t / f.dur; f.r = 0.5 + (maxR - 0.5) * k; obj.scale.set(f.r, 1 + Math.sin(f.t * 20) * 0.08, f.r);
      m.uniforms.t.value = f.t; m.uniforms.opacity.value = k > 0.85 ? (1 - k) / 0.15 : 1;
    } });
  }
}
