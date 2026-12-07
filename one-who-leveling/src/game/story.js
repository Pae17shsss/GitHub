// Chapter 1 script: manhwa cutscene pages + NPC talk. All shots are framed on live actors.
import * as THREE from 'three';
import { poseRig, frameRig } from './cutscene.js';
import { POSE_LIB } from './player.js';
import { ENEMY_POSES } from './enemy.js';
import { buildIgnar, buildBride } from './models.js';
import { NPC_POSES } from './npc.js';

const PI = Math.PI;
const faceTo = (P, x, z) => { P.yaw = Math.atan2(x - P.pos.x, z - P.pos.z); P.obj.rotation.y = P.yaw; };
const viar = (g, pose = null, eye = 0.9) => { poseRig(g.player.rig, pose); g.player.rig.extras.eyeMat.color.setRGB(0.5 * eye, 0.9 * eye, eye); };
const npc = (g, id) => g.npcs.find((n) => n.id === id);
const npcPose = (n) => poseRig(n.rig, n.pose);
const SHOCK = { ...POSE_LIB.ready, spine: [-0.15, 0, 0], neck: [-0.12, 0, 0], shL: [-0.9, 0, 0.35], elL: [-1.3, 0, 0], bodyY: 0 };

// ---------------------------------------------------------------- intro
export function introPages(g) {
  const P = g.player;
  const dorr = npc(g, 'dorr'), seyra = npc(g, 'seyra');
  const atStart = () => { P.pos.set(0, 0, 7); faceTo(P, 0, 18); viar(g, POSE_LIB.ready); };
  return [
    { dark: true, layout: 'one', panels: [{
      shot: { setup: atStart, frame: () => ({ cam: [1.6, 0.7, 0.6], look: [-0.4, 21, 18.9], fov: 68, bloom: 0.35 }) },
      caption: ['CHAPTER 1', 'Gerbang Pertama'], sound: 'gate', from: 'z',
      bubbles: [{ kind: 'narr', t: 'Sepuluh tahun lalu, Menara Abyss menembus langit Velmora.', x: 4, y: 6, w: 40 }],
    }] },
    { layout: 'h2', panels: [
      { art: 'system', sysTitle: 'SYSTEM', text: '[ Kebangkitan terdeteksi. ]\n[ Rank: F ]\n[ Level Ceiling: 12 ]', sound: 'system',
        bubbles: [{ kind: 'narr', t: 'Yang "terbangun" menerima System: Level, Job, Skill… dan sebuah batas. Level Ceiling.', x: 5, y: 70, w: 44 }] },
      { shot: { setup: atStart, frame: () => frameRig(P.rig, { dist: 2.5, yaw: 0.55, h: -0.25, lookY: -0.45, fov: 36 }) },
        bubbles: [{ kind: 'narr', t: 'Rank F. Ceiling terendah. Itulah aku, porter yang membawa tas orang lain ke dalam dungeon.', x: 8, y: 72, w: 44 }] },
    ] },
    { layout: 'l3', panels: [
      { shot: { setup: () => { atStart(); npcPose(dorr); }, frame: () => frameRig(dorr.rig, { dist: 2.2, yaw: 0.35, h: 0.05, lookY: -0.3, fov: 38 }) },
        bubbles: [{ kind: 'speech', who: 'Paman Dorr', t: 'Lantai 1 lagi, Viar? Jangan mati.\nUtangmu padaku belum lunas.', x: 6, y: 8, w: 30 }] },
      { from: 'r', shot: { setup: () => { atStart(); faceTo(P, dorr.pos.x, dorr.pos.z); viar(g, null); }, frame: () => frameRig(P.rig, { dist: 1.15, yaw: 0.35, lookY: -0.05, fov: 30 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Obat Ibu butuh 3.000 Gold lagi, Paman.', x: 6, y: 6, w: 36, tail: 'bl' }] },
      { from: 'r', shot: { setup: () => npcPose(dorr), frame: () => ({ ...frameRig(dorr.rig, { dist: 0.8, yaw: -0.45, h: 0.03, lookY: -0.02, fov: 26 }), fx: 0.62 }) },
        tint: 'gold', bubbles: [{ kind: 'think', t: '(…Mata itu. Sudah waktunya, ya.)', x: 40, y: 58, w: 26 }] },
    ] },
    { dark: true, layout: 'one', panels: [{
      shot: { setup: () => { atStart(); viar(g, null, 2.8); }, frame: () => ({ ...frameRig(P.rig, { dist: 0.95, yaw: 0.12, h: 0.0, lookY: 0.005, fov: 11 }), bloom: 0.6, keyI: 0.8 }) },
      fx: ['speed', 'flash'], sound: ['origin', 'glint'], from: 'z',
      sfx: { t: 'VWOOONG', x: 76, y: 26, rot: -10, style: 'blue', size: 12 },
      bubbles: [{ kind: 'sys', who: 'ORIGIN SYSTEM', t: '[ Origin System aktif. ]\n[ Level Ceiling: TIDAK DITEMUKAN. ]', x: 5, y: 62, w: 36 }],
    }] },
    { layout: 'h2', panels: [
      { shot: { setup: () => { atStart(); viar(g, SHOCK, 3); }, frame: () => frameRig(P.rig, { dist: 1.35, yaw: -0.35, h: -0.35, lookY: 0.02, fov: 32 }) },
        fx: ['speed'], bubbles: [{ kind: 'speech', who: 'Viar', t: '…Apa? Tidak ditemukan?', x: 8, y: 8, w: 40 }] },
      { art: 'system', sysTitle: 'QUEST UTAMA', text: 'Gerbang Pertama\n\nKalahkan Gatekeeper Lantai 1.\nHadiah: ???', sound: 'system',
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Gatekeeper…? Party A-Rank saja butuh sepuluh orang untuk itu.', x: 10, y: 70, w: 42, tail: 'tl' }] },
    ] },
    { layout: 't3', panels: [
      { from: 't', shot: { setup: () => { atStart(); faceTo(P, seyra.pos.x, seyra.pos.z); viar(g, POSE_LIB.ready); npcPose(seyra); },
          frame: () => ({ cam: [-1.0, 2.0, 4.4], look: [seyra.pos.x, 1.5, seyra.pos.z], fov: 40 }) },
        bubbles: [{ kind: 'speech', who: 'Seyra Valen', t: 'Porter Rank F masuk Menara sendirian? Lucu.', x: 60, y: 10, w: 30, tail: 'br' }] },
      { shot: { setup: () => npcPose(seyra), frame: () => ({ ...frameRig(seyra.rig, { dist: 1.15, yaw: 0.3, lookY: -0.04, fov: 30 }), keyI: 0.9, bloom: 0.35 }) }, bubbles: [{ kind: 'speech', who: 'Seyra', t: 'Jangan halangi jalanku. Dan jangan harap ada yang menyelamatkanmu.', x: 6, y: 8, w: 42 }] },
      { from: 'r', shot: { setup: () => { atStart(); viar(g, null, 2.6); }, frame: () => frameRig(P.rig, { dist: 1.0, yaw: -0.4, h: 0.04, fov: 30 }) },
        fx: ['vig'], bubbles: [{ kind: 'speech', who: 'Viar', t: '…Kalau System ini serius, aku tidak harus jadi porter selamanya.', x: 8, y: 8, w: 42 }] },
    ] },
  ];
}

// ---------------------------------------------------------------- mini boss
export function wardenPages(g, b) {
  const P = g.player;
  const setup = () => { faceTo(P, b.pos.x, b.pos.z); viar(g, POSE_LIB.ready); poseRig(b.rig, ENEMY_POSES.roar); b.obj.rotation.y = b.yaw = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); };
  return [
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: () => { setup(); poseRig(b.rig, ENEMY_POSES.heavy.W); }, frame: () => frameRig(b.rig, { dist: 6.2, yaw: 0.45, h: -2.2, lookY: 0.2, fov: 46 }) },
        fx: ['shake', 'speed'], sound: ['roar'], sfx: { t: 'KLANG!!', x: 28, y: 22, rot: -12, style: 'red', size: 12 },
        bubbles: [{ kind: 'boss', who: 'Gorrath', t: '…Bau porter. Kau tersesat, bocah?', x: 40, y: 66, w: 30 }] },
      { from: 'r', shot: { setup, frame: () => frameRig(P.rig, { dist: 1.1, yaw: 0.4, fov: 30 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Level 7… dan aku masih segini. Oke. Jangan kena serangan yang besar.', x: 8, y: 8, w: 42 }] },
    ] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'ANALISIS ORIGIN', sound: 'system',
      text: 'Putaran rantai (MERAH) — tidak bisa di-parry → DODGE / LOMPAT\nHantaman biasa (KUNING) — PARRY tepat waktu\nPosture hancur → BREAK: damage ×2.5' }] },
  ];
}

// ---------------------------------------------------------------- gatekeeper
export function ignarPages(g, b, hasOath) {
  const P = g.player;
  const setup = (pose = ENEMY_POSES.roar, eye = 1.6) => () => { faceTo(P, b.pos.x, b.pos.z); viar(g, POSE_LIB.ready, eye); poseRig(b.rig, pose); b.obj.rotation.y = b.yaw = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); };
  const pages = [
    { dark: true, layout: 'one', panels: [{
      shot: { setup: setup(ENEMY_POSES.heavy.W), frame: () => ({ cam: [P.pos.x + 1.5, 1.4, P.pos.z - 2.5], look: [b.pos.x, 3.2, b.pos.z], fov: 52 }) },
      tint: 'red', sound: 'gate', from: 'z',
      bubbles: [{ kind: 'narr', t: 'Udara mendadak panas. Rune merah di lantai menyala satu per satu.', x: 4, y: 6, w: 40 }],
    }] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(null), frame: () => ({ ...frameRig(b.rig, { dist: 4.6, yaw: -0.3, h: -1.2, lookY: 0.15, fov: 32 }), keyI: 1.2 }) },
        bubbles: [{ kind: 'boss', who: 'Ignar', t: 'Mata itu… biru yang sama.\nKau anak Rogan?', x: 6, y: 64, w: 34 }] },
      { from: 'r', shot: { setup: setup(SHOCK, 2), frame: () => ({ ...frameRig(P.rig, { dist: 1.05, yaw: 0.3, fov: 28 }), keyI: 0.3, bloom: 0.3 }) },
        fx: ['speed'], bubbles: [{ kind: 'speech', who: 'Viar', t: '…Kau kenal Ayahku?', x: 8, y: 8, w: 40 }] },
    ] },
  ];
  if (hasOath) pages.push({ dark: true, layout: 'one', panels: [{
    shot: { setup: setup(null), frame: () => ({ ...frameRig(b.rig, { dist: 8, yaw: 0.7, h: -2.2, lookY: -0.8, fov: 44 }), keyI: 1.2 }) }, tint: 'pink',
    bubbles: [{ kind: 'boss', who: 'Ignar', t: 'Dan kau membawa sumpahnya yang patah. Tunjukkan bahwa pedang itu tidak salah memilih tuan.', x: 50, y: 10, w: 34 }],
  }] });
  pages.push({ dark: true, layout: 'h2', panels: [
    { shot: { setup: setup(ENEMY_POSES.roar), frame: () => ({ ...frameRig(b.rig, { dist: 8.5, yaw: 0.15, h: -2.6, lookY: -0.2, fov: 44 }), keyI: 1.2 }) },
      fx: ['speed', 'shake'], sound: ['roar'], sfx: { t: 'GRAAAHH!!', x: 50, y: 18, rot: -6, style: 'red', size: 13 },
      bubbles: [{ kind: 'boss', who: 'Ignar', t: 'Kalahkan aku, dan Menara akan menjawab. Mati di sini, dan kau hanya jadi abu.', x: 6, y: 62, w: 36 }] },
    { from: 'r', shot: { setup: setup(POSE_LIB.a1a, 3.6), frame: () => ({ ...frameRig(P.rig, { dist: 2.0, yaw: 0.55, h: -0.7, lookY: -0.1, fov: 38 }), keyI: 0.35, bloom: 0.35 }) },
      fx: ['speed'], sound: 'glint', sfx: { t: 'ZING', x: 78, y: 78, rot: 10, style: 'blue', size: 9 },
      bubbles: [{ kind: 'shout', t: `Level 12 lawan level ${P.stats.level}.\nAngka tidak menentukan pemenang!`, x: 3, y: 12, w: 44 }] },
  ] });
  return pages;
}

// ---------------------------------------------------------------- hidden altar
export function altarPages(g) {
  const P = g.player;
  const A = new THREE.Vector3(-31, 0, 49);
  const setup = (eye) => () => { faceTo(P, A.x, A.z); viar(g, null, eye); };
  const aim = () => { const d = new THREE.Vector3(A.x - P.pos.x, 0, A.z - P.pos.z).normalize(); return { cam: [A.x + d.x * 3.2 + d.z * 1.2, 1.25, A.z + d.z * 3.2 - d.x * 1.2], look: [A.x - d.x * 0.6, 1.1, A.z - d.z * 0.6], fov: 42 }; };
  return [
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(1.6), frame: aim }, tint: 'pink', sound: 'glint',
        bubbles: [{ kind: 'narr', t: 'Di atas altar, pedang patah tertancap di batu. Cahaya merah muda berdenyut dari retakannya.', x: 5, y: 6, w: 42 }] },
      { from: 'r', shot: { setup: setup(2.4), frame: () => frameRig(P.rig, { dist: 1.0, yaw: 0.35, fov: 28 }) }, tint: 'pink',
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Lambang keluarga Viar…? Ini pedang Ayah.\nOath of Rogan. Kenapa ada di Lantai 1…?', x: 6, y: 8, w: 44 }] },
    ] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'HIDDEN QUEST SELESAI', sound: ['origin'], fx: ['flash'],
      text: '"Warisan yang Terkubur"\n\nItem ORIGIN didapat: Oath of Rogan\nFungsi baru terbuka: SKILL FUSION (terkunci)\nSyarat: Fragment of Origin + 2 skill mastery maksimum' }] },
  ];
}

// ---------------------------------------------------------------- after the gatekeeper
export function ignarDefeatPages(g, pos) {
  const P = g.player, dorr = npc(g, 'dorr');
  let ghost = null;
  const kneel = () => {
    if (!ghost) { ghost = buildIgnar(); g.scene.add(ghost.root); }
    ghost.root.position.copy(pos); ghost.root.rotation.y = Math.atan2(P.pos.x - pos.x, P.pos.z - pos.z);
    poseRig(ghost, ENEMY_POSES.groggy); faceTo(P, pos.x, pos.z); viar(g, null);
  };
  const drop = () => { if (ghost) { g.scene.remove(ghost.root); ghost = null; } };
  return [
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(ghost, { dist: 6.5, yaw: 0.5, h: -1.0, lookY: -0.4, fov: 42 }), keyI: 1.1 }) }, tint: 'mono',
        bubbles: [{ kind: 'boss', who: 'Ignar', t: '…Hah. Dia juga bertarung seperti itu. Membaca setiap ayunan sebelum datang.', x: 6, y: 62, w: 36 }] },
      { from: 'r', shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(P.rig, { dist: 1.05, yaw: -0.3, fov: 28 }), keyI: 0.3, bloom: 0.3 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Rogan… Ayahku. Di mana dia?', x: 8, y: 8, w: 40 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(ghost, { dist: 4.2, yaw: -0.25, h: -0.4, lookY: 0.05, fov: 30 }), keyI: 1.1 }) }, tint: 'gold',
        bubbles: [{ kind: 'boss', who: 'Ignar', t: 'Masih hidup, nak. Di atas. Jauh di atas.\nPara Warden tidak ingin kau tahu.', x: 6, y: 62, w: 38 }] },
      { from: 'r', shot: { setup: () => { faceTo(P, 0, 152); viar(g, POSE_LIB.ready, 2.4); }, frame: () => ({ cam: [P.pos.x + 0.8, 1.9, P.pos.z - 3.2], look: [0, 4.5, 152], fov: 50 }) },
        sound: 'levelUp', bubbles: [{ kind: 'sys', who: 'ORIGIN SYSTEM', t: '[ Quest Utama selesai: Gerbang Pertama ]\n[ Lantai 2 terbuka. ]', x: 6, y: 8, w: 44 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { art: 'black', text: 'Sementara itu,\ndi kaki Menara…' },
      { from: 'r', shot: { setup: () => npcPose(dorr), frame: () => ({ ...frameRig(dorr.rig, { dist: 1.9, yaw: -0.7, h: -0.6, lookY: 0.35, fov: 36 }), zone: 'gate' }) },
        bubbles: [{ kind: 'think', t: '(Rogan. Anakmu sudah melewati gerbang pertama.)', x: 6, y: 8, w: 40 }] },
    ] },
  ];
}

// ---------------------------------------------------------------- floor 2: mini boss
export function bellringerPages(g, b) {
  const P = g.player;
  const setup = (pose = ENEMY_POSES.roar) => () => { faceTo(P, b.pos.x, b.pos.z); viar(g, POSE_LIB.ready); poseRig(b.rig, pose); b.obj.rotation.y = b.yaw = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); };
  return [
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(ENEMY_POSES.heavy.W), frame: () => ({ ...frameRig(b.rig, { dist: 7, yaw: 0.5, h: -2.4, lookY: 0.1, fov: 46 }), keyI: 1.1 }) },
        fx: ['shake'], sound: ['gate'], sfx: { t: 'DOOONG…', x: 30, y: 20, rot: -8, style: 'blue', size: 11 },
        bubbles: [{ kind: 'boss', who: 'Ossian', t: 'Lonceng sudah dibunyikan. Tamu terakhir akhirnya datang.', x: 42, y: 64, w: 32 }] },
      { from: 'r', shot: { setup: setup(), frame: () => frameRig(P.rig, { dist: 1.1, yaw: 0.4, fov: 30 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Tamu…? Pesta pernikahan siapa yang diadakan di kuburan banjir?', x: 8, y: 8, w: 42 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(null), frame: () => ({ ...frameRig(b.rig, { dist: 4.5, yaw: -0.3, h: -1.0, lookY: 0.15, fov: 32 }), keyI: 1.1 }) }, tint: 'blue',
        bubbles: [{ kind: 'boss', who: 'Ossian', t: 'Nyonya kami menunggu mempelainya selama sepuluh tahun. Tak seorang pun boleh lewat sebelum ia datang.', x: 6, y: 60, w: 40 }] },
      { art: 'system', sysTitle: 'ANALISIS ORIGIN', sound: 'system',
        text: 'Dentang lonceng (MERAH, area luas) → menjauh / DODGE\nPukulan ganda (KUNING) → PARRY\nWisp menembak bola cahaya → parry tepat = pantulkan MP' },
    ] },
  ];
}

// ---------------------------------------------------------------- floor 2: gatekeeper
export function bridePages(g, b) {
  const P = g.player;
  const setup = (pose = null, eye = 1.6) => () => { faceTo(P, b.pos.x, b.pos.z); viar(g, POSE_LIB.ready, eye); poseRig(b.rig, pose); b.obj.rotation.y = b.yaw = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); };
  return [
    { dark: true, layout: 'one', panels: [{
      shot: { setup: setup(), frame: () => ({ cam: [P.pos.x + 1.4, 1.3, P.pos.z - 2.4], look: [b.pos.x, 2.6, b.pos.z], fov: 50 }) },
      tint: 'blue', sound: 'gate', from: 'z',
      bubbles: [{ kind: 'narr', t: 'Air sedalam mata kaki. Kelopak putih mengapung di permukaannya. Di ujung lorong, sebuah lengkung pernikahan… dan seseorang yang menunggu.', x: 4, y: 6, w: 44 }],
    }] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(), frame: () => ({ ...frameRig(b.rig, { dist: 6.5, yaw: -0.35, h: -0.2, lookY: -0.5, fov: 36 }), keyI: 0.55 }) },
        bubbles: [{ kind: 'boss', who: 'Sang Pengantin', t: '…Kau datang? Tidak. Matamu biru, tapi kau bukan dia.', x: 6, y: 62, w: 34 }] },
      { from: 'r', shot: { setup: setup(SHOCK, 2), frame: () => ({ ...frameRig(P.rig, { dist: 1.05, yaw: 0.3, fov: 28 }), keyI: 0.3, bloom: 0.3 }) },
        fx: ['speed'], bubbles: [{ kind: 'speech', who: 'Viar', t: 'Biru yang sama… lagi. Kau juga kenal Ayahku?', x: 8, y: 8, w: 40 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(), frame: () => ({ ...frameRig(b.rig, { dist: 6, yaw: 0.6, h: -1.8, lookY: -0.4, fov: 42 }), keyI: 0.6 }) }, tint: 'pink',
        bubbles: [{ kind: 'boss', who: 'Sang Pengantin', t: 'Rogan berjanji membawa pulang Aldren-ku dari puncak. Pria bermata biru itu naik… dan tidak ada yang turun.', x: 50, y: 8, w: 40 }] },
      { from: 'r', shot: { setup: setup(null, 2.4), frame: () => frameRig(P.rig, { dist: 1.0, yaw: -0.35, fov: 28 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Kalau begitu biar aku yang naik dan menagih janji itu. Tapi kau harus minggir.', x: 6, y: 8, w: 42 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: setup(ENEMY_POSES.thrust.W), frame: () => ({ ...frameRig(b.rig, { dist: 7, yaw: 0.2, h: -2.2, lookY: -0.1, fov: 44 }), keyI: 0.65, bloom: 0.25 }) },
        fx: ['speed', 'shake'], sound: ['roar'], sfx: { t: 'SHIIING', x: 52, y: 18, rot: -6, style: 'blue', size: 12 },
        bubbles: [{ kind: 'boss', who: 'Sang Pengantin', t: 'Tidak ada yang lewat sebelum ia pulang. Tidak juga darah Rogan.', x: 6, y: 62, w: 38 }] },
      { art: 'system', sysTitle: 'ANALISIS ORIGIN', sound: 'system',
        text: 'Tusukan & Ratapan (MERAH) → DODGE / LOMPAT\nRentetan bola cahaya → PARRY satu per satu\nHP < 50%: gelombang pasang + Wisp dipanggil' },
    ] },
  ];
}

// ---------------------------------------------------------------- after the floor 2 gatekeeper
export function brideDefeatPages(g, pos) {
  const P = g.player;
  let ghost = null;
  const kneel = () => {
    if (!ghost) { ghost = buildBride(); g.scene.add(ghost.root); }
    ghost.root.position.copy(pos); ghost.root.rotation.y = Math.atan2(P.pos.x - pos.x, P.pos.z - pos.z);
    poseRig(ghost, ENEMY_POSES.groggy); faceTo(P, pos.x, pos.z); viar(g, null);
  };
  const drop = () => { if (ghost) { g.scene.remove(ghost.root); ghost = null; } };
  return [
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(ghost, { dist: 5.5, yaw: 0.5, h: -0.8, lookY: -0.3, fov: 40 }), keyI: 0.55 }) }, tint: 'blue',
        bubbles: [{ kind: 'boss', who: 'Sang Pengantin', t: '…Sepuluh tahun. Airnya dingin sekali, tahu?', x: 6, y: 62, w: 34 }] },
      { from: 'r', shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(P.rig, { dist: 1.05, yaw: -0.3, fov: 28 }), keyI: 0.3 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Aku akan menemukan Aldren. Dan Ayahku. Kau sudah boleh istirahat.', x: 8, y: 8, w: 40 }] },
    ] },
    { dark: true, layout: 'h2', panels: [
      { shot: { setup: kneel, cleanup: drop, frame: () => ({ ...frameRig(ghost, { dist: 3.4, yaw: -0.3, h: -0.2, lookY: 0.15, fov: 30 }), keyI: 0.55, bloom: 0.3 }) }, tint: 'pink',
        bubbles: [{ kind: 'boss', who: 'Sang Pengantin', t: 'Lantai 3, Hutan Abu. Rogan meninggalkan sesuatu di sana untuk "anak yang bermata sama". Sekarang aku mengerti maksudnya.', x: 6, y: 56, w: 42 }] },
      { from: 'r', art: 'system', sysTitle: 'ORIGIN SYSTEM', sound: ['levelUp'],
        text: '[ Quest Utama selesai: Pengantin yang Menunggu ]\n[ Fragment of Origin bereaksi… ]\n[ Lantai 3: Ashen Forest — tersegel ]' },
    ] },
    { dark: true, layout: 'h2', panels: [
      { art: 'black', text: 'Sementara itu,\ndi kantor Asosiasi…' },
      { from: 'r', art: 'system', sysTitle: 'DATA ASOSIASI · RAHASIA', sound: 'system',
        text: 'Nama: Mah Mate Viar\nRank: F (porter)\nCatatan kenaikan level: — dihapus —\n\nDiubah oleh: M. Fenn' },
    ] },
  ];
}

// ---------------------------------------------------------------- NPC talk (ui.dialog lines)
export function npcTalk(g, n) {
  const cleared = g.stage === 'cleared' || g.flags.floor1Cleared;
  const i = n.talked++;
  if (n.id === 'dorr') {
    const job = g.player.stats.job;
    if (g.player.stats.multiJob && i % 2 === 0) {
      const tips = {
        Lancer: [['Paman Dorr', 'Tombak itu soal jarak. Biarkan ujungnya yang menyentuh musuh, bukan tubuhmu.'], ['Paman Dorr', 'Tusukan dari jauh lebih tajam. Dan ingat: setiap tusukan keempat, petir yang menjawab.']],
        Mage: [['Paman Dorr', 'Peluru sihirmu mengejar sendiri. Tugasmu cuma satu: jangan berdiri di tempat yang salah.'], ['Paman Dorr', 'Frost Nova saat dikepung. Lalu jatuhkan Meteor ke mereka yang membeku.']],
        Assassin: [['Paman Dorr', 'Belati tidak menang adu kuat. Masuk ke belakang mereka, nak. Punggung adalah titik lemah semua makhluk.'], ['Paman Dorr', 'Dari dalam asap, serangan pertamamu bernilai tiga kali lipat.']],
      };
      if (tips[job]) return tips[job];
    }
    if (cleared) return [
      ['Paman Dorr', 'Ignar bilang begitu, ya…'],
      ['Paman Dorr', 'Hm. Jangan percaya semua yang dikatakan monster, nak. Pulang, makan, tidur. Menara tidak akan ke mana-mana.'],
    ];
    const sets = [
      [['Paman Dorr', 'Pedangmu dipegang terlalu kencang. Musuh kuat tidak dikalahkan dengan tenaga.'],
       ['Paman Dorr', 'Tunggu ayunannya. Tangkis TEPAT saat mengenai. Itu saja. Monster yang posturnya hancur akan berlutut sendiri.'],
       ['Mah Mate Viar', 'Paman bicara seperti pernah melawan monster.'],
       ['Paman Dorr', 'Aku? Aku cuma tukang tempa pemalas. Sana, pergi.']],
      [['Paman Dorr', 'Kalau ragu, lompat. Serangan yang menyapu lantai tidak bisa mengenai yang ada di udara.'],
       ['Paman Dorr', 'Dan pukul musuh ke atas dulu sebelum mengejarnya. Rising Slash, lalu tebas di udara. Gaya lama, tapi masih berguna.']],
      [['Paman Dorr', 'Toma bilang kondisi ibumu stabil. Fokus saja pulang hidup-hidup.']],
    ];
    return sets[Math.min(i, sets.length - 1)];
  }
  if (n.id === 'seyra') {
    const job = g.player.stats.job;
    if (g.player.stats.multiJob && job !== 'Swordsman' && job !== 'Mirror Blade' && !g.flags['seyra_' + job]) {
      g.flags['seyra_' + job] = true;
      const lines = {
        Lancer: [['Seyra Valen', '…Tombak? Kemarin kau memegang pedang.'], ['Mah Mate Viar', 'Hari ini tombak.'], ['Seyra Valen', 'Tidak ada yang bisa ganti Job semudah ganti baju. Tidak ada.'], ['Seyra Valen', '(…Kuda-kudanya sempurna. Siapa sebenarnya dia?)']],
        Mage: [['Seyra Valen', 'Kau… memakai tongkat sihir? Kau bahkan tidak punya Mana Ceiling untuk itu!'], ['Mah Mate Viar', 'Ternyata punya.'], ['Seyra Valen', '……Aku perlu duduk.']],
        Assassin: [['Seyra Valen', 'Aku tidak mendengar langkahmu datang.'], ['Seyra Valen', 'Jangan berdiri di belakangku seperti itu lagi, porter.']],
      };
      return lines[job];
    }
    if (cleared) return [
      ['Seyra Valen', '…Kau membersihkan Lantai 1 sendirian? Dengan Ceiling F?'],
      ['Seyra Valen', 'Itu tidak mungkin. Cara kau menangkis tadi… itu bukan gerakan porter.'],
      ['Mah Mate Viar', 'Aku cuma beruntung.'],
      ['Seyra Valen', 'Hmph. Lain kali, aku yang akan melihatnya sendiri.'],
    ];
    const sets = [
      [['Seyra Valen', 'Apa? Partyku terlambat. Bukan urusanmu.']],
      [['Seyra Valen', 'Hall of Gloom selalu datang bergelombang. Kalau kau dikepung, keluar dari kerumunan dulu. Itu nasihat gratis terakhir.']],
      [['Seyra Valen', '…Kenapa kau masih di sini? Pergi.']],
    ];
    return sets[Math.min(i, sets.length - 1)];
  }
  return [[n.name, '…']];
}

// ---------------------------------------------------------------- Day 3: hidden job & fusion
const viarSilver = (g, pose = null, eye = 2.4) => { poseRig(g.player.rig, pose); g.player.rig.extras.eyeMat.color.setRGB(0.92 * eye, 0.96 * eye, eye); };
const PARRY_POSE = POSE_LIB.parry;

export function mirrorJobPages(g) {
  const P = g.player;
  return [
    { dark: true, layout: 'h2', panels: [
      { art: 'system', sysTitle: 'HIDDEN CONDITION', sound: ['origin'], text: '[ 30 PERFECT PARRY beruntun ]\n[ Tanpa sekali pun terkena serangan ]\n\nSemua kondisi terpenuhi.' },
      { from: 'r', shot: { setup: () => viar(g, PARRY_POSE, 1.6), frame: () => ({ ...frameRig(P.rig, { dist: 1.5, yaw: -0.5, h: -0.1, lookY: 0.05, fov: 32 }), keyI: 0.6 }) }, tint: 'blue', fx: ['glow'],
        bubbles: [{ kind: 'think', t: 'Pedangku… memantulkan ayunan mereka. Seperti cermin.', x: 6, y: 8, w: 40 }] },
    ] },
    { dark: true, layout: 'one', panels: [{
      shot: { setup: () => viarSilver(g, null, 2.4), frame: () => ({ ...frameRig(P.rig, { dist: 0.95, yaw: 0.12, h: 0.0, lookY: 0.005, fov: 11 }), bloom: 0.55, keyI: 0.8 }) },
      fx: ['speed', 'flash'], sound: 'glint', sfx: { t: 'SHIIIING', x: 64, y: 70, rot: -8, size: 1.1 },
      caption: ['HIDDEN JOB', 'MIRROR BLADE'],
    }] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'JOB CHANGE', sound: ['system'],
      text: 'Swordsman  →  MIRROR BLADE\n\n• Jendela perfect parry +60 ms\n• Perfect parry memantulkan 150% damage serangan\n• Bayangan cermin ikut menebas setiap counter\n• SEN +10 · AGI +5' }] },
  ];
}

export function fusionPages(g, sk, names) {
  const P = g.player;
  return [
    { dark: true, layout: 'h2', panels: [
      { art: 'system', sysTitle: 'SKILL FUSION', sound: ['origin'], text: `${names[0]}  +  ${names[1]}\n\n◆ Fragment of Origin dikonsumsi\n[ Struktur skill ditulis ulang… ]` },
      { from: 'r', shot: { setup: () => viar(g, POSE_LIB.ready, 1.3), frame: () => ({ ...frameRig(P.rig, { dist: 1.5, yaw: 0.45, h: -0.1, lookY: -0.05, fov: 32 }), keyI: 0.6, bloom: 0.4 }) }, fx: ['speed'],
        sfx: { t: 'VWOOOM', x: 60, y: 72, rot: 6, size: 0.9 } },
    ] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'SKILL BARU', sound: ['system'], fx: ['flash'], text: `${sk.name}\n\n${sk.desc}` }] },
  ];
}

// ---------------------------------------------------------------- Day 4: Origin System multi-job
const viarJob = (g, type, pose, trim) => {
  const P = g.player; P.pos.set(0, 0, 7); faceTo(P, 0, 18); poseRig(P.rig, pose);
  for (const k in P.rig.extras.weapons) for (const w of P.rig.extras.weapons[k]) w.visible = k === type;
  P.rig.extras.trimMat.color.set(trim).multiplyScalar(1.8);
  P.rig.extras.eyeMat.color.setRGB(1.1, 2.0, 2.3);
};
export function multiJobPages(g) {
  const P = g.player, dorr = npc(g, 'dorr');
  const faceDorr = () => { faceTo(P, dorr.pos.x, dorr.pos.z); };
  return [
    { layout: 'l3', panels: [
      { shot: { setup: () => npcPose(dorr), frame: () => frameRig(dorr.rig, { dist: 2.6, yaw: 0.4, h: 0.1, lookY: -0.1, fov: 36 }) },
        bubbles: [{ kind: 'speech', who: 'Paman Dorr', t: 'Ignar. Gatekeeper pertama. Dan kau pulang tanpa luka.', x: 6, y: 8, w: 34 }] },
      { from: 'r', shot: { setup: () => { faceDorr(); viar(g, null, 1.2); }, frame: () => frameRig(P.rig, { dist: 1.2, yaw: 0.4, lookY: -0.05, fov: 30 }) },
        bubbles: [{ kind: 'speech', who: 'Viar', t: 'Paman… Paman tahu soal System-ku, kan?', x: 6, y: 6, w: 36, tail: 'bl' }] },
      { from: 'r', shot: { setup: () => npcPose(dorr), frame: () => ({ ...frameRig(dorr.rig, { dist: 0.85, yaw: -0.4, h: 0.03, lookY: -0.02, fov: 26 }), fx: 0.62 }) },
        tint: 'gold', bubbles: [{ kind: 'speech', who: 'Paman Dorr', t: 'Origin tidak memilih senjata, nak. Senjatalah yang memilihmu. Ambil ketiganya.', x: 30, y: 58, w: 40 }] },
    ] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'ORIGIN SYSTEM', sound: ['origin'], fx: ['flash'],
      text: '[ Batas Job: TIDAK DITEMUKAN ]\n\nSenjata yang kau pegang = Job-mu.\nSkill tiap Job terbuka sesuai Level.' }] },
    { dark: true, layout: 'l3', panels: [
      { shot: { setup: () => viarJob(g, 'spear', POSE_LIB.thrustB, 0xffb43a), frame: () => ({ ...frameRig(P.rig, { dist: 3.6, yaw: 1.2, h: -0.15, lookY: -0.35, fov: 40 }), keyI: 0.7, bloom: 0.45 }) },
        fx: ['speed'], caption: ['LANCER', 'Tombak · Jangkauan & Petir'], sfx: { t: 'ZAK!', x: 70, y: 68, rot: -6, size: 0.9 } },
      { from: 'r', shot: { setup: () => viarJob(g, 'staff', POSE_LIB.castUp, 0xa66bff), frame: () => ({ ...frameRig(P.rig, { dist: 4.6, yaw: 0.35, h: -0.1, lookY: 0.15, fov: 40 }), keyI: 0.7, bloom: 0.45 }) },
        caption: ['MAGE', 'Tongkat · Api, Es, Bintang'] },
      { from: 'r', shot: { setup: () => viarJob(g, 'dagger', POSE_LIB.dualA, 0xff2a50), frame: () => ({ ...frameRig(P.rig, { dist: 3.0, yaw: 0.6, h: -0.3, lookY: -0.4, fov: 40 }), keyI: 0.7, bloom: 0.45 }) },
        caption: ['ASSASSIN', 'Belati Ganda · Bayangan'] },
    ] },
    { dark: true, layout: 'one', panels: [{ art: 'system', sysTitle: 'JOB TERBUKA', sound: ['system'],
      text: 'LANCER · MAGE · ASSASSIN\n\n+ Training Spear  + Apprentice Staff  + Twin Knives\n\nGanti Job: tombol JOB di STATUS,\natau pakai senjatanya di INV.' }] },
  ];
}
