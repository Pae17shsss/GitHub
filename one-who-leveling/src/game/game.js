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
import { ITEMS, RARITY, SKILLS, ENEMIES, SKILL_BY_ID, JOBS, expToNext, DEFAULT_SLOTS, WEAPON_JOB, weaponType } from './data.js';
import { SkillFX } from './skills.js';
import { Cutscene } from './cutscene.js';
import { NPC } from './npc.js';
import { buildDorr, buildSeyra, buildBram, buildMira, buildGrell, buildNira } from './models.js';
import { Town } from './town.js';
import { Bots } from './bots.js';
import { introPages, wardenPages, ignarPages, altarPages, ignarDefeatPages, npcTalk, mirrorJobPages, fusionPages, multiJobPages, bellringerPages, bridePages, brideDefeatPages } from './story.js';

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
    this.town = new Town(this);
    this.bots = new Bots(this);
    this.ui = new UI(this);
    this.enemies = []; this.projectiles = []; this.loot = []; this.fireWaves = []; this.enemyShots = [];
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
    this.skillfx = new SkillFX(this);
    this.mirrorStreak = 0; this.trial = null;
    this.portals = [];
    this.spawnNPCs();
    this.makeTargetRing();
    this.talkBtn = document.querySelector('.act.talk');
    this.talkLabel = this.talkBtn?.querySelector('small');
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
      // Day 5: town (south of the courtyard)
      new NPC(this, { id: 'bram', name: 'Bram', title: 'Bengkel · Enhancement', color: '#ffb46a', build: buildBram, pos: [-15.4, -11.2], yaw: PI / 2, pose: 'smith', tagY: 2.25 }),
      new NPC(this, { id: 'grell', name: 'Grell', title: 'Pedagang · Toko', color: '#9dffc0', build: buildGrell, pos: [17.9, -14], yaw: -PI / 2, pose: 'hunch', tagY: 2.05 }),
      new NPC(this, { id: 'mira', name: 'Mira', title: 'Asosiasi Hunter · Bounty', color: '#9fd0ff', build: buildMira, pos: [0, -34.4], yaw: 0, pose: 'clip', tagY: 2.3 }),
      new NPC(this, { id: 'nira', name: 'Nira', title: 'Adik Viar', color: '#ffe08a', build: buildNira, pos: [14.4, -30.2], yaw: -0.8, pose: 'shy', tagY: 1.7 }),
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
    let portal = null;
    for (const p of this.portals) { p.update(dt); if (p.mesh.visible && !this.trial && Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) < 3.2) portal = p; }
    if (portal) near = null;
    const busy = this.enemies.some((e) => !e.dead && e.pos.distanceTo(P.pos) < 7);
    if (busy) { near = null; portal = null; }
    this.nearNPC = near;
    const show = !!(near || portal);
    if (this.talkBtn && this.talkBtn.classList.contains('hidden') === show) this.talkBtn.classList.toggle('hidden', !show);
    const label = portal ? (portal.kind === 'home' ? 'KE KOTA' : portal.kind === 'f2' ? 'TURUN' : 'MASUK') : 'BICARA';
    if (this.talkLabel && this.talkLabel.textContent !== label) this.talkLabel.textContent = label;
    if (this.input.consume('talk') && !P.action) {
      if (portal && portal.kind === 'f2') {
        this.ui.dialog([['ORIGIN SYSTEM', `[ TANGGA KE LANTAI 2 ]\nSunken Catacombs · Gatekeeper: The Mourning Bride\nMusuh Lv.12–22. ${this.flags.floor2Cleared ? 'Lantai ini sudah kau taklukkan.' : 'Disarankan Lv.13+.'}`], ['', 'Menuruni tangga…', 'narr']], () => this.enterFloor2());
      } else if (portal && portal.kind === 'home') {
        this.goTown(true);
      } else if (portal) {
        this.ui.dialog([['ORIGIN SYSTEM', `[ TRIAL OF ECHOES ]\nGema para monster Lantai 1 dipanggil kembali, makin kuat tiap gelombang. Setiap 5 gelombang: Fragment of Origin.\nRekor: gelombang ${this.flags.trialBest || 0}.`], ['', 'Masuk ke Trial…', 'narr']], () => this.startTrial());
      } else if (near) {
        P.yaw = Math.atan2(near.pos.x - P.pos.x, near.pos.z - P.pos.z);
        if (['bram', 'grell', 'mira', 'nira'].includes(near.id)) this.town.talk(near);
        else if (near.id === 'dorr' && this.flags.floor1Cleared && !P.stats.multiJob) this.unlockMultiJob();
        else this.ui.dialog(npcTalk(this, near));
      }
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
    this.updateEnemyShots(dt);
    this.skillfx.update(dt);
    this.updateLoot(dt);
    this.vfx.update(dt);
    this.world.update(dt, this.player.pos);
    this.updateNPCs(dt);
    this.bots.update(dt);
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
  cutIn(sk, col) {
    const hex = '#' + new THREE.Color(col).getHexString();
    this.cutscene.cutIn({ title: sk.name.toUpperCase(), sub: sk.fusion ? 'SKILL FUSION' : 'FINAL EDGE', color: hex });
    this.slowMo(0.12, 0.45);
  }
  /** screen filter for job skills: 'stealth' | 'nocturne' | null */
  setJobFilter(cls, dur = 0) {
    const el = document.getElementById('game'); if (!el) return;
    el.classList.remove('stealth', 'nocturne');
    this.jobFilter = cls;
    clearTimeout(this._jfT);
    if (cls) { el.classList.add(cls); if (dur) this._jfT = setTimeout(() => { if (this.jobFilter === cls) this.setJobFilter(null); }, dur * 1000); }
  }
  setZenith(on) {
    const el = document.getElementById('game'); if (!el) return;
    el.classList.toggle('zenith', on);
    clearTimeout(this._zenT); if (on) this._zenT = setTimeout(() => el.classList.remove('zenith'), 2500);
  }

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
    // job passives & stealth
    let critAdd = 0, jobMul = 1, tag = '';
    const dist = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.radius;
    if (P.passive('reach') && dist >= 2.8) { critAdd += 0.2; jobMul *= 1.15; }
    if (P.passive('backstab')) {
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, tl = Math.hypot(tx, tz) || 1;
      if ((fx * tx + fz * tz) / tl < -0.3 || e.state === 'groggy') { critAdd += 0.4; jobMul *= 1.3; tag = 'BACKSTAB'; }
    }
    let ambush = false;
    if (P.stealthT > 0) { ambush = true; jobMul *= 3; P.breakStealth(); tag = 'AMBUSH ×3'; }
    const crit = opts.forceCrit || ambush || Math.random() < P.critRate + critAdd + (counter ? 0.35 : 0) + (e.state === 'groggy' ? 0.25 : 0);
    const groggy = e.state === 'groggy';
    // juggle decay: every extra hit while the enemy is airborne does less; after 5 it drops
    let juggleMul = 1;
    if (e.state === 'air') { e.juggle = (e.juggle || 0) + 1; juggleMul = Math.max(0.35, 1 - 0.13 * (e.juggle - 1)); }
    let dmg = P.atk * mult * jobMul * juggleMul * lvF * defF * rand(0.92, 1.08) * (crit ? P.critDmg : 1) * (groggy ? 2.5 : 1) * (counter ? (P.knows('riposte') ? 2.0 : 1.5) : 1);
    dmg = Math.max(1, Math.round(dmg));
    e.takeDamage(dmg, opts);
    if (!e.dead) {
      if (opts.launch) e.launch(12.5);
      else if (e.state === 'air') e.vy = opts.slam || e.juggle >= 5 ? Math.min(e.vy, opts.slam ? -22 : -4) : Math.max(e.vy, P.grounded ? 2 : 5.2); // juggle
    }
    const h = (e.rig.root.scale.y || 1) * 1.6;
    this.ui.damageNumber(e.pos, h, dmg.toLocaleString('id-ID'), crit || groggy ? 'crit' : '');
    if (counter && opts.kind === 'basic') this.ui.damageNumber(e.pos, h + 0.8, 'COUNTER', 'break');
    else if (tag && !opts.multiHit) this.ui.damageNumber(e.pos, h + 0.8, tag, 'break');
    const hitPos = e.pos.clone(); hitPos.y = h * 0.7;
    const col = opts.kind === 'skill' || opts.kind === 'ultimate' ? P.skillColor() : 0xfff1c4;
    if (dir) this.vfx.sparks(hitPos, dir, col, crit ? 18 : 10);
    this.vfx.burst(hitPos, opts.kind === 'basic' ? 0x9fe3ff : col, crit ? 10 : 5, 3, 0.3, 0.3, 2);
    
    this.ui.addCombo();
    if (opts.kind === 'basic' && !opts.air) P.mp = Math.min(P.maxMp, P.mp + 0.4); // only grounded basics trickle MP back
    if (crit) sfx.hit(true, true);
  }
  /** p: {pos, dir, speed, life, radius, mult, color, kind?, mesh?, dispose?, homing?, turn?, pierce? (default true), onHit?, onEnd?, quiet?, counter?} */
  spawnProjectile(p) {
    if (p.mesh) {
      p.mesh.position.copy(p.pos); p.mesh.lookAt(p.pos.clone().add(p.dir));
      this.scene.add(p.mesh);
      p.fx = this.vfx.add({ obj: p.mesh, t: 0, dur: p.life + 0.1, dispose: p.dispose, update: () => {} });
    } else p.fx = this.vfx.crescent({ pos: p.pos, yaw: p.yaw ?? Math.atan2(p.dir.x, p.dir.z), color: p.color, dur: p.life + 0.1 });
    p.hit = new Set(); p.t = 0;
    if (p.pierce === undefined) p.pierce = true;
    this.projectiles.push(p);
  }
  endProjectile(p, i) {
    if (p.ended) return; p.ended = true;
    this.vfx.burst(p.pos, p.color, p.quiet ? 4 : 12, 5, 0.4, 0.3, 4);
    p.onEnd?.(p);
    p.fx.t = p.fx.dur; this.projectiles.splice(i, 1);
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.t += dt;
      if (p.homing && !p.homing.dead) {
        const h = p.homing, want = new THREE.Vector3(h.pos.x - p.pos.x, 0, h.pos.z - p.pos.z).normalize();
        p.dir.lerp(want, Math.min(1, (p.turn || 4) * dt)).normalize();
        p.pos.y += ((h.rig.root.scale.y || 1) * 1.1 - p.pos.y) * Math.min(1, dt * 4);
      }
      p.pos.addScaledVector(p.dir, p.speed * dt);
      p.fx.obj.position.copy(p.pos);
      if (p.mesh) { p.mesh.lookAt(p.pos.clone().add(p.dir)); if (p.mesh.children.length > 2) p.mesh.rotation.z += dt * 12; }
      if (Math.random() < (p.quiet ? 0.3 : 0.9)) this.vfx.embers(p.pos, p.color, p.quiet ? 1 : 2, p.mesh ? 0.15 : 1.2, 0.3, p.mesh ? 0.22 : 0.3, 0.3);
      let stop = false;
      for (const e of this.enemies) {
        if (e.dead || p.hit.has(e) || e.state === 'spawn') continue;
        if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < p.radius + e.radius) {
          p.hit.add(e); this.damageEnemy(e, p.mult, { kind: p.kind || 'skill', counter: p.counter, multiHit: p.quiet }, p.dir.clone()); sfx.hit(false, false); this.hitStop(p.quiet ? 0.012 : 0.03);
          p.onHit?.(e, p);
          if (!p.pierce) { stop = true; break; }
        }
      }
      for (const b of [...this.world.breakables]) if (!p.hit.has(b) && Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < p.radius + 1) { p.hit.add(b); this.world.breakableHit(b, 1); }
      if (stop || p.t >= p.life || !this.world.walkable(p.pos.x, p.pos.z, 0.1)) this.endProjectile(p, i);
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
  spawnFireWave(pos, maxR, dur, owner, style) {
    const fx = this.vfx.fireWave(pos, maxR, dur, style);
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
    if (z === 'town') {
      if (!this._townBanner || performance.now() - this._townBanner > 60000) { this._townBanner = performance.now(); this.ui.banner('DISTRIK KAKI MENARA', 'Kota Hunter · Zona Aman', 'gold', 2000); }
      setMusicMode('explore');
      if (!this.flags.townTip) { this.flags.townTip = true; setTimeout(() => this.ui.system('<b>Grell</b> (timur): toko · <b>Bram</b> (barat): tempa · <b>Mira</b> (selatan): bounty', '', 4200), 1200); }
      return;
    }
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
    // echoes scale with their level so the Trial keeps leveling Viar toward the late skills
    const exp = e.echo ? Math.round(expToNext(e.level) * (e.boss ? 0.45 : D.exp / 560)) : Math.round(D.exp * expMul);
    this.ui.damageNumber(e.pos, 2.6 * e.rig.root.scale.y, `+${exp} EXP`, 'exp');
    P.gainExp(Math.round(exp * this.bots.expMul()));
    // gold coins
    const gold = Math.round(rand(D.gold[0], D.gold[1]));
    const coins = Math.min(e.boss ? 14 : 3, Math.ceil(gold / 4));
    for (let i = 0; i < coins; i++) this.dropGold(e.pos, Math.ceil(gold / coins));
    for (const [id, ch] of D.drops) if (Math.random() < ch * (e.echo ? (e.boss ? 0.35 : 0.5) : 1)) this.dropItem(e.pos, id);
    // Gloom Shards: Bram's forge material
    const shards = e.boss ? 3 + Math.floor(Math.random() * 3) : Math.random() < (e.echo ? 0.3 : 0.25) ? 1 : 0;
    for (let i = 0; i < shards; i++) this.dropItem(e.pos, 'gloom_shard');
    this.town.event('kill:' + e.type);
    // Origin spear: an Echo of Ignar slain by a Lancer
    if (e.echo && e.type === 'ignar' && P.jobKey === 'Lancer' && !this.flags.moonfall) {
      this.flags.moonfall = true; this.dropItem(e.pos, 'moonfall');
      this.ui.system('[ Kondisi tersembunyi terpenuhi ]<br>Gema Ignar runtuh oleh tombak… sesuatu jatuh dari langit.', 'origin', 4200);
    }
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
    this.town.event('parry');
    // Hidden Job "Mirror Blade": 30 perfect parries in a row without taking a full hit
    if (this.player.stats.job === 'Swordsman') {
      const m = ++this.mirrorStreak;
      if (m === 10 || m === 20) {
        this.flags.mirrorStage = Math.max(this.flags.mirrorStage || 0, m / 10);
        this.ui.system(`[ Kondisi tersembunyi ${m / 10}/3 ]<br><small>Pedangmu bergetar seperti permukaan cermin… (${m}/30)</small>`, 'origin', 3600);
      }
      if (m >= 30) { this.mirrorStreak = 0; setTimeout(() => this.mirrorJobChange(), 700); }
    }
  }
  onMirrorBroken() {
    if (this.mirrorStreak >= 10 && this.player.stats.job === 'Swordsman') this.ui.system(`[ Kondisi tersembunyi gagal ]<br><small>Rantai cermin pecah di ${this.mirrorStreak}/30.</small>`, 'warn', 2600);
    this.mirrorStreak = 0;
  }
  /** after the floor is cleared every gate stays open so Viar can walk back out */
  canGoTown() {
    const P = this.player;
    if (this.trial || P.dead || this.bossTarget || ['hall', 'pit', 'arena', 'f2nave', 'f2crypt', 'f2altar'].includes(this.stage)) return false;
    return !this.enemies.some((e) => !e.dead && e.pos.distanceTo(P.pos) < 12);
  }
  goTown(force) {
    const P = this.player;
    if (!force && !this.canGoTown()) { sfx.denied(); this.ui.system('Tidak bisa kembali ke kota di tengah pertarungan.', 'warn', 1800); return; }
    P.action = null; P.vy = 0; P.pos.set(0, 0, -6); P.yaw = P.targetYaw = PI; P.grounded = true;
    this.cam.yaw = 0; this.checkpoint.set(0, 0, -6);
    this.flash(0.7, '#dff4ff'); sfx.origin();
    this.vfx.ring(P.pos.clone().setY(0.1), 0x9fe3ff, { r0: 0.4, r1: 2.6, dur: 0.5, width: 0.08, opacity: 0.6 });
    this.updateQuest();
  }
  openAllGates() { for (const k of ['hallExit', 'pitEntry', 'pitExit', 'arenaEntry']) this.world.setGate(k, true); }

  // ---------------- Day 4: multi-job ----------------
  unlockMultiJob() {
    const P = this.player, back = P.pos.clone(), yaw = P.yaw;
    this.cutscene.play(multiJobPages(this), () => {
      P.pos.copy(back); P.yaw = P.targetYaw = yaw;
      P.stats.multiJob = true;
      for (const id of ['training_spear', 'apprentice_staff', 'twin_knives']) if (!P.inv.some((x) => x.id === id)) this.addItem(id, true);
      P.recalc();
      sfx.levelUp();
      this.vfx.ring(P.pos.clone().setY(0), 0xffc94a, { r0: 0.3, r1: 5, dur: 0.6 });
      this.vfx.ring(P.pos.clone().setY(0), 0xb47dff, { r0: 0.3, r1: 6, dur: 0.75 });
      this.vfx.ring(P.pos.clone().setY(0), 0xff3b5c, { r0: 0.3, r1: 7, dur: 0.9 });
      this.ui.banner('ORIGIN SYSTEM', 'LANCER · MAGE · ASSASSIN', 'gold', 2800);
      this.ui.system('Buka <b>ST</b> → tombol <b>JOB</b> untuk berganti Job. Skill & slot tersimpan per Job.', 'origin', 5000);
      this.updateQuest();
      this.save();
    });
  }
  /** equip the strongest owned weapon of a type → job change */
  switchJob(type) {
    const P = this.player;
    if (type !== 'sword' && !P.stats.multiJob) return false;
    const owned = P.inv.filter((x) => ITEMS[x.id]?.slot === 'weapon' && weaponType(x.id) === type);
    if (!owned.length) { this.ui.system('Tidak punya senjata untuk Job itu.', 'warn', 1500); return false; }
    if (P.wtype === type) return true;
    const best = owned.reduce((a, b) => ((ITEMS[b.id].atk || 0) > (ITEMS[a.id].atk || 0) ? b : a));
    this.equipWeapon(best.id);
    return true;
  }
  equipWeapon(id) {
    const P = this.player, before = P.stats.job;
    if (P.action) { P.action = null; P.spinAngle = 0; }
    P.breakStealth?.();
    P.equip.weapon = id; P.recalc();
    if (P.stats.job !== before) this.onJobChange(P.stats.job);
  }
  onJobChange(job) {
    const P = this.player, J = JOBS[job], col = J.color;
    sfx.skill('crescent');
    this.vfx.pillar(P.pos.clone().setY(0), col, { radius: 1.0, height: 9, dur: 0.6 });
    this.vfx.ring(P.pos.clone().setY(0), col, { r0: 0.3, r1: 3.6, dur: 0.45 });
    this.vfx.burst(P.pos.clone().setY(1), col, 24, 5, 0.5, 0.3, 2);
    this.ui.banner('JOB CHANGE', job.toUpperCase(), '', 1500);
    this.updateQuest();
  }

  mirrorJobChange() {
    const P = this.player;
    if (P.stats.job !== 'Swordsman') return;
    // finish the fight beat first: freeze nearby foes in place while the page plays
    this.cutscene.play(mirrorJobPages(this), () => {
      P.stats.mirrorUnlocked = true; P.stats.title = 'Mirror Blade'; this.flags.mirrorStage = 3;
      P.recalc(); P.hp = P.maxHp; P.mp = P.maxMp;
      sfx.levelUp();
      this.vfx.pillar(P.pos.clone().setY(0), 0xe8f6ff, { radius: 1.4, height: 16, dur: 1.4 });
      this.vfx.ring(P.pos.clone().setY(0), 0xffffff, { r0: 0.3, r1: 6, dur: 0.7 });
      this.ui.banner('HIDDEN JOB', 'MIRROR BLADE', 'gold', 2600);
      this.ui.system('Perfect parry kini <b>memantulkan damage</b> & memanggil <b>bayangan cermin</b>.', 'origin', 4000);
      this.save();
    });
  }
  onMasteryUp(id, m) {
    const sk = SKILL_BY_ID[id];
    this.ui.system(`Mastery <b>${sk.name}</b> naik: <span style="color:#ffd84a">${'★'.repeat(m)}</span>${m >= 5 ? ' <b>MAX</b>' : ''}`, m >= 5 ? 'origin' : '', 2400);
    if (m >= 5) {
      const f = SKILLS.fusion.find((x) => x.from.includes(id) && !this.player.stats.fused.includes(x.id));
      if (f && this.flags.originSeen) setTimeout(() => this.ui.system(`◆ Bahan fusion siap: <b>${sk.name}</b> → <b class="r-origin">${f.name}</b>. Buka menu <b>SK</b>.`, 'origin', 3600), 900);
    }
  }
  fuse(id) {
    const P = this.player, f = SKILL_BY_ID[id];
    if (!f || P.stats.fused.includes(id)) return;
    const ok = f.from.every((k) => P.knows(k) && P.mastery(k) >= 5);
    const frag = P.inv.find((x) => x.id === 'frag_origin');
    if (!ok || !frag) { sfx.denied(); this.ui.system('Syarat fusion belum terpenuhi.', 'warn', 1600); return; }
    frag.n--; if (frag.n <= 0) P.inv.splice(P.inv.indexOf(frag), 1);
    P.stats.fused.push(id);
    this.cutscene.play(fusionPages(this, f, f.from.map((k) => SKILL_BY_ID[k].name)), () => {
      if (!f.passive) {
        // slot it where its first ingredient sat (or the first empty slot)
        const sl = P.stats.slots; let i = sl.indexOf(f.from[0]); if (i < 0) i = sl.indexOf(f.from[1]); if (i < 0) i = Math.max(0, sl.indexOf(null)); if (i < 0) i = 3;
        sl[i] = id; P.refreshSkills();
        this.ui.system(`<b class="r-origin">${f.name}</b> dipasang di slot ${i + 1}.`, 'origin', 3000);
      } else this.ui.system(`Pasif <b class="r-origin">${f.name}</b> aktif.`, 'origin', 3000);
      this.vfx.pillar(P.pos.clone().setY(0), 0xff7dd8, { radius: 1.3, height: 14, dur: 1.2 });
      this.save();
    });
  }
  onLevelUp(lv) {
    sfx.levelUp();
    this.bots?.event('level', lv);
    this.ui.banner('LEVEL UP!', `Lv. ${lv}  ·  +5 Stat Point`, 'gold', 2000);
    const p = this.player.pos;
    this.vfx.pillar(p, 0xffd84a, { radius: 1.1, height: 12, dur: 1.1 });
    this.vfx.ring(p, 0xffd84a, { r0: 0.3, r1: 4, dur: 0.6 });
    this.vfx.burst(p.clone().setY(1), 0xffe9a0, 30, 5, 1, 0.3, -3);
    let k = 0;
    for (const sk of SKILLS.swordsman) if (sk.lv === lv) {
      setTimeout(() => this.ui.system(sk.passive ? `Skill pasif terbuka: <b>${sk.name}</b>` : `Skill baru terbuka: <b>${sk.name}</b><br><small>Pasang lewat menu <b>SK</b> (4 slot).</small>`, '', 3400), 700 + k++ * 900);
    }
    this.ui.refreshSkillIcons();
  }
  onBossPhase2(b) {
    this.ui.banner('FASE 2', '"Kalau begitu… terbakarlah bersamaku!"', 'red', 2400);
    this.slowMo(0.35, 0.8);
    for (const p of this.fireWaves) p.hit = true;
  }
  onPlayerDeath() {
    this.stats.deaths++;
    this.onMirrorBroken();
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
    this.skillfx.clear(); this.setZenith(false);
    if (this.stage === 'trial') { P.revive(this.checkpoint); this.endTrial(false); return; }
    if ((this.stage === 'hall' || this.stage === 'f2nave') && this.waves) { this.waves.queue.unshift(...alive.map((e) => e.type)); this.waves.spawnT = 2.5; }
    if (this.stage === 'f2crypt') { this.stage = 'f2naveClear'; this.world.setGate('f2CryptEntry', true); this.bossTarget = null; }
    if (this.stage === 'f2altar') { this.stage = 'f2cryptClear'; this.world.setGate('f2AltarEntry', true); this.bossTarget = null; }
    this.clearEnemyShots();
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
    if (L.kind === 'gold') { const amt = Math.round(L.amount * this.bots.goldMul()); P.stats.gold += amt; sfx.coin(); this.ui.damageNumber(P.pos, 2, `+${amt} G`, 'gold'); return; }
    this.addItem(L.id);
  }
  addItem(id, silent) {
    const P = this.player, it = ITEMS[id], R = RARITY[it.rarity];
    const stack = ['consumable', 'material'].includes(it.slot) && P.inv.find((s) => s.id === id);
    if (stack) stack.n++; else P.inv.push({ id, n: 1 });
    if (silent) return;
    sfx.pickup(it.rarity);
    this.ui.system(`Mendapatkan <b class="r-${R.key}">${it.icon} ${it.name}</b> <small>[${R.name}]</small>`, it.rarity >= 5 ? 'origin' : '', 2600);
    // auto-equip clear upgrades (mobile convenience) — only within the current job's weapon type
    if (it.slot === 'weapon' && weaponType(id) !== P.wtype) {
      if (!P.stats.multiJob) this.ui.system(`<small>${it.name}: senjata Job lain. Belum bisa dipakai…</small>`, '', 2200);
    } else if (['weapon', 'armor'].includes(it.slot)) {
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
    else if (s === 'cleared') this.ui.setQuest(main, [{ text: 'Lantai 1 selesai!', done: true }, { text: 'Portal <b>Trial of Echoes</b> terbuka' }]);
    else if (s === 'f2entry') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Masuki Aula Tenggelam (utara)' }]);
    else if (s === 'f2nave') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: `Bersihkan Aula Tenggelam · Wave ${w.idx + 1}/${w.list.length}` }, { text: `Sisa monster: ${w.queue.length + this.enemies.filter((e) => !e.dead && !e.boss).length}` }]);
    else if (s === 'f2naveClear') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Aula Tenggelam dibersihkan', done: true }, { text: 'Masuki Kripta (utara)' }]);
    else if (s === 'f2crypt') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Kalahkan Ossian, the Hollow Bellringer' }]);
    else if (s === 'f2cryptClear') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Bellringer dikalahkan', done: true }, { text: 'Hadapi Sang Pengantin' }]);
    else if (s === 'f2altar') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Kalahkan The Mourning Bride' }]);
    else if (s === 'f2cleared') this.ui.setQuest('[ LANTAI 2 ] Sunken Catacombs', [{ text: 'Lantai 2 selesai!', done: true }, { text: 'Lantai 3 masih tersegel' }]);
    else if (s === 'trial') { const T = this.trial; this.ui.setQuest('[ TRIAL OF ECHOES ]', [{ text: `Gelombang ${T.wave}${T.boss ? ' · ECHO BOSS' : ''}` }, { text: `Sisa: ${T.queue.length + this.enemies.filter((e) => !e.dead).length} · Rekor ${this.flags.trialBest || 0}` }]); }
    if (this.flags.floor1Cleared && s !== 'cleared' && s !== 'trial' && (s === 'intro' || s === 'entrance')) this.ui.el.quest.innerHTML += `<div style="color:#9ff0ff">◈ Portal Trial of Echoes ada di halaman menara</div>`;
    if (['intro', 'entrance', 'cleared', 'hallClear', 'pitClear'].includes(s) && this.player.pos.z > -1) this.ui.el.quest.innerHTML += `<div style="color:#ffd8a0">⌂ Kota (selatan): toko · tempa · bounty</div>`;
    if (this.flags.floor1Cleared && !this.player.stats.multiJob) this.ui.el.quest.innerHTML += `<div style="color:#ffd27a">★ Paman Dorr ingin bicara (halaman menara)</div>`;
    if (this.player.stats.job === 'Swordsman' && (this.flags.mirrorStage || 0) > 0) this.ui.el.quest.innerHTML += `<div style="color:#e8f6ff">✧ [Hidden] Cermin ${this.flags.mirrorStage}/3 · Parry beruntun ${this.mirrorStreak}/30</div>`;
    if (s.startsWith('f2') && this.flags.bellHint && !this.flags.ossuary) this.ui.el.quest.innerHTML += `<div style="color:#9ffff0">✦ [Hidden] Tiga lonceng di Aula Tenggelam…</div>`;
    if (this.flags.floor1Cleared && !s.startsWith('f2') && s !== 'trial' && !this.flags.floor2Cleared) this.ui.el.quest.innerHTML += `<div style="color:#5fffe0">▼ Tangga Lantai 2: portal hijau di halaman menara</div>`;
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
    if (this.stage === 'hall' || this.stage === 'f2nave') this.runWaves(dt);
    this.directorF2(dt);
    if (this.stage === 'trial') this.runTrial(dt);
    // hidden hint when near the cracked wall
    if (!this.flags.hiddenHint && W.breakables.some((b) => b.name === 'secretWall' && P.pos.distanceTo(b.pos) < 9) && this.stage !== 'intro') {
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
      const pos = this.world.randomIn(w.room || 'hall', 3, P.pos, 7);
      this.enemies.push(new Enemy(this, type, pos, { alerted: true }));
      w.spawnT = 0.3;
      this.updateQuest();
    }
    if (!w.queue.length && !alive.length) {
      w.gap += dt;
      if (w.gap > 1.8) {
        w.gap = 0; w.idx++;
        if (w.idx >= w.list.length && w.onDone) { this.waves = null; this.maxTokens = 2; w.onDone(); }
        else if (w.idx >= w.list.length) {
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
    if (this.stage === 'trial') {
      this.slowMo(0.25, 1); this.flash(0.4, '#dff8ff'); this.shake(0.5, 0.6);
      this.vfx.pillar(b.pos.clone().setY(0), 0x9ff0ff, { radius: 2.2, height: 18, dur: 1.4 });
      this.ui.banner('ECHO DIKALAHKAN', b.name, 'gold', 2200);
      setMusicMode('combat');
      return;
    }
    this.slowMo(0.2, 1.4); this.flash(0.6, '#ffffff'); this.shake(0.6, 0.8);
    this.vfx.pillar(b.pos, b.type === 'ignar' ? 0xff5a2a : 0xffa024, { radius: 2.4, height: 20, dur: 1.6 });
    setMusicMode('explore');
    if (b.type === 'bellringer') {
      this.stage = 'f2cryptClear'; this.flags.f2 = 'cryptClear';
      this.world.setGate('f2CryptEntry', true); this.world.setGate('f2CryptExit', true);
      this.ui.banner('MINI BOSS DIKALAHKAN', 'Ossian, the Hollow Bellringer', 'gold', 2600);
      this.checkpoint.set(0, 0, 298); this.save();
    } else if (b.type === 'bride') {
      this.stage = 'f2cleared'; this.flags.f2 = 'cleared';
      for (const k of ['f2NaveExit', 'f2CryptEntry', 'f2CryptExit', 'f2AltarEntry']) this.world.setGate(k, true);
      this.ui.banner('FLOOR 2 CLEARED', 'Sang Pengantin akhirnya beristirahat', 'gold', 3200);
      this.world.f2Door.material.color.setRGB(0.4, 2.6, 2.4);
      const firstClear = !this.flags.floor2Cleared; this.flags.floor2Cleared = true;
      const where = b.pos.clone().setY(0);
      this.bots?.event('bride', this);
      setTimeout(() => this.cutscene.play(brideDefeatPages(this, where), () => {
        if (firstClear) { this.addItem('frag_origin'); this.player.stats.title = this.player.stats.title === 'Harapan Keluarga Viar' ? this.player.stats.title : 'Pemecah Kerudung'; }
        this.makePortal(-4.5, 344, 'home');
        this.showResults('SUNKEN CATACOMBS', 'Chapter 2 selesai. Lantai 3 (Ashen Forest) masih tersegel… untuk sekarang.');
      }), 1800);
    } else if (b.type === 'warden') {
      this.stage = 'pitClear';
      this.world.setGate('pitEntry', true); this.world.setGate('pitExit', true);
      this.ui.banner('MINI BOSS DIKALAHKAN', 'Gorrath, the Chain Warden', 'gold', 2600);
      this.checkpoint.set(0, 0, 100);
      this.save();
    } else if (b.type === 'ignar') {
      this.stage = 'cleared';
      this.openAllGates();
      this.bots?.event('ignar', this);
      this.ui.banner('FLOOR 1 CLEARED', 'Gerbang Pertama telah terbuka', 'gold', 3200);
      this.world.bossDoor.seam.material = glow(0x57c7ff, 3);
      this.flags.floor1Cleared = true;
      const where = b.pos.clone().setY(0);
      const firstClear = !this.flags.ignarFrag; this.flags.ignarFrag = true;
      setTimeout(() => this.cutscene.play(ignarDefeatPages(this, where), () => {
        if (firstClear) { this.addItem('frag_origin'); this.flags.originSeen = true; }
        this.makePortal(0, 124); this.makePortal(4.5, 4.5); this.makePortal(-4.5, 4.5, 'f2'); this.makePortal(0, 146, 'f2');
        setTimeout(() => this.ui.system('[ SYSTEM ] Tangga ke <b>Lantai 2</b> terbuka (portal hijau di arena & halaman menara).', '', 4200), 600);
        this.showResults();
      }), 1800);
    }
    this.updateQuest();
  }
  showResults(floorName = 'HALL OF GLOOM', note) {
    const s = this.stats;
    const score = (s.perfectParries * 3) + (s.maxCombo) - (s.damageTaken / 40) - s.deaths * 20 + Math.max(0, 900 - s.time) / 10;
    const rank = score > 140 ? 'S' : score > 90 ? 'A' : score > 45 ? 'B' : 'C';
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60).toString().padStart(2, '0');
    this.paused = true; this.resultsOpen = true; this.input.reset();
    this.save();
    this.ui.results(`<div class="results">
      <div class="rank">${rank}</div>
      <div class="big">${floorName}</div>
      <table>
        <tr><td>Waktu</td><td>${mm}:${ss}</td></tr>
        <tr><td>Monster dikalahkan</td><td>${s.kills}</td></tr>
        <tr><td>Perfect Parry</td><td>${s.perfectParries} (beruntun ${s.maxParryStreak})</td></tr>
        <tr><td>Kombo tertinggi</td><td>${s.maxCombo}</td></tr>
        <tr><td>Damage diterima</td><td>${Math.round(s.damageTaken)}</td></tr>
        <tr><td>Mati</td><td>${s.deaths}</td></tr>
        <tr><td>Level akhir</td><td>${this.player.stats.level}</td></tr>
      </table>
      <div class="st-note">${note || 'Chapter 1 selesai. Portal <b>Trial of Echoes</b> terbuka. Tangga ke <b>Lantai 2</b> juga terbuka!'}</div>
      <button class="sys-btn" data-do="trial">TRIAL OF ECHOES</button>
      <button class="sys-btn ghost" data-do="town">⌂ KE KOTA</button>
      <button class="sys-btn ghost" data-do="continue">JELAJAH</button>
      <button class="sys-btn ghost" data-do="restart">MAIN LAGI</button>
    </div>`);
  }

  // ---------------- Day 6: Floor 2 — Sunken Catacombs ----------------
  enterFloor2() {
    const P = this.player, W = this.world;
    if (this.trial || P.dead) return;
    for (const e of this.enemies) if (!e.dead) { e.releaseToken(); e.remove(); }
    this.enemies = []; this.tokens = 0; this.fireWaves.length = 0; this.bossTarget = null; this.waves = null; this.clearEnemyShots();
    P.action = null; P.vy = 0; P.pos.set(0, 0, 207.5); P.yaw = P.targetYaw = 0; P.grounded = true;
    this.cam.yaw = PI; this.checkpoint.set(0, 0, 207.5);
    const f = this.flags.f2;
    this.stage = f === 'cleared' ? 'f2cleared' : f === 'cryptClear' ? 'f2cryptClear' : f === 'naveClear' ? 'f2naveClear' : 'f2entry';
    const open = { f2NaveExit: !!f, f2CryptEntry: true, f2CryptExit: f === 'cryptClear' || f === 'cleared', f2AltarEntry: true };
    for (const k in open) { const G = W.gates[k]; G.open = open[k]; G.rect.on = !open[k]; G.g.position.y = open[k] ? 4.4 : 0; }
    if (this.flags.ossuary) W.openOssuary(true);
    if (!this.portals.some((p) => p.kind === 'home' && p.pos.z < 220)) this.makePortal(-6, 209, 'home');
    if (this.flags.floor2Cleared) this.makePortal(-4.5, 344, 'home');
    this.flash(0.8, '#bffff4'); sfx.gate(); setMusicMode('explore');
    this.ui.banner('LANTAI 2', 'SUNKEN CATACOMBS', '', 2400);
    if (!this.flags.f2Seen) {
      this.flags.f2Seen = true;
      setTimeout(() => this.ui.dialog([
        ['', 'Tangga batu itu berakhir di air setinggi mata kaki. Dingin, dan berbau garam, padahal laut ratusan kilometer jauhnya.', 'narr'],
        ['Mah Mate Viar', 'Lantai dua… Di sini dulu Ayah sempat lewat juga, kan?'],
        ['ORIGIN SYSTEM', '[ LANTAI 2 · SUNKEN CATACOMBS ]\nMusuh baru: Drowned (cengkeraman MERAH), Crypt Ghoul (cepat), Grave Wisp (menembak dari jauh: tembakannya bisa di-PARRY).'],
      ]), 900);
    }
    this.updateQuest(); this.save();
  }
  directorF2(dt) {
    const P = this.player, W = this.world;
    if (this.stage === 'f2entry' && P.pos.z > 230) {
      this.stage = 'f2nave'; this.checkpoint.set(0, 0, 229);
      this.ui.banner('AULA TENGGELAM', 'Bersihkan aula', '', 2000); setMusicMode('combat'); this.maxTokens = 3;
      this.waves = { idx: 0, spawnT: 1.2, gap: 0, room: 'f2nave', list: [
        [['drowned', 4], ['ghoul', 3]],
        [['drowned', 4], ['wisp', 3], ['ghoul', 3]],
        [['drowned', 5], ['wisp', 4], ['ghoul', 4]],
      ], queue: [], onDone: () => {
        this.stage = 'f2naveClear'; this.flags.f2 = this.flags.f2 || 'naveClear';
        W.setGate('f2NaveExit', true); setMusicMode('explore');
        this.ui.banner('CLEAR', 'Aula Tenggelam', 'gold', 2000); this.ui.system('Gerbang utara terbuka.', '', 2600);
        this.checkpoint.set(0, 0, 262); this.save();
      } };
      this.loadWave(); this.updateQuest();
    }
    if (this.stage === 'f2naveClear' && P.pos.z > 281) {
      this.stage = 'f2crypt'; this.checkpoint.set(0, 0, 274); W.setGate('f2CryptEntry', false);
      const first = !this.flags.bellringerMet; this.flags.bellringerMet = true;
      const b = new Enemy(this, 'bellringer', new THREE.Vector3(0, 0, 293), { alerted: true, yaw: PI, instant: true });
      this.enemies.push(b); this.bossTarget = b;
      const go = () => { sfx.roar(); this.shake(0.5, 1); setMusicMode('boss'); this.ui.banner('OSSIAN', `${b.D.title} · Lv.${b.level}`, 'red', 2400); this.updateQuest(); };
      if (first) this.cutscene.play(bellringerPages(this, b), go); else go();
    }
    if (this.stage === 'f2cryptClear' && P.pos.z > 317) {
      this.stage = 'f2altar'; this.checkpoint.set(0, 0, 309); W.setGate('f2AltarEntry', false);
      const first = !this.flags.brideMet; this.flags.brideMet = true;
      const b = new Enemy(this, 'bride', new THREE.Vector3(0, 0, 340), { alerted: true, yaw: PI, instant: true });
      this.enemies.push(b); this.bossTarget = b;
      const go = () => { sfx.roar(); this.shake(0.7, 1.4); setMusicMode('boss'); this.ui.banner('THE MOURNING BRIDE', `${b.D.title} · Lv.${b.level}`, 'red', 2600); this.updateQuest(); };
      if (first) this.cutscene.play(bridePages(this, b), go); else go();
    }
    // Origin eye: the bells
    if (!this.flags.bellHint && !this.flags.ossuary && W.bells?.some((B) => P.pos.distanceTo(B.pos) < 5.5)) {
      this.flags.bellHint = true;
      this.ui.system('[ Mata Origin ] Tiga lonceng, satu nada yang hilang.<br><small>Bunyikan ketiganya dalam satu tarikan napas (serang loncengnya).</small>', 'origin', 4600);
    }
    // the lantern altar (hidden piece)
    if (this.flags.ossuary && !this.flags.lanternTaken && Math.hypot(P.pos.x - 30, P.pos.z - 246) < 3.2 && !this.ui.dialogQueue) {
      this.flags.lanternTaken = true;
      this.ui.dialog([
        ['', 'Di tengah osuarium, sebuah lentera menyala di bawah lapisan air tipis. Apinya tidak padam.', 'narr'],
        ['???', '…Kau bukan dia. Tapi matamu… biru yang sama.'],
        ['', 'Suara perempuan. Lembut, jauh, seperti dari dasar sumur.', 'narr'],
        ['???', 'Kalau kau bertemu dengannya di puncak… katakan aku masih menunggu. Bawa lentera ini.'],
        ['ORIGIN SYSTEM', '[ HIDDEN PIECE ]\nLantern of the Drowned [Origin] didapat.\nFragment of Origin ×1.'],
      ], () => {
        this.addItem('lantern_drowned'); this.addItem('frag_origin');
        this.vfx.pillar(new THREE.Vector3(30, 0, 246), 0x5fffe0, { radius: 1.6, height: 14, dur: 1.4 });
        this.save();
      });
    }
  }
  onBellRung(lit, n) {
    if (lit < n) this.ui.system(`Lonceng berdentang… <b>${lit}/${n}</b>`, '', 1400);
  }
  onOssuaryOpen() {
    this.flags.ossuary = true;
    this.ui.banner('HIDDEN PIECE', 'Jeruji timur terbuka: Osuarium Tersembunyi', '', 3000);
    this.ui.system('[ HIDDEN PIECE DITEMUKAN ]<br>Ruang tersembunyi: <b class="r-origin">Osuarium</b>', 'origin', 4200);
    this.save();
  }
  summonAdds(boss, type, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2, p = new THREE.Vector3(boss.pos.x + Math.cos(a) * 5, 0, boss.pos.z + Math.sin(a) * 5);
      if (!this.world.walkable(p.x, p.z, 0.6)) continue;
      const e = new Enemy(this, type, p, { alerted: true, level: Math.max(ENEMIES[type].level, boss.level - 6) }); if (boss.echo) e.echo = true;
      this.enemies.push(e);
    }
    this.ui.system('Sang Pengantin memanggil arwah-arwah tamu undangannya…', 'warn', 2200);
  }
  // enemy projectiles (wisp bolts, bride volleys): parryable unless red
  spawnEnemyShot(e, a, yaw) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow(e.type === 'bride' ? 0xd0b8ff : 0x5fffe0, 2.4));
    const pos = new THREE.Vector3(e.pos.x + Math.sin(yaw) * 0.8, e.type === 'wisp' ? e.pos.y + 1.25 : 1.4, e.pos.z + Math.cos(yaw) * 0.8);
    m.position.copy(pos); this.scene.add(m);
    this.enemyShots.push({ m, pos, dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), speed: a.shot.speed, t: 0, life: 2.4, owner: e, a });
  }
  updateEnemyShots(dt) {
    const P = this.player;
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i]; s.t += dt;
      s.pos.addScaledVector(s.dir, s.speed * dt); s.pos.y += (1.1 - s.pos.y) * Math.min(1, dt * 3);
      s.m.position.copy(s.pos); s.m.scale.setScalar(1 + Math.sin(s.t * 30) * 0.12);
      if (Math.random() < 0.7) this.vfx.embers(s.pos, s.owner.type === 'bride' ? 0xd0b8ff : 0x5fffe0, 1, 0.15, 0.3, 0.2, 0.2);
      let end = s.t > s.life || !this.world.walkable(s.pos.x, s.pos.z, 0.1);
      if (!end && !P.dead && Math.hypot(P.pos.x - s.pos.x, P.pos.z - s.pos.z) < 0.55 + P.radius && P.pos.y < 1.7) {
        const e = s.owner, lvF = Math.min(1.35, Math.max(0.75, 1 + (e.level - P.stats.level) * 0.04));
        P.receive(e, s.a, e.atk * s.a.mult * lvF * (100 / (100 + P.def)));
        end = true;
      }
      if (end) { this.vfx.burst(s.pos, 0x9ffff0, 8, 3, 0.3, 0.25, 4); this.scene.remove(s.m); s.m.geometry.dispose(); this.enemyShots.splice(i, 1); }
    }
  }
  clearEnemyShots() { for (const s of this.enemyShots) { this.scene.remove(s.m); s.m.geometry.dispose(); } this.enemyShots.length = 0; }

  // ---------------- Trial of Echoes (endless post-clear arena) ----------------
  makePortal(x, z, kind = 'trial') {
    if (this.portals.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 1)) return;
    const C = { trial: [0x9ff0ff, 0xc4a8ff, 0x5fd8ff], f2: [0x5fffe0, 0x2a8a8a, 0x3affd0], home: [0xffd27a, 0xffb46a, 0xffc070] }[kind];
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 8, 40), glow(C[0], 2.4));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.04, 6, 40), glow(C[1], 2.2));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: C[2], transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.18, 24), toon(0x1c2436));
    for (const m of [ring, ring2, disc]) m.position.y = 1.55;
    base.position.y = 0.09;
    g.add(ring, ring2, disc, base); g.position.set(x, 0, z);
    this.scene.add(g); this.world.circles.push({ x, z, r: 1.1 });
    const pos = new THREE.Vector3(x, 0, z);
    const P = this.player;
    const p = { pos, mesh: g, t: 0, update: (dt) => {
      p.t += dt; ring.rotation.z += dt * 0.8; ring2.rotation.z -= dt * 1.3;
      g.rotation.y = Math.atan2(P.pos.x - x, P.pos.z - z);
      disc.material.opacity = 0.26 + Math.sin(p.t * 3) * 0.08;
      if (Math.random() < dt * 8) this.vfx.embers(pos.clone().setY(0.4), C[0], 1, 1.1, 1.4, 0.16, 1.2);
    }, kind };
    this.portals.push(p);
  }
  startTrial() {
    const P = this.player;
    if (this.trial || P.dead) return;
    this.clearEnemyShots();
    if (this.enemies.some((e) => !e.dead && e.boss)) { this.ui.system('Selesaikan pertarungan ini dulu.', 'warn', 1600); return; }
    for (const e of this.enemies) if (!e.dead) { e.releaseToken(); e.remove(); }
    this.enemies = []; this.tokens = 0; this.fireWaves.length = 0; this.bossTarget = null;
    P.action = null; P.spinAngle = 0; P.iframes = 0; this.skillfx.clear(); this.setZenith(false);
    this.trial = { wave: 0, queue: [], spawnT: 2.2, gap: 0, boss: false, prevStage: this.stage, prevPos: P.pos.clone(), prevCheck: this.checkpoint.clone(), gates: { arenaEntry: this.world.gates.arenaEntry?.open } };
    this.stage = 'trial';
    P.pos.set(0, 0, 118); P.yaw = 0; P.vy = 0; P.pos.y = 0;
    this.checkpoint.set(0, 0, 118);
    this.world.setGate('arenaEntry', false);
    this.world.zoneOverride = 'echo';
    this.cam.yaw = PI;
    this.maxTokens = 3;
    this.flash(0.8, '#dff8ff'); sfx.origin();
    this.ui.banner('TRIAL OF ECHOES', 'Gema Lantai 1 · Tanpa akhir', '', 2400);
    setMusicMode('combat');
    this.nextTrialWave();
  }
  nextTrialWave() {
    const T = this.trial, L = this.player.stats.level;
    T.wave++;
    T.boss = T.wave % 5 === 0;
    const lv = Math.max(1, L - 1 + Math.floor(T.wave / 3));
    T.lv = lv;
    T.queue = [];
    if (T.boss) { const f2 = this.flags.floor2Cleared && T.wave >= 15; const bt = T.wave % 10 === 0 ? (f2 ? 'bride' : 'ignar') : (f2 ? 'bellringer' : 'warden'); T.queue.push({ type: bt, lv: Math.max(lv + 2, ENEMIES[bt].level - 2) }); }
    const n = T.boss ? 3 + Math.floor(T.wave / 5) : Math.min(16, 6 + T.wave * 2);
    let pool = T.wave < 2 ? ['gloomling'] : T.wave < 4 ? ['gloomling', 'gloomling', 'grunt', 'hound'] : ['gloomling', 'grunt', 'grunt', 'hound', 'hound'];
    if (T.wave >= 8 && this.flags.f2Seen) pool = pool.concat(['drowned', 'ghoul', 'wisp']);
    for (let i = 0; i < n; i++) T.queue.push({ type: pool[Math.floor(Math.random() * pool.length)], lv });
    T.spawnT = 1.4;
    this.ui.system(`Gelombang <b>${T.wave}</b> · Gema Lv.${lv}${T.boss ? ' · <b style="color:#ff8a8a">ECHO BOSS</b>' : ''}`, 'warn', 2400);
    this.updateQuest();
  }
  runTrial(dt) {
    const T = this.trial, P = this.player;
    const alive = this.enemies.filter((e) => !e.dead);
    T.spawnT -= dt;
    if (T.queue.length && T.spawnT <= 0 && alive.length < 10) {
      const q = T.queue.shift(), D = ENEMIES[q.type];
      const pos = D.boss ? new THREE.Vector3(0, 0, 140) : this.world.randomIn('arena', 3, P.pos, 6);
      if (D.boss) this.clearEnemyShots();
      const e = new Enemy(this, q.type, pos, { alerted: true, level: q.lv, instant: D.boss, yaw: D.boss ? PI : undefined });
      e.echo = true; e.name = 'Echo of ' + D.name.split(',')[0];
      this.enemies.push(e);
      if (D.boss) {
        this.bossTarget = e; sfx.roar(); setMusicMode('boss'); this.shake(0.5, 1);
        this.ui.banner(e.name.toUpperCase(), `ECHO · Lv.${e.level}`, 'red', 2200);
        this.vfx.pillar(pos, 0x9ff0ff, { radius: 2, height: 16, dur: 1 });
      }
      T.spawnT = 0.35;
      this.updateQuest();
    }
    if (!T.queue.length && !alive.length) {
      T.gap += dt;
      if (T.gap > 1.6) {
        T.gap = 0;
        if (T.wave > (this.flags.trialBest || 0)) { this.flags.trialBest = T.wave; this.bots.event('trial', T.wave); }
        this.town.event('trial', T.wave);
        const gold = 40 + T.wave * 25; P.stats.gold += gold;
        this.ui.damageNumber(P.pos, 2.2, `+${gold} G`, 'gold');
        P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.25); P.mp = Math.min(P.maxMp, P.mp + P.maxMp * 0.4);
        if (T.wave % 5 === 0) {
          this.addItem('frag_origin'); this.addItem('potion', true); this.addItem('potion', true);
          if (P.stats.multiJob) { // a weapon for some job, rarer ones on later waves
            const pool = T.wave >= 15 ? ['storm_glaive', 'silver_lance', 'cinder_scepter', 'grimoire_nine', 'viper_kris', 'twin_nocturne'] : T.wave >= 10 ? ['storm_glaive', 'cinder_scepter', 'viper_kris', 'gloom_rod'] : ['iron_pike', 'gloom_rod', 'viper_kris'];
            const opts = pool.filter((id) => !P.inv.some((x) => x.id === id));
            if (opts.length) setTimeout(() => this.addItem(opts[Math.floor(Math.random() * opts.length)]), 900);
          }
          this.ui.banner(`GELOMBANG ${T.wave} SELESAI`, '◆ Fragment of Origin', 'gold', 2400);
          this.save();
        } else this.ui.banner(`GELOMBANG ${T.wave}`, 'Selesai · HP +25% · MP +40%', '', 1500);
        this.nextTrialWave();
      }
    }
    if (Math.random() < dt * 2) this.updateQuest();
  }
  endTrial(cleared) {
    const T = this.trial; if (!T) return;
    const P = this.player;
    for (const e of this.enemies) if (!e.dead) { e.releaseToken(); e.remove(); }
    this.enemies = this.enemies.filter((e) => e.dead);
    this.tokens = 0; this.fireWaves.length = 0; this.bossTarget = null; this.skillfx.clear();
    this.world.zoneOverride = null;
    if (T.prevStage === 'cleared') this.openAllGates(); else if (T.gates.arenaEntry) this.world.setGate('arenaEntry', true);
    this.trial = null; this.stage = T.prevStage; this.maxTokens = 2;
    P.pos.copy(T.prevPos); P.pos.y = 0; this.world.unstick(P.pos, P.radius); this.checkpoint.copy(T.prevCheck);
    setMusicMode('explore');
    const reached = cleared ? T.wave - 1 : T.wave - 1;
    this.flags.trialBest = Math.max(this.flags.trialBest || 0, reached);
    this.save(); this.updateQuest();
    this.paused = true; this.resultsOpen = true; this.input.reset();
    this.ui.results(`<div class="results">
      <div class="big">TRIAL OF ECHOES</div>
      <table>
        <tr><td>Gelombang selesai</td><td>${reached}</td></tr>
        <tr><td>Rekor</td><td>${this.flags.trialBest}</td></tr>
        <tr><td>Level</td><td>${P.stats.level}</td></tr>
        <tr><td>Fragment of Origin</td><td>${P.inv.find((x) => x.id === 'frag_origin')?.n || 0}</td></tr>
      </table>
      <div class="st-note">${cleared ? 'Kamu keluar dari Trial.' : 'Viar tumbang… gema memudar.'} Progres level, mastery & item tetap tersimpan.</div>
      <button class="sys-btn" data-do="trial">MASUK LAGI</button>
      <button class="sys-btn ghost" data-do="town">⌂ KE KOTA</button>
      <button class="sys-btn ghost" data-do="continue">JELAJAH</button>
    </div>`, 'TRIAL SELESAI');
  }

  // ---------------- save / load ----------------
  save() {
    const P = this.player;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, stats: P.stats, inv: P.inv, equip: P.equip, flags: { originSeen: !!this.flags.originSeen, bladeReader: !!this.flags.bladeReader, floor1Cleared: !!this.flags.floor1Cleared, ignarFrag: !!this.flags.ignarFrag, trialBest: this.flags.trialBest || 0, mirrorStage: this.flags.mirrorStage || 0, moonfall: !!this.flags.moonfall, f2: this.flags.f2 || null, floor2Cleared: !!this.flags.floor2Cleared, lanternTaken: !!this.flags.lanternTaken, ossuary: !!this.flags.ossuary, bellringerMet: !!this.flags.bellringerMet, brideMet: !!this.flags.brideMet, f2Seen: !!this.flags.f2Seen }, town: this.town.serialize(), bots: this.bots.serialize() })); } catch (_) {}
  }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!d) return;
      const P = this.player;
      Object.assign(P.stats, d.stats); P.inv = d.inv; P.equip = d.equip;
      if (!d.stats.slotsBy) P.stats.slotsBy = { sword: Array.isArray(d.stats.slots) ? d.stats.slots : DEFAULT_SLOTS.sword.slice() };
      Object.assign(this.flags, d.flags || {});
      this.town.restore(d.town);
      this.bots.restore(d.bots);
      for (const n of this.npcs) if (this.town.state.met[n.id]) n.talked = Math.max(1, n.talked);
      P.stats.mastery = P.stats.mastery || {}; P.stats.fused = P.stats.fused || [];
      if (!Array.isArray(P.stats.slots)) P.stats.slots = ['crescent', 'step', 'whirl', 'sky'];
      if (!JOBS[P.stats.job]) P.stats.job = 'Swordsman';
      P.recalc(); P.refreshSkills(); P.hp = P.maxHp; P.mp = P.maxMp;
      if (this.flags.floor1Cleared) { this.makePortal(4.5, 4.5); this.makePortal(-4.5, 4.5, 'f2'); this.makePortal(0, 146, 'f2'); }
      if (this.flags.ossuary) this.world.openOssuary(true);
    } catch (_) {}
  }
  static hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (_) { return false; } }
}
