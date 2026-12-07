// Manhwa-panel cutscenes. Each panel is a real 3D shot of the game scene, rendered from a
// scripted camera, cropped to the panel shape and inked with a halftone/ink treatment.
// Pages reveal panel by panel (tap), with speech bubbles, SFX lettering and speed lines.
import * as THREE from 'three';
import { blankPose, locomotion, samplePose, applyPose } from './models.js';
import { sfx } from '../engine/audio.js';

const $ = (id) => document.getElementById(id);
// panel polygons in page percent (x,y pairs); slanted gutters like printed chapters
const LAYOUTS = {
  one: [[0, 0, 100, 0, 100, 100, 0, 100]],
  h2: [[0, 0, 55.5, 0, 47.5, 100, 0, 100], [56.5, 0, 100, 0, 100, 100, 48.5, 100]],
  h3: [[0, 0, 34.5, 0, 31, 100, 0, 100], [35.5, 0, 67, 0, 63.5, 100, 32, 100], [68, 0, 100, 0, 100, 100, 64.5, 100]],
  l3: [[0, 0, 59.5, 0, 55.5, 100, 0, 100], [60.5, 0, 100, 0, 100, 47, 58.8, 47], [58.6, 49, 100, 49, 100, 100, 56.5, 100]],
  t3: [[0, 0, 100, 0, 100, 44, 0, 52], [0, 54, 50, 50.5, 46.5, 100, 0, 100], [51, 50.4, 100, 46, 100, 100, 47.5, 100]],
  v2: [[0, 0, 100, 0, 100, 51, 0, 45], [0, 47, 100, 53, 100, 100, 0, 100]],
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => esc(s).replace(/\n/g, '<br>');

/** Pose a rig for a still shot (sparse pose over a relaxed idle). */
export function poseRig(rig, pose) {
  const base = blankPose(); locomotion(base, 0, 0, 0.6, {});
  applyPose(rig, pose ? samplePose([[0, pose]], 0, base, blankPose()) : base);
}
/** Camera framing relative to a rig: dist in front (yaw offset), height offset, look offset. */
export function frameRig(rig, { dist = 1.4, yaw = 0, h = 0, lookY = 0, fov = 34, part = 'head', side = 0 } = {}) {
  rig.root.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  (part === 'head' ? rig.head : part === 'chest' ? rig.spine : part === 'hips' ? rig.hips : rig.root).getWorldPosition(p);
  const a = rig.root.rotation.y + yaw;
  const rx = Math.cos(a), rz = -Math.sin(a);
  return { cam: [p.x + Math.sin(a) * dist + rx * side, p.y + h, p.z + Math.cos(a) * dist + rz * side], look: [p.x + rx * side * 0.3, p.y + lookY, p.z + rz * side * 0.3], fov };
}

export class Cutscene {
  constructor(game) {
    this.game = game;
    this.el = $('comic');
    this.active = false;
    this.el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.cm-skip')) this.finish(); else this.advance(); });
  }

  play(pages, onDone) {
    const g = this.game;
    this.pages = pages; this.pi = -1; this.onDone = onDone; this.active = true;
    g.paused = true; g.input.reset(); g.input.enabled = false;
    // transient combat lights freeze while paused: switch them off so shots aren't blown out
    g.vfx.clearTransient();
    g.ui.hideDialog?.();
    this.el.innerHTML = '<button class="cm-skip">LEWATI ⏭</button><div class="cm-stage"></div><div class="cm-tap">ketuk ▶</div>';
    this.el.classList.remove('hidden');
    requestAnimationFrame(() => this.el.classList.add('on'));
    this.nextPage();
  }

  nextPage() {
    this.pi++;
    if (this.pi >= this.pages.length) { this.finish(); return; }
    const page = this.pages[this.pi];
    const stage = this.el.querySelector('.cm-stage');
    const old = stage.querySelector('.cm-page');
    if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 450); }
    const pg = document.createElement('div');
    pg.className = 'cm-page' + (page.dark ? ' dark' : '');
    const polys = LAYOUTS[page.layout || 'one'];
    const W = stage.clientWidth, H = stage.clientHeight;
    let svg = `<svg class="cm-ink" viewBox="0 0 100 100" preserveAspectRatio="none">`;
    this.panels = page.panels.map((p, i) => {
      const poly = polys[i];
      const xs = poly.filter((_, j) => j % 2 === 0), ys = poly.filter((_, j) => j % 2 === 1);
      const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
      const local = poly.map((v, j) => (j % 2 === 0 ? ((v - bx) / bw) * 100 : ((v - by) / bh) * 100));
      const pts = []; for (let j = 0; j < local.length; j += 2) pts.push(`${local[j].toFixed(2)}% ${local[j + 1].toFixed(2)}%`);
      const clip = `polygon(${pts.join(', ')})`;
      const el = document.createElement('div');
      el.className = 'cm-panel from-' + (p.from || (i % 2 ? 'r' : 'l'));
      Object.assign(el.style, { left: bx + '%', top: by + '%', width: bw + '%', height: bh + '%', clipPath: clip, webkitClipPath: clip });
      const pw = Math.max(8, (bw / 100) * W), ph = Math.max(8, (bh / 100) * H);
      el.appendChild(this.art(p, pw, ph));
      if (p.tint) { const t = document.createElement('i'); t.className = 'cm-tint ' + p.tint; el.appendChild(t); }
      const tone = document.createElement('i'); tone.className = 'cm-tone'; el.appendChild(tone);
      for (const f of p.fx || []) { const t = document.createElement('i'); t.className = 'cm-fx ' + f; el.appendChild(t); }
      if (p.caption) { const c = document.createElement('div'); c.className = 'cm-chapter'; c.innerHTML = `<small>${esc(p.caption[0])}</small><b>${esc(p.caption[1])}</b>`; el.appendChild(c); }
      pg.appendChild(el);
      svg += `<polygon data-i="${i}" points="${poly.reduce((a, v, j) => a + v + (j % 2 ? ' ' : ','), '')}" />`;
      // bubbles + sfx live on the page layer so they can break the panel border
      const extras = [];
      for (const b of p.bubbles || []) {
        const d = document.createElement('div');
        d.className = `cm-bub ${b.kind || 'speech'} tail-${b.tail || 'bl'}`;
        d.style.left = (bx + (b.x ?? 5) * bw / 100) + '%'; d.style.top = (by + (b.y ?? 6) * bh / 100) + '%';
        if (b.w) d.style.maxWidth = b.w + '%';
        d.innerHTML = (b.who ? `<em>${esc(b.who)}</em>` : '') + `<span>${fmt(b.t)}</span>`;
        pg.appendChild(d); extras.push(d);
      }
      if (p.sfx) {
        const s = document.createElement('div');
        s.className = 'cm-sfx ' + (p.sfx.style || '');
        s.textContent = p.sfx.t;
        Object.assign(s.style, { left: (bx + (p.sfx.x ?? 50) * bw / 100) + '%', top: (by + (p.sfx.y ?? 50) * bh / 100) + '%' });
        s.style.setProperty('--rot', (p.sfx.rot ?? -8) + 'deg'); s.style.setProperty('--sz', (p.sfx.size ?? 11) + 'vmin');
        pg.appendChild(s); extras.push(s);
      }
      return { el, extras, def: p, shown: false };
    });
    svg += '</svg>';
    pg.insertAdjacentHTML('beforeend', svg);
    stage.appendChild(pg);
    this.page = pg; this.ci = -1;
    this.advance();
  }

  advance() {
    if (!this.active) return;
    const now = performance.now();
    if (now - (this.lastTap || 0) < 160) return; this.lastTap = now;
    this.ci++;
    if (this.ci >= this.panels.length) { this.nextPage(); return; }
    const p = this.panels[this.ci];
    p.el.classList.add('in');
    this.page.querySelector(`polygon[data-i="${this.ci}"]`)?.classList.add('in');
    p.extras.forEach((e, k) => setTimeout(() => e.classList.add('in'), 220 + k * 160));
    const d = p.def;
    if (d.sound) (Array.isArray(d.sound) ? d.sound : [d.sound]).forEach((s, k) => setTimeout(() => sfx[s]?.(), k * 120));
    else sfx.ui?.();
    if (d.fx?.includes('shake')) { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
    if (d.fx?.includes('flash')) { const f = document.createElement('i'); f.className = 'cm-flash'; this.el.appendChild(f); setTimeout(() => f.remove(), 700); }
    d.onShow?.(this.game);
  }

  /** builds the picture of a panel: a 3D shot, a System window, or flat ink */
  art(p, w, h) {
    if (p.shot) return this.shoot(p.shot, w, h);
    const d = document.createElement('div');
    d.className = 'cm-art ' + (p.art || 'black');
    if (p.art === 'system') d.innerHTML = `<div class="cm-syswin"><div class="cm-syshead">${esc(p.sysTitle || 'SYSTEM')}</div><div>${fmt(p.text || '')}</div></div>`;
    else if (p.text) d.innerHTML = `<div class="cm-bigtext">${fmt(p.text)}</div>`;
    return d;
  }

  shoot(shot, w, h) {
    const g = this.game, cam = g.camera, R = g.R;
    const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov };
    const hidden = [];
    for (const n of g.npcs || []) for (const o of [n.tag, n.mark]) if (o.visible) { o.visible = false; hidden.push(o); }
    if (g.targetRing?.visible) { g.targetRing.visible = false; hidden.push(g.targetRing); }
    for (const L of g.loot || []) for (const o of [L.mesh, L.beam?.obj, L.beam?.mesh]) if (o?.visible) { o.visible = false; hidden.push(o); }
    if (g.vfx.p?.points?.visible) { g.vfx.p.points.visible = false; hidden.push(g.vfx.p.points); }
    shot.setup?.(g);
    const f = shot.frame ? shot.frame(g) : shot;
    const zoneNow = g.world.zone;
    if (f.zone) g.world.updateAtmosphere(0, null, R.renderer, f.zone);
    cam.position.set(...f.cam); cam.fov = f.fov ?? 38; cam.updateProjectionMatrix();
    cam.up.set(0, 1, 0); cam.lookAt(...f.look);
    if (f.roll) cam.rotateZ(f.roll);
    g.world.sky.position.copy(cam.position);
    // studio fill: a soft key light beside the camera so faces read; calmer bloom up close
    const key = g.vfx.lights?.[1]?.l, keySaved = key && { i: key.intensity, d: key.distance, c: key.color.getHex(), p: key.position.clone() };
    if (key) {
      const look = new THREE.Vector3(...f.look), cp = cam.position;
      const right = new THREE.Vector3().subVectors(look, cp).cross(new THREE.Vector3(0, 1, 0)).normalize();
      const dist = cp.distanceTo(look);
      key.position.copy(cp).lerp(look, 0.35).addScaledVector(right, -Math.max(0.5, dist * 0.45)).add(new THREE.Vector3(0, Math.max(0.4, dist * 0.35), 0));
      const dl = Math.max(0.4, key.position.distanceTo(look));
      key.color.set(f.key ?? 0xfff0e0); key.intensity = (f.keyI ?? 0.75) * Math.pow(dl, key.decay ?? 2); key.distance = 0;
    }
    const bloom = R.bloom, bs = bloom && bloom.strength;
    if (bloom) bloom.strength = bs * (f.bloom ?? 0.45);
    g.scene.updateMatrixWorld(true);
    R.render();
    if (bloom) bloom.strength = bs;
    if (f.zone) g.world.updateAtmosphere(0, null, R.renderer, zoneNow);
    if (key) { key.intensity = keySaved.i; key.distance = keySaved.d; key.color.setHex(keySaved.c); key.position.copy(keySaved.p); }
    const src = R.renderer.domElement;
    const sw = src.width, sh = src.height, a = w / h;
    let cw = sw, ch = sw / a; if (ch > sh) { ch = sh; cw = sh * a; }
    const fx = f.fx ?? 0.5, fy = f.fy ?? 0.5;
    const c = document.createElement('canvas');
    const scale = Math.min(1, (w * Math.min(2, devicePixelRatio || 1)) / cw);
    c.width = Math.max(4, Math.round(cw * scale)); c.height = Math.max(4, Math.round(ch * scale));
    c.getContext('2d').drawImage(src, (sw - cw) * fx, (sh - ch) * fy, cw, ch, 0, 0, c.width, c.height);
    c.className = 'cm-shot';
    // restore
    shot.cleanup?.(g);
    hidden.forEach((o) => (o.visible = true));
    cam.position.copy(saved.pos); cam.quaternion.copy(saved.quat); cam.fov = saved.fov; cam.updateProjectionMatrix();
    return c;
  }

  // quick in-combat cut-in for ultimates / fusion skills: eye close-up band + skill name
  cutIn({ title, sub = '', color = '#57c7ff', rig, eye = 2.2 }) {
    const g = this.game, P = g.player;
    rig = rig || P.rig;
    const W = innerWidth, H = Math.round(innerHeight * 0.34);
    let shotC = null;
    try {
      const em = rig.extras?.eyeMat, ec = em && em.color.clone();
      if (em) em.color.multiplyScalar(eye / Math.max(0.3, Math.max(ec.r, ec.g, ec.b)));
      // neutral pose for the still (the live animation re-applies its pose next frame)
      shotC = this.shoot({ setup: () => poseRig(rig, null), frame: () => ({ ...frameRig(rig, { dist: 1.2, yaw: 0.12, h: 0.0, lookY: 0.0, fov: 11 }), bloom: 0.55, keyI: 0.8 }) }, W, H);
      if (em) em.color.copy(ec);
    } catch (_) { shotC = null; }
    const el = document.createElement('div');
    el.className = 'cutin'; el.style.setProperty('--ci', color);
    el.innerHTML = `<div class="ci-band"></div><div class="ci-text"><small>${sub}</small><b>${title}</b></div>`;
    if (shotC) el.querySelector('.ci-band').appendChild(shotC);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    const g = this.game;
    this.el.classList.remove('on');
    setTimeout(() => { this.el.classList.add('hidden'); this.el.innerHTML = ''; }, 380);
    g.input.reset(); g.input.enabled = true;
    g.paused = false;
    const cb = this.onDone; this.onDone = null;
    cb?.();
  }
}
