# 🐱 Pasang Widget Xiaobu di iPhone

Kosakata Mandarin di layar utama, ditemani Hacimi. Butuh ±1 menit.

## 1️⃣ Pasang app Scriptable (gratis)

👉 [Buka Scriptable di App Store](https://apps.apple.com/app/id1405459188)

Kalau link tidak terbuka, cari **Scriptable** di App Store (ikonnya hitam dengan tulisan putih).

## 2️⃣ Salin kode ini

Ketuk ikon **salin** (📋) di pojok kanan kotak di bawah:

```js
const code = await new Request("https://github.com/Pae17shsss/GitHub/releases/latest/download/Xiaobu-Widget.js").loadString();
const fm = module.filename.includes("Documents/iCloud~") ? FileManager.iCloud() : FileManager.local();
fm.writeString(fm.joinPath(fm.documentsDirectory(), "Xiaobu Widget.js"), code);
Safari.open("scriptable:///run/" + encodeURIComponent("Xiaobu Widget"));
```

## 3️⃣ Tempel & jalankan

Buka **Scriptable** → ketuk **＋** (kanan atas) → tekan lama → **Tempel** → ketuk **▶︎** (kanan bawah).

Tunggu sebentar. Kosakata & Hacimi terunduh otomatis, lalu muncul petunjuk terakhir.

## 4️⃣ Pasang widget

1. Ke layar utama → tekan lama area kosong → ketuk **＋** (kiri atas).
2. Cari **Scriptable** → pilih ukuran (**sedang** paling pas) → **Tambah Widget**.
3. Tekan lama widget → **Edit Widget** → **Script** → pilih **Xiaobu Widget**.

**Selesai! 🎉**

---

💡 **Tips**

- Ketuk widget → kartu detail dengan suara, arti per huruf, dan tombol *Sudah hafal*.
- Suara tidak keluar? **Pengaturan → Aksesibilitas → Konten Lisan → Suara** → unduh **Mandarin (Taiwan)**.
- Ganti level, tema, atau buat latar transparan: buka script **Xiaobu Widget** di Scriptable → ▶︎.
