# Xiaobu Widget 小步

Widget Android untuk layar utama yang menampilkan kosakata Mandarin dari app **Xiaobu Kelas**,
ditemani maskot **Hacimi**.

- Data kosakata diambil dari repo [`mawuA2gais`](https://github.com/Pae17shsss/mawuA2gais)
  (`data.js`) oleh `tools/export-data.mjs` setiap kali APK dibangun.
- Gambar Hacimi dirender dari SVG maskot di Xiaobu, ditambah pose "menunjuk".
- APK dibangun otomatis oleh GitHub Actions (`.github/workflows/xiaobu-widget.yml`)
  dan diterbitkan di halaman **Releases** repo ini.

## Memasang di HP

1. Buka halaman Releases repo ini di browser HP, unduh `Xiaobu-Widget-x.y.z.apk`.
2. Buka file-nya. Kalau diminta, izinkan browser memasang aplikasi dari sumber ini.
3. Buka app **Xiaobu Widget**, atur tampilan, lalu ketuk **Tambahkan widget ke layar utama**.

## Memasang di iPhone (iOS 16 ke atas, iPhone 12 dan yang lebih baru)

Versi iPhone memakai app gratis **Scriptable** (App Store), karena iPhone tidak bisa memasang aplikasi dari luar App Store.

Petunjuk singkat untuk dikirim ke pengguna iPhone: [`ios/PASANG.md`](ios/PASANG.md).

Juga bisa dipasang di **layar kunci** (kotak, bulat, atau satu baris).

Perbedaan dengan versi Android: widget iPhone tidak bisa punya tombol, jadi kata berganti otomatis
dan mengetuk widget membuka kartu detail (suara, "Sudah hafal", "Kata lain") di app Scriptable.
Latar transparan di iPhone memakai potongan screenshot wallpaper (cara standar di iOS).

## Fitur widget

- Ukuran bebas: kecil 1 baris, sedang 4×2, besar 4×3/4×4 (tata letak menyesuaikan).
- Latar kartu transparan, kepekatannya bisa diatur 0–100%.
- Hacimi berdiri di samping kartu, menunjuk ke kata, dan bereaksi saat disentuh
  atau saat arti dibuka. Di malam hari dia mengantuk.
- Pinyin berwarna sesuai nada (warna sama seperti di Xiaobu).
- Ketuk hanzi → kartu detail + suara Mandarin (TTS zh-TW), arti per huruf, tombol "Sudah hafal".
- Mode tebak arti, pilihan level, bahasa arti (Indonesia/English), dan ganti kata otomatis.

## Alarm kuis (Android)

Tab **Alarm** di app: alarm yang baru bisa dimatikan setelah menjawab soal Mandarin dengan benar
(default 10 soal, bisa 3–20). Soal diambil dari kosakata dan contoh kalimat Xiaobu
(`assets/kalimat.json`, dibuat oleh `tools/export-data.mjs`).

Jenis soal: arti kata, pilih hanzi, pilih pinyin + nada, arti kalimat, dan isi kata yang hilang
dalam kalimat. Jawaban salah menambah 1 soal.

Saat berbunyi:
- Volume alarm dipaksa **maksimal** setiap detik (dikembalikan setelah selesai), menembus mode senyap/DND.
- Sirene Xiaobu berulang (atau melodi / nada dering HP), **getar kuat** berulang.
- Kuis muncul di atas layar kunci; tombol volume dan kembali dikunci.
  Kalau kuis ditutup/ditinggal, Hacimi muncul di atas aplikasi lain dan kuis dibuka lagi.
- Tetap terjadwal setelah HP restart; bisa berbunyi sebelum HP dibuka kuncinya.
- Berhenti sendiri setelah 30/60/120 menit (bisa diatur "Tidak pernah").

Persiapan sekali (daftar periksa di tab Alarm, ketuk tiap baris untuk membuka pengaturannya):
notifikasi, alarm tepat waktu, notifikasi layar penuh, tampil di atas aplikasi lain,
dan baterai **Tidak dibatasi** (penting di Samsung). Coba dengan tombol **Uji sekarang**.

Batasan Android yang tidak bisa dilewati aplikasi apa pun: tombol power, Force Stop di
Pengaturan, dan panggilan darurat tetap berfungsi. Di iPhone fitur ini tidak bisa dibuat.

## Build lokal

Butuh Android SDK (platform 35) dan JDK 17.

```
node tools/export-data.mjs ../path/ke/mawuA2gais app/src/main/assets/xiaobu.json
gradle assembleRelease
```
