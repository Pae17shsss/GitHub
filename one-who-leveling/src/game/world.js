// Floor 1 — Hall of Gloom. Rooms, walls, gates, secret wall, decor, lights, collision.
import * as THREE from 'three';
import { toon, glow, outline, floorTexture, wallTexture, getQuality } from '../engine/renderer.js';
import { sfx } from '../engine/audio.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WALL_H = 4.6, WALL_H_DEF = 4.6, WALL_T = 1.2;

// x0,x1,z0,z1 ; doors: side + center + width
const ROOMS = {
  entrance: { x0: -9, x1: 9, z0: 0, z1: 18, doors: [{ s: 'n', c: 0, w: 6 }] },
  c1:       { x0: -3, x1: 3, z0: 17, z1: 31, corridor: true },
  hall:     { x0: -22, x1: 22, z0: 30, z1: 68, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 6 }, { s: 'w', c: 49, w: 5 }] },
  secretC:  { x0: -25, x1: -21, z0: 46.5, z1: 51.5, corridor: true, axis: 'x', locked: true },
  secret:   { x0: -36, x1: -24, z0: 42, z1: 56, doors: [{ s: 'e', c: 49, w: 5 }], locked: true },
  c2:       { x0: -3, x1: 3, z0: 67, z1: 80, corridor: true },
  pit:      { x0: -14, x1: 14, z0: 79, z1: 103, doors: [{ s: 's', c: 0, w: 6 }, { s: 'n', c: 0, w: 7 }] },
  c3:       { x0: -3.5, x1: 3.5, z0: 102, z1: 113, corridor: true },
  arena:    { x0: -20, x1: 20, z0: 112, z1: 152, doors: [{ s: 's', c: 0, w: 7 }] },
};

// Each area has its own palette & mood. 'gate' is OUTSIDE the tower (sunset courtyard).
export const ZONES = {
  gate:   { name: 'Gerbang Menara', bg: 0x2a1c34, fog: 0x7a4e62, fogD: 0.008, sky: 0xffc2a0, ground: 0x3a2836, hemiI: 1.7, sun: 0xffa868, sunI: 2.4, pl: 0xffd2a8, plI: 3, exp: 1.25, ember: 0xffb070, floor: 0xe2c2a2, wall: 0xc9a68e, outdoor: 1, pitch: 0.22 },
  hall:   { name: 'Hall of Gloom', bg: 0x05070e, fog: 0x0a0e1e, fogD: 0.02, sky: 0x8a9ad0, ground: 0x1a1828, hemiI: 1.9, sun: 0xb8cbff, sunI: 1.9, pl: 0x8fd0ff, plI: 10, exp: 1.3, ember: 0x57c7ff, floor: 0xffffff, wall: 0xb9c2d8, outdoor: 0 },
  secret: { name: 'Makam Sumpah', bg: 0x0c0512, fog: 0x2a0f30, fogD: 0.03, sky: 0xd49aff, ground: 0x1a0a20, hemiI: 1.6, sun: 0xff9ae0, sunI: 1.3, pl: 0xff8ae0, plI: 9, exp: 1.3, ember: 0xff7dd8, floor: 0xd9b2ea, wall: 0xc4a2d6, outdoor: 0 },
  pit:    { name: 'Chain Pit', bg: 0x0c0804, fog: 0x2e1e0a, fogD: 0.026, sky: 0xe6b678, ground: 0x1c1208, hemiI: 1.6, sun: 0xffc080, sunI: 1.5, pl: 0xffc890, plI: 8, exp: 1.3, ember: 0xffa024, floor: 0xd9b48a, wall: 0xc9a07a, outdoor: 0 },
  arena:  { name: 'Takhta Gatekeeper', bg: 0x0b0205, fog: 0x2c0609, fogD: 0.018, sky: 0xff8a7a, ground: 0x2a0a10, hemiI: 2.1, sun: 0xffa080, sunI: 1.8, pl: 0xffb0a0, plI: 9, exp: 1.35, ember: 0xff4a20, floor: 0xe0a8a8, wall: 0xc89090, outdoor: 0, pitch: 0.5 },
  // Trial of Echoes: the arena replayed as a cold, mirrored memory (teal + violet)
  echo:   { name: 'Trial of Echoes', bg: 0x06121c, fog: 0x12384a, fogD: 0.014, sky: 0xb8f4ff, ground: 0x2a1640, hemiI: 2.7, sun: 0xd4bcff, sunI: 2.3, pl: 0xb8f8ff, plI: 11, exp: 1.45, ember: 0x9ff0ff, floor: 0xa8d8e0, wall: 0x9aa6c8, outdoor: 0, pitch: 0.5 },
};
const ROOM_ZONE = { entrance: 'gate', c1: 'hall', hall: 'hall', secretC: 'secret', secret: 'secret', c2: 'pit', pit: 'pit', c3: 'arena', arena: 'arena' };
const ROOM_WALL_H = { entrance: 1.1 };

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
    if (room === 'secret' || room === 'secretC') { m.userData.secret = true; cap.userData.secret = true; }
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
    for (const k of ['secret', 'secretC', 'entrance', 'hall', 'c1', 'pit', 'c2', 'arena', 'c3']) if (!ROOMS[k].locked || k.startsWith('secret')) {
      const R = ROOMS[k]; if (p.x >= R.x0 && p.x <= R.x1 && p.z >= R.z0 && p.z <= R.z1) return ROOM_ZONE[k];
    }
    return this.zone;
  }
  makeSky() {
    // sunset sky dome with the Abyssal Spire silhouette (visible only outside)
    const m = new THREE.ShaderMaterial({
      uniforms: { opacity: { value: 1 }, time: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec3 vDir; uniform float opacity; uniform float time;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          float y = vDir.y;
          vec3 top = vec3(0.035, 0.03, 0.12), mid = vec3(0.34, 0.09, 0.26), hor = vec3(0.85, 0.32, 0.12);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.32, y)); c = mix(c, top, smoothstep(0.3, 0.95, y));
          // sun glow (low, to the west)
          vec3 sunDir = normalize(vec3(-0.75, 0.08, 0.35)); float sd = max(dot(vDir, sunDir), 0.0);
          c += vec3(1.0, 0.5, 0.18) * pow(sd, 40.0) * 1.4 + vec3(0.9, 0.3, 0.15) * pow(sd, 6.0) * 0.3;
          // stars
          vec2 g = floor(vec2(atan(vDir.x, vDir.z) * 120.0, y * 120.0));
          float st = step(0.996, hash(g)) * smoothstep(0.45, 0.85, y) * (0.6 + 0.4 * sin(time * 2.0 + hash(g) * 30.0));
          c += vec3(st);
          // clouds bands
          float cl = sin(atan(vDir.x, vDir.z) * 7.0 + y * 20.0) * 0.5 + 0.5;
          c = mix(c, vec3(0.26, 0.08, 0.2), cl * smoothstep(0.05, 0.16, y) * (1.0 - smoothstep(0.2, 0.42, y)) * 0.45);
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
  updateAtmosphere(dt, playerPos, renderer, force) {
    if (!force) { const z = this.zoneOverride || this.zoneAt(playerPos); if (z !== this.zone) { this.zone = z; this.game.onZoneChange?.(z); } }
    const T = ZONES[force || this.zone], A = this.atmo, k = force ? 1 : 1 - Math.exp(-dt * 2.2);
    const lc = (key) => { A.cur[key] = A.cur[key] || new THREE.Color(A[key]); A.cur[key].lerp(new THREE.Color(T[key]), k); return A.cur[key]; };
    const ln = (key) => (A[key] += (T[key] - A[key]) * k);
    const sc = this.scene;
    sc.background.copy(lc('bg')); sc.fog.color.copy(lc('fog')); sc.fog.density = ln('fogD');
    this.hemi.color.copy(lc('sky')); this.hemi.groundColor.copy(lc('ground')); this.hemi.intensity = ln('hemiI');
    this.moon.color.copy(lc('sun')); this.moon.intensity = ln('sunI');
    this.playerLight.color.copy(lc('pl')); this.playerLight.intensity = ln('plI');
    if (renderer) renderer.toneMappingExposure = ln('exp');
    const o = ln('outdoor');
    this.sky.material.uniforms.opacity.value = o; this.sky.visible = o > 0.01;
    this.sky.material.uniforms.time.value += dt;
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
    if (this.facadeRune) this.facadeRune.rotation.z += dt * 0.15;
    if (this.altar) this.altar.children[1].material.color.setRGB(1.0 + Math.sin(t * 2) * 0.25, 0.4, 0.9);
    for (const b of this.breakables) b.crackMat.color.offsetHSL(0, 0, 0);
  }
}
