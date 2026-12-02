// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: pink; icon-glyph: cat;

/* =====================================================================
   Xiaobu Widget 小步 — versi iPhone (untuk app Scriptable)
   Kosakata Mandarin dari Xiaobu Kelas di layar utama & layar kunci,
   ditemani Hacimi.

   Cara pakai singkat:
   1. Jalankan script ini sekali di app Scriptable (unduh data & gambar).
   2. Layar utama → tekan lama → ＋ → Scriptable → pilih ukuran → Tambah.
   3. Tekan lama widget → Edit Widget → Script: "Xiaobu Widget".
   4. (Opsional) Parameter: posisi widget, untuk latar transparan.
   ===================================================================== */

const VERSION = "1.0.1";
const BASE = "https://github.com/Pae17shsss/GitHub/releases/latest/download/";
const SCRIPT_URL = BASE + "Xiaobu-Widget.js";
const XIAOBU_URL = "https://xiaobu-kelas.netlify.app/";
const MOODS = ["happy", "joy", "wow", "think", "oops", "sleepy", "wave", "point"];

const fm = FileManager.local();
const DIR = fm.joinPath(fm.documentsDirectory(), "xiaobu-widget");
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
const P = name => fm.joinPath(DIR, name);

/* ---------------- pengaturan ---------------- */

const DEFAULTS = {
  levels: [0, 1, 2, 3],
  lang: "id",          // id | en | both
  flashcard: false,    // sembunyikan arti
  rotate: 60,          // menit
  theme: "system",
  opacity: 35,         // kepekatan kaca di atas latar transparan (0–100)
  mascot: true,
  charHints: true,
  known: [],
};

// Catatan: di Scriptable, readString() mengembalikan null (bukan error) kalau file belum ada,
// jadi hasilnya selalu dicek dulu supaya tidak pernah mengembalikan null.
function loadJSON(name, fallback) {
  try {
    const f = P(name);
    if (!fm.fileExists(f)) return fallback;
    const v = JSON.parse(fm.readString(f) || "null");
    return v && typeof v === "object" ? v : fallback;
  } catch (e) { return fallback; }
}
const loadSettings = () => Object.assign({}, DEFAULTS, loadJSON("settings.json", {}));
const saveSettings = s => fm.writeString(P("settings.json"), JSON.stringify(s));
const loadState = () => loadJSON("state.json", {});
const saveState = st => fm.writeString(P("state.json"), JSON.stringify(st));

const THEMES = {
  system: { label: "Ikuti sistem" },
  light: { label: "Kaca terang", dark: false, glass: "#FFFFFF", grad: ["#F3ECFF", "#FFF1EA"] },
  dark: { label: "Kaca gelap", dark: true, glass: "#1D1933", grad: ["#1D1933", "#30264F"] },
  sakura: { label: "Sakura", dark: false, glass: "#FFD6E2", grad: ["#FFD3E0", "#FFF1F4"], accent: "#C93F68" },
  night: { label: "Malam", dark: true, glass: "#231A4F", grad: ["#17123A", "#3B2B6E"], accent: "#FFD27A" },
};

const ROTATE = [[15, "15 menit"], [30, "30 menit"], [60, "1 jam"], [180, "3 jam"], [720, "12 jam"], [1440, "Harian"]];
const LANGS = [["id", "Indonesia"], ["en", "English"], ["both", "Keduanya"]];

/* ---------------- warna ---------------- */

const TONES_L = ["#3D7FE0", "#1E9C6E", "#C8820E", "#E04F69", "#8F89A8"];
const TONES_D = ["#8AB8FF", "#5FD3A5", "#F0B84A", "#FF8FA3", "#B4AECB"];

function spec(dark, accent) {
  return dark
    ? { ink: "#F7F4FF", ink2: "#D4CEF0", ink3: "#A9A2C9", chip: ["#FFFFFF", 0.16], accent: accent || "#FFB3C6", tones: TONES_D }
    : { ink: "#2F2A45", ink2: "#575170", ink3: "#857F9E", chip: ["#2F2A45", 0.09], accent: accent || "#D9577A", tones: TONES_L };
}

/** Palet. dark: true/false/null (null = ikuti mode gelap iPhone). */
function palette(themeKey, forceDark) {
  const t = THEMES[themeKey] || THEMES.system;
  const c = (h, a = 1) => new Color(h, a);
  if (themeKey === "system" && forceDark == null) {
    const L = spec(false), D = spec(true);
    const dyn = (l, d) => Color.dynamic(Array.isArray(l) ? c(...l) : c(l), Array.isArray(d) ? c(...d) : c(d));
    return {
      ink: dyn(L.ink, D.ink), ink2: dyn(L.ink2, D.ink2), ink3: dyn(L.ink3, D.ink3),
      chip: dyn(L.chip, D.chip), accent: dyn(L.accent, D.accent),
      tones: L.tones.map((x, i) => dyn(x, D.tones[i])),
      bubble: c("#FFFFFF", 0.96), bubbleInk: c("#2F2A45"),
    };
  }
  const dark = themeKey === "system" ? forceDark : t.dark;
  const S = spec(dark, t.accent);
  return {
    ink: c(S.ink), ink2: c(S.ink2), ink3: c(S.ink3), chip: c(...S.chip), accent: c(S.accent),
    tones: S.tones.map(x => c(x)), bubble: c("#FFFFFF", 0.96), bubbleInk: c("#2F2A45"),
  };
}

function gradientFor(themeKey) {
  const g = new LinearGradient();
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(1, 1);
  if (themeKey === "system") {
    g.colors = [
      Color.dynamic(new Color(THEMES.light.grad[0]), new Color(THEMES.dark.grad[0])),
      Color.dynamic(new Color(THEMES.light.grad[1]), new Color(THEMES.dark.grad[1])),
    ];
  } else {
    const t = THEMES[themeKey];
    g.colors = t.grad.map(h => new Color(h));
  }
  g.locations = [0, 1];
  return g;
}

/* ---------------- data & gambar ---------------- */

async function fetchTo(name, force) {
  const f = P(name);
  const fresh = fm.fileExists(f) && Date.now() - fm.modificationDate(f).getTime() < 7 * 864e5;
  if (fresh && !force) return true;
  try {
    const req = new Request(BASE + name);
    req.timeoutInterval = 20;
    const data = await req.load();
    if (req.response && req.response.statusCode >= 400) throw new Error("HTTP " + req.response.statusCode);
    if (name.endsWith(".json")) JSON.parse(data.toRawString());   // pastikan utuh sebelum menimpa
    fm.write(f, data);
    return true;
  } catch (e) {
    return fm.fileExists(f);   // pakai salinan lama kalau ada
  }
}

async function loadData(force = false) {
  const ok = await fetchTo("xiaobu.json", force);
  if (!ok) throw new Error("Data kosakata belum terunduh. Sambungkan internet lalu jalankan script ini sekali di app Scriptable.");
  const raw = JSON.parse(fm.readString(P("xiaobu.json")));
  return {
    levels: raw.levels.map(a => ({ name: a[0], en: a[1], cefr: a[2], nick: a[3], emoji: a[4] })),
    cats: raw.cats.map(a => ({ key: a[0], id: a[1], en: a[2], emoji: a[3] })),
    words: raw.words.map((a, i) => ({ i, hz: a[0], syl: a[1].split(" ").filter(Boolean), tones: a[2], id: a[3], en: a[4], lv: a[5], cat: a[6] })),
    chars: raw.chars,
  };
}

async function loadMascots(force = false) {
  for (const m of MOODS) await fetchTo(`hacimi_${m}.png`, force);
}

function mascotImage(mood) {
  const f = P(`hacimi_${mood}.png`);
  return fm.fileExists(f) ? Image.fromFile(f) : null;
}

/* ---------------- pemilihan kata ---------------- */

const wkey = w => w.hz + "|" + w.syl.join("");
const toneOf = (w, i) => { const t = parseInt(w.tones[i], 10); return t >= 1 && t <= 5 ? t : 5; };
const chars = w => Array.from(w.hz);

function hash(n) {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}
function strHash(s) { let h = 7; for (const ch of s) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0; return h; }

function pool(D, s) {
  const inLv = D.words.filter(w => s.levels.includes(w.lv));
  const fresh = inLv.filter(w => !s.known.includes(wkey(w)));
  return fresh.length ? fresh : (inLv.length ? inLv : D.words);
}

function slotInfo(s) {
  const ms = Math.max(15, s.rotate || 60) * 60000;
  const local = Date.now() - new Date().getTimezoneOffset() * 60000;   // ganti hari tepat tengah malam waktu lokal
  const slot = Math.floor(local / ms);
  return { slot, next: new Date((slot + 1) * ms + new Date().getTimezoneOffset() * 60000) };
}

/** Kata untuk widget sekarang. salt membedakan beberapa widget di layar yang sama. */
function currentWord(D, s, salt = 0) {
  const { slot } = slotInfo(s);
  const st = loadState();
  if (st.override && st.override.slot === slot && salt === 0) {
    const w = D.words[st.override.i];
    if (w && !s.known.includes(wkey(w))) return w;
  }
  const p = pool(D, s);
  return p[hash(slot * 7919 + salt) % p.length];
}

function meaningMain(w, s) { return s.lang === "en" ? w.en : w.id; }
function meaningOther(w, s) { return s.lang === "en" ? w.id : w.en; }

/* ---------------- Hacimi ---------------- */

const POKE_LINES = ["加油！ Semangat!", "Hehe, geli!", "Satu kata lagi, yuk?", "Kamu sudah hebat hari ini!", "我們一起加油！ Kita berjuang bareng!", "Minum air dulu, lalu lanjut belajar!"];
const POINT_LINES = ["Kata ini, nih! 👉", "Coba ucapkan: %s", "Ketuk hanzinya buat dengar suaranya!", "Yuk hafalkan yang ini!", "小步小步 — selangkah demi selangkah!", "Ketuk aku kalau mau semangat!"];

function pose(w, s) {
  const h = new Date().getHours();
  if (h >= 23 || h < 5) return { mood: "sleepy", line: "Sudah malam… satu kata lagi, lalu tidur ya 💤" };
  if (s.flashcard) return { mood: "think", line: "Hayo, artinya apa? Ketuk aku!" };
  const line = POINT_LINES[w.i % POINT_LINES.length];
  return { mood: "point", line: line.replace("%s", w.syl.join(" ")) };
}

/* ---------------- latar transparan ---------------- */

// Posisi widget di layar (piksel), per tinggi screenshot. Sumber: tabel komunitas Scriptable.
const PHONES = {
  2778: { model: "iPhone 12/13 Pro Max, 14 Plus", small: 510, medium: 1092, large: 1146, left: 96, right: 678, top: 246, middle: 882, bottom: 1518 },
  2532: { model: "iPhone 12/12 Pro, 13/13 Pro, 14", small: 474, medium: 1014, large: 1062, left: 78, right: 618, top: 231, middle: 819, bottom: 1407 },
  2340: { model: "iPhone 12/13 mini", small: 436, medium: 936, large: 980, left: 72, right: 570, top: 212, middle: 756, bottom: 1300 },
  2556: { model: "iPhone 14 Pro, 15, 15 Pro, 16", small: 474, medium: 1014, large: 1062, left: 82, right: 622, top: 270, middle: 858, bottom: 1446 },
  2796: { model: "iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus", small: 510, medium: 1092, large: 1146, left: 99, right: 681, top: 282, middle: 918, bottom: 1554 },
};

function positionKey(family, param) {
  const p = (param || "").toLowerCase();
  const row = p.includes("bawah") ? "bawah" : p.includes("tengah") ? "tengah" : p.includes("atas") ? "atas" : null;
  if (!row) return null;
  if (family === "small") return (p.includes("kanan") ? "kanan" : "kiri") + "-" + row;
  if (family === "large") return row === "atas" ? "atas" : "bawah";
  return row;
}

function glassBackground(family, param, s) {
  const key = positionKey(family, param);
  if (!key) return null;
  const f = P(`bg_${family}_${key}.jpg`);
  if (!fm.fileExists(f)) return null;
  const img = Image.fromFile(f);
  const a = Math.max(0, Math.min(100, s.opacity)) / 100;
  if (a === 0) return img;
  const t = THEMES[s.theme] && THEMES[s.theme].glass ? THEMES[s.theme] : (Device.isUsingDarkAppearance() ? THEMES.dark : THEMES.light);
  const dc = new DrawContext();
  dc.respectScreenScale = false;
  dc.size = img.size;
  dc.drawImageAtPoint(img, new Point(0, 0));
  dc.setFillColor(new Color(t.glass, a));
  dc.fillRect(new Rect(0, 0, img.size.width, img.size.height));
  return dc.getImage();
}

async function setupTransparent() {
  const intro = new Alert();
  intro.title = "Latar transparan";
  intro.message = "1. Tekan lama layar utama sampai ikon bergoyang.\n2. Geser ke halaman paling kanan yang kosong.\n3. Ambil screenshot.\n\nLalu kembali ke sini dan pilih screenshot itu.";
  intro.addAction("Pilih screenshot");
  intro.addCancelAction("Batal");
  if (await intro.presentAlert() === -1) return;

  const img = await Photos.fromLibrary();
  const ph = PHONES[Math.round(img.size.height)];
  if (!ph) {
    const a = new Alert();
    a.title = "Ukuran layar belum dikenali";
    a.message = `Tinggi screenshot ${Math.round(img.size.height)} px belum ada di tabel. Pastikan itu screenshot layar utama (bukan foto lain). Widget tetap bisa dipakai dengan tema warna biasa.`;
    a.addAction("OK");
    await a.present();
    return;
  }
  const crop = (w, h, x, y, name) => {
    const dc = new DrawContext();
    dc.respectScreenScale = false;
    dc.size = new Size(w, h);
    dc.drawImageAtPoint(img, new Point(-x, -y));
    fm.writeImage(P(name), dc.getImage());
  };
  for (const [col, x] of [["kiri", ph.left], ["kanan", ph.right]])
    for (const [row, y] of [["atas", ph.top], ["tengah", ph.middle], ["bawah", ph.bottom]])
      crop(ph.small, ph.small, x, y, `bg_small_${col}-${row}.jpg`);
  for (const [row, y] of [["atas", ph.top], ["tengah", ph.middle], ["bawah", ph.bottom]])
    crop(ph.medium, ph.small, ph.left, y, `bg_medium_${row}.jpg`);
  crop(ph.medium, ph.large, ph.left, ph.top, "bg_large_atas.jpg");
  crop(ph.medium, ph.large, ph.left, ph.middle, "bg_large_bawah.jpg");

  const done = new Alert();
  done.title = "Latar transparan siap ✨";
  done.message = `Terdeteksi: ${ph.model}.\n\nSekarang tekan lama widget → Edit Widget → isi "Parameter" dengan posisinya:\n\n• Kecil: kiri atas, kanan atas, kiri tengah, kanan tengah, kiri bawah, kanan bawah\n• Sedang: atas, tengah, bawah\n• Besar: atas, bawah\n\nKalau wallpaper diganti, ulangi langkah ini.`;
  done.addAction("Siap!");
  await done.present();
}

/* ---------------- tampilan widget ---------------- */

function runURL(params) {
  const q = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  return `scriptable:///run/${encodeURIComponent(Script.name())}?${q}`;
}

function addText(stack, text, font, color, opts = {}) {
  const t = stack.addText(text);
  t.font = font;
  t.textColor = color;
  if (opts.lines) t.lineLimit = opts.lines;
  if (opts.scale) t.minimumScaleFactor = opts.scale;
  if (opts.opacity) t.textOpacity = opts.opacity;
  if (opts.center) t.centerAlignText();
  return t;
}

function addChip(stack, text, pal, size = 10) {
  const c = stack.addStack();
  c.backgroundColor = pal.chip;
  c.cornerRadius = 8;
  c.setPadding(2, 7, 2, 7);
  addText(c, text, Font.semiboldSystemFont(size), pal.ink2, { lines: 1 });
  return c;
}

function addPinyin(stack, w, pal, size) {
  const row = stack.addStack();
  row.layoutHorizontally();
  row.spacing = Math.round(size * 0.28);
  w.syl.forEach((s, i) => {
    addText(row, s, Font.boldRoundedSystemFont(size), pal.tones[toneOf(w, i) - 1], { lines: 1, scale: 0.6 });
  });
  return row;
}

function addMeaning(stack, w, s, pal, size, lines) {
  if (s.flashcard) {
    const c = stack.addStack();
    c.backgroundColor = pal.chip;
    c.cornerRadius = 10;
    c.setPadding(3, 8, 3, 8);
    addText(c, "👁 Ketuk untuk lihat arti", Font.mediumSystemFont(Math.max(10, size - 3)), pal.ink2, { lines: 1 });
    return;
  }
  addText(stack, meaningMain(w, s), Font.mediumSystemFont(size), pal.ink2, { lines, scale: 0.75 });
  if (s.lang === "both" && w.en && w.en !== w.id && lines > 1) addText(stack, w.en, Font.systemFont(size - 3), pal.ink3, { lines: 1, scale: 0.8 });
}

function hanziFont(size) { return new Font("PingFangTC-Semibold", size); }

function addMascot(stack, pz, pal, size, withBubble, bubbleLines) {
  const col = stack.addStack();
  col.layoutVertically();
  col.size = new Size(size, 0);
  if (withBubble && pz.line) {
    const b = col.addStack();
    b.backgroundColor = pal.bubble;
    b.cornerRadius = 12;
    b.setPadding(4, 7, 4, 7);
    addText(b, pz.line, Font.mediumSystemFont(10), pal.bubbleInk, { lines: bubbleLines || 3, scale: 0.8 });
    col.addSpacer(2);
  } else {
    col.addSpacer();
  }
  const img = mascotImage(pz.mood);
  if (img) {
    const im = col.addImage(img);
    im.imageSize = new Size(size, size);
    im.url = runURL({ action: "detail", poke: 1 });
  }
  return col;
}

function buildWidget(D, s, family, param) {
  const salt = param ? strHash(param) : 0;
  const w = currentWord(D, s, salt);
  const lv = D.levels[w.lv];
  const cat = D.cats[w.cat];
  const pz = pose(w, s);
  const widget = new ListWidget();
  widget.url = runURL({ action: "detail", i: w.i });
  widget.refreshAfterDate = slotInfo(s).next;

  // Layar kunci
  if (family.startsWith("accessory")) {
    const white = Color.white();
    if (family === "accessoryInline") {
      addText(widget, `${w.hz} ${w.syl.join(" ")} · ${meaningMain(w, s)}`, Font.systemFont(12), white, { lines: 1 });
    } else if (family === "accessoryCircular") {
      widget.addAccessoryWidgetBackground = true;
      const st = widget.addStack();
      st.layoutVertically();
      st.centerAlignContent();
      addText(st, w.hz, hanziFont(24), white, { lines: 1, scale: 0.4, center: true });
    } else {
      const top = widget.addStack();
      top.centerAlignContent();
      addText(top, w.hz, hanziFont(22), white, { lines: 1, scale: 0.5 });
      top.addSpacer(6);
      addText(top, w.syl.join(" "), Font.semiboldSystemFont(13), white, { lines: 1, scale: 0.6, opacity: 0.85 });
      addText(widget, s.flashcard ? "Ketuk untuk lihat arti" : meaningMain(w, s), Font.systemFont(13), white, { lines: 2, scale: 0.8, opacity: 0.9 });
    }
    return widget;
  }

  // Layar utama
  const bg = glassBackground(family, param, s);
  const transparent = !!bg;
  if (bg) widget.backgroundImage = bg;
  else widget.backgroundGradient = gradientFor(s.theme);
  const pal = transparent && s.theme === "system" ? palette("system", Device.isUsingDarkAppearance()) : palette(s.theme);
  const n = chars(w).length;

  if (family === "small") {
    widget.setPadding(12, 13, 12, 12);
    const top = widget.addStack();
    top.centerAlignContent();
    addChip(top, `${lv.emoji} ${lv.en}`, pal, 9);
    top.addSpacer();
    if (s.mascot) {
      const img = mascotImage(pz.mood);
      if (img) { const im = top.addImage(img); im.imageSize = new Size(40, 40); }
    }
    widget.addSpacer();
    addText(widget, w.hz, hanziFont(n <= 2 ? 44 : n === 3 ? 34 : 28), pal.ink, { lines: 1, scale: 0.4 });
    addPinyin(widget, w, pal, 13);
    widget.addSpacer(2);
    addMeaning(widget, w, s, pal, 13, 2);
    return widget;
  }

  if (family === "medium") {
    widget.setPadding(12, 14, 8, 6);
    const row = widget.addStack();
    row.layoutHorizontally();
    const left = row.addStack();
    left.layoutVertically();
    const head = left.addStack();
    head.centerAlignContent();
    addChip(head, `${lv.emoji} ${lv.en}`, pal);
    head.addSpacer(6);
    addText(head, "小步", hanziFont(12), pal.accent);
    left.addSpacer();
    addText(left, w.hz, hanziFont(n <= 2 ? 52 : n === 3 ? 42 : 34), pal.ink, { lines: 1, scale: 0.4 });
    addPinyin(left, w, pal, 15);
    left.addSpacer(2);
    addMeaning(left, w, s, pal, 14, 2);
    left.addSpacer();
    row.addSpacer();
    if (s.mascot) addMascot(row, pz, pal, 88, true, 2);
    return widget;
  }

  // large (dan extraLarge di iPad)
  widget.setPadding(16, 16, 14, 10);
  const head = widget.addStack();
  head.centerAlignContent();
  addChip(head, `${lv.emoji} ${lv.en} · ${lv.cefr}`, pal, 11);
  if (cat) { head.addSpacer(6); addChip(head, `${cat.emoji} ${s.lang === "en" ? cat.en : cat.id}`, pal, 11); }
  head.addSpacer();
  addText(head, "小步", hanziFont(15), pal.accent);
  head.addSpacer(6);
  widget.addSpacer();

  const mid = widget.addStack();
  mid.layoutHorizontally();
  const left = mid.addStack();
  left.layoutVertically();
  addText(left, w.hz, hanziFont(n <= 2 ? 78 : n === 3 ? 60 : 46), pal.ink, { lines: 1, scale: 0.4 });
  addPinyin(left, w, pal, 19);
  left.addSpacer(4);
  addMeaning(left, w, s, pal, 17, 2);
  if (!s.flashcard && s.lang !== "both") {
    const other = meaningOther(w, s);
    if (other && other !== meaningMain(w, s)) addText(left, other, Font.systemFont(13), pal.ink3, { lines: 1, scale: 0.8 });
  }
  mid.addSpacer();
  if (s.mascot) addMascot(mid, pz, pal, 110, true, 4);

  const hints = s.charHints && !s.flashcard ? Array.from(new Set(chars(w))).filter(c => D.chars[c]).slice(0, 3) : [];
  if (hints.length) {
    widget.addSpacer(10);
    for (const c of hints) {
      const [m, story] = D.chars[c];
      const r = widget.addStack();
      r.centerAlignContent();
      const box = r.addStack();
      box.size = new Size(28, 28);
      box.cornerRadius = 9;
      box.backgroundColor = pal.chip;
      box.centerAlignContent();
      addText(box, c, hanziFont(16), pal.ink, { lines: 1 });
      r.addSpacer(8);
      addText(r, story ? `${m} — ${story}` : m, Font.systemFont(11), pal.ink2, { lines: 2, scale: 0.85 });
      r.addSpacer();
      widget.addSpacer(5);
    }
  }
  widget.addSpacer();
  return widget;
}

function errorWidget(msg) {
  const w = new ListWidget();
  w.backgroundGradient = gradientFor("system");
  const pal = palette("system");
  addText(w, "小步 Xiaobu", hanziFont(16), pal.accent);
  w.addSpacer(6);
  addText(w, msg, Font.systemFont(12), pal.ink2, { lines: 6 });
  return w;
}

/* ---------------- kartu detail (di dalam app) ---------------- */

function b64(path) { return fm.fileExists(path) ? Data.fromFile(path).toBase64String() : ""; }

function detailHTML(D, s, w, poke) {
  const dark = Device.isUsingDarkAppearance();
  const tones = dark ? TONES_D : TONES_L;
  const esc = t => String(t || "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const pin = w.syl.map((x, i) => `<span style="color:${tones[toneOf(w, i) - 1]}">${esc(x)}</span>`).join(" ");
  const lv = D.levels[w.lv], cat = D.cats[w.cat];
  const known = s.known.includes(wkey(w));
  const mood = poke ? ["joy", "wave", "wow"][Math.floor(Math.random() * 3)] : known ? "joy" : "wave";
  const bubble = poke ? POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)] : "Dengarkan, lalu tirukan, ya!";
  const hints = Array.from(new Set(chars(w))).filter(c => D.chars[c]).map(c =>
    `<div class="hint"><b>${esc(c)}</b><div><strong>${esc(D.chars[c][0])}</strong>${D.chars[c][1] ? `<p>${esc(D.chars[c][1])}</p>` : ""}</div></div>`).join("");
  const n = chars(w).length;
  const hz = n <= 2 ? 88 : n === 3 ? 70 : n === 4 ? 56 : 44;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>
:root{--ink:#2F2A45;--ink2:#6C6688;--card:rgba(255,255,255,.72);--pink:#D9577A;--pinkS:#FFD9E2;--bg1:#F3ECFF;--bg2:#FFF1EA;--chip:rgba(47,42,69,.08)}
@media (prefers-color-scheme:dark){:root{--ink:#F1EDFF;--ink2:#BDB5DE;--card:rgba(255,255,255,.07);--pink:#FFB3C6;--pinkS:#6A3A4C;--bg1:#1D1933;--bg2:#2F2142;--chip:rgba(255,255,255,.1)}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100vh;font-family:-apple-system,system-ui,sans-serif;color:var(--ink);background:linear-gradient(160deg,var(--bg1),var(--bg2));padding:24px 18px 40px;display:flex;flex-direction:column;align-items:center}
.top{display:flex;align-items:flex-end;gap:6px;margin-bottom:-8px}
.top img{width:120px;height:120px}
.bubble{background:#fff;color:#2F2A45;border-radius:16px;padding:8px 12px;font-size:14px;font-weight:600;margin-bottom:70px;max-width:180px;box-shadow:0 6px 20px -10px rgba(76,60,140,.5)}
.card{width:100%;max-width:440px;background:var(--card);border-radius:30px;padding:26px 20px 20px;text-align:center;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
.hz{font-family:"PingFang TC",serif;font-weight:700;font-size:${hz}px;line-height:1.1;margin:0}
.py{font-size:26px;font-weight:800;margin:6px 0 10px}
.m1{font-size:21px;font-weight:650}.m2{color:var(--ink2);font-size:15px;margin-top:4px}
.pills{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:14px 0 4px}
.pill{background:var(--chip);border-radius:99px;padding:4px 11px;font-size:12px;color:var(--ink2);font-weight:600}
.hints{text-align:left;margin-top:16px;background:var(--chip);border-radius:20px;padding:14px;display:grid;gap:12px}
.hints h3{margin:0;font-size:13px;color:var(--pink)}
.hint{display:flex;gap:12px;align-items:flex-start}
.hint b{flex:none;width:42px;height:42px;border-radius:13px;background:var(--pinkS);display:grid;place-items:center;font-size:23px;font-family:"PingFang TC",serif}
.hint strong{font-size:15px}.hint p{margin:2px 0 0;font-size:13px;color:var(--ink2);line-height:1.4}
.btns{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
button{border:0;border-radius:16px;padding:14px 10px;font-size:16px;font-weight:700;font-family:inherit}
.speak{background:var(--pinkS);color:var(--ink)}.known{background:var(--pink);color:#fff}.known.on{background:var(--chip);color:var(--ink)}
.wide{grid-column:1/-1;background:var(--chip);color:var(--ink)}
.link{margin-top:12px;color:var(--pink);font-weight:700;font-size:15px;background:none}
.note{font-size:12px;color:var(--ink2);margin-top:10px;min-height:16px}
</style></head><body>
<div class="top"><div class="bubble">${esc(bubble)}</div><img src="data:image/png;base64,${b64(P(`hacimi_${mood}.png`))}" alt="Hacimi"></div>
<div class="card">
  <p class="hz" onclick="say()">${esc(w.hz)}</p>
  <div class="py">${pin}</div>
  <div class="m1">${esc(w.id)}</div>
  ${w.en && w.en !== w.id ? `<div class="m2">${esc(w.en)}</div>` : ""}
  <div class="pills">${lv ? `<span class="pill">${lv.emoji} ${esc(lv.en)} · ${esc(lv.cefr)}</span>` : ""}${cat ? `<span class="pill">${cat.emoji} ${esc(cat.id)}</span>` : ""}</div>
  ${hints ? `<div class="hints"><h3>Arti per huruf</h3>${hints}</div>` : ""}
  <div class="btns">
    <button class="speak" onclick="say()">🔊 Dengar</button>
    <button class="known ${known ? "on" : ""}" onclick="go('known')">${known ? "↺ Batal hafal" : "✓ Sudah hafal"}</button>
    <button class="wide" onclick="go('next')">🎲 Kata lain</button>
  </div>
  <div class="note" id="note"></div>
  <button class="link" onclick="go('xiaobu')">Buka Xiaobu Kelas →</button>
</div>
<script>
function go(a){location.href='xiaobu://'+a}
function say(){
  try{
    const u=new SpeechSynthesisUtterance(${JSON.stringify(w.hz)});
    const vs=speechSynthesis.getVoices();
    const v=vs.find(x=>/zh[-_]TW/i.test(x.lang))||vs.find(x=>/zh/i.test(x.lang));
    if(v)u.voice=v;u.lang=v?v.lang:'zh-TW';u.rate=.85;
    speechSynthesis.cancel();speechSynthesis.speak(u);
  }catch(e){document.getElementById('note').textContent='Suara tidak tersedia di perangkat ini.'}
}
setTimeout(say,350);
</script></body></html>`;
}

async function showDetail(D, s, w, poke) {
  const wv = new WebView();
  let cur = w;
  const render = (pk) => wv.loadHTML(detailHTML(D, loadSettings(), cur, pk));
  wv.shouldAllowRequest = req => {
    const url = req.url || "";
    if (!url.startsWith("xiaobu://")) return true;
    const act = url.slice("xiaobu://".length);
    const st = loadSettings();
    if (act === "known") {
      const k = wkey(cur);
      st.known = st.known.includes(k) ? st.known.filter(x => x !== k) : st.known.concat([k]);
      saveSettings(st);
      render(false);
    } else if (act === "next") {
      const p = pool(D, st);
      let nw = cur;
      if (p.length > 1) while (nw.i === cur.i) nw = p[Math.floor(Math.random() * p.length)];
      cur = nw;
      saveState(Object.assign(loadState(), { override: { i: cur.i, slot: slotInfo(st).slot } }));
      render(false);
    } else if (act === "xiaobu") {
      Safari.open(XIAOBU_URL);
    }
    return false;
  };
  await render(poke);
  await wv.present(false);
}

/* ---------------- menu pengaturan ---------------- */

async function choose(title, message, options, cancel = "Kembali") {
  const a = new Alert();
  a.title = title;
  if (message) a.message = message;
  options.forEach(o => a.addAction(o));
  a.addCancelAction(cancel);
  return a.presentSheet();
}

async function menuLevels(D, s) {
  for (;;) {
    const opts = D.levels.map((L, i) => {
      const n = D.words.filter(w => w.lv === i).length;
      return n ? { i, label: `${s.levels.includes(i) ? "✅" : "⬜️"} ${L.emoji} ${L.en} · ${L.cefr} (${n} kata)` } : null;
    }).filter(Boolean);
    const k = await choose("Level kosakata", "Ketuk untuk memilih atau membatalkan.", opts.map(o => o.label), "Selesai");
    if (k < 0) break;
    const i = opts[k].i;
    const next = s.levels.includes(i) ? s.levels.filter(x => x !== i) : s.levels.concat([i]).sort();
    if (next.length) s.levels = next;
    saveSettings(s);
  }
}

async function mainMenu(D) {
  for (;;) {
    const s = loadSettings();
    const items = [
      ["📖  Lihat kata sekarang", async () => showDetail(D, s, currentWord(D, s), false)],
      [`🎨  Tema: ${THEMES[s.theme].label}`, async () => {
        const keys = Object.keys(THEMES);
        const k = await choose("Tema widget", "Kaca terang/Sakura → tulisan gelap. Kaca gelap/Malam → tulisan putih.", keys.map(x => (x === s.theme ? "✓ " : "") + THEMES[x].label));
        if (k >= 0) { s.theme = keys[k]; saveSettings(s); }
      }],
      [`🪟  Kepekatan kaca: ${s.opacity}%`, async () => {
        const vals = [0, 15, 25, 35, 50, 70];
        const k = await choose("Kepekatan kaca", "Hanya berlaku kalau latar transparan aktif. 0% = transparan penuh.", vals.map(v => (v === s.opacity ? "✓ " : "") + v + "%"));
        if (k >= 0) { s.opacity = vals[k]; saveSettings(s); }
      }],
      ["🖼  Atur latar transparan", setupTransparent],
      ["📚  Level kosakata", async () => menuLevels(D, s)],
      [`🌐  Bahasa arti: ${LANGS.find(l => l[0] === s.lang)[1]}`, async () => {
        const k = await choose("Bahasa arti", null, LANGS.map(l => (l[0] === s.lang ? "✓ " : "") + l[1]));
        if (k >= 0) { s.lang = LANGS[k][0]; saveSettings(s); }
      }],
      [`🧠  Mode tebak arti: ${s.flashcard ? "AKTIF" : "mati"}`, async () => { s.flashcard = !s.flashcard; saveSettings(s); }],
      [`⏱  Ganti kata tiap: ${(ROTATE.find(r => r[0] === s.rotate) || [0, s.rotate + " menit"])[1]}`, async () => {
        const k = await choose("Ganti kata tiap", "iPhone yang menentukan waktu pasti pembaruan widget, jadi bisa sedikit terlambat.", ROTATE.map(r => (r[0] === s.rotate ? "✓ " : "") + r[1]));
        if (k >= 0) { s.rotate = ROTATE[k][0]; saveSettings(s); }
      }],
      [`🐱  Hacimi: ${s.mascot ? "tampil" : "sembunyi"}`, async () => { s.mascot = !s.mascot; saveSettings(s); }],
      [`🀄  Arti per huruf (ukuran besar): ${s.charHints ? "tampil" : "sembunyi"}`, async () => { s.charHints = !s.charHints; saveSettings(s); }],
      [`✅  Sudah hafal: ${s.known.length} kata`, async () => {
        if (!s.known.length) return;
        const k = await choose("Kata yang sudah hafal", `${s.known.length} kata tidak muncul di widget.`, ["Reset (tampilkan lagi semua)"]);
        if (k === 0) { s.known = []; saveSettings(s); }
      }],
      ["👀  Pratinjau widget", async () => {
        const k = await choose("Pratinjau", null, ["Kecil", "Sedang", "Besar"]);
        const fam = ["small", "medium", "large"][k];
        if (!fam) return;
        const w = buildWidget(D, s, fam, "");
        if (fam === "small") await w.presentSmall(); else if (fam === "medium") await w.presentMedium(); else await w.presentLarge();
      }],
      ["🔄  Perbarui data, gambar & script", async () => {
        await loadData(true); await loadMascots(true);
        let msg = "Data kosakata dan gambar Hacimi sudah yang terbaru.";
        try {
          const code = await new Request(SCRIPT_URL).loadString();
          if (code.includes("Xiaobu Widget") && code.length > 5000) { fm.writeString(module.filename, code); msg += "\nScript juga diperbarui — tutup lalu buka lagi."; }
        } catch (e) { }
        const a = new Alert(); a.title = "Beres!"; a.message = msg; a.addAction("OK"); await a.present();
      }],
    ];
    const k = await choose(`Xiaobu Widget ${VERSION} 小步`, `${D.words.length} kata · ditemani Hacimi`, items.map(x => x[0]), "Tutup");
    if (k < 0) return;
    await items[k][1]();
  }
}

/* ---------------- pembaruan otomatis ---------------- */

/** Cek script versi baru paling banyak 2x sehari. Mengembalikan versi baru kalau berhasil diperbarui. */
async function autoUpdate() {
  try {
    const st = loadState();
    if (st.checkedAt && Date.now() - st.checkedAt < 12 * 3600e3) return null;
    saveState(Object.assign(st, { checkedAt: Date.now() }));
    const req = new Request(SCRIPT_URL);
    req.timeoutInterval = 10;
    const code = await req.loadString();
    const m = code && code.match(/const VERSION = "([^"]+)"/);
    if (!m || m[1] === VERSION || !code.includes("Xiaobu Widget") || code.length < 5000) return null;
    const own = FileManager.iCloud && module.filename.includes("Documents/iCloud~") ? FileManager.iCloud() : FileManager.local();
    own.writeString(module.filename, code);
    return m[1];
  } catch (e) {
    return null;
  }
}

/* ---------------- jalankan ---------------- */

async function main() {
  const updated = await autoUpdate();   // berlaku mulai pembaruan widget berikutnya
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    let widget;
    try {
      const D = await loadData();
      await loadMascots();   // widget bisa jalan walau script belum pernah dibuka di app
      widget = buildWidget(D, loadSettings(), config.widgetFamily || "medium", args.widgetParameter || "");
    } catch (e) {
      widget = errorWidget(e.message || String(e));
    }
    Script.setWidget(widget);
    return;
  }

  if (updated) {
    const u = new Alert();
    u.title = "Xiaobu Widget diperbarui ✨";
    u.message = `Versi ${updated} sudah terpasang. Tutup script ini lalu buka lagi supaya versi baru dipakai.`;
    u.addAction("OK");
    await u.present();
  }
  const firstRun = !fm.fileExists(P("settings.json"));
  const D = await loadData();
  await loadMascots();
  if (firstRun) {
    saveSettings(loadSettings());
    const a = new Alert();
    a.title = "Siap! 🎉 Tinggal pasang widget";
    a.message = "1. Keluar ke layar utama, tekan lama di area kosong.\n2. Ketuk ＋ (kiri atas) → cari Scriptable.\n3. Pilih ukuran (sedang paling pas) → Tambah Widget.\n4. Tekan lama widget → Edit Widget → Script → pilih \"Xiaobu Widget\".\n\nSelesai! Menu pengaturan ada di script ini kalau mau ganti level, tema, dll.";
    a.addAction("Oke, siap!");
    await a.present();
  }
  const q = args.queryParameters || {};
  if (q.action === "detail") {
    const s = loadSettings();
    const w = D.words[parseInt(q.i, 10)] || currentWord(D, s);
    await showDetail(D, s, w, q.poke === "1");
    return;
  }
  await mainMenu(D);
}

await main();
Script.complete();
