// Stylized character models built from primitives + a procedural pose rig.
// Every character faces +Z. Right hand side is -X.
import * as THREE from 'three';
import { toon, glow, outline } from '../engine/renderer.js';

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 10);
const sphere = (r, w = 12, h = 10) => new THREE.SphereGeometry(r, w, h);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const cyl = (rt, rb, h, s = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);

function part(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], ol = 0.025, scale) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  if (ol) outline(m, ol);
  parent.add(m);
  return m;
}
const group = (parent, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; };

/**
 * Generic humanoid rig.
 * p: { legU, legL, torso, head, shoulderW, hipW, armU, armL, limbR, bodyR, colors{skin, top, bottom, boots}, ol }
 */
export function humanoid(p) {
  const root = new THREE.Group();
  const body = group(root);
  const legLen = p.legU + p.legL + 0.06;
  const hips = group(body, [0, legLen, 0]);
  const ol = p.ol ?? 0.022;
  const c = p.colors;

  part(hips, capsule(p.bodyR * 0.95, 0.08), toon(c.bottom), [0, 0.02, 0], [0, 0, Math.PI / 2], ol, [1, 1, 0.75]);
  const spine = group(hips, [0, 0.06, 0]);
  const chest = part(spine, capsule(p.bodyR, p.torso * 0.75), toon(c.top), [0, p.torso * 0.5, 0], [0, 0, 0], ol, [1.12, 1, 0.78]);
  const neck = group(spine, [0, p.torso + 0.02, 0]);
  const head = group(neck, [0, p.head * 1.05, 0]);
  part(head, sphere(p.head), toon(c.skin), [0, 0, 0], [0, 0, 0], ol, [0.92, 1.05, 0.98]);

  const mkArm = (side) => {
    const sh = group(spine, [side * p.shoulderW, p.torso * 0.88, 0]);
    part(sh, capsule(p.limbR * 1.05, p.armU - p.limbR), toon(c.sleeve ?? c.top), [0, -p.armU / 2, 0], [0, 0, 0], ol);
    const el = group(sh, [0, -p.armU, 0]);
    part(el, capsule(p.limbR * 0.9, p.armL - p.limbR), toon(c.forearm ?? c.skin), [0, -p.armL / 2, 0], [0, 0, 0], ol);
    const wr = group(el, [0, -p.armL, 0]);
    part(wr, sphere(p.limbR * 1.15, 8, 6), toon(c.hand ?? c.skin), [0, -0.03, 0], [0, 0, 0], ol);
    return { sh, el, wr };
  };
  const mkLeg = (side) => {
    const hip = group(hips, [side * p.hipW, 0, 0]);
    part(hip, capsule(p.limbR * 1.25, p.legU - p.limbR), toon(c.bottom), [0, -p.legU / 2, 0], [0, 0, 0], ol);
    const kn = group(hip, [0, -p.legU, 0]);
    part(kn, capsule(p.limbR * 1.05, p.legL - p.limbR), toon(c.boots ?? c.bottom), [0, -p.legL / 2, 0], [0, 0, 0], ol);
    part(kn, box(p.limbR * 2.2, p.limbR * 1.4, p.limbR * 4), toon(c.boots ?? c.bottom), [0, -p.legL - 0.02, p.limbR * 0.9], [0, 0, 0], ol);
    return { hip, kn };
  };
  const armL = mkArm(1), armR = mkArm(-1), legL = mkLeg(1), legR = mkLeg(-1);
  const rig = {
    root, body, hips, spine, neck, head, chest,
    shL: armL.sh, elL: armL.el, wrL: armL.wr, shR: armR.sh, elR: armR.el, wrR: armR.wr,
    hipL: legL.hip, knL: legL.kn, hipR: legR.hip, knR: legR.kn,
    baseY: legLen, extras: {},
  };
  return rig;
}

// ------------------------------------------------------------------
// Pose system: a pose is { joint: [x,y,z] } (bodyY = number offset)
// ------------------------------------------------------------------
const JOINTS = ['body', 'spine', 'neck', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR'];
const Z3 = [0, 0, 0];
export function blankPose() { const p = { bodyY: 0 }; for (const j of JOINTS) p[j] = [0, 0, 0]; return p; }
export function lerpPose(a, b, t, out = blankPose()) {
  for (const j of JOINTS) {
    const x = a[j] || Z3, y = b[j] || x;
    out[j][0] = x[0] + (y[0] - x[0]) * t; out[j][1] = x[1] + (y[1] - x[1]) * t; out[j][2] = x[2] + (y[2] - x[2]) * t;
  }
  out.bodyY = (a.bodyY || 0) + ((b.bodyY ?? a.bodyY ?? 0) - (a.bodyY || 0)) * t;
  return out;
}
const ease = (t) => t * t * (3 - 2 * t);
/** keys: [[t, pose, easeFn?], ...] where missing joints inherit from base */
export function samplePose(keys, t, base, out) {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const k0 = keys[i], k1 = keys[Math.min(i + 1, keys.length - 1)];
  const span = k1[0] - k0[0];
  const lt = span > 0 ? Math.min(1, Math.max(0, (t - k0[0]) / span)) : 1;
  const e = (k1[2] || ease)(lt);
  const a = fill(k0[1], base), b = fill(k1[1], base);
  return lerpPose(a, b, e, out);
}
function fill(p, base) {
  // merges a sparse pose over the base pose (base changes per frame, so no caching of result)
  const o = { bodyY: p.bodyY ?? base.bodyY };
  for (const j of JOINTS) o[j] = p[j] || base[j];
  return o;
}
export function applyPose(rig, p) {
  rig.body.rotation.set(p.body[0], p.body[1], p.body[2]);
  rig.body.position.y = p.bodyY;
  for (const j of JOINTS) {
    if (j === 'body') continue;
    const n = rig[j]; if (!n) continue;
    const v = p[j]; n.rotation.set(v[0], v[1], v[2]);
  }
}
/** Locomotion base pose from speed (0..1) and gait phase. */
export function locomotion(out, phase, speed, t, style = {}) {
  const s = Math.min(1, speed);
  const sw = Math.sin(phase), sw2 = Math.cos(phase);
  const breathe = Math.sin(t * 2.2) * 0.03 * (1 - s);
  const hunch = style.hunch || 0;
  out.body[0] = 0.12 * s + hunch * 0.3; out.body[1] = 0; out.body[2] = 0;
  out.bodyY = Math.abs(sw) * 0.07 * s - 0.03 * s + breathe * 0.3;
  out.spine[0] = 0.08 * s + breathe + hunch; out.spine[1] = sw * 0.18 * s; out.spine[2] = 0;
  out.neck[0] = -0.08 * s - hunch * 0.6; out.neck[1] = -sw * 0.1 * s; out.neck[2] = 0;
  out.hipL[0] = -sw * 0.85 * s; out.hipL[1] = 0; out.hipL[2] = 0.03;
  out.hipR[0] = sw * 0.85 * s; out.hipR[1] = 0; out.hipR[2] = -0.03;
  out.knL[0] = Math.max(0, -sw2) * 1.25 * s + 0.05; out.knL[1] = out.knL[2] = 0;
  out.knR[0] = Math.max(0, sw2) * 1.25 * s + 0.05; out.knR[1] = out.knR[2] = 0;
  out.shL[0] = sw * 0.75 * s + breathe; out.shL[1] = 0; out.shL[2] = 0.12 + 0.05 * s;
  out.elL[0] = -0.25 - 0.55 * s; out.elL[1] = out.elL[2] = 0;
  out.wrL[0] = out.wrL[1] = out.wrL[2] = 0;
  const armR = style.weaponArm ? 0.35 : 0.75;
  out.shR[0] = -sw * armR * s - breathe + (style.weaponArm ? 0.1 : 0); out.shR[1] = 0; out.shR[2] = -0.14 - 0.05 * s;
  out.elR[0] = -0.3 - 0.4 * s; out.elR[1] = out.elR[2] = 0;
  out.wrR[0] = style.wristR ?? 0; out.wrR[1] = 0; out.wrR[2] = 0;
  if (style.armsForward) { // claw creatures
    out.shL[0] -= 0.7; out.shR[0] -= 0.7; out.elL[0] -= 0.4; out.elR[0] -= 0.4;
  }
  return out;
}

// ------------------------------------------------------------------
// Weapons
// ------------------------------------------------------------------
export function makeSword(opts = {}) {
  const g = new THREE.Group();
  const len = opts.len ?? 1.05, w = opts.width ?? 0.075;
  const bladeMat = toon(opts.blade ?? 0xcfdcec);
  const blade = part(g, box(0.018, w, len), bladeMat, [0, 0, 0.14 + len / 2], [0, 0, 0], 0.012);
  // tip
  part(g, cone(w * 0.72, 0.16, 4), bladeMat, [0, 0, 0.14 + len + 0.07], [Math.PI / 2, Math.PI / 4, 0], 0.012, [0.35, 1, 1]);
  const edge = new THREE.Mesh(box(0.022, 0.012, len * 0.96), glow(opts.edge ?? 0x6fd4ff, opts.edgeI ?? 2.4));
  edge.position.set(0, w / 2 + 0.002, 0.14 + len / 2); g.add(edge);
  part(g, box(0.05, 0.24, 0.05), toon(opts.guard ?? 0x1b2233), [0, 0, 0.12], [0, 0, 0], 0.012);
  part(g, cyl(0.025, 0.025, 0.2, 6), toon(opts.grip ?? 0x0b0d14), [0, 0, 0.0], [Math.PI / 2, 0, 0], 0.01);
  if (opts.gem !== false) {
    const gem = new THREE.Mesh(sphere(0.03, 6, 5), glow(opts.edge ?? 0x6fd4ff, 3)); gem.position.set(0, 0, 0.12); g.add(gem);
  }
  g.userData = { blade, edge, length: len };
  return g;
}

/** spear: shaft along +Z, grip at the origin, head forward */
export function makeSpear(opts = {}) {
  const g = new THREE.Group();
  const back = opts.back ?? 0.95, front = opts.front ?? 1.15;
  const shaft = part(g, cyl(0.021, 0.021, back + front, 6), toon(opts.shaft ?? 0x3a2c22), [0, 0, (front - back) / 2], [Math.PI / 2, 0, 0], 0.008);
  for (const z of [-back + 0.04, 0.12, front - 0.06]) part(g, cyl(0.03, 0.03, 0.05, 6), toon(opts.metal ?? 0xc9a24a), [0, 0, z], [Math.PI / 2, 0, 0], 0.006);
  const headM = toon(opts.blade ?? 0xe8eef8);
  part(g, cone(0.06, 0.46, 4), headM, [0, 0, front + 0.21], [Math.PI / 2, Math.PI / 4, 0], 0.008, [0.38, 1, 1]);
  // side crescent fins
  for (const sd of [1, -1]) part(g, cone(0.03, 0.18, 4), headM, [0, sd * 0.075, front + 0.06], [sd > 0 ? -0.93 : -2.21, 0, 0], 0.006, [0.4, 1, 1]);
  const edge = new THREE.Mesh(box(0.01, 0.012, 0.38), glow(opts.edge ?? 0xffc94a, opts.edgeI ?? 2.4)); edge.position.set(0, 0, front + 0.2); g.add(edge);
  const tassel = part(g, cone(0.035, 0.16, 5), toon(opts.tassel ?? 0xc0392b), [0, -0.05, front - 0.1], [0.2, 0, 0], 0.006);
  g.userData = { edge, length: front + 0.42, shaft, tassel };
  return g;
}
/** staff: along +Z, crystal at the far end */
export function makeStaff(opts = {}) {
  const g = new THREE.Group();
  const back = 0.42, front = 1.05;
  part(g, cyl(0.024, 0.03, back + front, 6), toon(opts.wood ?? 0x3b2a4a), [0, 0, (front - back) / 2], [Math.PI / 2, 0, 0], 0.008);
  const cage = toon(opts.metal ?? 0xb89a5a);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; part(g, box(0.014, 0.014, 0.24), cage, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, front + 0.06], [Math.sin(a) * 0.25, -Math.cos(a) * 0.25, 0], 0.004); }
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), glow(opts.edge ?? 0xb47dff, opts.edgeI ?? 3, { unique: true }));
  crystal.position.z = front + 0.1; crystal.scale.set(1, 1, 1.5); g.add(crystal);
  part(g, cyl(0.04, 0.03, 0.06, 6), cage, [0, 0, front - 0.06], [Math.PI / 2, 0, 0], 0.006);
  g.userData = { edge: crystal, length: front + 0.1, crystal };
  return g;
}
/** dagger: short blade along +Z */
export function makeDagger(opts = {}) {
  const g = new THREE.Group();
  const len = opts.len ?? 0.36, w = 0.05;
  const bladeMat = toon(opts.blade ?? 0xd6dbe6);
  part(g, box(0.014, w, len), bladeMat, [0, 0, 0.1 + len / 2], [0, 0, 0], 0.008);
  part(g, cone(w * 0.7, 0.1, 4), bladeMat, [0, 0, 0.1 + len + 0.045], [Math.PI / 2, Math.PI / 4, 0], 0.008, [0.3, 1, 1]);
  const edge = new THREE.Mesh(box(0.016, 0.01, len * 0.95), glow(opts.edge ?? 0xff3b5c, opts.edgeI ?? 2.2)); edge.position.set(0, -w / 2 - 0.002, 0.1 + len / 2); g.add(edge);
  part(g, box(0.04, 0.12, 0.03), toon(opts.guard ?? 0x2a1018), [0, 0, 0.09], [0, 0, 0], 0.006);
  part(g, cyl(0.02, 0.02, 0.13, 6), toon(0x0b0d14), [0, 0, 0.02], [Math.PI / 2, 0, 0], 0.006);
  g.userData = { edge, length: 0.1 + len + 0.08 };
  return g;
}

// ------------------------------------------------------------------
// Mah Mate Viar
// ------------------------------------------------------------------
export function buildViar() {
  const rig = humanoid({
    legU: 0.46, legL: 0.44, torso: 0.5, head: 0.135, shoulderW: 0.19, hipW: 0.095,
    armU: 0.3, armL: 0.29, limbR: 0.048, bodyR: 0.14,
    colors: { skin: 0xf3cfb0, top: 0x161c2c, bottom: 0x141824, boots: 0x07080d, sleeve: 0x1a2236, forearm: 0x1a2236, hand: 0x0c0e15 },
  });
  const ol = 0.022;
  // hair: black with deep-blue sheen, swept spikes
  const hairMat = toon(0x0b0e18);
  part(rig.head, sphere(0.145, 12, 10), hairMat, [0, 0.045, -0.04], [0, 0, 0], ol, [1.03, 0.93, 0.98]);
  const browM = toon(0x0b0e18);
  for (const x of [0.05, -0.05]) { const b = new THREE.Mesh(box(0.048, 0.012, 0.012), browM); b.position.set(x, 0.035, 0.124); b.rotation.z = x > 0 ? 0.22 : -0.22; rig.head.add(b); }
  const mouth = new THREE.Mesh(box(0.035, 0.007, 0.008), toon(0x6a3a30)); mouth.position.set(0, -0.07, 0.122); rig.head.add(mouth);
  const spikes = [
    [0, 0.12, -0.08, -2.2, 0, 0, 0.06, 0.22], [0.08, 0.1, -0.06, -2.0, 0, -0.5, 0.05, 0.2], [-0.08, 0.1, -0.06, -2.0, 0, 0.5, 0.05, 0.2],
    [0.05, 0.12, 0.06, -0.9, 0, -0.3, 0.05, 0.17], [-0.05, 0.12, 0.07, -0.8, 0, 0.35, 0.05, 0.17], [0, 0.14, 0.02, -1.4, 0, 0, 0.055, 0.2],
    [0.12, 0.0, -0.02, -1.6, 0, -1.1, 0.04, 0.14], [-0.12, 0.0, -0.02, -1.6, 0, 1.1, 0.04, 0.14],
    [0.04, 0.06, 0.13, -0.35, 0, -0.2, 0.035, 0.14], [-0.035, 0.07, 0.13, -0.3, 0, 0.25, 0.035, 0.13],
  ];
  for (const [x, y, z, rx, ry, rz, r, h] of spikes) part(rig.head, cone(r, h, 5), hairMat, [x, y, z], [rx, ry, rz], 0.012);
  // eyes (glow when System is active)
  const eyeMat = glow(0x7fe3ff, 2.6, { unique: true });
  const eyeL = new THREE.Mesh(box(0.038, 0.016, 0.01), eyeMat); eyeL.position.set(0.05, 0.0, 0.126); rig.head.add(eyeL);
  const eyeR = eyeL.clone(); eyeR.position.x = -0.05; rig.head.add(eyeR);
  rig.extras.eyeMat = eyeMat;
  const lash = toon(0x0a0c16);
  for (const x of [0.05, -0.05]) { const l = new THREE.Mesh(box(0.05, 0.026, 0.008), lash); l.position.set(x, 0.002, 0.121); rig.head.add(l); }
  // long hunter coat: back + sides, open front, swings with motion
  const coatMat = toon(0x1d2438, { unique: true });
  coatMat.side = THREE.DoubleSide;
  const coatPivot = group(rig.hips, [0, 0.06, 0]);
  const coat = part(coatPivot, new THREE.CylinderGeometry(0.17, 0.29, 0.66, 12, 1, true, 0.75, Math.PI * 2 - 1.5).translate(0, -0.3, 0), coatMat, [0, 0, -0.01], [0, 0, 0], 0.012);
  rig.extras.coat = coatPivot;
  // coat upper (shoulders) + collar
  part(rig.spine, capsule(0.15, 0.3), toon(0x1d2438), [0, 0.28, -0.01], [0, 0, 0], ol, [1.18, 1, 0.82]);
  part(rig.neck, cyl(0.075, 0.1, 0.1, 10, true), coatMat, [0, 0.02, -0.01], [0, 0, 0], 0.012);
  // glowing trim lines on coat (System blue)
  const trim = glow(0x57c7ff, 1.8, { unique: true }); rig.extras.trimMat = trim;
  const t1 = new THREE.Mesh(box(0.012, 0.42, 0.012), trim); t1.position.set(0.085, 0.27, 0.115); rig.spine.add(t1);
  const t2 = t1.clone(); t2.position.x = -0.085; rig.spine.add(t2);
  // belt
  part(rig.hips, cyl(0.15, 0.15, 0.05, 12), toon(0x2b2116), [0, 0.07, 0], [0, 0, 0], 0.01, [1, 1, 0.8]);
  // porter's satchel: strap across the chest + worn bag on the left hip
  const leather = toon(0x4a3524);
  part(rig.spine, box(0.035, 0.5, 0.02), leather, [0.0, 0.3, 0.118], [0, 0, 0.62], 0.008);
  part(rig.spine, box(0.035, 0.5, 0.02), leather, [0.0, 0.3, -0.118], [0, 0, -0.62], 0.008);
  const bag = part(rig.hips, box(0.16, 0.15, 0.08), toon(0x5a4230), [0.17, -0.02, -0.06], [0, -0.4, 0.1], 0.012);
  part(bag, box(0.17, 0.06, 0.09), leather, [0, 0.06, 0.005], [0, 0, 0], 0.008);
  part(bag, box(0.025, 0.03, 0.01), toon(0xc9a24a), [0, 0.04, 0.05], [0, 0, 0], 0);
  // scarf: neck wrap + two trailing tails that ride the wind
  const scarfMat = toon(0x22314f, { unique: true }); scarfMat.side = THREE.DoubleSide;
  part(rig.neck, new THREE.TorusGeometry(0.085, 0.035, 6, 14), scarfMat, [0, 0.0, 0], [Math.PI / 2, 0, 0], 0.012, [1, 1.1, 1.2]);
  const tails = [];
  for (const [x, len] of [[0.035, 0.42], [-0.04, 0.34]]) {
    const pv = group(rig.neck, [x, 0.0, -0.09]);
    const tail = part(pv, box(0.065, len, 0.012).translate(0, -len / 2, 0), scarfMat, [0, 0, 0], [0, 0, 0], 0.01);
    const tip = new THREE.Mesh(box(0.066, 0.02, 0.014), glow(0x57c7ff, 1.6)); tip.position.y = -len; tail.add(tip);
    pv.rotation.x = 0.35; tails.push(pv);
  }
  rig.extras.scarf = tails;
  // shoulder guard (right)
  part(rig.shR, sphere(0.075, 8, 6), toon(0x262f47), [-0.02, -0.02, 0], [0, 0, 0], 0.014, [1.1, 0.8, 1]);
  // sword
  const sword = makeSword({ len: 1.0 });
  sword.position.set(0, -0.04, 0.0);
  rig.wrR.add(sword);
  rig.extras.sword = sword;
  // Day 4: every job weapon lives on the rig; the player shows the one its job uses
  const spear = makeSpear(); spear.position.set(0, -0.04, 0); rig.wrR.add(spear);
  const staff = makeStaff(); staff.position.set(0, -0.04, 0); rig.wrR.add(staff);
  const daggerR = makeDagger(); daggerR.position.set(0, -0.04, 0); rig.wrR.add(daggerR);
  const daggerL = makeDagger(); daggerL.position.set(0, -0.04, 0); rig.wrL.add(daggerL);
  rig.extras.weapons = { sword: [sword], spear: [spear], staff: [staff], dagger: [daggerR, daggerL] };
  for (const k of ['spear', 'staff', 'dagger']) for (const w of rig.extras.weapons[k]) w.visible = false;
  rig.root.scale.setScalar(1.12);
  return rig;
}

// ------------------------------------------------------------------
// Enemies
// ------------------------------------------------------------------
export function buildGloomling() {
  const rig = humanoid({
    legU: 0.2, legL: 0.2, torso: 0.3, head: 0.17, shoulderW: 0.14, hipW: 0.08,
    armU: 0.26, armL: 0.26, limbR: 0.04, bodyR: 0.15,
    colors: { skin: 0x3a2f52, top: 0x2b2340, bottom: 0x221b33, boots: 0x18121f, hand: 0x15101c },
  });
  const ol = 0.02;
  const eye = glow(0xffd23f, 3);
  const e1 = new THREE.Mesh(sphere(0.04, 8, 6), eye); e1.position.set(0.06, 0.02, 0.14); e1.scale.set(1.2, 0.6, 0.6); rig.head.add(e1);
  const e2 = e1.clone(); e2.position.x = -0.06; rig.head.add(e2);
  const skin = toon(0x3a2f52);
  part(rig.head, cone(0.06, 0.22, 5), skin, [0.15, 0.08, -0.02], [0, 0, -1.1], 0.015);
  part(rig.head, cone(0.06, 0.22, 5), skin, [-0.15, 0.08, -0.02], [0, 0, 1.1], 0.015);
  // grin
  const mouth = new THREE.Mesh(box(0.12, 0.012, 0.01), glow(0xff6a3d, 2)); mouth.position.set(0, -0.07, 0.15); rig.head.add(mouth);
  // claws
  const claw = toon(0xd9d0c0);
  for (const wr of [rig.wrL, rig.wrR]) for (let i = -1; i <= 1; i++) part(wr, cone(0.015, 0.11, 4), claw, [i * 0.025, -0.08, 0.02], [Math.PI, 0, 0], 0.008);
  // spine ridge
  for (let i = 0; i < 3; i++) part(rig.spine, cone(0.03, 0.1, 4), toon(0x5a3f7a), [0, 0.1 + i * 0.09, -0.13], [-0.9, 0, 0], 0.01);
  rig.extras.style = { hunch: 0.35, armsForward: true };
  rig.root.scale.setScalar(1.15);
  return rig;
}

export function buildGrunt() {
  const bone = 0xd8cfb8;
  const rig = humanoid({
    legU: 0.42, legL: 0.42, torso: 0.48, head: 0.13, shoulderW: 0.2, hipW: 0.1,
    armU: 0.3, armL: 0.28, limbR: 0.03, bodyR: 0.12,
    colors: { skin: bone, top: 0x5b4a3a, bottom: 0x3a3029, boots: 0x2a221c, sleeve: bone, forearm: bone, hand: bone },
  });
  const ol = 0.02;
  // ribcage over chest
  const ribs = toon(bone);
  for (let i = 0; i < 4; i++) part(rig.spine, new THREE.TorusGeometry(0.11 - i * 0.008, 0.016, 5, 12, Math.PI * 1.4), ribs, [0, 0.2 + i * 0.07, 0.02], [Math.PI / 2, 0, -Math.PI * 0.2 + Math.PI], 0.008);
  // helmet
  part(rig.head, new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x4b4f59), [0, 0.02, 0], [0, 0, 0], ol);
  part(rig.head, box(0.3, 0.03, 0.3), toon(0x3b3f48), [0, 0.02, 0], [0, 0, 0], 0.01);
  const eye = glow(0xff3344, 3);
  const e1 = new THREE.Mesh(sphere(0.022, 6, 5), eye); e1.position.set(0.045, -0.01, 0.115); rig.head.add(e1);
  const e2 = e1.clone(); e2.position.x = -0.045; rig.head.add(e2);
  // rusty sword
  const sword = makeSword({ len: 0.78, blade: 0x8a7d6b, edge: 0xff5544, edgeI: 0.9, guard: 0x3a2a1f, gem: false, width: 0.08 });
  rig.wrR.add(sword); rig.extras.sword = sword;
  // round shield on left forearm
  const shield = part(rig.elL, cyl(0.22, 0.22, 0.04, 14), toon(0x5a3b22), [0.06, -0.2, 0.04], [0, 0, Math.PI / 2], 0.015);
  part(shield, new THREE.TorusGeometry(0.22, 0.02, 5, 16), toon(0x6d6f78), [0, 0, 0], [Math.PI / 2, 0, 0], 0.008);
  part(shield, sphere(0.05, 8, 6), toon(0x6d6f78), [0, 0.03, 0], [0, 0, 0], 0.008);
  rig.extras.style = { weaponArm: true, wristR: 1.9 };
  rig.root.scale.setScalar(1.08);
  return rig;
}

export function buildHound() {
  // quadruped rig
  const root = new THREE.Group();
  const body = group(root, [0, 0.62, 0]);
  const fur = toon(0x2f2f38), dark = toon(0x1c1c22);
  const ol = 0.022;
  const torso = part(body, capsule(0.2, 0.55), fur, [0, 0, 0], [Math.PI / 2, 0, 0], ol, [1, 1, 0.9]);
  // ember cracks
  const ember = glow(0xff6a1a, 2.4);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(box(0.012, 0.18, 0.012), ember); c.position.set((i % 2 ? 1 : -1) * 0.17, 0.05, -0.25 + i * 0.16); c.rotation.z = i % 2 ? 0.5 : -0.5; body.add(c); }
  const neck = group(body, [0, 0.12, 0.38]);
  const head = group(neck, [0, 0.08, 0.12]);
  part(head, box(0.24, 0.2, 0.26), fur, [0, 0, 0], [0, 0, 0], ol);
  part(head, box(0.15, 0.12, 0.2), dark, [0, -0.03, 0.2], [0, 0, 0], ol);
  part(head, cone(0.05, 0.14, 4), fur, [0.08, 0.14, -0.04], [-0.3, 0, -0.2], 0.012);
  part(head, cone(0.05, 0.14, 4), fur, [-0.08, 0.14, -0.04], [-0.3, 0, 0.2], 0.012);
  const eye = glow(0xff3322, 3.2);
  const e1 = new THREE.Mesh(box(0.05, 0.02, 0.01), eye); e1.position.set(0.07, 0.04, 0.131); head.add(e1);
  const e2 = e1.clone(); e2.position.x = -0.07; head.add(e2);
  const jaw = group(head, [0, -0.08, 0.05]);
  part(jaw, box(0.13, 0.04, 0.2), dark, [0, -0.02, 0.1], [0, 0, 0], 0.012);
  // fangs
  for (const x of [-0.04, 0.04]) part(jaw, cone(0.012, 0.05, 4), toon(0xeeeeee), [x, 0.02, 0.18], [0, 0, 0], 0);
  const legs = [];
  for (const [x, z] of [[0.13, 0.28], [-0.13, 0.28], [0.13, -0.28], [-0.13, -0.28]]) {
    const hip = group(body, [x, -0.05, z]);
    part(hip, capsule(0.05, 0.22), fur, [0, -0.15, 0], [0, 0, 0], ol);
    const kn = group(hip, [0, -0.3, 0]);
    part(kn, capsule(0.035, 0.22), dark, [0, -0.13, 0], [0, 0, 0], ol);
    legs.push({ hip, kn });
  }
  const tail = group(body, [0, 0.08, -0.45]);
  part(tail, cone(0.06, 0.4, 5), fur, [0, 0, -0.18], [-Math.PI / 2 - 0.4, 0, 0], 0.012);
  root.scale.setScalar(1.25);
  return { root, body, neck, head, jaw, legs, tail, quad: true, baseY: 0.62, extras: {} };
}

export function animateHound(r, phase, speed, t, action) {
  const s = Math.min(1, speed);
  const sw = Math.sin(phase);
  r.body.position.y = r.baseY + Math.abs(Math.sin(phase)) * 0.06 * s;
  r.body.rotation.x = Math.sin(phase * 2) * 0.05 * s;
  const [fl, fr, bl, br] = r.legs;
  fl.hip.rotation.x = -sw * 0.9 * s; br.hip.rotation.x = -sw * 0.9 * s;
  fr.hip.rotation.x = sw * 0.9 * s; bl.hip.rotation.x = sw * 0.9 * s;
  for (const l of r.legs) l.kn.rotation.x = Math.max(0, -l.hip.rotation.x) * 0.8 + 0.1;
  r.tail.rotation.y = Math.sin(t * 6) * 0.3;
  r.neck.rotation.x = 0.1 * s; r.jaw.rotation.x = 0.05;
  if (action) {
    const { name, t: at } = action;
    if (name === 'windup') { r.body.rotation.x = -0.25 * Math.min(1, at * 3); r.body.position.y -= 0.12 * Math.min(1, at * 3); r.jaw.rotation.x = 0.5; r.neck.rotation.x = -0.3; }
    if (name === 'attack') { r.body.rotation.x = 0.2; r.jaw.rotation.x = at < 0.5 ? 0.6 : 0.05; r.neck.rotation.x = 0.4; for (const l of r.legs) l.hip.rotation.x = at < 0.5 ? -0.9 : 0.6; }
    if (name === 'hurt' || name === 'stagger') { r.body.rotation.z = Math.sin(at * 20) * 0.1; r.neck.rotation.x = -0.3; }
    if (name === 'groggy') { r.body.position.y = r.baseY - 0.3; for (const l of r.legs) { l.hip.rotation.x = -1.2; l.kn.rotation.x = 2; } r.neck.rotation.x = 0.6; }
  }
}

export function buildWarden() {
  const rig = humanoid({
    legU: 0.42, legL: 0.4, torso: 0.62, head: 0.13, shoulderW: 0.32, hipW: 0.14,
    armU: 0.36, armL: 0.36, limbR: 0.085, bodyR: 0.26,
    colors: { skin: 0x7a6158, top: 0x3a3f4f, bottom: 0x2b2a31, boots: 0x1b1b21, sleeve: 0x7a6158, forearm: 0x4a4f5f, hand: 0x5a4a44 },
    ol: 0.03,
  });
  const iron = toon(0x474d5e), dark = toon(0x23252e);
  const ol = 0.03;
  // massive pauldrons
  part(rig.shL, sphere(0.17, 10, 8), iron, [0.04, 0.02, 0], [0, 0, 0], ol, [1.2, 0.9, 1.1]);
  part(rig.shR, sphere(0.17, 10, 8), iron, [-0.04, 0.02, 0], [0, 0, 0], ol, [1.2, 0.9, 1.1]);
  for (const [s, sh] of [[1, rig.shL], [-1, rig.shR]]) for (let i = 0; i < 3; i++) part(sh, cone(0.04, 0.16, 5), dark, [s * (0.05 + i * 0.06), 0.15, -0.02], [0, 0, -s * 0.4], 0.012);
  // iron mask with single eye
  part(rig.head, box(0.26, 0.28, 0.26), iron, [0, 0.02, 0], [0, 0, 0], ol);
  const eye = new THREE.Mesh(sphere(0.035, 8, 6), glow(0xffa024, 3.4)); eye.position.set(0, 0.03, 0.135); rig.head.add(eye);
  rig.extras.eye = eye;
  // chains wrapped around arms & chest
  const chainMat = toon(0x8c8f99);
  const link = new THREE.TorusGeometry(0.04, 0.012, 4, 8);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(link, chainMat); m.position.set(Math.sin(i * 0.7) * 0.26, 0.1 + i * 0.06, Math.cos(i * 0.7) * 0.2); m.rotation.set(i % 2 ? Math.PI / 2 : 0, i * 0.7, 0); rig.spine.add(m); }
  for (const el of [rig.elL, rig.elR]) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(link, chainMat); m.position.set(0, -0.08 - i * 0.07, 0); m.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, 0); m.scale.setScalar(1.6); el.add(m); }
  // giant chained hammer
  const hammer = new THREE.Group();
  part(hammer, cyl(0.035, 0.035, 1.3, 6), toon(0x2a2018), [0, 0, 0.55], [Math.PI / 2, 0, 0], 0.015);
  const head = part(hammer, box(0.34, 0.34, 0.5), iron, [0, 0, 1.25], [0, 0, 0], 0.03);
  part(head, box(0.36, 0.06, 0.52), glow(0xffa024, 1.6), [0, 0, 0], [0, 0, 0], 0);
  rig.wrR.add(hammer); rig.extras.sword = hammer;
  rig.extras.style = { weaponArm: true, wristR: 1.6 };
  rig.root.scale.setScalar(1.95);
  return rig;
}

export function buildIgnar() {
  const rig = humanoid({
    legU: 0.46, legL: 0.44, torso: 0.6, head: 0.13, shoulderW: 0.27, hipW: 0.12,
    armU: 0.34, armL: 0.32, limbR: 0.07, bodyR: 0.21,
    colors: { skin: 0x2a0f14, top: 0x2b0d12, bottom: 0x1a0a0e, boots: 0x14070a, sleeve: 0x3a1218, forearm: 0x2b0d12, hand: 0x1a0a0e },
    ol: 0.028,
  });
  const ol = 0.028;
  const armor = toon(0x3a1218), gold = toon(0xb58a3a), black = toon(0x12080b);
  // helm with horns
  part(rig.head, box(0.26, 0.3, 0.28), armor, [0, 0.03, 0], [0, 0, 0], ol);
  part(rig.head, box(0.27, 0.03, 0.29), gold, [0, 0.09, 0], [0, 0, 0], 0.01);
  for (const s of [1, -1]) {
    const h1 = part(rig.head, cone(0.05, 0.34, 6), black, [s * 0.16, 0.16, -0.02], [0, 0, -s * 0.9], 0.015);
    part(h1, cone(0.03, 0.18, 6), black, [0, 0.2, 0], [0, 0, s * 0.8], 0.012);
  }
  const visor = new THREE.Mesh(box(0.2, 0.025, 0.02), glow(0xff2a2a, 3.6, { unique: true }));
  visor.position.set(0, 0.03, 0.145); rig.head.add(visor); rig.extras.visor = visor;
  // chest plate & pauldrons
  part(rig.spine, box(0.46, 0.4, 0.32), armor, [0, 0.38, 0.02], [0, 0, 0], ol);
  part(rig.spine, box(0.1, 0.36, 0.02), gold, [0, 0.38, 0.185], [0, 0, 0], 0.01);
  const core = new THREE.Mesh(sphere(0.05, 8, 6), glow(0xff3a20, 3.2, { unique: true })); core.position.set(0, 0.45, 0.19); rig.spine.add(core); rig.extras.core = core;
  for (const [s, sh] of [[1, rig.shL], [-1, rig.shR]]) {
    part(sh, sphere(0.15, 10, 8), armor, [s * 0.03, 0.03, 0], [0, 0, 0], ol, [1.25, 0.85, 1.1]);
    part(sh, box(0.2, 0.025, 0.2), gold, [s * 0.04, 0.1, 0], [0, 0, -s * 0.3], 0.01);
  }
  // fauld (armored skirt)
  const skirtMat = toon(0x2b0d12, { unique: true }); skirtMat.side = THREE.DoubleSide;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.33, 0.45, 10, 1, true).translate(0, -0.22, 0), skirtMat);
  outline(skirt, 0.015); rig.hips.add(skirt);
  // cape
  const capeMat = toon(0x7a0f1c, { unique: true }); capeMat.side = THREE.DoubleSide;
  const capePivot = group(rig.spine, [0, 0.58, -0.17]);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.25, 1, 4).translate(0, -0.62, 0), capeMat);
  outline(cape, 0.01); capePivot.add(cape); rig.extras.coat = capePivot;
  // greatsword with crimson runes
  const sword = makeSword({ len: 1.75, width: 0.16, blade: 0x30262a, edge: 0xff2a2a, edgeI: 3, guard: 0xb58a3a, grip: 0x14070a });
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(box(0.024, 0.05, 0.06), glow(0xff4a20, 3)); r.position.set(0, 0, 0.35 + i * 0.28); sword.add(r); }
  rig.wrR.add(sword); rig.extras.sword = sword;
  rig.extras.style = { weaponArm: true, wristR: 1.7 };
  rig.root.scale.setScalar(2.45);
  return rig;
}

// small blob shadow used under every actor (cheaper than shadow maps on phones)
let shadowTex;
export function blobShadow(radius = 0.6) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,.75)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1;
  return m;
}

// ------------------------------------------------------------------
// NPCs
// ------------------------------------------------------------------
/** Paman Dorr: a lazy-looking smith at the foot of the Spire. (Secretly the strongest human alive.) */
export function buildDorr() {
  const rig = humanoid({
    legU: 0.44, legL: 0.42, torso: 0.56, head: 0.14, shoulderW: 0.215, hipW: 0.105,
    armU: 0.31, armL: 0.3, limbR: 0.056, bodyR: 0.175,
    colors: { skin: 0xd6a07c, top: 0x6b5238, bottom: 0x2e2924, boots: 0x18120d, sleeve: 0x6b5238, forearm: 0xd6a07c, hand: 0xc99472 },
  });
  const ol = 0.024;
  // messy grey-brown hair, red bandana, stubble, sleepy eyes
  const hair = toon(0x6e665e);
  part(rig.head, sphere(0.148, 12, 10), hair, [0, 0.045, -0.045], [0, 0, 0], ol, [1.04, 0.88, 0.97]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    part(rig.head, cone(0.045, 0.13, 4), hair, [Math.sin(a) * 0.12, 0.06 + Math.random() * 0.04, Math.cos(a) * 0.1 - 0.03], [Math.cos(a) * 0.9 - 0.3, 0, -Math.sin(a) * 0.9], 0.01);
  }
  part(rig.head, cyl(0.152, 0.152, 0.05, 14, true), toon(0x9a2a24), [0, 0.07, -0.005], [-0.12, 0, 0], 0.01);
  const knot = part(rig.head, box(0.06, 0.09, 0.03), toon(0x9a2a24), [0.0, 0.05, -0.16], [0.4, 0, 0.5], 0.008);
  part(knot, box(0.04, 0.12, 0.012), toon(0x9a2a24), [0.03, -0.08, 0], [0, 0, -0.4], 0.006);
  part(rig.head, new THREE.SphereGeometry(0.142, 12, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.3), toon(0x8d6a52), [0, 0.0, 0.006], [0, 0, 0], 0);
  const lid = toon(0x2a1d16);
  for (const x of [0.052, -0.052]) { const e = new THREE.Mesh(box(0.045, 0.01, 0.01), lid); e.position.set(x, 0.0, 0.13); e.rotation.z = x > 0 ? -0.12 : 0.12; rig.head.add(e); }
  // brows
  for (const x of [0.055, -0.055]) { const b = new THREE.Mesh(box(0.05, 0.014, 0.012), hair); b.position.set(x, 0.035, 0.128); rig.head.add(b); }
  // pipe with a glowing ember
  const pipe = group(rig.head, [-0.04, -0.07, 0.12]);
  part(pipe, cyl(0.008, 0.01, 0.14, 5), toon(0x2a1a10), [0, -0.01, 0.06], [Math.PI / 2 + 0.3, 0, 0], 0.005);
  part(pipe, cyl(0.025, 0.02, 0.05, 6), toon(0x3a2416), [0, -0.035, 0.13], [0, 0, 0], 0.006);
  const ember = new THREE.Mesh(sphere(0.018, 6, 5), glow(0xff7a2a, 3, { unique: true })); ember.position.set(0, -0.01, 0.13); pipe.add(ember);
  rig.extras.ember = ember;
  // leather apron
  const apron = toon(0x3b2a1e);
  part(rig.spine, box(0.27, 0.36, 0.02), apron, [0, 0.22, 0.15], [0.05, 0, 0], 0.01);
  part(rig.hips, box(0.3, 0.4, 0.02), apron, [0, -0.17, 0.16], [0.06, 0, 0], 0.01);
  part(rig.spine, box(0.02, 0.3, 0.02), apron, [0.08, 0.5, 0.07], [0.4, 0, 0], 0.006);
  part(rig.spine, box(0.02, 0.3, 0.02), apron, [-0.08, 0.5, 0.07], [0.4, 0, 0], 0.006);
  // rolled sleeves
  for (const el of [rig.elL, rig.elR]) part(el, cyl(0.064, 0.064, 0.06, 8), toon(0x7a6046), [0, -0.02, 0], [0, 0, 0], 0.008);
  // the wrapped blade on his back: plain cloth, a faint glint through the wrap
  const back = group(rig.spine, [0.02, 0.3, -0.2]);
  back.rotation.set(0.12, 0, 0.55);
  part(back, cyl(0.05, 0.045, 1.25, 8), toon(0xb8a888), [0, 0, 0], [0, 0, 0], 0.012);
  for (let i = 0; i < 6; i++) part(back, cyl(0.053, 0.053, 0.03, 8), toon(0x5a4834), [0, -0.5 + i * 0.2, 0], [0.15, 0, 0], 0);
  part(back, cyl(0.022, 0.022, 0.25, 6), toon(0x1a1410), [0, 0.74, 0], [0, 0, 0], 0.006);
  part(back, box(0.2, 0.035, 0.05), toon(0x2a2420), [0, 0.62, 0], [0, 0, 0], 0.006);
  const glint = new THREE.Mesh(box(0.006, 0.5, 0.006), glow(0xffe6a0, 1.2, { unique: true })); glint.position.set(0.05, 0.1, 0); back.add(glint);
  rig.extras.glint = glint;
  rig.root.scale.setScalar(1.15);
  return rig;
}

/** Seyra Valen: Rank-A spear prodigy. Silver hair, moon-blue accents. */
export function buildSeyra() {
  const rig = humanoid({
    legU: 0.47, legL: 0.45, torso: 0.46, head: 0.13, shoulderW: 0.165, hipW: 0.088,
    armU: 0.28, armL: 0.27, limbR: 0.041, bodyR: 0.122,
    colors: { skin: 0xf6dccb, top: 0xe6ebf4, bottom: 0x242c48, boots: 0x161b2e, sleeve: 0x242c48, forearm: 0xcfd8e8, hand: 0x242c48 },
  });
  const ol = 0.02;
  const hair = toon(0xdfe4ee), moon = glow(0x8fd8ff, 2.2);
  part(rig.head, sphere(0.14, 12, 10), hair, [0, 0.045, -0.038], [0, 0, 0], ol, [1.04, 0.95, 0.98]);
  const mouthS = new THREE.Mesh(box(0.028, 0.006, 0.008), toon(0xb0605a)); mouthS.position.set(0, -0.066, 0.118); rig.head.add(mouthS);
  // bangs and side locks
  for (const [x, rz, h] of [[0.06, -0.25, 0.14], [0.0, 0.05, 0.13], [-0.06, 0.3, 0.14]]) part(rig.head, cone(0.045, h, 4), hair, [x, 0.06, 0.11], [-2.6, 0, rz], 0.01);
  for (const x of [0.125, -0.125]) part(rig.head, box(0.035, 0.24, 0.05), hair, [x, -0.08, 0.04], [0, 0, x > 0 ? -0.08 : 0.08], 0.01);
  // high ponytail: three segments that sway
  const pt = group(rig.head, [0, 0.11, -0.12]);
  pt.rotation.x = 0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 5, 10), moon); ring.rotation.x = Math.PI / 2; pt.add(ring);
  const segs = []; let parent = pt;
  for (const [r, len] of [[0.05, 0.2], [0.045, 0.2], [0.03, 0.18]]) {
    const g = group(parent, parent === pt ? [0, 0, 0] : [0, -0.2, 0]);
    part(g, capsule(r, len - r).translate(0, -len / 2, 0), hair, [0, 0, 0], [0, 0, 0], 0.01);
    segs.push(g); parent = g;
  }
  rig.extras.tail = segs;
  // eyes: sharp, moon blue
  for (const x of [0.048, -0.048]) { const e = new THREE.Mesh(box(0.036, 0.013, 0.01), glow(0x5fa8e8, 1.0)); e.position.set(x, 0.0, 0.12);
    const l = new THREE.Mesh(box(0.046, 0.022, 0.008), toon(0x1a2236)); l.position.set(x, 0.002, 0.116); l.rotation.z = e.rotation.z; rig.head.add(l); e.rotation.z = x > 0 ? 0.12 : -0.12; rig.head.add(e); }
  // silver breastplate with moon trims, pauldrons, armored skirt
  const plate = toon(0xcfd6e4);
  part(rig.spine, capsule(0.128, 0.16), plate, [0, 0.3, 0.012], [0, 0, 0], ol, [1.1, 1, 0.8]);
  const tr = new THREE.Mesh(box(0.012, 0.22, 0.012), moon); tr.position.set(0, 0.3, 0.115); rig.spine.add(tr);
  for (const sh of [rig.shL, rig.shR]) part(sh, sphere(0.07, 8, 6), plate, [0, -0.01, 0], [0, 0, 0], 0.012, [1.25, 0.8, 1.1]);
  const skirtMat = toon(0x2a3456, { unique: true }); skirtMat.side = THREE.DoubleSide;
  part(rig.hips, new THREE.CylinderGeometry(0.15, 0.25, 0.3, 12, 1, true, 0.5, Math.PI * 2 - 1.0).translate(0, -0.12, 0), skirtMat, [0, 0, 0], [0, 0, 0], 0.01);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.008, 4, 20, Math.PI * 2 - 1.0), moon); hem.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.5); hem.position.y = -0.27; rig.hips.add(hem);
  // cape (short, one shoulder)
  const capeMat = toon(0x1b2340, { unique: true }); capeMat.side = THREE.DoubleSide;
  const cape = group(rig.spine, [0.02, 0.42, -0.1]);
  part(cape, box(0.3, 0.55, 0.012).translate(0, -0.27, 0), capeMat, [0, 0, 0], [0.12, 0, 0.12], 0.01);
  rig.extras.cape = cape;
  // spear (moon glaive): shaft along +Y in the right hand
  const spear = group(rig.wrR, [0, -0.02, 0.05]);
  part(spear, cyl(0.017, 0.017, 2.0, 6), toon(0x2a3048), [0, 0.45, 0], [0, 0, 0], 0.008);
  for (const y of [-0.5, 1.3]) part(spear, cyl(0.026, 0.026, 0.05, 6), toon(0xcfd6e4), [0, y, 0], [0, 0, 0], 0.006);
  const head = part(spear, cone(0.055, 0.42, 4), toon(0xe8eef8), [0, 1.62, 0], [0, Math.PI / 4, 0], 0.008, [0.4, 1, 1]);
  const edge = new THREE.Mesh(box(0.008, 0.36, 0.05), glow(0x8fd8ff, 2.6)); edge.position.set(0, 1.6, 0); spear.add(edge);
  part(spear, new THREE.TorusGeometry(0.06, 0.012, 4, 12, Math.PI), toon(0xcfd6e4), [0, 1.38, 0], [0, 0, Math.PI], 0.006);
  const tassel = part(spear, cone(0.03, 0.16, 5), toon(0x6fb8ff), [0, 1.3, 0.0], [Math.PI, 0, 0], 0.006);
  rig.extras.spear = spear;
  rig.root.scale.setScalar(1.08);
  return rig;
}

// ---------------- Day 5: town NPCs ----------------
function eyes(rig, col = 0x2a2030, y = 0, z = 0.12, w = 0.03) {
  for (const x of [0.046, -0.046]) { const e = new THREE.Mesh(box(w, 0.03, 0.01), toon(col)); e.position.set(x, y, z); rig.head.add(e);
    const s = new THREE.Mesh(box(0.01, 0.01, 0.006), glow(0xffffff, 1)); s.position.set(x + 0.008, y + 0.007, z + 0.006); rig.head.add(s); }
}
/** Bram: Dorr's young apprentice smith. Stocky, soot-stained apron, goggles on his forehead. */
export function buildBram() {
  const rig = humanoid({
    legU: 0.4, legL: 0.38, torso: 0.5, head: 0.14, shoulderW: 0.2, hipW: 0.1,
    armU: 0.29, armL: 0.28, limbR: 0.055, bodyR: 0.165,
    colors: { skin: 0xe8b48e, top: 0xc8b89a, bottom: 0x3a3430, boots: 0x22180f, sleeve: 0xc8b89a, forearm: 0xe8b48e, hand: 0x5a4030 },
  });
  const hair = toon(0x7a4a26);
  part(rig.head, sphere(0.15, 12, 10), hair, [0, 0.05, -0.03], [0, 0, 0], 0.02, [1.04, 0.85, 1]);
  for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; part(rig.head, cone(0.045, 0.12, 4), hair, [Math.sin(a) * 0.1, 0.12, Math.cos(a) * 0.06 + 0.04], [-0.6, 0, -a * 0.6], 0.008); }
  eyes(rig, 0x3a2414);
  const mouth = new THREE.Mesh(box(0.04, 0.008, 0.008), toon(0x8a3a2a)); mouth.position.set(0, -0.065, 0.125); rig.head.add(mouth);
  // goggles
  const strap = part(rig.head, cyl(0.152, 0.152, 0.03, 14, true), toon(0x3a2a1e), [0, 0.07, 0], [-0.15, 0, 0], 0.006);
  for (const x of [0.05, -0.05]) { part(rig.head, cyl(0.035, 0.035, 0.03, 10), toon(0x6a5a48), [x, 0.09, 0.13], [Math.PI / 2 - 0.4, 0, 0], 0.006);
    const l = new THREE.Mesh(cyl(0.026, 0.026, 0.01, 10), glow(0x8fe0ff, 1.2)); l.position.set(x, 0.097, 0.146); l.rotation.x = Math.PI / 2 - 0.4; rig.head.add(l); }
  // soot smudge
  const soot = new THREE.Mesh(box(0.04, 0.02, 0.005), toon(0x3a3030)); soot.position.set(-0.06, -0.035, 0.128); rig.head.add(soot);
  // heavy apron + gloves
  const apron = toon(0x5a3a22);
  part(rig.spine, box(0.3, 0.38, 0.02), apron, [0, 0.22, 0.14], [0.05, 0, 0], 0.01);
  part(rig.hips, box(0.32, 0.38, 0.02), apron, [0, -0.17, 0.15], [0.06, 0, 0], 0.01);
  for (const el of [rig.elL, rig.elR]) part(el, cyl(0.07, 0.065, 0.12, 8), toon(0x5a4030), [0, -0.2, 0], [0, 0, 0], 0.008);
  // hammer
  const ham = group(rig.wrR, [0, -0.04, 0.02]);
  part(ham, cyl(0.018, 0.018, 0.42, 6), toon(0x6a4a2a), [0, -0.12, 0], [0, 0, 0], 0.006);
  part(ham, box(0.16, 0.08, 0.08), toon(0x4a4e58), [0, -0.32, 0], [0, 0, 0], 0.008);
  rig.root.scale.setScalar(1.02);
  return rig;
}
/** Mira: Hunter Association receptionist. Navy coat, glasses, hair bun, clipboard. */
export function buildMira() {
  const rig = humanoid({
    legU: 0.45, legL: 0.43, torso: 0.45, head: 0.13, shoulderW: 0.16, hipW: 0.088,
    armU: 0.27, armL: 0.27, limbR: 0.04, bodyR: 0.12,
    colors: { skin: 0xf2d2bc, top: 0x23305a, bottom: 0x1a2240, boots: 0x14182a, sleeve: 0x23305a, forearm: 0x23305a, hand: 0xf2d2bc },
  });
  const hair = toon(0x2e2430);
  part(rig.head, sphere(0.138, 12, 10), hair, [0, 0.04, -0.035], [0, 0, 0], 0.02, [1.04, 0.96, 0.98]);
  part(rig.head, sphere(0.065, 10, 8), hair, [0, 0.12, -0.12], [0, 0, 0], 0.012);
  const pin = new THREE.Mesh(cyl(0.006, 0.006, 0.2, 4), glow(0xffd27a, 1.5)); pin.position.set(0, 0.13, -0.12); pin.rotation.z = 1.1; rig.head.add(pin);
  for (const [x, rz] of [[0.05, -0.3], [-0.04, 0.25]]) part(rig.head, cone(0.05, 0.12, 4), hair, [x, 0.07, 0.105], [-2.6, 0, rz], 0.008);
  for (const x of [0.12, -0.12]) part(rig.head, box(0.03, 0.16, 0.04), hair, [x, -0.05, 0.05], [0, 0, x > 0 ? -0.06 : 0.06], 0.008);
  eyes(rig, 0x3a2a4a, -0.002);
  // round glasses
  const gm = toon(0x1a1a22);
  for (const x of [0.048, -0.048]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 4, 14), gm); r.position.set(x, 0, 0.13); rig.head.add(r); }
  const br = new THREE.Mesh(box(0.03, 0.005, 0.005), gm); br.position.set(0, 0.005, 0.132); rig.head.add(br);
  const mouth = new THREE.Mesh(box(0.026, 0.006, 0.008), toon(0xc0606a)); mouth.position.set(0, -0.065, 0.118); rig.head.add(mouth);
  // coat details: gold buttons, white collar, association badge, long coat skirt
  const gold = toon(0xffd27a);
  for (let i = 0; i < 3; i++) part(rig.spine, sphere(0.012, 6, 5), gold, [0, 0.12 + i * 0.1, 0.105], [0, 0, 0], 0);
  part(rig.spine, cone(0.1, 0.08, 6), toon(0xf4f4f8), [0, 0.43, 0.03], [Math.PI, 0, 0], 0.008, [1, 1, 0.7]);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.025, 6), glow(0x57c7ff, 1.6)); badge.position.set(-0.07, 0.32, 0.112); rig.spine.add(badge);
  const skirt = toon(0x23305a, { unique: true }); skirt.side = THREE.DoubleSide;
  part(rig.hips, new THREE.CylinderGeometry(0.14, 0.2, 0.42, 12, 1, true).translate(0, -0.18, 0), skirt, [0, 0, 0], [0, 0, 0], 0.01);
  // clipboard in left hand
  const cb = group(rig.wrL, [0, -0.06, 0.05]);
  part(cb, box(0.16, 0.22, 0.012), toon(0x8a6a44), [0, 0, 0], [0.3, 0, 0], 0.006);
  part(cb, box(0.13, 0.17, 0.004), toon(0xf4f0e6), [0, -0.01, 0.01], [0.3, 0, 0], 0);
  rig.root.scale.setScalar(1.05);
  return rig;
}
/** Grell: a hunched merchant under a dark-green hood, lantern on a hook. */
export function buildGrell() {
  const rig = humanoid({
    legU: 0.38, legL: 0.36, torso: 0.48, head: 0.13, shoulderW: 0.18, hipW: 0.1,
    armU: 0.28, armL: 0.28, limbR: 0.05, bodyR: 0.16,
    colors: { skin: 0xc8a888, top: 0x2e4a34, bottom: 0x2a2a22, boots: 0x1a1610, sleeve: 0x2e4a34, forearm: 0x2e4a34, hand: 0xc8a888 },
  });
  const cloak = toon(0x2e4a34, { unique: true }); cloak.side = THREE.DoubleSide;
  // hood
  part(rig.head, new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), cloak, [0, 0.02, -0.02], [-0.25, 0, 0], 0.02, [1, 1.05, 1.1]);
  part(rig.head, cone(0.06, 0.16, 6), cloak, [0, 0.12, -0.14], [-1.9, 0, 0], 0.01);
  // shadowed face: only glinting eyes, long nose, grey beard
  const shade = new THREE.Mesh(sphere(0.125, 10, 8), toon(0x3a3028)); shade.position.set(0, 0.0, 0.012); rig.head.add(shade);
  for (const x of [0.045, -0.045]) { const e = new THREE.Mesh(sphere(0.014, 6, 5), glow(0xffd27a, 2)); e.position.set(x, 0.01, 0.12); rig.head.add(e); }
  part(rig.head, cone(0.025, 0.09, 5), toon(0xc8a888), [0, -0.02, 0.14], [Math.PI / 2 + 0.3, 0, 0], 0.006);
  part(rig.head, cone(0.07, 0.18, 6), toon(0xbab0a4), [0, -0.12, 0.08], [Math.PI, 0, 0], 0.01);
  // cloak body + big backpack
  part(rig.hips, new THREE.CylinderGeometry(0.17, 0.27, 0.55, 12, 1, true).translate(0, -0.2, 0), cloak, [0, 0, 0], [0, 0, 0], 0.012);
  const pack = group(rig.spine, [0, 0.3, -0.2]);
  part(pack, box(0.34, 0.42, 0.22), toon(0x6a4a2e), [0, 0, 0], [0, 0, 0], 0.012);
  part(pack, cyl(0.07, 0.07, 0.4, 8), toon(0x8a3a2a), [0, 0.26, 0], [0, 0, Math.PI / 2], 0.008);
  for (const x of [0.12, -0.12]) part(pack, box(0.06, 0.1, 0.06), toon(0x4a3a2a), [x, -0.1, 0.12], [0, 0, 0], 0.006);
  // lantern
  const lan = group(rig.wrL, [0, -0.08, 0.02]);
  part(lan, cyl(0.004, 0.004, 0.14, 4), toon(0x2a2418), [0, 0, 0], [0, 0, 0], 0);
  part(lan, box(0.09, 0.12, 0.09), toon(0x2a2418), [0, -0.12, 0], [0, 0, 0], 0.006, [1, 1, 1]);
  const flame = new THREE.Mesh(box(0.07, 0.09, 0.07), glow(0xffb050, 2.6, { unique: true })); flame.position.set(0, -0.12, 0); lan.add(flame);
  rig.extras.ember = flame;
  rig.root.scale.setScalar(1.0);
  return rig;
}
/** Nira: Viar's 13-year-old sister. Small, yellow dress, twin tails, a knitted scarf. */
export function buildNira() {
  const rig = humanoid({
    legU: 0.3, legL: 0.29, torso: 0.34, head: 0.135, shoulderW: 0.13, hipW: 0.07,
    armU: 0.21, armL: 0.2, limbR: 0.034, bodyR: 0.1,
    colors: { skin: 0xf6dcc8, top: 0xffd86a, bottom: 0xffd86a, boots: 0x6a3a2a, sleeve: 0xffe8a8, forearm: 0xf6dcc8, hand: 0xf6dcc8 },
  });
  const hair = toon(0x2a3a5a);
  part(rig.head, sphere(0.145, 12, 10), hair, [0, 0.04, -0.03], [0, 0, 0], 0.018, [1.05, 0.95, 1]);
  for (const [x, rz] of [[0.06, -0.3], [0, 0.04], [-0.06, 0.32]]) part(rig.head, cone(0.05, 0.12, 4), hair, [x, 0.07, 0.11], [-2.6, 0, rz], 0.008);
  const tails = [];
  for (const s of [1, -1]) {
    const t = group(rig.head, [s * 0.13, 0.05, -0.04]);
    const tie = new THREE.Mesh(sphere(0.025, 6, 5), toon(0xff6a7a)); t.add(tie);
    part(t, capsule(0.04, 0.16).translate(0, -0.1, 0), hair, [0, 0, 0], [0, 0, s * 0.3], 0.008);
    tails.push(t);
  }
  rig.extras.tail = tails;
  eyes(rig, 0x2a3a6a, -0.005, 0.124, 0.034);
  const blush = toon(0xffa8a8);
  for (const x of [0.075, -0.075]) { const b = new THREE.Mesh(box(0.03, 0.012, 0.004), blush); b.position.set(x, -0.04, 0.115); rig.head.add(b); }
  const mouth = new THREE.Mesh(box(0.024, 0.006, 0.008), toon(0xc0505a)); mouth.position.set(0, -0.065, 0.12); rig.head.add(mouth);
  // dress skirt + scarf
  const dress = toon(0xffd86a, { unique: true }); dress.side = THREE.DoubleSide;
  part(rig.hips, new THREE.CylinderGeometry(0.11, 0.2, 0.3, 12, 1, true).translate(0, -0.1, 0), dress, [0, 0, 0], [0, 0, 0], 0.01);
  part(rig.spine, new THREE.TorusGeometry(0.075, 0.03, 6, 12), toon(0xff7a6a), [0, 0.35, 0.01], [Math.PI / 2, 0, 0], 0.008);
  part(rig.spine, box(0.05, 0.16, 0.02), toon(0xff7a6a), [0.04, 0.26, 0.09], [0.1, 0, 0.1], 0.006);
  rig.root.scale.setScalar(1.0);
  return rig;
}

// ---------------- Day 6: Floor 2 — Sunken Catacombs ----------------
/** Drowned: bloated, waterlogged corpse in rotting burial wraps, seaweed hair, glowing teal eyes. */
export function buildDrowned() {
  const rig = humanoid({
    legU: 0.4, legL: 0.38, torso: 0.48, head: 0.14, shoulderW: 0.21, hipW: 0.11,
    armU: 0.33, armL: 0.32, limbR: 0.06, bodyR: 0.19,
    colors: { skin: 0x6a8a84, top: 0x8a8a70, bottom: 0x5a5a48, boots: 0x3a4a44, sleeve: 0x6a8a84, forearm: 0x6a8a84, hand: 0x5a7a74 },
  });
  const weed = toon(0x2a5a3a);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(rig.head, cone(0.035, 0.28, 4), weed, [Math.sin(a) * 0.11, -0.02, Math.cos(a) * 0.1 - 0.02], [Math.PI + Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], 0.008); }
  part(rig.head, sphere(0.145, 10, 8), weed, [0, 0.05, -0.03], [0, 0, 0], 0.015, [1, 0.7, 1]);
  const eye = glow(0x5fffe0, 3);
  for (const x of [0.05, -0.05]) { const e = new THREE.Mesh(sphere(0.026, 6, 5), eye); e.position.set(x, 0.01, 0.125); rig.head.add(e); }
  const jaw = new THREE.Mesh(box(0.1, 0.04, 0.03), toon(0x1a2a28)); jaw.position.set(0, -0.08, 0.12); rig.head.add(jaw);
  // burial wraps
  const wrap = toon(0xa8a488);
  for (let i = 0; i < 4; i++) part(rig.spine, cyl(0.2, 0.2, 0.05, 10), wrap, [0, 0.12 + i * 0.12, 0], [0.15 * (i % 2 ? 1 : -1), 0, 0.1], 0.008, [1.05, 1, 0.82]);
  for (const el of [rig.elL, rig.elR]) part(el, cyl(0.07, 0.07, 0.12, 8), wrap, [0, -0.15, 0], [0, 0, 0.2], 0.006);
  // barnacles
  for (let i = 0; i < 6; i++) part(rig.spine, sphere(0.03, 5, 4), toon(0xc8c0a8), [(Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.4, 0.16], [0, 0, 0], 0.005);
  // long claws
  for (const wr of [rig.wrL, rig.wrR]) for (let i = -1; i <= 1; i++) part(wr, cone(0.018, 0.16, 4), toon(0x2a3a38), [i * 0.03, -0.1, 0.02], [Math.PI, 0, 0], 0.006);
  rig.extras.style = { hunch: 0.25, armsForward: true };
  rig.root.scale.setScalar(1.18);
  return rig;
}

/** Crypt Ghoul: lean, fast, crawling grave-robber with a lantern jaw and spine ridge. */
export function buildGhoul() {
  const rig = humanoid({
    legU: 0.36, legL: 0.36, torso: 0.42, head: 0.13, shoulderW: 0.17, hipW: 0.09,
    armU: 0.36, armL: 0.36, limbR: 0.038, bodyR: 0.13,
    colors: { skin: 0x8a9a9a, top: 0x6a7a7c, bottom: 0x3a3a44, boots: 0x2a2a30, sleeve: 0x8a9a9a, forearm: 0x8a9a9a, hand: 0x7a8a8a },
  });
  part(rig.head, box(0.2, 0.16, 0.24), toon(0x7a8a8a), [0, -0.03, 0.03], [0.1, 0, 0], 0.015);
  const eye = glow(0xc8ff5a, 3);
  for (const x of [0.05, -0.05]) { const e = new THREE.Mesh(sphere(0.022, 6, 5), eye); e.position.set(x, 0.03, 0.14); rig.head.add(e); }
  for (let i = 0; i < 5; i++) part(rig.head, cone(0.012, 0.05, 3), toon(0xe8e0c8), [-0.06 + i * 0.03, -0.1, 0.15], [Math.PI, 0, 0], 0);
  for (let i = 0; i < 5; i++) part(rig.spine, cone(0.03, 0.12, 4), toon(0x4a5a5c), [0, 0.05 + i * 0.09, -0.12], [-1.0, 0, 0], 0.008);
  part(rig.hips, new THREE.CylinderGeometry(0.13, 0.2, 0.25, 8, 1, true).translate(0, -0.1, 0), toon(0x3a2a2a), [0, 0, 0], [0, 0, 0], 0.008);
  for (const wr of [rig.wrL, rig.wrR]) for (let i = -1; i <= 1; i++) part(wr, cone(0.014, 0.14, 4), toon(0xe8e0c8), [i * 0.025, -0.09, 0.02], [Math.PI, 0, 0], 0.005);
  rig.extras.style = { hunch: 0.55, armsForward: true };
  rig.root.scale.setScalar(1.1);
  return rig;
}

/** Grave Wisp: floating soul-flame with a tattered veil and a mask. Non-humanoid (rig.float). */
export function buildWisp() {
  const root = new THREE.Group();
  const body = group(root, [0, 1.25, 0]);
  const core = new THREE.Mesh(sphere(0.26, 12, 10), glow(0x5fffe0, 2.2, { unique: true })); body.add(core);
  const halo = new THREE.Mesh(sphere(0.38, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2affd0).multiplyScalar(0.8), transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  body.add(halo);
  const veilMat = toon(0x2a3a4a, { unique: true }); veilMat.side = THREE.DoubleSide;
  const veil = part(body, new THREE.CylinderGeometry(0.2, 0.42, 0.9, 10, 1, true).translate(0, -0.35, 0), veilMat, [0, 0.12, 0], [0, 0, 0], 0.012);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; part(body, cone(0.07, 0.3, 4), veilMat, [Math.sin(a) * 0.36, -0.85, Math.cos(a) * 0.36], [Math.PI, 0, 0], 0.008); }
  const hood = part(body, new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), veilMat, [0, 0.14, -0.02], [-0.2, 0, 0], 0.012);
  const mask = part(body, box(0.2, 0.24, 0.04), toon(0xe8e4d8), [0, 0.06, 0.22], [0, 0, 0], 0.01);
  for (const x of [0.05, -0.05]) { const e = new THREE.Mesh(box(0.045, 0.025, 0.01), glow(0x0a1a1a, 1)); e.position.set(x, 0.09, 0.245); body.add(e); }
  const tear = new THREE.Mesh(box(0.012, 0.08, 0.01), glow(0x5fffe0, 2)); tear.position.set(0.05, 0.02, 0.245); body.add(tear);
  const rig = { root, body, extras: { core, halo, veil }, float: true };
  // dummy joints so generic code never crashes
  for (const j of ['hips', 'spine', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR']) rig[j] = body;
  rig.head = body;
  root.scale.setScalar(1.0);
  return rig;
}

/** Ossian, the Hollow Bellringer: hulking hooded monk, a cathedral bell for a weapon. */
export function buildBellringer() {
  const rig = humanoid({
    legU: 0.42, legL: 0.4, torso: 0.6, head: 0.13, shoulderW: 0.3, hipW: 0.14,
    armU: 0.36, armL: 0.36, limbR: 0.08, bodyR: 0.25,
    colors: { skin: 0x5a6a6a, top: 0x3a2e3a, bottom: 0x2a2230, boots: 0x1a161e, sleeve: 0x3a2e3a, forearm: 0x5a6a6a, hand: 0x4a5a5a },
    ol: 0.03,
  });
  const robeMat = toon(0x3a2e3a, { unique: true }); robeMat.side = THREE.DoubleSide;
  part(rig.hips, new THREE.CylinderGeometry(0.27, 0.42, 0.85, 12, 1, true).translate(0, -0.38, 0), robeMat, [0, 0, 0], [0, 0, 0], 0.015);
  part(rig.head, new THREE.SphereGeometry(0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), robeMat, [0, 0.03, -0.02], [-0.3, 0, 0], 0.02);
  const shade = new THREE.Mesh(sphere(0.12, 10, 8), toon(0x0a0a10)); shade.position.set(0, 0, 0.03); rig.head.add(shade);
  const eye = new THREE.Mesh(sphere(0.03, 8, 6), glow(0x5fffe0, 3.4)); eye.position.set(0.035, 0.01, 0.13); rig.head.add(eye);
  const eye2 = eye.clone(); eye2.position.x = -0.035; rig.head.add(eye2);
  rig.extras.eye = eye;
  // rope belt, prayer beads, candle on shoulder
  part(rig.spine, new THREE.TorusGeometry(0.26, 0.025, 5, 16), toon(0x8a7a5a), [0, 0.02, 0], [Math.PI / 2, 0, 0], 0.008);
  for (let i = 0; i < 10; i++) { const a = -1.1 + i * 0.22; part(rig.spine, sphere(0.03, 5, 4), toon(0x2a1a12), [Math.sin(a) * 0.2, 0.55 - Math.cos(a) * 0.15, 0.17], [0, 0, 0], 0); }
  part(rig.shL, cyl(0.04, 0.04, 0.14, 6), toon(0xf0e8d0), [0.05, 0.14, 0], [0, 0, 0], 0.006);
  const flame = new THREE.Mesh(cone(0.03, 0.08, 5), glow(0x5fffe0, 3)); flame.position.set(0.05, 0.25, 0); rig.shL.add(flame);
  // bell on a chain-haft
  const bell = new THREE.Group();
  part(bell, cyl(0.035, 0.035, 1.1, 6), toon(0x2a2018), [0, 0, 0.45], [Math.PI / 2, 0, 0], 0.015);
  const bHead = group(bell, [0, 0, 1.08]);
  part(bHead, new THREE.CylinderGeometry(0.14, 0.32, 0.46, 14, 1, true), toon(0x8a6a3a, { unique: true }), [0, 0, 0], [Math.PI / 2, 0, 0], 0.025);
  part(bHead, sphere(0.15, 10, 8), toon(0x8a6a3a), [0, 0, -0.2], [0, 0, 0], 0.02, [1, 1, 0.5]);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 20), glow(0x5fffe0, 1.6)); rim.position.z = 0.23; bHead.add(rim);
  rig.wrR.add(bell); rig.extras.sword = bell;
  rig.extras.style = { weaponArm: true, wristR: 1.6, hunch: 0.25 };
  rig.root.scale.setScalar(1.9);
  return rig;
}

/** The Mourning Bride: Gatekeeper of Floor 2. Hovering, tattered wedding gown, long veil, silver blade. */
export function buildBride() {
  const rig = humanoid({
    legU: 0.47, legL: 0.45, torso: 0.46, head: 0.13, shoulderW: 0.16, hipW: 0.09,
    armU: 0.3, armL: 0.29, limbR: 0.038, bodyR: 0.12,
    colors: { skin: 0xdce4ec, top: 0xe8e4f0, bottom: 0xe8e4f0, boots: 0xe8e4f0, sleeve: 0xe8e4f0, forearm: 0xdce4ec, hand: 0xdce4ec },
  });
  rig.hips.position.y += 0.22; // hovers
  const gown = toon(0xe8e4f0, { unique: true }); gown.side = THREE.DoubleSide;
  part(rig.hips, new THREE.CylinderGeometry(0.15, 0.55, 1.25, 16, 1, true).translate(0, -0.62, 0), gown, [0, 0, 0], [0, 0, 0], 0.015);
  // torn hem
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; part(rig.hips, cone(0.09, 0.32, 4), gown, [Math.sin(a) * 0.52, -1.3, Math.cos(a) * 0.52], [Math.PI, 0, 0], 0.008); }
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.012, 4, 32), glow(0xb8a8ff, 1.8)); hem.rotation.x = Math.PI / 2; hem.position.y = -1.2; rig.hips.add(hem);
  // bodice + pearls
  part(rig.spine, capsule(0.12, 0.18), toon(0xf4f0fa), [0, 0.3, 0.01], [0, 0, 0], 0.012, [1.1, 1, 0.82]);
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; part(rig.spine, sphere(0.014, 5, 4), toon(0xffffff), [Math.sin(a) * 0.12, 0.46 - Math.cos(a) * 0.06, 0.09], [0, 0, 0], 0); }
  // hair + veil + crown of thorns
  const hair = toon(0x1a1a2a);
  part(rig.head, sphere(0.14, 12, 10), hair, [0, 0.04, -0.03], [0, 0, 0], 0.012, [1.05, 1, 1]);
  for (const x of [0.11, -0.11]) part(rig.head, box(0.04, 0.4, 0.05), hair, [x, -0.18, -0.02], [0, 0, x > 0 ? -0.06 : 0.06], 0.008);
  const veilMat = new THREE.MeshToonMaterial({ color: 0xf0f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const veilPivot = group(rig.head, [0, 0.13, 0]);
  part(veilPivot, new THREE.CylinderGeometry(0.15, 0.36, 0.95, 14, 1, true, -Math.PI * 0.85, Math.PI * 1.7).translate(0, -0.47, -0.02), veilMat, [0, 0, 0], [0, Math.PI, 0], 0);
  part(veilPivot, new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshToonMaterial({ color: 0xf0f0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), [0, -0.12, 0.155], [0.1, 0, 0], 0);
  rig.extras.coat = veilPivot;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(rig.head, cone(0.012, 0.08, 3), toon(0x3a2a4a), [Math.sin(a) * 0.12, 0.13, Math.cos(a) * 0.12], [0, 0, 0], 0); }
  const eyeMat = glow(0xc8a8ff, 3, { unique: true });
  for (const x of [0.045, -0.045]) { const e = new THREE.Mesh(box(0.036, 0.012, 0.01), eyeMat); e.position.set(x, 0.0, 0.123); rig.head.add(e); }
  rig.extras.visor = { material: eyeMat };
  const tear = new THREE.Mesh(box(0.008, 0.07, 0.008), glow(0x5fffe0, 2)); tear.position.set(0.045, -0.045, 0.125); rig.head.add(tear);
  // bouquet of dead roses (left hand) + silver blade (right)
  const bq = group(rig.wrL, [0, -0.06, 0.04]);
  for (let i = 0; i < 4; i++) part(bq, sphere(0.04, 6, 5), toon(0x4a2a3a), [(i % 2) * 0.05 - 0.025, -0.02 + Math.floor(i / 2) * 0.04, 0.03], [0, 0, 0], 0.005);
  const sword = makeSword({ len: 1.45, width: 0.07, blade: 0xdfe6f4, edge: 0xc8a8ff, edgeI: 2.6, guard: 0xb8a8ff, grip: 0x2a2a3a });
  rig.wrR.add(sword); rig.extras.sword = sword;
  const core = new THREE.Mesh(sphere(0.035, 8, 6), glow(0x5fffe0, 2.4, { unique: true })); core.position.set(0, 0.36, 0.11); rig.spine.add(core); rig.extras.core = core;
  rig.extras.style = { weaponArm: true, wristR: 1.7 };
  rig.root.scale.setScalar(1.7);
  return rig;
}

// ---------------- Day 6: other hunters (bots) ----------------
/** A generic hunter with randomized palette, hair, armor and job weapon. o: { job, seed, female } */
export function buildHunter(o = {}) {
  let s = o.seed ?? Math.random() * 1e6;
  const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const fem = o.female ?? R() < 0.45;
  const skin = pick([0xf6dccb, 0xf3cfb0, 0xe0b48e, 0xc8946a, 0x9a6a48]);
  const top = pick([0x6a2a2a, 0x2a4a6a, 0x2f5a3a, 0x5a4a2a, 0x4a2a5a, 0x3a3a46, 0x7a5a2a, 0x23314f, 0x6a6a7a]);
  const bottom = pick([0x24242e, 0x2a2018, 0x1c2438, 0x30303a, 0x3a2a22]);
  const rig = humanoid({
    legU: fem ? 0.45 : 0.46, legL: fem ? 0.43 : 0.44, torso: fem ? 0.46 : 0.5, head: 0.133, shoulderW: fem ? 0.165 : 0.19, hipW: fem ? 0.09 : 0.095,
    armU: 0.29, armL: 0.28, limbR: fem ? 0.041 : 0.047, bodyR: fem ? 0.122 : 0.138,
    colors: { skin, top, bottom, boots: 0x14110e, sleeve: top, forearm: o.job === 'Mage' || o.job === 'Priest' ? top : skin, hand: skin },
  });
  const ol = 0.02;
  const hairM = toon(pick([0x1a1410, 0x4a2a18, 0xc8a060, 0x9a9aa6, 0x8a2a20, 0x2a3a6a, 0x101018, 0x6a4a2a]));
  part(rig.head, sphere(0.145, 12, 10), hairM, [0, 0.045, -0.035], [0, 0, 0], ol, [1.03, 0.95, 0.98]);
  if (fem) { for (const x of [0.12, -0.12]) part(rig.head, box(0.04, 0.26 + R() * 0.12, 0.06), hairM, [x, -0.1, -0.01], [0, 0, x > 0 ? -0.08 : 0.08], 0.01); if (R() < 0.6) part(rig.head, sphere(0.07, 8, 6), hairM, [0, 0.0, -0.16], [0, 0, 0], 0.01); }
  else for (let i = 0; i < 5; i++) part(rig.head, cone(0.05, 0.16, 5), hairM, [(i - 2) * 0.045, 0.12, 0.04 - Math.abs(i - 2) * 0.03], [-1.2 - R() * 0.6, 0, (2 - i) * 0.25], 0.01);
  for (const x of [0.048, -0.048]) { const e = new THREE.Mesh(box(0.032, 0.022, 0.01), toon(0x1a1a24)); e.position.set(x, 0, 0.123); rig.head.add(e); }
  const metal = toon(pick([0xb8c0cc, 0x8a8f9a, 0xc9a24a, 0x6a6f7a]));
  const accent = pick([0x5fd0ff, 0xffc94a, 0xff6a6a, 0x7dff9a, 0xc9a8ff, 0xffffff]);
  const job = o.job || 'Swordsman';
  if (job === 'Mage' || job === 'Priest') {
    const robe = toon(job === 'Priest' ? pick([0xe8e4f0, 0xf0e8d0]) : top, { unique: true }); robe.side = THREE.DoubleSide;
    part(rig.hips, new THREE.CylinderGeometry(0.16, 0.33, 0.78, 12, 1, true).translate(0, -0.36, 0), robe, [0, 0.04, 0], [0, 0, 0], 0.012);
    part(rig.spine, capsule(0.14, 0.26), robe, [0, 0.28, 0], [0, 0, 0], ol, [1.12, 1, 0.82]);
    if (R() < 0.6) { part(rig.head, cone(0.2, 0.32, 10), toon(top), [0, 0.2, -0.02], [-0.2, 0, 0], 0.012); part(rig.head, cyl(0.24, 0.24, 0.02, 14), toon(top), [0, 0.06, 0], [0, 0, 0], 0.01); }
    const st = makeStaff({ edge: accent, edgeI: 1.3, wood: job === 'Priest' ? 0xe8d8a8 : 0x3b2a4a }); st.position.set(0, -0.04, 0); rig.wrR.add(st);
  } else {
    part(rig.spine, capsule(0.14, 0.22), metal, [0, 0.3, 0.01], [0, 0, 0], ol, [1.14, 1, 0.84]);
    for (const sh of [rig.shL, rig.shR]) part(sh, sphere(0.075, 8, 6), metal, [0, -0.01, 0], [0, 0, 0], 0.012, [1.2, 0.8, 1.1]);
    part(rig.hips, cyl(0.15, 0.15, 0.05, 12), toon(0x2b2116), [0, 0.07, 0], [0, 0, 0], 0.01, [1, 1, 0.8]);
    if (R() < 0.5) { const capeM = toon(pick([0x6a1a1a, 0x1a2a5a, 0x1a3a2a, 0x2a1a3a]), { unique: true }); capeM.side = THREE.DoubleSide; const cp = group(rig.spine, [0, 0.44, -0.12]); part(cp, box(0.34, 0.7, 0.012).translate(0, -0.35, 0), capeM, [0, 0, 0], [0.1, 0, 0], 0.01); rig.extras.cape = cp; }
    if (job === 'Lancer') { const w = makeSpear({ edge: accent, edgeI: 1.3 }); w.position.set(0, -0.04, 0); rig.wrR.add(w); }
    else if (job === 'Rogue') { for (const wr of [rig.wrR, rig.wrL]) { const w = makeDagger({ edge: accent, edgeI: 1.3 }); w.position.set(0, -0.04, 0); wr.add(w); } }
    else { const w = makeSword({ len: 0.95 + R() * 0.35, edge: accent, edgeI: 1.3 }); w.position.set(0, -0.04, 0); rig.wrR.add(w); if (R() < 0.4) part(rig.elL, cyl(0.2, 0.2, 0.04, 12), metal, [0.05, -0.15, 0], [0, 0, Math.PI / 2], 0.012); }
  }
  rig.extras.style = { weaponArm: true, wristR: { Lancer: 0.6, Mage: -1.25, Priest: -1.25 }[job] ?? 1.9 };
  rig.root.scale.setScalar(fem ? 1.05 : 1.1);
  return rig;
}
