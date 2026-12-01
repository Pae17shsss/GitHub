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
for (const w of D.words) {
  if (!w.w || !w.p || !w.m) continue;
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
