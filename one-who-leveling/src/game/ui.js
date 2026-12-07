// HUD, [SYSTEM] notifications, windows (Status / Inventory / Skill / Menu), dialogue, damage numbers.
import * as THREE from 'three';
import { ITEMS, RARITY, SKILLS, SKILL_BY_ID, MASTERY, JOBS, WEAPON_JOB, weaponType, expToNext } from './data.js';
import { sfx, setMusic, isMusicOn } from '../engine/audio.js';
import { enhAtk, enhDef, COMBO_MP } from './player.js';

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
    this.potionBtn = document.querySelector('.act.potion:not(.mpot)');
    this.mpotBtn = document.querySelector('.act.mpot'); this.mpotN = $('mpot-n');
    this.dmgPool = [];
    this.activeDmg = [];
    this.v = new THREE.Vector3();
    this.combo = 0; this.comboT = 0;
    this.openWin = null; this.dialogQueue = null;
    this.selItem = null; this.selSkill = 'crescent';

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
    if (this.mpotBtn) {
      const mp = P.inv.find((x) => x.id === 'mana_potion'), n = mp ? mp.n : 0;
      if (this._mpn !== n) { this._mpn = n; this.mpotN.textContent = n; this.mpotBtn.classList.toggle('none', !n); }
      this.mpotBtn.querySelector('.cd').style.setProperty('--p', (P.cooldowns.mpot / 4) * 100);
    }
    if (this._job !== s.job) {
      this._job = s.job; this.el.job.textContent = s.job;
      const cls = { 'Mirror Blade': 'mirror', Lancer: 'lancer', Mage: 'mage', Assassin: 'assassin' };
      for (const c of Object.values(cls)) this.el.job.classList.toggle(c, cls[s.job] === c);
    }
    P.skills.forEach((sk, i) => {
      const b = this.skillBtns[i]; if (!b) return;
      const cd = P.cooldowns['skill' + i];
      const known = !!sk && P.knows(sk.id);
      b.querySelector('.cd').style.setProperty('--p', cd > 0 ? (cd / (P.cdMax['skill' + i] || sk?.cd || 1)) * 100 : 0);
      b.querySelector('.cdt').textContent = cd > 0.05 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd)) : '';
      b.classList.toggle('locked', !known);
      const cost = sk && !sk.passive ? P.skillInst(sk).mp : 0;
      b.classList.toggle('nomp', known && P.mp < cost);
      const mpc = b.querySelector('.mpc'), mv = known && cost ? cost + ' MP' : ''; if (mpc && mpc.textContent !== mv) mpc.textContent = mv;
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
    if (!P) return;
    P.skills.forEach((sk, i) => {
      const b = this.skillBtns[i]; if (!b) return;
      b.querySelector('.ic').innerText = sk ? sk.short || sk.name : '—';
      b.classList.toggle('fusion', !!sk?.fusion); b.classList.toggle('empty', !sk);
    });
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
    const titles = { status: 'STATUS', inventory: 'INVENTORY', skills: 'SKILL', pause: 'MENU', ...this.game.town.titles, ...this.game.bots.titles };
    this.el.winTitle.textContent = titles[k] || k;
    const body = this.el.winBody;
    if (k === 'status') body.innerHTML = this.statusHTML();
    if (k === 'inventory') body.innerHTML = this.invHTML();
    if (k === 'skills') body.innerHTML = this.skillsHTML();
    if (k === 'pause') body.innerHTML = this.pauseHTML();
    if (this.game.town.titles[k]) body.innerHTML = this.game.town.html(k);
    if (k === 'social') body.innerHTML = this.game.bots.html();
    body.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.doAction(b.dataset.do, b.dataset.arg); }));
  }
  doAction(a, arg) {
    const P = this.game.player;
    sfx.ui();
    if (a === 'stat' && P.stats.points > 0) { P.stats[arg]++; P.stats.points--; P.recalc(); }
    if (a === 'auto') { const order = ['STR', 'SEN', 'AGI', 'VIT', 'STR']; while (P.stats.points > 0) { P.stats[order[P.stats.points % order.length]]++; P.stats.points--; } P.recalc(); }
    if (a === 'sel') this.selItem = +arg;
    if (a === 'equip') {
      const it = P.inv[+arg], I = it && ITEMS[it.id];
      if (I && I.slot === 'weapon' && weaponType(it.id) !== 'sword' && !P.stats.multiJob) { sfx.denied(); this.system(`Job <b>${WEAPON_JOB[weaponType(it.id)]}</b> belum terbuka.`, 'warn', 1800); }
      else if (I && I.slot === 'weapon') { this.game.equipWeapon(it.id); this.system(`Equip: <b>${I.name}</b>`, '', 1400); }
      else if (I) { P.equip[I.slot] = it.id; P.recalc(); this.system(`Equip: <b>${I.name}</b>`, '', 1400); }
    }
    if (a === 'job') { if (this.game.switchJob(arg)) this.selSkill = null; }
    if (a === 'unequip') { if (arg === 'weapon') { sfx.denied(); this.system('Senjata tidak bisa dilepas — ganti dengan senjata lain.', 'warn', 1600); } else { P.equip[arg] = null; P.recalc(); } }
    if (a === 'use') { const it = P.inv[this.selItem]; this.close(); this.game.input.queue.push(it && it.id === 'mana_potion' ? 'mpot' : 'potion'); return; }
    if (a === 'town') { this.close(); this.game.resultsOpen = false; this.game.paused = false; this.game.goTown(); return; }
    if (this.game.town.act(a, arg)) { this.render(); return; }
    if (this.game.bots.act(a, arg)) { this.render(); return; }
    if (a === 'music') setMusic(!isMusicOn());
    if (a === 'restart') { location.reload(); return; }
    if (a === 'resume') { this.close(); return; }
    if (a === 'save') { this.game.save(); this.system('Progres tersimpan.', '', 1400); }
    if (a === 'sk') this.selSkill = arg;
    if (a === 'slot') {
      const [id, i] = arg.split(':'); const sl = P.stats.slots;
      const j = sl.indexOf(id); if (j >= 0) sl[j] = sl[+i]; sl[+i] = id;
      P.refreshSkills(); this.system(`<b>${SKILL_BY_ID[id].name}</b> dipasang di slot ${+i + 1}.`, '', 1300);
    }
    if (a === 'fuse') { this.close(); this.game.fuse(arg); return; }
    if (a === 'trial') { this.close(); this.game.resultsOpen = false; this.game.paused = false; this.game.startTrial(); return; }
    if (a === 'leaveTrial') { this.close(); this.game.endTrial(true); return; }
    if (a === 'continue') { this.close(); this.game.resultsOpen = false; this.game.paused = false; return; }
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
          ${s.multiJob ? `<div class="jobbar"><small>JOB</small>${['sword', 'spear', 'staff', 'dagger'].map((t) => {
            const name = t === 'sword' && s.mirrorUnlocked ? 'Mirror Blade' : WEAPON_JOB[t], J = JOBS[name];
            const has = P.inv.some((x) => ITEMS[x.id]?.slot === 'weapon' && weaponType(x.id) === t);
            return `<button class="sys-btn job-b ${P.wtype === t ? 'on' : 'ghost'}" style="--jc:#${J.color.toString(16).padStart(6, '0')}" data-do="job" data-arg="${t}" ${has ? '' : 'disabled'}>${name}</button>`;
          }).join('')}</div><div class="st-note">${JOBS[s.job].desc} · Serangan memakai <b>${JOBS[s.job].main}</b>.</div>` : ''}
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
      const en = (P.stats.enh || {})[s.id];
      return `<div class="slot ${RARITY[it.rarity].key} ${eq ? 'eq' : ''} ${this.selItem === i ? 'sel' : ''}" data-do="sel" data-arg="${i}">${it.icon}${s.n > 1 ? `<em>${s.n}</em>` : ''}${en ? `<i class="en">+${en}</i>` : ''}</div>`;
    }).join('');
    const empty = Array.from({ length: Math.max(0, 24 - P.inv.length) }, () => '<div class="slot"></div>').join('');
    let det = '<p>Pilih item.</p>';
    const sel = P.inv[this.selItem];
    if (sel) {
      const it = ITEMS[sel.id], R = RARITY[it.rarity];
      const cur = it.slot in P.equip && P.equip[it.slot] ? ITEMS[P.equip[it.slot]] : null;
      const cmp = (k, v, cv) => { const d = v - (cv || 0); return d ? ` <span class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : ''}${d})</span>` : ''; };
      const lines = [];
      const E = P.stats.enh || {}, curId = P.equip[it.slot];
      const atkV = enhAtk(it, E[sel.id]), defV = enhDef(it, E[sel.id]), cAtk = cur ? enhAtk(cur, E[curId]) : 0, cDef = cur ? enhDef(cur, E[curId]) : 0;
      if (it.atk) lines.push(`Serangan ${atkV}${cmp('atk', atkV, cAtk)}`);
      if (it.def) lines.push(`Pertahanan ${defV}${cmp('def', defV, cDef)}`);
      if (it.regen) lines.push(`Regen HP +${it.regen}/dtk`);
      if (it.mana) lines.push(`Pulihkan ${it.mana * 100}% MP`);
      if (it.crit) lines.push(`Crit +${it.crit}%`);
      for (const k in it.stats || {}) lines.push(`${k} +${it.stats[k]}`);
      if (it.heal) lines.push(`Pulihkan ${it.heal * 100}% HP`);
      const eq = P.equip[it.slot] === sel.id;
      const btn = ['weapon', 'armor', 'accessory'].includes(it.slot)
        ? (eq ? `<button class="sys-btn ghost" data-do="unequip" data-arg="${it.slot}">LEPAS</button>` : `<button class="sys-btn" data-do="equip" data-arg="${this.selItem}">PAKAI</button>`)
        : it.slot === 'consumable' ? `<button class="sys-btn" data-do="use">GUNAKAN</button>` : '';
      const tl = it.slot === 'weapon' ? `${{ sword: 'Pedang', spear: 'Tombak', staff: 'Tongkat', dagger: 'Belati' }[weaponType(sel.id)]} · ${WEAPON_JOB[weaponType(sel.id)]}` : it.slot;
      const en = (P.stats.enh || {})[sel.id];
      det = `<h3 style="color:${R.color}">${it.icon} ${it.name}${en ? ` <span class="enh">+${en}</span>` : ''}</h3><div class="rar" style="color:${R.color}">${R.name} · ${tl}</div><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul><p>${it.desc}</p>${btn}`;
    }
    return `<div class="inv"><div><div class="eqbar">${eqSlot('weapon')}${eqSlot('armor')}${eqSlot('accessory')}</div><div class="inv-grid">${cells}${empty}</div></div><div class="item-detail">${det}</div></div>`;
  }
  skillsHTML() {
    const P = this.game.player, s = P.stats, g = this.game;
    const stars = (id) => { const m = P.mastery(id); return '★'.repeat(m) + '<i>' + '★'.repeat(5 - m) + '</i>'; };
    const row = (sk) => {
      const known = P.knows(sk.id), slot = s.slots.indexOf(sk.id);
      return `<div class="sk-row ${known ? '' : 'locked'} ${sk.fusion ? 'fus' : ''} ${this.selSkill === sk.id ? 'sel' : ''}" data-do="sk" data-arg="${sk.id}">
        <b>${sk.name}</b><span>${known ? `<span class="stars">${stars(sk.id)}</span>` : sk.fusion ? '◆ FUSION' : 'Lv.' + sk.lv}${slot >= 0 ? `<em>${slot + 1}</em>` : ''}${sk.passive ? '<em class="pas">P</em>' : ''}</span></div>`;
    };
    const J = JOBS[s.job], tree = SKILLS[J.tree] || SKILLS.swordsman;
    const fusionKnown = J.tree === 'swordsman' && (g.flags.originSeen || s.fused.length);
    const list = `<div class="sk-sep" style="color:#${J.color.toString(16).padStart(6, '0')}">${s.job.toUpperCase()}</div>` + tree.map(row).join('') + (fusionKnown ? '<div class="sk-sep">SKILL FUSION · ORIGIN</div>' + SKILLS.fusion.filter((f) => s.fused.includes(f.id)).map(row).join('') : '');
    const sk = (this.selSkill && (tree.some((x) => x.id === this.selSkill) || (fusionKnown && s.fused.includes(this.selSkill))) && SKILL_BY_ID[this.selSkill]) || tree[0];
    const known = P.knows(sk.id), m = P.mastery(sk.id), uses = s.mastery[sk.id] || 0;
    const inst = P.skillInst(sk);
    const next = m < 5 ? `${uses}/${MASTERY[m]} pemakaian → ★${m + 1}` : 'MAX · CD −15%';
    let det = `<h3 class="${sk.fusion ? 'fus' : ''}">${sk.name}</h3>
      <div class="rar">${sk.fusion ? 'FUSION · ' : ''}${sk.passive ? 'PASIF' : `MP ${inst.mp} · CD ${inst.cd.toFixed(1)}s`}${sk.lv && !sk.fusion ? ` · Lv.${sk.lv}` : ''}</div>
      <p>${sk.desc}</p>`;
    if (known) det += `<div class="mast"><span class="stars">${stars(sk.id)}</span> <small>${next}</small><br><small>Damage +${Math.round((m - 1) * 7)}% dari mastery</small></div>`;
    if (known && !sk.passive) det += `<div class="slotbar">${[0, 1, 2, 3].map((i) => `<button class="sys-btn ${s.slots[i] === sk.id ? '' : 'ghost'}" data-do="slot" data-arg="${sk.id}:${i}">${i + 1}</button>`).join('')}<small>pasang ke slot</small></div>`;
    else if (!known) det += `<p class="lockmsg">${sk.fusion ? 'Belum di-fusion.' : `Terbuka di Lv.${sk.lv}.`}</p>`;
    // fusion lab
    let fus = '';
    if (fusionKnown) {
      const frags = P.inv.find((x) => x.id === 'frag_origin')?.n || 0;
      fus = `<div class="fus-lab"><div class="sk-sep">◆ SKILL FUSION <small>Fragment of Origin: ${frags}</small></div>` + SKILLS.fusion.map((f) => {
        if (s.fused.includes(f.id)) return `<div class="fus-r done"><b>${f.name}</b><small>✔ dimiliki</small></div>`;
        const okA = P.knows(f.from[0]) && P.mastery(f.from[0]) >= 5, okB = P.knows(f.from[1]) && P.mastery(f.from[1]) >= 5;
        const req = (id, ok) => `<span class="${ok ? 'ok' : ''}">${SKILL_BY_ID[id].name} ${ok ? '★MAX' : '★' + (P.knows(id) ? P.mastery(id) : '–')}</span>`;
        const can = okA && okB && frags > 0;
        const hint = f.id === 'mirrorsev' && s.job !== 'Mirror Blade' ? '' : '';
        return `<div class="fus-r"><b>${f.name}</b><small>${req(f.from[0], okA)} + ${req(f.from[1], okB)} + ◆1</small>${hint}<button class="sys-btn ${can ? '' : 'ghost'}" data-do="fuse" data-arg="${f.id}" ${can ? '' : 'disabled'}>FUSE</button></div>`;
      }).join('') + '</div>';
    }
    return `<div class="sk-win"><div class="sk-col">${list}</div><div class="sk-det">${det}${fus}</div></div>`;
  }
  pauseHTML() {
    return `<div class="menu-col">
      <label>Musik <button class="sys-btn ghost" data-do="music">${isMusicOn() ? 'ON' : 'OFF'}</button></label>
      <label>Simpan progres <button class="sys-btn ghost" data-do="save">SIMPAN</button></label>
      <div class="st-note">Kontrol: joystick kiri = gerak · geser kanan = kamera · ⚔ serang (tahan = kombo) · ⛨ PARRY tepat saat serangan mengenai = PERFECT PARRY · » DODGE (kebal) · ⇑ JUMP. <b>Kombo udara memakai MP:</b> ⚔⚔ lalu ⇑ = Rising Slash (${COMBO_MP.launch} MP) · double jump ${COMBO_MP.doubleJump} MP · ⚔ di udara ${COMBO_MP.air} MP · Plunge ${COMBO_MP.plunge} MP. Musuh yang terus di-juggle makin kebal & jatuh. MP pulih dari serangan dasar di tanah, regen, dan 💧 Blue Potion. Lompat juga bisa menghindari gelombang kejut di tanah. Merah = tidak bisa di-parry, harus dodge/lompat. <b>Skill:</b> buka SK untuk memasang skill ke 4 slot; makin sering dipakai, mastery ★ naik. Dua skill ★MAX + Fragment of Origin = <b>Skill Fusion</b>.</div>
      <button class="sys-btn" data-do="resume">LANJUT</button>
      ${this.game.canGoTown() ? '<button class="sys-btn ghost" data-do="town">⌂ KEMBALI KE KOTA</button>' : ''}
      ${this.game.trial ? '<button class="sys-btn ghost" data-do="leaveTrial">KELUAR DARI TRIAL</button>' : ''}
      <button class="sys-btn red" data-do="restart">ULANG DARI AWAL</button>
    </div>`;
  }
  results(html, title = 'FLOOR CLEARED') {
    this.openWin = 'results';
    this.el.winTitle.textContent = title;
    this.el.winBody.innerHTML = html;
    this.el.win.classList.remove('hidden');
    this.el.winBody.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => this.doAction(b.dataset.do)));
  }
}
