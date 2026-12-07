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

  // ---- Day 4: job weapons (type decides the job) ----
  training_spear:{ name: 'Training Spear', slot: 'weapon', type: 'spear', rarity: 0, icon: '🔱', atk: 7, desc: 'Tombak latihan dari bengkel Dorr. Gagangnya sudah aus.' },
  iron_pike:     { name: 'Iron Pike', slot: 'weapon', type: 'spear', rarity: 1, icon: '🔱', atk: 14, desc: 'Tombak besi standar barisan depan.' },
  storm_glaive:  { name: 'Storm Glaive', slot: 'weapon', type: 'spear', rarity: 3, icon: '🔱', atk: 36, stats: { AGI: 4 }, crit: 6, desc: 'Ujungnya berdengung seperti badai yang tertahan.' },
  silver_lance:  { name: 'Silver Crescent Lance', slot: 'weapon', type: 'spear', rarity: 4, icon: '🔱', atk: 55, stats: { AGI: 6, SEN: 6 }, crit: 8, desc: 'Tombak perak berbilah bulan sabit. Sangat ringan untuk ukurannya.' },
  moonfall:      { name: 'Moonfall', slot: 'weapon', type: 'spear', rarity: 5, icon: '✦', atk: 64, stats: { AGI: 8, SEN: 10 }, crit: 10, origin: 'moonfall',
                   desc: '[Origin] Tombak yang jatuh bersama bulan. Setiap serangan dasar ke-4 memanggil petir dari langit.' },
  apprentice_staff:{ name: 'Apprentice Staff', slot: 'weapon', type: 'staff', rarity: 0, icon: '🪄', atk: 6, stats: { INT: 3 }, desc: 'Tongkat murid. Kristalnya retak, tapi masih menyala.' },
  gloom_rod:     { name: 'Gloom Rod', slot: 'weapon', type: 'staff', rarity: 2, icon: '🪄', atk: 18, stats: { INT: 6 }, desc: 'Tongkat dari tulang Gloomling. Menyerap cahaya di sekitarnya.' },
  cinder_scepter:{ name: 'Cinder Scepter', slot: 'weapon', type: 'staff', rarity: 3, icon: '🪄', atk: 30, stats: { INT: 10 }, crit: 4, desc: 'Bara di ujungnya tidak pernah padam.' },
  grimoire_nine: { name: 'Grimoire of Nine Stars', slot: 'weapon', type: 'staff', rarity: 4, icon: '📖', atk: 50, stats: { INT: 14, SEN: 4 }, crit: 6, desc: 'Grimoire berisi sembilan rasi bintang. Halamannya membalik sendiri.' },
  twin_knives:   { name: 'Twin Knives', slot: 'weapon', type: 'dagger', rarity: 0, icon: '🗡', atk: 6, stats: { AGI: 2 }, desc: 'Sepasang pisau porter. Lebih tajam dari kelihatannya.' },
  viper_kris:    { name: 'Viper Kris', slot: 'weapon', type: 'dagger', rarity: 2, icon: '🗡', atk: 18, stats: { AGI: 5 }, crit: 6, desc: 'Bilah berkelok seperti ular. Lukanya sulit menutup.' },
  twin_nocturne: { name: 'Twin Fangs of Nocturne', slot: 'weapon', type: 'dagger', rarity: 4, icon: '🗡', atk: 48, stats: { AGI: 12 }, crit: 14, desc: 'Dua taring malam. Bayangan pemiliknya bergerak sedikit lebih cepat.' },

  leather_coat:  { name: 'Porter Coat', slot: 'armor', rarity: 0, icon: '🧥', def: 4, desc: 'Mantel lusuh. Banyak kantong.' },
  hunter_coat:   { name: 'Hunter Coat', slot: 'armor', rarity: 2, icon: '🧥', def: 12, stats: { VIT: 3 }, desc: 'Mantel resmi Asosiasi Hunter.' },
  chain_mail:    { name: 'Warden Chainmail', slot: 'armor', rarity: 3, icon: '🛡', def: 22, stats: { VIT: 6 }, desc: 'Berat, tapi hampir mustahil ditembus.' },

  ring_swift:    { name: 'Ring of Swiftness', slot: 'accessory', rarity: 2, icon: '💍', stats: { AGI: 5 }, crit: 3, desc: 'Cincin ringan berukir angin.' },
  gloom_charm:   { name: 'Gloom Charm', slot: 'accessory', rarity: 1, icon: '🔮', stats: { INT: 3, SEN: 2 }, desc: 'Jimat kecil yang berdenyut pelan.' },
  gate_sigil:    { name: 'Sigil of the First Gate', slot: 'accessory', rarity: 4, icon: '🔱', stats: { STR: 5, AGI: 5, VIT: 5, INT: 5, SEN: 5 }, desc: 'Bukti telah melewati Gerbang Pertama.' },

  mana_potion:   { name: 'Blue Potion', slot: 'consumable', rarity: 0, icon: '💧', mana: 0.45, desc: 'Memulihkan 45% MP. Rasanya seperti logam dan mint.' },
  gloom_shard:   { name: 'Gloom Shard', slot: 'material', rarity: 1, icon: '🔹', desc: 'Serpihan gelap dari monster Menara. Bahan tempa & enhancement di bengkel Bram.' },
  nira_charm:    { name: "Nira's Thread Charm", slot: 'accessory', rarity: 4, icon: '🧶', stats: { VIT: 6, SEN: 5, INT: 4 }, regen: 2,
                   desc: 'Gelang benang rajutan Nira. "Pulang dengan selamat, Kak." Memulihkan 2 HP/detik.' },
  // ---- Day 6: Floor 2 (Sunken Catacombs) ----
  tide_blade:    { name: 'Tidecaller Blade', slot: 'weapon', rarity: 3, icon: '🗡', atk: 44, stats: { AGI: 4, SEN: 4 }, crit: 6, desc: 'Pedang yang selalu basah. Airnya tidak pernah menetes.' },
  drowned_trident:{ name: 'Drowned Trident', slot: 'weapon', type: 'spear', rarity: 3, icon: '🔱', atk: 46, stats: { STR: 5 }, crit: 5, desc: 'Trisula penjaga makam. Karatnya berwarna hijau laut.' },
  requiem_staff: { name: 'Requiem Staff', slot: 'weapon', type: 'staff', rarity: 3, icon: '🪄', atk: 40, stats: { INT: 12 }, crit: 4, desc: 'Lonceng kecil di ujungnya berbunyi sendiri saat ada arwah.' },
  veil_daggers:  { name: 'Veilcut Daggers', slot: 'weapon', type: 'dagger', rarity: 3, icon: '🗡', atk: 40, stats: { AGI: 8 }, crit: 10, desc: 'Bilah tipis setajam renda kerudung.' },
  bride_sorrow:  { name: "Bride's Sorrow", slot: 'weapon', rarity: 4, icon: '⚔', atk: 66, stats: { AGI: 6, SEN: 10 }, crit: 12, desc: 'Pedang perak sang Pengantin. Bilahnya bergetar saat menangkis.' },
  bellringer_mail:{ name: 'Bellringer Mail', slot: 'armor', rarity: 3, icon: '🛡', def: 28, stats: { VIT: 7 }, desc: 'Zirah perunggu berukir lonceng. Berdengung pelan.' },
  mourning_veil: { name: 'Mourning Veil', slot: 'armor', rarity: 4, icon: '🧥', def: 32, stats: { VIT: 6, SEN: 6, INT: 6 }, desc: 'Kerudung duka yang ditenun dari kabut makam.' },
  pearl_ring:    { name: 'Drowned Pearl Ring', slot: 'accessory', rarity: 3, icon: '💍', stats: { INT: 6, SEN: 4 }, mpRegen: 0.3, desc: 'Mutiara dari dasar makam. Regen MP +30%.' },
  lantern_drowned:{ name: 'Lantern of the Drowned', slot: 'accessory', rarity: 5, icon: '🏮', stats: { SEN: 8, INT: 8, VIT: 4 }, parryMp: 12, mpRegen: 0.2,
                   desc: '[Origin] Lentera yang menyala di bawah air. Perfect parry memulihkan 12 MP, regen MP +20%. Seseorang dulu menunggu di sini dengan lentera ini…' },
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
  // ---- Day 4: other jobs (Origin System lets Viar take any job; the weapon decides) ----
  lancer: [
    { id: 'pierce', name: 'Piercing Line', short: 'PIERCE', lv: 1, mp: 12, cd: 4, mult: 2.4, desc: 'Melesat 6 m dengan tusukan lurus. Semua musuh di garis itu tertembus.', ready: true },
    { id: 'gale', name: 'Gale Thrusts', short: 'GALE\nTHRUST', lv: 2, mp: 16, cd: 6, mult: 0.45, desc: 'Sepuluh tusukan secepat angin ke depan, jangkauan panjang.', ready: true },
    { id: 'reach', name: 'Long Reach', lv: 3, passive: true, desc: 'PASIF. Serangan ke musuh yang berjarak 2,8 m atau lebih: crit +20% dan damage +15%.' },
    { id: 'moonsweep', name: 'Moon Sweep', short: 'MOON\nSWEEP', lv: 4, mp: 20, cd: 8, mult: 1.9, desc: 'Ayunan tombak 360° yang mendorong semua musuh menjauh. Damage posture besar.', ready: true },
    { id: 'javelin', name: 'Thunder Javelin', short: 'THUNDER\nJAVELIN', lv: 6, mp: 26, cd: 11, mult: 3.0, desc: 'Melempar tombak petir yang menembus, lalu meledak di ujung lintasan.', ready: true },
    { id: 'pike', name: "Heaven's Pike", short: 'HEAVEN\nPIKE', lv: 9, mp: 48, cd: 26, mult: 8.5, desc: 'PAMUNGKAS. Melompat tinggi dan menancapkan tombak; tujuh petir menyambar di sekitarnya.', ready: true },
  ],
  mage: [
    { id: 'flameorb', name: 'Flame Orb', short: 'FLAME\nORB', lv: 1, mp: 14, cd: 4, mult: 2.6, desc: 'Bola api lambat yang meledak saat menyentuh musuh (area 3 m).', ready: true },
    { id: 'frostnova', name: 'Frost Nova', short: 'FROST\nNOVA', lv: 2, mp: 18, cd: 9, mult: 1.4, desc: 'Ledakan es di sekitar Viar. Musuh dalam 4,5 m membeku 2,2 detik.', ready: true },
    { id: 'manaflow', name: 'Mana Flow', lv: 3, passive: true, desc: 'PASIF. Serangan dasar memulihkan MP. Regenerasi MP +35%.' },
    { id: 'chain', name: 'Chain Lightning', short: 'CHAIN\nBOLT', lv: 4, mp: 22, cd: 6, mult: 1.7, desc: 'Petir yang melompat ke enam musuh berbeda.', ready: true },
    { id: 'meteor', name: 'Meteor', short: 'METEOR', lv: 6, mp: 34, cd: 14, mult: 5.5, desc: 'Memanggil meteor ke posisi musuh. Area 4,5 m, membuat musuh terlempar.', ready: true },
    { id: 'starfall', name: 'Nine Star Requiem', short: 'NINE\nSTARS', lv: 9, mp: 60, cd: 30, mult: 1.6, desc: 'PAMUNGKAS. Sembilan bintang jatuh satu per satu ke musuh di sekitar.', ready: true },
  ],
  assassin: [
    { id: 'viper', name: 'Viper Fang', short: 'VIPER\nFANG', lv: 1, mp: 10, cd: 3.5, mult: 2.6, desc: 'Menghilang dan muncul di belakang musuh, lalu menusuk. Selalu crit.', ready: true },
    { id: 'flurry', name: 'Crimson Flurry', short: 'CRIMSON\nFLURRY', lv: 2, mp: 16, cd: 7, mult: 0.5, desc: 'Tarian belati berputar sambil maju: 10 hit.', ready: true },
    { id: 'backstab', name: 'Backstab', lv: 3, passive: true, desc: 'PASIF. Serangan dari belakang musuh: crit +40% dan damage +30%.' },
    { id: 'veil', name: 'Smoke Veil', short: 'SMOKE\nVEIL', lv: 4, mp: 20, cd: 16, dur: 4, desc: 'Bom asap. Viar tak terlihat 4 detik: musuh berhenti menyerang, serangan pertama dari asap ×3.', ready: true },
    { id: 'fan', name: 'Fan of Knives', short: 'FAN OF\nKNIVES', lv: 6, mp: 24, cd: 9, mult: 1.3, desc: 'Melempar sembilan pisau dalam kipas lebar di depan.', ready: true },
    { id: 'nocturne', name: 'Nocturne Execution', short: 'NOC-\nTURNE', lv: 9, mp: 45, cd: 26, mult: 3.0, desc: 'PAMUNGKAS. Waktu berhenti; Viar menebas hingga delapan musuh, lalu semuanya pecah sekaligus.', ready: true },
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
    drops: [['potion', 0.08], ['iron_sword', 0.05], ['leather_coat', 0.03], ['hunter_coat', 0.02], ['gloom_edge', 0.02], ['iron_pike', 0.03], ['gloom_rod', 0.02], ['viper_kris', 0.02]],
  },
  hound: {
    name: 'Ash Hound', level: 3, hp: 75, atk: 13, def: 4, speed: 6.4, radius: 0.55, posture: 45, exp: 20, gold: [4, 10], model: 'hound',
    aggro: 20, attacks: [{ name: 'pounce', windup: 0.6, recover: 0.8, range: 2.0, arc: 1.2, mult: 1.1, posture: 1, lunge: 5 }],
    drops: [['potion', 0.07], ['ring_swift', 0.015], ['viper_kris', 0.025]],
  },
  warden: {
    name: 'Gorrath, the Chain Warden', title: 'MINI BOSS', level: 7, hp: 1500, atk: 26, def: 22, speed: 3.4, radius: 1.1, posture: 220, exp: 320, gold: [140, 180], model: 'warden', boss: true,
    aggro: 30, attacks: [
      { name: 'slam', windup: 0.95, recover: 0.9, range: 3.2, arc: 1.4, mult: 1.3, posture: 1, lunge: 2 },
      { name: 'double', windup: 0.7, recover: 0.6, range: 3.0, arc: 1.6, mult: 1.0, posture: 0.8, lunge: 1.5, combo: 2, comboGap: 0.55 },
      { name: 'sweep', windup: 1.2, recover: 1.1, range: 5.2, arc: Math.PI * 2, mult: 1.6, posture: 1, red: true, aoe: true, chance: 0.28 },
    ],
    drops: [['warden_cleaver', 0.6], ['chain_mail', 0.5], ['potion', 1], ['potion', 0.6], ['abyss_crystal', 1], ['storm_glaive', 0.35], ['cinder_scepter', 0.35]],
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
    drops: [['ignar_ember', 0.45], ['azure_fang', 0.35], ['gate_sigil', 1], ['abyss_crystal', 1], ['abyss_crystal', 1], ['potion', 1], ['silver_lance', 0.25], ['grimoire_nine', 0.25], ['twin_nocturne', 0.25]],
  },
};

// ---- Day 6: Floor 2 — Sunken Catacombs ----
Object.assign(ENEMIES, {
  drowned: {
    name: 'Drowned', level: 13, hp: 260, atk: 24, def: 14, speed: 2.7, radius: 0.55, posture: 90, exp: 90, gold: [14, 26], model: 'drowned',
    aggro: 16, attacks: [
      { name: 'claw', windup: 0.7, recover: 0.7, range: 1.7, arc: 1.5, mult: 1, posture: 1, lunge: 2.2 },
      { name: 'grab', windup: 1.0, recover: 1.1, range: 2.0, arc: 1.0, mult: 1.8, posture: 1.2, red: true, lunge: 4.5, chance: 0.22 },
    ],
    drops: [['potion', 0.07], ['mana_potion', 0.07], ['tide_blade', 0.012], ['drowned_trident', 0.012], ['bellringer_mail', 0.01]],
  },
  wisp: {
    name: 'Grave Wisp', level: 12, hp: 120, atk: 20, def: 4, speed: 3.6, radius: 0.45, posture: 40, exp: 70, gold: [10, 20], model: 'wisp',
    aggro: 20, ranged: { keep: 7 }, attacks: [
      { name: 'bolt', windup: 0.85, recover: 0.9, range: 11, arc: 0.6, mult: 1, posture: 1, shot: { speed: 9, n: 1 } },
      { name: 'touch', windup: 0.5, recover: 0.6, range: 1.4, arc: 1.4, mult: 0.8, posture: 1 },
    ],
    drops: [['mana_potion', 0.1], ['requiem_staff', 0.015], ['pearl_ring', 0.012]],
  },
  ghoul: {
    name: 'Crypt Ghoul', level: 14, hp: 180, atk: 22, def: 8, speed: 5.8, radius: 0.5, posture: 60, exp: 80, gold: [12, 22], model: 'ghoul',
    aggro: 20, attacks: [
      { name: 'claw', windup: 0.45, recover: 0.6, range: 1.6, arc: 1.4, mult: 0.9, posture: 1, lunge: 3.5, combo: 2, comboGap: 0.35 },
    ],
    drops: [['potion', 0.06], ['veil_daggers', 0.015]],
  },
  bellringer: {
    name: 'Ossian, the Hollow Bellringer', title: 'MINI BOSS · LANTAI 2', level: 17, hp: 3600, atk: 34, def: 26, speed: 3.2, radius: 1.15, posture: 280, exp: 1200, gold: [300, 380], model: 'bellringer', boss: true,
    aggro: 30, attacks: [
      { name: 'slam', windup: 1.0, recover: 0.9, range: 3.4, arc: 1.4, mult: 1.3, posture: 1, lunge: 2 },
      { name: 'double', windup: 0.7, recover: 0.6, range: 3.2, arc: 1.7, mult: 1.0, posture: 0.8, lunge: 1.6, combo: 3, comboGap: 0.5 },
      { name: 'toll', windup: 1.3, recover: 1.1, range: 7.5, arc: Math.PI * 2, mult: 1.5, posture: 1, red: true, aoe: true, chance: 0.25 },
    ],
    drops: [['bellringer_mail', 0.6], ['abyss_crystal', 1], ['potion', 1], ['mana_potion', 1], ['tide_blade', 0.3], ['drowned_trident', 0.3], ['requiem_staff', 0.3], ['veil_daggers', 0.3]],
  },
  bride: {
    name: 'The Mourning Bride', title: 'GATEKEEPER · LANTAI 2', level: 22, hp: 8000, atk: 44, def: 34, speed: 4.2, radius: 1.0, posture: 420, exp: 3600, gold: [1100, 1300], model: 'bride', boss: true,
    aggro: 40, attacks: [
      { name: 'combo', windup: 0.7, recover: 0.7, range: 3.4, arc: 1.8, mult: 1.0, posture: 0.8, lunge: 2.6, combo: 3, comboGap: 0.42 },
      { name: 'thrust', windup: 0.85, recover: 0.9, range: 8, arc: 0.45, mult: 1.5, posture: 1, red: true, lunge: 11, chance: 0.18 },
      { name: 'lament', windup: 1.25, recover: 1.0, range: 6.5, arc: Math.PI * 2, mult: 1.6, posture: 1, red: true, aoe: true, chance: 0.18 },
      { name: 'volley', windup: 0.9, recover: 0.8, range: 14, arc: 1.2, mult: 0.8, posture: 1, shot: { speed: 10, n: 5, spread: 0.9 }, chance: 0.22 },
    ],
    phase2: { at: 0.5, speedMul: 1.2, windupMul: 0.82, tideWave: true, summon: 'wisp' },
    drops: [['bride_sorrow', 0.5], ['mourning_veil', 0.5], ['abyss_crystal', 1], ['abyss_crystal', 1], ['abyss_crystal', 1], ['potion', 1], ['mana_potion', 1], ['pearl_ring', 0.5]],
  },
});

export function expToNext(level) { return Math.round(60 * Math.pow(level, 1.55)); }

export const SKILL_BY_ID = Object.fromEntries([...SKILLS.swordsman, ...SKILLS.fusion, ...SKILLS.lancer, ...SKILLS.mage, ...SKILLS.assassin].map((k) => [k.id, k]));
// mastery: uses needed for ★2..★5 (★5 = MAX)
export const MASTERY = [0, 3, 7, 12, 18];
export const masteryLevel = (uses = 0) => { let l = 1; for (let i = 1; i < MASTERY.length; i++) if (uses >= MASTERY[i]) l = i + 1; return l; };
// Jobs: the equipped weapon type decides the job (Origin System = multi-job). main: stat that drives attack power.
export const JOBS = {
  Swordsman: { name: 'Swordsman', weapon: 'sword', main: 'STR', tree: 'swordsman', color: 0x5fd0ff, trim: 0x57c7ff, combo: ['atk1', 'atk2', 'atk3'],
    desc: 'Pedang. Seimbang, kombo, counter.' },
  'Mirror Blade': { name: 'Mirror Blade', weapon: 'sword', main: 'STR', tree: 'swordsman', hidden: true, color: 0xd8ecff, trim: 0xe6f2ff, combo: ['atk1', 'atk2', 'atk3'], stats: { SEN: 10, AGI: 5 }, parry: 0.06,
    desc: 'Hidden Job. Jendela parry +60 ms. Perfect parry memantulkan 150% damage serangan dan memanggil bayangan cermin yang ikut menebas.' },
  Lancer: { name: 'Lancer', weapon: 'spear', main: 'STR', tree: 'lancer', color: 0xffc94a, trim: 0xffb43a, combo: ['atkL1', 'atkL2', 'atkL3', 'atkL4'],
    desc: 'Tombak. Jangkauan terpanjang, tusukan beruntun, petir.' },
  Mage: { name: 'Mage', weapon: 'staff', main: 'INT', tree: 'mage', color: 0xb47dff, trim: 0xa66bff, combo: ['atkM1', 'atkM2', 'atkM3'],
    desc: 'Tongkat. Serangan jarak jauh (peluru sihir pelacak), AoE besar, elemen api/es/petir.' },
  Assassin: { name: 'Assassin', weapon: 'dagger', main: 'AGI', tree: 'assassin', color: 0xff3b5c, trim: 0xff2a50, combo: ['atkA1', 'atkA2', 'atkA3', 'atkA4', 'atkA5'],
    desc: 'Belati ganda. Kombo tercepat, serangan dari belakang, asap & teleport.' },
};
export const WEAPON_JOB = { sword: 'Swordsman', spear: 'Lancer', staff: 'Mage', dagger: 'Assassin' };
export const weaponType = (id) => (id && ITEMS[id] ? ITEMS[id].type || 'sword' : 'sword');
export const DEFAULT_SLOTS = { sword: ['crescent', 'step', 'whirl', 'sky'], spear: ['pierce', 'gale', 'moonsweep', 'javelin'], staff: ['flameorb', 'frostnova', 'chain', 'meteor'], dagger: ['viper', 'flurry', 'veil', 'fan'] };
