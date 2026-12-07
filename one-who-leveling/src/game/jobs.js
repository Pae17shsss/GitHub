// Day 4 — Lancer, Mage and Assassin: basic combos, skills and their effects.
// The player owns the action timeline; this module supplies action definitions and per-frame logic.
import * as THREE from 'three';
import { sfx } from '../engine/audio.js';

const PI = Math.PI;
const ADD = THREE.AdditiveBlending;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const LIGHTNING = 0xfff0a8, FIRE = 0xff7a2a, ICE = 0x9fe8ff, ARCANE = 0xb47dff, STORM = 0xc9b2ff, CRIMSON = 0xff3b5c;

// ------------------------------------------------------------------ poses
function mirrorPose(p) {
  const o = {};
  for (const key in p) {
    if (key === 'bodyY') { o.bodyY = p.bodyY; continue; }
    const v = p[key];
    const nk = /[LR]$/.test(key) && key !== 'body' ? key.slice(0, -1) + (key.endsWith('L') ? 'R' : 'L') : key;
    o[nk] = [v[0], -v[1], -v[2]];
  }
  return o;
}

export function buildJobActs(P, k, easeOut, linear, BO) {
  const J = {
    throwA: { body: [-0.15, 0, 0], spine: [-0.2, 0.7, 0], shR: [-2.6, 0, -0.4], elR: [-0.6, 0, 0], wrR: [BO, 0, 0], shL: [-1.2, 0, 0.5], elL: [-0.3, 0, 0], hipL: [-0.5, 0, 0.1], knL: [0.5, 0, 0], hipR: [0.4, 0, 0], bodyY: -0.08 },
    throwB: { body: [0.4, 0, 0], spine: [0.35, -0.6, 0], shR: [-1.3, 0, -0.2], elR: [-0.05, 0, 0], wrR: [BO, 0, 0], shL: [0.3, 0, 0.4], hipL: [-1.1, 0, 0.1], knL: [0.7, 0, 0], hipR: [0.7, 0, -0.1], knR: [0.4, 0, 0], bodyY: -0.25 },
    castF: { spine: [0.05, -0.3, 0], shR: [-1.45, 0, -0.25], elR: [-0.2, 0, 0], wrR: [1.2, 0, 0], shL: [-0.4, 0, 0.4], elL: [-0.6, 0, 0], hipL: [-0.4, 0, 0.05], knL: [0.3, 0, 0], bodyY: -0.06 },
    castF2: { spine: [0.05, 0.35, 0], shR: [-1.6, 0, 0.25], elR: [-0.3, 0, 0], wrR: [1.1, 0, 0], shL: [-1.2, 0, -0.3], elL: [-0.5, 0, 0], hipR: [-0.4, 0, -0.05], knR: [0.3, 0, 0], bodyY: -0.06 },
    castUp: { spine: [-0.2, 0, 0], neck: [-0.3, 0, 0], shR: [-2.8, 0, -0.2], elR: [-0.2, 0, 0], wrR: [1.4, 0, 0], shL: [-2.6, 0, 0.35], elL: [-0.3, 0, 0], hipL: [-0.2, 0, 0.15], hipR: [0.2, 0, -0.15], bodyY: 0 },
    castLow: { body: [0.25, 0, 0], spine: [0.2, 0, 0], shR: [-0.9, 0, -0.5], elR: [-0.3, 0, 0], wrR: [-0.6, 0, 0], shL: [-0.9, 0, 0.6], elL: [-0.3, 0, 0], hipL: [-0.9, 0, 0.25], knL: [1.3, 0, 0], hipR: [-0.2, 0, -0.25], knR: [1.1, 0, 0], bodyY: -0.4 },
    dualA: { body: [0.15, 0, 0], spine: [0.1, 0, 0], shR: [0.4, 0, -0.3], elR: [-1.8, 0, 0], wrR: [1.2, 0, 0], shL: [0.4, 0, 0.3], elL: [-1.8, 0, 0], wrL: [1.2, 0, 0], hipL: [-0.8, 0, 0.1], knL: [1.0, 0, 0], hipR: [0.5, 0, -0.1], knR: [0.6, 0, 0], bodyY: -0.3 },
    dualB: { body: [0.45, 0, 0], spine: [0.3, 0, 0], shR: [-1.5, 0, -0.15], elR: [0, 0, 0], wrR: [BO, 0, 0], shL: [-1.5, 0, 0.15], elL: [0, 0, 0], wrL: [BO, 0, 0], hipL: [-1.2, 0, 0.1], knL: [0.4, 0, 0], hipR: [0.8, 0, -0.1], knR: [0.3, 0, 0], bodyY: -0.3 },
    crouch: { body: [0.5, 0, 0], spine: [0.3, 0, 0], hipL: [-1.4, 0, 0.2], knL: [1.9, 0, 0], hipR: [-0.3, 0, -0.2], knR: [1.7, 0, 0], shR: [-0.4, 0, -0.6], shL: [-0.4, 0, 0.6], elR: [-1.2, 0, 0], elL: [-1.2, 0, 0], wrL: [BO, 0, 0], bodyY: -0.5 },
  };
  J.aL1a = mirrorPose(P.a1a); J.aL1b = mirrorPose(P.a1b); J.aL2a = mirrorPose(P.a2a); J.aL2b = mirrorPose(P.a2b);
  Object.assign(P, J);
  const thr = (t) => ({ t, type: 'thrust' });
  return {
    // ---- Lancer basic: thrust, thrust, sweep, lunge ----
    atkL1: { dur: 0.4, keys: [k(0, P.ready), k(0.35, P.thrustA), k(0.55, P.thrustB, easeOut), k(1, P.ready)], hits: [{ t: 0.48, mult: 0.95, range: 4.3, arc: 0.8 }], cancel: 0.58, lunge: 4, fx: { ...thr(0.45), len: 4.2 } },
    atkL2: { dur: 0.4, keys: [k(0, P.thrustB), k(0.3, P.thrustA), k(0.55, P.thrustB, easeOut), k(1, P.ready)], hits: [{ t: 0.48, mult: 1.0, range: 4.3, arc: 0.8 }], cancel: 0.58, lunge: 4, fx: { ...thr(0.45), len: 4.2 } },
    atkL3: { dur: 0.48, keys: [k(0, P.ready), k(0.3, P.a1a), k(0.55, P.a1b, easeOut), k(1, P.ready)], hits: [{ t: 0.45, mult: 1.1, range: 3.9, arc: 3.4 }], cancel: 0.62, lunge: 3,
             slash: { t: 0.36, roll: -0.08, dir: -1, y: 1.05, radius: 3.6, width: 0.5 } },
    atkL4: { dur: 0.62, keys: [k(0, P.ready), k(0.4, P.thrustA), k(0.6, P.thrustB, easeOut), k(0.85, P.thrustB), k(1, P.ready)], hits: [{ t: 0.55, mult: 2.0, range: 5.2, arc: 0.7, heavy: true }], cancel: 0.78, lunge: 11, fx: { ...thr(0.52), len: 5.4, big: true } },
    // ---- Mage basic: homing arcane bolts ----
    atkM1: { dur: 0.42, keys: [k(0, P.ready), k(0.4, P.castF, easeOut), k(1, P.ready)], cancel: 0.6, fx: { t: 0.4, type: 'bolt', n: 1, mult: 0.95 } },
    atkM2: { dur: 0.42, keys: [k(0, P.ready), k(0.4, P.castF2, easeOut), k(1, P.ready)], cancel: 0.6, fx: { t: 0.4, type: 'bolt', n: 1, mult: 1.0 } },
    atkM3: { dur: 0.62, keys: [k(0, P.ready), k(0.35, P.castUp), k(0.55, P.castF, easeOut), k(1, P.ready)], cancel: 0.75, fx: { t: 0.55, type: 'bolt', n: 3, mult: 0.8 } },
    // ---- Assassin basic: five quick cuts with both blades ----
    atkA1: { dur: 0.26, keys: [k(0, P.ready), k(0.3, P.a1a), k(0.55, P.a1b, easeOut), k(1, P.ready)], hits: [{ t: 0.45, mult: 0.6, range: 2.5, arc: 2.6 }], cancel: 0.5, lunge: 6,
             slash: { t: 0.35, roll: -0.15, dir: -1, y: 1.1, radius: 1.7, width: 0.5 } },
    atkA2: { dur: 0.26, keys: [k(0, P.ready), k(0.3, P.aL1a), k(0.55, P.aL1b, easeOut), k(1, P.ready)], hits: [{ t: 0.45, mult: 0.6, range: 2.5, arc: 2.6 }], cancel: 0.5, lunge: 6,
             slash: { t: 0.35, roll: 0.15, dir: 1, y: 1.1, radius: 1.7, width: 0.5 } },
    atkA3: { dur: 0.28, keys: [k(0, P.ready), k(0.3, P.a2a), k(0.55, P.a2b, easeOut), k(1, P.ready)], hits: [{ t: 0.45, mult: 0.7, range: 2.5, arc: 2.6 }], cancel: 0.5, lunge: 6,
             slash: { t: 0.35, roll: 0.6, dir: 1, y: 1.2, radius: 1.7, width: 0.5 } },
    atkA4: { dur: 0.28, keys: [k(0, P.ready), k(0.3, P.aL2a), k(0.55, P.aL2b, easeOut), k(1, P.ready)], hits: [{ t: 0.45, mult: 0.7, range: 2.5, arc: 2.6 }], cancel: 0.5, lunge: 6,
             slash: { t: 0.35, roll: -0.6, dir: -1, y: 1.2, radius: 1.7, width: 0.5 } },
    atkA5: { dur: 0.46, keys: [k(0, P.ready), k(0.35, P.dualA), k(0.55, P.dualB, easeOut), k(0.85, P.dualB), k(1, P.ready)], hits: [{ t: 0.52, mult: 1.6, range: 2.8, arc: 1.6, heavy: true }], cancel: 0.7, lunge: 10,
             slash: { t: 0.48, roll: PI / 2, dir: 1, y: 1.05, radius: 1.9, width: 0.4 } },
    // ---- Lancer skills ----
    pierce: { dur: 0.55, keys: [k(0, P.thrustA), k(0.22, P.thrustA), k(0.32, P.thrustB, easeOut), k(0.85, P.thrustB), k(1, P.ready)], superArmor: true, cancel: 0.85 },
    gale: { dur: 1.05, keys: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => k(i / 8 * 0.86, i % 2 ? P.thrustB : P.thrustA)).concat([k(1, P.ready)]), superArmor: true, cancel: 0.92 },
    moonsweep: { dur: 0.7, keys: [k(0, P.a1a), k(0.3, P.spin), k(1, P.ready)], superArmor: true, cancel: 0.8 },
    javelin: { dur: 0.6, keys: [k(0, P.ready), k(0.35, P.throwA), k(0.5, P.throwB, easeOut), k(1, P.ready)], cancel: 0.75 },
    pike: { dur: 2.0, keys: [k(0, P.ready), k(0.12, P.throwA), k(0.2, P.leap), k(0.42, P.throwA), k(0.5, P.slam, linear), k(0.9, P.slam), k(1, P.ready)], iframes: 2.0, cancel: 0.95 },
    // ---- Mage skills ----
    flameorb: { dur: 0.5, keys: [k(0, P.ready), k(0.4, P.castF, easeOut), k(1, P.ready)], cancel: 0.65 },
    frostnova: { dur: 0.6, keys: [k(0, P.castUp), k(0.35, P.castLow, easeOut), k(1, P.ready)], cancel: 0.7 },
    chain: { dur: 0.5, keys: [k(0, P.ready), k(0.35, P.castF2, easeOut), k(1, P.ready)], cancel: 0.65 },
    meteor: { dur: 0.75, keys: [k(0, P.ready), k(0.4, P.castUp, easeOut), k(0.8, P.castUp), k(1, P.ready)], cancel: 0.8 },
    starfall: { dur: 2.6, keys: [k(0, P.ready), k(0.12, P.castUp, easeOut), k(0.9, P.castUp), k(1, P.ready)], superArmor: true, iframes: 2.6, cancel: 0.95 },
    // ---- Assassin skills ----
    viper: { dur: 0.5, keys: [k(0, P.crouch), k(0.25, P.crouch), k(0.4, P.dualA), k(0.55, P.dualB, easeOut), k(1, P.ready)], iframes: 0.4, cancel: 0.7 },
    flurry: { dur: 1.1, keys: [k(0, P.spin), k(1, P.spin)], superArmor: true, cancel: 0.92 },
    veil: { dur: 0.4, keys: [k(0, P.crouch), k(1, P.ready)], cancel: 0.5 },
    fan: { dur: 0.45, keys: [k(0, P.ready), k(0.3, P.dualA), k(0.5, P.castB, easeOut), k(1, P.ready)], cancel: 0.65 },
    nocturne: { dur: 2.4, keys: [k(0, P.crouch), k(0.1, P.dualA), k(0.2, P.a1b), k(0.3, P.aL1b), k(0.4, P.a2b), k(0.5, P.aL2b), k(0.6, P.a1b), k(0.7, P.dualB), k(0.9, P.dualB), k(1, P.ready)], iframes: 2.4, cancel: 0.95 },
  };
}

// ------------------------------------------------------------------ visuals
const addMat = (color, mul = 2, opacity = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mul), transparent: true, opacity, blending: ADD, depthWrite: false, toneMapped: false });

export function thrustFx(g, pos, yaw, len, color, big = false) {
  const geo = new THREE.ConeGeometry(big ? 0.32 : 0.2, len, 8, 1, true).rotateX(PI / 2).translate(0, 0, len / 2);
  const mat = addMat(color, 2.2, 0.9), core = addMat(0xffffff, 2.4, 0.9);
  const coreGeo = new THREE.ConeGeometry(big ? 0.1 : 0.06, len * 1.05, 6, 1, true).rotateX(PI / 2).translate(0, 0, len * 0.525);
  const obj = new THREE.Group(); obj.add(new THREE.Mesh(geo, mat), new THREE.Mesh(coreGeo, core));
  obj.position.set(pos.x, (pos.y || 0) + 1.15, pos.z); obj.rotation.y = yaw;
  g.scene.add(obj);
  return g.vfx.add({ obj, t: 0, dur: 0.2, dispose: () => { geo.dispose(); coreGeo.dispose(); mat.dispose(); core.dispose(); }, update: (f) => {
    const q = f.t / f.dur; obj.scale.set(1 - q * 0.6, 1 - q * 0.6, 0.6 + q * 0.5); mat.opacity = 0.9 * (1 - q); core.opacity = 0.9 * (1 - q);
  } });
}

export function boltFx(g, a, b, color = LIGHTNING, width = 0.07, dur = 0.24) {
  const obj = new THREE.Group();
  const mat = addMat(color, 1.7), core = addMat(0xffffff, 1.3);
  const n = Math.max(4, Math.round(a.distanceTo(b) / 0.8));
  const pts = [a.clone()];
  const dir = new THREE.Vector3().subVectors(b, a);
  const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0);
  for (let i = 1; i < n; i++) { const p = a.clone().addScaledVector(dir, i / n); p.addScaledVector(side, rnd(-0.45, 0.45)); p.y += rnd(-0.3, 0.3); pts.push(p); }
  pts.push(b.clone());
  const geos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1], L = p0.distanceTo(p1);
    const gm = new THREE.BoxGeometry(width, width, L); geos.push(gm);
    const m1 = new THREE.Mesh(gm, mat), m2 = new THREE.Mesh(gm, core);
    m2.scale.set(0.4, 0.4, 1);
    for (const m of [m1, m2]) { m.position.copy(p0).lerp(p1, 0.5); m.lookAt(p1); obj.add(m); }
  }
  g.scene.add(obj);
  return g.vfx.add({ obj, t: 0, dur, dispose: () => { geos.forEach((x) => x.dispose()); mat.dispose(); core.dispose(); }, update: (f) => {
    const q = f.t / f.dur; mat.opacity = (1 - q) * (Math.random() < 0.3 ? 0.4 : 1); core.opacity = 1 - q;
  } });
}

export function lightningStrike(g, pos, color = LIGHTNING, scale = 1) {
  const top = new THREE.Vector3(pos.x + rnd(-1.5, 1.5), 16, pos.z + rnd(-1.5, 1.5));
  boltFx(g, top, new THREE.Vector3(pos.x, 0.1, pos.z), color, 0.14 * scale, 0.3);
  if (scale >= 1.2) boltFx(g, top.clone().add(new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1))), new THREE.Vector3(pos.x, 0.1, pos.z), 0xffffff, 0.05 * scale, 0.18);
  g.vfx.ring(pos, color, { r0: 0.3, r1: 2.6 * scale, dur: 0.35, width: 0.07 });
  g.vfx.burst(new THREE.Vector3(pos.x, 0.3, pos.z), color, 10, 7, 0.35, 0.22, 6);
  g.vfx.flashLight(pos, color, 14 * Math.min(1.4, scale), 0.22, 10);
  sfx.explosion(0.5 * scale);
}

function orbMesh(color, r = 0.22) {
  const obj = new THREE.Group();
  const outer = addMat(color, 2.2, 0.85), inner = addMat(0xffffff, 2.4);
  const g1 = new THREE.SphereGeometry(r, 12, 10), g2 = new THREE.SphereGeometry(r * 0.5, 8, 6);
  obj.add(new THREE.Mesh(g1, outer), new THREE.Mesh(g2, inner));
  return { obj, dispose: () => { g1.dispose(); g2.dispose(); outer.dispose(); inner.dispose(); } };
}
function bladeMesh(color, len, w) {
  const obj = new THREE.Group();
  const m = addMat(color, 2.2), c = addMat(0xffffff, 2.2);
  const g1 = new THREE.BoxGeometry(w, w * 0.3, len), g2 = new THREE.ConeGeometry(w * 0.9, len * 0.35, 4).rotateX(PI / 2).translate(0, 0, len * 0.65);
  const g3 = new THREE.BoxGeometry(w * 0.3, w * 0.12, len * 0.9);
  obj.add(new THREE.Mesh(g1, m), new THREE.Mesh(g2, m), new THREE.Mesh(g3, c));
  return { obj, dispose: () => { g1.dispose(); g2.dispose(); g3.dispose(); m.dispose(); c.dispose(); } };
}

/** something falls from the sky onto `to`, then onImpact() */
function fallFx(g, to, color, { size = 1, dur = 0.6, from = new THREE.Vector3(-6, 20, -4), onImpact }) {
  const { obj, dispose } = orbMesh(color, 0.55 * size);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5 * size, 4 * size, 10, 1, true).rotateX(-PI / 2).translate(0, 0, -2 * size), addMat(color, 1.6, 0.55));
  obj.add(tail);
  const start = to.clone().add(from);
  obj.position.copy(start); obj.lookAt(to);
  g.scene.add(obj);
  const ring = g.vfx.ring(to, color, { r0: 3.2 * size, r1: 3.0 * size, dur, width: 0.08, opacity: 0.8 });
  let done = false;
  g.vfx.add({ obj, t: 0, dur, dispose: () => { dispose(); tail.geometry.dispose(); tail.material.dispose(); }, update: (f) => {
    const q = clamp01(f.t / f.dur);
    obj.position.lerpVectors(start, to, q * q);
    if (Math.random() < 0.6) g.vfx.embers(obj.position, color, 1, 0.3 * size, 0.2, 0.3 * size, 0.35);
    if (q >= 1 && !done) { done = true; onImpact?.(); }
  } });
  return ring;
}

function smokeFx(g, pos, n = 7, r = 1.6) {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < n; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 3 ? 0x2a2530 : 0x3b1a26, transparent: true, opacity: 0.75, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    const a = Math.random() * PI * 2, d = Math.random() * r * 0.6;
    m.position.set(pos.x + Math.cos(a) * d, 0.5 + Math.random() * 0.9, pos.z + Math.sin(a) * d);
    const s0 = rnd(0.35, 0.6), s1 = rnd(1.0, 1.6) * r * 0.7;
    g.scene.add(m);
    g.vfx.add({ obj: m, t: 0, dur: rnd(0.9, 1.4), dispose: () => mat.dispose(), update: (f) => {
      const q = f.t / f.dur; m.scale.setScalar(s0 + (s1 - s0) * (1 - Math.pow(1 - q, 3))); m.position.y += 0.004; mat.opacity = 0.75 * (1 - q);
    } });
  }
}

// ------------------------------------------------------------------ basic attack effects (spear thrust lines, magic bolts)
export function basicFx(pl, a, fx) {
  const g = pl.game, col = pl.skillColor(), fwd = pl.forward();
  if (fx.type === 'thrust') {
    thrustFx(g, pl.pos, pl.yaw, fx.len, col, fx.big);
    if (fx.big) { g.vfx.burst(pl.pos.clone().addScaledVector(fwd, fx.len).setY(1.15), col, 10, 5, 0.3, 0.22, 2); }
  } else if (fx.type === 'bolt') {
    const tgt = a.target && !a.target.dead ? a.target : g.findTarget(pl.pos, pl.yaw, 16);
    for (let i = 0; i < fx.n; i++) {
      const ang = pl.yaw + (fx.n > 1 ? (i - (fx.n - 1) / 2) * 0.45 : 0);
      const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
      const pos = pl.pos.clone().addScaledVector(fwd, 0.7); pos.y = 1.35;
      const m = orbMesh(col, 0.17);
      g.spawnProjectile({ pos, dir, speed: 17, life: 1.1, radius: 0.45, mult: fx.mult, color: col, kind: 'basic', mesh: m.obj, dispose: m.dispose, homing: tgt, turn: 7, pierce: false,
        counter: pl.counterTimer > 0, onHit: () => { if (pl.passive('manaflow')) pl.mp = Math.min(pl.maxMp, pl.mp + 1.5); } });
    }
    sfx.skill('crescent');
    g.vfx.burst(pl.pos.clone().addScaledVector(fwd, 0.8).setY(1.35), col, 8, 3, 0.25, 0.2, 0);
  }
}

/** origin spear Moonfall: every 4th basic attack calls lightning on the target */
export function onBasicStart(pl, name) {
  const g = pl.game;
  if (pl.jobKey !== 'Lancer' || pl.equipItem?.origin !== 'moonfall') return;
  pl.moonCount = (pl.moonCount || 0) + 1;
  if (pl.moonCount % 4) return;
  const t = g.findTarget(pl.pos, pl.yaw, 9);
  const p = t ? t.pos.clone() : pl.pos.clone().addScaledVector(pl.forward(), 4);
  setTimeout(() => { lightningStrike(g, p, STORM, 1.1); g.hitArc(p, 0, 2.6, PI * 2, 1.6, { kind: 'skill', origin: p }); }, 160);
}

// ------------------------------------------------------------------ skills: start
export function startJobSkill(pl, sk) {
  const g = pl.game, a = pl.action, col = pl.skillColor(), fwd = pl.forward();
  switch (sk.id) {
    case 'pierce': sfx.skill('step'); a.from = pl.pos.clone(); break;
    case 'gale': sfx.skill('whirl'); break;
    case 'moonsweep': sfx.skill('whirl'); break;
    case 'javelin': sfx.skill('crescent'); break;
    case 'pike': {
      g.cutIn(sk, col); sfx.skill('sky');
      a.from = pl.pos.clone();
      a.land = a.target ? a.target.pos.clone().setY(0) : pl.pos.clone().addScaledVector(fwd, 5).setY(0);
      if (!g.world.walkable(a.land.x, a.land.z, 0.4)) a.land.copy(pl.pos).setY(0);
      break;
    }
    case 'flameorb': sfx.skill('crescent'); break;
    case 'frostnova': sfx.skill('whirl'); break;
    case 'chain': sfx.glint(); break;
    case 'meteor': sfx.skill('sky'); break;
    case 'starfall': {
      g.cutIn(sk, ARCANE); sfx.skill('sky');
      g.vfx.ring(pl.pos, ARCANE, { r0: 9, r1: 8.6, dur: 2.4, width: 0.06, opacity: 0.7 });
      const cands = g.enemies.filter((e) => !e.dead && e.state !== 'spawn' && e.pos.distanceTo(pl.pos) < 13);
      a.stars = Array.from({ length: 9 }, (_, i) => {
        const e = cands.length ? cands[i % cands.length] : null;
        if (e) return { e, p: null };
        const ang = i / 9 * PI * 2; return { e: null, p: pl.pos.clone().add(new THREE.Vector3(Math.sin(ang) * 5, 0, Math.cos(ang) * 5)).setY(0) };
      });
      break;
    }
    case 'viper': sfx.dodge(); smokeFx(g, pl.pos, 4, 1.1); break;
    case 'flurry': sfx.skill('whirl'); break;
    case 'veil': break;
    case 'fan': sfx.skill('crescent'); break;
    case 'nocturne': {
      g.cutIn(sk, CRIMSON); sfx.skill('sky');
      g.setJobFilter('nocturne', 2.6);
      const cands = g.enemies.filter((e) => !e.dead && e.state !== 'spawn' && e.pos.distanceTo(pl.pos) < 13).sort((x, y) => x.pos.distanceTo(pl.pos) - y.pos.distanceTo(pl.pos)).slice(0, 8);
      a.victims = cands; a.cuts = new Map(); a.from = pl.pos.clone();
      break;
    }
    default: return false;
  }
  return true;
}

// ------------------------------------------------------------------ skills: per frame
export function updateJobAction(pl, a, dt, f, wx, wz, mlen) {
  const g = pl.game, col = pl.skillColor(), fwd = pl.forward();
  const once = (key, fn) => { if (!a.fired.has(key)) { a.fired.add(key); fn(); } };
  switch (a.name) {
    // ================= LANCER =================
    case 'pierce': {
      if (f > 0.25 && f < 0.45) {
        const before = pl.pos.clone();
        g.world.move(pl.pos, fwd.x * 30 * dt, fwd.z * 30 * dt, pl.radius);
        g.vfx.streak(before.clone().setY(0.6), pl.pos.clone().setY(0.6), col, 8, 0.3);
        g.markLine(a, before, pl.pos, 1.3);
        if (Math.random() < 0.5) boltFx(g, before.clone().setY(1.1), pl.pos.clone().setY(1.2), LIGHTNING, 0.04, 0.12);
      }
      if (f >= 0.3) once('t', () => thrustFx(g, pl.pos, pl.yaw, 4.5, col, true));
      if (f >= 0.55) once('cut', () => { g.markLine(a, a.from, pl.pos.clone().addScaledVector(fwd, 3.2), 1.3); g.resolveMarked(a, a.skill.mult, col); });
      return true;
    }
    case 'gale': {
      a.tick = (a.tick ?? 0) - dt;
      if (f > 0.05 && f < 0.86 && a.tick <= 0) {
        a.tick = 0.085;
        const yaw = pl.yaw + rnd(-0.18, 0.18);
        g.hitArc(pl.pos, pl.yaw, 4.8, 1.0, a.skill.mult, { kind: 'skill', multiHit: true });
        const p = pl.pos.clone(); p.x += Math.cos(pl.yaw) * rnd(-0.25, 0.25); p.y = rnd(-0.25, 0.3);
        thrustFx(g, p, yaw, rnd(3.8, 4.8), Math.random() < 0.3 ? 0xffffff : col);
        if (Math.random() < 0.6) sfx.swing(0.6);
      }
      return true;
    }
    case 'moonsweep': {
      pl.spinAngle = clamp01(f / 0.6) * PI * 2;
      if (f >= 0.32) once('sw', () => {
        g.hitArc(pl.pos, 0, 4.6, PI * 2, a.skill.mult, { kind: 'skill', heavy: true });
        for (const e of g.enemies) {
          if (e.dead || e.state === 'spawn') continue;
          const d = Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z); if (d > 4.6 + e.radius) continue;
          const dir = new THREE.Vector3(e.pos.x - pl.pos.x, 0, e.pos.z - pl.pos.z).normalize();
          e.knock.copy(dir).multiplyScalar(e.boss ? 3 : 12);
          if (!e.dead && e.state !== 'groggy') { e.posture += e.maxPosture * 0.25; if (e.posture >= e.maxPosture) e.breakPosture(); }
        }
        g.vfx.slash({ pos: pl.pos, yaw: pl.yaw, roll: 0, dir: 1, y: 0.95, radius: 4.4, width: 1.1, arc: PI * 2 - 0.2, color: col, dur: 0.35, sweep: 0.5 });
        g.vfx.ring(pl.pos, col, { r0: 1, r1: 5.2, dur: 0.4, width: 0.07 });
        g.shake(0.3, 0.2); sfx.swing(1.5);
      });
      if (f >= 0.95) pl.spinAngle = 0;
      return true;
    }
    case 'javelin': {
      if (f >= 0.46) once('throw', () => {
        const tgt = a.target && !a.target.dead ? a.target : null;
        const dir = tgt ? new THREE.Vector3(tgt.pos.x - pl.pos.x, 0, tgt.pos.z - pl.pos.z).normalize() : fwd.clone();
        const pos = pl.pos.clone().addScaledVector(dir, 0.8); pos.y = 1.5;
        const m = bladeMesh(LIGHTNING, 2.2, 0.12);
        const mult = a.skill.mult;
        g.spawnProjectile({ pos, dir, speed: 28, life: 0.75, radius: 0.9, mult: mult * 0.5, color: col, kind: 'skill', mesh: m.obj, dispose: m.dispose, pierce: true,
          onHit: (e) => boltFx(g, e.pos.clone().setY(1.2), e.pos.clone().setY(0.1), LIGHTNING, 0.05, 0.15),
          onEnd: (p) => {
            const at = p.pos.clone().setY(0);
            g.hitArc(at, 0, 3.3, PI * 2, mult, { kind: 'skill', heavy: true, origin: at });
            lightningStrike(g, at, LIGHTNING, 1.3);
            g.vfx.pillar(at, col, { radius: 1.2, height: 10, dur: 0.5 });
            g.shake(0.35, 0.25);
          } });
        sfx.swing(1.4);
        g.slowMo(0.6, 0.1);
      });
      return true;
    }
    case 'pike': {
      const from = a.from, to = a.land;
      let h = 0;
      if (f < 0.42) h = Math.sin(clamp01((f - 0.1) / 0.32) * PI / 2) * 6.5;
      else if (f < 0.5) h = 6.5 * (1 - (f - 0.42) / 0.08);
      if (f < 0.5) { const q = clamp01((f - 0.1) / 0.4); pl.pos.x = from.x + (to.x - from.x) * q * 0.85; pl.pos.z = from.z + (to.z - from.z) * q * 0.85; }
      pl.rig.body.position.y += h;
      if (f > 0.15 && f < 0.48 && Math.random() < 0.7) boltFx(g, pl.pos.clone().setY(h + 1.2), pl.pos.clone().setY(h + 1.2).add(new THREE.Vector3(rnd(-1.5, 1.5), rnd(-1, 1), rnd(-1.5, 1.5))), LIGHTNING, 0.04, 0.1);
      if (f >= 0.5) once('impact', () => {
        g.world.unstick(pl.pos, pl.radius);
        g.hitArc(to, 0, 5.2, PI * 2, a.skill.mult, { kind: 'ultimate', heavy: true, origin: to });
        lightningStrike(g, to, LIGHTNING, 1.25);
        g.vfx.ring(to, col, { r0: 0.4, r1: 9, dur: 0.6, width: 0.05, opacity: 0.8 });
        g.vfx.burst(to.clone().setY(0.4), col, 16, 12, 0.6, 0.26, 10, 0.8);
        smokeFx(g, to, 6, 3);
        sfx.explosion(1.4); g.shake(0.9, 0.5); g.flash(0.18, '#fff4c8'); g.hitStop(0.1); g.slowMo(0.3, 0.35);
        const cands = g.enemies.filter((e) => !e.dead && e.pos.distanceTo(to) < 9);
        a.strikes = Array.from({ length: 7 }, (_, i) => cands.length && i % 2 === 0 ? cands[(i / 2) % cands.length].pos.clone().setY(0) : to.clone().add(new THREE.Vector3(Math.sin(i * 2.4) * rnd(2.5, 6), 0, Math.cos(i * 2.4) * rnd(2.5, 6))));
      });
      if (a.strikes) for (let i = 0; i < 7; i++) {
        if (f >= 0.56 + i * 0.05) once('s' + i, () => { const p = a.strikes[i]; lightningStrike(g, p, i % 2 ? STORM : LIGHTNING, 0.9); g.hitArc(p, 0, 2.4, PI * 2, a.skill.mult * 0.13, { kind: 'skill', multiHit: true, origin: p }); g.shake(0.2, 0.12); });
      }
      return true;
    }
    // ================= MAGE =================
    case 'flameorb': {
      if (f >= 0.42) once('cast', () => {
        const tgt = a.target && !a.target.dead ? a.target : null;
        const dir = tgt ? new THREE.Vector3(tgt.pos.x - pl.pos.x, 0, tgt.pos.z - pl.pos.z).normalize() : fwd.clone();
        const pos = pl.pos.clone().addScaledVector(dir, 0.9); pos.y = 1.3;
        const m = orbMesh(FIRE, 0.42);
        const mult = a.skill.mult;
        g.spawnProjectile({ pos, dir, speed: 11, life: 1.6, radius: 0.7, mult: mult * 0.3, color: FIRE, kind: 'skill', mesh: m.obj, dispose: m.dispose, homing: tgt, turn: 2.2, pierce: false,
          onEnd: (p) => {
            const at = p.pos.clone().setY(0);
            g.hitArc(at, 0, 3.1, PI * 2, mult, { kind: 'skill', heavy: true, origin: at });
            g.vfx.burst(at.clone().setY(0.6), FIRE, 40, 9, 0.7, 0.45, 2, 0.8);
            g.vfx.burst(at.clone().setY(0.6), 0xffd27a, 20, 5, 0.5, 0.35, -2);
            g.vfx.ring(at, FIRE, { r0: 0.4, r1: 3.4, dur: 0.4, width: 0.1 });
            g.vfx.flashLight(at, FIRE, 45, 0.4, 14);
            sfx.explosion(0.8); g.shake(0.3, 0.2);
          } });
      });
      return true;
    }
    case 'frostnova': {
      if (f >= 0.35) once('nova', () => {
        g.hitArc(pl.pos, 0, 4.6, PI * 2, a.skill.mult, { kind: 'skill' });
        for (const e of g.enemies) if (!e.dead && e.state !== 'spawn' && e.pos.distanceTo(pl.pos) < 4.6 + e.radius) e.freeze?.(e.boss ? 0.9 : 2.2);
        g.vfx.ring(pl.pos, ICE, { r0: 0.4, r1: 5, dur: 0.5, width: 0.12 });
        g.vfx.ring(pl.pos, 0xffffff, { r0: 0.3, r1: 4.6, dur: 0.35, width: 0.08 });
        for (let i = 0; i < 14; i++) {
          const ang = i / 14 * PI * 2, d = rnd(1.6, 4.4);
          spike(g, new THREE.Vector3(pl.pos.x + Math.sin(ang) * d, 0, pl.pos.z + Math.cos(ang) * d));
        }
        g.vfx.burst(pl.pos.clone().setY(0.6), ICE, 40, 8, 0.6, 0.3, 1, 0.3);
        sfx.glint(); sfx.explosion(0.5); g.shake(0.25, 0.2);
      });
      return true;
    }
    case 'chain': {
      if (f >= 0.4) once('zap', () => {
        let from = pl.pos.clone().addScaledVector(fwd, 0.9).setY(1.5);
        const hit = new Set();
        let cur = a.target && !a.target.dead ? a.target : g.findTarget(pl.pos, pl.yaw, 11);
        let n = 0;
        while (cur && n < 6) {
          hit.add(cur);
          const to = cur.pos.clone().setY(1.0 * cur.rig.root.scale.y);
          boltFx(g, from, to, STORM, 0.08, 0.3); boltFx(g, from, to, 0xffffff, 0.03, 0.2);
          g.damageEnemy(cur, a.skill.mult * (1 - n * 0.06), { kind: 'skill', multiHit: true }, new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize());
          g.vfx.burst(to, STORM, 10, 5, 0.3, 0.22, 2);
          from = to; n++;
          let best = null, bd = 7;
          for (const e of g.enemies) { if (e.dead || hit.has(e) || e.state === 'spawn') continue; const d = e.pos.distanceTo(cur.pos); if (d < bd) { bd = d; best = e; } }
          cur = best;
        }
        if (!n) boltFx(g, from, from.clone().addScaledVector(fwd, 6), STORM, 0.08, 0.25);
        sfx.explosion(0.4); g.hitStop(0.04);
      });
      return true;
    }
    case 'meteor': {
      if (f >= 0.35) once('call', () => {
        const at = (a.target && !a.target.dead ? a.target.pos.clone() : pl.pos.clone().addScaledVector(fwd, 6)).setY(0);
        if (!g.world.walkable(at.x, at.z, 0.2)) at.copy(pl.pos).setY(0);
        const mult = a.skill.mult;
        fallFx(g, at, FIRE, { size: 1.6, dur: 0.75, onImpact: () => {
          g.hitArc(at, 0, 4.6, PI * 2, mult, { kind: 'skill', heavy: true, launch: true, origin: at });
          g.vfx.ring(at, 0xffd27a, { r0: 0.5, r1: 6.5, dur: 0.6, width: 0.1 });
          g.vfx.burst(at.clone().setY(0.5), FIRE, 36, 13, 0.8, 0.4, 10, 0.8);
          smokeFx(g, at, 8, 3.2);
          g.vfx.flashLight(at, FIRE, 26, 0.5, 16);
          sfx.explosion(1.3); g.shake(0.8, 0.45); g.flash(0.1, '#ffb070'); g.hitStop(0.08);
        } });
      });
      return true;
    }
    case 'starfall': {
      if (Math.random() < 0.5) g.vfx.embers(pl.pos.clone().setY(0.2), ARCANE, 2, 1.2, 2.5, 0.25, 0.8);
      a.stars.forEach((s, i) => {
        if (f < 0.16 + i * 0.075) return;
        once('st' + i, () => {
          const at = (s.e && !s.e.dead ? s.e.pos.clone() : s.p || pl.pos.clone()).setY(0);
          const c = i % 3 === 0 ? 0xfff2b0 : i % 3 === 1 ? ARCANE : ICE;
          fallFx(g, at, c, { size: 0.8, dur: 0.28, from: new THREE.Vector3(rnd(-3, 3), 18, rnd(-3, 3)), onImpact: () => {
            g.hitArc(at, 0, 2.0, PI * 2, a.skill.mult, { kind: 'skill', heavy: i === 8, origin: at });
            g.vfx.ring(at, c, { r0: 0.3, r1: 2.8, dur: 0.35, width: 0.07 });
            g.vfx.burst(at.clone().setY(0.4), c, 14, 7, 0.5, 0.28, 6);
            sfx.explosion(0.6); g.shake(0.25, 0.15);
          } });
        });
      });
      if (f >= 0.88) once('end', () => { g.vfx.ring(pl.pos, ARCANE, { r0: 0.5, r1: 10, dur: 0.6, width: 0.07 }); g.flash(0.12, '#e8d4ff'); });
      return true;
    }
    // ================= ASSASSIN =================
    case 'viper': {
      const tgt = a.target && !a.target.dead ? a.target : null;
      if (f >= 0.15) once('blink', () => {
        smokeFx(g, pl.pos, 4, 1.0);
        if (tgt) {
          const back = new THREE.Vector3(-Math.sin(tgt.yaw), 0, -Math.cos(tgt.yaw));
          const p = tgt.pos.clone().addScaledVector(back, tgt.radius + 0.8);
          if (g.world.walkable(p.x, p.z, pl.radius)) pl.pos.set(p.x, pl.pos.y, p.z); else g.world.move(pl.pos, tgt.pos.x - pl.pos.x, tgt.pos.z - pl.pos.z, pl.radius);
          pl.yaw = pl.targetYaw = Math.atan2(tgt.pos.x - pl.pos.x, tgt.pos.z - pl.pos.z);
        } else g.world.move(pl.pos, fwd.x * 5, fwd.z * 5, pl.radius);
        smokeFx(g, pl.pos, 4, 1.0);
        g.skillfx.afterimage(CRIMSON, 0.35);
      });
      if (f >= 0.52) once('stab', () => {
        const dir = pl.forward();
        if (tgt) g.damageEnemy(tgt, a.skill.mult, { kind: 'skill', heavy: true, forceCrit: true }, dir);
        else g.hitArc(pl.pos, pl.yaw, 2.4, 1.6, a.skill.mult, { kind: 'skill', heavy: true, forceCrit: true });
        g.vfx.slash({ pos: pl.pos, yaw: pl.yaw, roll: PI / 2, dir: 1, y: 1.05, radius: 1.8, width: 0.4, color: CRIMSON, dur: 0.25 });
        g.vfx.burst(pl.pos.clone().addScaledVector(dir, 1.2).setY(1.1), CRIMSON, 16, 6, 0.4, 0.25, 4);
        sfx.hit(true, true); g.hitStop(0.06);
      });
      return true;
    }
    case 'flurry': {
      pl.spinAngle = f * PI * 2 * 4;
      g.world.move(pl.pos, fwd.x * 4.2 * dt, fwd.z * 4.2 * dt, pl.radius);
      if (mlen > 0.1) g.world.move(pl.pos, wx * 2.5 * dt, wz * 2.5 * dt, pl.radius);
      a.tick = (a.tick ?? 0) - dt;
      if (f < 0.9 && a.tick <= 0) {
        a.tick = 0.095;
        g.hitArc(pl.pos, 0, 2.9, PI * 2, a.skill.mult, { kind: 'skill', multiHit: true });
        g.vfx.slash({ pos: pl.pos, yaw: pl.yaw + pl.spinAngle, roll: rnd(-0.6, 0.6), dir: Math.random() < 0.5 ? 1 : -1, y: rnd(0.8, 1.4), radius: 2.4, width: 0.45, arc: 2.8, color: Math.random() < 0.25 ? 0xffffff : CRIMSON, dur: 0.2, sweep: 0.4 });
        sfx.swing(0.7);
      }
      if (f >= 0.95) pl.spinAngle = 0;
      return true;
    }
    case 'veil': {
      if (f >= 0.2) once('smoke', () => {
        smokeFx(g, pl.pos, 10, 2.6);
        g.vfx.ring(pl.pos, 0x6a3a4a, { r0: 0.5, r1: 4, dur: 0.5, width: 0.1, opacity: 0.6 });
        pl.stealthT = a.skill.dur || 4;
        for (const e of g.enemies) { if (!e.dead && (e.state === 'windup')) { e.releaseToken(); if (e.tele) { e.tele.alive = false; e.tele = null; } e.setState('chase'); e.cool = 1; } }
        g.setJobFilter('stealth', pl.stealthT);
        sfx.dodge();
      });
      return true;
    }
    case 'fan': {
      if (f >= 0.4) once('throw', () => {
        for (let i = 0; i < 9; i++) {
          const ang = pl.yaw + (i - 4) * 0.2;
          const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
          const pos = pl.pos.clone().addScaledVector(dir, 0.6); pos.y = 1.2;
          const m = bladeMesh(CRIMSON, 0.55, 0.07);
          g.spawnProjectile({ pos, dir, speed: 24, life: 0.42, radius: 0.5, mult: a.skill.mult, color: CRIMSON, kind: 'skill', mesh: m.obj, dispose: m.dispose, pierce: false, quiet: true });
        }
        sfx.swing(1.2);
      });
      return true;
    }
    case 'nocturne': {
      const V = a.victims;
      if (V.length) {
        for (let i = 0; i < 8; i++) {
          const t0 = 0.1 + i * 0.075;
          if (f < t0) break;
          once('n' + i, () => {
            const e = V[i % V.length];
            if (e.dead) return;
            const ang = rnd(0, PI * 2);
            const p = e.pos.clone().add(new THREE.Vector3(Math.sin(ang) * (e.radius + 0.9), 0, Math.cos(ang) * (e.radius + 0.9)));
            const before = pl.pos.clone();
            if (g.world.walkable(p.x, p.z, pl.radius)) pl.pos.set(p.x, 0, p.z);
            pl.yaw = pl.targetYaw = Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
            g.vfx.streak(before.setY(1), pl.pos.clone().setY(1), CRIMSON, 10, 0.35);
            g.vfx.slash({ pos: e.pos, yaw: rnd(0, PI * 2), roll: rnd(-1.2, 1.2), dir: 1, y: 1.0 * e.rig.root.scale.y, radius: 1.8 * e.rig.root.scale.y, width: 0.18, arc: 2.2, color: CRIMSON, dur: 0.6, sweep: 0.15 });
            a.cuts.set(e, (a.cuts.get(e) || 0) + 1);
            g.skillfx.afterimage(CRIMSON, 0.6);
            sfx.swing(1.1);
          });
        }
      } else if (f < 0.6 && Math.random() < 0.4) g.skillfx.afterimage(CRIMSON, 0.3);
      if (f >= 0.8) once('shatter', () => {
        g.setJobFilter(null);
        for (const [e, n] of a.cuts) {
          if (e.dead) continue;
          const d = new THREE.Vector3(e.pos.x - pl.pos.x, 0, e.pos.z - pl.pos.z).normalize();
          g.damageEnemy(e, a.skill.mult * n, { kind: 'ultimate', heavy: true, forceCrit: true }, d);
          g.vfx.burst(e.pos.clone().setY(1), CRIMSON, 26, 9, 0.6, 0.35, 4);
          g.vfx.slash({ pos: e.pos, yaw: rnd(0, PI * 2), roll: PI / 2, dir: 1, y: 1.0, radius: 2.4, width: 0.6, color: 0xffffff, dur: 0.3 });
        }
        if (!a.cuts.size) g.hitArc(pl.pos, 0, 4, PI * 2, a.skill.mult, { kind: 'ultimate', heavy: true });
        sfx.explosion(1.2); sfx.hit(true, true); g.shake(0.7, 0.4); g.flash(0.4, '#ff8094'); g.hitStop(0.12); g.slowMo(0.25, 0.4);
      });
      return true;
    }
  }
  return false;
}

/** ice spike that pops out of the ground (Frost Nova) */
function spike(g, pos) {
  const geo = new THREE.ConeGeometry(rnd(0.12, 0.22), rnd(0.7, 1.4), 5);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ICE).multiplyScalar(1.5), transparent: true, opacity: 0.85, toneMapped: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos.x, -0.6, pos.z); m.rotation.set(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4));
  g.scene.add(m);
  g.vfx.add({ obj: m, t: 0, dur: 1.6, dispose: () => { geo.dispose(); mat.dispose(); }, update: (f) => {
    const q = f.t / f.dur; m.position.y = q < 0.12 ? -0.6 + (q / 0.12) * 0.9 : 0.3 - Math.max(0, q - 0.7) * 2; mat.opacity = q > 0.7 ? 0.85 * (1 - (q - 0.7) / 0.3) : 0.85;
  } });
}

export { smokeFx, orbMesh };
