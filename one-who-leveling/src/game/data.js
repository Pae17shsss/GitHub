// Game data: rarity, items, skills, enemies. Balanced around "mechanics beat levels".

export const RARITY = [
  { key: 'common', name: 'Common', color: '#e6e6e6', hex: 0xe6e6e6 },
  { key: 'uncommon', name: 'Uncommon', color: '#7dff9e', hex: 0x59d97c },
  { key: 'rare', name: 'Rare', color: '#58b4ff', hex: 0x4aa3ff },
  { key: 'epic', name: 'Epic', color: '#c77dff', hex: 0xb569ff },
  { key: 'legendary', name: 'Legendary', color: '#ffc94d', hex: 0xffc94d },
  { key: 'origin', name: 'Origin', color: '#ff7dd8', hex: 0xff7dd8 },
];

// slot: weapon | armor | accessory | consumable | material
export const ITEMS = {
  rusty_sword:   { name: 'Rusty Sword', slot: 'weapon', rarity: 0, icon: '🗡', atk: 6, desc: 'Pedang porter. Tumpul, tapi masih bisa memotong.' },
  iron_sword:    { name: 'Iron Longsword', slot: 'weapon', rarity: 1, icon: '🗡', atk: 12, desc: 'Pedang standar hunter pemula.' },
  gloom_edge:    { name: 'Gloom Edge', slot: 'weapon', rarity: 2, icon: '🗡', atk: 20, stats: { AGI: 3 }, desc: 'Ditempa dari inti Gloomling. Ringan dan cepat.' },
  warden_cleaver:{ name: "Warden's Cleaver", slot: 'weapon', rarity: 3, icon: '⚔', atk: 34, stats: { STR: 6 }, crit: 5, desc: 'Pecahan palu Chain Warden yang ditempa ulang.' },
  azure_fang:    { name: 'Azure Fang', slot: 'weapon', rarity: 4, icon: '⚔', atk: 52, stats: { AGI: 6, SEN: 8 }, crit: 10, desc: 'Pedang biru yang "bernyanyi" saat perfect parry.' },
  ignar_ember:   { name: "Ignar's Ember Blade", slot: 'weapon', rarity: 4, icon: '🔥', atk: 58, stats: { STR: 10 }, crit: 6, desc: 'Bara dari pedang Gatekeeper pertama. Masih hangat.' },
  oath_rogan:    { name: 'Oath of Rogan (Broken)', slot: 'weapon', rarity: 5, icon: '✦', atk: 40, stats: { SEN: 12, VIT: 6 }, crit: 8, parryHeal: 0.06,
                   desc: 'Pedang patah milik Rogan Viar. [Origin] Perfect parry memulihkan 6% HP. Sesuatu di dalamnya masih tertidur…' },

  leather_coat:  { name: 'Porter Coat', slot: 'armor', rarity: 0, icon: '🧥', def: 4, desc: 'Mantel lusuh. Banyak kantong.' },
  hunter_coat:   { name: 'Hunter Coat', slot: 'armor', rarity: 2, icon: '🧥', def: 12, stats: { VIT: 3 }, desc: 'Mantel resmi Asosiasi Hunter.' },
  chain_mail:    { name: 'Warden Chainmail', slot: 'armor', rarity: 3, icon: '🛡', def: 22, stats: { VIT: 6 }, desc: 'Berat, tapi hampir mustahil ditembus.' },

  ring_swift:    { name: 'Ring of Swiftness', slot: 'accessory', rarity: 2, icon: '💍', stats: { AGI: 5 }, crit: 3, desc: 'Cincin ringan berukir angin.' },
  gloom_charm:   { name: 'Gloom Charm', slot: 'accessory', rarity: 1, icon: '🔮', stats: { INT: 3, SEN: 2 }, desc: 'Jimat kecil yang berdenyut pelan.' },
  gate_sigil:    { name: 'Sigil of the First Gate', slot: 'accessory', rarity: 4, icon: '🔱', stats: { STR: 5, AGI: 5, VIT: 5, INT: 5, SEN: 5 }, desc: 'Bukti telah melewati Gerbang Pertama.' },

  potion:        { name: 'Red Potion', slot: 'consumable', rarity: 0, icon: '🧪', heal: 0.4, desc: 'Memulihkan 40% HP.' },
  frag_origin:   { name: 'Fragment of Origin', slot: 'material', rarity: 5, icon: '◆', desc: '[Origin] Kepingan System asli. Diperlukan untuk Skill Fusion.' },
  abyss_crystal: { name: 'Abyss Crystal', slot: 'material', rarity: 3, icon: '💎', desc: 'Kristal mana dari boss Menara.' },
};

// ---- Swordsman skills: 10 per job (4 playable on Day 1) ----
export const SKILLS = {
  swordsman: [
    { id: 'crescent', name: 'Crescent Slash', short: 'CRESCENT', lv: 1, mp: 12, cd: 3.5, mult: 2.2, desc: 'Tebasan bulan sabit biru yang meluncur ke depan dan menembus musuh.', ready: true },
    { id: 'step', name: 'Shadow Step', short: 'SHADOW\nSTEP', lv: 2, mp: 15, cd: 6, mult: 2.6, desc: 'Menembus barisan musuh secepat kilat. Kebal saat melesat.', ready: true },
    { id: 'whirl', name: 'Whirlwind Edge', short: 'WHIRL\nWIND', lv: 3, mp: 22, cd: 9, mult: 0.9, desc: 'Badai pedang berputar: 6 hit area di sekeliling.', ready: true },
    { id: 'sky', name: 'Azure Sky Splitter', short: 'SKY\nSPLIT', lv: 5, mp: 40, cd: 22, mult: 7.5, desc: 'ULTIMATE. Melompat ke langit dan menghantamkan pilar pedang raksasa.', ready: true },
    { id: 'riposte', name: 'Riposte Mastery', lv: 4, passive: true, desc: 'PASIF. Counter setelah perfect parry +50% damage. Mastery naik setiap perfect parry.' },
    { id: 'thousand', name: 'Thousand Cuts', short: 'THOUSAND\nCUTS', lv: 6, mp: 28, cd: 12, mult: 0.34, fin: 2.4, desc: 'Puluhan tebasan dalam satu tarikan napas, ditutup tebasan pamungkas. Super armor.', ready: true },
    { id: 'rising', name: 'Rising Fang', short: 'RISING\nFANG', lv: 7, mp: 18, cd: 7, mult: 2.1, desc: 'Taring biru yang melempar semua musuh di depan ke udara. Viar ikut melompat: lanjutkan kombo udara.', ready: true },
    { id: 'domain', name: 'Blade Domain', short: 'BLADE\nDOMAIN', lv: 9, mp: 35, cd: 22, mult: 0.5, dur: 9, desc: 'Enam pedang roh mengitari Viar selama 9 detik dan menebas musuh di dekatnya secara otomatis.', ready: true },
    { id: 'severance', name: 'Severance', short: 'SEVER', lv: 11, mp: 30, cd: 14, mult: 4.6, desc: 'Iaido. Satu garis tebasan yang membelah ruang sejauh 14 m; sesaat kemudian ruang itu pecah. Damage posture besar.', ready: true },
    { id: 'zenith', name: 'Final Edge: Zenith', short: 'ZENITH', lv: 14, mp: 60, cd: 40, mult: 13, desc: 'PAMUNGKAS. Dunia kehilangan warna; satu pedang dari puncak langit jatuh ke medan perang.', ready: true },
  ],
  // Skill Fusion (Origin System only). Two skills at MAX mastery + 1 Fragment of Origin.
  fusion: [
    { id: 'tempest', name: 'Crescent Tempest', short: 'CRESC.\nTEMPEST', from: ['crescent', 'whirl'], mp: 45, cd: 18, mult: 1.6, fusion: true, ready: true, lv: 1,
      desc: '[FUSION] Badai berputar yang menyedot musuh, lalu memuntahkan 18 bulan sabit ke segala arah.' },
    { id: 'falling', name: 'Falling Star Step', short: 'FALLING\nSTAR', from: ['step', 'sky'], mp: 50, cd: 24, mult: 3.0, fusion: true, ready: true, lv: 1,
      desc: '[FUSION] Viar melesat ke langit lalu menukik tiga kali seperti meteor ke musuh berbeda. Kebal sepanjang skill.' },
    { id: 'mirrorsev', name: 'Mirror Severance', from: ['riposte', 'severance'], passive: true, fusion: true, mult: 3.4, lv: 1,
      desc: '[FUSION · PASIF] Setiap perfect parry memotong ruang ke arah penyerang secara otomatis, gratis.' },
  ],
};

// ---- Enemies ----
// attacks: { name, windup, active, recover, range, arc(rad), mult, posture, red(unparryable), aoe(radius around self), lunge }
export const ENEMIES = {
  gloomling: {
    name: 'Gloomling', level: 1, hp: 55, atk: 9, def: 0, speed: 4.4, radius: 0.45, posture: 40, exp: 14, gold: [3, 8], model: 'gloomling',
    aggro: 16, attacks: [{ name: 'claw', windup: 0.55, recover: 0.6, range: 1.5, arc: 1.4, mult: 1, posture: 1, lunge: 3 }],
    drops: [['potion', 0.06], ['gloom_charm', 0.015], ['iron_sword', 0.02]],
  },
  grunt: {
    name: 'Bone Grunt', level: 3, hp: 110, atk: 15, def: 12, speed: 3.0, radius: 0.5, posture: 70, exp: 26, gold: [6, 14], model: 'grunt',
    aggro: 16, attacks: [
      { name: 'slash', windup: 0.7, recover: 0.7, range: 2.0, arc: 1.6, mult: 1, posture: 1, lunge: 2.5 },
      { name: 'heavy', windup: 1.0, recover: 1.0, range: 2.3, arc: 2.2, mult: 1.7, posture: 1.4, red: true, lunge: 1.5, chance: 0.25 },
    ],
    drops: [['potion', 0.08], ['iron_sword', 0.05], ['leather_coat', 0.03], ['hunter_coat', 0.02], ['gloom_edge', 0.02]],
  },
  hound: {
    name: 'Ash Hound', level: 3, hp: 75, atk: 13, def: 4, speed: 6.4, radius: 0.55, posture: 45, exp: 20, gold: [4, 10], model: 'hound',
    aggro: 20, attacks: [{ name: 'pounce', windup: 0.6, recover: 0.8, range: 2.0, arc: 1.2, mult: 1.1, posture: 1, lunge: 5 }],
    drops: [['potion', 0.07], ['ring_swift', 0.015]],
  },
  warden: {
    name: 'Gorrath, the Chain Warden', title: 'MINI BOSS', level: 7, hp: 1500, atk: 26, def: 22, speed: 3.4, radius: 1.1, posture: 220, exp: 320, gold: [140, 180], model: 'warden', boss: true,
    aggro: 30, attacks: [
      { name: 'slam', windup: 0.95, recover: 0.9, range: 3.2, arc: 1.4, mult: 1.3, posture: 1, lunge: 2 },
      { name: 'double', windup: 0.7, recover: 0.6, range: 3.0, arc: 1.6, mult: 1.0, posture: 0.8, lunge: 1.5, combo: 2, comboGap: 0.55 },
      { name: 'sweep', windup: 1.2, recover: 1.1, range: 5.2, arc: Math.PI * 2, mult: 1.6, posture: 1, red: true, aoe: true, chance: 0.28 },
    ],
    drops: [['warden_cleaver', 0.6], ['chain_mail', 0.5], ['potion', 1], ['potion', 0.6], ['abyss_crystal', 1]],
  },
  ignar: {
    name: 'Ignar, the First Gatekeeper', title: 'GATEKEEPER · LANTAI 1', level: 12, hp: 4600, atk: 38, def: 30, speed: 3.8, radius: 1.2, posture: 340, exp: 1400, gold: [550, 650], model: 'ignar', boss: true,
    aggro: 40, attacks: [
      { name: 'combo', windup: 0.75, recover: 0.8, range: 3.6, arc: 1.7, mult: 1.0, posture: 0.8, lunge: 2.2, combo: 3, comboGap: 0.5 },
      { name: 'thrust', windup: 0.9, recover: 0.9, range: 7.5, arc: 0.45, mult: 1.5, posture: 1, red: true, lunge: 10, chance: 0.2 },
      { name: 'slam', windup: 1.1, recover: 1.0, range: 6.0, arc: Math.PI * 2, mult: 1.7, posture: 1, red: true, aoe: true, chance: 0.2 },
      { name: 'cleave', windup: 0.85, recover: 0.8, range: 3.8, arc: 2.2, mult: 1.3, posture: 1.2, lunge: 3 },
    ],
    phase2: { at: 0.5, speedMul: 1.25, windupMul: 0.8, fireWave: true },
    drops: [['ignar_ember', 0.45], ['azure_fang', 0.35], ['gate_sigil', 1], ['abyss_crystal', 1], ['abyss_crystal', 1], ['potion', 1]],
  },
};

export function expToNext(level) { return Math.round(60 * Math.pow(level, 1.55)); }

export const SKILL_BY_ID = Object.fromEntries([...SKILLS.swordsman, ...SKILLS.fusion].map((k) => [k.id, k]));
// mastery: uses needed for ★2..★5 (★5 = MAX)
export const MASTERY = [0, 3, 7, 12, 18];
export const masteryLevel = (uses = 0) => { let l = 1; for (let i = 1; i < MASTERY.length; i++) if (uses >= MASTERY[i]) l = i + 1; return l; };
export const JOBS = {
  Swordsman: { name: 'Swordsman' },
  'Mirror Blade': { name: 'Mirror Blade', hidden: true, stats: { SEN: 10, AGI: 5 }, parry: 0.06,
    desc: 'Hidden Job. Jendela parry +60 ms. Perfect parry memantulkan 150% damage serangan dan memanggil bayangan cermin yang ikut menebas.' },
};
