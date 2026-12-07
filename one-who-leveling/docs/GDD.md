# ONE WHO LEVELING — Game Design Document

> Action-RPG 3D bergaya kartun/cel-shading ala manhwa dungeon, dengan nuansa MMORPG.
> Platform utama: **HP (landscape, kontrol sentuh)**. Browser (WebGL / Three.js), tanpa install.

---

## 1. Hook / Premis

Di dunia **Velmora**, sepuluh tahun lalu sebuah bangunan raksasa menembus langit: **Menara Abyss (The Abyssal Spire)**.
Bersamaan dengan itu, sebagian manusia "terbangun" dan menerima **System**: jendela biru yang memberi Level, Job, dan Skill.

Namun setiap orang yang terbangun punya **Level Ceiling**, batas level yang ditentukan sejak lahir. Rank E selamanya Rank E.

**Mah Mate Viar** terbangun sebagai Rank F, rank terendah. Ia hanya berguna sebagai porter.
Tapi System milik Viar berbeda. Bukan versi yang dipakai semua orang, melainkan **[Origin System]**:
versi pertama System, sebelum para **Warden** Menara memodifikasinya.

Origin System memberi Viar tiga hal yang tidak dimiliki siapa pun:
1. **Tanpa Level Ceiling.** Dialah satu-satunya yang benar-benar bisa terus naik level: *the One Who Leveling*.
2. **Mata Origin.** Ia bisa melihat **Hidden Quest, Hidden Job, Hidden Piece**, dan syarat tersembunyi.
3. **Skill Fusion.** Ia bisa menggabungkan dua skill menjadi skill baru yang tidak tercatat di System mana pun.

**Tema:** mekanik dan keberanian mengalahkan angka. Viar sering melawan musuh jauh di atas levelnya dan menang lewat
*perfect parry*, membaca pola, dan memanfaatkan hal tersembunyi. Prinsip ini juga menjadi prinsip desain gameplay.

---

## 2. Karakter (15)

| # | Nama | Peran | Ringkasan |
|---|------|-------|-----------|
| 1 | **Mah Mate Viar** | Protagonis | 19 th. Rank F, pemilik Origin System. Tenang di luar, keras kepala di dalam. Suka menghitung untung-rugi, tapi tidak pernah meninggalkan rekan. Rambut hitam, mata menyala biru saat System aktif, mantel hunter gelap. |
| 2 | **Seyra Valen** | Calon heroine | 18 th. Jenius tombak dari keluarga bangsawan Valen. Rank A dengan Ceiling tertinggi angkatannya. Dingin dan kompetitif, awalnya meremehkan Viar. Lambat laun ia jadi satu-satunya yang sadar ada yang "salah" dengan cara Viar bertarung. Rambut perak, aksen biru-bulan. |
| 3 | **Paman Dorr** (nama asli **Kaelan Odrith, "The Unranked"**) | Guru, karakter terkuat | Pemilik bengkel senjata kecil dan kumuh di kaki Menara. Terlihat seperti pria paruh baya pemalas. Sebenarnya manusia terkuat di Velmora, yang dulu memanjat Menara lebih tinggi dari siapa pun. Ia memegang otoritas **Arbiter**, sehingga bisa membekukan atau membelokkan "alur" System kapan pun ia mau, tapi hampir tidak pernah melakukannya. Melatih Viar dengan cara yang terlihat seperti mengerjai. |
| 4 | **Rogan Viar** | Ayah | Mantan hunter Rank S, hilang di lantai 50 sepuluh tahun lalu. Pedangnya, **Oath of Rogan**, tersembunyi di dalam Menara. Misteri utama cerita. |
| 5 | **Liora Viar** | Ibu | Penyembuh yang menderita **Mana Rot**, penyakit akibat paparan mana Menara. Obatnya sangat mahal. Ini alasan awal Viar masuk dungeon. |
| 6 | **Nira Viar** | Adik | 13 th. Ceria, berisik, bercita-cita terbangun sebagai Priest. Ia jangkar emosional Viar. |
| 7 | **Bram Toller** | Sahabat | Murid pandai besi. Menjadi NPC **enhancement & crafting**. Lucu, setia, penakut. |
| 8 | **Cassian Drel** | Rival | Pewaris Guild Drel, guild nomor satu. Sombong, tapi punya harga diri seorang pendekar. Berubah dari rival menjadi sekutu. |
| 9 | **Valdric Hale** | Antagonis arc 1–2 | Master guild **Crimson Hand**. Memburu Hidden Piece dengan cara kotor, dan curiga ada seseorang yang selalu mendahuluinya. |
| 10 | **Mira Fenn** | Pemberi quest | Petugas Asosiasi Hunter. Teliti, jadi orang dalam yang membantu Viar menyembunyikan statusnya. |
| 11 | **Grell** | Pedagang gelap | Menjual item dan "rumor" tentang Hidden Piece. Toko item & informasi. |
| 12 | **Toma Ilen** | Rekan party | Priest pemalu dengan bakat penyembuhan luar biasa. Anggota party pertama Viar. |
| 13 | **Shae Morrow** | Broker informasi | Assassin abu-abu. Kadang lawan, kadang sekutu. Memberi petunjuk Hidden Job. |
| 14 | **Ignar, the First Gatekeeper** | Boss Lantai 1 | Ksatria raksasa penjaga gerbang pertama, makhluk Menara yang punya kesadaran. Ia mengenali darah Rogan dalam diri Viar. |
| 15 | **Nyx Halcyon** | Warden Menara | Salah satu Warden, administrator Menara. Suara di balik System umum. Musuh utama, atau mungkin bukan. |

### Relasi kunci
- Viar ↔ Dorr: guru–murid. Dorr tahu tentang Origin System sejak awal.
- Viar ↔ Seyra: rival → partner → (kemungkinan) romansa.
- Dorr ↔ Rogan: dulu satu party. Dorr menyimpan rahasia hilangnya Rogan.
- Nyx ↔ Origin System: para Warden memburu pemilik Origin karena ia bisa "merusak" aturan Menara.

---

## 3. Struktur Dungeon

Setiap **lantai** Menara berisi:
- **Mobs** dalam jumlah banyak (gelombang/wave).
- **Mini Boss** penjaga tengah lantai.
- **High Boss (Gatekeeper)** di gerbang ke lantai berikutnya.
- **Hidden Piece**: ruang rahasia, quest tersembunyi, item Origin.

| Lantai | Nama | Gatekeeper | Tema |
|---|---|---|---|
| 1 | Hall of Gloom | **Ignar, the First Gatekeeper** | Gua batu, kristal biru, rantai |
| 2 | Sunken Catacombs | Mourning Bride | Makam terendam air |
| 3 | Ashen Forest | Cinder Stag | Hutan terbakar abadi |
| 4 | Mirror Lake | The Reflection | Danau cermin, melawan bayangan sendiri |
| 5 | Clockwork Citadel | Gear Tyrant | Benteng mesin |

### Tier musuh — Lantai 1
| Tier | Nama | Ciri |
|---|---|---|
| Mob | **Gloomling** | Imp kecil, cepat, datang bergerombol |
| Mob | **Bone Grunt** | Prajurit tulang, berpedang dan berperisai, kadang menyerang merah (tidak bisa di-parry) |
| Mob | **Ash Hound** | Serigala abu, menerjang dari jauh |
| Mini Boss | **Gorrath, Chain Warden** | Raksasa berantai: hantaman, sapuan rantai 360° |
| High Boss | **Ignar** | 2 fase. Fase 2 api merah: gelombang api, kombo lebih cepat |

### Tier musuh — Lantai 2 (Hari 6)
| Tier | Nama | Ciri |
|---|---|---|
| Mob | **Drowned** | Mayat tenggelam, lambat tapi tebal. Cengkeraman MERAH (dodge) |
| Mob | **Wisp** | Roh cahaya melayang, menjaga jarak & menembakkan bola cahaya (bisa di-parry) |
| Mob | **Grave Ghoul** | Cepat, cakaran beruntun |
| Mini Boss | **Ossian, the Hollow Bellringer** | Raksasa pembawa lonceng. Dentang lonceng = area MERAH luas |
| High Boss | **The Mourning Bride** | 2 fase. Tusukan & Ratapan MERAH, rentetan 5 bola cahaya. Fase 2: gelombang pasang + memanggil 3 Wisp |

---

## 4. Sistem Pertarungan (inti)

**Prinsip:** *"Level menentukan angka, mekanik menentukan pemenang."*

- **Kombo serang 3-hit**, dengan auto-target lembut agar nyaman di layar sentuh.
- **Dodge** dengan i-frame (kebal sesaat). Merupakan satu-satunya cara menghindari serangan **merah**.
- **Parry**. Jika ditekan tepat saat serangan musuh mengenai, terjadi **PERFECT PARRY**:
  - 0 damage, waktu melambat, kilat putih, bunyi "TING".
  - Musuh terhuyung, **Posture**-nya naik drastis, MP pulih.
  - Serangan berikutnya menjadi **Counter** (×1.5 damage).
  - Stat **SEN (Sense)** memperlebar jendela perfect parry.
  - Parry yang terlambat menjadi Guard (damage berkurang 70%).
- **Posture / Break.** Setiap musuh punya bar posture. Jika penuh, musuh **GROGGY**: berlutut 3 detik dan menerima damage ×2.5.
- **Indikator serangan musuh**:
  - Kilat **kuning** = bisa di-parry.
  - Area **merah** = tidak bisa di-parry, harus dodge.
- **Level factor dibatasi**: selisih level hanya mengubah damage −30% s/d +30%. Musuh 6 level di atasmu tetap bisa dikalahkan dengan parry yang rapi.

---

## 5. Progresi

- **EXP & Level**. Setiap level memberi +5 **stat point** bebas. HP/MP pulih penuh. Notifikasi System "LEVEL UP".
- **Stat**: STR (serangan), AGI (crit & kecepatan), VIT (HP & defense), INT (MP & skill), **SEN** (jendela parry & crit damage).
- **Mata uang**:
  - **Gold (G)**: belanja, enhancement.
  - **Abyss Crystal**: dari boss, untuk Skill Fusion & item langka.
- **Rarity drop**: Common · Uncommon · *Rare* · **Epic** · **Legendary** · ✦ **Origin (Hidden)**.
  Rarity tinggi jatuh dengan pilar cahaya berwarna.

---

## 6. Job

### Job dasar (6)
| Job | Senjata | Gaya |
|---|---|---|
| Swordsman | Pedang | Seimbang, kombo, counter |
| Lancer | Tombak | Jangkauan panjang, tusukan beruntun |
| Mage | Tongkat / Grimoire | AoE besar, elemen |
| Archer | Busur | Jarak jauh, mobilitas |
| Assassin | Belati ganda | Burst, stealth |
| Priest | Gada / Relik | Heal, buff, cahaya suci |

### Hidden Job (didapat lewat gameplay, hanya terlihat oleh Origin System)
| Hidden Job | Syarat (rahasia) |
|---|---|
| **Mirror Blade** | 30 perfect parry dalam satu lantai tanpa sekali pun terkena damage penuh |
| **Origin Blade** (unik Viar) | Memiliki *Oath of Rogan* + memfusi 3 skill pedang |
| **Moonpiercer** | Mengalahkan Gatekeeper hanya dengan skill tombak di malam Menara |
| **Astral Arcanist** | Memfusi 2 skill elemen berlawanan |
| **Windreaper** | 100 headshot beruntun tanpa meleset |
| **Phantom Step** | Membersihkan satu wave tanpa terlihat (stealth kill) |
| **Saint of Embers** | Menyelamatkan NPC sekarat di 3 lantai berbeda |
| **Spellblade** | Swordsman yang memfusi skill pedang dengan skill sihir |

### Senjata OP (per job)
- Swordsman: *Rusty Sword* → *Gloom Edge* → **Warden's Cleaver** → **Azure Fang** (Legendary) → ✦ **Oath of Rogan** (Origin)
- Lancer: **Silver Crescent Lance**, ✦ **Moonfall**
- Mage: **Grimoire of Nine Stars**
- Archer: **Gale Whisper**
- Assassin: **Twin Fangs of Nocturne**
- Priest: **Ember Reliquary**

---

## 7. Skill Swordsman (10)

| # | Skill | Lv | Deskripsi | Status build |
|---|---|---|---|---|
| 1 | **Crescent Slash** | 1 | Tebasan bulan sabit biru yang meluncur ke depan | ✅ Hari 1 |
| 2 | **Shadow Step** | 2 | Menembus musuh secepat kilat, menebas semua yang dilewati | ✅ Hari 1 |
| 3 | **Whirlwind Edge** | 3 | Putaran badai pedang multi-hit | ✅ Hari 1 |
| 4 | **Azure Sky Splitter** | 5 | Ultimate: melompat dan menghantam dengan pilar pedang raksasa | ✅ Hari 1 |
| 5 | Riposte Mastery (pasif) | 4 | Counter setelah perfect parry ×2.0 (sebelumnya ×1.5) | ✅ Hari 3 |
| 6 | Thousand Cuts | 6 | Puluhan tebasan + tebasan pamungkas, super armor | ✅ Hari 3 |
| 7 | Rising Fang | 7 | Tebasan ke atas, melempar musuh, Viar ikut naik (kombo udara) | ✅ Hari 3 |
| 8 | Blade Domain | 9 | 6 pedang roh mengorbit 9 detik dan menebas otomatis | ✅ Hari 3 |
| 9 | Severance | 11 | Iaido: garis 14 m membelah ruang, lalu pecah (damage posture besar) | ✅ Hari 3 |
| 10 | Final Edge: Zenith | 14 | Pamungkas: dunia kehilangan warna, pedang raksasa jatuh dari langit | ✅ Hari 3 |

### Skill Fusion (Hidden)
Dua skill dengan mastery maksimum ditambah **Fragment of Origin** menghasilkan skill baru:
- Crescent Slash + Whirlwind Edge → **Crescent Tempest**
- Shadow Step + Azure Sky Splitter → **Falling Star Step**
- Riposte Mastery + Severance → **Mirror Severance** (counter yang membelah ruang)

**Implementasi (Hari 3):**
- Level unlock diturunkan (Lv 4–14) agar terjangkau di Lantai 1 + Trial of Echoes.
- **Mastery ★1–5**: naik dengan pemakaian (3/7/12/18). Tiap bintang +7% damage, ★MAX = cooldown −15%.
- **Fusion**: dua skill ★MAX + 1 Fragment of Origin (dikonsumsi) di menu SK, dengan cutscene. Skill hasil fusion otomatis terpasang.
- **4 slot skill** bisa diatur bebas di menu SK.
- Fragment of Origin didapat dari: altar Makam Sumpah, kill pertama Ignar, dan tiap 5 gelombang Trial of Echoes.
- Skill pamungkas & fusion memakai **cut-in** mata Viar ala manhwa.

### Mirror Blade (Hidden Job, Hari 3)
- Syarat: 30 perfect parry **beruntun** tanpa terkena serangan penuh (guard/dodge tidak memutus). Tahap 10/20/30 diberi tanda; reset saat terkena hit penuh atau mati.
- Efek: SEN +10, AGI +5, jendela parry +60 ms, perfect parry memantulkan 150% damage, bayangan cermin ikut menebas. Visual: trim & mata perak.

### Origin System: Multi-Job (Hari 4)
- **Senjata = Job.** Viar tidak terkunci ke satu Job. Senjata yang dipegang menentukan Job, stat serangan utama, combo dasar, dan pohon skill. Skill terbuka berdasarkan Level karakter.
- **Unlock:** setelah Lantai 1 selesai, bicara dengan Paman Dorr. Cutscene panel memberi *Training Spear*, *Apprentice Staff*, dan *Twin Knives*.
- **Ganti Job:** tombol JOB di STATUS memakai senjata terbaik untuk tipe itu. Bisa juga dengan memakai senjatanya di INV. Slot skill disimpan per Job. Pedang + Mirror Blade tetap menjadi Mirror Blade.
- **Lancer (STR)**
  - Combo: tusuk–tusuk–sapu–lunge.
  - *Piercing Line*, *Gale Thrusts*, ⓟ *Long Reach* (≥2,8 m: crit +20%, dmg ×1,15), *Moon Sweep*, *Thunder Javelin*.
  - Ultimate: **Heaven's Pike**, lompat lalu menghunjam, diikuti 7 sambaran petir.
- **Mage (INT)**
  - Combo: peluru sihir pelacak (1–1–3).
  - *Flame Orb*, *Frost Nova* (membekukan), ⓟ *Mana Flow* (regen MP ×1,35, +MP per hit), *Chain Lightning* (6 lompatan), *Meteor* (melempar musuh ke udara).
  - Ultimate: **Nine Star Requiem**, 9 bintang jatuh.
- **Assassin (AGI)**
  - Combo: 5 tebasan cepat dua tangan.
  - *Viper Fang* (teleport ke belakang, pasti crit), *Crimson Flurry*, ⓟ *Backstab* (dari belakang: crit +40%, dmg ×1,3), *Smoke Veil* (stealth 4 dtk, musuh kehilangan jejak, serangan pertama ×3), *Fan of Knives*.
  - Ultimate: **Nocturne Execution**, berpindah di antara 8 target, lalu semua tebasan pecah bersamaan.
- **Senjata Origin Moonfall:** jatuh saat *Echo of Ignar* dikalahkan oleh Lancer. Setiap serangan dasar ke-4 memanggil petir.
- Trial of Echoes: setiap 5 gelombang ada tambahan senjata Job acak, makin langka di gelombang 10 dan 15.

### Distrik Kaki Menara (Hari 5)
Kota hub di selatan halaman menara (zona aman, langit *blue hour*, lentera hangat). Jalan: halaman menara → gerbang kota. Bisa juga dari **Menu → ⌂ Kembali ke Kota** atau tombol **KE KOTA** di layar hasil (kecuali saat bertarung, boss, atau Trial).
- **Grell (timur), toko:**
  - Beli: Red Potion 40 G, **Blue Potion** (MP +45%) 60 G, senjata/armor/aksesori dasar.
  - Jual: harga per rarity. Item terpasang dan item Origin tidak bisa dijual.
  - **Gosip** 100 G: petunjuk Hidden Piece (dinding rahasia, Blade Reader, Mirror Blade, Moonfall, Skill Fusion).
- **Bram (barat), bengkel:**
  - **Enhancement +1~+10** untuk senjata & armor yang dipakai. Senjata: ATK +10% dasar +2 per level. Armor: DEF +10% dasar +1 per level.
  - Bahan: Gold + **Gloom Shard** (drop semua monster, boss 3–5). Mulai +6 juga butuh Abyss Crystal.
  - Peluang: +1~+3 100%, lalu 85/70/60/50/40/30/20%. Gagal tidak menurunkan level, dan tiap kegagalan menambah peluang berikutnya +5%.
  - **Crafting:** potion, Gloom Edge, Hunter Coat, Ring of Swiftness.
- **Mira Fenn (selatan), Asosiasi Hunter:** papan **bounty** berulang.
  - Isi: kill Gloomling/Grunt/Hound, perfect parry, Warden, gelombang Trial, setor Gloom Shard.
  - Setiap klaim menaikkan tingkat: target ×1,5 dan hadiah +40%.
  - Hadiah: Gold, EXP (20% kebutuhan level), item.
- **Nira (rumah Viar, tenggara):** quest tersembunyi *Alasan untuk Pulang*.
  - Kumpulkan 3.000 G untuk obat Mana Rot Ibu (Liora).
  - Hadiah: title *Harapan Keluarga Viar*, VIT +2, dan **Nira's Thread Charm** (regen HP 2/dtk).

### Balance (Hari 5)
- **Kombo udara memakai MP:**
  - Rising Slash (⚔⚔ + ⇑) 8 MP, double jump 5 MP, serangan udara 4 MP, Plunge 9 MP.
  - Kalau MP kurang, ⇑ hanya lompat biasa.
- **Juggle decay:** setiap hit udara beruntun pada musuh yang sama damage-nya turun (min 35%). Setelah 5 hit, musuh jatuh paksa. Setelah jatuh, musuh kebal di-launch lagi 3,5 dtk.
- **Ekonomi MP:**
  - Biaya skill ×1,3.
  - Regen MP lebih lambat.
  - MP dari hit hanya dari serangan dasar di tanah (+0,4).
  - Biaya MP tampil di tombol skill.
  - Tombol 💧 Blue Potion di HUD.

### Lantai 2: Sunken Catacombs (Hari 6)
Makam terendam air, atmosfer teal dingin; altar Pengantin berwarna ungu-perak. Akses: **portal hijau** di halaman menara & arena Ignar (muncul setelah Lantai 1 selesai).
- **Alur:** tangga masuk → **Aula Tenggelam** (3 gelombang Drowned/Wisp/Ghoul) → kripta lonceng (**Ossian**) → lorong kelopak → **altar pernikahan (Mourning Bride)**.
- **Hidden Piece (Origin):** tiga lonceng di Aula Tenggelam. Pukul ketiganya dalam 12 detik → jeruji timur terbuka → **Ossuary Para Pembawa Lentera** → item Origin **Lantern of the Drowned** (SEN/INT +8, VIT +4, perfect parry +12 MP, regen MP +20%) + Fragment of Origin.
- **Cerita:** Sang Pengantin mengenali mata biru Viar. Rogan pernah berjanji membawa pulang tunangannya, **Aldren**, dari puncak Menara. Setelah kalah, ia memberi petunjuk: Rogan meninggalkan sesuatu di **Lantai 3 (Ashen Forest)** untuk "anak yang bermata sama". Penutup: data Asosiasi Viar yang diubah **M. Fenn** (Mira menyembunyikan status Viar).
- **Item baru:** Tide Blade, Drowned Trident, Requiem Staff, Veil Daggers, **Bride's Sorrow** (r4), Bellringer Mail, **Mourning Veil** (r4), Pearl Ring (regen MP).
- **Bounty & gosip baru** (muncul setelah Lantai 1): Wisp, Drowned, Ossian; gosip lonceng & kisah Pengantin.
- Trial of Echoes: setelah Lantai 2 dikunjungi, mob Lantai 2 ikut muncul (gelombang 8+); echo boss Pengantin/Ossian setelah Lantai 2 selesai.

### Nuansa MMO (Hari 6)
Semua disimulasikan secara lokal (offline), jadi dunia terasa hidup tanpa server.
- **Hunter lain (bot):** 30 hunter dengan nama, Job (Swordsman/Lancer/Mage/Rogue/Priest), level & guild. Mereka berjalan-jalan dan diam di kota, halaman menara, dan pintu masuk Lantai 2, dengan name tag & balon chat di atas kepala. Level mereka naik seiring waktu bermain.
- **World chat (HUD kiri):** 3 baris terakhir, memudar. Obrolan acak (jual-beli, cari party, tips), percakapan antar-bot, dan **reaksi dunia** saat pemain mengalahkan Ignar/Pengantin, menempa +7 ke atas, atau mencetak rekor Trial. Pengumuman menyebut pelakunya **"hunter TAK DIKENAL"** karena data Viar disegel Asosiasi. Ketuk chat untuk membuka log.
- **Tombol SO (Sosial):**
  - **Ranking:** Level / Power / Trial, termasuk pemain (hanya terlihat olehmu, publik melihat "Rank F · Lv.??").
  - **Guild:** gabung *Fajar Perak* (EXP +4%/lv), *Lentera Kota* (Gold +5%/lv), *Taring Besi* (Regen MP +6%/lv, syarat Lv.12), atau **dirikan guild sendiri** (1.500 G, Lv.10, pilih buff; anggota bot bergabung seiring waktu). Level guild 1–5 naik lewat donasi Gold, absen harian, dan aktivitas anggota. Ada daftar anggota & kontribusi.
  - **Chat:** log + quick chat ("Halo semua!", "LF party Lantai 2", dll.) yang dibalas para bot.
- Guild, log chat & waktu dunia ikut tersimpan.

### Trial of Echoes (Hari 3)
Arena tanpa akhir setelah Lantai 1 selesai (portal di halaman menara / arena). Gema monster ber-level sesuai pemain, echo boss tiap 5 gelombang (Warden, lalu Ignar tiap 10). Atmosfer sendiri: teal–ungu dingin.

---

## 8. Gaya Visual & Audio

- **Visual**: cel-shading 3 tingkat dan outline hitam tebal, seperti panel manhwa. Dunia gelap biru-ungu,
  efek skill neon biru dengan bloom. Merah menandakan bahaya atau boss.
  Panel System berupa jendela biru transparan bersinar dengan teks `[ SYSTEM ]`.
- **Kamera**: orang ketiga, bisa diputar dengan geser layar, ada shake saat impact dan slow-motion saat perfect parry.
- **Audio**: semua SFX dan musik **disintesis sendiri** (Web Audio), jadi 100% original:
  tebasan, impact, "ting" parry, chime System, fanfare Level Up, gemuruh boss, dan musik ambient dungeon.

---

## 9. Roadmap 7 Hari

| Hari | Target |
|---|---|
| **1** | GDD · engine 3D cel-shading · kontrol sentuh HP · combat (kombo, dodge, perfect parry, posture) · 4 skill Swordsman · Lantai 1 lengkap (mobs, mini boss, high boss, ruang rahasia) · System UI · EXP/Gold/Drop · SFX & musik sintetis |
| **2** ✅ | Cutscene panel manhwa (shot 3D asli, balon dialog, SFX, speed lines) untuk intro, altar, Warden, Ignar & ending · NPC Paman Dorr & Seyra (bisa diajak bicara) · model Viar (wajah, syal, tas porter) · target ring, debu langkah |
| **3** ✅ | Skill 5–10 Swordsman, mastery ★ & slot skill, **Skill Fusion** (3 resep), Hidden Job **Mirror Blade**, cut-in skill, **Trial of Echoes** |
| **4** ✅ | **Origin System multi-job**: Lancer, Mage, Assassin (combo dasar, 6 skill/job termasuk pasif & ultimate), 13 senjata baru, ganti Job lewat senjata, slot skill per Job, cutscene Dorr |
| **5** ✅ | **Distrik Kaki Menara** (kota hub, langit blue-hour sendiri): toko & gosip Grell, enhancement +1~+10 & crafting Bram, papan bounty Mira (bisa diulang), cerita obat Ibu (Nira), Blue Potion, tombol *Kembali ke Kota* · fix gerbang arena setelah Ignar · balance MP kombo udara |
| **6** ✅ | **Lantai 2 Sunken Catacombs** (Drowned, Wisp penembak, Ghoul, mini boss Ossian, Gatekeeper **Mourning Bride** 2 fase, puzzle 3 lonceng → item Origin Lantern of the Drowned, 3 cutscene baru) · **nuansa MMO**: hunter bot di kota/halaman/Lantai 2, world chat dengan reaksi dunia, guild (gabung/dirikan, buff, donasi), ranking Level/Power/Trial, quick chat |
| 7 | Save/Load penuh, balancing, optimasi HP, deploy |
