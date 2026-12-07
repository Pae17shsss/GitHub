// Persistent skill effects that outlive a single action: Blade Domain swords, Severance space-cuts,
// mirror afterimages. Updated every frame by the game.
import * as THREE from 'three';
import { makeSword } from './models.js';
import { sfx } from '../engine/audio.js';

const PI = Math.PI;
const ADD = THREE.AdditiveBlending;

function spectral(obj, color, opacity = 0.85) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7), transparent: true, opacity, blending: ADD, depthWrite: false, toneMapped: false });
  obj.traverse((o) => { if (o.isMesh) { if (o.name === 'outline') o.visible = false; else o.material = mat; } });
  return mat;
}

export class SkillFX {
  constructor(game) {
    this.game = game;
    this.domain = null;
    this.cuts = [];
    this.ghosts = [];
  }

  // ---------------------------------------------------------------- Blade Domain
  startDomain(dur, mult, color) {
    this.endDomain(true);
    const g = this.game;
    const swords = [];
    for (let i = 0; i < 6; i++) {
      const s = makeSword({ len: 0.95, edge: color, edgeI: 3 });
      const mat = spectral(s, color, 0.8);
      s.scale.setScalar(1.15);
      g.scene.add(s);
      swords.push({ obj: s, mat, state: 'orbit', t: 0, target: null, from: new THREE.Vector3(), slot: i, hit: false });
    }
    this.domain = { swords, t: 0, dur, mult, color, tick: 0, ring: g.vfx.ring(g.player.pos, color, { r0: 0.4, r1: 4.2, dur: 0.6, width: 0.08 }) };
    sfx.skill('whirl');
  }
  endDomain(silent) {
    const D = this.domain; if (!D) return;
    for (const s of D.swords) {
      if (!silent) this.game.vfx.burst(s.obj.position, D.color, 8, 3, 0.4, 0.25, 0);
      this.game.scene.remove(s.obj); s.mat.dispose();
    }
    this.domain = null;
  }
  updateDomain(dt) {
    const D = this.domain; if (!D) return;
    const g = this.game, P = g.player;
    D.t += dt; D.tick -= dt;
    const spin = D.t * 2.4;
    const center = new THREE.Vector3(P.pos.x, 1.25 + P.pos.y, P.pos.z);
    // assign a strike every 0.3 s to the closest enemy in range that isn't already targeted
    if (D.tick <= 0) {
      D.tick = 0.3;
      const free = D.swords.find((s) => s.state === 'orbit');
      if (free) {
        let best = null, bd = 4.6;
        for (const e of g.enemies) {
          if (e.dead || e.state === 'spawn') continue;
          const d = e.pos.distanceTo(P.pos);
          if (d < bd && !D.swords.some((s) => s.target === e && s.state === 'strike')) { bd = d; best = e; }
        }
        if (best) { free.state = 'strike'; free.t = 0; free.target = best; free.hit = false; free.from.copy(free.obj.position); }
      }
    }
    for (const s of D.swords) {
      const a = spin + (s.slot / 6) * PI * 2;
      const home = new THREE.Vector3(center.x + Math.sin(a) * 1.55, center.y + Math.sin(D.t * 3 + s.slot) * 0.12, center.z + Math.cos(a) * 1.55);
      if (s.state === 'orbit') {
        s.obj.position.lerp(home, 1 - Math.exp(-dt * 14));
        s.obj.lookAt(home.x + Math.sin(a) * 3, home.y + 0.3, home.z + Math.cos(a) * 3);
      } else {
        s.t += dt / 0.32;
        const e = s.target;
        const tp = e ? new THREE.Vector3(e.pos.x, 0.95 * (e.rig.root.scale.y || 1) + (e.pos.y || 0), e.pos.z) : home;
        if (s.t < 0.5) { const k = s.t / 0.5; s.obj.position.lerpVectors(s.from, tp, k * k); s.obj.lookAt(tp); }
        else { const k = (s.t - 0.5) / 0.5; s.obj.position.lerpVectors(tp, home, k); }
        if (s.t >= 0.5 && !s.hit) {
          s.hit = true;
          if (e && !e.dead) {
            const dir = new THREE.Vector3(e.pos.x - P.pos.x, 0, e.pos.z - P.pos.z).normalize();
            g.damageEnemy(e, D.mult, { kind: 'skill', multiHit: true }, dir);
            g.vfx.slash({ pos: e.pos, yaw: Math.random() * PI * 2, roll: Math.random() - 0.5, y: tp.y, radius: 1.2, width: 0.3, arc: 1.4, color: D.color, dur: 0.2, sweep: 0.3 });
            sfx.hit(false, false);
          }
        }
        if (s.t >= 1) { s.state = 'orbit'; s.target = null; }
      }
      s.mat.opacity = 0.75 + Math.sin(D.t * 8 + s.slot) * 0.1;
    }
    if (Math.random() < 0.5) g.vfx.embers(center, D.color, 1, 1.4, 0.4, 0.2, 0.2);
    if (D.t >= D.dur || P.dead) this.endDomain(false);
  }

  // ---------------------------------------------------------------- Severance
  /** a line through space; enemies on it are cut when it shatters after `delay` */
  cut(from, dir, len, mult, color, delay = 0.45, opts = {}) {
    const g = this.game;
    const d = dir.clone().setY(0).normalize();
    const a = from.clone().setY(0);
    // stop the line at walls
    let L = 0; const step = 0.5;
    while (L < len && g.world.walkable(a.x + d.x * (L + step), a.z + d.z * (L + step), 0.05)) L += step;
    L = Math.max(L, 2);
    const b = a.clone().addScaledVector(d, L);
    const grp = new THREE.Group();
    const coreM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(3), transparent: true, blending: ADD, depthWrite: false, toneMapped: false });
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity: 0.7, blending: ADD, depthWrite: false, toneMapped: false });
    const voidM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, L), coreM);
    const halo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, L), glowM);
    const rift = new THREE.Mesh(new THREE.PlaneGeometry(L, 1), voidM); rift.rotation.y = PI / 2;
    grp.add(rift, halo, core);
    grp.position.set((a.x + b.x) / 2, 1.1, (a.z + b.z) / 2);
    grp.rotation.y = Math.atan2(d.x, d.z);
    core.scale.z = 0.01; halo.scale.z = 0.01;
    g.scene.add(grp);
    const marked = new Set();
    const act = { marked };
    g.markLine(act, a, b, 1.5);
    this.cuts.push({ grp, core, halo, rift, coreM, glowM, voidM, a, b, d, L, t: 0, delay, mult, color, marked, done: false, opts });
    sfx.glint();
  }
  updateCuts(dt) {
    const g = this.game;
    for (let i = this.cuts.length - 1; i >= 0; i--) {
      const c = this.cuts[i]; c.t += dt;
      // draw: line races out
      const k = Math.min(1, c.t / 0.08);
      c.core.scale.z = c.halo.scale.z = k;
      c.core.position.z = c.halo.position.z = -c.L / 2 * (1 - k);
      if (c.t >= c.delay && !c.done) {
        c.done = true;
        // the space shatters
        for (const e of c.marked) if (!e.dead) {
          g.damageEnemy(e, c.mult, { kind: 'skill', heavy: true, posture: 3 }, c.d);
          if (!e.dead && e.state !== 'groggy') { e.posture += e.maxPosture * 0.35; if (e.posture >= e.maxPosture) e.breakPosture(); }
          g.vfx.slash({ pos: e.pos, yaw: Math.atan2(c.d.x, c.d.z) + PI / 2, roll: 0, y: 1.0 * e.rig.root.scale.y, radius: 1.8 * e.rig.root.scale.y, width: 0.2, arc: 2.4, color: 0xffffff, dur: 0.3, sweep: 0.25 });
        }
        for (let s = 0; s <= c.L; s += 1.2) {
          const p = c.a.clone().addScaledVector(c.d, s).setY(1.1);
          g.vfx.burst(p, Math.random() < 0.5 ? 0xffffff : c.color, 5, 5, 0.5, 0.22, 3);
        }
        sfx.explosion(0.8); sfx.hit(true, true);
        g.shake(0.45, 0.3); g.hitStop(0.08); g.flash(0.3, '#ffffff');
        if (c.marked.size) g.slowMo(0.3, 0.3);
      }
      if (c.done) {
        const f = (c.t - c.delay) / 0.5;
        c.rift.scale.y = 0.2 + f * 2.2; c.voidM.opacity = Math.max(0, 0.75 * (1 - f));
        c.halo.scale.x = c.halo.scale.y = 1 + f * 8; c.glowM.opacity = Math.max(0, 0.7 * (1 - f));
        c.coreM.opacity = Math.max(0, 1 - f);
        if (f >= 1) { g.scene.remove(c.grp); c.grp.traverse((o) => o.geometry?.dispose()); c.coreM.dispose(); c.glowM.dispose(); c.voidM.dispose(); this.cuts.splice(i, 1); }
      }
    }
  }

  // ---------------------------------------------------------------- afterimages
  afterimage(color = 0xbfefff, dur = 0.45, drift = null) {
    const P = this.game.player;
    if (this.ghosts.length > 6) return;
    const ghost = P.rig.root.clone(true);
    const mat = spectral(ghost, color, 0.55);
    ghost.position.copy(P.rig.root.position); ghost.quaternion.copy(P.rig.root.quaternion);
    this.game.scene.add(ghost);
    this.ghosts.push({ obj: ghost, mat, t: 0, dur, drift });
  }
  /** mirror-image clone that strikes alongside a counter */
  mirrorStrike(enemy, mult) {
    const g = this.game, P = g.player;
    this.afterimage(0xe8f6ff, 0.5, new THREE.Vector3(enemy.pos.x - P.pos.x, 0, enemy.pos.z - P.pos.z).normalize().multiplyScalar(2.5));
    setTimeout(() => {
      if (enemy.dead) return;
      const dir = new THREE.Vector3(enemy.pos.x - P.pos.x, 0, enemy.pos.z - P.pos.z).normalize();
      g.damageEnemy(enemy, mult, { kind: 'skill' }, dir);
      g.vfx.slash({ pos: enemy.pos, yaw: Math.atan2(dir.x, dir.z) + PI, roll: 0.6, y: 1.1 * enemy.rig.root.scale.y, radius: 1.8, width: 0.4, arc: 2, color: 0xe8f6ff, dur: 0.25 });
      sfx.hit(true, false);
    }, 140);
  }
  updateGhosts(dt) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const gh = this.ghosts[i]; gh.t += dt;
      const f = gh.t / gh.dur;
      gh.mat.opacity = 0.55 * (1 - f);
      if (gh.drift) gh.obj.position.addScaledVector(gh.drift, dt / gh.dur);
      if (f >= 1) { this.game.scene.remove(gh.obj); gh.mat.dispose(); this.ghosts.splice(i, 1); }
    }
  }

  update(dt) { this.updateDomain(dt); this.updateCuts(dt); this.updateGhosts(dt); }
  clear() { this.endDomain(true); for (const c of this.cuts) this.game.scene.remove(c.grp); this.cuts.length = 0; }
}
