// Day 5 — Distrik Kaki Menara: Grell's shop, Bram's forge (enhancement + crafting),
// Mira's bounty board (Hunter Association) and Nira's medicine story.
import { ITEMS, RARITY, expToNext, weaponType, WEAPON_JOB } from './data.js';
import { sfx } from '../engine/audio.js';
import { enhAtk, enhDef } from './player.js';

export const SHOP = [
  ['potion', 40], ['mana_potion', 60],
  ['iron_sword', 300], ['iron_pike', 300], ['gloom_rod', 450], ['viper_kris', 450],
  ['hunter_coat', 600], ['gloom_charm', 350], ['ring_swift', 900],
];
const SELL = [10, 30, 80, 200, 500, 0];
const RUMORS = [
  { id: 'wall', text: 'Dinding barat Hall of Gloom… ada retakan ungu yang cuma kelihatan oleh "mata tertentu". Pukul cukup keras, siapa tahu ada yang tertidur di baliknya. Heh heh.' },
  { id: 'reader', text: 'Hunter tua bilang: siapa yang menangkis sempurna dua belas kali, dunia akan memberinya gelar. "Pembaca Bilah", katanya.' },
  { id: 'mirror', text: 'Pendekar pedang yang menangkis tiga puluh kali beruntun tanpa sekali pun terluka… pedangnya berubah jadi cermin. Cuma dongeng? Mungkin.' },
  { id: 'moon', text: 'Tombak yang jatuh bersama bulan. Muncul kalau gema Penjaga Gerbang ditumbangkan oleh seorang Lancer di dalam Trial. Aku tak pernah melihatnya sendiri.' },
  { id: 'bells', text: 'Di Aula Tenggelam Lantai 2 ada tiga lonceng tua. Bunyikan ketiganya cepat-cepat, kata orang, makam para pembawa lentera akan terbuka.', req: 'floor1Cleared' },
  { id: 'bride', text: 'Pengantin di dasar katakombe itu… dia menunggu tunangannya, Aldren, yang naik bersama party seorang pria bermata biru. Kau tahu siapa? Heh.', req: 'floor1Cleared' },
  { id: 'fusion', text: 'Dua jurus yang dikuasai sampai puncak, ditambah kepingan "Origin"… katanya bisa dilebur jadi satu. Sistem macam apa yang mengizinkan itu?' },
];
const RUMOR_COST = 100;
// target level → success chance (no downgrade on failure; +5% per failed try)
const ENH_RATE = [1, 1, 1, 1, 0.85, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2];
export const ENH_MAX = 10;
const RECIPES = [
  { id: 'potion', shards: 3, gold: 20 },
  { id: 'mana_potion', shards: 3, gold: 30 },
  { id: 'gloom_edge', shards: 10, gold: 250 },
  { id: 'hunter_coat', shards: 12, crystal: 1, gold: 200 },
  { id: 'ring_swift', shards: 15, crystal: 1, gold: 300 },
];
// Bounties: progress via events; claiming raises the tier (bigger target & reward)
const BOUNTIES = [
  { id: 'gl', name: 'Basmi Gloomling', ev: 'kill:gloomling', base: 15, gold: 150, desc: 'Gloomling berkeliaran sampai ke halaman menara.' },
  { id: 'gr', name: 'Tulang Berserakan', ev: 'kill:grunt', base: 10, gold: 220, desc: 'Bone Grunt di Hall of Gloom. Pecahkan tulangnya.' },
  { id: 'hd', name: 'Perburuan Ash Hound', ev: 'kill:hound', base: 8, gold: 200, desc: 'Ash Hound cepat & suka menerkam. Jangan lengah.' },
  { id: 'pp', name: 'Seni Menangkis', ev: 'parry', base: 10, gold: 250, item: 'mana_potion', desc: 'Asosiasi menilai hunter dari tangkisannya. Lakukan Perfect Parry.' },
  { id: 'wd', name: 'Rantai yang Putus', ev: 'kill:warden', base: 1, gold: 500, item: 'abyss_crystal', desc: 'Kalahkan Gorrath, the Chain Warden (atau gemanya).' },
  { id: 'tw', name: 'Gema yang Bergaung', ev: 'trial', base: 5, max: true, gold: 400, item: 'abyss_crystal', desc: 'Capai gelombang Trial of Echoes ini dalam sekali masuk.' },
  { id: 'ws', name: 'Padamkan Cahaya Liar', ev: 'kill:wisp', base: 8, gold: 380, item: 'mana_potion', req: 'floor1Cleared', desc: 'Wisp Lantai 2 menembak dari jauh. Parry bolanya, kejar, padamkan.' },
  { id: 'dr', name: 'Yang Tenggelam', ev: 'kill:drowned', base: 10, gold: 400, req: 'floor1Cleared', desc: 'Mayat hidup di Sunken Catacombs. Awas cengkeramannya (MERAH).' },
  { id: 'bl', name: 'Lonceng Terakhir', ev: 'kill:bellringer', base: 1, gold: 900, item: 'abyss_crystal', req: 'floor1Cleared', desc: 'Kalahkan Ossian, the Hollow Bellringer (atau gemanya).' },
  { id: 'sh', name: 'Pesanan Bram', deliver: 'gloom_shard', base: 10, gold: 300, item: 'potion', desc: 'Bram butuh Gloom Shard untuk latihan menempa. Serahkan.' },
];
const MED_COST = 3000;

export class Town {
  constructor(game) {
    this.game = game;
    this.titles = { shop: 'TOKO GRELL', forge: 'BENGKEL BRAM', quest: 'PAPAN BOUNTY · ASOSIASI', nira: 'RUMAH VIAR' };
    this.tab = { shop: 'buy', forge: 'enh' };
    this.state = { met: {}, rumors: [], q: {}, med: false, enhFail: {} };
    this.msg = '';
  }
  get P() { return this.game.player; }
  count(id) { return this.P.inv.find((x) => x.id === id)?.n || 0; }
  take(id, n) {
    const s = this.P.inv.find((x) => x.id === id); if (!s || s.n < n) return false;
    s.n -= n; if (s.n <= 0) this.P.inv.splice(this.P.inv.indexOf(s), 1); return true;
  }
  pay(g) { if (this.P.stats.gold < g) { sfx.denied(); this.msg = '<span class="bad">Gold tidak cukup.</span>'; return false; } this.P.stats.gold -= g; return true; }

  // ---------------- talk ----------------
  talk(npc) {
    const g = this.game, S = this.state, first = !S.met[npc.id];
    S.met[npc.id] = true; npc.talked++;
    const open = (k) => () => { g.ui.onUi(k); };
    if (npc.id === 'grell') {
      g.ui.dialog(first ? [
        ['Grell', 'Heh heh… pelanggan baru. Porter yang selamat dari Menara? Jarang sekali.'],
        ['Grell', 'Ramuan, senjata, gosip. Semua ada harganya. Barang rongsokanmu juga kubeli… dengan harga yang adil. Hampir adil.'],
      ] : [['Grell', ['Lihat-lihat dulu, Nak.', 'Gold-mu bau darah monster. Aku suka.', 'Ada gosip baru, kalau kau mau bayar.'][Math.floor(Math.random() * 3)]]], open('shop'));
    } else if (npc.id === 'bram') {
      g.ui.dialog(first ? [
        ['Bram', 'VIAR! Kau masih hidup! Aku hampir menyusulmu ke Menara tadi… hampir. Kakiku tiba-tiba kram.'],
        ['Bram', 'Paman Dorr jaga gerbang, aku jaga bengkelnya. Bawakan aku Gloom Shard dari monster, nanti senjatamu kutempa makin tajam!'],
        ['Bram', 'Sampai +3 pasti berhasil. Lewat itu… yah, besi kadang keras kepala. Tapi tenang, gagal pun senjatamu tidak akan rusak. Aku tidak seceroboh itu. Biasanya.'],
      ] : [['Bram', ['Tungku sudah panas!', 'Mau ditempa? Bawa shard-nya!', 'Jangan bawa monster ke sini, ya. Aku serius.'][Math.floor(Math.random() * 3)]]], open('forge'));
    } else if (npc.id === 'mira') {
      const lines = first ? [
        ['Mira', 'Asosiasi Hunter cabang Kaki Menara. Saya Mira Fenn. Nama, rank?'],
        ['Mira', 'Mah Mate Viar… Rank F, terdaftar sebagai porter. Tapi laporan dari gerbang bilang kau bertarung sendirian. Dan menang.'],
        ['Mira', '…Saya akan pura-pura belum membaca paragraf itu. Hunter Rank F yang terlalu menonjol biasanya menarik perhatian yang salah.'],
        ['Mira', 'Papan bounty terbuka untuk siapa saja. Hadiahnya Gold dan EXP, tanpa pertanyaan. Ini, untuk permulaan.'],
      ] : [['Mira', ['Bounty baru sudah ditempel.', 'Laporanmu saya arsipkan di laci paling bawah.', 'Jangan memaksakan diri. Hunter mati tidak bisa melapor.'][Math.floor(Math.random() * 3)]]];
      g.ui.dialog(lines, () => {
        if (first) { g.addItem('mana_potion', true); g.addItem('mana_potion', true); g.ui.system('Mendapatkan <b>💧 Blue Potion ×2</b>', '', 2200); }
        g.ui.onUi('quest');
      });
    } else if (npc.id === 'nira') {
      const P = this.P;
      if (S.med) {
        g.ui.dialog([['Nira', ['Kak! Ibu bangun pagi tadi dan menyisir rambutku. Sudah lama sekali!', 'Gelangnya dipakai, kan? Jangan dilepas!', 'Nanti kalau aku terbangun jadi Priest, Kakak tidak usah beli obat lagi!'][Math.floor(Math.random() * 3)]]]);
        return;
      }
      g.ui.dialog(first ? [
        ['Nira', 'Kak Viar! Kakak pulang! Kakak bau monster!'],
        ['', 'Nira, adik Viar. Tiga belas tahun, berisik, dan yakin suatu hari akan terbangun sebagai Priest.', 'narr'],
        ['Nira', 'Ibu tidur dari siang. Tangannya dingin lagi… tapi Ibu bilang tidak apa-apa. Ibu selalu bilang begitu.'],
        ['Mah Mate Viar', '(Mana Rot. Obat penahannya dari tabib Asosiasi: 3.000 Gold. Dulu itu mustahil bagi porter. Sekarang… mungkin tidak lagi.)'],
      ] : [['Nira', P.stats.gold >= MED_COST ? 'Kak, kenapa senyum-senyum begitu?' : ['Hari ini aku menyapu halaman sendiri!', 'Ibu titip pesan: "Makan yang benar."', 'Kak, Menara itu tinggi sekali ya…'][Math.floor(Math.random() * 3)]]], open('nira'));
    }
  }

  // ---------------- events (bounties) ----------------
  event(ev, v = 1) {
    for (const B of BOUNTIES) {
      if (B.ev !== ev) continue;
      const q = this.q(B);
      q.p = B.max ? Math.max(q.p, v) : q.p + v;
      const T = this.target(B, q);
      if (q.p >= T && !q.told) { q.told = true; this.game.ui.system(`[ BOUNTY ] <b>${B.name}</b> selesai! Lapor ke Mira di kota.`, '', 2600); }
    }
  }
  q(B) { return (this.state.q[B.id] = this.state.q[B.id] || { p: 0, tier: 0 }); }
  target(B, q) { return B.max ? B.base + q.tier * 3 : Math.round(B.base * (1 + 0.5 * q.tier)); }
  progress(B) { const q = this.q(B); return B.deliver ? this.count(B.deliver) : q.p; }

  // ---------------- windows ----------------
  html(k) {
    const P = this.P, gold = `<div class="tw-gold">💰 ${P.stats.gold.toLocaleString('id-ID')} G</div>`;
    const msg = this.msg ? `<div class="tw-msg">${this.msg}</div>` : ''; this.msg = '';
    const tabs = (win, list) => `<div class="tw-tabs">${list.map(([id, label]) => `<button class="sys-btn ${this.tab[win] === id ? '' : 'ghost'}" data-do="tw-tab" data-arg="${win}:${id}">${label}</button>`).join('')}${gold}</div>`;
    const icon = (id) => { const it = ITEMS[id]; return `<span class="tw-ic r-${RARITY[it.rarity].key}">${it.icon}</span>`; };
    const name = (id) => { const it = ITEMS[id]; return `<b style="color:${RARITY[it.rarity].color}">${it.name}</b>`; };
    if (k === 'shop') {
      const t = this.tab.shop;
      let body = '';
      if (t === 'buy') body = SHOP.map(([id, price]) => {
        const it = ITEMS[id], wt = it.slot === 'weapon' ? weaponType(id) : null;
        const note = wt && wt !== 'sword' && !P.stats.multiJob ? ' <small class="bad">(job belum terbuka)</small>' : wt ? ` <small>${WEAPON_JOB[wt]}</small>` : '';
        const own = this.count(id);
        return `<div class="tw-row">${icon(id)}<div class="tw-t">${name(id)}${note}<small>${this.statLine(it)}${own ? ` · dimiliki ${own}` : ''}</small></div><button class="sys-btn ${P.stats.gold >= price ? '' : 'ghost'}" data-do="buy" data-arg="${id}">${price} G</button></div>`;
      }).join('');
      if (t === 'sell') {
        const rows = P.inv.map((s, i) => {
          const it = ITEMS[s.id], eq = P.equip[it.slot] === s.id, price = this.sellPrice(s.id);
          if (!price || eq) return '';
          return `<div class="tw-row">${icon(s.id)}<div class="tw-t">${name(s.id)}${s.n > 1 ? ` ×${s.n}` : ''}<small>${it.slot}</small></div><button class="sys-btn ghost" data-do="sell" data-arg="${s.id}">+${price} G</button></div>`;
        }).join('');
        body = rows || '<p class="tw-empty">Tidak ada yang bisa dijual. (Item terpasang & item Origin tidak dijual.)</p>';
      }
      if (t === 'rumor') body = `<p class="tw-note">Grell tahu banyak hal. Satu gosip ${RUMOR_COST} G.</p>` + RUMORS.filter((r) => !r.req || this.game.flags[r.req]).map((r, i) => {
        const has = this.state.rumors.includes(r.id);
        return `<div class="tw-row rumor">${has ? `<div class="tw-t"><small>“${r.text}”</small></div>` : `<div class="tw-t"><b>Gosip #${i + 1}</b><small>???</small></div><button class="sys-btn" data-do="rumor" data-arg="${r.id}">${RUMOR_COST} G</button>`}</div>`;
      }).join('');
      return `<div class="tw">${tabs('shop', [['buy', 'BELI'], ['sell', 'JUAL'], ['rumor', 'GOSIP']])}${msg}<div class="tw-list">${body}</div></div>`;
    }
    if (k === 'forge') {
      const t = this.tab.forge;
      const sh = this.count('gloom_shard'), cr = this.count('abyss_crystal');
      const mats = `<div class="tw-note">🔹 Gloom Shard: <b>${sh}</b> · 💎 Abyss Crystal: <b>${cr}</b> <small>(Shard jatuh dari semua monster)</small></div>`;
      let body = '';
      if (t === 'enh') {
        body = ['weapon', 'armor'].map((slot) => {
          const id = P.equip[slot]; if (!id) return '';
          const it = ITEMS[id], e = (P.stats.enh || {})[id] || 0;
          if (e >= ENH_MAX) return `<div class="tw-row">${icon(id)}<div class="tw-t">${name(id)} <span class="enh">+${e}</span><small>MAKSIMAL</small></div></div>`;
          const c = this.enhCost(id), rate = this.enhRate(id);
          const cur = slot === 'weapon' ? `ATK ${enhAtk(it, e)} → <b class="up">${enhAtk(it, e + 1)}</b>` : `DEF ${enhDef(it, e)} → <b class="up">${enhDef(it, e + 1)}</b>`;
          const can = P.stats.gold >= c.gold && sh >= c.shards && cr >= c.crystal;
          return `<div class="tw-row big">${icon(id)}<div class="tw-t">${name(id)} <span class="enh">+${e} → +${e + 1}</span><small>${cur} · Peluang <b>${Math.round(rate * 100)}%</b></small><small>Biaya: ${c.gold} G · 🔹${c.shards}${c.crystal ? ` · 💎${c.crystal}` : ''}</small></div><button class="sys-btn ${can ? '' : 'ghost'}" data-do="enh" data-arg="${id}">TEMPA</button></div>`;
        }).join('') + '<p class="tw-note">+1~+3 pasti berhasil. Gagal tidak menurunkan level; setiap gagal menambah peluang berikutnya +5%.</p>';
      }
      if (t === 'craft') body = RECIPES.map((r) => {
        const it = ITEMS[r.id], can = sh >= r.shards && cr >= (r.crystal || 0) && P.stats.gold >= r.gold;
        return `<div class="tw-row">${icon(r.id)}<div class="tw-t">${name(r.id)}<small>${this.statLine(it)}</small><small>🔹${r.shards}${r.crystal ? ` · 💎${r.crystal}` : ''} · ${r.gold} G</small></div><button class="sys-btn ${can ? '' : 'ghost'}" data-do="craft" data-arg="${r.id}">BUAT</button></div>`;
      }).join('');
      return `<div class="tw">${tabs('forge', [['enh', 'ENHANCE'], ['craft', 'CRAFT']])}${msg}${mats}<div class="tw-list">${body}</div></div>`;
    }
    if (k === 'quest') {
      const body = BOUNTIES.filter((B) => !B.req || this.game.flags[B.req]).map((B) => {
        const q = this.q(B), T = this.target(B, q), p = Math.min(T, this.progress(B)), done = p >= T;
        const mul = 1 + 0.4 * q.tier, gold = Math.round(B.gold * mul), exp = Math.round(expToNext(P.stats.level) * 0.2);
        const rw = `${gold} G · ${exp} EXP${B.item ? ` · ${ITEMS[B.item].icon}` : ''}`;
        return `<div class="tw-row big ${done ? 'done' : ''}"><div class="tw-t"><b>${B.name}</b>${q.tier ? ` <small class="tier">Tingkat ${q.tier + 1}</small>` : ''}<small>${B.desc}</small>
          <div class="tw-bar"><i style="width:${(p / T) * 100}%"></i><span>${p} / ${T}</span></div><small>Hadiah: ${rw}</small></div>
          <button class="sys-btn ${done ? '' : 'ghost'}" data-do="claim" data-arg="${B.id}" ${done ? '' : 'disabled'}>${B.deliver ? 'SERAHKAN' : 'KLAIM'}</button></div>`;
      }).join('');
      return `<div class="tw">${msg}<div class="tw-note">Bounty bisa diulang. Setiap kali diklaim, targetnya naik, hadiahnya juga.</div><div class="tw-list">${body}</div></div>`;
    }
    if (k === 'nira') {
      if (this.state.med) return `<div class="tw"><p class="tw-note">Ibu sudah bisa duduk di dekat jendela lagi. Rumah ini terasa lebih hangat.</p></div>`;
      const g = P.stats.gold, f = Math.min(1, g / MED_COST);
      return `<div class="tw nira">${msg}<p>Obat penahan <b>Mana Rot</b> untuk Ibu (Liora Viar), dari tabib Asosiasi.</p>
        <div class="tw-bar gold"><i style="width:${f * 100}%"></i><span>${g.toLocaleString('id-ID')} / ${MED_COST.toLocaleString('id-ID')} G</span></div>
        <button class="sys-btn ${g >= MED_COST ? '' : 'ghost'}" data-do="med" ${g >= MED_COST ? '' : 'disabled'}>BELI OBAT (${MED_COST.toLocaleString('id-ID')} G)</button>
        <p class="tw-note">Gold didapat dari monster, bounty Mira, Trial of Echoes, dan menjual barang ke Grell.</p></div>`;
    }
    return '';
  }
  statLine(it) {
    const l = [];
    if (it.atk) l.push(`ATK ${it.atk}`); if (it.def) l.push(`DEF ${it.def}`); if (it.crit) l.push(`Crit +${it.crit}%`);
    for (const s in it.stats || {}) l.push(`${s}+${it.stats[s]}`);
    if (it.heal) l.push(`HP +${it.heal * 100}%`); if (it.mana) l.push(`MP +${it.mana * 100}%`);
    return l.join(' · ') || it.desc;
  }
  sellPrice(id) { const it = ITEMS[id]; if (it.rarity >= 5 || id === 'nira_charm') return 0; return SELL[it.rarity] * (it.slot === 'material' || it.slot === 'consumable' ? 0.5 : 1) * (1 + ((this.P.stats.enh || {})[id] || 0) * 0.3) | 0; }
  enhCost(id) {
    const it = ITEMS[id], e = (this.P.stats.enh || {})[id] || 0;
    return { gold: Math.round((60 * Math.pow(e + 1, 1.7) * (1 + it.rarity * 0.4)) / 10) * 10, shards: 2 + e, crystal: e >= 5 ? 1 : 0 };
  }
  enhRate(id) { const e = (this.P.stats.enh || {})[id] || 0; return Math.min(1, ENH_RATE[e + 1] + (this.state.enhFail[id] || 0) * 0.05); }

  // ---------------- actions (from window buttons) ----------------
  act(a, arg) {
    const g = this.game, P = this.P;
    if (a === 'tw-tab') { const [w, t] = arg.split(':'); this.tab[w] = t; return true; }
    if (a === 'buy') {
      const row = SHOP.find((r) => r[0] === arg); if (!row) return true;
      const it = ITEMS[arg];
      if (!['consumable', 'material'].includes(it.slot) && this.count(arg)) { sfx.denied(); this.msg = '<span class="bad">Kau sudah punya itu.</span>'; return true; }
      if (!this.pay(row[1])) return true;
      g.addItem(arg, true); sfx.coin(); this.msg = `Membeli ${it.icon} <b>${it.name}</b>.`; g.save(); return true;
    }
    if (a === 'sell') {
      const price = this.sellPrice(arg), it = ITEMS[arg];
      if (!price || P.equip[it.slot] === arg || !this.take(arg, 1)) { sfx.denied(); return true; }
      if (P.stats.enh?.[arg] && !this.count(arg)) delete P.stats.enh[arg];
      P.stats.gold += price; sfx.coin(); this.msg = `Menjual ${it.icon} ${it.name} · <b>+${price} G</b>`; g.save(); return true;
    }
    if (a === 'rumor') {
      const r = RUMORS.find((x) => x.id === arg); if (!r || this.state.rumors.includes(arg)) return true;
      if (!this.pay(RUMOR_COST)) return true;
      this.state.rumors.push(arg); sfx.coin(); g.save(); return true;
    }
    if (a === 'enh') {
      const c = this.enhCost(arg), E = (P.stats.enh = P.stats.enh || {}), e = E[arg] || 0;
      if (e >= ENH_MAX) return true;
      if (this.count('gloom_shard') < c.shards || this.count('abyss_crystal') < c.crystal) { sfx.denied(); this.msg = '<span class="bad">Bahan kurang.</span>'; return true; }
      if (!this.pay(c.gold)) return true;
      this.take('gloom_shard', c.shards); if (c.crystal) this.take('abyss_crystal', c.crystal);
      const ok = Math.random() < this.enhRate(arg);
      const it = ITEMS[arg];
      if (ok) {
        E[arg] = e + 1; this.state.enhFail[arg] = 0; P.recalc(); g.bots?.event('enhance', e + 1);
        sfx.pickup(Math.min(5, 2 + Math.floor(e / 3))); g.shake(0.15, 0.2);
        this.msg = `<span class="good">BERHASIL!</span> ${it.icon} ${it.name} <span class="enh">+${e + 1}</span>`;
        if (e + 1 === 10) g.ui.system(`<b>${it.name} +10</b>! Bram menangis terharu.`, 'origin', 3200);
      } else {
        this.state.enhFail[arg] = (this.state.enhFail[arg] || 0) + 1;
        sfx.denied(); this.msg = `<span class="bad">GAGAL…</span> Besinya menolak. Level tetap +${e}. Peluang berikutnya naik.`;
      }
      g.save(); return true;
    }
    if (a === 'craft') {
      const r = RECIPES.find((x) => x.id === arg); if (!r) return true;
      if (this.count('gloom_shard') < r.shards || this.count('abyss_crystal') < (r.crystal || 0)) { sfx.denied(); this.msg = '<span class="bad">Bahan kurang.</span>'; return true; }
      if (!this.pay(r.gold)) return true;
      this.take('gloom_shard', r.shards); if (r.crystal) this.take('abyss_crystal', r.crystal);
      g.addItem(arg, true); sfx.pickup(ITEMS[arg].rarity); this.msg = `Bram membuat ${ITEMS[arg].icon} <b>${ITEMS[arg].name}</b>!`; g.save(); return true;
    }
    if (a === 'claim') {
      const B = BOUNTIES.find((x) => x.id === arg); if (!B) return true;
      const q = this.q(B), T = this.target(B, q);
      if (this.progress(B) < T) { sfx.denied(); return true; }
      if (B.deliver && !this.take(B.deliver, T)) { sfx.denied(); return true; }
      const mul = 1 + 0.4 * q.tier, gold = Math.round(B.gold * mul), exp = Math.round(expToNext(P.stats.level) * 0.2);
      q.tier++; q.p = 0; q.told = false;
      P.stats.gold += gold; P.gainExp(exp); if (B.item) g.addItem(B.item, true);
      sfx.coin(); sfx.system();
      this.msg = `<span class="good">Bounty selesai!</span> +${gold} G · +${exp} EXP${B.item ? ` · ${ITEMS[B.item].icon} ${ITEMS[B.item].name}` : ''}`;
      g.save(); return true;
    }
    if (a === 'med') {
      if (this.state.med || !this.pay(MED_COST)) return true;
      this.state.med = true; g.save();
      g.ui.close();
      g.ui.dialog([
        ['', 'Malam itu, Viar membawa pulang sebotol obat biru pucat dari tabib Asosiasi.', 'narr'],
        ['Liora Viar', 'Viar… ini terlalu mahal. Kau tidak melakukan hal berbahaya, kan?'],
        ['Mah Mate Viar', 'Cuma bekerja, Bu. Kerja yang dibayar lebih baik dari biasanya.'],
        ['', 'Untuk pertama kalinya sejak musim dingin, tangan Ibu terasa hangat.', 'narr'],
        ['Nira', 'Kak, ini. Aku rajut sendiri. Pakai terus, ya. Supaya Kakak selalu pulang.'],
        ['ORIGIN SYSTEM', '[ Quest tersembunyi selesai: "Alasan untuk Pulang" ]\nTitle "Harapan Keluarga Viar" didapat. Mendapatkan Nira\'s Thread Charm.'],
      ], () => {
        P.stats.title = 'Harapan Keluarga Viar'; g.addItem('nira_charm');
        P.stats.VIT += 2; P.recalc(); g.save(); g.updateQuest();
      });
      return true;
    }
    return false;
  }

  serialize() { return this.state; }
  restore(s) { if (s) this.state = { met: {}, rumors: [], q: {}, med: false, enhFail: {}, ...s }; }
}
