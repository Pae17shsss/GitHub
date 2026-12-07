// Floor 1 — Hall of Gloom. Rooms, walls, gates, secret wall, decor, lights, collision.
import * as THREE from 'three';
import { toon, glow, outline, floorTexture, wallTexture, getQuality } from '../engine/renderer.js';
import { sfx } from '../engine/audio.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WALL_H = 4.6, WALL_H_DEF = 4.6, WALL_T = 1.2;
const _c = new THREE.Color();

// x0,x1,z0,z1 ; doors: side + center + width
const ROOMS = {
  entrance: { x0: -9, x1: 9, z0: 0, z1: 18, doors: [{ s: 'n', c: 0, w: 6 }, { s: 's', c: 0, w: 6 }] },
  // Day 5: the hunters' town at the foot of the tower (south of the courtyard)
  c0:       { x0: -3, x1: 3, z0: -2, z1: 1, corridor: true },
  town:     { x0: -24, x1: 24, z0: -42, z1: -1, doors: [{ s: 'n', c: 0, w: 6 }] },
  c1:       { x0: -3, x1: 3, z0: 17, z1: 31, corridor: true },
  hall:     { x0: -22, x1: 22, z0: 30, z1: 68, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 6 }, { s: 'w', c: 49, w: 5 }] },
  secretC:  { x0: -25, x1: -21, z0: 46.5, z1: 51.5, corridor: true, axis: 'x', locked: true },
  secret:   { x0: -36, x1: -24, z0: 42, z1: 56, doors: [{ s: 'e', c: 49, w: 5 }], locked: true },
  c2:       { x0: -3, x1: 3, z0: 67, z1: 80, corridor: true },
  pit:      { x0: -14, x1: 14, z0: 79, z1: 103, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 7 }] },
  c3:       { x0: -3.5, x1: 3.5, z0: 102, z1: 113, corridor: true },
  arena:    { x0: -20, x1: 20, z0: 112, z1: 152, doors: [{ s: 's', c: 0, w: 7 }] },
  // Day 6: Floor 2 — Sunken Catacombs (reached by the stair portal; not connected to Floor 1 by walking)
  f2entry:  { x0: -9, x1: 9, z0: 200, z1: 216, doors: [{ s: 'n', c: 0, w: 6 }] },
  f2c1:     { x0: -3, x1: 3, z0: 215, z1: 227, corridor: true },
  f2nave:   { x0: -20, x1: 20, z0: 226, z1: 266, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 6 }, { s: 'e', c: 246, w: 4 }] },
  f2ossC:   { x0: 19, x1: 23, z0: 244, z1: 248, corridor: true, axis: 'x', locked: true },
  f2oss:    { x0: 22, x1: 34, z0: 239, z1: 253, doors: [{ s: 'w', c: 246, w: 4 }], locked: true },
  f2c2:     { x0: -3, x1: 3, z0: 265, z1: 278, corridor: true },
  f2crypt:  { x0: -14, x1: 14, z0: 277, z1: 301, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 7 }] },
  f2c3:     { x0: -3.5, x1: 3.5, z0: 300, z1: 313, corridor: true },
  f2altar:  { x0: -20, x1: 20, z0: 312, z1: 352, doors: [{ s: 's', c: 0, w: 7 }] },
};

// Each area has its own palette & mood. 'gate' is OUTSIDE the tower (sunset courtyard).
export const ZONES = {
  town:   { name: 'Distrik Kaki Menara', bg: 0x1a2040, fog: 0x4a4a78, fogD: 0.011, sky: 0xb0b8ff, ground: 0x3a2a3a, hemiI: 1.8, sun: 0xffc88a, sunI: 1.6, pl: 0xffd0a0, plI: 4, exp: 1.25, ember: 0xffd27a, floor: 0xb8a898, wall: 0xa89888, outdoor: 1, pitch: 0.3,
            skyTop: 0x060a24, skyMid: 0x2a3070, skyHor: 0xa07aa8, skySun: 0xffb088 },
  gate:   { name: 'Gerbang Menara', bg: 0x2a1c34, fog: 0x7a4e62, fogD: 0.008, sky: 0xffc2a0, ground: 0x3a2836, hemiI: 1.7, sun: 0xffa868, sunI: 2.4, pl: 0xffd2a8, plI: 3, exp: 1.25, ember: 0xffb070, floor: 0xe2c2a2, wall: 0xc9a68e, outdoor: 1, pitch: 0.22,
            skyTop: 0x09081f, skyMid: 0x571743, skyHor: 0xd9521f, skySun: 0xff802e },
  hall:   { name: 'Hall of Gloom', bg: 0x05070e, fog: 0x0a0e1e, fogD: 0.02, sky: 0x8a9ad0, ground: 0x1a1828, hemiI: 1.9, sun: 0xb8cbff, sunI: 1.9, pl: 0x8fd0ff, plI: 10, exp: 1.3, ember: 0x57c7ff, floor: 0xffffff, wall: 0xb9c2d8, outdoor: 0 },
  secret: { name: 'Makam Sumpah', bg: 0x0c0512, fog: 0x2a0f30, fogD: 0.03, sky: 0xd49aff, ground: 0x1a0a20, hemiI: 1.6, sun: 0xff9ae0, sunI: 1.3, pl: 0xff8ae0, plI: 9, exp: 1.3, ember: 0xff7dd8, floor: 0xd9b2ea, wall: 0xc4a2d6, outdoor: 0 },
  pit:    { name: 'Chain Pit', bg: 0x0c0804, fog: 0x2e1e0a, fogD: 0.026, sky: 0xe6b678, ground: 0x1c1208, hemiI: 1.6, sun: 0xffc080, sunI: 1.5, pl: 0xffc890, plI: 8, exp: 1.3, ember: 0xffa024, floor: 0xd9b48a, wall: 0xc9a07a, outdoor: 0 },
  arena:  { name: 'Takhta Gatekeeper', bg: 0x0b0205, fog: 0x2c0609, fogD: 0.018, sky: 0xff8a7a, ground: 0x2a0a10, hemiI: 2.1, sun: 0xffa080, sunI: 1.8, pl: 0xffb0a0, plI: 9, exp: 1.35, ember: 0xff4a20, floor: 0xe0a8a8, wall: 0xc89090, outdoor: 0, pitch: 0.5 },
  // Floor 2: drowned teal crypts, a violet-white wedding altar, a hidden golden ossuary
  catacomb: { name: 'Sunken Catacombs', bg: 0x03100f, fog: 0x0a2a2a, fogD: 0.022, sky: 0x7adfd0, ground: 0x0a1a1c, hemiI: 1.9, sun: 0x9ff0e0, sunI: 1.6, pl: 0x9ffff0, plI: 10, exp: 1.3, ember: 0x5fffe0, floor: 0x9ac8c0, wall: 0x8aa8a8, outdoor: 0 },
  bride:    { name: 'Altar Pengantin', bg: 0x0a0612, fog: 0x241a3a, fogD: 0.016, sky: 0xd8c8ff, ground: 0x1a1030, hemiI: 2.0, sun: 0xe0d0ff, sunI: 1.8, pl: 0xe8dcff, plI: 9, exp: 1.35, ember: 0xc8b0ff, floor: 0xb8b0d0, wall: 0xa098b8, outdoor: 0, pitch: 0.5 },
  ossuary:  { name: 'Osuarium Tersembunyi', bg: 0x100a04, fog: 0x2a1e0a, fogD: 0.03, sky: 0xffd890, ground: 0x1a1208, hemiI: 1.7, sun: 0xffe0a0, sunI: 1.4, pl: 0xffe0a0, plI: 9, exp: 1.3, ember: 0xffd27a, floor: 0xd8c8a0, wall: 0xc8b890, outdoor: 0 },
  // Trial of Echoes: the arena replayed as a cold, mirrored memory (teal + violet)
  echo:   { name: 'Trial of Echoes', bg: 0x06121c, fog: 0x12384a, fogD: 0.014, sky: 0xb8f4ff, ground: 0x2a1640, hemiI: 2.7, sun: 0xd4bcff, sunI: 2.3, pl: 0xb8f8ff, plI: 11, exp: 1.45, ember: 0x9ff0ff, floor: 0xa8d8e0, wall: 0x9aa6c8, outdoor: 0, pitch: 0.5 },
};
const ROOM_ZONE = { f2entry: 'catacomb', f2c1: 'catacomb', f2nave: 'catacomb', f2c2: 'catacomb', f2crypt: 'catacomb', f2c3: 'bride', f2altar: 'bride', f2ossC: 'ossuary', f2oss: 'ossuary', town: 'town', c0: 'town', entrance: 'gate', c1: 'hall', hall: 'hall', secretC: 'secret', secret: 'secret', c2: 'pit', pit: 'pit', c3: 'arena', arena: 'arena' };
const ROOM_WALL_H = { entrance: 1.1, town: 3.2, c0: 3.2 };

export class World {
  constructor(game) {
    this.game = game; this.scene = game.scene;
    this.rooms = ROOMS;
    this.circles = [];   // {x,z,r}
    this.rects = [];     // blocking rects {x0,x1,z0,z1,on}
    this.gates = {};
    this.breakables = [];
    this.torches = [];
    this.anim = [];
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.build();
  }

  // ---------------- collision ----------------
  walkable(x, z, r) {
    let inside = false;
    for (const k in ROOMS) {
      const R = ROOMS[k];
      if (R.locked) continue;
      if (x >= R.x0 + r && x <= R.x1 - r && z >= R.z0 + r && z <= R.z1 - r) { inside = true; break; }
    }
    if (!inside) return false;
    for (const c of this.circles) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) return false; }
    for (const b of this.rects) if (b.on && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false;
    return true;
  }
  /** true if a straight line between two ground points stays inside walkable space */
  segmentClear(ax, az, bx, bz, r = 0.25) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.5));
    for (let i = 1; i <= n; i++) { const t = i / n; if (!this.walkable(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false; }
    return true;
  }
  move(pos, dx, dz, r) {
    // sub-step large moves so dashes can't tunnel through walls
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.8)));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      if (this.walkable(pos.x + sx, pos.z, r)) pos.x += sx;
      if (this.walkable(pos.x, pos.z + sz, r)) pos.z += sz;
    }
    if (!this.walkable(pos.x, pos.z, r)) this.unstick(pos, r);
  }
  unstick(pos, r) {
    for (let rad = 0.3; rad < 4; rad += 0.3) for (let a = 0; a < 12; a++) {
      const x = pos.x + Math.cos(a / 12 * Math.PI * 2) * rad, z = pos.z + Math.sin(a / 12 * Math.PI * 2) * rad;
      if (this.walkable(x, z, r)) { pos.x = x; pos.z = z; return; }
    }
  }
  inRoom(name, p, m = 0) { const R = ROOMS[name]; return p.x > R.x0 + m && p.x < R.x1 - m && p.z > R.z0 + m && p.z < R.z1 - m; }
  randomIn(name, m = 2, avoid, minDist = 0) {
    const R = ROOMS[name];
    for (let i = 0; i < 40; i++) {
      const p = new THREE.Vector3(R.x0 + m + Math.random() * (R.x1 - R.x0 - 2 * m), 0, R.z0 + m + Math.random() * (R.z1 - R.z0 - 2 * m));
      if (!this.walkable(p.x, p.z, 0.8)) continue;
      if (avoid && p.distanceTo(avoid) < minDist) continue;
      return p;
    }
    return new THREE.Vector3((R.x0 + R.x1) / 2, 0, (R.z0 + R.z1) / 2);
  }

  // ---------------- build ----------------
  build() {
    const floorMap = floorTexture(), wallMap = wallTexture();
    this.floorMats = {}; this.wallMats = {};
    for (const k in ZONES) { this.floorMats[k] = toon(ZONES[k].floor, { map: floorMap }); this.wallMats[k] = toon(ZONES[k].wall, { map: wallMap }); }
    this.wallMat = this.wallMats.hall;
    const capMat = toon(0x0a0c13);
    const q = getQuality();

    for (const k in ROOMS) {
      const R = ROOMS[k];
      const w = R.x1 - R.x0, d = R.z1 - R.z0;
      const fg = new THREE.PlaneGeometry(w, d);
      const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 5, uv.getY(i) * d / 5);
      const floor = new THREE.Mesh(fg, this.floorMats[ROOM_ZONE[k]]); floor.rotation.x = -Math.PI / 2; floor.position.set(R.x0 + w / 2, 0, R.z0 + d / 2);
      this.root.add(floor);
      R.floor = floor;
      if (R.corridor) {
        if (R.axis === 'x') { this.wall(R.x0, R.x1, R.z0 - WALL_T, R.z0, capMat, k); this.wall(R.x0, R.x1, R.z1, R.z1 + WALL_T, capMat, k); }
        else { this.wall(R.x0 - WALL_T, R.x0, R.z0, R.z1, capMat, k); this.wall(R.x1, R.x1 + WALL_T, R.z0, R.z1, capMat, k); }
        continue;
      }
      const doors = R.doors || [];
      const side = (s, a0, a1, fixed, out) => {
        const ds = doors.filter((dd) => dd.s === s).sort((a, b) => a.c - b.c);
        let cur = a0;
        const seg = (u0, u1) => {
          if (u1 - u0 < 0.05) return;
          if (s === 'n' || s === 's') this.wall(u0 - (u0 === a0 ? WALL_T : 0), u1 + (u1 === a1 ? WALL_T : 0), out ? fixed : fixed - WALL_T, out ? fixed + WALL_T : fixed, capMat, k);
          else this.wall(out ? fixed : fixed - WALL_T, out ? fixed + WALL_T : fixed, u0, u1, capMat, k);
        };
        for (const dd of ds) { seg(cur, dd.c - dd.w / 2); cur = dd.c + dd.w / 2; }
        seg(cur, a1);
      };
      side('s', R.x0, R.x1, R.z0, false);
      side('n', R.x0, R.x1, R.z1, true);
      side('w', R.z0, R.z1, R.x0, false);
      side('e', R.z0, R.z1, R.x1, true);
    }

    // ---------- lights ----------
    this.hemi = new THREE.HemisphereLight(0x8a9ad0, 0x1a1828, 1.9); this.scene.add(this.hemi);
    const moon = new THREE.DirectionalLight(0xb8cbff, 1.9); moon.position.set(-20, 40, 10); this.scene.add(moon); this.moon = moon;
    this.atmo = { ...ZONES.gate, cur: {} };
    this.zone = 'gate';
    this.makeSky();
    this.playerLight = new THREE.PointLight(0x8fd0ff, 10, 15, 1.3); this.scene.add(this.playerLight);
    this.torchPool = [];
    const nPool = Math.max(1, q.maxLights - 3);
    for (let i = 0; i < nPool; i++) { const l = new THREE.PointLight(0xff8a3a, 0, 13, 1.5); this.scene.add(l); this.torchPool.push(l); }

    this.decorate();
    this.makeGates();
    this.makeSecretWall();
    this.floor2();
  }

  wall(x0, x1, z0, z1, capMat, room) {
    const w = x1 - x0, d = z1 - z0;
    const WALL_H = ROOM_WALL_H[room] ?? WALL_H_DEF;
    const g = new THREE.BoxGeometry(w, WALL_H, d);
    const uv = g.attributes.uv; const L = Math.max(w, d) / 4;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * WALL_H / 4);
    const m = new THREE.Mesh(g, this.wallMats[ROOM_ZONE[room]] || this.wallMat); m.position.set(x0 + w / 2, WALL_H / 2, z0 + d / 2);
    outline(m, 0.04);
    this.root.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.25, d + 0.1), capMat); cap.position.set(x0 + w / 2, WALL_H + 0.12, z0 + d / 2);
    this.root.add(cap);
    if (room === 'secret' || room === 'secretC' || room === 'f2oss' || room === 'f2ossC') { m.userData.secret = true; cap.userData.secret = true; }
    return m;
  }

  pillar(x, z, r = 1, h = 7.5, broken = false) {
    const g = new THREE.Group();
    const mat = toon(0x6b7389);
    const H = broken ? h * (0.35 + Math.random() * 0.3) : h;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.85, H, 10), mat); shaft.position.y = H / 2; outline(shaft, 0.04); g.add(shaft);
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.5, r * 2.1), toon(0x4d5468)); base.position.y = 0.25; outline(base, 0.03); g.add(base);
    if (!broken) { const top = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.45, r * 2.1), toon(0x4d5468)); top.position.y = H; outline(top, 0.03); g.add(top); }
    else for (let i = 0; i < 4; i++) { const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.3, 0), mat); rock.position.set(x * 0 + (Math.random() - 0.5) * 3, 0.25, (Math.random() - 0.5) * 3); outline(rock, 0.03); g.add(rock); }
    // glowing rune band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.12, 10, 1, true), glow(0x57c7ff, 1.5)); band.position.y = Math.min(H - 0.3, 2.2); g.add(band);
    g.position.set(x, 0, z);
    this.root.add(g);
    this.circles.push({ x, z, r: r * 0.9 });
    return g;
  }

  crystal(x, z, s = 1, color = 0x57c7ff) {
    const g = new THREE.Group();
    const m = glow(color, 1.7);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 * s * (0.6 + Math.random() * 0.6), 0), m);
      c.scale.y = 2.4; c.position.set((Math.random() - 0.5) * 0.8 * s, 0.4 * s, (Math.random() - 0.5) * 0.8 * s);
      c.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * 3, (Math.random() - 0.5) * 0.7);
      g.add(c);
    }
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 * s, 0), toon(0x2a2f40)); rock.position.y = 0.15; rock.scale.y = 0.5; outline(rock, 0.03); g.add(rock);
    g.position.set(x, 0, z); this.root.add(g);
    return g;
  }

  torch(x, z, yaw, color = 0xff8a3a) {
    const g = new THREE.Group();
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.6, 0.15), toon(0x2a2018)); holder.position.y = 2.6; outline(holder, 0.02); g.add(holder);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.12, 0.25, 8), toon(0x3a3028)); bowl.position.y = 2.95; outline(bowl, 0.02); g.add(bowl);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 6), glow(color, 2.6)); flame.position.y = 3.35; g.add(flame);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6), glow(0xfff0b0, 3)); core.position.y = 3.28; g.add(core);
    g.position.set(x, 0, z); g.rotation.y = yaw;
    this.root.add(g);
    this.torches.push({ pos: new THREE.Vector3(x, 3.4, z), flame, color, seed: Math.random() * 10 });
  }

  decorate() {
    // entrance
    this.outdoorDecor();
    this.townDecor();
    this.torch(-8.2, 8, 0); this.torch(8.2, 8, 0);
    this.crystal(-7, 15, 1); this.crystal(7.5, 2, 0.8);
    this.pillar(-5, 12, 0.7, 6, true);
    // hall pillars
    for (const z of [38, 49, 60]) { this.pillar(-12, z, 1.1); this.pillar(12, z, 1.1); }
    this.pillar(-4, 44, 0.9, 6, true); this.pillar(6, 55, 0.9, 6, true);
    for (const [x, z] of [[-21, 33], [21, 33], [-21, 65], [21, 65], [21, 49]]) this.torch(x, z, 0);
    this.crystal(-19, 40, 1.3); this.crystal(18, 62, 1.5); this.crystal(19, 37, 1.1); this.crystal(-18, 60, 1.2, 0x9a6dff);
    // pit: chains, bones, braziers
    for (const [x, z] of [[-13, 85], [13, 85], [-13, 97], [13, 97]]) this.torch(x, z, 0, 0xffa24a);
    this.hangingChains();
    // boss arena
    this.arena();
    // scatter rubble & bones (instanced for perf)
    this.scatter();
  }

  hangingChains() {
    const link = new THREE.TorusGeometry(0.13, 0.04, 4, 8);
    const pts = [[-8, 86], [8, 86], [-6, 97], [6, 97], [0, 91], [-11, 92], [11, 92]];
    const per = 14;
    const inst = new THREE.InstancedMesh(link, toon(0x6d717c), pts.length * per);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    let i = 0;
    for (const [x, z] of pts) {
      const len = 6 + Math.random() * 4;
      for (let j = 0; j < per; j++) {
        p.set(x, 14 - j * 0.24 * (len / 3.4), z);
        e.set(0, j % 2 ? Math.PI / 2 : 0, Math.PI / 2); q.setFromEuler(e);
        m.compose(p, q, s); inst.setMatrixAt(i++, m);
      }
    }
    this.root.add(inst);
  }

  arena() {
    const cx = 0, cz = 134;
    // rune dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(13, 13.5, 0.3, 48), toon(0x2a2030)); dais.position.set(cx, 0.15 - 0.14, cz); this.root.add(dais);
    const rune = new THREE.Mesh(new THREE.RingGeometry(11.6, 12, 64), glow(0xff2a3a, 1.4)); rune.rotation.x = -Math.PI / 2; rune.position.set(cx, 0.03, cz); this.root.add(rune);
    const rune2 = new THREE.Mesh(new THREE.RingGeometry(5.8, 6, 6), glow(0xff2a3a, 1.2)); rune2.rotation.x = -Math.PI / 2; rune2.position.set(cx, 0.031, cz); this.root.add(rune2);
    this.arenaRunes = [rune, rune2];
    // colossal sealed door at the far end
    const door = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 0.8), toon(0x24161c)); slab.position.y = 6; outline(slab, 0.05); door.add(slab);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 11, 0.1), glow(0xff3a2a, 2)); seam.position.set(0, 6, 0.45); door.add(seam);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 6, 32), glow(0xff3a2a, 1.6)); ring.position.set(0, 7, 0.45); door.add(ring);
    door.position.set(0, 0, 152.2); this.root.add(door);
    this.bossDoor = { seam, ring };
    // pillars + braziers
    for (const [x, z] of [[-15, 120], [15, 120], [-15, 146], [15, 146]]) this.pillar(x, z, 1.3, 10);
    for (const [x, z] of [[-19, 128], [19, 128], [-19, 140], [19, 140]]) this.torch(x, z, 0, 0xff3a2a);
    // banners
    const bannerMat = toon(0x6a0d18, { unique: true }); bannerMat.side = THREE.DoubleSide;
    for (const x of [-8, 8]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6), bannerMat); b.position.set(x, 6.5, 151.6); this.root.add(b);
      const em = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), glow(0xffb43a, 1.2)); em.position.set(x, 7.5, 151.55); em.rotation.y = Math.PI; this.root.add(em);
    }
  }

  scatter() {
    const rock = new THREE.DodecahedronGeometry(0.3, 0);
    const n = 140;
    const inst = new THREE.InstancedMesh(rock, toon(0x3a3f52), n);
    const bone = new THREE.CapsuleGeometry(0.05, 0.35, 2, 5);
    const bones = new THREE.InstancedMesh(bone, toon(0xcfc6b0), 80);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const near = (R) => { // along walls
      const side = Math.floor(Math.random() * 4);
      const u = Math.random();
      if (side === 0) return [R.x0 + 0.6 + Math.random() * 1.2, R.z0 + u * (R.z1 - R.z0)];
      if (side === 1) return [R.x1 - 0.6 - Math.random() * 1.2, R.z0 + u * (R.z1 - R.z0)];
      if (side === 2) return [R.x0 + u * (R.x1 - R.x0), R.z0 + 0.6 + Math.random() * 1.2];
      return [R.x0 + u * (R.x1 - R.x0), R.z1 - 0.6 - Math.random() * 1.2];
    };
    const rooms = ['entrance', 'hall', 'hall', 'pit', 'arena', 'secret'];
    for (let i = 0; i < n; i++) {
      const [x, z] = near(ROOMS[rooms[i % rooms.length]]);
      const sc = 0.5 + Math.random() * 1.6;
      p.set(x, 0.1 * sc, z); e.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); q.setFromEuler(e); s.set(sc, sc * 0.7, sc);
      m.compose(p, q, s); inst.setMatrixAt(i, m);
    }
    for (let i = 0; i < 80; i++) {
      const R = ROOMS[['hall', 'pit', 'pit', 'arena'][i % 4]];
      const x = R.x0 + 1 + Math.random() * (R.x1 - R.x0 - 2), z = R.z0 + 1 + Math.random() * (R.z1 - R.z0 - 2);
      p.set(x, 0.05, z); e.set(Math.PI / 2, Math.random() * 6, 0); q.setFromEuler(e); s.set(1, 1, 1);
      m.compose(p, q, s); bones.setMatrixAt(i, m);
    }
    this.root.add(inst, bones);
  }

  makeGates() {
    const mk = (name, x0, x1, z, startOpen) => {
      const g = new THREE.Group();
      const w = x1 - x0;
      const barMat = toon(0x2e3240);
      for (let x = x0 + 0.4; x < x1; x += 0.7) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, WALL_H, 6), barMat); b.position.set(x, WALL_H / 2, 0); outline(b, 0.02); g.add(b); }
      for (const y of [1.2, 3.2]) { const h = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.14), barMat); h.position.set((x0 + x1) / 2, y, 0); outline(h, 0.02); g.add(h); }
      const seal = new THREE.Mesh(new THREE.PlaneGeometry(w, WALL_H), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a4dff).multiplyScalar(1.4), transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      seal.position.set((x0 + x1) / 2, WALL_H / 2, 0); g.add(seal);
      g.position.z = z;
      this.root.add(g);
      const rect = { x0, x1, z0: z - 0.4, z1: z + 0.4, on: !startOpen };
      this.rects.push(rect);
      this.gates[name] = { g, rect, open: !!startOpen, y: startOpen ? WALL_H : 0, seal };
      g.position.y = startOpen ? WALL_H - 0.2 : 0;
    };
    mk('hallExit', -3, 3, 68, false);
    mk('pitEntry', -3, 3, 79.5, true);
    mk('pitExit', -3.5, 3.5, 103, false);
    mk('arenaEntry', -3.5, 3.5, 112.6, true);
    mk('f2NaveExit', -3, 3, 266, false);
    mk('f2CryptEntry', -3, 3, 277.5, true);
    mk('f2CryptExit', -3.5, 3.5, 301, false);
    mk('f2AltarEntry', -3.5, 3.5, 312.6, true);
  }
  setGate(name, open) {
    const G = this.gates[name]; if (!G || G.open === open) return;
    G.open = open; G.rect.on = !open; sfx.gate();
    this.game.shake(0.15, 0.6);
  }

  makeSecretWall() {
    // a cracked section that hides the passage on the hall's west wall
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, WALL_H, 5), this.wallMat); m.position.y = WALL_H / 2; outline(m, 0.04); g.add(m);
    const crackMat = glow(0xb57dff, 1.2, { unique: true });
    const cracks = [];
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8 + Math.random() * 1.2, 0.05), crackMat);
      c.position.set(WALL_T / 2 + 0.02, 0.8 + Math.random() * 3, -2 + Math.random() * 4); c.rotation.x = (Math.random() - 0.5) * 2; g.add(c); cracks.push(c);
    }
    g.position.set(-22 + WALL_T / 2 - WALL_T, 0, 49);
    g.position.x = -22 - WALL_T / 2;
    this.root.add(g);
    const rect = { x0: -22.8, x1: -21.6, z0: 46.5, z1: 51.5, on: true };
    this.rects.push(rect);
    this.breakables.push({ name: 'secretWall', pos: new THREE.Vector3(-21.4, 1, 49), radius: 2.8, hp: 6, group: g, rect, crackMat, onBreak: () => this.game.onSecretWallBroken() });

    // secret room contents: altar + sword in stone + chest
    const altar = new THREE.Group();
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.9, 8), toon(0x3a3348)); stone.position.y = 0.45; outline(stone, 0.04); altar.add(stone);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.4, 40), glow(0xff7dd8, 1.4)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; altar.add(ring);
    altar.position.set(-31, 0, 49); this.root.add(altar);
    this.circles.push({ x: -31, z: 49, r: 1.3 });
    this.altar = altar;
    this.crystal(-35, 43, 1.2, 0xff7dd8); this.crystal(-35, 55, 1.2, 0xb57dff); this.crystal(-26, 43, 0.8, 0xb57dff);
  }

  breakableHit(b, dmg) {
    if (b.onHit) { b.onHit(b); return; }
    b.hp--;
    b.crackMat.color.setRGB(0.7 * (3 - b.hp * 0.3), 0.5, 1.0 * (3 - b.hp * 0.3));
    this.game.vfx.burst(b.pos, 0x9a8aaa, 10, 4, 0.5, 0.25, 12);
    b.group.position.x = -22 - WALL_T / 2 + (Math.random() - 0.5) * 0.1;
    if (b.hp <= 0) {
      this.root.remove(b.group); b.rect.on = false;
      ROOMS.secretC.locked = false; ROOMS.secret.locked = false;
      this.breakables.splice(this.breakables.indexOf(b), 1);
      sfx.wallBreak(); this.game.shake(0.5, 0.5);
      this.game.vfx.burst(b.pos, 0x6a6478, 50, 8, 1.2, 0.5, 14);
      this.game.vfx.burst(b.pos, 0xff7dd8, 30, 5, 1.2, 0.3, -2);
      b.onBreak();
    }
  }

  zoneAt(p) {
    for (const k of ['secret', 'secretC', 'entrance', 'c0', 'town', 'hall', 'c1', 'pit', 'c2', 'arena', 'c3', 'f2oss', 'f2ossC', 'f2entry', 'f2c1', 'f2nave', 'f2c2', 'f2crypt', 'f2c3', 'f2altar']) if (!ROOMS[k].locked || k.startsWith('secret') || k.startsWith('f2oss')) {
      const R = ROOMS[k]; if (p.x >= R.x0 && p.x <= R.x1 && p.z >= R.z0 && p.z <= R.z1) return ROOM_ZONE[k];
    }
    return this.zone;
  }
  makeSky() {
    // sunset sky dome with the Abyssal Spire silhouette (visible only outside)
    const m = new THREE.ShaderMaterial({
      uniforms: { opacity: { value: 1 }, time: { value: 0 }, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec3 vDir; uniform float opacity; uniform float time; uniform vec3 uTop, uMid, uHor, uSun;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          float y = vDir.y;
          vec3 top = uTop, mid = uMid, hor = uHor;
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.32, y)); c = mix(c, top, smoothstep(0.3, 0.95, y));
          // sun glow (low, to the west)
          vec3 sunDir = normalize(vec3(-0.75, 0.08, 0.35)); float sd = max(dot(vDir, sunDir), 0.0);
          c += uSun * pow(sd, 40.0) * 1.4 + uSun * 0.8 * pow(sd, 6.0) * 0.3;
          // stars
          vec2 g = floor(vec2(atan(vDir.x, vDir.z) * 120.0, y * 120.0));
          float st = step(0.996, hash(g)) * smoothstep(0.45, 0.85, y) * (0.6 + 0.4 * sin(time * 2.0 + hash(g) * 30.0));
          c += vec3(st);
          // clouds bands
          float cl = sin(atan(vDir.x, vDir.z) * 7.0 + y * 20.0) * 0.5 + 0.5;
          c = mix(c, mid * 0.75, cl * smoothstep(0.05, 0.16, y) * (1.0 - smoothstep(0.2, 0.42, y)) * 0.45);
          // the Spire: a colossal dark tower straight ahead (north, +z), glowing seams
          float az = atan(vDir.x, vDir.z);
          float w = 0.16 - y * 0.05;
          if (abs(az) < w && y > -0.05) {
            float edge = 1.0 - smoothstep(w - 0.01, w, abs(az));
            vec3 tower = vec3(0.04, 0.03, 0.08);
            float seam = (1.0 - smoothstep(0.0, 0.004, abs(fract(az / 0.04) - 0.5) * 0.04)) * 0.0;
            float ring = 1.0 - smoothstep(0.0, 0.006, abs(fract(y * 6.0 - time * 0.05) - 0.5) * 0.17);
            float spine = (1.0 - smoothstep(0.0, 0.006, abs(az))) * 1.0;
            tower += vec3(0.25, 0.75, 1.0) * (ring * 0.9 + spine * 1.2 + seam) * smoothstep(-0.05, 0.6, y);
            c = mix(c, tower, edge);
          }
          if (y < 0.0) c = mix(c, vec3(0.16, 0.09, 0.14), 1.0 - smoothstep(-0.15, 0.0, y));
          gl_FragColor = vec4(c, opacity);
        }`,
      side: THREE.BackSide, depthWrite: false, transparent: true, fog: false, toneMapped: true,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), m);
    this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }
  outdoorDecor() {
    // grass tufts, rocks and a ruined arch in the sunset courtyard
    const R = ROOMS.entrance;
    // grass clump = three crossed blades merged in one geometry
    const blade = new THREE.ConeGeometry(0.08, 0.34, 4);
    const parts = [0, 1, 2].map((i) => blade.clone().rotateZ((i - 1) * 0.35).translate((i - 1) * 0.06, 0.2, (i % 2) * 0.04));
    const clump = mergeGeometries(parts);
    const grass = new THREE.InstancedMesh(clump, toon(0x2f8a4a), 260);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 260; i++) {
      const cx = R.x0 + 1 + Math.random() * (R.x1 - R.x0 - 2), cz = R.z0 + 0.5 + Math.random() * (R.z1 - R.z0 - 2);
      if (Math.abs(cx) < 2.2 && Math.random() < 0.8) continue; // keep the path clear
      const k = 0.6 + Math.random() * 1.1;
      p.set(cx, 0, cz); e.set((Math.random() - 0.5) * 0.3, Math.random() * 3, (Math.random() - 0.5) * 0.3); q.setFromEuler(e); sc.set(k, k * 0.8, k);
      m.compose(p, q, sc); grass.setMatrixAt(i, m);
    }
    this.root.add(grass);
    // stone path
    const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 18), toon(0x8a7a70));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 9); this.root.add(path);
    // the Abyssal Spire's base facade: a colossal wall rising out of sight (front side only,
    // so from inside the dungeon it never blocks anything)
    const fz = 18.9, H = 46;
    const facadeMat = toon(0x5a4a5e, { map: wallTexture(), unique: true });
    facadeMat.map = facadeMat.map.clone(); facadeMat.map.repeat.set(12, 9); facadeMat.map.needsUpdate = true;
    const panel = (x0, x1, y0, y1) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), facadeMat);
      m.rotation.y = Math.PI; m.position.set((x0 + x1) / 2, (y0 + y1) / 2, fz); this.root.add(m);
    };
    panel(-70, -3, 0, H); panel(3, 70, 0, H); panel(-3, 3, 6.2, H);
    const seam = glow(0x57c7ff, 1.6);
    for (const x of [-26, -14, 14, 26]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.25, H), seam); b.rotation.y = Math.PI; b.position.set(x, H / 2, fz - 0.05); this.root.add(b); }
    for (const y of [9, 18]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(140, 0.18), seam); b.rotation.y = Math.PI; b.position.set(0, y, fz - 0.05); this.root.add(b); }
    const rune = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.6, 6), glow(0x57c7ff, 2)); rune.rotation.y = Math.PI; rune.position.set(0, 13, fz - 0.06); this.root.add(rune);
    const rune2 = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.6, 32), glow(0x9fe3ff, 1.6)); rune2.rotation.y = Math.PI; rune2.position.set(0, 13, fz - 0.06); this.root.add(rune2);
    this.facadeRune = rune;
    // dark doorway
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 6.2), new THREE.MeshBasicMaterial({ color: 0x020308 }));
    door.rotation.y = Math.PI; door.position.set(0, 3.1, fz + 12.5); this.root.add(door);
    // ruined arch at the tower door
    const stone = toon(0x9a8070);
    for (const x of [-3.6, 3.6]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), stone); c.position.set(x, 3.25, 17.4); outline(c, 0.04); this.root.add(c); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1, 1.3), stone); top.position.set(0, 6.9, 17.4); outline(top, 0.04); this.root.add(top);
    const sigil = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 6), glow(0x57c7ff, 1.6)); sigil.position.set(0, 6.9, 16.7); sigil.rotation.y = Math.PI; this.root.add(sigil);
    // dead trees
    for (const [x, z] of [[-7, 3], [7.4, 13], [-7.6, 13.5]]) {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 3, 6), toon(0x3a2a24)); trunk.position.y = 1.5; outline(trunk, 0.03); t.add(trunk);
      for (let i = 0; i < 3; i++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.4, 5), toon(0x3a2a24)); br.position.set(0, 2.2 + i * 0.35, 0); br.rotation.set(0, i * 2.1, 0.9); br.translateY(0.5); outline(br, 0.02); t.add(br); }
      t.position.set(x, 0, z); this.root.add(t);
      this.circles.push({ x, z, r: 0.35 });
    }
  }
  // ---------------- Day 5: Distrik Kaki Menara (town hub) ----------------
  block(x0, x1, z0, z1) { this.rects.push({ x0, x1, z0, z1, on: true }); }
  box(w, h, d, color, x, y, z, ry = 0, ol = 0.03) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? toon(color) : color);
    m.position.set(x, y, z); m.rotation.y = ry; if (ol) outline(m, ol); this.root.add(m); return m;
  }
  /** cartoon house: plaster walls, timber trim, pitched roof, warm windows. Front faces +front (n/s/e/w). */
  house(cx, cz, w, d, h, front, wallCol = 0xe8d8c0, roofCol = 0x9a4a3a) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    g.rotation.y = { s: Math.PI, n: 0, e: Math.PI / 2, w: -Math.PI / 2 }[front];
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, ol = 0.03) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (ol) outline(m, ol); g.add(m); return m; };
    // local frame: width along x, depth along z, front = +z
    const W = front === 'e' || front === 'w' ? d : w, D = front === 'e' || front === 'w' ? w : d;
    add(new THREE.BoxGeometry(W, h, D), toon(wallCol), 0, h / 2, 0);
    add(new THREE.BoxGeometry(W + 0.2, 0.5, D + 0.2), toon(0x6a5a50), 0, 0.25, 0, 0, 0, 0, 0.02);
    const timber = toon(0x5a3a28);
    for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) add(new THREE.BoxGeometry(0.2, h, 0.2), timber, x, h / 2, D / 2 + 0.02, 0, 0, 0, 0.01);
    add(new THREE.BoxGeometry(W, 0.18, 0.2), timber, 0, h - 0.1, D / 2 + 0.02, 0, 0, 0, 0.01);
    // roof: triangular prism along x
    const rh = Math.min(2.4, W * 0.45);
    const roof = add(new THREE.CylinderGeometry(1, 1, W + 0.6, 3), toon(roofCol), 0, h + rh / 3 - 0.02, 0, -Math.PI / 2, 0, Math.PI / 2, 0.04);
    roof.scale.set((D + 0.9) / 1.732, 1, rh / 1.5);
    // door + windows
    add(new THREE.BoxGeometry(1.1, 1.9, 0.12), toon(0x4a2a1a), 0, 0.95, D / 2 + 0.03, 0, 0, 0, 0.01);
    const win = glow(0xffc070, 1.25);
    for (const x of [-W / 2 + 1.1, W / 2 - 1.1]) if (W > 3.2) {
      add(new THREE.PlaneGeometry(0.75, 0.75), win, x, h * 0.58, D / 2 + 0.02, 0, 0, 0, 0);
      add(new THREE.BoxGeometry(0.95, 0.1, 0.15), timber, x, h * 0.58 - 0.45, D / 2 + 0.05, 0, 0, 0, 0.008);
    }
    // chimney
    add(new THREE.BoxGeometry(0.5, 1.4, 0.5), toon(0x7a6a64), W * 0.25, h + rh * 0.6, -D * 0.15);
    this.root.add(g);
    const hw = w / 2, hd = d / 2;
    this.block(cx - hw - 0.1, cx + hw + 0.1, cz - hd - 0.1, cz + hd + 0.1);
    return g;
  }
  lamp(x, z, color = 0xffc070) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const iron = toon(0x24242c);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 6), iron); pole.position.y = 1.55; outline(pole, 0.015); g.add(pole);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 4), iron); cap.position.y = 3.55; cap.rotation.y = Math.PI / 4; outline(cap, 0.015); g.add(cap);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), glow(color, 2.2)); flame.position.y = 3.25; g.add(flame);
    this.root.add(g);
    this.circles.push({ x, z, r: 0.2 });
    this.torches.push({ pos: new THREE.Vector3(x, 3.3, z), flame, color, seed: Math.random() * 10 });
  }
  tree(x, z, s = 1, col = 0x3f7a5a) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 1.6 * s, 6), toon(0x5a3a28)); trunk.position.y = 0.8 * s; outline(trunk, 0.02); g.add(trunk);
    for (const [dx, dy, r] of [[0, 2.1, 1.05], [0.5, 1.7, 0.7], [-0.45, 1.8, 0.75], [0.1, 2.7, 0.7]]) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), toon(col)); b.position.set(dx * s, dy * s, (Math.random() - 0.5) * 0.4); outline(b, 0.03); g.add(b);
    }
    this.root.add(g); this.circles.push({ x, z, r: 0.35 * s });
  }
  crate(x, z, s = 0.6, ry = 0) { this.box(s, s, s, 0x8a6038, x, s / 2, z, ry, 0.015); this.circles.push({ x, z, r: s * 0.7 }); }

  townDecor() {
    const T = ROOMS.town;
    // cobbled main road + plaza ring
    const road = new THREE.Mesh(new THREE.PlaneGeometry(5, 40), toon(0x8a7e78)); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, -20.5); this.root.add(road);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.5, 28), toon(0x968a84)); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.014, -20); this.root.add(plaza);
    const rim = new THREE.Mesh(new THREE.RingGeometry(7.3, 7.7, 28), toon(0x6a5e5a)); rim.rotation.x = -Math.PI / 2; rim.position.set(0, 0.016, -20); this.root.add(rim);
    // grass verges
    const blade = new THREE.ConeGeometry(0.08, 0.3, 4);
    const grass = new THREE.InstancedMesh(mergeGeometries([0, 1, 2].map((i) => blade.clone().rotateZ((i - 1) * 0.35).translate((i - 1) * 0.06, 0.18, 0))), toon(0x2f6a4a), 220);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < 600 && n < 220; i++) {
      const x = T.x0 + 1 + Math.random() * 46, z = T.z0 + 1 + Math.random() * 39;
      if (Math.abs(x) < 3 || Math.hypot(x, z + 20) < 8) continue;
      const k = 0.6 + Math.random();
      p.set(x, 0, z); e.set(0, Math.random() * 3, 0); q.setFromEuler(e); sc.set(k, k * 0.8, k); m.compose(p, q, sc); grass.setMatrixAt(n++, m);
    }
    grass.count = n; this.root.add(grass);

    // ---- town gatehouse (towards the tower) ----
    const stone = toon(0x8a7a74);
    for (const x of [-3.7, 3.7]) { this.box(1.4, 4.6, 1.6, stone, x, 2.3, -0.4); this.box(1.7, 0.4, 1.9, 0x5a4e4a, x, 4.7, -0.4, 0, 0.02); }
    this.box(9, 0.9, 1.4, stone, 0, 4.3, -0.4);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.55), glow(0xffd27a, 1.1)); sign.position.set(0, 4.3, -1.12); sign.rotation.y = Math.PI; this.root.add(sign);

    // ---- fountain of mana (plaza) ----
    const f = new THREE.Group(); f.position.set(0, 0, -20);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.7, 20), toon(0x9a8e8a)); basin.position.y = 0.35; outline(basin, 0.03); f.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20), glow(0x57c7ff, 0.9)); water.rotation.x = -Math.PI / 2; water.position.y = 0.66; f.add(water);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 8), toon(0xb0a49e)); col.position.y = 1.4; outline(col, 0.03); f.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.4, 0.35, 12), toon(0x9a8e8a)); bowl.position.y = 2.5; outline(bowl, 0.03); f.add(bowl);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.7, 1), glow(0x8fe0ff, 2)); cr.position.y = 3.3; f.add(cr);
    this.fountainCrystal = cr; this.root.add(f);
    this.circles.push({ x: 0, z: -20, r: 2.6 });
    this.torches.push({ pos: new THREE.Vector3(0, 3.3, -20), flame: cr, color: 0x8fe0ff, seed: 1 });
    for (const [x, z] of [[-4.6, -15.4], [4.6, -15.4], [-4.6, -24.6], [4.6, -24.6]]) { this.box(1.6, 0.45, 0.5, 0x6a4a30, x, 0.42, z, Math.atan2(x, z + 20), 0.015); this.circles.push({ x, z, r: 0.6 }); }

    // ---- Bram's forge (west) ----
    const fx = -17, fz = -12;
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) this.box(0.3, 3.4, 0.3, 0x5a3a28, fx + dx, 1.7, fz + dz, 0, 0.015);
    const shed = this.box(7, 0.25, 7.4, 0x7a3a30, fx, 3.55, fz); shed.rotation.z = -0.18;
    this.box(2.2, 2.4, 2.2, 0x6a5a54, fx - 2, 1.2, fz - 1.8);                                // furnace
    this.box(0.9, 4.2, 0.9, 0x5a4e4a, fx - 2.4, 4.4, fz - 2.2);                              // chimney
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), glow(0xff7a2a, 1.5)); mouth.position.set(fx - 0.88, 0.9, fz - 1.8); mouth.rotation.y = Math.PI / 2; this.root.add(mouth);
    this.block(fx - 3.2, fx - 0.85, fz - 3, fz - 0.6);
    this.box(0.7, 0.5, 0.45, 0x3a3e48, fx + 0.3, 0.75, fz + 0.4, 0.3, 0.015);                // anvil
    this.box(0.4, 0.5, 0.35, 0x5a3a28, fx + 0.3, 0.25, fz + 0.4, 0.3, 0.015);
    this.circles.push({ x: fx + 0.3, z: fz + 0.4, r: 0.5 });
    for (let i = 0; i < 4; i++) this.box(0.08, 1.1, 0.08, 0x8a8e98, fx - 2.9, 1.5, fz + 0.8 + i * 0.5, 0, 0.008);       // weapon rack
    this.box(0.15, 1.3, 2.4, 0x5a3a28, fx - 2.95, 1.2, fz + 1.6, 0, 0.01); this.block(fx - 3.2, fx - 2.6, fz + 0.3, fz + 2.9);
    this.crate(fx + 2.3, fz - 2.4, 0.7); this.crate(fx + 2.6, fz - 1.5, 0.5, 0.5);

    // ---- Grell's stall (east) ----
    const gx = 17, gz = -14;
    this.box(0.9, 0.9, 3.4, 0x6a4a30, gx - 1.3, 0.45, gz, 0, 0.02); this.block(gx - 1.8, gx - 0.8, gz - 1.75, gz + 1.75);
    const cloth = toon(0x2e6a5a, { unique: true }); cloth.side = THREE.DoubleSide;
    for (const [dx, dz] of [[-1.7, -2], [-1.7, 2], [1.6, -2], [1.6, 2]]) this.box(0.15, 3, 0.15, 0x4a3a2a, gx + dx, 1.5, gz + dz, 0, 0.01);
    for (let i = 0; i < 6; i++) { const st = this.box(3.7, 0.08, 0.72, i % 2 ? cloth : 0xe8d8b0, gx - 0.05, 3.0 + (i < 3 ? 0 : 0), gz - 1.8 + i * 0.72, 0, 0.008); st.rotation.z = -0.15; }
    const bottleCols = [0xff4a5a, 0x4aa8ff, 0x7dff9e, 0xffd27a];
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 6), glow(bottleCols[i % 4], 1.3)); b.position.set(gx - 1.45 + (i % 3) * 0.22, 1.02, gz - 1.2 + Math.floor(i / 3) * 0.3); this.root.add(b); }
    this.box(0.5, 0.35, 0.4, 0x8a6038, gx - 1.2, 1.07, gz + 1.0, 0.3, 0.01);
    this.crate(gx + 1.2, gz + 2.6, 0.7); this.crate(gx + 2.1, gz + 2.3, 0.55, 0.4); this.crate(gx + 1.6, gz - 2.6, 0.6, 0.2);
    this.lamp(gx - 2.2, gz + 2.6, 0x7dffb0);

    // ---- Hunter Association (south) ----
    const ax = 0, az = -39;
    this.box(18, 6.5, 6, 0xd8d4e4, ax, 3.25, az); this.block(ax - 9.1, ax + 9.1, az - 3.1, az + 3.1);
    this.box(18.6, 0.6, 6.6, 0x23305a, ax, 6.6, az, 0, 0.03);
    this.box(10, 1.8, 6.2, 0x2c3a6a, ax, 7.8, az, 0, 0.03);
    for (const x of [-7.5, -2.8, 2.8, 7.5]) this.box(0.7, 6.5, 0.7, 0xf0eef6, ax + x, 3.25, az + 3.05, 0, 0.02);
    this.box(3, 3.4, 0.2, 0x1a2240, ax, 1.7, az + 3.02, 0, 0.01);
    const emblem = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 6), glow(0x57c7ff, 2)); emblem.position.set(ax, 7.8, az + 3.12); this.root.add(emblem);
    const emb2 = new THREE.Mesh(new THREE.CircleGeometry(0.4, 6), glow(0xffd27a, 1.6)); emb2.position.set(ax, 7.8, az + 3.13); this.root.add(emb2);
    this.assocEmblem = emblem;
    for (const x of [-5.2, 5.2]) { const bn = this.box(1.2, 3, 0.06, 0x2c4a9a, ax + x, 4.2, az + 3.15, 0, 0.01); const t = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), glow(0xffd27a, 1.2)); t.position.set(ax + x, 4.6, az + 3.2); this.root.add(t); }
    for (const x of [-5.2, 5.2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), glow(0xffd8a0, 1.1)); w.position.set(ax + x, 1.6, az + 3.04); this.root.add(w); }
    // reception counter & the bounty board
    this.box(4.2, 1.05, 0.6, 0x6a4a30, ax, 0.52, az + 5.6, 0, 0.02); this.box(4.4, 0.1, 0.8, 0x8a6a44, ax, 1.08, az + 5.6, 0, 0.01);
    this.block(ax - 2.2, ax + 2.2, az + 5.25, az + 5.95);
    const bx = -6.5, bz = az + 6.2;
    for (const x of [-1.3, 1.3]) this.box(0.18, 2.6, 0.18, 0x5a3a28, bx + x, 1.3, bz, 0, 0.01);
    this.box(2.8, 1.7, 0.12, 0x7a5a3a, bx, 1.75, bz, 0, 0.015);
    const paperCols = [0xfff4d8, 0xffe0e0, 0xe0f0ff, 0xfff4d8, 0xe8ffe0];
    for (let i = 0; i < 7; i++) { const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), toon(paperCols[i % 5])); pp.position.set(bx - 1 + (i % 4) * 0.62 + (i > 3 ? 0.3 : 0), 1.95 - Math.floor(i / 4) * 0.72, bz + 0.07); pp.rotation.z = (Math.random() - 0.5) * 0.2; this.root.add(pp); }
    this.block(bx - 1.5, bx + 1.5, bz - 0.2, bz + 0.2);
    this.questBoard = new THREE.Vector3(bx, 0, bz);
    this.lamp(-3.2, az + 7.5); this.lamp(3.2, az + 7.5);

    // ---- Viar's house (south-east) with Nira ----
    this.house(17.5, -33.5, 7, 6, 3.4, 'n', 0xf0e0c8, 0x3a5a8a);
    this.box(0.9, 0.7, 0.9, 0x6a8a4a, 15.2, 0.35, -29.8, 0, 0.015); this.circles.push({ x: 15.2, z: -29.8, r: 0.6 }); // flower box
    for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), toon([0xff7a8a, 0xffd86a, 0xffffff][i % 3])); fl.position.set(14.95 + (i % 3) * 0.22, 0.78, -29.9 + (i % 2) * 0.25); this.root.add(fl); }

    // ---- houses along the walls ----
    this.house(-19.5, -3.8, 8, 4.4, 3.4, 's', 0xe8d8c0, 0x9a4a3a);
    this.house(19.5, -3.8, 8, 4.4, 3.4, 's', 0xe0e4d0, 0x5a7a4a);
    this.house(-20.5, -24, 6, 7, 3.6, 'e', 0xf0dcd0, 0x8a3a5a);
    this.house(-19.5, -35, 8, 6, 3.4, 'n', 0xe8e0d0, 0x4a5a8a);
    this.house(20.5, -24.5, 6, 6, 3.2, 'w', 0xe8d8c0, 0x9a5a2a);
    this.house(-12.5, -3.6, 6, 4, 3, 's', 0xd8d0c8, 0x6a4a8a);
    this.house(12.5, -3.6, 6, 4, 3, 's', 0xf0e8d8, 0x9a4a3a);
    // trees, lamps, props
    for (const [x, z, s] of [[-10, -6, 1], [9.5, -6.5, 0.9], [-10, -30, 1.1], [10, -29, 1], [-22, -14, 0.8], [22, -18, 0.85], [7, -7.5, 0.7], [-13, -21, 0.75]]) this.tree(x, z, s, Math.random() < 0.5 ? 0x3f7a5a : 0x4a6a8a);
    for (const [x, z] of [[-3.2, -5], [3.2, -5], [-3.2, -12], [3.2, -12], [-8.5, -20], [8.5, -20], [-3.2, -28.5], [3.2, -28.5], [-12, -14.5], [12, -18], [11, -34]]) this.lamp(x, z);
    for (const [x, z, s] of [[-6, -6, 0.6], [-5.4, -6.4, 0.45], [6.4, -14, 0.6], [-22.5, -29.5, 0.6], [22.6, -11, 0.6], [22.6, -10.2, 0.45]]) this.crate(x, z, s, Math.random());
    // banners on the town wall facing in
    for (const x of [-14, -8, 8, 14]) { const b = this.box(1, 1.8, 0.05, x < 0 ? 0x2c4a9a : 0x8a2a3a, x, 2.4, -1.05, 0, 0.008); }
  }
  // ---------------- Day 6: Floor 2 — Sunken Catacombs ----------------
  water(room, color = 0x2a8a8a, opacity = 0.3) {
    const R = ROOMS[room], w = R.x1 - R.x0, d = R.z1 - R.z0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(R.x0 + w / 2, 0.06, R.z0 + d / 2); m.renderOrder = 1; this.root.add(m);
    return m;
  }
  sarcophagus(x, z, ry = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 2.6), toon(0x5a7270)); base.position.y = 0.4; outline(base, 0.03); g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 2.75), toon(0x6a8482)); lid.position.set(0.1, 0.9, 0.05); lid.rotation.y = 0.06; outline(lid, 0.03); g.add(lid);
    const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.3, 3, 8), toon(0x7a9492)); fig.rotation.x = Math.PI / 2; fig.position.set(0.1, 1.08, 0.05); outline(fig, 0.02); g.add(fig);
    this.root.add(g);
    const hw = Math.abs(Math.cos(ry)) > 0.5 ? 0.75 : 1.4, hd = Math.abs(Math.cos(ry)) > 0.5 ? 1.4 : 0.75;
    this.block(x - hw, x + hw, z - hd, z + hd);
  }
  candles(x, z, n = 5, col = 0x5fffe0) {
    const wax = toon(0xe8e0c8), fl = glow(col, 2.2);
    for (let i = 0; i < n; i++) {
      const h = 0.2 + Math.random() * 0.45, cx = x + (Math.random() - 0.5) * 0.9, cz = z + (Math.random() - 0.5) * 0.9;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h, 6), wax); c.position.set(cx, h / 2, cz); this.root.add(c);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 5), fl); f.position.set(cx, h + 0.07, cz); this.root.add(f);
    }
  }
  bell(x, z, idx) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const wood = toon(0x3a2a22);
    for (const dx of [-1.3, 1.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 0.25), wood); p.position.set(dx, 2, 0); outline(p, 0.02); g.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 0.3), wood); beam.position.y = 4; outline(beam, 0.02); g.add(beam);
    const pivot = new THREE.Group(); pivot.position.y = 3.85; g.add(pivot);
    const bellMat = toon(0x7a6a4a, { unique: true });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 1.1, 16, 1, true), bellMat); b.material.side = THREE.DoubleSide; b.position.y = -0.7; outline(b, 0.03); pivot.add(b);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bellMat); top.position.y = -0.17; pivot.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.03, 6, 24), glow(0x5fffe0, 1.2, { unique: true })); rim.rotation.x = Math.PI / 2; rim.position.y = -1.25; pivot.add(rim);
    // rune under the bell
    const rune = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 6), glow(0x5fffe0, 0.6, { unique: true })); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.08; g.add(rune);
    this.root.add(g);
    this.circles.push({ x: x - 1.3, z, r: 0.25 }, { x: x + 1.3, z, r: 0.25 });
    const B = { name: 'bell' + idx, pos: new THREE.Vector3(x, 1.4, z), radius: 2.2, pivot, rim, rune, swing: 0, rungT: -99,
      onHit: () => this.ringBell(B) };
    this.bells.push(B); this.breakables.push(B);
  }
  ringBell(B) {
    if (this.ossuaryOpen) return;
    const t = performance.now() / 1000;
    if (t - B.rungT < 0.6) return;
    B.rungT = t; B.swing = 0.9;
    B.rim.material.color.setRGB(1.2, 3, 2.6); B.rune.material.color.setRGB(0.6, 2.4, 2.2);
    sfx.glint(); sfx.system();
    this.game.vfx.ring(B.pos.clone().setY(0.1), 0x5fffe0, { r0: 0.5, r1: 6, dur: 0.8, width: 0.06, opacity: 0.5 });
    const lit = this.bells.filter((b) => t - b.rungT < 12).length;
    this.game.onBellRung?.(lit, this.bells.length);
    if (lit >= this.bells.length) this.openOssuary();
  }
  openOssuary(silent) {
    if (this.ossuaryOpen && !silent) return;
    this.ossuaryOpen = true;
    ROOMS.f2ossC.locked = false; ROOMS.f2oss.locked = false;
    this.ossGrate.rect.on = false; this.ossGrate.target = -WALL_H;
    if (silent) { this.ossGrate.g.position.y = -WALL_H; return; }
    sfx.wallBreak(); sfx.gate(); this.game.shake(0.4, 0.8);
    this.game.onOssuaryOpen?.();
  }
  floor2() {
    this.bells = [];
    for (const r of ['f2entry', 'f2nave', 'f2crypt']) this.water(r);
    this.water('f2altar', 0x6a5aa8, 0.22); this.water('f2c1'); this.water('f2c2');
    // entry landing: broken stair from above, return portal spot (-4.5, 204), teal torches
    for (let i = 0; i < 6; i++) { const h = 0.45 * (i + 1); this.box(6, h, 0.8, 0x4a5a5a, 0, h / 2, 204.6 - i * 0.8, 0, 0.02); }
    this.block(-3, 3, 200, 205);
    this.torch(-8.2, 208, 0, 0x5fffe0); this.torch(8.2, 208, 0, 0x5fffe0);
    this.crystal(7, 202, 0.9, 0x5fffe0); this.crystal(-7, 213, 1.1, 0x5fffe0);
    this.candles(5.5, 213, 7); this.candles(-5.5, 203, 6);
    this.pillar(-6, 210, 0.7, 6, true);
    // nave: sarcophagi rows, broken pillars, candle clusters, three bells
    for (const z of [233, 241, 251, 259]) { this.sarcophagus(-9, z); this.sarcophagus(9, z); }
    for (const z of [237, 255]) { this.pillar(-14, z, 1.1, 8); this.pillar(14, z, 1.1, 8); }
    this.pillar(-4.5, 246, 0.9, 7, true); this.pillar(5, 236, 0.9, 7, true);
    for (const [x, z] of [[-19, 230], [19, 262], [-19, 262], [19, 230], [-12, 246], [12, 250]]) this.candles(x, z, 6);
    for (const [x, z] of [[-19.2, 240], [19.2, 236], [-19.2, 254], [19.2, 258]]) this.torch(x, z, 0, 0x5fffe0);
    this.bell(-16, 233, 0); this.bell(16, 259, 1); this.bell(-16, 259, 2);
    // the sealed grate in the east wall hides the ossuary
    const gr = new THREE.Group(); const iron = toon(0x2e3a40);
    for (let z = 244.3; z < 248; z += 0.55) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, WALL_H, 6), iron); b.position.set(0, WALL_H / 2, z); outline(b, 0.015); gr.add(b); }
    for (const y of [1, 2.6, 4]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4), iron); h.position.set(0, y, 246); gr.add(h); }
    const seal = new THREE.Mesh(new THREE.CircleGeometry(0.7, 6), glow(0x5fffe0, 0.8)); seal.position.set(-0.12, 2.4, 246); seal.rotation.y = -Math.PI / 2; gr.add(seal);
    gr.position.x = 20.4; this.root.add(gr);
    const rect = { x0: 19.6, x1: 21.6, z0: 243.8, z1: 248.2, on: true }; this.rects.push(rect);
    this.ossGrate = { g: gr, rect, target: 0 };
    // ossuary: skull walls, golden candles, the lantern altar
    const altar = new THREE.Group();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 1, 8), toon(0x6a5a40)); st.position.y = 0.5; outline(st, 0.04); altar.add(st);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.4), glow(0x5fffe0, 2.2, { unique: true })); lan.position.y = 1.35; altar.add(lan);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.25, 4), toon(0x2a2418)); cap.position.y = 1.75; cap.rotation.y = Math.PI / 4; altar.add(cap);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2, 2.2, 40), glow(0xffd27a, 1.2)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; altar.add(ring);
    altar.position.set(30, 0, 246); this.root.add(altar); this.circles.push({ x: 30, z: 246, r: 1.3 });
    this.lanternAltar = { obj: altar, lan, pos: new THREE.Vector3(30, 0, 246) };
    const skull = new THREE.SphereGeometry(0.16, 7, 6), sk = toon(0xe8dcc0);
    const skulls = new THREE.InstancedMesh(skull, sk, 120); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 0.9, 1), Pp = new THREE.Vector3();
    for (let i = 0; i < 120; i++) { const side = i % 3; const u = Math.random();
      if (side === 0) Pp.set(33.6, 0.3 + Math.random() * 3.6, 239.5 + u * 13); else if (side === 1) Pp.set(22.5 + u * 11, 0.3 + Math.random() * 3.6, 239.4); else Pp.set(22.5 + u * 11, 0.3 + Math.random() * 3.6, 252.6);
      E.set(0, Math.random() * 6, 0); Q.setFromEuler(E); M.compose(Pp, Q, S); skulls.setMatrixAt(i, M); }
    this.root.add(skulls);
    this.candles(25, 241, 6, 0xffd27a); this.candles(25, 251, 6, 0xffd27a); this.candles(32.5, 241, 5, 0xffd27a); this.candles(32.5, 251, 5, 0xffd27a);
    this.torch(33.4, 246, 0, 0xffd27a);
    // crypt (mini boss): ring of tombs, hanging censers
    for (const [x, z] of [[-11, 281], [11, 281], [-11, 297], [11, 297]]) this.sarcophagus(x, z, Math.PI / 2);
    for (const [x, z] of [[-13.2, 285], [13.2, 285], [-13.2, 293], [13.2, 293]]) this.torch(x, z, 0, 0x5fffe0);
    const dais = new THREE.Mesh(new THREE.RingGeometry(6.5, 6.9, 48), glow(0x5fffe0, 0.9)); dais.rotation.x = -Math.PI / 2; dais.position.set(0, 0.08, 289); this.root.add(dais);
    this.candles(-6, 289, 6); this.candles(6, 289, 6);
    // bride's altar: petal-strewn pool, broken wedding arch, pews, candle rows
    const pool = new THREE.Mesh(new THREE.RingGeometry(10.5, 11, 64), glow(0xc8b0ff, 1.1)); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.08, 334); this.root.add(pool);
    const pool2 = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.6, 6), glow(0x5fffe0, 0.9)); pool2.rotation.x = -Math.PI / 2; pool2.position.set(0, 0.081, 334); this.root.add(pool2);
    this.brideRunes = [pool, pool2];
    const arch = new THREE.Group(); const marble = toon(0xe0dcf0);
    for (const x of [-4, 4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 7, 10), marble); c.position.set(x, 3.5, 0); outline(c, 0.04); arch.add(c); }
    const arc = new THREE.Mesh(new THREE.TorusGeometry(4, 0.45, 8, 24, Math.PI * 0.82), marble); arc.position.y = 7; arc.rotation.z = 0.05; outline(arc, 0.04); arch.add(arc);
    const vine = new THREE.Mesh(new THREE.TorusGeometry(4, 0.12, 5, 24, Math.PI * 0.82), toon(0x3a4a3a)); vine.position.y = 7; arch.add(vine);
    for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), toon(0x8a3a5a)); const a = 0.1 + i * 0.28; r.position.set(Math.cos(a) * 4, 7 + Math.sin(a) * 4, 0.2); arch.add(r); }
    arch.position.set(0, 0, 349); this.root.add(arch);
    for (const x of [-4, 4]) this.circles.push({ x, z: 349, r: 0.7 });
    for (const z of [318, 324]) for (const x of [-15, -10, 10, 15]) { this.box(3.4, 0.5, 0.8, 0x4a3a4a, x, 0.5, z, 0, 0.02); this.box(3.4, 1, 0.15, 0x4a3a4a, x, 0.9, z - 0.4, 0, 0.02); this.block(x - 1.8, x + 1.8, z - 0.6, z + 0.5); }
    for (const [x, z] of [[-17, 340], [17, 340], [-17, 330], [17, 330], [-8, 348], [8, 348]]) this.candles(x, z, 7, 0xc8b0ff);
    for (const [x, z] of [[-19.2, 322], [19.2, 322], [-19.2, 344], [19.2, 344]]) this.torch(x, z, 0, 0xb8a0ff);
    for (const [x, z] of [[-15, 315], [15, 315], [-15, 349], [15, 349]]) this.pillar(x, z, 1.1, 9);
    const petal = new THREE.PlaneGeometry(0.14, 0.1);
    const petals = new THREE.InstancedMesh(petal, toon(0xf0d8e8), 240); const Mp = new THREE.Matrix4();
    for (let i = 0; i < 240; i++) { Pp.set(-18 + Math.random() * 36, 0.09, 314 + Math.random() * 36); E.set(-Math.PI / 2, 0, Math.random() * 6); Q.setFromEuler(E); Mp.compose(Pp, Q, new THREE.Vector3(1, 1, 1)); petals.setMatrixAt(i, Mp); }
    this.root.add(petals);
    // the next stair (Floor 3, sealed for now)
    const door = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 0.6), toon(0x2a2236)); door.position.set(0, 5, 352.3); outline(door, 0.05); this.root.add(door);
    const ds = new THREE.Mesh(new THREE.BoxGeometry(0.1, 9, 0.1), glow(0xc8b0ff, 1.6, { unique: true })); ds.position.set(0, 5, 351.95); this.root.add(ds);
    this.f2Door = ds;
    // scattered bones/rocks in the crypts
    const rock = new THREE.DodecahedronGeometry(0.3, 0), rk = new THREE.InstancedMesh(rock, toon(0x3a4a4c), 90);
    for (let i = 0; i < 90; i++) { const R = ROOMS[['f2nave', 'f2crypt', 'f2entry', 'f2altar'][i % 4]]; const side = i % 2;
      Pp.set(side ? R.x0 + 0.7 + Math.random() : R.x1 - 0.7 - Math.random(), 0.08, R.z0 + 1 + Math.random() * (R.z1 - R.z0 - 2)); E.set(Math.random() * 3, Math.random() * 3, 0); Q.setFromEuler(E); const sc = 0.5 + Math.random() * 1.4; Mp.compose(Pp, Q, new THREE.Vector3(sc, sc * 0.7, sc)); rk.setMatrixAt(i, Mp); }
    this.root.add(rk);
  }
  updateFloor2(dt, t) {
    for (const B of this.bells) {
      B.swing *= Math.exp(-dt * 1.2); B.pivot.rotation.z = Math.sin(t * 5) * B.swing * 0.5;
      const lit = t - B.rungT < 12 || this.ossuaryOpen;
      if (!lit && B.rungT > 0) { B.rungT = -99; B.rim.material.color.setRGB(0.5, 1.4, 1.3); B.rune.material.color.setRGB(0.2, 0.7, 0.65); }
    }
    if (this.ossGrate) { const G = this.ossGrate.g; G.position.y += (this.ossGrate.target - G.position.y) * (1 - Math.exp(-dt * 2)); }
    if (this.lanternAltar) { const L = this.lanternAltar.lan; L.visible = !this.game.flags.lanternTaken; L.rotation.y += dt; L.position.y = 1.35 + Math.sin(t * 2) * 0.06; }
    if (this.brideRunes) this.brideRunes[1].rotation.z -= dt * 0.25;
  }
  updateAtmosphere(dt, playerPos, renderer, force) {
    if (!force) { const z = this.zoneOverride || this.zoneAt(playerPos); if (z !== this.zone) { this.zone = z; this.game.onZoneChange?.(z); } }
    const T = ZONES[force || this.zone], A = this.atmo, k = force ? 1 : 1 - Math.exp(-dt * 2.2);
    const lc = (key) => {
      // sky colours are raw shader values (no sRGB conversion); the rest are normal scene colours
      const cs = key.startsWith('sky') && key.length > 3 ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
      A.cur[key] = A.cur[key] || new THREE.Color().setHex(A[key], cs);
      A.cur[key].lerp(_c.setHex(T[key] ?? ZONES.gate[key], cs), k); return A.cur[key];
    };
    const ln = (key) => (A[key] += (T[key] - A[key]) * k);
    const sc = this.scene;
    sc.background.copy(lc('bg')); sc.fog.color.copy(lc('fog')); sc.fog.density = ln('fogD');
    this.hemi.color.copy(lc('sky')); this.hemi.groundColor.copy(lc('ground')); this.hemi.intensity = ln('hemiI');
    this.moon.color.copy(lc('sun')); this.moon.intensity = ln('sunI');
    this.playerLight.color.copy(lc('pl')); this.playerLight.intensity = ln('plI');
    if (renderer) renderer.toneMappingExposure = ln('exp');
    const o = ln('outdoor');
    this.sky.material.uniforms.opacity.value = o; this.sky.visible = o > 0.01;
    const U = this.sky.material.uniforms;
    U.time.value += dt; U.uTop.value.copy(lc('skyTop')); U.uMid.value.copy(lc('skyMid')); U.uHor.value.copy(lc('skyHor')); U.uSun.value.copy(lc('skySun'));
    this.sky.position.copy(this.game.camera.position);
    // outdoor: sun comes from the low west; indoors: high cold key light
    this.moon.position.set(-20 - 30 * o, 40 - 28 * o, 10);
    this.emberColor = lc('ember');
  }

  update(dt, playerPos) {
    const t = performance.now() / 1000;
    this.updateAtmosphere(dt, playerPos, this.game.R?.renderer);
    this.playerLight.position.set(playerPos.x, 3.2, playerPos.z);
    // torch flames flicker; nearest torches borrow the pooled point lights
    for (const tr of this.torches) {
      const f = 1 + Math.sin(t * 13 + tr.seed) * 0.12 + Math.sin(t * 7.3 + tr.seed * 2) * 0.08;
      tr.flame.scale.set(1, f, 1);
      tr.d = tr.pos.distanceToSquared(playerPos);
    }
    if (!this._sortT || t - this._sortT > 0.5) {
      this._sortT = t;
      const sorted = [...this.torches].sort((a, b) => a.d - b.d);
      this.torchPool.forEach((l, i) => { const tr = sorted[i]; if (tr) { l.position.copy(tr.pos); l.color.set(tr.color); l.userData.tr = tr; } });
    }
    for (const l of this.torchPool) { const tr = l.userData.tr; if (tr) l.intensity = 9 * (1 + Math.sin(t * 11 + tr.seed) * 0.15); }
    // gates slide
    for (const k in this.gates) {
      const G = this.gates[k], target = G.open ? WALL_H - 0.2 : 0;
      G.g.position.y += (target - G.g.position.y) * (1 - Math.exp(-dt * 4));
      G.seal.material.opacity = G.open ? 0 : 0.07 + Math.sin(t * 3) * 0.03;
    }
    if (this.arenaRunes) this.arenaRunes[1].rotation.z += dt * 0.2;
    this.updateFloor2(dt, t);
    if (this.facadeRune) this.facadeRune.rotation.z += dt * 0.15;
    if (this.fountainCrystal) { this.fountainCrystal.rotation.y += dt * 0.8; this.fountainCrystal.position.y = 3.3 + Math.sin(t * 1.5) * 0.12; }
    if (this.assocEmblem) this.assocEmblem.rotation.z += dt * 0.3;
    if (this.altar) this.altar.children[1].material.color.setRGB(1.0 + Math.sin(t * 2) * 0.25, 0.4, 0.9);
    for (const b of this.breakables) b.crackMat?.color.offsetHSL(0, 0, 0);
  }
}
