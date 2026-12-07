// Game director: loop, camera, combat resolution, loot, waves, story beats, save.
import * as THREE from 'three';
import { createRenderer, glow, toon } from '../engine/renderer.js';
import { sfx, setMusicMode, startMusic } from '../engine/audio.js';
import { Input } from '../engine/input.js';
import { VFX } from './vfx.js';
import { World, ZONES } from './world.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { UI } from './ui.js';
import { ITEMS, RARITY, SKILLS, ENEMIES } from './data.js';
import { Cutscene } from './cutscene.js';
import { NPC } from './npc.js';
import { buildDorr, buildSeyra } from './models.js';
import { introPages, wardenPages, ignarPages, altarPages, ignarDefeatPages, npcTalk } from './story.js';

const PI = Math.PI;
const SAVE_KEY = 'owl-save-v1';
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor(container, quality) {
    const R = createRenderer(container, quality);
    this.R = R; this.scene = R.scene; this.camera = R.camera;
    this.input = new Input();
    this.vfx = new VFX(this.scene, this.camera);
    this.world = new World(this);
    this.player = new Player(this);
    this.ui = new UI(this);
    this.enemies = []; this.projectiles = []; this.loot = []; this.fireWaves = [];
    this.tokens = 0; this.maxTokens = 2;
    this.timeScale = 1; this.slowT = 0; this.stopT = 0;
    this.cam = { yaw: PI, pitch: 0.52, dist: 6.6, target: new THREE.Vector3(), pos: new THREE.Vector3(), shakeA: 0, shakeT: 0, idle: 0 };
    this.paused = true; this.running = false;
    this.flags = {}; this.stage = 'intro';
    this.stats = { time: 0, kills: 0, perfectParries: 0, maxParryStreak: 0, damageTaken: 0, maxCombo: 0, skillsUsed: 0, deaths: 0, potionsUsed: 0 };
    this.bossTarget = null;
    this.waves = null;
    this.checkpoint = new THREE.Vector3(0, 0, 7);
    this.player.pos.set(0, 0, 7);
    this.clock = new THREE.Clock();
    this.cutscene = new Cutscene(this);
    this.spawnNPCs();
    this.makeTargetRing();
    this.talkBtn = document.querySelector('.act.talk');
    this.precompile();
  }

  precompile() {
    // build one of each model once so the first real spawn doesn't hitch on shader compilation
    const tmp = Object.keys(ENEMIES).map((k) => new Enemy(this, k, new THREE.Vector3(0, -50, 0), { instant: true }));
    this.vfx.slash({ pos: new THREE.Vector3(0, -50, 0), yaw: 0 }); this.vfx.ring(new THREE.Vector3(0, -50, 0), 0xffffff);
    this.R.renderer.compile(this.scene, this.camera);
    tmp.forEach((e) => e.remove());
  }

  spawnNPCs() {
    // Paman Dorr dozes on a crate by the path; Seyra waits for her late party near the arch
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), toon(0x6a4a30));
    crate.position.set(-5.35, 0.275, 8.5); this.world.root.add(crate);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.75), toon(0x4a3220)); lid.position.set(-5.35, 0.56, 8.5); this.world.root.add(lid);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.3), toon(0x3a3e48)); anvil.position.set(-6.4, 0.18, 9.6); anvil.rotation.y = 0.4; this.world.root.add(anvil);
    this.world.circles.push({ x: -5.35, z: 8.5, r: 0.7 }, { x: -6.4, z: 9.6, r: 0.4 }, { x: 5.4, z: 11, r: 0.45 });
    this.npcs = [
      new NPC(this, { id: 'dorr', name: 'Paman Dorr', title: 'Tukang Tempa', color: '#ffd08a', build: buildDorr, pos: [-5.35, 8.5], yaw: PI / 2, pose: 'sit', tagY: 2.05 }),
      new NPC(this, { id: 'seyra', name: 'Seyra Valen', title: 'Hunter Rank A', color: '#bfe6ff', build: buildSeyra, pos: [5.4, 11], yaw: -PI / 2 - 0.35, pose: 'spear', tagY: 2.45 }),
    ];
  }
  makeTargetRing() {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 32, 1, 0, PI * 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a5a).multiplyScalar(2), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 2;
    this.scene.add(m); this.targetRing = m;
  }
  updateTargetRing(dt) {
    const P = this.player, R = this.targetRing;
    const t = this.bossTarget && !this.bossTarget.dead ? this.bossTarget : this.findTarget(P.pos, P.yaw, 7);
    R.visible = !!t && !t.dead;
    if (!R.visible) return;
    const s = (t.radius || 0.5) * 1.5;
    R.position.set(t.pos.x, 0.05, t.pos.z); R.scale.setScalar(s); R.rotation.z += dt * 2.2;
    R.material.color.setRGB(t.state === 'groggy' ? 2.4 : 2, t.state === 'groggy' ? 1.8 : 0.3, 0.35);
  }
  updateNPCs(dt) {
    const P = this.player;
    let near = null, nd = 2.8;
    for (const n of this.npcs) { n.update(dt, P.pos); const d = n.dist(P.pos); if (d < nd) { nd = d; near = n; } }
    if (near && this.enemies.some((e) => !e.dead && e.pos.distanceTo(P.pos) < 7)) near = null;
    this.nearNPC = near;
    if (this.talkBtn && this.talkBtn.classList.contains('hidden') === !!near) this.talkBtn.classList.toggle('hidden', !near);
    if (this.input.consume('talk') && near && !P.action) {
      P.yaw = Math.atan2(near.pos.x - P.pos.x, near.pos.z - P.pos.z);
      this.ui.dialog(npcTalk(this, near));
    }
  }

  // ---------------- lifecycle ----------------
  start(continueSave) {
    if (continueSave) this.load();
    this.ui.show();
    this.input.enabled = true;
    this.running = true;
    startMusic(); setMusicMode('explore');
    this.placeTutorialMobs();
    this.updateQuest();
    this.clock.start();
    const loop = () => { requestAnimationFrame(loop); this.frame(); };
    loop();
    if (!continueSave) this.introStory(); else { this.paused = false; this.ui.system('Selamat datang kembali, <b>Mah Mate Viar</b>.', ''); }
  }

  introStory() {
    this.cutscene.play(introPages(this), () => {
      this.ui.system('Tekan <b>⛨ PARRY</b> tepat saat serangan musuh mengenai: <b>PERFECT PARRY</b>.', '', 4200);
      setTimeout(() => this.ui.system('Kilat <b style="color:#ffd84a">kuning</b> = saat parry. Area <b style="color:#ff5566">merah</b> = DODGE!', '', 4200), 1600);
      setTimeout(() => this.ui.system('Dekati <b>Paman Dorr</b> & <b>Seyra</b> lalu tekan <b>❝ BICARA</b>.', '', 3800), 3400);
    });
  }

  placeTutorialMobs() {
    for (const [x, z] of [[-3, 14], [3, 15], [0, 16.5]]) this.enemies.push(new Enemy(this, 'gloomling', new THREE.Vector3(x, 0, z), { instant: true, yaw: PI }));
  }

  frame() {
    const real = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && this.running) this.update(real);
    else this.updateCamera(real, true);
    this.ui.update(this.paused ? 0 : real);
    if (!this.cutscene.active) this.R.render();
  }

  update(real) {
    // time control: hit-stop & slow motion
    if (this.stopT > 0) { this.stopT -= real; this.timeScale = 0.04; }
    else if (this.slowT > 0) { this.slowT -= real; this.timeScale = this.slowScale; }
    else this.timeScale += (1 - this.timeScale) * Math.min(1, real * 10);
    const dt = real * this.timeScale;
    this.stats.time += real;

    this.player.update(dt, this.input, this.cam);
    for (let i = this.enemies.length - 1; i >= 0; i--) if (this.enemies[i].update(dt) === false) this.enemies.splice(i, 1);
    this.updateProjectiles(dt);
    this.updateFireWaves(dt);
    this.updateLoot(dt);
    this.vfx.update(dt);
    this.world.update(dt, this.player.pos);
    this.updateNPCs(dt);
    this.updateTargetRing(dt);
    this.director(dt);
    this.updateCamera(real, false);
    this.input.endFrame();
  }

  // ---------------- camera ----------------
  updateCamera(dt, paused) {
    const c = this.cam, P = this.player;
    const d = paused ? { x: 0, y: 0 } : this.input.takeCam();
    if (d.x || d.y) { c.yaw -= d.x * 0.0065; c.pitch = Math.min(1.05, Math.max(0.28, c.pitch + d.y * 0.004)); c.idle = 0; }
    else c.idle += dt;
    // each zone has its own framing (outside: lower camera so the sky & the Spire are visible)
    if (c.idle > 1.2 && !paused) { const zp = (ZONES[this.world.zone] || {}).pitch ?? 0.52; c.pitch += (zp - c.pitch) * Math.min(1, dt * 1.5); }
    // soft boss lock-on when the player isn't steering the camera
    const B = this.bossTarget;
    if (B && !B.dead && c.idle > 0.8 && !paused) {
      const want = Math.atan2(P.pos.x - B.pos.x, P.pos.z - B.pos.z);
      let diff = ((want - c.yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI;
      c.yaw += diff * Math.min(1, dt * 1.6);
    }
    const lift = Math.max(0, P.rig.body.position.y) * 0.5 + P.pos.y * 0.6;
    c.target.lerp(new THREE.Vector3(P.pos.x, 1.3 + lift, P.pos.z), paused ? 1 : 1 - Math.exp(-dt * 10));
    let dist = c.dist + (B && !B.dead ? 2.4 : 0);
    // pull in if a wall is behind us
    let px, py, pz;
    for (let tries = 0; tries < 10; tries++) {
      px = c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * dist;
      pz = c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * dist;
      py = c.target.y + Math.sin(c.pitch) * dist;
      if (this.world.segmentClear(c.target.x, c.target.z, px, pz, 0.25)) break;
      dist -= 0.6; if (dist < 2.6) break;
    }
    c.pos.set(px, py, pz);
    if (c.shakeT > 0) {
      c.shakeT -= dt; const a = c.shakeA * Math.min(1, c.shakeT * 4);
      c.pos.x += (Math.random() - 0.5) * a; c.pos.y += (Math.random() - 0.5) * a; c.pos.z += (Math.random() - 0.5) * a;
    }
    this.camera.position.lerp(c.pos, paused ? 1 : 1 - Math.exp(-dt * 14));
    if (c.shakeT > 0) this.camera.position.copy(c.pos);
    this.camera.lookAt(c.target);
  }
  shake(a, t) { this.cam.shakeA = Math.max(this.cam.shakeA * (this.cam.shakeT > 0 ? 1 : 0), a); this.cam.shakeT = Math.max(this.cam.shakeT, t); }
  slowMo(scale, dur) { this.slowScale = scale; this.slowT = dur; }
  hitStop(t) { this.stopT = Math.max(this.stopT, t); }
  flash(a, color) { this.ui.flash(a, color); }

  // ---------------- combat ----------------
  findTarget(pos, yaw, range) {
    let best = null, bestScore = 1e9;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'spawn') continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, d = Math.hypot(dx, dz) - e.radius;
      if (d > range) continue;
      const ang = Math.abs(((Math.atan2(dx, dz) - yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI);
      const score = d + ang * 2.2 - (e.boss ? 1.5 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }
  hitArc(origin, yaw, range, arc, mult, opts = {}) {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'spawn') continue;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z, d = Math.hypot(dx, dz);
      if (d > range + e.radius) continue;
      if (arc < PI * 2) {
        const ang = Math.abs(((Math.atan2(dx, dz) - yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI);
        if (ang > arc / 2 && d > e.radius + 0.6) continue;
      }
      this.damageEnemy(e, mult, opts, new THREE.Vector3(dx, 0, dz).normalize());
      n++;
    }
    for (const b of [...this.world.breakables]) {
      const d = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      if (d <= range + b.radius * 0.6) { this.world.breakableHit(b, 1); n++; }
    }
    if (n > 0) {
      sfx.hit(!!opts.heavy, false);
      this.hitStop(opts.heavy ? 0.075 : opts.multiHit ? 0.015 : 0.04);
      if (!opts.multiHit) this.shake(opts.heavy ? 0.22 : 0.1, 0.1);
    }
    return n;
  }
  damageEnemy(e, mult, opts = {}, dir) {
    const P = this.player;
    const lvF = Math.min(1.3, Math.max(0.7, 1 + (P.stats.level - e.level) * 0.04));
    const defF = 100 / (100 + e.def);
    const counter = opts.counter || P.counterTimer > 0;
    const crit = Math.random() < P.critRate + (counter ? 0.35 : 0) + (e.state === 'groggy' ? 0.25 : 0);
    const groggy = e.state === 'groggy';
    let dmg = P.atk * mult * lvF * defF * rand(0.92, 1.08) * (crit ? P.critDmg : 1) * (groggy ? 2.5 : 1) * (counter ? 1.5 : 1);
    dmg = Math.max(1, Math.round(dmg));
    e.takeDamage(dmg, opts);
    if (!e.dead) {
      if (opts.launch) e.launch(12.5);
      else if (e.state === 'air') e.vy = opts.slam ? -22 : Math.max(e.vy, P.grounded ? 2 : 5.2); // juggle
    }
    const h = (e.rig.root.scale.y || 1) * 1.6;
    this.ui.damageNumber(e.pos, h, dmg.toLocaleString('id-ID'), crit || groggy ? 'crit' : '');
    if (counter && opts.kind === 'basic') this.ui.damageNumber(e.pos, h + 0.8, 'COUNTER', 'break');
    const hitPos = e.pos.clone(); hitPos.y = h * 0.7;
    const col = opts.kind === 'skill' || opts.kind === 'ultimate' ? P.skillColor() : 0xfff1c4;
    if (dir) this.vfx.sparks(hitPos, dir, col, crit ? 18 : 10);
    this.vfx.burst(hitPos, opts.kind === 'basic' ? 0x9fe3ff : col, crit ? 10 : 5, 3, 0.3, 0.3, 2);
    
    this.ui.addCombo();
    P.mp = Math.min(P.maxMp, P.mp + 1.2);
    if (crit) sfx.hit(true, true);
  }
  spawnProjectile(p) {
    p.fx = this.vfx.crescent({ pos: p.pos, yaw: p.yaw, color: p.color, dur: p.life + 0.1 });
    p.hit = new Set(); p.t = 0;
    this.projectiles.push(p);
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.t += dt; p.pos.addScaledVector(p.dir, p.speed * dt);
      p.fx.obj.position.copy(p.pos);
      if (Math.random() < 0.9) this.vfx.embers(p.pos, p.color, 2, 1.2, 0.3, 0.3, 0.3);
      for (const e of this.enemies) {
        if (e.dead || p.hit.has(e) || e.state === 'spawn') continue;
        if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < p.radius + e.radius) {
          p.hit.add(e); this.damageEnemy(e, p.mult, { kind: 'skill' }, p.dir); sfx.hit(false, false); this.hitStop(0.03);
        }
      }
      for (const b of [...this.world.breakables]) if (!p.hit.has(b) && Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < p.radius + 1) { p.hit.add(b); this.world.breakableHit(b, 1); }
      if (p.t >= p.life || !this.world.walkable(p.pos.x, p.pos.z, 0.1)) {
        this.vfx.burst(p.pos, p.color, 12, 5, 0.4, 0.3, 4);
        p.fx.t = p.fx.dur; this.projectiles.splice(i, 1);
      }
    }
  }
  markLine(action, a, b, width) {
    action.marked = action.marked || new Set();
    const ab = new THREE.Vector3().subVectors(b, a); const L2 = ab.lengthSq() || 1;
    for (const e of this.enemies) {
      if (e.dead || action.marked.has(e) || e.state === 'spawn') continue;
      const t = Math.max(0, Math.min(1, ((e.pos.x - a.x) * ab.x + (e.pos.z - a.z) * ab.z) / L2));
      const px = a.x + ab.x * t, pz = a.z + ab.z * t;
      if (Math.hypot(e.pos.x - px, e.pos.z - pz) < width + e.radius) {
        action.marked.add(e);
        this.vfx.sparks(e.pos.clone().setY(1.2), ab.clone().normalize(), 0xffffff, 8);
      }
    }
    for (const bk of [...this.world.breakables]) if (Math.hypot(bk.pos.x - b.x, bk.pos.z - b.z) < 3) this.world.breakableHit(bk, 1);
  }
  resolveMarked(action, mult, col) {
    if (!action.marked) return;
    let i = 0;
    for (const e of action.marked) {
      if (e.dead) continue;
      const d = new THREE.Vector3(e.pos.x - this.player.pos.x, 0, e.pos.z - this.player.pos.z).normalize();
      this.damageEnemy(e, mult, { kind: 'skill', heavy: true }, d);
      this.vfx.slash({ pos: e.pos, yaw: Math.random() * PI * 2, roll: rand(-1, 1), dir: 1, y: 0.9 * e.rig.root.scale.y, radius: 1.6 * e.rig.root.scale.y, width: 0.25, arc: 1.6, color: 0xffffff, dur: 0.3, sweep: 0.3 });
      i++;
    }
    if (i) { sfx.hit(true, true); this.hitStop(0.08); this.shake(0.3, 0.2); this.flash(0.2, '#dff4ff'); }
  }
  spawnFireWave(pos, maxR, dur, owner) {
    const fx = this.vfx.fireWave(pos, maxR, dur);
    this.fireWaves.push({ fx, owner, hit: false, center: pos });
  }
  updateFireWaves() {
    const P = this.player;
    for (let i = this.fireWaves.length - 1; i >= 0; i--) {
      const w = this.fireWaves[i];
      if (w.fx.t >= w.fx.dur) { this.fireWaves.splice(i, 1); continue; }
      const d = Math.hypot(P.pos.x - w.center.x, P.pos.z - w.center.z);
      if (!w.hit && Math.abs(d - w.fx.r) < 0.7 && P.rig.body.position.y + P.pos.y < 1) {
        w.hit = true;
        const raw = w.owner.atk * 1.1 * (100 / (100 + P.def));
        P.receive(w.owner, { red: true, mult: 1.1 }, raw);
      }
    }
  }
  separate(e) {
    for (const o of this.enemies) {
      if (o === e || o.dead || o.state === 'spawn') continue;
      const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = e.radius + o.radius;
      if (d < min && d > 0.0001) { const push = (min - d) * 0.5; this.world.move(e.pos, dx / d * push, dz / d * push, e.radius); }
    }
    const P = this.player;
    if (P.dead) return;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz), min = e.radius + P.radius;
    if (d < min && d > 0.0001 && P.pos.y < 1 && e.pos.y < 1) {
      const push = min - d;
      if (P.iframes > 0 || P.action?.name === 'step') return; // pass through while dashing
      this.world.move(e.pos, dx / d * push * 0.6, dz / d * push * 0.6, e.radius);
      this.world.move(P.pos, -dx / d * push * 0.4, -dz / d * push * 0.4, P.radius);
    }
  }
  requestToken(e) { if (this.tokens < this.maxTokens) { this.tokens++; e.hasToken = true; return true; } return false; }
  releaseToken() { this.tokens = Math.max(0, this.tokens - 1); }
  tokenFree() { return this.tokens < this.maxTokens; }

  // ---------------- events ----------------
  onZoneChange(z) {
    if (z === 'gate' || !this.running) return;
    const names = { hall: null, secret: ['MAKAM SUMPAH', 'Ruang tersembunyi'], pit: ['CHAIN PIT', 'Sarang Chain Warden'], arena: ['TAKHTA GATEKEEPER', 'Gerbang Pertama'] };
    const n = names[z];
    if (n && !this.flags['zone_' + z]) { this.flags['zone_' + z] = true; this.ui.banner(n[0], n[1], z === 'arena' ? 'red' : z === 'secret' ? '' : 'gold', 2000); }
  }
  onEnemyAlert(e) {
    if (!this.flags.firstAlert) { this.flags.firstAlert = true; setMusicMode('combat'); }
  }
  onEnemyKilled(e) {
    this.stats.kills++;
    const P = this.player, D = e.D;
    const expMul = Math.min(1.5, Math.max(0.5, 1 + (e.level - P.stats.level) * 0.1));
    const exp = Math.round(D.exp * expMul);
    this.ui.damageNumber(e.pos, 2.6 * e.rig.root.scale.y, `+${exp} EXP`, 'exp');
    P.gainExp(exp);
    // gold coins
    const gold = Math.round(rand(D.gold[0], D.gold[1]));
    const coins = Math.min(e.boss ? 14 : 3, Math.ceil(gold / 4));
    for (let i = 0; i < coins; i++) this.dropGold(e.pos, Math.ceil(gold / coins));
    for (const [id, ch] of D.drops) if (Math.random() < ch) this.dropItem(e.pos, id);
    if (e === this.bossTarget) this.onBossKilled(e);
  }
  onEnemyBroken(e) {
    sfx.hit(true, true);
    this.ui.damageNumber(e.pos, 2.4 * e.rig.root.scale.y, 'BREAK!', 'break');
    this.vfx.ring(e.pos, 0xffb43a, { r0: 0.5, r1: 3, dur: 0.35, width: 0.08, opacity: 0.6 });
    if (e.boss) { this.slowMo(0.3, 0.5); this.ui.banner('GROGGY', 'Serang sekarang · damage ×2.5', 'gold', 1400); }
    if (!this.flags.tutBreak) { this.flags.tutBreak = true; this.ui.system('Musuh <b>GROGGY</b>! Semua serangan ×2.5 damage.', '', 2600); }
  }
  onPerfectParry(streak) {
    const s = this.stats;
    if (s.perfectParries === 1 && !this.flags.tutParry) { this.flags.tutParry = true; this.ui.system('<b>PERFECT PARRY!</b> Musuh terhuyung. Serangan berikutnya = <b>COUNTER ×1.5</b>.', '', 3000); }
    if (s.perfectParries === 12 && !this.flags.bladeReader) {
      this.flags.bladeReader = true;
      this.player.stats.title = 'Blade Reader'; this.player.stats.SEN += 5; this.player.recalc();
      this.ui.system('[ Kondisi tersembunyi terpenuhi ]<br>Title <b class="r-origin">"Blade Reader"</b> didapat. SEN +5.', 'origin', 4200);
    }
    if (streak === 5) this.ui.banner('5× PERFECT', 'Parry beruntun', '', 1200);
  }
  onLevelUp(lv) {
    sfx.levelUp();
    this.ui.banner('LEVEL UP!', `Lv. ${lv}  ·  +5 Stat Point`, 'gold', 2000);
    const p = this.player.pos;
    this.vfx.pillar(p, 0xffd84a, { radius: 1.1, height: 12, dur: 1.1 });
    this.vfx.ring(p, 0xffd84a, { r0: 0.3, r1: 4, dur: 0.6 });
    this.vfx.burst(p.clone().setY(1), 0xffe9a0, 30, 5, 1, 0.3, -3);
    for (const sk of SKILLS.swordsman) if (sk.lv === lv && sk.ready) setTimeout(() => this.ui.system(`Skill baru terbuka: <b>${sk.name}</b>`, '', 3000), 700);
  }
  onBossPhase2(b) {
    this.ui.banner('FASE 2', '"Kalau begitu… terbakarlah bersamaku!"', 'red', 2400);
    this.slowMo(0.35, 0.8);
    for (const p of this.fireWaves) p.hit = true;
  }
  onPlayerDeath() {
    this.stats.deaths++;
    setMusicMode('explore');
    this.ui.banner('KAMU MATI', '[ SYSTEM ] Kembali ke checkpoint…', 'red', 2600);
    setTimeout(() => this.respawn(), 2800);
  }
  respawn() {
    const P = this.player;
    // reset current encounter
    for (const e of this.enemies) { if (!e.dead) { e.releaseToken(); e.remove(); } }
    const alive = this.enemies.filter((e) => !e.dead);
    this.enemies = this.enemies.filter((e) => e.dead);
    this.tokens = 0; this.fireWaves.length = 0;
    if (this.stage === 'hall' && this.waves) { this.waves.queue.unshift(...alive.map((e) => e.type)); this.waves.spawnT = 2.5; }
    if (this.stage === 'pit') { this.stage = 'hallClear'; this.world.setGate('pitEntry', true); this.bossTarget = null; }
    if (this.stage === 'arena') { this.stage = 'pitClear'; this.world.setGate('arenaEntry', true); this.bossTarget = null; }
    P.revive(this.checkpoint);
    const pot = P.inv.find((s) => s.id === 'potion');
    if (!pot) P.inv.push({ id: 'potion', n: 3 }); else pot.n = Math.max(pot.n, 3);
    this.ui.system('Bangkit kembali. Potion diisi ulang (min. 3).', '', 2400);
    this.updateQuest();
  }

  // ---------------- loot ----------------
  dropGold(pos, amount) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), glow(0xffc94d, 1.5));
    m.rotation.x = PI / 2;
    m.position.set(pos.x, 0.8, pos.z);
    this.scene.add(m);
    const a = Math.random() * PI * 2, s = rand(2, 4.5);
    this.loot.push({ kind: 'gold', amount, mesh: m, vel: new THREE.Vector3(Math.cos(a) * s, rand(4, 7), Math.sin(a) * s), t: 0 });
  }
  dropItem(pos, id) {
    const it = ITEMS[id], R = RARITY[it.rarity];
    const g = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glow(R.hex, 2.2));
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), toon(0x1a2030)); box.scale.setScalar(0.85);
    g.add(gem); g.position.set(pos.x, 1, pos.z);
    this.scene.add(g);
    const beam = it.rarity >= 2 ? this.vfx.lootBeam(g.position.clone().setY(0), R.hex) : null;
    const a = Math.random() * PI * 2, s = rand(1, 3);
    this.loot.push({ kind: 'item', id, mesh: g, gem, beam, vel: new THREE.Vector3(Math.cos(a) * s, 5, Math.sin(a) * s), t: 0 });
    if (it.rarity >= 3) sfx.pickup(it.rarity);
  }
  updateLoot(dt) {
    const P = this.player;
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const L = this.loot[i]; L.t += dt;
      const m = L.mesh;
      if (L.vel) {
        L.vel.y -= 18 * dt;
        m.position.addScaledVector(L.vel, dt);
        const floor = L.kind === 'gold' ? 0.2 : 0.6;
        if (m.position.y < floor) { m.position.y = floor; L.vel.y *= -0.35; L.vel.x *= 0.6; L.vel.z *= 0.6; if (Math.abs(L.vel.y) < 0.6) L.vel = null; }
      } else if (L.kind === 'item') m.position.y = 0.6 + Math.sin(L.t * 3) * 0.12;
      m.rotation.y += dt * 4;
      if (L.beam) L.beam.obj.position.set(m.position.x, 0, m.position.z);
      const d = Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z);
      const magnet = L.kind === 'gold' ? 5 : 3.2;
      if (L.t > 0.45 && d < magnet && !P.dead) {
        L.vel = null;
        const k = Math.min(1, dt * 12);
        m.position.x += (P.pos.x - m.position.x) * k; m.position.z += (P.pos.z - m.position.z) * k; m.position.y += (1 - m.position.y) * k;
        if (d < 0.7) { this.pickup(L); this.scene.remove(m); L.beam?.dispose(); this.loot.splice(i, 1); }
      }
    }
  }
  pickup(L) {
    const P = this.player;
    if (L.kind === 'gold') { P.stats.gold += L.amount; sfx.coin(); this.ui.damageNumber(P.pos, 2, `+${L.amount} G`, 'gold'); return; }
    this.addItem(L.id);
  }
  addItem(id, silent) {
    const P = this.player, it = ITEMS[id], R = RARITY[it.rarity];
    const stack = ['consumable', 'material'].includes(it.slot) && P.inv.find((s) => s.id === id);
    if (stack) stack.n++; else P.inv.push({ id, n: 1 });
    if (silent) return;
    sfx.pickup(it.rarity);
    this.ui.system(`Mendapatkan <b class="r-${R.key}">${it.icon} ${it.name}</b> <small>[${R.name}]</small>`, it.rarity >= 5 ? 'origin' : '', 2600);
    // auto-equip clear upgrades (mobile convenience)
    if (['weapon', 'armor'].includes(it.slot)) {
      const cur = P.equip[it.slot] && ITEMS[P.equip[it.slot]];
      const val = (x) => (x ? (x.atk || 0) + (x.def || 0) * 2 + Object.values(x.stats || {}).reduce((a, b) => a + b, 0) * 1.5 : -1);
      if (val(it) > val(cur) && it.id !== 'oath_rogan') { P.equip[it.slot] = id; P.recalc(); this.ui.system(`[Auto-Equip] <b class="r-${R.key}">${it.name}</b>`, '', 2000); }
    }
    if (it.slot === 'accessory' && !P.equip.accessory) { P.equip.accessory = id; P.recalc(); }
  }

  // ---------------- floor script ----------------
  updateQuest() {
    const s = this.stage, w = this.waves;
    const main = '[ QUEST UTAMA ] Gerbang Pertama';
    if (s === 'intro' || s === 'entrance') this.ui.setQuest(main, [{ text: 'Masuki Hall of Gloom (utara)' }]);
    else if (s === 'hall') this.ui.setQuest(main, [{ text: `Bersihkan Hall of Gloom · Wave ${w.idx + 1}/${w.list.length}` }, { text: `Sisa monster: ${w.queue.length + this.enemies.filter((e) => !e.dead && !e.boss).length}` }]);
    else if (s === 'hallClear') this.ui.setQuest(main, [{ text: 'Hall of Gloom dibersihkan', done: true }, { text: 'Masuki Chain Pit (utara)' }]);
    else if (s === 'pit') this.ui.setQuest(main, [{ text: 'Kalahkan Gorrath, the Chain Warden' }]);
    else if (s === 'pitClear') this.ui.setQuest(main, [{ text: 'Chain Warden dikalahkan', done: true }, { text: 'Hadapi Gatekeeper' }]);
    else if (s === 'arena') this.ui.setQuest(main, [{ text: 'Kalahkan Ignar, the First Gatekeeper' }]);
    else if (s === 'cleared') this.ui.setQuest(main, [{ text: 'Lantai 1 selesai!', done: true }]);
    if (this.flags.hiddenHint && !this.flags.secretOpen) this.ui.el.quest.innerHTML += `<div style="color:#e2ccff">✦ [Hidden] Dinding barat bereaksi…</div>`;
  }
  director(dt) {
    const P = this.player, W = this.world;
    if (P.dead) return;
    // entering the hall
    if ((this.stage === 'intro' || this.stage === 'entrance') && P.pos.z > 33) {
      this.stage = 'hall'; this.checkpoint.set(0, 0, 33);
      this.ui.banner('HALL OF GLOOM', 'LANTAI 1', '', 2200);
      setMusicMode('combat');
      this.maxTokens = 3;
      this.waves = {
        idx: 0, spawnT: 1.2, gap: 0, list: [
          [['gloomling', 10]],
          [['gloomling', 8], ['grunt', 4], ['hound', 2]],
          [['gloomling', 7], ['grunt', 5], ['hound', 5]],
        ], queue: [],
      };
      this.loadWave();
      this.updateQuest();
    }
    if (this.stage === 'hall') this.runWaves(dt);
    // hidden hint when near the cracked wall
    if (!this.flags.hiddenHint && W.breakables.length && P.pos.distanceTo(W.breakables[0].pos) < 9 && this.stage !== 'intro') {
      this.flags.hiddenHint = true;
      this.ui.system('[ Mata Origin ] Anomali terdeteksi di dinding ini.<br><small>Orang lain tidak bisa melihat retakan ungu itu.</small>', 'origin', 4200);
      this.updateQuest();
    }
    // secret altar
    if (this.flags.secretOpen && !this.flags.altarDone && Math.hypot(P.pos.x + 31, P.pos.z - 49) < 3.4) this.altarEvent();
    // mini boss room
    if (this.stage === 'hallClear' && P.pos.z > 82) {
      this.stage = 'pit'; this.checkpoint.set(0, 0, 76);
      W.setGate('pitEntry', false);
      const first = !this.flags.wardenMet; this.flags.wardenMet = true;
      const b = new Enemy(this, 'warden', new THREE.Vector3(0, 0, 96), { alerted: true, yaw: PI, instant: !!first });
      this.enemies.push(b); this.bossTarget = b;
      const go = () => {
        sfx.roar(); this.shake(0.5, 1); setMusicMode('boss');
        this.ui.banner(b.name.toUpperCase(), `${b.D.title} · Lv.${b.level}`, 'red', 2400);
        this.updateQuest();
      };
      if (first) this.cutscene.play(wardenPages(this, b), go); else go();
    }
    // boss room
    if (this.stage === 'pitClear' && P.pos.z > 116) {
      this.stage = 'arena'; this.checkpoint.set(0, 0, 107);
      W.setGate('arenaEntry', false);
      const first = !this.flags.ignarMet; this.flags.ignarMet = true;
      const hasOath = P.inv.some((s) => s.id === 'oath_rogan');
      const b = new Enemy(this, 'ignar', new THREE.Vector3(0, 0, 140), { alerted: true, yaw: PI, instant: !!first });
      this.enemies.push(b); this.bossTarget = b;
      const go = () => {
        sfx.roar(); this.shake(0.7, 1.4); setMusicMode('boss');
        this.ui.banner('IGNAR', `${b.D.title} · Lv.${b.level}`, 'red', 2600);
        this.updateQuest();
      };
      if (first) this.cutscene.play(ignarPages(this, b, hasOath), go); else go();
    }
    // ambience: occasional dust/embers near player
    if (Math.random() < dt * 6) this.vfx.embers(new THREE.Vector3(P.pos.x + rand(-8, 8), 0.3, P.pos.z + rand(-8, 8)), this.world.emberColor || 0x57c7ff, 1, 0.5, 0.4, 0.12, 3);
  }
  loadWave() {
    const w = this.waves; w.queue = [];
    for (const [type, n] of w.list[w.idx]) for (let i = 0; i < n; i++) w.queue.push(type);
    w.queue.sort(() => Math.random() - 0.5);
    this.ui.system(`Wave <b>${w.idx + 1}</b> / ${w.list.length} · ${w.queue.length} monster mendekat`, 'warn', 2200);
  }
  runWaves(dt) {
    const w = this.waves, P = this.player;
    const alive = this.enemies.filter((e) => !e.dead);
    w.spawnT -= dt;
    if (w.queue.length && w.spawnT <= 0 && alive.length < 11) {
      const type = w.queue.shift();
      const pos = this.world.randomIn('hall', 3, P.pos, 7);
      this.enemies.push(new Enemy(this, type, pos, { alerted: true }));
      w.spawnT = 0.3;
      this.updateQuest();
    }
    if (!w.queue.length && !alive.length) {
      w.gap += dt;
      if (w.gap > 1.8) {
        w.gap = 0; w.idx++;
        if (w.idx >= w.list.length) {
          this.stage = 'hallClear'; this.waves = null; this.maxTokens = 2;
          this.world.setGate('hallExit', true);
          setMusicMode('explore');
          this.ui.banner('CLEAR', 'Hall of Gloom', 'gold', 2000);
          this.ui.system('Gerbang utara terbuka.', '', 2600);
          this.checkpoint.set(0, 0, 64);
          this.save();
        } else { this.loadWave(); w.spawnT = 1; }
        this.updateQuest();
      }
    }
    if (Math.random() < dt * 2) this.updateQuest();
  }
  onSecretWallBroken() {
    this.flags.secretOpen = true;
    this.ui.system('[ HIDDEN PIECE DITEMUKAN ]<br>Ruang tersembunyi: <b class="r-origin">Makam Sumpah</b>', 'origin', 4200);
    this.updateQuest();
  }
  altarEvent() {
    this.flags.altarDone = true;
    this.cutscene.play(altarPages(this), () => {
      this.flags.originSeen = true;
      this.addItem('oath_rogan'); this.addItem('frag_origin');
      this.player.stats.gold += 300; this.ui.damageNumber(this.player.pos, 2, '+300 G', 'gold');
      this.vfx.pillar(new THREE.Vector3(-31, 0, 49), 0xff7dd8, { radius: 1.6, height: 16, dur: 1.4 });
      this.ui.system('Buka <b>INV</b> untuk memakai <b class="r-origin">Oath of Rogan</b>.', '', 3600);
      this.save();
    });
  }
  onBossKilled(b) {
    this.bossTarget = null;
    this.slowMo(0.2, 1.4); this.flash(0.6, '#ffffff'); this.shake(0.6, 0.8);
    this.vfx.pillar(b.pos, b.type === 'ignar' ? 0xff5a2a : 0xffa024, { radius: 2.4, height: 20, dur: 1.6 });
    setMusicMode('explore');
    if (b.type === 'warden') {
      this.stage = 'pitClear';
      this.world.setGate('pitEntry', true); this.world.setGate('pitExit', true);
      this.ui.banner('MINI BOSS DIKALAHKAN', 'Gorrath, the Chain Warden', 'gold', 2600);
      this.checkpoint.set(0, 0, 100);
      this.save();
    } else if (b.type === 'ignar') {
      this.stage = 'cleared';
      this.ui.banner('FLOOR 1 CLEARED', 'Gerbang Pertama telah terbuka', 'gold', 3200);
      this.world.bossDoor.seam.material = glow(0x57c7ff, 3);
      this.flags.floor1Cleared = true;
      const where = b.pos.clone().setY(0);
      setTimeout(() => this.cutscene.play(ignarDefeatPages(this, where), () => {
        if (this.stats.perfectParries >= 25) this.ui.dialog([['ORIGIN SYSTEM', '[ Kondisi Hidden Job "Mirror Blade" 1/3 tercatat. ]']], () => this.showResults());
        else this.showResults();
      }), 1800);
    }
    this.updateQuest();
  }
  showResults() {
    const s = this.stats;
    const score = (s.perfectParries * 3) + (s.maxCombo) - (s.damageTaken / 40) - s.deaths * 20 + Math.max(0, 900 - s.time) / 10;
    const rank = score > 140 ? 'S' : score > 90 ? 'A' : score > 45 ? 'B' : 'C';
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60).toString().padStart(2, '0');
    this.paused = true; this.resultsOpen = true; this.input.reset();
    this.save();
    this.ui.results(`<div class="results">
      <div class="rank">${rank}</div>
      <div class="big">HALL OF GLOOM</div>
      <table>
        <tr><td>Waktu</td><td>${mm}:${ss}</td></tr>
        <tr><td>Monster dikalahkan</td><td>${s.kills}</td></tr>
        <tr><td>Perfect Parry</td><td>${s.perfectParries} (beruntun ${s.maxParryStreak})</td></tr>
        <tr><td>Kombo tertinggi</td><td>${s.maxCombo}</td></tr>
        <tr><td>Damage diterima</td><td>${Math.round(s.damageTaken)}</td></tr>
        <tr><td>Mati</td><td>${s.deaths}</td></tr>
        <tr><td>Level akhir</td><td>${this.player.stats.level}</td></tr>
      </table>
      <div class="st-note">Chapter 1 selesai. Lantai 2, job lain, kota hub & Skill Fusion menyusul.</div>
      <button class="sys-btn" data-do="restart">MAIN LAGI</button>
    </div>`);
  }

  // ---------------- save / load ----------------
  save() {
    const P = this.player;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, stats: P.stats, inv: P.inv, equip: P.equip, flags: { originSeen: !!this.flags.originSeen, bladeReader: !!this.flags.bladeReader, floor1Cleared: !!this.flags.floor1Cleared } })); } catch (_) {}
  }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!d) return;
      const P = this.player;
      Object.assign(P.stats, d.stats); P.inv = d.inv; P.equip = d.equip;
      Object.assign(this.flags, d.flags || {});
      P.recalc(); P.hp = P.maxHp; P.mp = P.maxMp;
    } catch (_) {}
  }
  static hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (_) { return false; } }
}
