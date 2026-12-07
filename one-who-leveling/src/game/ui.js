// HUD, [SYSTEM] notifications, windows (Status / Inventory / Skill / Menu), dialogue, damage numbers.
import * as THREE from 'three';
import { ITEMS, RARITY, SKILLS, expToNext } from './data.js';
import { sfx, setMusic, isMusicOn } from '../engine/audio.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game;
    this.hud = $('hud');
    this.el = {
      lv: $('hud-lv'), job: $('hud-job'), hp: $('hp-fill'), hpG: $('hp-ghost'), hpT: $('hp-text'), mp: $('mp-fill'), mpT: $('mp-text'), exp: $('exp-fill'),
      gold: $('gold-n'), pts: $('pts-badge'), quest: $('quest'), boss: $('boss-bar'), bossName: $('boss-name'), bossFill: $('boss-fill'), bossGhost: $('boss-ghost'), bossPost: $('boss-posture'),
      combo: $('combo'), comboN: $('combo-n'), potionN: $('potion-n'), stack: $('sys-stack'), banner: $('banner'), win: $('window'), winTitle: $('win-title'), winBody: $('win-body'),
      dlg: $('dialog'), dlgName: $('dlg-name'), dlgText: $('dlg-text'), dmg: $('dmg-layer'), flash: $('flash'), vignette: $('vignette'),
    };
    this.skillBtns = [...document.querySelectorAll('.act.skill')];
    this.potionBtn = document.querySelector('.act.potion');
    this.dmgPool = [];
    this.activeDmg = [];
    this.v = new THREE.Vector3();
    this.combo = 0; this.comboT = 0;
    this.openWin = null; this.dialogQueue = null;
    this.selItem = null;

    document.querySelectorAll('[data-ui]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onUi(b.dataset.ui); }));
    this.el.win.addEventListener('pointerdown', (e) => { if (e.target === this.el.win) this.close(); });
    this.el.dlg.addEventListener('pointerdown', (e) => { e.preventDefault(); this.advanceDialog(); });
    this.refreshSkillIcons();
  }

  show() { this.hud.classList.remove('hidden'); }

  // ---------------- HUD ----------------
  update(dt) {
    const P = this.game.player, s = P.stats;
    const hpF = Math.max(0, P.hp / P.maxHp);
    this.el.hp.style.transform = `scaleX(${hpF})`; this.el.hpG.style.transform = `scaleX(${hpF})`;
    this.el.hpT.textContent = `${Math.ceil(P.hp)}/${P.maxHp}`;
    this.el.mp.style.transform = `scaleX(${P.mp / P.maxMp})`; this.el.mpT.textContent = `${Math.floor(P.mp)}/${P.maxMp}`;
    this.el.exp.style.transform = `scaleX(${s.exp / expToNext(s.level)})`;
    this.el.lv.textContent = 'Lv.' + s.level;
    this.el.gold.textContent = s.gold.toLocaleString('id-ID');
    this.el.pts.classList.toggle('hidden', s.points <= 0);
    this.el.vignette.classList.toggle('on', hpF < 0.3 && !P.dead);
    const pot = P.inv.find((x) => x.id === 'potion');
    this.el.potionN.textContent = pot ? pot.n : 0;
    this.potionBtn.querySelector('.cd').style.setProperty('--p', (P.cooldowns.potion / 4) * 100);
    P.skills.forEach((sk, i) => {
      const b = this.skillBtns[i]; if (!b) return;
      const cd = P.cooldowns['skill' + i];
      b.querySelector('.cd').style.setProperty('--p', cd > 0 ? (cd / sk.cd) * 100 : 0);
      b.querySelector('.cdt').textContent = cd > 0.05 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd)) : '';
      b.classList.toggle('locked', s.level < sk.lv);
      b.classList.toggle('nomp', s.level >= sk.lv && P.mp < sk.mp);
      const ready = cd <= 0;
      if (ready && b.dataset.wasCd === '1') { b.classList.remove('ready-pulse'); void b.offsetWidth; b.classList.add('ready-pulse'); }
      b.dataset.wasCd = ready ? '0' : '1';
    });
    // boss bar
    const B = this.game.bossTarget;
    if (B && !B.dead) {
      this.el.boss.classList.remove('hidden');
      const f = B.hp / B.maxHp;
      this.el.bossFill.style.transform = `scaleX(${f})`; this.el.bossGhost.style.transform = `scaleX(${f})`;
      this.el.bossPost.style.transform = `scaleX(${Math.min(1, B.posture / B.maxPosture)})`;
      this.el.bossName.textContent = `${B.name}  ·  Lv.${B.level}${B.phase2 ? '  ·  FASE 2' : ''}`;
    } else this.el.boss.classList.add('hidden');
    // combo
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.el.combo.classList.add('hidden'); } }
    this.updateDamageNumbers(dt);
  }
  addCombo() {
    this.combo++; this.comboT = 2.2;
    this.game.stats.maxCombo = Math.max(this.game.stats.maxCombo, this.combo);
    if (this.combo >= 3) {
      this.el.combo.classList.remove('hidden');
      this.el.comboN.textContent = this.combo;
      this.el.combo.classList.remove('pop'); void this.el.combo.offsetWidth; this.el.combo.classList.add('pop');
    }
  }
  refreshSkillIcons() {
    const P = this.game.player;
    P.skills.forEach((sk, i) => { const b = this.skillBtns[i]; if (b) b.querySelector('.ic').innerText = sk.short || sk.name; });
  }
  setQuest(title, lines) {
    this.el.quest.innerHTML = `<b>${title}</b>${lines.map((l) => `<div class="${l.done ? 'done' : ''}">${l.done ? '✔' : '▸'} ${l.text}</div>`).join('')}`;
  }

  // ---------------- damage numbers ----------------
  damageNumber(pos, height, text, cls = '') {
    let el = this.dmgPool.pop();
    if (!el) { el = document.createElement('div'); this.el.dmg.appendChild(el); }
    el.className = 'dmg ' + cls; el.textContent = text; el.style.display = 'block';
    const big = cls === 'perfect' || cls === 'break';
    this.activeDmg.push({ el, x: pos.x + (big ? 0 : (Math.random() - 0.5) * 0.8), y: (pos.y || 0) + height, z: pos.z + (big ? 0 : (Math.random() - 0.5) * 0.8), t: 0, life: big ? 1.1 : 0.85, big, vy: big ? 0.6 : 1.6 });
  }
  updateDamageNumbers(dt) {
    const cam = this.game.camera, w = window.innerWidth, h = window.innerHeight;
    for (let i = this.activeDmg.length - 1; i >= 0; i--) {
      const d = this.activeDmg[i];
      d.t += dt; d.y += d.vy * dt * (1 - d.t / d.life);
      if (d.t >= d.life) { d.el.style.display = 'none'; this.dmgPool.push(d.el); this.activeDmg.splice(i, 1); continue; }
      this.v.set(d.x, d.y, d.z).project(cam);
      if (this.v.z > 1) { d.el.style.opacity = 0; continue; }
      const x = (this.v.x * 0.5 + 0.5) * w, y = (-this.v.y * 0.5 + 0.5) * h;
      const k = d.t / d.life;
      const sc = d.big ? (k < 0.12 ? 1.8 - k * 6.6 : 1) : (k < 0.1 ? 1.5 - k * 5 : 1);
      d.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      d.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
    }
  }

  // ---------------- System notifications ----------------
  system(html, kind = '', ms = 2600) {
    const n = document.createElement('div');
    n.className = 'sys-note ' + kind; n.innerHTML = html;
    this.el.stack.appendChild(n);
    while (this.el.stack.children.length > 3) this.el.stack.firstChild.remove();
    if (kind === 'origin') sfx.origin(); else if (kind !== 'warn') sfx.system();
    setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 320); }, ms);
  }
  toastMP() {
    if (this._mpT && performance.now() - this._mpT < 1200) return;
    this._mpT = performance.now();
    this.system('MP tidak cukup.', 'warn', 1100);
  }
  banner(main, sub = '', kind = '', ms = 2200) {
    const b = this.el.banner;
    b.className = 'show ' + kind; b.innerHTML = `<div class="b1">${main}</div>${sub ? `<div class="b2">${sub}</div>` : ''}`;
    clearTimeout(this._bT); this._bT = setTimeout(() => b.classList.add('hidden'), ms);
  }
  skillCallout(name) {
    // manhwa-style slanted skill shout, off-center so it never hides the fight
    const c = this.el.callout || (this.el.callout = document.getElementById('callout'));
    c.textContent = name.toUpperCase();
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  dangerMark(enemy) {
    this.damageNumber(enemy.pos, enemy.radius * 2.6 + 1, '⚠', 'break');
  }
  flash(alpha, color) {
    const f = this.el.flash;
    f.style.transition = 'none'; f.style.background = color; f.style.opacity = alpha;
    requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; });
  }

  // ---------------- Dialogue ----------------
  dialog(lines, onDone) {
    this.game.paused = true; this.game.input.reset();
    this.dialogQueue = { lines: [...lines], onDone };
    this.el.dlg.classList.remove('hidden');
    this.advanceDialog(true);
  }
  advanceDialog(first) {
    const q = this.dialogQueue; if (!q) return;
    if (this._typing) { this._finishType(); return; }
    if (!first) sfx.ui();
    const line = q.lines.shift();
    if (!line) {
      this.el.dlg.classList.add('hidden'); this.dialogQueue = null;
      this.game.paused = false;
      q.onDone && q.onDone(); return;
    }
    const [who, text, style] = line;
    this.el.dlgName.textContent = who || '';
    this.el.dlgName.className = who === 'SYSTEM' || who === 'ORIGIN SYSTEM' ? 'sys' : style === 'boss' ? 'boss' : '';
    this.el.dlgName.style.display = who ? 'block' : 'none';
    this.el.dlgText.className = style === 'narr' ? 'narr' : style === 'shout' ? 'shout' : '';
    this.typeText(text);
  }
  typeText(text) {
    const el = this.el.dlgText; let i = 0; el.textContent = '';
    this._typing = true;
    this._finishType = () => { clearInterval(this._ti); el.textContent = text; this._typing = false; };
    clearInterval(this._ti);
    this._ti = setInterval(() => { i += 2; el.textContent = text.slice(0, i); if (i >= text.length) this._finishType(); }, 22);
  }

  // ---------------- Windows ----------------
  onUi(k) {
    sfx.ui();
    if (k === 'close') return this.close();
    if (this.openWin === k) return this.close();
    this.openWin = k;
    this.game.paused = true; this.game.input.reset();
    this.el.win.classList.remove('hidden');
    this.render();
  }
  close() {
    this.openWin = null; this.el.win.classList.add('hidden');
    if (!this.dialogQueue && !this.game.resultsOpen) this.game.paused = false;
  }
  render() {
    const k = this.openWin;
    const titles = { status: 'STATUS', inventory: 'INVENTORY', skills: 'SKILL', pause: 'MENU' };
    this.el.winTitle.textContent = titles[k] || k;
    const body = this.el.winBody;
    if (k === 'status') body.innerHTML = this.statusHTML();
    if (k === 'inventory') body.innerHTML = this.invHTML();
    if (k === 'skills') body.innerHTML = this.skillsHTML();
    if (k === 'pause') body.innerHTML = this.pauseHTML();
    body.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.doAction(b.dataset.do, b.dataset.arg); }));
  }
  doAction(a, arg) {
    const P = this.game.player;
    sfx.ui();
    if (a === 'stat' && P.stats.points > 0) { P.stats[arg]++; P.stats.points--; P.recalc(); }
    if (a === 'auto') { const order = ['STR', 'SEN', 'AGI', 'VIT', 'STR']; while (P.stats.points > 0) { P.stats[order[P.stats.points % order.length]]++; P.stats.points--; } P.recalc(); }
    if (a === 'sel') this.selItem = +arg;
    if (a === 'equip') { const it = P.inv[+arg]; if (it) { P.equip[ITEMS[it.id].slot] = it.id; P.recalc(); this.system(`Equip: <b>${ITEMS[it.id].name}</b>`, '', 1400); } }
    if (a === 'unequip') { P.equip[arg] = null; P.recalc(); }
    if (a === 'use') { this.close(); this.game.input.queue.push('potion'); return; }
    if (a === 'music') setMusic(!isMusicOn());
    if (a === 'restart') { location.reload(); return; }
    if (a === 'resume') { this.close(); return; }
    if (a === 'save') { this.game.save(); this.system('Progres tersimpan.', '', 1400); }
    this.render();
  }
  statusHTML() {
    const P = this.game.player, s = P.stats, T = P.total;
    const row = (k, label, v, plus) => `<div class="st-row"><b>${label}</b><span><span class="v">${v}</span>${plus ? `<button class="plus" data-do="stat" data-arg="${k}" ${s.points ? '' : 'disabled'}>+</button>` : ''}</span></div>`;
    const bonus = (k) => (T[k] - s[k] ? ` <small style="color:#6dff9c">(+${T[k] - s[k]})</small>` : '');
    return `
      <div class="st-grid">
        <div>
          ${row('', 'Nama', 'Mah Mate Viar')}
          ${row('', 'Job', s.job)}
          ${row('', 'Level', s.level)}
          ${row('', 'Title', s.title)}
          ${row('', 'HP', `${Math.ceil(P.hp)} / ${P.maxHp}`)}
          ${row('', 'MP', `${Math.floor(P.mp)} / ${P.maxMp}`)}
          ${row('', 'Serangan', P.atk)}
          ${row('', 'Pertahanan', P.def)}
          ${row('', 'Crit', `${Math.round(P.critRate * 100)}% · ×${P.critDmg.toFixed(2)}`)}
          ${row('', 'Jendela Parry', `${Math.round(P.parryWindow * 1000)} ms`)}
        </div>
        <div>
          ${row('STR', 'STR', s.STR + bonus('STR'), 1)}
          ${row('AGI', 'AGI', s.AGI + bonus('AGI'), 1)}
          ${row('VIT', 'VIT', s.VIT + bonus('VIT'), 1)}
          ${row('INT', 'INT', s.INT + bonus('INT'), 1)}
          ${row('SEN', 'SEN', s.SEN + bonus('SEN'), 1)}
          <div class="st-row"><b>Poin tersisa</b><span class="st-pts">${s.points}</span></div>
          ${s.points ? '<button class="sys-btn" data-do="auto">AUTO</button>' : ''}
          <div class="st-note">STR: serangan · AGI: crit & kecepatan · VIT: HP & def · INT: MP & regen · <b>SEN</b>: jendela perfect parry & crit damage</div>
        </div>
      </div>`;
  }
  invHTML() {
    const P = this.game.player;
    const eqSlot = (slot) => {
      const id = P.equip[slot]; const it = id && ITEMS[id];
      return `<div class="slot ${it ? RARITY[it.rarity].key : ''}" title="${slot}">${it ? it.icon : '<small style="font-size:10px;opacity:.5">' + slot.slice(0, 3).toUpperCase() + '</small>'}</div>`;
    };
    const cells = P.inv.map((s, i) => {
      const it = ITEMS[s.id]; const eq = P.equip[it.slot] === s.id;
      return `<div class="slot ${RARITY[it.rarity].key} ${eq ? 'eq' : ''} ${this.selItem === i ? 'sel' : ''}" data-do="sel" data-arg="${i}">${it.icon}${s.n > 1 ? `<em>${s.n}</em>` : ''}</div>`;
    }).join('');
    const empty = Array.from({ length: Math.max(0, 24 - P.inv.length) }, () => '<div class="slot"></div>').join('');
    let det = '<p>Pilih item.</p>';
    const sel = P.inv[this.selItem];
    if (sel) {
      const it = ITEMS[sel.id], R = RARITY[it.rarity];
      const cur = it.slot in P.equip && P.equip[it.slot] ? ITEMS[P.equip[it.slot]] : null;
      const cmp = (k, v, cv) => { const d = v - (cv || 0); return d ? ` <span class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : ''}${d})</span>` : ''; };
      const lines = [];
      if (it.atk) lines.push(`Serangan ${it.atk}${cmp('atk', it.atk, cur?.atk)}`);
      if (it.def) lines.push(`Pertahanan ${it.def}${cmp('def', it.def, cur?.def)}`);
      if (it.crit) lines.push(`Crit +${it.crit}%`);
      for (const k in it.stats || {}) lines.push(`${k} +${it.stats[k]}`);
      if (it.heal) lines.push(`Pulihkan ${it.heal * 100}% HP`);
      const eq = P.equip[it.slot] === sel.id;
      const btn = ['weapon', 'armor', 'accessory'].includes(it.slot)
        ? (eq ? `<button class="sys-btn ghost" data-do="unequip" data-arg="${it.slot}">LEPAS</button>` : `<button class="sys-btn" data-do="equip" data-arg="${this.selItem}">PAKAI</button>`)
        : it.slot === 'consumable' ? `<button class="sys-btn" data-do="use">GUNAKAN</button>` : '';
      det = `<h3 style="color:${R.color}">${it.icon} ${it.name}</h3><div class="rar" style="color:${R.color}">${R.name} · ${it.slot}</div><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul><p>${it.desc}</p>${btn}`;
    }
    return `<div class="inv"><div><div class="eqbar">${eqSlot('weapon')}${eqSlot('armor')}${eqSlot('accessory')}</div><div class="inv-grid">${cells}${empty}</div></div><div class="item-detail">${det}</div></div>`;
  }
  skillsHTML() {
    const P = this.game.player;
    const list = SKILLS.swordsman.map((sk) => {
      const locked = P.stats.level < sk.lv;
      const meta = sk.passive ? 'PASIF' : sk.ready ? `MP ${sk.mp} · CD ${sk.cd}s` : 'SEGERA (HARI 3)';
      return `<div class="sk ${locked ? 'locked' : ''}"><h4>${sk.name}</h4><div class="meta">Lv.${sk.lv} · ${meta}</div><p>${sk.desc}</p></div>`;
    }).join('');
    const fusion = SKILLS.fusion.map((f) => `<div class="sk hidden-sk"><h4>${f.name}</h4><div class="meta">SKILL FUSION · ORIGIN</div><p>${f.desc}</p></div>`).join('');
    return `<div class="sk-list">${list}${this.game.flags.originSeen ? fusion : ''}</div>`;
  }
  pauseHTML() {
    return `<div class="menu-col">
      <label>Musik <button class="sys-btn ghost" data-do="music">${isMusicOn() ? 'ON' : 'OFF'}</button></label>
      <label>Simpan progres <button class="sys-btn ghost" data-do="save">SIMPAN</button></label>
      <div class="st-note">Kontrol: joystick kiri = gerak · geser kanan = kamera · ⚔ serang (tahan = kombo) · ⛨ PARRY tepat saat serangan mengenai = PERFECT PARRY · » DODGE (kebal) · ⇑ JUMP (2× = double jump). <b>Kombo:</b> ⚔⚔ lalu ⇑ = Rising Slash (lempar musuh ke udara) → ⚔⚔⚔ di udara = kombo udara + Plunge. Lompat juga bisa menghindari gelombang kejut di tanah. Merah = tidak bisa di-parry, harus dodge/lompat.</div>
      <button class="sys-btn" data-do="resume">LANJUT</button>
      <button class="sys-btn red" data-do="restart">ULANG DARI AWAL</button>
    </div>`;
  }
  results(html) {
    this.openWin = 'results';
    this.el.winTitle.textContent = 'FLOOR CLEARED';
    this.el.winBody.innerHTML = html;
    this.el.win.classList.remove('hidden');
    this.el.winBody.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => this.doAction(b.dataset.do)));
  }
}
