// Day 6: the "MMO" layer. Other hunters (bots) walking around, world chat, guilds and the ranking board.
// Everything is local and simulated: the roster grows over play time so the world feels alive offline.
import * as THREE from 'three';
import { buildHunter, blankPose, locomotion, applyPose, blobShadow } from './models.js';
import { sfx } from '../engine/audio.js';

const JOB_LIST = ['Swordsman', 'Swordsman', 'Lancer', 'Mage', 'Rogue', 'Priest'];
const JOB_COL = { Swordsman: '#7fd8ff', Lancer: '#ffc94a', Mage: '#c9a8ff', Rogue: '#ff7a8a', Priest: '#f4f0d8' };
const NAMES = ['Kaelra', 'BimaSakti', 'xXReaperXx', 'Yuna_Heals', 'RizkyLancer', 'Tobi.exe', 'SirLuthen', 'NekoMage', 'Garuda07', 'Ayu~',
  'Fenrik', 'Dimas_RK', 'MbakSri', 'IronVex', 'Lumi', 'Rendra', 'PorterLegend', 'Kirana', 'Zephyr', 'Hendro99',
  'Sasa', 'OmBrewok', 'CendolHunter', 'Valka', 'Arjuna_X', 'Mochi', 'Bayu.B', 'Selin', 'KopiTubruk', 'Draven'];
export const GUILDS = [
  { id: 'dawn', name: 'Fajar Perak', tag: 'FP', buff: 'exp', per: 0.04, minLv: 1, color: '#cfe3ff', motto: 'Guild terbesar di Distrik Kaki Menara. Ramah pemula.' },
  { id: 'lantern', name: 'Lentera Kota', tag: 'LK', buff: 'gold', per: 0.05, minLv: 5, color: '#ffd27a', motto: 'Pedagang dan pemburu bounty. Gold dulu, gengsi belakangan.' },
  { id: 'fang', name: 'Taring Besi', tag: 'TB', buff: 'mp', per: 0.06, minLv: 12, color: '#ff8a7a', motto: 'Hanya untuk yang serius menaklukkan Menara.' },
];
const BUFF_TXT = { exp: 'EXP', gold: 'Gold', mp: 'Regen MP' };
const G_EXP = [0, 1500, 5000, 12000, 26000]; // guild level 1..5
const CREATE_COST = 1500;

// ---------------- chat lines ----------------
const AMBIENT = [
  'ada yang mau party Lantai 1? butuh tank', 'WTS Gloom Edge +5, PM aja', 'WTB Abyss Crystal 300G', 'jual Gloom Shard x20 murah',
  'Grell jual gosip 100G, worth gak sih?', 'Bram tadi bilang aku hebat. padahal aku cuma beli potion', 'lag gak sih di halaman menara?',
  'parry Gorrath tuh timingnya pas rantainya kuning', 'Ash Hound kalau nerkam, lompat aja', 'siapa yang AFK di depan papan bounty wkwk',
  'Trial of Echoes wave 10 susah bgt', 'GG semua, aku off dulu', 'pagi semua~', 'ada Priest nganggur? party Trial', 'Mage tuh kuat gak sih sekarang?',
  'Mira cakep ya. eh maksudku pelayanannya bagus', 'tolong jangan spam skill di kota, efeknya silau', 'aku masih Rank E… doain naik',
  'katanya ada dinding retak di Hall of Gloom', 'ceiling level aku 18. udah mentok. sedih', 'beli potion di Grell atau craft di Bram? lebih hemat craft',
];
const AMB_F2 = ['Lantai 2 airnya dingin bgt', 'Wisp nembak dari jauh, parry bolanya!', 'Ossian dentang loncengnya sakit, menjauh dulu', 'Pengantin itu fase 2 manggil Wisp, hati-hati',
  'party Lantai 2, butuh 1 lagi', 'Drowned kalau nyengkram merah, jangan diparry', 'katanya di Lantai 2 ada makam tersembunyi'];
const AMB_TOWN = ['WTS Hunter Coat +3', 'yang di depan toko Grell, minggir dong haha', 'lagi nunggu party di air mancur', 'craft potion dulu ah'];
const PAIRS = [
  ['ada yang tau cara buka makam di Lantai 2?', 'lonceng, bro. tiga-tiganya, cepet-cepetan'],
  ['Gatekeeper Lantai 1 itu emang bisa di-solo?', 'gak mungkin. party A-Rank aja 10 orang'],
  ['bagusan Lancer atau Swordsman?', 'Lancer jangkauannya panjang, Swordsman parrynya enak'],
  ['siapa yang top 1 ranking sekarang?', 'cek aja papan ranking, berubah terus'],
  ['Seyra Valen beneran S-Rank?', 'beneran. aku pernah liat dia lewat, dingin bgt orangnya'],
  ['guild mana yang bagus buat pemula?', 'Fajar Perak, buff EXP-nya lumayan'],
];
// reactions to world events
const REACT = {
  ignar: ['HAH?? siapa yang ngalahin Ignar?', 'data disegel Asosiasi? mencurigakan', 'pasti party Seyra', 'Mira di meja depan cuma senyum waktu kutanya', 'portal ijo di halaman menara itu baru ya??', 'Lantai 2 kebuka!! gas'],
  bride: ['Pengantin di Lantai 2 udah tumbang??', 'hunter misterius itu lagi?', 'ini orang yang sama kayak yang ngalahin Ignar kan', 'aku mau jadi muridnya siapapun dia', 'Asosiasi nyembunyiin apa sih'],
  enhance: ['+{n} di bengkel Bram?? serius?', 'Bram, tempa punyaku juga dong', 'hoki bgt orang itu', 'aku gagal +5 tiga kali barusan…'],
  trial: ['wave {n} di Trial?? gila', 'rekor baru di Trial of Echoes katanya', 'siapa itu yang tembus wave {n}'],
};
const QUICK = [
  { id: 'hi', t: 'Halo semua!', rep: ['halo~', 'hai!', 'yo', 'halo hunter baru?', 'met main'] },
  { id: 'lfp', t: 'LF party Lantai 2', rep: ['level berapa?', 'aku ikut! eh tapi aku Lv.9', 'nanti ya abis bounty', 'Lantai 2? berani bgt', 'udah full, maaf'] },
  { id: 'tips', t: 'Ada tips lawan Pengantin?', rep: ['bola cahayanya diparry satu-satu', 'kalau ada lingkaran merah, lari!', 'HP 50% dia manggil Wisp, bunuh Wispnya dulu', 'bawa Mana Potion banyak'] },
  { id: 'gg', t: 'GG!', rep: ['GG!', 'gg wp', 'GG bro', 'mantap'] },
  { id: 'thx', t: 'Makasih!', rep: ['sama-sama', 'santai', 'yoi', '👍'] },
];

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function tagSprite(top, name, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 150;
  const x = c.getContext('2d'); x.textAlign = 'center';
  x.font = '700 32px system-ui, sans-serif'; x.fillStyle = 'rgba(190,210,235,0.9)'; x.fillText(top, 256, 46);
  x.font = '800 48px system-ui, sans-serif'; x.lineWidth = 9; x.strokeStyle = 'rgba(5,8,16,0.9)';
  x.strokeText(name, 256, 108); x.fillStyle = color; x.fillText(name, 256, 108);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(1.7, 0.5, 1); s.renderOrder = 5; return s;
}
function bubbleSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d'); x.font = '700 34px system-ui, sans-serif';
  const t = text.length > 26 ? text.slice(0, 25) + '…' : text;
  const w = Math.min(500, x.measureText(t).width + 40);
  x.fillStyle = 'rgba(250,252,255,0.94)'; x.strokeStyle = 'rgba(20,30,50,0.9)'; x.lineWidth = 4;
  x.beginPath(); x.roundRect(256 - w / 2, 8, w, 76, 18); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(240, 82); x.lineTo(256, 110); x.lineTo(272, 82); x.fill();
  x.fillStyle = '#16203a'; x.textAlign = 'center'; x.fillText(t, 256, 58);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  s.scale.set(2.2, 0.55, 1); s.renderOrder = 7; return s;
}

const AREAS = [
  { room: 'town', n: 7, minLv: 1 },
  { room: 'entrance', n: 3, minLv: 1 },
  { room: 'f2entry', n: 3, minLv: 13 },
];

export class Bots {
  constructor(game) {
    this.game = game;
    this.state = { clock: 0, guild: null, contrib: 0, gexp: {}, custom: null, recruits: [], checkin: '', log: [] };
    // deterministic roster
    let s = 7;
    const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    this.roster = NAMES.map((name, i) => {
      const job = JOB_LIST[Math.floor(R() * JOB_LIST.length)];
      const base = 4 + Math.floor(R() * R() * 34);
      const g = R();
      return { id: i, name, job, seed: 1000 + i * 77, base, rate: 0.6 + R() * 2.6, gear: Math.floor(R() * 420), trialB: Math.floor(R() * 5),
        guild: g < 0.3 ? 'dawn' : g < 0.5 ? 'lantern' : g < 0.62 ? 'fang' : null, fem: R() < 0.45 };
    });
    this.live = []; this.area = null; this.areaT = 0;
    this.chatT = 4 + Math.random() * 4; this.guildT = 60;
    this.tab = 'rank'; this.rankBy = 'level'; this.msg = '';
    this.titles = { social: 'SOSIAL · HUNTER' };
    this.el = document.getElementById('chat');
    if (this.el) this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.tab = 'chat'; game.ui.onUi('social'); });
  }

  // ---------------- roster ----------------
  level(b) { return Math.min(60, b.base + Math.floor(b.rate * this.state.clock / 1200)); }
  power(b) { return this.level(b) * 42 + b.gear; }
  trial(b) { return Math.max(0, Math.floor(this.level(b) / 2.6) + b.trialB - 3); }
  guildOf(b) {
    const r = this.state.recruits.includes(b.id) && this.state.custom; return r ? 'custom' : b.guild;
  }
  guildDef(id) { return id === 'custom' ? this.state.custom : GUILDS.find((g) => g.id === id); }
  playerPower() { const P = this.game.player; return Math.round(P.atk * 5 + P.maxHp * 0.6 + P.def * 4 + P.maxMp * 0.3); }

  // ---------------- guild buffs ----------------
  glevel(id = this.state.guild) {
    if (!id) return 0; const x = this.state.gexp[id] || 0; let L = 1;
    for (let i = 0; i < G_EXP.length; i++) if (x >= G_EXP[i]) L = i + 1; return L;
  }
  mul(kind) { const G = this.guildDef(this.state.guild); return G && G.buff === kind ? 1 + G.per * this.glevel() : 1; }
  expMul() { return this.mul('exp'); }
  goldMul() { return this.mul('gold'); }
  mpMul() { return this.mul('mp'); }

  // ---------------- world bots ----------------
  update(dt) {
    this.state.clock += dt;
    const P = this.game.player, W = this.game.world;
    this.areaT -= dt;
    if (this.areaT <= 0) {
      this.areaT = 0.6;
      const A = AREAS.find((a) => W.inRoom(a.room, P.pos)) || null;
      if (A !== this.area) { this.despawn(); this.area = A; if (A) this.spawn(A); }
    }
    for (const b of this.live) this.step(b, dt, P);
    // ambient chat
    this.chatT -= dt;
    if (this.chatT <= 0 && !this.game.cutscene?.active) { this.chatT = 9 + Math.random() * 12; this.ambient(); }
    // the guild lives on without you
    this.guildT -= dt;
    if (this.guildT <= 0) {
      this.guildT = 50 + Math.random() * 40;
      const id = this.state.guild;
      if (id) {
        this.state.gexp[id] = (this.state.gexp[id] || 0) + 40 + Math.floor(Math.random() * 80);
        if (id === 'custom' && this.state.recruits.length < 8 && Math.random() < 0.45) this.recruit();
      }
    }
  }
  spawn(A) {
    const lvOk = this.roster.filter((b) => this.level(b) >= A.minLv);
    const pool = lvOk.sort(() => Math.random() - 0.5).slice(0, A.n);
    for (const d of pool) {
      const rig = buildHunter({ job: d.job, seed: d.seed, female: d.fem });
      const pos = this.game.world.randomIn(A.room, 2.5, this.game.player.pos, 6);
      rig.root.position.copy(pos);
      const G = this.guildDef(this.guildOf(d));
      const tag = tagSprite(`${G ? `[${G.tag}] ` : ''}Lv.${this.level(d)} ${d.job}`, d.name, JOB_COL[d.job]);
      const shadow = blobShadow(0.5);
      this.game.scene.add(rig.root, tag, shadow);
      const b = { d, rig, pos: rig.root.position, tag, shadow, yaw: Math.random() * 6.28, target: null, wait: Math.random() * 3, speed: 0, phase: 0, t: Math.random() * 9,
        base: blankPose(), style: rig.extras.style, bubble: null, bubbleT: 0, room: A.room };
      this.live.push(b);
    }
  }
  despawn() {
    for (const b of this.live) { this.game.scene.remove(b.rig.root, b.tag, b.shadow); if (b.bubble) this.game.scene.remove(b.bubble); }
    this.live = [];
  }
  step(b, dt, P) {
    const W = this.game.world;
    b.t += dt;
    let moving = false;
    if (b.wait > 0) b.wait -= dt;
    else {
      if (!b.target) b.target = W.randomIn(b.room, 2.5);
      const dx = b.target.x - b.pos.x, dz = b.target.z - b.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { b.target = null; b.wait = 2 + Math.random() * 6; }
      else {
        const sp = 2.1, nx = b.pos.x + (dx / d) * sp * dt, nz = b.pos.z + (dz / d) * sp * dt;
        const nearP = Math.hypot(nx - P.pos.x, nz - P.pos.z) < 1.1;
        if (!W.walkable(nx, nz, 0.4) || nearP) { b.target = null; b.wait = 0.6 + Math.random() * 1.5; }
        else { b.pos.x = nx; b.pos.z = nz; moving = true; b.yaw = Math.atan2(dx, dz); }
      }
    }
    // idle: glance at the player when close
    if (!moving && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < 5) b.yaw = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z);
    b.speed += ((moving ? 0.55 : 0) - b.speed) * Math.min(1, dt * 6);
    b.phase += dt * b.speed * 13;
    let ry = b.rig.root.rotation.y, df = ((b.yaw - ry + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    b.rig.root.rotation.y = ry + df * Math.min(1, dt * 8);
    applyPose(b.rig, locomotion(b.base, b.phase, b.speed, b.t, b.style));
    if (b.rig.extras.cape) b.rig.extras.cape.rotation.x = 0.1 + b.speed * 0.5 + Math.sin(b.t * 1.7) * 0.05;
    b.tag.position.set(b.pos.x, 2.45, b.pos.z);
    b.shadow.position.set(b.pos.x, 0.02, b.pos.z);
    if (b.bubble) { b.bubbleT -= dt; b.bubble.position.set(b.pos.x, 2.95, b.pos.z); if (b.bubbleT <= 0) { this.game.scene.remove(b.bubble); b.bubble = null; } }
  }
  say(b, text) {
    if (b.bubble) this.game.scene.remove(b.bubble);
    b.bubble = bubbleSprite(text); b.bubbleT = 4.5; this.game.scene.add(b.bubble);
  }

  // ---------------- chat ----------------
  post(who, text, kind = '') {
    const line = { who, text, kind, col: who && this.roster.find((r) => r.name === who) ? JOB_COL[this.roster.find((r) => r.name === who).job] : '#9fe3ff' };
    this.state.log.push(line); if (this.state.log.length > 40) this.state.log.shift();
    const vis = this.live.find((b) => b.d.name === who); if (vis && kind !== 'sys') this.say(vis, text);
    if (!this.el) return;
    const div = document.createElement('div');
    div.className = 'cl ' + kind;
    div.innerHTML = kind === 'sys' ? `<b>${esc(text)}</b>` : `<b style="color:${line.col}">${kind === 'guild' ? '[G] ' : ''}${esc(who)}</b> ${esc(text)}`;
    this.el.appendChild(div);
    while (this.el.children.length > 3) this.el.firstChild.remove();
    setTimeout(() => div.classList.add('fade'), 9000);
    setTimeout(() => div.remove(), 10500);
    if (this.game.ui.openWin === 'social' && this.tab === 'chat') this.game.ui.render();
  }
  speaker(preferLive = 0.45) {
    if (this.live.length && Math.random() < preferLive) return rnd(this.live).d;
    return rnd(this.roster);
  }
  ambient() {
    const F = this.game.flags;
    if (Math.random() < 0.18) {
      const [q, a] = rnd(PAIRS), A = this.speaker(), B = rnd(this.roster.filter((r) => r !== A));
      this.post(A.name, q); setTimeout(() => this.post(B.name, a), 2500 + Math.random() * 2000); return;
    }
    let pool = AMBIENT;
    if (F.floor1Cleared) pool = pool.concat(AMB_F2);
    if (this.area?.room === 'town') pool = pool.concat(AMB_TOWN);
    if (this.area?.room === 'f2entry') pool = AMB_F2;
    if (this.state.guild && Math.random() < 0.15) {
      const mates = this.members().filter((m) => !m.me);
      if (mates.length) { this.post(rnd(mates).name, rnd(['ada yang mau donasi guild?', 'buff guild naik level lagi!', 'selamat malam guild', 'besok raid Trial bareng yuk', 'ketua mana nih?']), 'guild'); return; }
    }
    this.post(this.speaker().name, rnd(pool));
  }
  react(kind, n) {
    const lines = REACT[kind].slice().sort(() => Math.random() - 0.5).slice(0, 3);
    lines.forEach((t, i) => setTimeout(() => this.post(this.speaker(0.5).name, t.replace('{n}', n)), 2200 + i * (2200 + Math.random() * 1600)));
  }
  /** game hooks: 'ignar' | 'bride' | 'enhance' (n = new +level) | 'trial' (n = wave) | 'level' (n = lv) */
  event(kind, arg) {
    const n = typeof arg === 'number' ? arg : 0;
    if (kind === 'ignar') { this.post('', '[DUNIA] Gatekeeper Lantai 1, Ignar, ditumbangkan! Pelaku: hunter TAK DIKENAL (data disegel Asosiasi).', 'sys'); this.react('ignar'); }
    if (kind === 'bride') { this.post('', '[DUNIA] The Mourning Bride, Gatekeeper Lantai 2, telah beristirahat. Pelaku: hunter TAK DIKENAL.', 'sys'); this.react('bride'); }
    if (kind === 'enhance' && n >= 7) { this.post('', `[DUNIA] Seseorang berhasil menempa senjata +${n} di Bengkel Bram!`, 'sys'); this.react('enhance', n); }
    if (kind === 'trial' && n >= 10) { this.post('', `[DUNIA] Rekor Trial of Echoes: gelombang ${n}!`, 'sys'); this.react('trial', n); }
    if (kind === 'level' && this.state.guild && n % 2 === 0) {
      const mates = this.members().filter((m) => !m.me);
      if (mates.length) setTimeout(() => this.post(rnd(mates).name, rnd([`GG naik Lv.${n}!`, `wih Lv.${n}, cepet bgt`, `selamat Lv.${n}! traktir dong`]), 'guild'), 1500);
    }
  }
  quick(id) {
    const Q = QUICK.find((q) => q.id === id); if (!Q) return;
    this.state.log.push({ who: 'Viar', text: Q.t, kind: 'me', col: '#57c7ff' });
    if (this.el) { const div = document.createElement('div'); div.className = 'cl me'; div.innerHTML = `<b style="color:#57c7ff">Viar</b> ${esc(Q.t)}`; this.el.appendChild(div); while (this.el.children.length > 3) this.el.firstChild.remove(); setTimeout(() => div.remove(), 9000); }
    const reps = Q.rep.slice().sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 2));
    reps.forEach((t, i) => setTimeout(() => this.post(this.speaker(0.6).name, t), 1400 + i * 1800 + Math.random() * 800));
  }

  // ---------------- guild ----------------
  members() {
    const id = this.state.guild; if (!id) return [];
    const list = this.roster.filter((b) => this.guildOf(b) === id).map((b) => ({ name: b.name, lv: this.level(b), job: b.job, contrib: (b.seed * 13) % 900 + this.level(b) * 20 }));
    list.push({ name: 'Mah Mate Viar', lv: this.game.player.stats.level, job: this.game.player.stats.job, contrib: this.state.contrib, me: true });
    return list.sort((a, b) => b.contrib - a.contrib);
  }
  recruit() {
    const free = this.roster.filter((b) => !b.guild && !this.state.recruits.includes(b.id)); if (!free.length) return;
    const b = rnd(free); this.state.recruits.push(b.id);
    this.post(b.name, rnd(['halo, boleh gabung guild?', 'makasih udah nerima aku!', 'salam kenal semua']), 'guild');
  }

  // ---------------- window ----------------
  html() {
    const g = this.game, P = g.player;
    const tabBtn = (id, label) => `<button class="sys-btn ${this.tab === id ? '' : 'ghost'}" data-do="so-tab" data-arg="${id}">${label}</button>`;
    const head = `<div class="tw-tabs">${tabBtn('rank', 'RANKING')}${tabBtn('guild', 'GUILD')}${tabBtn('chat', 'CHAT')}<span class="tw-gold">◈ ${P.stats.gold.toLocaleString('id-ID')} G</span></div>`;
    const msg = this.msg ? `<div class="tw-msg">${this.msg}</div>` : ''; this.msg = '';
    let body = '';
    if (this.tab === 'rank') {
      const key = this.rankBy;
      const val = { level: (b) => this.level(b), power: (b) => this.power(b), trial: (b) => this.trial(b) }[key];
      const meV = { level: P.stats.level, power: this.playerPower(), trial: g.flags.trialBest || 0 }[key];
      const rows = this.roster.map((b) => ({ name: b.name, job: b.job, g: this.guildDef(this.guildOf(b)), v: val(b) }));
      const G = this.guildDef(this.state.guild);
      rows.push({ name: 'Mah Mate Viar', job: P.stats.job, g: G, v: meV, me: true });
      rows.sort((a, b) => b.v - a.v);
      const myIdx = rows.findIndex((r) => r.me);
      const show = rows.slice(0, 10); if (myIdx >= 10) show.push(rows[myIdx]);
      const sub = (id, label) => `<button class="sys-btn ${key === id ? '' : 'ghost'} sm" data-do="so-rank" data-arg="${id}">${label}</button>`;
      const unit = { level: 'Lv.', power: 'PWR', trial: 'Wave' }[key];
      body = `<div class="tw-tabs">${sub('level', 'LEVEL')}${sub('power', 'POWER')}${sub('trial', 'TRIAL')}</div>
        <div class="tw-list rank">${show.map((r) => { const i = rows.indexOf(r) + 1; return `<div class="tw-row rk ${r.me ? 'me' : ''} ${i <= 3 ? 'top' + i : ''}"><span class="rk-n">${i}</span><div class="tw-t"><b style="color:${r.me ? '#57c7ff' : JOB_COL[r.job]}">${esc(r.name)}${r.me ? ' (kamu)' : ''}</b><small>${r.job}${r.g ? ` · [${esc(r.g.tag)}] ${esc(r.g.name)}` : ''}</small></div><span class="rk-v">${unit} ${r.v.toLocaleString('id-ID')}</span></div>`; }).join('')}</div>
        <p class="tw-note">Publik melihatmu sebagai <b>Rank F · Lv.??</b>. Data kenaikan levelmu disamarkan oleh Asosiasi (Mira Fenn). Peringkat ini hanya terlihat olehmu.</p>`;
    }
    if (this.tab === 'guild') {
      const id = this.state.guild;
      if (!id) {
        body = `<p class="tw-note">Bergabung dengan guild memberi buff permanen yang naik seiring level guild (maks. Lv.5). Donasi Gold menaikkan level guild.</p><div class="tw-list">` +
          GUILDS.map((G) => { const ok = P.stats.level >= G.minLv; const n = this.roster.filter((b) => b.guild === G.id).length;
            return `<div class="tw-row big"><div class="tw-t"><b style="color:${G.color}">[${G.tag}] ${G.name}</b> <small class="tier">Lv.${this.glevel(G.id)}</small><small>${G.motto}</small><small>Buff: <b>${BUFF_TXT[G.buff]} +${Math.round(G.per * 100)}%</b> per level guild · ${n} anggota · syarat Lv.${G.minLv}</small></div><button class="sys-btn ${ok ? '' : 'ghost'}" data-do="g-join" data-arg="${G.id}" ${ok ? '' : 'disabled'}>GABUNG</button></div>`; }).join('') +
          `<div class="tw-row big"><div class="tw-t"><b>Dirikan guild sendiri</b><small>${CREATE_COST.toLocaleString('id-ID')} G · syarat Lv.10. Anggota baru akan bergabung seiring waktu.</small>
            <div class="g-make"><input id="g-name" maxlength="14" placeholder="Nama guild" /><select id="g-buff"><option value="exp">EXP</option><option value="gold">Gold</option><option value="mp">Regen MP</option></select></div></div>
            <button class="sys-btn" data-do="g-create">DIRIKAN</button></div></div>`;
      } else {
        const G = this.guildDef(id), L = this.glevel(), x = this.state.gexp[id] || 0, nx = G_EXP[L] ?? G_EXP[G_EXP.length - 1];
        const mem = this.members();
        const today = new Date().toDateString();
        body = `<div class="tw-row big"><div class="tw-t"><b style="color:${G.color || '#9fe3ff'}">[${esc(G.tag)}] ${esc(G.name)}</b> <small class="tier">Guild Lv.${L}</small>
            <small>Buff aktif: <b class="good">${BUFF_TXT[G.buff]} +${Math.round(G.per * L * 100)}%</b></small>
            <div class="tw-bar gold"><i style="width:${L >= 5 ? 100 : Math.min(100, ((x - G_EXP[L - 1]) / (nx - G_EXP[L - 1])) * 100)}%"></i><span>${L >= 5 ? 'MAKS' : `${x.toLocaleString('id-ID')} / ${nx.toLocaleString('id-ID')}`}</span></div></div></div>
          <div class="tw-tabs"><button class="sys-btn sm" data-do="g-don" data-arg="200">DONASI 200 G</button><button class="sys-btn sm" data-do="g-don" data-arg="1000">DONASI 1.000 G</button>
            <button class="sys-btn sm ${this.state.checkin === today ? 'ghost' : ''}" data-do="g-check" ${this.state.checkin === today ? 'disabled' : ''}>ABSEN HARIAN</button><button class="sys-btn ghost sm" data-do="g-leave">KELUAR</button></div>
          <div class="tw-list rank">${mem.slice(0, 12).map((m, i) => `<div class="tw-row rk ${m.me ? 'me' : ''}"><span class="rk-n">${i + 1}</span><div class="tw-t"><b style="color:${m.me ? '#57c7ff' : JOB_COL[m.job] || '#fff'}">${esc(m.name)}${i === 0 ? ' ♛' : ''}</b><small>Lv.${m.lv} ${m.job}</small></div><span class="rk-v">${m.contrib.toLocaleString('id-ID')} kontribusi</span></div>`).join('')}</div>`;
      }
    }
    if (this.tab === 'chat') {
      const log = this.state.log.slice(-14);
      body = `<div class="chat-log">${log.map((l) => l.kind === 'sys' ? `<div class="cl sys"><b>${esc(l.text)}</b></div>` : `<div class="cl ${l.kind}"><b style="color:${l.col}">${l.kind === 'guild' ? '[G] ' : ''}${esc(l.who)}</b> ${esc(l.text)}</div>`).join('') || '<div class="tw-empty">Belum ada obrolan.</div>'}</div>
        <div class="tw-tabs wrap">${QUICK.map((q) => `<button class="sys-btn ghost sm" data-do="so-say" data-arg="${q.id}">${q.t}</button>`).join('')}</div>`;
    }
    return `<div class="tw social">${head}${msg}${body}</div>`;
  }
  act(a, arg) {
    const g = this.game, P = g.player, S = this.state;
    if (a === 'so-tab') { this.tab = arg; return true; }
    if (a === 'so-rank') { this.rankBy = arg; return true; }
    if (a === 'so-say') { this.quick(arg); this.tab = 'chat'; return true; }
    if (a === 'g-join') {
      const G = GUILDS.find((x) => x.id === arg); if (!G || P.stats.level < G.minLv) return true;
      S.guild = G.id; S.contrib = 0; sfx.levelUp?.(); this.msg = `<span class="good">Bergabung dengan ${G.name}!</span>`;
      const m = this.members().filter((x) => !x.me);
      if (m.length) setTimeout(() => this.post(rnd(m).name, rnd(['selamat datang!', 'welcome~', 'anggota baru! halo', 'semoga betah ya']), 'guild'), 1200);
      g.save(); return true;
    }
    if (a === 'g-create') {
      const name = (document.getElementById('g-name')?.value || '').trim().slice(0, 14);
      const buff = document.getElementById('g-buff')?.value || 'exp';
      if (P.stats.level < 10) { sfx.denied(); this.msg = '<span class="bad">Butuh Lv.10.</span>'; return true; }
      if (name.length < 3) { sfx.denied(); this.msg = '<span class="bad">Nama guild minimal 3 huruf.</span>'; return true; }
      if (P.stats.gold < CREATE_COST) { sfx.denied(); this.msg = '<span class="bad">Gold kurang.</span>'; return true; }
      P.stats.gold -= CREATE_COST;
      S.custom = { id: 'custom', name, tag: name.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'GLD', buff, per: { exp: 0.04, gold: 0.05, mp: 0.06 }[buff], color: '#9fe3ff' };
      S.guild = 'custom'; S.contrib = 0; S.recruits = []; S.gexp.custom = 0; sfx.levelUp?.();
      this.msg = `<span class="good">Guild "${esc(name)}" berdiri! Kamu ketuanya.</span>`;
      this.post('', `[DUNIA] Guild baru berdiri: ${name}.`, 'sys');
      setTimeout(() => this.recruit(), 6000);
      g.save(); return true;
    }
    if (a === 'g-don') {
      const n = +arg; if (P.stats.gold < n) { sfx.denied(); this.msg = '<span class="bad">Gold kurang.</span>'; return true; }
      const L0 = this.glevel(); P.stats.gold -= n; S.contrib += n; S.gexp[S.guild] = (S.gexp[S.guild] || 0) + n; sfx.coin();
      this.msg = `Donasi ${n.toLocaleString('id-ID')} G diterima.`;
      if (this.glevel() > L0) { this.msg = `<span class="good">Guild naik ke Lv.${this.glevel()}! Buff meningkat.</span>`; sfx.levelUp(); this.post('', `[GUILD] ${this.guildDef(S.guild).name} naik ke Lv.${this.glevel()}!`, 'sys'); }
      g.player.recalc?.(); g.save(); return true;
    }
    if (a === 'g-check') {
      const today = new Date().toDateString(); if (S.checkin === today) return true;
      S.checkin = today; P.stats.gold += 80; S.contrib += 50; S.gexp[S.guild] = (S.gexp[S.guild] || 0) + 150; sfx.coin();
      this.msg = '<span class="good">Absen harian: +80 G, +150 EXP guild.</span>'; g.save(); return true;
    }
    if (a === 'g-leave') { S.guild = null; S.contrib = 0; this.msg = 'Kamu keluar dari guild.'; g.save(); return true; }
    return false;
  }

  serialize() { return { ...this.state, log: this.state.log.slice(-20) }; }
  restore(s) { if (s) this.state = { ...this.state, ...s }; }
}
