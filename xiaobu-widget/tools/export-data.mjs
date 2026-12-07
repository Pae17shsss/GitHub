// Mengambil kosakata dari repo Xiaobu (mawuA2gais) dan menulis aset ringkas untuk widget.
// Pakai: node tools/export-data.mjs <folder-repo-xiaobu> <file-keluaran.json>
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('pakai: node export-data.mjs <repo-xiaobu> <out.json>'); process.exit(1); }

// data.js menulis window.XB_DATA = {...}
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(src, 'data.js'), 'utf8'), ctx);
const D = ctx.window.XB_DATA;

// LEVELS dan CTX ada di src/app/014-data.js sebagai literal biasa
const dataSrc = fs.readFileSync(path.join(src, 'src/app/014-data.js'), 'utf8');
const grab = name => {
  const m = dataSrc.match(new RegExp(`const ${name} = ([\\[{][\\s\\S]*?\\n[\\]}]);`));
  if (!m) throw new Error(`${name} tidak ditemukan di 014-data.js`);
  return vm.runInNewContext(`(${m[1]})`);
};
const LEVELS = grab('LEVELS');
const CTX = grab('CTX');

const catKeys = Object.keys(CTX);
const words = [];
const newIndex = new Map();   // indeks asli di data.js → indeks di aset widget
for (const [orig, w] of D.words.entries()) {
  if (!w.w || !w.p || !w.m) continue;
  newIndex.set(orig, words.length);
  const syl = (w.y && w.y.length ? w.y : w.p.split(' ')).join(' ');
  const tones = (w.t || []).join('');
  words.push([w.w, syl, tones, w.m[0] || w.m[1] || '', w.m[1] || w.m[0] || '', w.l, w.c in CTX ? catKeys.indexOf(w.c) : -1]);
}

const chars = {};
for (const [c, v] of Object.entries(D.chars || {})) if (Array.isArray(v) && v[0]) chars[c] = [v[0], v[1] || ''];

const res = {
  v: 1,
  levels: LEVELS.slice(0, 7).map(L => [L.name, L.en, L.cefr, L.nick, L.e]),
  cats: catKeys.map(k => [k, CTX[k][0], CTX[k][1], CTX[k][3] || '']),
  words,
  chars,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(res));
console.log(`kata: ${words.length}, huruf: ${Object.keys(chars).length}, ukuran: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);

// Kalimat contoh asli (ctx.js, "Kalimat nyata" di Xiaobu) untuk soal alarm.
// Disimpan terpisah (kalimat.json) supaya widget iPhone tidak perlu mengunduhnya.
const ctxFile = path.join(src, 'ctx.js');
if (fs.existsSync(ctxFile)) {
  const c2 = { window: {} };
  vm.runInNewContext(fs.readFileSync(ctxFile, 'utf8'), c2);
  const X = c2.window.XB_CTX || {};
  const sents = [];
  for (const [k, list] of Object.entries(X)) {
    const wi = newIndex.get(Number(k));
    if (wi === undefined) continue;
    const hz = words[wi][0];
    for (const s of list) {
      // [hanzi, pinyin, tag, id, en, ...]; hanya kalimat yang memuat katanya (untuk soal isian)
      if (!s[0] || !s[3] || !s[4] || !s[0].includes(hz)) continue;
      sents.push([wi, s[0], s[1], s[3], s[4]]);
    }
  }
  const out2 = path.join(path.dirname(out), 'kalimat.json');
  fs.writeFileSync(out2, JSON.stringify({ v: 1, sents }));
  console.log(`kalimat: ${sents.length}, ukuran: ${(fs.statSync(out2).size / 1024).toFixed(0)} KB`);
}
