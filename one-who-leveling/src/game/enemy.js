// Enemies: mobs, mini boss, gatekeeper. Telegraphed attacks, posture/groggy, attack tokens.
import * as THREE from 'three';
import { ENEMIES } from './data.js';
import { buildGloomling, buildGrunt, buildHound, buildWarden, buildIgnar, buildDrowned, buildGhoul, buildWisp, buildBellringer, buildBride, animateHound, blankPose, locomotion, lerpPose, applyPose, blobShadow } from './models.js';
import { lerpAngle } from './player.js';
import { sfx } from '../engine/audio.js';

const PI = Math.PI;
const BUILD = { gloomling: buildGloomling, grunt: buildGrunt, hound: buildHound, warden: buildWarden, ignar: buildIgnar, drowned: buildDrowned, ghoul: buildGhoul, wisp: buildWisp, bellringer: buildBellringer, bride: buildBride };
const ease = (t) => t * t * (3 - 2 * t);
const BO = PI / 2;
// windup (W) and strike (S) poses per attack name
const POSES = {
  claw: { W: { spine: [-0.35, 0, 0], shL: [-2.5, 0, 0.4], shR: [-2.5, 0, -0.4], elL: [-0.6, 0, 0], elR: [-0.6, 0, 0], bodyY: 0.05 },
          S: { body: [0.35, 0, 0], spine: [0.55, 0, 0], shL: [-0.5, 0, 0.1], shR: [-0.5, 0, -0.1], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0], bodyY: -0.1, hipL: [-0.8, 0, 0], knL: [0.8, 0, 0] } },
  slash: { W: { spine: [0, -0.8, 0], shR: [-1.6, 0, -1.2], elR: [-0.6, 0, 0], wrR: [BO, 0, 0], shL: [-0.6, 0, 0.6], elL: [-1.2, 0, 0] },
           S: { body: [0.15, 0, 0], spine: [0.2, 0.9, 0], shR: [-0.6, 0, -1.2], elR: [-0.1, 0, 0], wrR: [BO, 0, 0], shL: [0.2, 0, 0.4], hipL: [-0.6, 0, 0], knL: [0.5, 0, 0], bodyY: -0.08 } },
  heavy: { W: { body: [-0.15, 0, 0], spine: [-0.4, 0, 0], shR: [-3.0, 0, -0.2], elR: [-0.5, 0, 0], wrR: [BO, 0, 0], shL: [-2.8, 0, 0.2], bodyY: 0.05 },
           S: { body: [0.4, 0, 0], spine: [0.6, 0, 0], shR: [-0.5, 0, 0], wrR: [BO + 0.3, 0, 0], shL: [-0.5, 0, 0], hipL: [-1.0, 0, 0], knL: [1.0, 0, 0], knR: [0.8, 0, 0], bodyY: -0.3 } },
  thrust: { W: { spine: [0, -0.7, 0], shR: [0.5, 0, -0.3], elR: [-1.7, 0, 0], wrR: [0.6, 0, 0], shL: [-1.0, 0, 0.5], hipL: [-0.6, 0, 0], knL: [0.8, 0, 0], bodyY: -0.15 },
            S: { body: [0.4, 0, 0], spine: [0.2, 0.2, 0], shR: [-1.57, 0, 0], elR: [0, 0, 0], wrR: [1.57, 0, 0], shL: [0.6, 0, 0.3], hipL: [-1.2, 0, 0], knL: [0.4, 0, 0], hipR: [0.7, 0, 0], bodyY: -0.2 } },
  sweep: { W: { spine: [0.1, -1.4, 0], shR: [-0.4, 0, -1.4], wrR: [BO, 0, 0], shL: [-0.2, 0, 1.2], hipL: [-0.5, 0, 0.2], hipR: [0.5, 0, -0.2], knL: [0.6, 0, 0], knR: [0.6, 0, 0], bodyY: -0.2 },
           S: { spine: [0.1, 1.4, 0], shR: [-0.4, 0, -1.4], wrR: [BO, 0, 0], shL: [-0.2, 0, 1.2], hipL: [-0.5, 0, 0.2], hipR: [0.5, 0, -0.2], knL: [0.6, 0, 0], knR: [0.6, 0, 0], bodyY: -0.2 } },
  stagger: { body: [-0.35, 0, 0.1], spine: [-0.4, 0.3, 0], neck: [-0.4, 0, 0], shR: [0.6, 0, -0.9], shL: [0.4, 0, 0.8], bodyY: -0.05 },
  groggy: { body: [0.5, 0, 0.05], spine: [0.6, 0, 0], neck: [0.5, 0, 0], shR: [0.2, 0, -0.2], elR: [-0.3, 0, 0], shL: [0.1, 0, 0.2], hipL: [-1.5, 0, 0], knL: [2.4, 0, 0], hipR: [-0.3, 0, 0], knR: [2.0, 0, 0], bodyY: -0.55 },
  hurt: { body: [-0.2, 0, 0], spine: [-0.35, 0.25, 0], neck: [-0.3, 0, 0], bodyY: 0 },
  roar: { body: [-0.2, 0, 0], spine: [-0.5, 0, 0], neck: [-0.6, 0, 0], shR: [-0.5, 0, -1.2], shL: [-0.5, 0, 1.2], elR: [-1.0, 0, 0], elL: [-1.0, 0, 0], bodyY: -0.1 },
  dead: { body: [-1.5, 0, 0.2], spine: [-0.2, 0, 0], shR: [-2.5, 0, -0.5], shL: [-2.5, 0, 0.5], bodyY: -0.75 },
};
POSES.double = POSES.slash; POSES.combo = POSES.slash; POSES.cleave = POSES.slash; POSES.pounce = POSES.claw;
POSES.slam = { W: { body: [-0.2, 0, 0], spine: [-0.45, 0, 0], shR: [-3.0, 0, 0.3], elR: [-0.3, 0, 0], wrR: [BO, 0, 0], shL: [-3.0, 0, -0.3], elL: [-0.3, 0, 0], bodyY: 0.1 },
               S: { body: [0.55, 0, 0], spine: [0.65, 0, 0], shR: [-0.7, 0, 0.35], wrR: [BO + 0.4, 0, 0], shL: [-0.7, 0, -0.35], hipL: [-1.2, 0, 0], knL: [1.3, 0, 0], hipR: [0.6, 0, 0], knR: [1.2, 0, 0], bodyY: -0.45 } };

// Day 6 attacks
POSES.grab = { W: { body: [-0.1, 0, 0], spine: [-0.3, 0, 0], shL: [-1.6, 0, 0.7], shR: [-1.6, 0, -0.7], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0], bodyY: 0.02 },
               S: { body: [0.45, 0, 0], spine: [0.5, 0, 0], shL: [-1.5, 0, 0.15], shR: [-1.5, 0, -0.15], elL: [-0.1, 0, 0], elR: [-0.1, 0, 0], hipL: [-1.0, 0, 0], knL: [0.9, 0, 0], bodyY: -0.15 } };
POSES.touch = POSES.claw; POSES.bolt = POSES.claw; POSES.toll = POSES.slam;
POSES.lament = { W: { body: [-0.25, 0, 0], spine: [-0.5, 0, 0], neck: [-0.5, 0, 0], shL: [-0.6, 0, 1.4], shR: [-0.6, 0, -1.4], elL: [-0.8, 0, 0], elR: [-0.8, 0, 0], bodyY: 0.1 },
                 S: { body: [0.1, 0, 0], spine: [0.2, 0, 0], neck: [-0.7, 0, 0], shL: [-0.3, 0, 2.2], shR: [-0.3, 0, -2.2], elL: [0, 0, 0], elR: [0, 0, 0], bodyY: 0.2 } };
POSES.volley = { W: { spine: [0, -0.5, 0], shR: [-2.4, 0, -0.6], elR: [-0.4, 0, 0], wrR: [BO, 0, 0], shL: [-1.4, 0, 0.8], elL: [-0.6, 0, 0] },
                 S: { body: [0.2, 0, 0], spine: [0.1, 0.6, 0], shR: [-1.4, 0, -0.2], wrR: [BO, 0, 0], shL: [-1.4, 0, 0.3], elL: [0, 0, 0] } };

export const ENEMY_POSES = POSES;
let uid = 0;
export class Enemy {
  constructor(game, type, pos, opts = {}) {
    const D = ENEMIES[type];
    this.game = game; this.type = type; this.D = D; this.id = ++uid;
    this.name = D.name; this.level = opts.level ?? D.level; this.boss = !!D.boss;
    const lvMul = 1 + (this.level - D.level) * 0.12;
    this.maxHp = Math.round(D.hp * lvMul); this.hp = this.maxHp;
    this.atk = D.atk * lvMul; this.def = D.def; this.radius = D.radius;
    this.maxPosture = D.posture; this.posture = 0; this.postureIdle = 0;
    this.speed = D.speed * (0.92 + Math.random() * 0.16);
    this.rig = BUILD[D.model]();
    this.obj = this.rig.root;
    this.shadow = blobShadow(this.radius * 1.4);
    this.pos = this.obj.position; this.pos.copy(pos);
    this.yaw = opts.yaw ?? Math.random() * PI * 2;
    game.scene.add(this.obj, this.shadow);
    this.state = opts.instant ? 'chase' : 'spawn'; this.t = 0; this.cool = 0.4 + Math.random() * 0.8;
    this.alerted = !!opts.alerted; this.phase = Math.random() * 6; this.time = 0;
    this.base = blankPose(); this.out = blankPose(); this.moveSpeed = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.dead = false; this.hasToken = false; this.phase2 = false;
    this.speedMul = 1; this.windupMul = 1; this.spawnT = opts.instant ? 1 : 0;
    this.knock = new THREE.Vector3();
    this.flashT = 0;
    if (!opts.instant) { this.pos.y = -2.2; game.vfx.ring(this.pos.clone().setY(0), 0x9a4dff, { r0: 0.2, r1: this.radius * 3, dur: 0.6 }); game.vfx.burst(this.pos.clone().setY(0.2), 0x7a3dff, 14, 3, 0.7, 0.3, -3); }
  }

  get alive() { return !this.dead; }

  update(dt) {
    const g = this.game, P = g.player;
    this.time += dt; this.t += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    if (this.launchCD > 0) this.launchCD -= dt;
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz), toYaw = Math.atan2(dx, dz);
    let move = 0;

    // knockback decay
    if (this.knock.lengthSq() > 0.001) {
      g.world.move(this.pos, this.knock.x * dt, this.knock.z * dt, this.radius);
      this.knock.multiplyScalar(Math.max(0, 1 - dt * 8));
    }
    // posture regen
    this.postureIdle += dt;
    if (this.postureIdle > 2.2 && this.state !== 'groggy') this.posture = Math.max(0, this.posture - this.maxPosture * 0.06 * dt);
    // Frost Nova: frozen solid, no AI, no animation
    if (this.frozenT > 0 && !this.dead) {
      this.frozenT -= dt;
      if (this.ice) { this.ice.position.set(this.pos.x, this.pos.y + 0.9 * this.rig.root.userData.s0, this.pos.z); this.ice.material.opacity = 0.55 + Math.sin(this.time * 6) * 0.05; }
      if (this.frozenT <= 0) this.thaw();
      return true;
    }

    switch (this.state) {
      case 'spawn': {
        this.pos.y = Math.min(0, -2.2 + this.t * 3.2);
        if (this.t > 0.75) { this.pos.y = 0; this.setState('chase'); }
        break;
      }
      case 'idle':
      case 'chase': {
        if (!this.alerted) {
          if (dist < this.D.aggro) this.alert(); else break;
        }
        if (P.dead) { break; }
        if (P.stealthT > 0) { // Shadow Veil: lost track of the player
          this.yaw += Math.sin(this.time * 1.3 + this.strafeDir) * dt * 1.2;
          this.cool = Math.max(this.cool, 0.5);
          break;
        }
        this.cool -= dt;
        this.yaw = lerpAngle(this.yaw, toYaw, 1 - Math.exp(-dt * (this.boss ? 5 : 8)));
        const atk = this.cool <= 0 ? this.pickAttack(dist) : null;
        if (atk && (this.boss || g.requestToken(this))) { this.startWindup(atk, 0); break; }
        const want = this.D.ranged ? this.D.ranged.keep : this.boss ? 2.2 : (g.tokenFree() ? 1.2 : 3.2);
        if (this.D.ranged && dist < want - 2.5) { // kite: drift away from the player
          const ay = toYaw + PI + Math.sin(this.time * 0.9 + this.id) * 0.8;
          move = this.speed * 0.75;
          g.world.move(this.pos, Math.sin(ay) * move * dt, Math.cos(ay) * move * dt, this.radius);
        } else if (dist > want + this.radius) {
          move = this.speed * this.speedMul;
          g.world.move(this.pos, Math.sin(this.yaw) * move * dt, Math.cos(this.yaw) * move * dt, this.radius);
        } else if (!this.boss && !this.hasToken) { // circle around player while waiting for a token
          const sy = toYaw + PI / 2 * this.strafeDir;
          move = this.speed * 0.4;
          g.world.move(this.pos, Math.sin(sy) * move * dt, Math.cos(sy) * move * dt, this.radius);
          if (Math.random() < dt * 0.4) this.strafeDir *= -1;
        }
        break;
      }
      case 'windup': {
        const a = this.atk_, W = this.windup;
        if (this.t < W - 0.28) this.yaw = lerpAngle(this.yaw, toYaw, 1 - Math.exp(-dt * (this.boss ? 7 : 10)));
        if (this.tele) {
          this.tele.obj.position.set(this.pos.x, 0.05, this.pos.z);
          this.tele.obj.rotation.y = this.yaw;
          this.tele.fill = Math.min(1, this.t / W);
        }
        if (!a.red && !this.glinted && this.t >= W - 0.24) { this.glinted = true; this.glint(); }
        if (this.t >= W) this.setState('attack');
        break;
      }
      case 'attack': {
        const a = this.atk_;
        if (a.lunge && this.t < 0.13 && !a.aoe) {
          const reach = Math.max(0, dist - this.radius - 0.9);
          const sp = Math.min(a.lunge, reach) / 0.13;
          g.world.move(this.pos, Math.sin(this.yaw) * sp * dt, Math.cos(this.yaw) * sp * dt, this.radius);
        }
        if (!this.struck && this.t >= 0.1) { this.struck = true; this.strike(a); }
        if (this.t >= 0.24) {
          this.comboLeft--;
          if (this.comboLeft > 0 && this.state === 'attack') this.startWindup(a, this.comboIdx + 1, a.comboGap * this.windupMul);
          else if (this.state === 'attack') this.setState('recover');
        }
        break;
      }
      case 'recover': {
        if (this.t >= this.atk_.recover * (this.phase2 ? 0.75 : 1)) {
          this.releaseToken();
          this.cool = this.boss ? 0.25 + Math.random() * 0.5 : 0.5 + Math.random() * 1.0;
          this.setState('chase');
        }
        break;
      }
      case 'stagger': if (this.t >= (this.boss ? 0.9 : 0.7)) this.setState(this.posture >= this.maxPosture ? 'groggy' : 'chase'); break;
      case 'air': { // launched: juggle physics
        this.vy -= 24 * dt; this.pos.y += this.vy * dt;
        if (this.pos.y <= 0 && this.vy < 0) {
          this.pos.y = 0; this.setState('down');
          g.vfx.burst(this.pos.clone().setY(0.2), 0x8a8aa0, 10, 4, 0.4, 0.3, 10); g.shake(0.1, 0.1); sfx.hit(true, false);
        }
        break;
      }
      case 'down': this.juggle = 0; this.launchCD = 3.5; if (this.t >= 0.75) this.setState('chase'); break;
      case 'hurt': if (this.t >= 0.3) this.setState('chase'); break;
      case 'groggy': {
        if (Math.random() < dt * 8) g.vfx.embers(this.pos.clone().setY(this.radius * 2.2), 0xffd84a, 1, 0.3, 0.6, 0.18, 0.5);
        if (this.t >= (this.boss ? 3.2 : 2.6)) { this.posture = 0; this.setState('chase'); this.cool = 0.2; }
        break;
      }
      case 'transition': {
        const tc = this.type === 'bride' ? 0xb8a0ff : 0xff3a20;
        if (this.t > 0.4 && !this.roared) { this.roared = true; sfx.roar(); g.shake(0.8, 1.2); g.vfx.ring(this.pos, tc, { r0: 1, r1: 14, dur: 1.0, width: 0.1 }); g.vfx.flashLight(this.pos, tc, 60, 1.2, 25); }
        if (Math.random() < 0.9) g.vfx.embers(this.pos, this.type === 'bride' ? 0x5fffe0 : 0xff5a20, 3, 2.5, 4, 0.4, 1);
        if (this.t >= 2.4) { this.setState('chase'); this.cool = 0.1; }
        break;
      }
      case 'dead': {
        if (this.pos.y > 0 && this.t < 0.6) this.pos.y = Math.max(0, this.pos.y - dt * 12);
        else this.pos.y -= dt * (this.t > 0.6 ? 1.6 : 0);
        if (this.t > 1.6) { this.remove(); return false; }
        break;
      }
    }

    // separation from other enemies & player
    if (!this.dead && this.state !== 'spawn') g.separate(this);

    // animation
    this.moveSpeed += ((move / 6) - this.moveSpeed) * (1 - Math.exp(-dt * 10));
    this.phase += dt * (3 + this.moveSpeed * 10);
    this.animate(dt);
    this.obj.rotation.y = this.yaw + (this.spin || 0);
    this.shadow.position.set(this.pos.x, 0.02, this.pos.z);
    this.shadow.visible = this.pos.y > -1;
    // hit squash
    const sq = this.flashT > 0 ? 1 + Math.sin(this.flashT * 40) * 0.05 : 1;
    this.obj.scale.setScalar(this.rig.root.userData.s0 * sq);

    // boss extras
    if (this.type === 'ignar' && this.phase2 && Math.random() < dt * 14) g.vfx.embers(this.pos, 0xff4a1a, 1, 1.6, 2.5, 0.35, 0.8);
    if (this.type === 'bride' && Math.random() < dt * (this.phase2 ? 14 : 5)) g.vfx.embers(this.pos.clone().setY(0.2), this.phase2 ? 0x5fffe0 : 0xc8b0ff, 1, 1.4, 1.8, 0.3, 0.6);
    if (this.type === 'wisp' && !this.dead && Math.random() < dt * 6) g.vfx.embers(this.pos.clone().setY(this.pos.y + 0.9), 0x5fffe0, 1, 0.3, 0.8, 0.18, 0.6);
    return true;
  }

  animate(dt) {
    const r = this.rig;
    if (r.root.userData.s0 === undefined) r.root.userData.s0 = r.root.scale.x;
    if (r.float) { // wisps: bob, lean into attacks, flare on windup
      const ex = r.extras, t = this.time;
      let y = 1.25 + Math.sin(t * 2.4 + this.id) * 0.12, lean = this.moveSpeed * 0.35, flare = 1;
      if (this.state === 'windup') { flare = 1 + Math.min(1, this.t / this.windup) * 0.6; lean = -0.3; }
      else if (this.state === 'attack') { lean = 0.5; flare = 1.5; }
      else if (this.state === 'groggy') { y = 0.55; lean = 0.6; flare = 0.6; }
      else if (this.state === 'dead') { y = 1.25 - Math.min(1, this.t) * 0.9; flare = Math.max(0.05, 1 - this.t); }
      else if (this.state === 'hurt' || this.state === 'stagger') lean = -0.5;
      r.body.position.y = y; r.body.rotation.x = lean;
      ex.core.scale.setScalar(flare * (1 + Math.sin(t * 9) * 0.06)); ex.halo.scale.setScalar(flare * (1 + Math.sin(t * 5) * 0.1));
      ex.veil.rotation.y = Math.sin(t * 1.5) * 0.2;
      return;
    }
    if (r.quad) {
      let action = null;
      if (this.state === 'windup') action = { name: 'windup', t: this.t / this.windup };
      else if (this.state === 'attack') action = { name: 'attack', t: this.t / 0.24 };
      else if (this.state === 'hurt' || this.state === 'stagger' || this.state === 'air' || this.state === 'down') action = { name: 'hurt', t: this.t };
      else if (this.state === 'groggy') action = { name: 'groggy', t: this.t };
      animateHound(r, this.phase, this.moveSpeed, this.time, action);
      if (this.state === 'dead') { r.body.rotation.z = Math.min(1.5, this.t * 4); }
      return;
    }
    locomotion(this.base, this.phase, this.moveSpeed, this.time, r.extras.style || {});
    let pose = this.base;
    const set = this.atk_ ? POSES[this.atk_.name] : null;
    const mirror = this.comboIdx % 2 === 1;
    const W = set && (mirror ? set.S : set.W), S = set && (mirror ? set.W : set.S);
    const fillP = (p) => { const o = { bodyY: p.bodyY ?? this.base.bodyY }; for (const k in this.base) if (k !== 'bodyY') o[k] = p[k] || this.base[k]; return o; };
    this.spin = 0;
    switch (this.state) {
      case 'windup': pose = lerpPose(this.base, fillP(W), ease(Math.min(1, this.t / Math.max(0.15, this.windup * 0.7))), this.out); break;
      case 'attack': pose = lerpPose(fillP(W), fillP(S), ease(Math.min(1, this.t / 0.1)), this.out);
        if (this.atk_.name === 'sweep' || (this.atk_.aoe && this.atk_.name !== 'slam')) this.spin = Math.min(1, this.t / 0.2) * PI * 2;
        break;
      case 'recover': pose = lerpPose(fillP(S), this.base, ease(Math.min(1, this.t / this.atk_.recover)), this.out); break;
      case 'air': pose = lerpPose(this.base, fillP(POSES.stagger), 1, this.out); this.spin = 0; r.body.rotation.x = 0; break;
      case 'down': pose = lerpPose(fillP(POSES.dead), this.base, ease(Math.min(1, this.t / 0.75)), this.out); break;
      case 'stagger': case 'hurt': pose = lerpPose(fillP(POSES[this.state === 'hurt' ? 'hurt' : 'stagger']), this.base, ease(Math.min(1, this.t / 0.6)), this.out); break;
      case 'groggy': pose = lerpPose(this.base, fillP(POSES.groggy), ease(Math.min(1, this.t / 0.25)), this.out); break;
      case 'transition': pose = lerpPose(this.base, fillP(POSES.roar), ease(Math.min(1, this.t / 0.4)), this.out); break;
      case 'dead': pose = lerpPose(this.base, fillP(POSES.dead), ease(Math.min(1, this.t / 0.5)), this.out); break;
    }
    applyPose(r, pose);
    if (r.extras.coat) r.extras.coat.rotation.x = 0.1 + this.moveSpeed * 0.5 + Math.sin(this.time * 3) * 0.05;
  }

  alert() {
    if (this.alerted) return;
    this.alerted = true;
    this.game.onEnemyAlert(this);
  }
  setState(s) {
    this.state = s; this.t = 0;
    if (s !== 'windup' && s !== 'attack' && this.tele) { this.tele.alive = false; this.tele = null; }
  }

  pickAttack(dist) {
    const list = this.D.attacks.filter((a) => {
      return dist <= this.reach(a);
    });
    if (!list.length) return null;
    const special = list.filter((a) => a.chance && Math.random() < a.chance * (this.phase2 ? 1.5 : 1));
    if (special.length) return special[0];
    const normal = list.filter((a) => !a.chance);
    return normal.length ? normal[Math.floor(Math.random() * normal.length)] : null;
  }

  reach(a) { return a.aoe ? a.range * 0.8 : a.range * 0.85 + this.radius + (a.lunge || 0) * 0.7; }

  startWindup(a, comboIdx, windup) {
    this.atk_ = a; this.comboIdx = comboIdx;
    if (comboIdx === 0) this.comboLeft = a.combo || 1;
    this.windup = (windup ?? a.windup) * this.windupMul;
    this.glinted = false; this.struck = false;
    this.setState('windup');
    const g = this.game;
    const showTele = a.red || this.boss || this.type === 'grunt';
    if (showTele) {
      const range = a.aoe ? a.range : a.range + this.radius + (a.lunge || 0) * 0.7;
      this.tele = g.vfx.telegraph(this.pos, this.yaw, range, a.aoe ? PI * 2 : a.arc, a.red ? 0xff2a3a : 0xffb02a);
      if (!a.red) this.tele.obj.material.uniforms.opacity.value = 0.45;
    }
    if (a.red) { sfx.danger(); g.ui.dangerMark(this); } else sfx.enemyWindup(this.boss);
  }
  glint() {
    const g = this.game;
    const tip = this.rig.extras?.sword ? new THREE.Vector3(0, 0, 0.8).applyMatrix4(this.rig.extras.sword.matrixWorld) : this.pos.clone().setY(1.4 * this.rig.root.scale.y);
    g.vfx.burst(tip, 0xffe9a0, 6, 1.5, 0.25, 0.9, 0);
    g.vfx.ring(tip, 0xffe9a0, { r0: 0.1, r1: 1.2, dur: 0.22, width: 0.4, y: tip.y });
    sfx.glint();
  }

  strike(a) {
    const g = this.game, P = g.player;
    if (this.tele) { this.tele.alive = false; this.tele = null; }
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dist = Math.hypot(dx, dz);
    if (a.shot) { // ranged: spirit bolts (parryable unless red)
      const n = a.shot.n || 1, spread = a.shot.spread || 0;
      for (let i = 0; i < n; i++) {
        const yaw = this.yaw + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
        g.spawnEnemyShot(this, a, yaw);
      }
      sfx.swing(0.6);
      return;
    }
    let hit = false;
    if (a.aoe) hit = dist <= a.range + P.radius && P.pos.y < 1.0; // shockwaves can be jumped over
    else {
      const ang = Math.abs(((Math.atan2(dx, dz) - this.yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI);
      hit = dist <= a.range + this.radius + P.radius && ang <= a.arc / 2 + 0.2;
    }
    if (a.aoe) {
      g.vfx.ring(this.pos, a.red ? 0xff3a2a : 0xffb02a, { r0: 0.5, r1: a.range, dur: 0.35, width: 0.3 });
      g.vfx.burst(this.pos.clone().setY(0.3), 0xffa060, 24, 9, 0.5, 0.3, 10, 0.4);
      g.shake(0.35, 0.25); sfx.explosion(0.6);
    } else {
      const col = a.red ? 0xff3344 : (this.type === 'ignar' ? 0xff5030 : 0xffd9a0);
      g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: this.comboIdx % 2 ? 0.4 : -0.3, dir: this.comboIdx % 2 ? 1 : -1, y: 0.7 * this.rig.root.scale.y, radius: a.range + this.radius * 0.5, width: Math.min(1.2, a.range * 0.35), arc: Math.min(3, a.arc + 0.4), color: col, dur: 0.25 });
      sfx.swing(this.boss ? 1.5 : 0.8);
    }
    if (this.type === 'ignar' && this.phase2 && a.name === 'slam') g.spawnFireWave(this.pos.clone(), 16, 1.7, this);
    if (this.D.phase2?.tideWave && this.phase2 && (a.name === 'lament' || (a.name === 'combo' && this.comboLeft <= 1))) g.spawnFireWave(this.pos.clone(), 15, 1.9, this, 'tide');
    if (a.name === 'toll') { g.vfx.ring(this.pos, 0x5fffe0, { r0: 1, r1: a.range + 2, dur: 0.6, width: 0.08, opacity: 0.6 }); }
    if (!hit) return;
    const lvF = Math.min(1.35, Math.max(0.75, 1 + (this.level - P.stats.level) * 0.04));
    const raw = this.atk * a.mult * lvF * (100 / (100 + P.def)) * (0.9 + Math.random() * 0.2);
    P.receive(this, a, raw);
  }

  onParried(a) {
    const g = this.game;
    if (this.tele) { this.tele.alive = false; this.tele = null; }
    this.postureIdle = 0;
    if (this.boss) this.posture += this.maxPosture * 0.17 * (a.posture || 1);
    else this.posture = this.maxPosture;
    this.comboLeft = 0;
    this.releaseToken();
    const back = new THREE.Vector3(this.pos.x - g.player.pos.x, 0, this.pos.z - g.player.pos.z).normalize();
    this.knock.copy(back).multiplyScalar(this.boss ? 3 : 7);
    if (this.posture >= this.maxPosture) this.breakPosture(); else this.setState('stagger');
  }
  breakPosture() {
    const g = this.game;
    this.posture = this.maxPosture;
    this.setState('groggy');
    this.releaseToken();
    g.onEnemyBroken(this);
  }

  launch(v) {
    if (this.boss || this.dead || this.state === 'spawn' || this.state === 'transition') return;
    if (this.launchCD > 0) return; // just landed: can't be relaunched right away
    this.juggle = 0;
    this.releaseToken();
    if (this.tele) { this.tele.alive = false; this.tele = null; }
    this.setState('air'); this.vy = v; this.pos.y = Math.max(this.pos.y, 0.05);
  }

  freeze(t) {
    if (this.dead || this.state === 'spawn' || this.state === 'transition') return;
    this.releaseToken();
    if (this.state === 'windup' || this.state === 'attack') this.setState('chase');
    this.cool = Math.max(this.cool, 0.6);
    this.frozenT = Math.max(this.frozenT || 0, t);
    if (!this.ice) {
      const s0 = this.rig.root.userData.s0 || 1;
      const geo = new THREE.IcosahedronGeometry(1, 0);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe8ff).multiplyScalar(1.2), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
      this.ice = new THREE.Mesh(geo, mat);
      this.ice.scale.set(this.radius * 1.5 + 0.25, 1.05 * s0, this.radius * 1.5 + 0.25);
      this.ice.rotation.y = Math.random() * 3;
      this.game.scene.add(this.ice);
    }
  }
  thaw() {
    this.frozenT = 0;
    if (this.ice) {
      this.game.vfx.burst(this.ice.position, 0x9fe8ff, 14, 4, 0.4, 0.25, 6);
      this.game.scene.remove(this.ice); this.ice.geometry.dispose(); this.ice.material.dispose(); this.ice = null;
    }
  }
  takeDamage(dmg, info = {}) {
    if (this.dead || this.state === 'spawn' || this.state === 'transition') return 0;
    this.hp -= dmg; this.flashT = 0.15; this.postureIdle = 0;
    this.alert();
    if (this.state !== 'groggy') {
      this.posture += dmg * (this.boss ? 0.045 : 0.25) * (info.heavy ? 1.6 : 1);
      if (this.posture >= this.maxPosture) { this.breakPosture(); }
    }
    if (this.hp <= 0) { this.die(); return dmg; }
    // phase 2 (Ignar)
    if (this.D.phase2 && !this.phase2 && this.hp / this.maxHp <= this.D.phase2.at) {
      this.phase2 = true; this.speedMul = this.D.phase2.speedMul; this.windupMul = this.D.phase2.windupMul; this.posture = 0;
      this.releaseToken(); this.setState('transition'); this.roared = false;
      this.rig.extras.visor?.material.color.setRGB(6, 1.2, 0.4);
      this.rig.extras.core?.material.color.setRGB(6, 2, 0.6);
      this.game.onBossPhase2(this);
      if (this.D.phase2.summon) setTimeout(() => { if (!this.dead) this.game.summonAdds?.(this, this.D.phase2.summon, 3); }, 1600);
      return dmg;
    }
    // mobs flinch (not out of red/super-armored attacks)
    if (this.state === 'air' || this.state === 'down') return dmg;
    const armored = this.boss || (this.atk_ && this.atk_.red && (this.state === 'windup' || this.state === 'attack'));
    if (!armored && this.state !== 'groggy') {
      this.releaseToken();
      this.setState('hurt');
      const back = new THREE.Vector3(this.pos.x - this.game.player.pos.x, 0, this.pos.z - this.game.player.pos.z).normalize();
      this.knock.copy(back).multiplyScalar(info.heavy ? 7 : 2.2);
    }
    return dmg;
  }

  die() {
    this.dead = true; this.hp = 0;
    if (this.ice) this.thaw();
    this.releaseToken();
    this.setState('dead');
    const g = this.game;
    sfx.enemyDie();
    g.vfx.burst(this.pos.clone().setY(0.8 * this.rig.root.scale.y), 0x7a3dff, this.boss ? 80 : 18, this.boss ? 9 : 4, 0.9, 0.35, -1.5);
    g.vfx.burst(this.pos.clone().setY(0.8), 0x57c7ff, this.boss ? 30 : 6, 3, 1.2, 0.2, -3);
    g.onEnemyKilled(this);
  }
  releaseToken() { if (this.hasToken) { this.hasToken = false; this.game.releaseToken(this); } }
  remove() { if (this.ice) this.thaw(); this.game.scene.remove(this.obj, this.shadow); }
}
