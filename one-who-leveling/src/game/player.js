// Mah Mate Viar: movement, combo, dodge, perfect parry, skills.
import * as THREE from 'three';
import { buildViar, blankPose, locomotion, samplePose, applyPose, blobShadow } from './models.js';
import { ITEMS, expToNext, SKILL_BY_ID, masteryLevel, MASTERY, JOBS, SKILLS, WEAPON_JOB, weaponType, DEFAULT_SLOTS } from './data.js';
import { buildJobActs, basicFx, onBasicStart, startJobSkill, updateJobAction } from './jobs.js';
import { sfx } from '../engine/audio.js';

const PI = Math.PI;
const BLADE_OUT = PI / 2; // wrist angle that makes the blade continue the arm
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// ---------- Poses (sparse: missing joints come from locomotion) ----------
const P = {
  ready: { shR: [-0.5, 0, -0.35], elR: [-0.6, 0, 0], wrR: [1.2, 0, 0], shL: [-0.2, 0, 0.3], elL: [-0.5, 0, 0] },
  // atk1: horizontal slash right -> left
  a1a: { body: [0.1, 0, 0], spine: [0.05, -1.0, 0], shR: [-0.35, 0, -1.35], elR: [-0.25, 0, 0], wrR: [BLADE_OUT, 0, 0.2], shL: [-0.4, 0, 0.5], elL: [-0.8, 0, 0], hipL: [-0.5, 0, 0.1], hipR: [0.3, 0, -0.1], knL: [0.5, 0, 0], bodyY: -0.08 },
  a1b: { body: [0.18, 0, 0], spine: [0.15, 1.05, 0], shR: [-0.5, 0, -1.25], elR: [-0.1, 0, 0], wrR: [BLADE_OUT, 0, -0.2], shL: [0.3, 0, 0.4], elL: [-0.3, 0, 0], hipL: [-0.7, 0, 0.1], hipR: [0.5, 0, -0.1], knL: [0.6, 0, 0], knR: [0.3, 0, 0], bodyY: -0.14 },
  // atk2: rising backhand left -> right
  a2a: { body: [0.12, 0, 0], spine: [0.1, 0.9, 0.1], shR: [-1.2, 0, 0.75], elR: [-0.9, 0, 0], wrR: [BLADE_OUT + 0.4, 0, 0], shL: [0.2, 0, 0.2], hipL: [0.3, 0, 0], hipR: [-0.6, 0, 0], knR: [0.6, 0, 0], bodyY: -0.12 },
  a2b: { body: [0.05, 0, 0], spine: [-0.1, -1.0, -0.15], shR: [-1.9, 0, -1.3], elR: [-0.1, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [0.4, 0, 0.6], hipL: [0.4, 0, 0], hipR: [-0.7, 0, 0], knR: [0.4, 0, 0], bodyY: -0.04 },
  // atk3: leaping overhead slam
  a3a: { body: [-0.2, 0, 0], spine: [-0.35, -0.2, 0], shR: [-3.0, 0, -0.2], elR: [-0.4, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [-2.7, 0, 0.3], elL: [-0.5, 0, 0], hipL: [-0.9, 0, 0], knL: [1.0, 0, 0], hipR: [0.2, 0, 0], knR: [0.6, 0, 0], bodyY: 0.25 },
  a3b: { body: [0.45, 0, 0], spine: [0.5, 0.1, 0], shR: [-0.7, 0, -0.1], elR: [-0.1, 0, 0], wrR: [BLADE_OUT + 0.2, 0, 0], shL: [-0.6, 0, 0.2], elL: [-0.4, 0, 0], hipL: [-1.1, 0, 0.2], knL: [1.2, 0, 0], hipR: [0.6, 0, -0.1], knR: [1.1, 0, 0], bodyY: -0.38 },
  // parry: blade vertical in front, braced
  parry: { body: [0.05, 0, 0], spine: [0.0, 0.45, 0], shR: [-1.25, 0, 0.45], elR: [-1.1, 0, 0], wrR: [0.75, 0.1, 1.45], shL: [-1.3, 0, -0.55], elL: [-1.0, 0, 0], hipL: [-0.35, 0, 0.15], hipR: [0.35, 0, -0.15], knL: [0.4, 0, 0], knR: [0.4, 0, 0], bodyY: -0.12 },
  riposte: { body: [0.15, 0, 0], spine: [0.1, -0.8, 0], shR: [-0.9, 0, -1.4], elR: [-0.1, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [0.3, 0, 0.5], hipL: [-0.6, 0, 0], knL: [0.5, 0, 0], bodyY: -0.1 },
  dodge: { body: [0.65, 0, 0], spine: [0.4, 0, 0], neck: [-0.4, 0, 0], shR: [0.9, 0, -0.3], elR: [-0.2, 0, 0], wrR: [2.2, 0, 0], shL: [0.9, 0, 0.3], elL: [-0.2, 0, 0], hipL: [-1.2, 0, 0], knL: [1.6, 0, 0], hipR: [0.4, 0, 0], knR: [1.0, 0, 0], bodyY: -0.35 },
  hurt: { body: [-0.25, 0, 0.1], spine: [-0.3, 0.2, 0], neck: [-0.3, 0, 0], shR: [0.3, 0, -0.6], shL: [0.4, 0, 0.7], bodyY: -0.05 },
  thrustA: { body: [0.3, 0, 0], spine: [0.2, -0.5, 0], shR: [0.6, 0, -0.3], elR: [-1.6, 0, 0], wrR: [0.6, 0, 0], shL: [-1.0, 0, 0.4], hipL: [-0.9, 0, 0], knL: [1.1, 0, 0], hipR: [0.5, 0, 0], knR: [0.5, 0, 0], bodyY: -0.3 },
  thrustB: { body: [0.55, 0, 0], spine: [0.3, 0.3, 0], shR: [-1.57, 0, 0], elR: [0, 0, 0], wrR: [1.57, 0, 0], shL: [0.7, 0, 0.4], hipL: [-1.3, 0, 0], knL: [0.3, 0, 0], hipR: [0.8, 0, 0], knR: [0.2, 0, 0], bodyY: -0.25 },
  spin: { body: [0.1, 0, 0], spine: [0.05, 0, 0], shR: [-0.3, 0, -1.45], elR: [0, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [-0.2, 0, 1.3], elL: [-0.2, 0, 0], hipL: [-0.5, 0, 0.25], hipR: [0.5, 0, -0.25], knL: [0.6, 0, 0], knR: [0.6, 0, 0], bodyY: -0.15 },
  leap: { body: [-0.3, 0, 0], spine: [-0.4, 0, 0], shR: [-3.1, 0, -0.1], elR: [-0.3, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [-3.0, 0, 0.1], elL: [-0.3, 0, 0], hipL: [-1.4, 0, 0], knL: [2.0, 0, 0], hipR: [-0.5, 0, 0], knR: [1.8, 0, 0] },
  slam: { body: [0.7, 0, 0], spine: [0.6, 0, 0], shR: [-0.4, 0, -0.05], elR: [0, 0, 0], wrR: [BLADE_OUT + 0.4, 0, 0], shL: [-0.5, 0, 0.1], hipL: [-1.3, 0, 0.2], knL: [1.6, 0, 0], hipR: [0.9, 0, -0.1], knR: [1.7, 0, 0], bodyY: -0.55 },
  cast: { spine: [-0.1, -0.6, 0], shR: [-0.6, 0, -1.6], elR: [-0.3, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [-1.4, 0, 0.3], elL: [-0.2, 0, 0], hipL: [-0.4, 0, 0], knL: [0.4, 0, 0], bodyY: -0.1 },
  castB: { spine: [0.2, 1.1, 0], shR: [-0.6, 0, -1.4], elR: [-0.1, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [0.4, 0, 0.4], hipL: [-0.8, 0, 0], knL: [0.7, 0, 0], bodyY: -0.2 },
  air: { body: [-0.1, 0, 0], spine: [0.15, 0, 0], shR: [-0.6, 0, -0.7], elR: [-0.6, 0, 0], wrR: [1.4, 0, 0], shL: [-0.4, 0, 0.9], elL: [-0.6, 0, 0], hipL: [-1.3, 0, 0.1], knL: [1.9, 0, 0], hipR: [-0.5, 0, -0.1], knR: [1.4, 0, 0], bodyY: 0 },
  iaido: { body: [0.3, 0, 0], spine: [0.25, 0.75, 0], neck: [-0.15, -0.6, 0], shR: [-0.2, 0, 0.55], elR: [-1.5, 0, 0], wrR: [BLADE_OUT + 0.9, 0, 0], shL: [0.15, 0, 0.35], elL: [-1.3, 0, 0], hipL: [-1.0, 0, 0.15], knL: [1.2, 0, 0], hipR: [0.6, 0, -0.1], knR: [0.7, 0, 0], bodyY: -0.38 },
  iaidoB: { body: [0.35, 0, 0], spine: [0.2, -1.2, 0], neck: [0, 0.6, 0], shR: [-0.9, 0, -1.5], elR: [0, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [0.5, 0, 0.7], elL: [-0.4, 0, 0], hipL: [-1.2, 0, 0.1], knL: [0.9, 0, 0], hipR: [0.9, 0, -0.1], knR: [0.4, 0, 0], bodyY: -0.32 },
  domain: { body: [-0.1, 0, 0], spine: [-0.25, 0, 0], neck: [-0.35, 0, 0], shR: [-0.6, 0, -1.5], elR: [-0.2, 0, 0], wrR: [BLADE_OUT, 0, 0], shL: [-0.6, 0, 1.5], elL: [-0.2, 0, 0], hipL: [-0.2, 0, 0.2], hipR: [0.2, 0, -0.2], bodyY: -0.05 },
  dead: { body: [-1.45, 0, 0.1], spine: [-0.1, 0, 0], shR: [-2.6, 0, -0.6], shL: [-2.6, 0, 0.6], hipL: [0.2, 0, 0.1], hipR: [-0.2, 0, -0.1], bodyY: -0.7 },
};
const k = (t, p, e) => (e ? [t, p, e] : [t, p]);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const linear = (x) => x;

// ---------- Actions ----------
// hits: [{t (0..1), mult, range, arc, heavy}] ; cancel: fraction after which next combo/actions may start
const ACT = {
  atk1: { dur: 0.42, keys: [k(0, P.ready), k(0.3, P.a1a), k(0.52, P.a1b, easeOut), k(1, P.ready)], hits: [{ t: 0.42, mult: 1.0, range: 2.8, arc: 2.6 }], cancel: 0.58, lunge: 5,
          slash: { t: 0.32, roll: -0.12, dir: -1, y: 1.15 } },
  atk2: { dur: 0.42, keys: [k(0, P.ready), k(0.28, P.a2a), k(0.52, P.a2b, easeOut), k(1, P.ready)], hits: [{ t: 0.42, mult: 1.15, range: 2.8, arc: 2.6 }], cancel: 0.58, lunge: 5,
          slash: { t: 0.32, roll: 0.55, dir: 1, y: 1.25 } },
  atk3: { dur: 0.62, keys: [k(0, P.ready), k(0.35, P.a3a), k(0.55, P.a3b, easeOut), k(0.85, P.a3b), k(1, P.ready)], hits: [{ t: 0.52, mult: 1.9, range: 3.0, arc: 2.0, heavy: true }], cancel: 0.75, lunge: 7,
          slash: { t: 0.42, roll: PI / 2 - 0.15, dir: -1, y: 1.3, radius: 2.4, pitch: 0 } },
  dodge: { dur: 0.34, keys: [k(0, P.dodge), k(0.7, P.dodge), k(1, P.ready)], iframes: 0.3 },
  parry: { dur: 0.42, keys: [k(0, P.parry), k(0.8, P.parry), k(1, P.ready)] },
  riposte: { dur: 0.3, keys: [k(0, P.parry), k(0.4, P.riposte, easeOut), k(1, P.ready)] },
  hurt: { dur: 0.32, keys: [k(0, P.hurt), k(1, P.ready)] },
  potion: { dur: 0.5, keys: [k(0, P.ready), k(0.3, { ...P.ready, shL: [-2.2, 0, 0.6], elL: [-1.8, 0, 0], neck: [-0.4, 0, 0] }), k(1, P.ready)] },
  crescent: { dur: 0.56, keys: [k(0, P.ready), k(0.35, P.cast), k(0.55, P.castB, easeOut), k(1, P.ready)], cancel: 0.7 },
  step: { dur: 0.5, keys: [k(0, P.thrustA), k(0.25, P.thrustA), k(0.35, P.thrustB, easeOut), k(0.85, P.thrustB), k(1, P.ready)], iframes: 0.5, cancel: 0.85 },
  whirl: { dur: 1.05, keys: [k(0, P.spin), k(1, P.spin)], superArmor: true, cancel: 0.95 },
  sky: { dur: 1.35, keys: [k(0, P.ready), k(0.12, P.a3b), k(0.22, P.leap), k(0.5, P.leap), k(0.6, P.slam, linear), k(0.88, P.slam), k(1, P.ready)], iframes: 1.2, cancel: 0.9 },
  // --- aerial / jump moves ---
  launch: { dur: 0.42, keys: [k(0, P.a2a), k(0.4, P.a2b, easeOut), k(1, P.air)], hits: [{ t: 0.3, mult: 1.25, range: 3.3, arc: 2.6, launch: true }], cancel: 0.5, lunge: 7,
            slash: { t: 0.2, roll: 1.3, dir: 1, y: 1.0, radius: 2.4 } },
  air1: { dur: 0.3, keys: [k(0, P.a1a), k(0.45, P.a1b, easeOut), k(1, P.a1b)], hits: [{ t: 0.4, mult: 1.0, range: 2.9, arc: 3.0, air: true }], cancel: 0.55, hover: true, air: true,
          slash: { t: 0.3, roll: -0.12, dir: -1, y: 1.1 } },
  air2: { dur: 0.3, keys: [k(0, P.a2a), k(0.45, P.a2b, easeOut), k(1, P.a2b)], hits: [{ t: 0.4, mult: 1.1, range: 2.9, arc: 3.0, air: true }], cancel: 0.55, hover: true, air: true,
          slash: { t: 0.3, roll: 0.55, dir: 1, y: 1.2 } },
  plunge: { dur: 2.0, keys: [k(0, P.a3a), k(0.06, P.a3a), k(0.12, P.slam, easeOut), k(1, P.slam)], air: true },
  land: { dur: 0.3, keys: [k(0, P.slam), k(1, P.ready)], cancel: 0.45 },
  // --- Day 3 skills ---
  thousand: { dur: 1.3, keys: [k(0, P.ready), k(0.06, P.a1a), k(0.12, P.a1b), k(0.18, P.a2a), k(0.24, P.a2b), k(0.3, P.a1a), k(0.36, P.a1b), k(0.42, P.a2a), k(0.48, P.a2b),
    k(0.54, P.a1a), k(0.6, P.a1b), k(0.66, P.a2a), k(0.72, P.a2b), k(0.8, P.a3a), k(0.88, P.a3b, easeOut), k(1, P.ready)], superArmor: true, cancel: 0.95 },
  rising: { dur: 0.55, keys: [k(0, P.a2a), k(0.3, P.a2b, easeOut), k(1, P.air)], cancel: 0.55 },
  domain: { dur: 0.6, keys: [k(0, P.ready), k(0.4, P.domain, easeOut), k(1, P.ready)], cancel: 0.7 },
  severance: { dur: 0.95, keys: [k(0, P.ready), k(0.3, P.iaido), k(0.43, P.iaido), k(0.5, P.iaidoB, easeOut), k(0.85, P.iaidoB), k(1, P.ready)], superArmor: true, cancel: 0.85 },
  zenith: { dur: 2.1, keys: [k(0, P.ready), k(0.1, P.a3b), k(0.2, P.leap), k(0.5, P.leap), k(0.58, P.slam, linear), k(0.9, P.slam), k(1, P.ready)], iframes: 2.1, cancel: 0.95 },
  tempest: { dur: 1.5, keys: [k(0, P.spin), k(1, P.spin)], superArmor: true, cancel: 0.95 },
  falling: { dur: 2.3, keys: [k(0, P.ready), k(0.1, P.leap), k(0.16, P.air), k(0.24, P.slam), k(0.3, P.air), k(0.48, P.slam), k(0.54, P.air), k(0.72, P.slam), k(0.8, P.leap), k(0.87, P.slam, linear), k(1, P.ready)], iframes: 2.3, cancel: 0.95 },
  dead: { dur: 1.2, keys: [k(0, P.hurt), k(0.4, P.dead, easeOut), k(1, P.dead)] },
};

Object.assign(ACT, buildJobActs(P, k, easeOut, linear, BLADE_OUT));
// MP economy (Day 5 balance): aerial combos are no longer free
/** Bram's enhancement: +10% base and a flat bonus per level */
export const enhAtk = (it, e = 0) => (it.atk ? it.atk + Math.round(it.atk * 0.1 * e) + 2 * e : 0);
export const enhDef = (it, e = 0) => (it.def ? it.def + Math.round(it.def * 0.1 * e) + e : 0);
export const COMBO_MP = { launch: 8, doubleJump: 5, air: 4, plunge: 9 };
const SKILL_MP_MUL = 1.3;
const WRIST = { sword: 1.9, spear: 0.6, staff: -1.25, dagger: 1.9 };
const AIM = { sword: 6.5, spear: 7.5, staff: 14, dagger: 6.5 };

export class Player {
  constructor(game) {
    this.game = game;
    this.rig = buildViar();
    this.obj = this.rig.root;
    this.shadow = blobShadow(0.55);
    game.scene.add(this.obj, this.shadow);
    this.pos = this.obj.position;
    this.yaw = 0; this.targetYaw = 0;
    this.vel = new THREE.Vector3();
    this.speed = 0; this.phase = 0; this.time = 0;
    this.radius = 0.45;
    this.base = blankPose(); this.out = blankPose();
    this.action = null; this.queued = null; this.comboStep = 0; this.comboTimer = 0;
    this.iframes = 0; this.counterTimer = 0; this.dead = false;
    this.cooldowns = { skill0: 0, skill1: 0, skill2: 0, skill3: 0, potion: 0, mpot: 0, dodge: 0 };
    this.skills = [];
    this.hitThisAction = new Set();
    this.parryStreak = 0;
    this.stats = { level: 1, exp: 0, points: 0, STR: 5, AGI: 5, VIT: 5, INT: 5, SEN: 5, gold: 0, job: 'Swordsman', title: '—', mastery: {}, slots: ['crescent', 'step', 'whirl', 'sky'], slotsBy: {}, fused: [], mirrorUnlocked: false, multiJob: false };
    this.inv = [{ id: 'potion', n: 3 }, { id: 'rusty_sword', n: 1 }, { id: 'leather_coat', n: 1 }];
    this.equip = { weapon: 'rusty_sword', armor: 'leather_coat', accessory: null };
    this.cdMax = {};
    this.recalc();
    this.refreshSkills();
    this.hp = this.maxHp; this.mp = this.maxMp;
    this.trailT = 0;
    this.grounded = true; this.vy = 0; this.jumps = 0; this.airStep = 0; this.flipT = 0;
  }

  // ---------------- stats ----------------
  recalc() {
    const s = this.stats, eqIds = ['weapon', 'armor', 'accessory'].map((k) => this.equip[k]).filter((id) => id && ITEMS[id]);
    const eq = eqIds.map((id) => ITEMS[id]);
    s.enh = s.enh || {};
    const bonus = { STR: 0, AGI: 0, VIT: 0, INT: 0, SEN: 0 };
    let watk = 0, def = 0, crit = 0;
    // Origin System: the equipped weapon decides the job
    if (s.job === 'Mirror Blade') s.mirrorUnlocked = true;
    const wt = weaponType(this.equip.weapon);
    const prevType = this.wtype;
    this.wtype = wt;
    s.job = wt === 'sword' && s.mirrorUnlocked ? 'Mirror Blade' : WEAPON_JOB[wt];
    this.jobKey = WEAPON_JOB[wt];
    const J = JOBS[s.job];
    this.treeIds = new Set((SKILLS[J.tree] || []).map((x) => x.id));
    this.equipItem = ITEMS[this.equip.weapon];
    if (!s.slotsBy || typeof s.slotsBy !== 'object') s.slotsBy = {};
    if (!s.slotsBy.sword && Array.isArray(s.slots) && s.slots.length === 4 && s.slots.every((x) => !x || SKILL_BY_ID[x]?.tree === 'swordsman' || (SKILL_BY_ID[x] && !SKILL_BY_ID[x].tree))) s.slotsBy.sword = s.slots;
    if (!Array.isArray(s.slotsBy[wt]) || s.slotsBy[wt].length !== 4) s.slotsBy[wt] = DEFAULT_SLOTS[wt].slice();
    s.slots = s.slotsBy[wt];
    for (const k in J.stats || {}) bonus[k] += J.stats[k];
    this.regen = 0; this.mpRegenMul = 1; this.parryMp = 0;
    for (let i = 0; i < eq.length; i++) {
      const it = eq[i], e = s.enh[eqIds[i]] || 0;
      watk += enhAtk(it, e); def += enhDef(it, e); crit += it.crit || 0; this.regen += it.regen || 0; this.mpRegenMul += it.mpRegen || 0; this.parryMp += it.parryMp || 0;
      for (const k in it.stats || {}) bonus[k] += it.stats[k];
    }
    this.total = { STR: s.STR + bonus.STR, AGI: s.AGI + bonus.AGI, VIT: s.VIT + bonus.VIT, INT: s.INT + bonus.INT, SEN: s.SEN + bonus.SEN };
    const T = this.total;
    const oldMax = this.maxHp, oldMp = this.maxMp;
    this.maxHp = Math.round(110 + T.VIT * 14 + s.level * 12);
    this.maxMp = Math.round(50 + T.INT * 6 + s.level * 4);
    this.atk = Math.round(8 + s.level * 2.5 + T[J.main || 'STR'] * 2.4 + watk);
    this.def = Math.round(T.VIT * 1.5 + def);
    this.critRate = Math.min(0.6, 0.05 + T.AGI * 0.006 + crit / 100);
    this.critDmg = 1.6 + T.SEN * 0.01;
    this.parryWindow = Math.min(0.32, 0.2 + T.SEN * 0.0025) + (J.parry || 0);
    this.mirror = s.job === 'Mirror Blade';
    this.rig.extras.trimMat?.color.set(J.trim).multiplyScalar(1.8);
    for (const k in this.rig.extras.weapons || {}) for (const w of this.rig.extras.weapons[k]) w.visible = k === wt;
    this.atkSpeed = Math.min(1.35, 1 + T.AGI * 0.006);
    this.parryHeal = eq.reduce((a, it) => a + (it.parryHeal || 0), 0);
    if (oldMax) { this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - oldMax)); this.mp = Math.min(this.maxMp, this.mp + Math.max(0, this.maxMp - oldMp)); }
    // weapon visual tint by rarity
    const w = ITEMS[this.equip.weapon];
    if (w && this.rig.extras.weapons) {
      const cols = [0x8fb6d6, 0x6fd4ff, 0x6fd4ff, 0xb569ff, 0xffc94d, 0xff7dd8];
      const c = this.equip.weapon === 'ignar_ember' ? 0xff4a20 : w.origin === 'moonfall' ? 0xc9b2ff : wt === 'sword' ? cols[w.rarity] : w.rarity >= 3 ? cols[w.rarity] : J.color;
      for (const m of this.rig.extras.weapons[wt]) {
        const edge = m.userData.edge; if (!edge) continue;
        if (!edge.userData.ownMat) { edge.material = edge.material.clone(); edge.userData.ownMat = true; }
        edge.material.color.set(c).multiplyScalar(2.4);
      }
    }
    if (prevType && prevType !== wt) { this.comboStep = 0; this.refreshSkills(); }
  }
  gainExp(n) {
    const s = this.stats; s.exp += n;
    let ups = 0;
    while (s.exp >= expToNext(s.level)) { s.exp -= expToNext(s.level); s.level++; s.points += 5; ups++; }
    if (ups) {
      this.recalc(); this.hp = this.maxHp; this.mp = this.maxMp;
      this.game.onLevelUp(s.level);
    }
  }
  skillColor() {
    if (this.equip.weapon === 'ignar_ember') return 0xff5a2a;
    if (this.equip.weapon === 'oath_rogan') return 0xff7dd8;
    if (this.equipItem?.origin === 'moonfall') return 0xc9b2ff;
    return JOBS[this.stats.job]?.color ?? 0x5fd0ff;
  }
  /** pay MP for a combo move; quiet = no warning (used where a free fallback exists) */
  spendMP(n, quiet = false) {
    if (this.mp >= n) { this.mp -= n; return true; }
    if (!quiet) { sfx.denied(); this.game.ui.toastMP(); }
    return false;
  }
  /** a passive is active only while its job is the current one */
  passive(id) { return this.treeIds?.has(id) && this.knows(id); }
  // ---------------- skills / mastery ----------------
  knows(id) {
    const sk = SKILL_BY_ID[id]; if (!sk) return false;
    return sk.fusion ? this.stats.fused.includes(id) : this.stats.level >= sk.lv;
  }
  mastery(id) { return masteryLevel(this.stats.mastery[id]); }
  skillInst(sk) {
    const m = this.mastery(sk.id), k = 1 + 0.07 * (m - 1);
    return { ...sk, mp: Math.round((sk.mp || 0) * SKILL_MP_MUL), mult: (sk.mult || 0) * k, fin: (sk.fin || 0) * k, cd: (sk.cd || 0) * (m >= 5 ? 0.85 : 1), mastery: m };
  }
  addMastery(id, n = 1) {
    const s = this.stats, before = this.mastery(id);
    s.mastery[id] = Math.min(MASTERY[MASTERY.length - 1], (s.mastery[id] || 0) + n);
    const after = this.mastery(id);
    if (after > before) this.game.onMasteryUp?.(id, after);
  }
  refreshSkills() {
    const s = this.stats;
    s.mastery = s.mastery || {}; s.fused = s.fused || [];
    const wt = this.wtype || 'sword';
    if (!s.slotsBy) s.slotsBy = {};
    if (!Array.isArray(s.slots) || s.slots.length !== 4) s.slots = DEFAULT_SLOTS[wt].slice();
    s.slotsBy[wt] = s.slots;
    this.skills = s.slots.map((id) => (id && SKILL_BY_ID[id] && !SKILL_BY_ID[id].passive ? SKILL_BY_ID[id] : null));
    this.game.ui?.refreshSkillIcons?.();
  }

  // ---------------- update ----------------
  update(dt, input, cam) {
    this.time += dt;
    for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.counterTimer = Math.max(0, this.counterTimer - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0 && !this.action) this.comboStep = 0;
    if (!this.dead) {
      this.mp = Math.min(this.maxMp, this.mp + dt * (1.1 + this.total.INT * 0.06) * (this.passive('manaflow') ? 1.4 : 1) * (this.mpRegenMul || 1) * (this.game.bots?.mpMul() || 1));
      if (this.regen && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
    }
    if (this.stealthT > 0) { this.stealthT -= dt; if (this.stealthT <= 0) this.breakStealth(); }

    // ----- input → buffered intent -----
    const g = this.game;
    if (!this.dead && input.enabled) {
      for (const a of input.queue) this.queued = { a, t: 0.4 };
      if (input.held.has('attack') && !this.queued && (!this.action || this.action.name.startsWith('atk') || this.action.name.startsWith('air'))) this.queued = { a: 'attack', t: 0.1 };
    }
    if (this.queued) { this.queued.t -= dt; if (this.queued.t <= 0) this.queued = null; }

    // camera-relative move vector
    const mv = input.move;
    const mlen = Math.min(1, Math.hypot(mv.x, mv.y));
    const cy = cam.yaw;
    // camera looks along -forward; forward on ground = (sin(cy+PI), cos(cy+PI))
    const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = -fz, rz = fx;
    const wantX = fx * mv.y + rx * mv.x, wantZ = fz * mv.y + rz * mv.x;

    if (this.queued && !this.dead) this.tryStart(this.queued.a, wantX, wantZ, mlen);

    let moveSpeed = 0;
    if (this.action) {
      this.updateAction(dt, wantX, wantZ, mlen);
    } else if (!this.dead) {
      if (mlen > 0.05) {
        this.targetYaw = Math.atan2(wantX, wantZ);
        moveSpeed = (this.grounded ? 7.2 : 6.2) * mlen;
        this.game.world.move(this.pos, wantX / (mlen || 1) * moveSpeed * dt * mlen, wantZ / (mlen || 1) * moveSpeed * dt * mlen, this.radius);
      }
      this.yaw = lerpAngle(this.yaw, this.targetYaw, 1 - Math.exp(-dt * 16));
    }
    // ----- vertical physics (jump / aerial combo) -----
    if (!this.grounded) {
      const an = this.action?.name;
      const hover = this.action && (this.action.def.hover || ['dodge', 'step', 'whirl', 'crescent', 'parry', 'riposte', 'launch'].includes(an));
      if (an === 'plunge') this.vy = this.action.t > 0.09 ? -32 : 3;
      else if (hover && an !== 'launch') this.vy += (0.3 - this.vy) * Math.min(1, dt * 12);
      else this.vy -= 30 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= 0) this.land();
    }
    this.flipT = Math.max(0, this.flipT - dt);
    this.speed += ((this.action || !this.grounded ? 0 : moveSpeed / 7.2) - this.speed) * (1 - Math.exp(-dt * 12));
    this.phase += dt * (4 + this.speed * 7);
    if (this.speed > 0.4 && Math.sin(this.phase) * Math.sin(this.phase - dt * 11) < 0) {
      sfx.step();
      if (this.grounded) { // dust puff at the planted foot, tinted by the zone
        const side = Math.cos(this.phase) > 0 ? 1 : -1, c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
        g.vfx.burst(new THREE.Vector3(this.pos.x + c * 0.12 * side, 0.08, this.pos.z - sn * 0.12 * side), g.world.zone === 'gate' ? 0xc9a48a : 0x8a8aa0, 4, 1.1, 0.35, 0.16, -0.6, 0.3);
      }
    }

    // ----- pose -----
    locomotion(this.base, this.phase, this.speed, this.time, { weaponArm: true, wristR: WRIST[this.wtype] ?? 1.9 });
    if (!this.action) { // weapon ready stance when idle
      const r = 1 - Math.min(1, this.speed * 1.5);
      if (this.wtype === 'staff') { this.base.shR[0] += -0.1 * r; this.base.elR[0] += -0.25 * r; }
      else if (this.wtype === 'spear') { this.base.shR[0] += -0.2 * r; this.base.elR[0] += -0.7 * r; this.base.shL[0] += -0.5 * r; this.base.elL[0] += -0.6 * r; }
      else { this.base.shR[0] += -0.25 * r; this.base.shR[2] += -0.1 * r; this.base.elR[0] += -0.4 * r; }
      if (this.wtype === 'dagger') { this.base.shL[0] += -0.3 * r; this.base.elL[0] += -0.6 * r; this.base.wrL[0] = 1.9; }
    }
    let pose = this.base;
    if (this.action) {
      const a = this.action; const def = ACT[a.name];
      pose = samplePose(def.keys, Math.min(1, a.t / a.dur), this.base, this.out);
    } else if (!this.grounded) {
      pose = samplePose([k(0, P.air)], 0, this.base, this.out);
    }
    applyPose(this.rig, pose);
    if (this.flipT > 0) this.rig.body.rotation.x -= (1 - this.flipT / 0.4) * PI * 2;
    // coat flap reacts to motion
    const coat = this.rig.extras.coat;
    const flap = (this.action && (this.action.name === 'dodge' || this.action.name === 'step')) ? 1.1 : this.speed * 0.55;
    coat.rotation.x += ((0.05 + flap + Math.sin(this.time * 9) * 0.04 * this.speed) - coat.rotation.x) * (1 - Math.exp(-dt * 10));
    // scarf tails stream behind with speed, flutter at idle
    const sc = this.rig.extras.scarf;
    if (sc) {
      const wind = Math.min(1.4, 0.35 + this.speed * 0.9 + (this.action && ACT[this.action.name].iframes ? 0.6 : 0) + (this.grounded ? 0 : 0.5));
      sc.forEach((pv, i) => {
        const tx = wind + Math.sin(this.time * (7 + i * 2.3) + i) * (0.08 + this.speed * 0.12);
        pv.rotation.x += (tx - pv.rotation.x) * (1 - Math.exp(-dt * 8));
        pv.rotation.z = Math.sin(this.time * 4.1 + i * 1.7) * 0.12;
      });
    }
    this.obj.rotation.y = this.yaw + (this.spinAngle || 0);
    this.shadow.position.set(this.pos.x, 0.02, this.pos.z);
    const lift = this.rig.body.position.y + this.pos.y;
    this.shadow.scale.setScalar(Math.max(0.35, 1 - Math.max(0, lift) * 0.15));

    // eyes glow brighter while skills/parry
    const eyeI = this.action && (ACT[this.action.name].iframes || this.action.name === 'parry' || this.counterTimer > 0) ? 3.4 : 1.6;
    if (this.mirror) this.rig.extras.eyeMat.color.setRGB(0.92 * eyeI, 0.96 * eyeI, 1.0 * eyeI);
    else this.rig.extras.eyeMat.color.setRGB(0.5 * eyeI, 0.9 * eyeI, 1.0 * eyeI);

    // sword trail particles during swings
    if (this.action && this.action.trail) {
      const tip = this.swordTip();
      g.vfx.embers(tip, this.skillColor(), 1, 0.05, 0.2, 0.22, 0.25);
    }
  }

  swordTip(out = new THREE.Vector3()) {
    const s = this.rig.extras.weapons?.[this.wtype]?.[0] || this.rig.extras.sword; s.updateWorldMatrix(true, false);
    return out.set(0, 0, s.userData.length ?? 1.1).applyMatrix4(s.matrixWorld);
  }
  breakStealth() {
    if (!this.stealthT && !this.game.jobFilter) return;
    this.stealthT = 0;
    this.game.setJobFilter?.(null);
  }
  forward(out = new THREE.Vector3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  canAct(kind) {
    const a = this.action;
    if (this.dead) return false;
    if (!a) return true;
    const def = ACT[a.name], f = a.t / a.dur;
    if (a.name === 'dead') return false;
    if (a.name === 'hurt') return kind === 'dodge' ? f > 0.35 : f > 0.75;
    if (kind === 'dodge' || kind === 'parry') {
      if (a.name === 'riposte') return true;
      if (a.name.startsWith('atk') || a.name.startsWith('air') || a.name === 'launch' || a.name === 'potion' || a.name === 'land') return true; // defensive cancel anytime
      if (a.name === 'parry') return kind === 'dodge';
      return f >= (def.cancel ?? 1);
    }
    if (a.name === 'riposte') return f > 0.2;
    return f >= (def.cancel ?? 1);
  }

  tryStart(a, wx, wz, mlen) {
    const g = this.game;
    if (a === 'jump') {
      const cur = this.action;
      if (this.grounded) {
        // jump during a ground combo = Rising Slash launcher (costs MP; without MP it is a plain jump)
        if (cur && cur.name.startsWith('atk') && cur.t / cur.dur > 0.25 && this.spendMP(COMBO_MP.launch, true)) { this.start('launch', wx, wz, mlen); this.queued = null; return; }
        if (cur && !this.canAct('dodge')) return;
        this.action = null; this.doJump(11.5, wx, wz, mlen); this.queued = null;
      } else if (this.jumps < 2 && (!cur || this.canAct('dodge') || (cur.def.air && cur.name !== 'plunge'))) {
        if (!this.spendMP(COMBO_MP.doubleJump)) { this.queued = null; return; }
        this.action = null; this.doJump(10.5, wx, wz, mlen); this.flipT = 0.4; this.queued = null;
        g.vfx.ring(this.pos.clone().setY(0), 0x9fe3ff, { r0: 0.3, r1: 1.6, dur: 0.25, width: 0.12, y: this.pos.y + 0.1, opacity: 0.5 });
      }
      return;
    }
    if (a === 'attack' && !this.grounded) {
      const cur = this.action;
      if (cur && (cur.name === 'plunge' || !this.canAct('attack'))) return;
      if (!this.spendMP(this.airStep + 1 >= 3 ? COMBO_MP.plunge : COMBO_MP.air)) { this.queued = null; return; }
      this.airStep++;
      this.start(this.airStep >= 3 ? 'plunge' : 'air' + this.airStep, wx, wz, mlen);
      if (this.airStep < 3) sfx.swing(1); else sfx.skill('step');
      this.queued = null; return;
    }
    if (a === 'attack') {
      if (!this.canAct('attack')) return;
      const C = JOBS[this.stats.job]?.combo || ['atk1', 'atk2', 'atk3'];
      const next = this.action && this.action.name.startsWith('atk') ? this.comboStep + 1 : (this.comboTimer > 0 ? this.comboStep + 1 : 1);
      this.comboStep = next > C.length ? 1 : next;
      this.start(C[this.comboStep - 1], wx, wz, mlen);
      onBasicStart(this, C[this.comboStep - 1]);
      this.queued = null;
    } else if (a === 'dodge') {
      if (this.cooldowns.dodge > 0 || !this.canAct('dodge')) return;
      this.start('dodge', wx, wz, mlen); this.queued = null; this.cooldowns.dodge = 0.42;
    } else if (a === 'parry') {
      if (!this.canAct('parry')) return;
      this.start('parry', wx, wz, mlen); this.queued = null;
    } else if (a.startsWith('skill')) {
      const i = +a[5], sk = this.skills[i];
      if (!sk) { this.queued = null; sfx.denied(); g.ui.system('Slot kosong. Pasang skill lewat menu <b>SK</b>.', 'warn', 1500); return; }
      if (!this.knows(sk.id)) { this.queued = null; sfx.denied(); g.ui.system(`<b>${sk.name}</b> terbuka di <b>Lv.${sk.lv}</b>`, 'warn', 1500); return; }
      if (this.cooldowns[a] > 0) { this.queued = null; return; }
      const inst = this.skillInst(sk);
      if (this.mp < inst.mp) { this.queued = null; sfx.denied(); g.ui.toastMP(); return; }
      if (!this.canAct('skill')) return;
      this.mp -= inst.mp; this.cooldowns[a] = this.cdMax[a] = inst.cd;
      this.start(sk.id, wx, wz, mlen, inst); this.queued = null;
      this.addMastery(sk.id);
      g.stats.skillsUsed++;
    } else if (a === 'potion' || a === 'mpot') {
      this.queued = null;
      const mana = a === 'mpot', id = mana ? 'mana_potion' : 'potion', cdk = mana ? 'mpot' : 'potion';
      const slot = this.inv.find((s) => s.id === id);
      const full = mana ? this.mp >= this.maxMp - 0.5 : this.hp >= this.maxHp;
      if (!slot || slot.n <= 0 || this.cooldowns[cdk] > 0 || full || !this.canAct('potion')) { sfx.denied(); if (!slot && mana) g.ui.system('Tidak punya <b>Blue Potion</b>. Beli di toko Grell (kota).', 'warn', 1600); return; }
      slot.n--; if (slot.n <= 0) this.inv.splice(this.inv.indexOf(slot), 1);
      this.cooldowns[cdk] = 4;
      if (mana) {
        const v = Math.round(this.maxMp * ITEMS.mana_potion.mana);
        this.mp = Math.min(this.maxMp, this.mp + v);
        sfx.potion(); g.vfx.burst(this.pos.clone().setY(1), 0x5fb0ff, 18, 3, 0.8, 0.25, -2);
        g.ui.damageNumber(this.pos, 2.4, '+' + v + ' MP', 'exp');
      } else {
        const heal = Math.round(this.maxHp * ITEMS.potion.heal);
        this.hp = Math.min(this.maxHp, this.hp + heal);
        sfx.potion(); g.vfx.burst(this.pos.clone().setY(1), 0x6dff9c, 18, 3, 0.8, 0.25, -2);
        g.ui.damageNumber(this.pos, 2.4, '+' + heal, 'heal');
      }
      g.stats.potionsUsed++;
      if (!this.action) this.start('potion', 0, 0, 0);
    }
  }

  doJump(v, wx, wz, mlen) {
    this.vy = v; this.grounded = false; this.jumps++; this.airStep = 0;
    if (mlen > 0.1) this.yaw = this.targetYaw = Math.atan2(wx, wz);
    sfx.dodge();
    this.game.vfx.ring(this.pos.clone().setY(0), 0x57c7ff, { r0: 0.2, r1: 1.4, dur: 0.3, width: 0.3 });
    this.game.vfx.burst(this.pos.clone().setY(0.1), 0x9fb3c8, 8, 2.5, 0.35, 0.25, 4);
  }
  land() {
    const g = this.game;
    const wasPlunge = this.action?.name === 'plunge';
    const fallSpeed = -this.vy;
    this.pos.y = 0; this.vy = 0; this.grounded = true; this.jumps = 0; this.airStep = 0; this.flipT = 0;
    if (wasPlunge) {
      const col = this.skillColor();
      g.hitArc(this.pos, 0, 3.6, PI * 2, 2.4, { heavy: true, kind: 'skill', slam: true });
      g.vfx.ring(this.pos, col, { r0: 0.4, r1: 5, dur: 0.45, width: 0.2 });
      g.vfx.burst(this.pos.clone().setY(0.3), col, 30, 9, 0.6, 0.35, 10, 0.5);
      g.vfx.burst(this.pos.clone().setY(0.2), 0x8a8aa0, 16, 6, 0.6, 0.3, 14, 0.6);
      g.vfx.flashLight(this.pos, col, 40, 0.35, 12);
      g.shake(0.4, 0.25); sfx.explosion(0.7); g.hitStop(0.06);
      this.start('land', 0, 0, 0);
    } else {
      if (this.action?.def.air) this.action = null;
      g.vfx.burst(this.pos.clone().setY(0.1), 0x9fb3c8, fallSpeed > 12 ? 12 : 5, 2.5, 0.35, 0.22, 4);
      sfx.step();
    }
  }

  start(name, wx, wz, mlen, skill) {
    const def = ACT[name];
    const speedMul = name.startsWith('atk') ? this.atkSpeed : 1;
    this.action = { name, t: 0, dur: def.dur / speedMul, def, skill, fired: new Set(), speedMul };
    this.hitThisAction.clear();
    this.spinAngle = 0;
    const g = this.game;
    // facing: auto-aim attacks/skills at nearest enemy, otherwise joystick direction
    if (name === 'dodge') {
      if (mlen > 0.1) this.yaw = Math.atan2(wx, wz);
      this.iframes = def.iframes; sfx.dodge();
      this.action.dir = this.forward().clone();
      g.vfx.ring(this.pos, 0x57c7ff, { r0: 0.2, r1: 1.6, dur: 0.3, width: 0.3 });
    } else if (name.startsWith('atk') || name.startsWith('air') || name === 'launch' || name === 'plunge' || skill) {
      const target = g.findTarget(this.pos, this.yaw, skill ? (this.wtype === 'staff' ? 15 : 12) : AIM[this.wtype] ?? 6.5);
      if (target) {
        this.yaw = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
        this.action.target = target;
      } else if (mlen > 0.1) this.yaw = Math.atan2(wx, wz);
      this.targetYaw = this.yaw;
      if (def.iframes) this.iframes = def.iframes;
      if (name.startsWith('atk') || name === 'launch') { this.comboTimer = 0.9; if (!def.fx || def.fx.type !== 'bolt') sfx.swing(def.hits?.[0]?.heavy || name === 'launch' ? 1.4 : this.wtype === 'dagger' ? 0.75 : 1); }
      this.action.trail = true;
    } else if (name === 'parry') {
      if (mlen > 0.1) this.yaw = this.targetYaw = Math.atan2(wx, wz);
      const t = g.findTarget(this.pos, this.yaw, 6);
      if (t) this.yaw = this.targetYaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    }
    if (skill) this.startSkill(skill);
  }

  startSkill(sk) {
    const g = this.game, col = this.skillColor();
    if (!['zenith', 'tempest', 'falling', 'pike', 'starfall', 'nocturne'].includes(sk.id)) g.ui.skillCallout(sk.name);
    if (sk.id === 'crescent') sfx.skill('crescent');
    if (sk.id === 'step') { sfx.skill('step'); this.action.from = this.pos.clone(); }
    if (sk.id === 'whirl') { sfx.skill('whirl'); g.vfx.ring(this.pos, col, { r0: 0.5, r1: 3.6, dur: 0.4 }); }
    if (sk.id === 'thousand') { sfx.skill('whirl'); g.skillfx.afterimage(col, 0.35); }
    if (sk.id === 'rising') sfx.skill('step');
    if (sk.id === 'domain') { sfx.skill('crescent'); g.vfx.ring(this.pos, col, { r0: 4, r1: 0.4, dur: 0.4 }); }
    if (sk.id === 'severance') { sfx.glint?.(); g.slowMo(0.45, 0.25); }
    if (sk.id === 'zenith' || sk.id === 'falling' || sk.id === 'tempest') {
      g.cutIn(sk, col);
      const tgt = this.action.target, f = this.forward();
      this.action.from = this.pos.clone();
      this.action.land = tgt ? tgt.pos.clone().setY(0) : this.pos.clone().addScaledVector(f, 5).setY(0);
      if (!g.world.walkable(this.action.land.x, this.action.land.z, 0.4)) this.action.land.copy(this.pos).setY(0);
    }
    if (sk.id === 'zenith') { sfx.skill('sky'); g.setZenith(true); g.vfx.ring(this.action.land, 0xffffff, { r0: 7.6, r1: 7.4, dur: 1.2, width: 0.12, opacity: 0.8 }); }
    if (sk.id === 'tempest') { sfx.skill('whirl'); g.vfx.ring(this.pos, col, { r0: 9, r1: 1, dur: 1.2, width: 0.15 }); }
    if (sk.id === 'falling') {
      sfx.skill('sky');
      const cands = g.enemies.filter((e) => !e.dead && e.state !== 'spawn' && e.pos.distanceTo(this.pos) < 16).sort((x, y) => x.pos.distanceTo(this.pos) - y.pos.distanceTo(this.pos));
      const fwd = this.forward();
      this.action.pts = [0, 1, 2].map((i) => {
        const e = cands[i % Math.max(1, cands.length)];
        const p = e ? e.pos.clone().setY(0) : this.pos.clone().addScaledVector(fwd, 3 + i * 2.5).setY(0);
        return g.world.walkable(p.x, p.z, 0.4) ? p : this.pos.clone().setY(0);
      });
    }
    if (sk.id === 'sky') {
      sfx.skill('sky');
      g.slowMo(0.5, 0.25);
      const tgt = this.action.target;
      const f = this.forward();
      this.action.land = tgt ? tgt.pos.clone() : this.pos.clone().addScaledVector(f, 4);
      this.action.land.y = 0;
      this.action.from = this.pos.clone();
      g.vfx.ring(this.pos, col, { r0: 0.3, r1: 3, dur: 0.5 });
    }
    startJobSkill(this, sk);
  }

  updateAction(dt, wx, wz, mlen) {
    const a = this.action, g = this.game, def = a.def;
    a.t += dt;
    const f = Math.min(1, a.t / a.dur), col = this.skillColor();
    const fwd = this.forward();

    // lunge toward target in the wind-up of basic attacks
    if (def.lunge && f < 0.5) {
      const tgt = a.target;
      const dist = tgt ? Math.hypot(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z) - tgt.radius : 99;
      if (dist > 1.4) g.world.move(this.pos, fwd.x * def.lunge * dt * (tgt ? 1.4 : 0.6), fwd.z * def.lunge * dt * (tgt ? 1.4 : 0.6), this.radius);
    }
    // basic attack slash visual + hit
    if (def.slash && f >= def.slash.t && !a.fired.has('slash')) {
      a.fired.add('slash');
      const s = def.slash;
      g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: s.roll, dir: s.dir, y: s.y, radius: s.radius ?? 2.2, color: this.counterTimer > 0 ? 0xffffff : col, dur: 0.3, pitch: s.pitch ?? 0 });
    }
    if (def.fx && f >= def.fx.t && !a.fired.has('fx')) { a.fired.add('fx'); basicFx(this, a, def.fx); }
    for (const h of def.hits || []) {
      if (f >= h.t && !a.fired.has(h)) {
        a.fired.add(h);
        const n = g.hitArc(this.pos, this.yaw, h.range, h.arc, h.mult, { heavy: h.heavy, kind: 'basic', counter: this.counterTimer > 0, launch: h.launch, air: h.air });
        if (h.launch) { this.doJump(12.5, 0, 0, 0); this.jumps = 1; g.vfx.ring(this.pos.clone().setY(0), this.skillColor(), { r0: 0.3, r1: 2.6, dur: 0.35 }); }
        if (n > 0 && this.counterTimer > 0) this.counterTimer = 0;
        if (h.heavy) { g.shake(0.25, 0.18); g.vfx.ring(this.pos.clone().addScaledVector(fwd, 1.8), col, { r1: 2.4, dur: 0.35 }); }
      }
    }

    switch (a.name) {
      case 'dodge': {
        const sp = f < 0.75 ? 17 * (1 - f * 0.9) : 2;
        g.world.move(this.pos, a.dir.x * sp * dt, a.dir.z * sp * dt, this.radius);
        if (Math.random() < 0.7) g.vfx.embers(this.pos.clone().setY(0.6), 0x57c7ff, 2, 0.4, 0.4, 0.3, 0.35);
        break;
      }
      case 'crescent': {
        if (f >= 0.45 && !a.fired.has('proj')) {
          a.fired.add('proj');
          const start = this.pos.clone().addScaledVector(fwd, 0.8); start.y = 1.1;
          g.spawnProjectile({ pos: start, dir: fwd.clone(), speed: 24, life: 0.65, radius: 1.8, mult: a.skill.mult, color: col, kind: 'crescent', yaw: this.yaw });
          g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: 0.1, dir: 1, y: 1.1, radius: 2.6, width: 1.2, color: col, dur: 0.3 });
          g.shake(0.15, 0.12);
        }
        break;
      }
      case 'step': {
        if (f > 0.25 && f < 0.42) {
          const sp = 34;
          const before = this.pos.clone();
          g.world.move(this.pos, fwd.x * sp * dt, fwd.z * sp * dt, this.radius);
          g.vfx.streak(before, this.pos, col, 10, 0.35);
          g.markLine(a, before, this.pos, 1.6);
        }
        if (f >= 0.6 && !a.fired.has('cut')) {
          a.fired.add('cut');
          g.resolveMarked(a, a.skill.mult, col);
          g.vfx.slash({ pos: this.pos, yaw: this.yaw + PI, roll: 0.3, dir: 1, y: 1.1, radius: 3.2, width: 0.5, arc: 1.4, color: 0xffffff, dur: 0.35 });
        }
        break;
      }
      case 'whirl': {
        this.spinAngle = f * PI * 2 * 3.2;
        if (mlen > 0.1) g.world.move(this.pos, wx * 3.5 * dt, wz * 3.5 * dt, this.radius);
        for (let i = 0; i < 6; i++) {
          const tt = 0.08 + i * 0.14;
          if (f >= tt && !a.fired.has('w' + i)) {
            a.fired.add('w' + i);
            g.hitArc(this.pos, 0, 3.4, PI * 2, a.skill.mult, { kind: 'skill', multiHit: true });
            g.vfx.slash({ pos: this.pos, yaw: this.yaw + this.spinAngle + i, roll: (i % 2 ? 0.25 : -0.25), dir: i % 2 ? 1 : -1, y: 1.0, radius: 3.2, width: 1.0, arc: 3.6, color: col, dur: 0.26, sweep: 0.6 });
            sfx.swing(0.8);
          }
        }
        if (Math.random() < 0.8) g.vfx.embers(this.pos, col, 2, 3, 1.5, 0.25, 0.5);
        if (f >= 0.95) this.spinAngle = 0;
        break;
      }
      case 'thousand': {
        const tgt = a.target;
        if (tgt && !tgt.dead && f < 0.76) {
          const d = Math.hypot(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z) - tgt.radius;
          this.yaw = this.targetYaw = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z);
          if (d > 1.5) g.world.move(this.pos, fwd.x * 9 * dt, fwd.z * 9 * dt, this.radius);
        }
        a.tick = (a.tick ?? 0) - dt;
        if (f > 0.04 && f < 0.77 && a.tick <= 0) {
          a.tick = 0.055;
          g.hitArc(this.pos, this.yaw, 3.4, 2.6, a.skill.mult, { kind: 'skill', multiHit: true });
          g.vfx.slash({ pos: this.pos.clone().addScaledVector(fwd, rnd(0.6, 1.4)), yaw: this.yaw + rnd(-0.6, 0.6), roll: rnd(-1.4, 1.4), dir: Math.random() < 0.5 ? 1 : -1, y: rnd(0.6, 1.7), radius: rnd(1.0, 1.9), width: 0.3, arc: 2.2, color: Math.random() < 0.3 ? 0xffffff : col, dur: 0.16, sweep: 0.35 });
          if (Math.random() < 0.55) sfx.swing(0.6);
        }
        if (f > 0.1 && f < 0.75 && Math.random() < dt * 9) g.skillfx.afterimage(col, 0.25);
        if (f >= 0.86 && !a.fired.has('fin')) {
          a.fired.add('fin');
          g.hitArc(this.pos, this.yaw, 3.9, 2.6, a.skill.fin, { kind: 'skill', heavy: true });
          g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: PI / 2 - 0.15, dir: -1, y: 1.3, radius: 3.1, width: 1.3, color: 0xffffff, dur: 0.35 });
          g.vfx.ring(this.pos.clone().addScaledVector(fwd, 1.8), col, { r1: 3.4, dur: 0.4 });
          g.shake(0.4, 0.25); sfx.explosion(0.6);
        }
        break;
      }
      case 'rising': {
        if (f >= 0.28 && !a.fired.has('up')) {
          a.fired.add('up');
          g.hitArc(this.pos, this.yaw, 3.7, 2.8, a.skill.mult, { kind: 'skill', launch: true, heavy: true });
          this.doJump(13.5, 0, 0, 0); this.jumps = 1;
          g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: PI / 2, dir: 1, y: 1.3, radius: 2.7, width: 1.3, color: col, dur: 0.32 });
          g.vfx.pillar(this.pos.clone().addScaledVector(fwd, 1.6).setY(0), col, { radius: 0.8, height: 7, dur: 0.45 });
          g.vfx.ring(this.pos.clone().setY(0), col, { r0: 0.3, r1: 3, dur: 0.35 });
          g.shake(0.25, 0.15);
        }
        break;
      }
      case 'domain': {
        if (f >= 0.4 && !a.fired.has('d')) {
          a.fired.add('d');
          g.skillfx.startDomain(a.skill.dur || 9, a.skill.mult, col);
          g.vfx.pillar(this.pos.clone().setY(0), col, { radius: 1.6, height: 8, dur: 0.6 });
          g.vfx.burst(this.pos.clone().setY(1.2), col, 30, 6, 0.6, 0.3, 0);
        }
        break;
      }
      case 'severance': {
        if (f < 0.43 && Math.random() < 0.6) g.vfx.embers(this.swordTip(), 0xffffff, 1, 0.3, 0.3, 0.2, 0.2);
        if (f >= 0.45 && !a.fired.has('cut')) {
          a.fired.add('cut');
          g.skillfx.cut(this.pos.clone().addScaledVector(fwd, 0.4), fwd, 14, a.skill.mult, col, 0.5);
          g.vfx.slash({ pos: this.pos, yaw: this.yaw, roll: 0.05, dir: -1, y: 1.1, radius: 3.4, width: 0.5, arc: 3.2, color: 0xffffff, dur: 0.25 });
          g.skillfx.afterimage(col, 0.45);
          g.world.move(this.pos, fwd.x * 2.2, fwd.z * 2.2, this.radius);
          sfx.swing(1.4); g.hitStop(0.05);
        }
        break;
      }
      case 'zenith': {
        const from = a.from, to = a.land;
        const h = f < 0.45 ? Math.sin(clamp01((f - 0.08) / 0.37) * PI / 2) * 6 : f < 0.56 ? 6 * (1 - (f - 0.45) / 0.11) : 0;
        if (f < 0.56) { const k2 = clamp01((f - 0.08) / 0.48); this.pos.x = from.x + (to.x - from.x) * k2 * 0.75; this.pos.z = from.z + (to.z - from.z) * k2 * 0.75; }
        this.rig.body.position.y += h;
        if (f > 0.1 && f < 0.5) g.vfx.embers(this.pos.clone().setY(1 + h), 0xffffff, 2, 0.6, 0.5, 0.3, 0.5);
        if (f >= 0.22 && !a.fired.has('blade')) { a.fired.add('blade'); g.vfx.skyBlade(to, col, 0.34 * a.dur, 2.3); }
        if (f >= 0.56 && !a.fired.has('impact')) {
          a.fired.add('impact');
          g.setZenith(false);
          g.world.unstick?.(this.pos, this.radius);
          g.hitArc(to, 0, 8, PI * 2, a.skill.mult, { heavy: true, kind: 'ultimate', origin: to });
          sfx.explosion(1.6); g.shake(1, 0.6); g.flash(0.75, '#ffffff'); g.hitStop(0.12); g.slowMo(0.2, 0.5);
          g.vfx.pillar(to, col, { radius: 3.6, height: 28, dur: 1.1 });
          g.vfx.pillar(to, 0xffffff, { radius: 1.1, height: 30, dur: 0.6 });
          g.vfx.ring(to, 0xffffff, { r0: 0.5, r1: 12, dur: 0.8, width: 0.25 });
          g.vfx.burst(to.clone().setY(0.5), col, 90, 18, 1.0, 0.45, 10, 0.8);
          g.vfx.flashLight(to, col, 60, 0.6, 26);
        }
        for (let i = 0; i < 3; i++) {
          if (f >= 0.66 + i * 0.08 && !a.fired.has('q' + i)) {
            a.fired.add('q' + i);
            g.hitArc(to, 0, 4 + i * 2.5, PI * 2, a.skill.mult * 0.1, { kind: 'skill', multiHit: true, origin: to });
            g.vfx.ring(to, col, { r0: 1 + i * 2, r1: 5 + i * 3, dur: 0.45, width: 0.2 }); sfx.explosion(0.5); g.shake(0.3, 0.2);
          }
        }
        break;
      }
      case 'tempest': {
        this.spinAngle = f * PI * 2 * 4;
        for (const e of g.enemies) {
          if (e.dead || e.boss || e.state === 'spawn' || f > 0.85) continue;
          const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz);
          if (d < 9 && d > 1.4) g.world.move(e.pos, (dx / d) * 6.5 * dt, (dz / d) * 6.5 * dt, e.radius);
        }
        a.tick = (a.tick ?? 0) - dt;
        if (f < 0.9 && a.tick <= 0) {
          a.tick = 0.12;
          g.hitArc(this.pos, 0, 3.4, PI * 2, a.skill.mult * 0.35, { kind: 'skill', multiHit: true });
          g.vfx.slash({ pos: this.pos, yaw: this.yaw + this.spinAngle, roll: rnd(-0.3, 0.3), dir: 1, y: rnd(0.7, 1.5), radius: 3.2, width: 0.9, arc: 3.6, color: col, dur: 0.24, sweep: 0.6 });
          sfx.swing(0.7);
        }
        [0.3, 0.55, 0.8].forEach((tt, i) => {
          if (f < tt || a.fired.has('c' + i)) return;
          a.fired.add('c' + i);
          for (let j = 0; j < 6; j++) {
            const ang = this.yaw + j * PI / 3 + i * PI / 9;
            const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
            const start = this.pos.clone().addScaledVector(dir, 0.8); start.y = 1.1;
            g.spawnProjectile({ pos: start, dir, speed: 20, life: 0.6, radius: 1.6, mult: a.skill.mult, color: col, kind: 'crescent', yaw: ang });
          }
          sfx.skill('crescent'); g.shake(0.2, 0.15);
        });
        g.vfx.embers(this.pos, col, 3, 4, 1.8, 0.25, 0.6);
        if (f >= 0.95) this.spinAngle = 0;
        break;
      }
      case 'falling': {
        const segs = [[0.16, 0.26], [0.4, 0.5], [0.64, 0.74]];
        let h = 0;
        if (f < 0.16) h = Math.sin((f / 0.16) * PI / 2) * 7;
        for (let i = 0; i < 3; i++) {
          const [s0, s1] = segs[i], s2 = i < 2 ? segs[i + 1][0] : 0.8;
          const prev = i === 0 ? a.from : a.pts[i - 1], next = a.pts[i];
          if (f >= s0 && f < s1) {
            const k2 = (f - s0) / (s1 - s0);
            const before = this.pos.clone();
            this.pos.x = prev.x + (next.x - prev.x) * k2; this.pos.z = prev.z + (next.z - prev.z) * k2;
            h = (i === 0 ? 7 : 5) * (1 - k2 * k2);
            if (Math.hypot(next.x - prev.x, next.z - prev.z) > 0.2) this.yaw = this.targetYaw = Math.atan2(next.x - prev.x, next.z - prev.z);
            g.vfx.streak(before.setY(h + 1), this.pos.clone().setY(h + 1), col, 6, 0.4);
            if (Math.random() < dt * 14) g.skillfx.afterimage(col, 0.3);
          } else if (f >= s1 && f < s2) { h = Math.sin(((f - s1) / (s2 - s1)) * PI) * 3; this.pos.x = next.x; this.pos.z = next.z; }
          if (f >= s1 && !a.fired.has('i' + i)) {
            a.fired.add('i' + i);
            g.hitArc(next, 0, 3.4, PI * 2, a.skill.mult, { heavy: true, kind: 'skill', origin: next });
            g.vfx.ring(next, col, { r0: 0.4, r1: 4, dur: 0.45, width: 0.2 }); g.vfx.burst(next.clone().setY(0.4), col, 30, 9, 0.6, 0.35, 8, 0.6);
            g.vfx.flashLight(next, col, 50, 0.35, 14);
            sfx.explosion(0.8); g.shake(0.45, 0.25); g.hitStop(0.06);
          }
        }
        if (f >= 0.8 && f < 0.87) h = 5 * Math.sin(((f - 0.8) / 0.07) * PI);
        const last = a.pts[2];
        if (f >= 0.87 && !a.fired.has('fin')) {
          a.fired.add('fin');
          g.world.unstick?.(this.pos, this.radius);
          g.hitArc(last, 0, 6, PI * 2, a.skill.mult * 1.7, { heavy: true, kind: 'ultimate', origin: last });
          g.vfx.pillar(last, col, { radius: 2.4, height: 20, dur: 0.9 }); g.vfx.ring(last, 0xffffff, { r0: 0.5, r1: 9, dur: 0.6, width: 0.3 });
          g.vfx.burst(last.clone().setY(0.5), col, 45, 14, 0.8, 0.35, 10, 0.8);
          sfx.explosion(1.3); g.shake(0.8, 0.45); g.flash(0.35, '#dff4ff'); g.hitStop(0.1);
        }
        this.rig.body.position.y += h;
        break;
      }
      case 'sky': {
        const from = a.from, to = a.land;
        if (f < 0.6) {
          const k2 = Math.min(1, Math.max(0, (f - 0.12) / 0.48));
          this.pos.x = from.x + (to.x - from.x) * k2 * 0.85;
          this.pos.z = from.z + (to.z - from.z) * k2 * 0.85;
          this.rig.body.position.y += Math.sin(k2 * PI) * 4.2;
          if (f > 0.15 && Math.random() < 0.9) g.vfx.embers(this.pos.clone().setY(1 + Math.sin(k2 * PI) * 4.2), col, 2, 0.5, 0.5, 0.3, 0.5);
        }
        if (f >= 0.38 && !a.fired.has('blade')) { a.fired.add('blade'); g.vfx.skyBlade(to, col, 0.22 * a.dur); g.vfx.telegraphFlash = 1; }
        if (f >= 0.6 && !a.fired.has('impact')) {
          a.fired.add('impact');
          g.world.move(this.pos, 0, 0, this.radius);
          g.hitArc(to, 0, 6.2, PI * 2, a.skill.mult, { heavy: true, kind: 'ultimate', origin: to });
          sfx.explosion(1.3); g.shake(0.7, 0.45); g.flash(0.55, '#bfeaff'); g.hitStop(0.09);
          g.vfx.pillar(to, col, { radius: 2.2, height: 18, dur: 0.9 });
          g.vfx.ring(to, col, { r0: 0.5, r1: 9, dur: 0.7, width: 0.18 });
          g.vfx.ring(to, 0xffffff, { r0: 0.5, r1: 6, dur: 0.45, width: 0.35 });
          g.vfx.burst(to.clone().setY(0.5), col, 60, 14, 0.9, 0.4, 10, 0.8);
          g.vfx.flashLight(to, col, 80, 0.6, 22);
          g.world.crackAt?.(to);
        }
        break;
      }
      default: updateJobAction(this, a, dt, f, wx, wz, mlen);
    }
    if (a.t >= a.dur) {
      if (a.name === 'dead') { a.t = a.dur; return; }
      this.action = null; this.spinAngle = 0;
      if (a.name.startsWith('atk')) this.comboTimer = 0.45;
    }
  }

  // ---------------- receiving attacks ----------------
  /** returns 'perfect' | 'guard' | 'dodge' | 'hit' */
  receive(enemy, atk, raw) {
    const g = this.game;
    if (this.dead) return 'dodge';
    if (this.iframes > 0) {
      g.ui.damageNumber(this.pos, 2.2, 'DODGE', 'miss');
      if (!this.perfectDodgeCD && this.action?.name === 'dodge' && this.action.t < 0.14) { g.slowMo(0.25, 0.3); this.perfectDodgeCD = true; setTimeout(() => (this.perfectDodgeCD = false), 600); }
      return 'dodge';
    }
    const a = this.action;
    if (a && a.name === 'parry' && !atk.red) {
      if (a.t <= this.parryWindow) return this.perfectParry(enemy, atk, raw);
      // late = guard
      const dmg = Math.max(1, Math.round(raw * 0.3));
      this.hp -= dmg; sfx.guard(); this.parryStreak = 0;
      g.ui.damageNumber(this.pos, 2.2, 'GUARD ' + dmg, 'guard');
      g.vfx.sparks(this.swordTip(), this.dirTo(enemy.pos), 0xfff1c4, 8);
      this.checkDeath();
      return 'guard';
    }
    // full hit
    const dmg = Math.max(1, Math.round(raw));
    this.hp -= dmg; this.parryStreak = 0; g.stats.damageTaken += dmg;
    g.onMirrorBroken?.();
    sfx.playerHurt(); g.shake(0.3, 0.2); g.flash(0.15, '#ff2040');
    g.ui.damageNumber(this.pos, 2.2, '-' + dmg, 'player');
    g.vfx.burst(this.pos.clone().setY(1.1), 0xff3048, 12, 4, 0.4, 0.2, 8);
    if (!(a && (a.def.superArmor || a.def.iframes))) { this.start('hurt', 0, 0, 0); }
    // knockback
    const d = this.dirTo(enemy.pos).multiplyScalar(-1);
    g.world.move(this.pos, d.x * 0.6, d.z * 0.6, this.radius);
    this.checkDeath();
    return 'hit';
  }
  perfectParry(enemy, atk, raw = 0) {
    const g = this.game;
    this.parryStreak++; g.stats.perfectParries++;
    g.stats.maxParryStreak = Math.max(g.stats.maxParryStreak, this.parryStreak);
    sfx.perfectParry();
    g.slowMo(0.25, 0.32); g.hitStop(0.06); g.flash(0.14, '#dff4ff'); g.shake(0.2, 0.15);
    const tip = this.swordTip();
    g.vfx.sparks(tip, this.dirTo(enemy.pos), 0xfff6d8, 26);
    g.vfx.burst(tip, 0x9fe3ff, 20, 6, 0.5, 0.3, 2);
    g.vfx.ring(this.pos, 0x9fe3ff, { r0: 0.4, r1: 3.2, dur: 0.3, width: 0.06, opacity: 0.55 });
    g.vfx.flashLight(tip, 0xcfefff, 25, 0.3, 8);
    g.ui.damageNumber(this.pos, 2.6, 'PERFECT', 'perfect');
    this.mp = Math.min(this.maxMp, this.mp + 8 + (this.parryMp || 0));
    if (this.parryHeal) { const h = Math.round(this.maxHp * this.parryHeal); this.hp = Math.min(this.maxHp, this.hp + h); g.ui.damageNumber(this.pos, 1.6, '+' + h, 'heal'); }
    this.counterTimer = 1.4;
    this.yaw = this.targetYaw = Math.atan2(enemy.pos.x - this.pos.x, enemy.pos.z - this.pos.z);
    this.start('riposte', 0, 0, 0);
    enemy.onParried(atk);
    if (this.knows('riposte')) this.addMastery('riposte');
    // Mirror Blade: reflect the blow + a mirror image strikes with the counter
    if (this.mirror && !enemy.dead) {
      const refl = Math.max(1, Math.round(raw * 1.5));
      enemy.takeDamage(refl, { kind: 'skill' });
      g.ui.damageNumber(enemy.pos, 2.2 * enemy.rig.root.scale.y, 'REFLECT ' + refl, 'crit');
      g.skillfx.mirrorStrike(enemy, 1.2);
    }
    // fused passive: Mirror Severance
    if (this.stats.fused.includes('mirrorsev')) {
      const d = this.dirTo(enemy.pos), from = this.pos.clone();
      setTimeout(() => g.skillfx.cut(from, d, 12, SKILL_BY_ID.mirrorsev.mult, 0xe8f6ff, 0.35), 90);
    }
    g.onPerfectParry(this.parryStreak);
    return 'perfect';
  }
  dirTo(p) { const d = new THREE.Vector3(p.x - this.pos.x, 0, p.z - this.pos.z); const l = d.length() || 1; return d.divideScalar(l); }
  checkDeath() {
    if (this.hp > 0) return;
    this.hp = 0; this.dead = true;
    this.action = null; this.start('dead', 0, 0, 0);
    this.game.onPlayerDeath();
  }
  revive(pos) {
    this.dead = false; this.action = null; this.hp = this.maxHp; this.mp = this.maxMp;
    this.pos.copy(pos); this.pos.y = 0; this.iframes = 1.5; this.parryStreak = 0;
    this.grounded = true; this.vy = 0; this.jumps = 0; this.flipT = 0;
  }
}

export const POSE_LIB = P;
export function lerpAngle(a, b, t) {
  let d = ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI;
  return a + d * t;
}
