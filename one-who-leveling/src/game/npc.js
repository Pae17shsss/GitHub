// Story NPCs: idle animation, head tracking, name tag, talk marker.
import * as THREE from 'three';
import { blankPose, locomotion, samplePose, applyPose, blobShadow } from './models.js';

const SIT = { body: [0, 0, 0], spine: [0.22, 0, 0], neck: [0.1, 0, 0], hipL: [-1.5, 0, 0.18], hipR: [-1.5, 0, -0.18], knL: [1.55, 0, 0], knR: [1.55, 0, 0],
  shL: [-0.75, 0, 0.25], elL: [-0.7, 0, 0], shR: [-0.7, 0, -0.3], elR: [-1.2, 0, 0], bodyY: -0.4 };
const STAND_SPEAR = { shR: [-0.1, 0, -0.18], elR: [-0.35, 0, 0], wrR: [0.2, 0, 0], shL: [0.05, 0, 0.2], elL: [-0.3, 0, 0], hipL: [0.04, 0, 0.06], hipR: [-0.04, 0, -0.02] };
const CLIP = { shL: [-0.55, 0, 0.12], elL: [-1.15, 0, 0], shR: [0.05, 0, -0.12], elR: [-0.2, 0, 0] };
const HUNCH = { spine: [0.38, 0, 0], neck: [-0.25, 0, 0], shL: [-0.65, 0, 0.2], elL: [-0.5, 0, 0], shR: [0.1, 0, -0.2], elR: [-0.4, 0, 0], knL: [0.25, 0, 0], knR: [0.25, 0, 0], hipL: [-0.2, 0, 0.05], hipR: [-0.2, 0, -0.05], bodyY: -0.04 };
const SMITH = { shR: [-0.35, 0, -0.25], elR: [-1.7, 0, 0], shL: [0.05, 0, 0.18], elL: [-0.25, 0, 0], hipL: [0.05, 0, 0.1], hipR: [-0.05, 0, -0.1] };
const SHY = { shL: [0.35, 0, 0.12], elL: [-0.5, 0, 0], shR: [0.35, 0, -0.12], elR: [-0.5, 0, 0], neck: [0.1, 0, 0] };
export const NPC_POSES = { sit: SIT, spear: STAND_SPEAR, clip: CLIP, hunch: HUNCH, smith: SMITH, shy: SHY };

function nameTag(name, title, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const x = c.getContext('2d');
  x.textAlign = 'center';
  x.font = '600 34px system-ui, sans-serif'; x.fillStyle = 'rgba(200,215,240,0.85)';
  x.fillText(title, 256, 52);
  x.font = '800 54px system-ui, sans-serif'; x.lineWidth = 10; x.strokeStyle = 'rgba(5,8,16,0.9)';
  x.strokeText(name, 256, 118); x.fillStyle = color; x.fillText(name, 256, 118);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(1.9, 0.6, 1); s.renderOrder = 5;
  return s;
}
function marker() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffd84a'; x.strokeStyle = '#1a1206'; x.lineWidth = 10;
  x.beginPath(); x.moveTo(64, 8); x.lineTo(112, 56); x.lineTo(64, 120); x.lineTo(16, 56); x.closePath(); x.stroke(); x.fill();
  x.fillStyle = '#1a1206'; x.font = '900 72px system-ui'; x.textAlign = 'center'; x.fillText('!', 64, 88);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(0.45, 0.45, 1); s.renderOrder = 6;
  return s;
}

export class NPC {
  constructor(game, o) {
    this.game = game; this.id = o.id; this.name = o.name; this.talk = o.talk; this.talked = 0;
    this.rig = o.build(); this.obj = this.rig.root;
    this.pos = this.obj.position; this.pos.set(o.pos[0], 0, o.pos[1]);
    this.yaw = o.yaw ?? 0; this.obj.rotation.y = this.yaw;
    this.pose = o.pose ? NPC_POSES[o.pose] : null;
    this.radius = o.radius ?? 0.5;
    this.base = blankPose(); this.out = blankPose(); this.time = Math.random() * 10;
    this.headYaw = 0; this.headPitch = 0;
    this.shadow = blobShadow(0.55);
    const h = (o.tagY ?? 2.35);
    this.tag = nameTag(o.name, o.title || '', o.color || '#ffffff'); this.tag.position.set(this.pos.x, h, this.pos.z);
    this.mark = marker(); this.mark.position.set(this.pos.x, h + 0.42, this.pos.z);
    game.scene.add(this.obj, this.shadow, this.tag, this.mark);
    this.shadow.position.set(this.pos.x, 0.02, this.pos.z);
    this.override = null; // cutscene pose override
  }
  dist(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  update(dt, playerPos) {
    this.time += dt;
    locomotion(this.base, 0, 0, this.time, {});
    const pose = this.override || this.pose;
    const P = pose ? samplePose([[0, pose]], 0, this.base, this.out) : this.base;
    applyPose(this.rig, P);
    // head / torso tracks the player when close
    const d = this.dist(playerPos);
    let ty = 0, tp = 0;
    if (d < 7 && !this.override) {
      const a = Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z) - this.yaw;
      const rel = Math.atan2(Math.sin(a), Math.cos(a));
      ty = Math.max(-1.0, Math.min(1.0, rel)); tp = -0.08;
    }
    const k = 1 - Math.exp(-dt * 5);
    this.headYaw += (ty - this.headYaw) * k; this.headPitch += (tp - this.headPitch) * k;
    this.rig.neck.rotation.y += this.headYaw * 0.75; this.rig.spine.rotation.y += this.headYaw * 0.25;
    this.rig.neck.rotation.x += this.headPitch;
    const ex = this.rig.extras;
    if (ex.ember) { const f = 2.2 + Math.sin(this.time * 1.3) * 1.3 + Math.random() * 0.3; ex.ember.material.color.setRGB(f, f * 0.4, f * 0.1); }
    if (ex.glint) ex.glint.material.color.setScalar(0.2 + Math.max(0, Math.sin(this.time * 0.7)) ** 30 * 3);
    if (ex.tail) ex.tail.forEach((g, i) => { g.rotation.x = (i ? 0.25 : 0) + Math.sin(this.time * 1.8 - i * 0.6) * 0.08; g.rotation.z = Math.sin(this.time * 1.3 - i * 0.7) * 0.1; });
    if (ex.cape) ex.cape.rotation.x = 0.1 + Math.sin(this.time * 1.6) * 0.06;
    this.mark.visible = this.talked === 0;
    if (this.mark.visible) this.mark.position.y = this.tag.position.y + 0.42 + Math.sin(this.time * 3) * 0.06;
  }
  remove() { this.game.scene.remove(this.obj, this.shadow, this.tag, this.mark); }
}
