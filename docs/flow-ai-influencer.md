# Flow Data AI Influencer

Dokumen ini memetakan aliran data cabang karakter AI (`karakter-ai` di `lib/tools.js`) untuk tool pembuat
konsep video. Ini kelanjutan dari [flow-video-pendek.md](flow-video-pendek.md): konsep video yang sudah punya
visual plan diubah menjadi video talking head dengan karakter AI.

Cabang ini punya dua lapis data:

1. **Lapis aset**: karakter, produk, dan gambar karakter berpose. Dibuat sekali, lalu dipakai ulang di banyak video.
2. **Lapis produksi**: satu video per konsep. Influencer video builder menggabungkan aset dengan bahan dari visual planner.

---

## 0. Prinsip kerja

Sama dengan flow video pendek:

- **Prompt tetap siap salin**, ditempel ke chat AI milik pengguna (ChatGPT, Gemini, atau Claude) bersama lampiran gambar.
- **Tanpa API key.** egos-api dan egos-web tidak memanggil API AI, generator gambar, atau generator video, dan tidak
  menyimpan kredensial apa pun.
- **Hasil prompt berupa file JSON** yang diunggah ke tool, divalidasi, lalu disimpan (amplop `type` + `data`,
  aturan sama dengan [bagian 2 flow video pendek](flow-video-pendek.md#2-format-file-json)).

Bedanya, isi JSON di cabang ini adalah **prompt untuk generator gambar atau video**. Gambar dan videonya dibuat
pengguna di generator luar, lalu diunggah ke tool sebagai **file media**. Jadi tiap langkah menyimpan dua hal:

```
1. Isi form & salin prompt ──► 2. Tempel di chat AI + lampirkan gambar ──► 3. AI membuat file .json
                                                                                  │
   6. Unggah file media hasil ◄── 5. Buat gambar/video di generator ◄── 4. Unggah .json ke tool,
      (gambar / klip video)          (salin prompt dari tool)               salin prompt dari tool
```

- Gambar yang perlu dilampirkan (character sheet, product sheet, pose) diunduh dari tool, lalu dilampirkan di chat AI.
- Prompt di cabang ini tidak membaca riwayat chat, jadi setiap langkah boleh memakai chat baru.
- Bila gambar lampiran kurang, AI menolak dan tidak membuat file. Tidak ada yang diunggah.

---

## 1. Gambaran alur

```mermaid
flowchart TD
  REF["Foto referensi wajah"] --> BC["Base character<br/>base-character.json"]
  FP["Foto produk asli (2-5)"] --> BP["Base product<br/>base-product.json"]

  BC -->|character sheet + anchor-karakter| CM["Character matching<br/>character-matching.json"]
  POSE["Foto pose / studio podcast<br/>(vertikal 9:16)"] --> CM
  CM -->|gambar berpose| OS["Outfit swap (opsional)<br/>outfit-swap.json"]
  BAJU["Foto pakaian"] --> OS

  CM -->|gambar berpose| PP["Pegang produk (opsional)<br/>pegang-produk.json"]
  OS -->|gambar berpakaian baru| PP
  BP -->|product sheet + anchor-produk| PP

  PP -->|gambar karakter final| IV["Influencer video builder<br/>influencer-video.json"]
  OS -->|gambar karakter final| IV
  CM -->|gambar karakter final| IV
  BP -->|product sheet + anchor-produk| IV
  VP[("visual_plan.bahan_influencer")] --> IV
  RS[("riset.aset_suara")] --> IV
  KV[("konsep_video.funnel")] --> IV

  IV -->|prompt per klip| GEN["Seedance 2.5 / Google Flow (Veo)"]
  GEN -->|file klip video| ED["Editing"]
  VPE[("visual_plan: broll, teks_layar, cover")] --> ED
  ED -->|video final + cover| PUB["Publikasi"]
  CAP[("caption_video")] --> PUB
```

| Urutan | Prompt | Lapis | Lampiran di chat AI | File JSON | File media yang diunggah | Disimpan di |
|---|---|---|---|---|---|---|
| 1 | `base-character` | aset | 1 foto referensi wajah | `base-character.json` | foto referensi, character sheet | `karakter_ai` |
| 2 | `base-product` | aset | 2-5 foto produk asli | `base-product.json` | foto produk asli, product sheet | `produk_ai` |
| 3 | `character-matching` | aset | character sheet, foto pose/studio | `character-matching.json` | foto pose, gambar berpose | `pose_karakter` (`matching`) |
| 4 | `outfit-swap` (opsional) | aset | hasil langkah 3, foto pakaian | `outfit-swap.json` | foto pakaian, gambar berpakaian baru | `pose_karakter` (`outfit`) |
| 5 | `pegang-produk` (opsional) | aset | hasil langkah 3 atau 4, product sheet, foto asli (opsional) | `pegang-produk.json` | gambar memegang produk | `pose_karakter` (`pegang`) |
| 6 | `influencer-video` | produksi | gambar karakter final, product sheet (bila pegang produk) | `influencer-video.json` | klip video, rekaman suara (opsional), video final, cover | `video_influencer`, `klip_video` |

Langkah 1 dan 2 tidak saling bergantung dan boleh dikerjakan dalam urutan mana pun.

---

## 2. Lapis aset

### 2.1 Base character (`base-character`) → `base-character.json`

**Isian form:**

| Kolom | Isi |
|---|---|
| `deskripsi` (wajib) | jenis kelamin, usia, etnis, gaya, ekspresi |
| `referensi` | `inspirasi` (karakter fiksi baru) atau `sendiri` (wajah sendiri / sudah ada izin) |

**Lampiran di chat AI:** 1 foto referensi wajah atau gaya.

**Isi file:**

```json
{
  "type": "base-character",
  "data": {
    "prompt-utama": "prompt Inggris 300-400 kata untuk character sheet 9 panel ...",
    "negative-prompt": "plastic skin, airbrushed skin, ...",
    "anchor-karakter": "A 25-year-old Indonesian man with ... (50-70 kata)"
  }
}
```

**Validasi:** ketiga key ada dan tidak kosong; `anchor-karakter` 50-70 kata.

**File media:** foto referensi (dari langkah ini) dan gambar character sheet (5 seluruh badan + 4 close-up wajah,
landscape 3:2) yang dibuat dari `prompt-utama` + `negative-prompt`.

**Dipakai oleh:** character matching (Gambar 1 + kolom `anchor`), outfit swap dan pegang produk (kolom `anchor`).

### 2.2 Base product (`base-product`) → `base-product.json`

**Isian form:**

| Kolom | Isi |
|---|---|
| `jenis` | `spray`, `kapsul-botol`, `kapsul-strip`, `cairan`, `tetes`, `tube`, `pot`, `pump`, `bubuk`, `roll-on`, `lainnya` |
| `nama` | nama produk dan merek (opsional) |
| `ukuran` | ukuran asli (opsional, penting untuk skala di tangan) |
| `isi` | isi atau tekstur produk |
| `catatan` | detail yang tidak terlihat di foto; wajib dijelaskan bila `jenis = lainnya` |

**Lampiran di chat AI:** 2-5 foto produk asli, minimal tampak depan dengan label terbaca.

**Isi file:**

```json
{
  "type": "base-product",
  "data": {
    "prompt-utama": "prompt Inggris 300-450 kata untuk product sheet 9 panel ...",
    "negative-prompt": "CGI, 3D render, product mockup, ...",
    "anchor-produk": "A 60 ml amber glass spray bottle with ... (50-70 kata)"
  }
}
```

**File media:** foto produk asli (dipakai lagi saat membuat gambar sheet dan di langkah pegang produk) dan gambar
product sheet (grid 3×3, persegi 1:1).

**Dipakai oleh:** pegang produk (Gambar 2 + kolom `anchorProduk`), influencer video builder (Image 2 + kolom `produk`).

### 2.3 Character matching (`character-matching`) → `character-matching.json`

**Isian form:**

| Kolom | Asal |
|---|---|
| `pakaian` | pilihan pengguna: `image1` (tetap pakaian base character) atau `image2` (ikuti foto referensi) |
| `anchor` | salin dari `karakter_ai.anchor_karakter` |

**Lampiran di chat AI (urutan penting):** Gambar 1 = character sheet, Gambar 2 = foto pose atau studio podcast.

**Isi file:**

```json
{
  "type": "character-matching",
  "data": {
    "prompt": "prompt Inggris 250-350 kata ..."
  }
}
```

**File media:** foto pose/studio (Gambar 2) dan gambar karakter berpose hasil generator.

> Orientasi dan rasio gambar hasil mengikuti Gambar 2. Untuk video pendek, **pakai foto pose vertikal 9:16**,
> karena influencer video builder memperlakukan gambar karakter sebagai frame pertama video vertikal.

### 2.4 Outfit swap (`outfit-swap`), opsional → `outfit-swap.json`

**Isian form:**

| Kolom | Asal |
|---|---|
| `kemiripan` | `persis` atau `gaya` |
| `bawahan` | centang bila bawahan ikut diganti |
| `anchor` | salin dari `karakter_ai.anchor_karakter` |

**Lampiran di chat AI:** Gambar 1 = gambar berpose (`pose_karakter` tahap `matching`), Gambar 2 = foto pakaian.

**Isi file:** `{ "type": "outfit-swap", "data": { "prompt": "..." } }`

**File media:** foto pakaian dan gambar karakter dengan pakaian baru (pose dan latar tetap).

### 2.5 Pegang produk (`pegang-produk`), opsional → `pegang-produk.json`

Dipakai untuk konsep MOFU/BOFU yang menampilkan produk.

**Isian form:**

| Kolom | Asal |
|---|---|
| `cara` | `satu` (satu tangan setinggi dada), `dua` (dua tangan di depan dada), `meja` (produk berdiri di meja) |
| `anchorProduk` | salin dari `produk_ai.anchor_produk` |
| `anchor` | salin dari `karakter_ai.anchor_karakter` |

**Lampiran di chat AI:** Gambar 1 = hasil outfit swap, atau hasil character matching bila pakaian tidak diganti;
Gambar 2 = product sheet; Gambar 3 (opsional) = foto produk asli tampak depan.

**Isi file:** `{ "type": "pegang-produk", "data": { "prompt": "..." } }`

**File media:** gambar karakter final yang memegang produk.

### 2.6 Gambar karakter final

Langkah 3-5 membentuk rantai. Simpan sebagai pohon di tabel `pose_karakter` dengan kolom `induk_id`:

```
character sheet (karakter_ai)
└── matching   : studio A, pakaian asli
    ├── pegang : produk X, satu tangan        ← final untuk konsep MOFU/BOFU produk X
    └── outfit : jaket denim                  ← final untuk konsep TOFU
        └── pegang : produk X, dua tangan     ← final lain untuk MOFU/BOFU
```

Gambar karakter final adalah ujung rantai yang dipilih untuk sebuah video. Satu pose final boleh dipakai di banyak
video. Pose yang memegang produk hanya cocok untuk konsep dengan produk yang sama.

---

## 3. Lapis produksi: Influencer video builder (`influencer-video`) → `influencer-video.json`

### 3.1 Isian form

| Kolom form | Asal | Keterangan |
|---|---|---|
| `naskah` (wajib) | salin dari `visual_plan.bahan_influencer`, atau tempel isi `visual-planner.json` utuh | utuh, termasuk baris `RASIO VIDEO`; batas kolom ini 40.000 karakter (`maks` di `lib/tools.js`) supaya file JSON utuh muat |
| `asetSuara` (wajib) | salin dari `riset.aset_suara` | satu sumber dengan input riset |
| `pegang` | turunan dari `konsep_video.funnel` | TOFU selalu tidak dicentang; MOFU/BOFU dicentang bila ada elemen `Produk:` yang bukan `-` di bahan |
| `produk` | salin dari `produk_ai.anchor_produk` | hanya bila `pegang` dicentang |
| `demo` | pilihan pengguna | hanya bila `pegang` dicentang |
| `durasi` | `konsep_video.durasi` | diabaikan untuk bahan dari visual planner (ikut jumlah baris), tetap diisi agar konsisten |
| `generator` | pilihan pengguna | `seedance` atau `flow` |
| `angle` | pilihan pengguna | `single` atau `dual` |
| `suara`, `ciriSuara` | pilihan pengguna | boleh disimpan sebagai preferensi per karakter |

Tool menampilkan saran nilai ini di halaman konsep. Pengguna menyalinnya ke form prompt.

**Lampiran di chat AI:** Image 1 = gambar karakter final (`pose_karakter`). Bila `pegang` dicentang, Image 2 =
product sheet atau foto produk. Hasil paling akurat bila Image 1 sudah pose tahap `pegang`.

### 3.2 Jumlah klip

Bahan dari visual planner sudah dipotong per 8 detik, jadi jumlah klip mengikuti jumlah barisnya:

| Durasi | Baris bahan | Flow / Gemini (Veo) | Seedance 2.5 |
|---|---|---|---|
| 30 Detik | 4 | 4 klip × 8 detik | 2 klip (2 baris per klip) |
| 60 Detik | 8 | 8 klip × 8 detik | 4 klip |
| 90 Detik | 12 | 12 klip × 8 detik | 6 klip |

### 3.3 Isi file

```json
{
  "type": "influencer-video",
  "data": {
    "generator": "flow",
    "angle": "single",
    "klip": [
      {
        "label": "KLIP 1 | 00:00-00:08 | 8 detik | gambar awal: gambar karakter",
        "waktu": "00:00-00:08",
        "durasi": 8,
        "gambar-awal": "gambar karakter",
        "angle": null,
        "prompt": "Subject: ...\nScene: ...\nCamera: ...\nPerformance: ...\nDialogue: ...\nAudio: ...\nLook: ...\nAvoid: ..."
      }
    ]
  }
}
```

| Key klip | Isi |
|---|---|
| `label` | Seedance: `KLIP {n} \| {mm:ss-mm:ss} \| durasi {d} detik`; Flow: `KLIP {n} \| {mm:ss-mm:ss} \| 8 detik \| gambar awal: ...`; bila dual angle diakhiri ` \| angle {mis. A → B}` |
| `waktu`, `durasi` | rentang waktu dan durasi klip dalam detik |
| `gambar-awal` | Flow saja: `gambar karakter` untuk klip 1, `frame terakhir KLIP {n-1}` untuk klip berikutnya; Seedance `null` |
| `angle` | dual angle saja: urutan shot, mis. `A → B`; single `null` |
| `prompt` | prompt video Inggris 180-280 kata dengan bagian berurutan: Subject, Scene, Camera, Performance, Product (bila pegang produk), Dialogue, Audio, Look, Avoid |

**Validasi:**
- `generator` dan `angle` terisi dengan nilai yang dikenal; keduanya disimpan ke `video_influencer` dari file ini.
- Jumlah `klip` sesuai tabel 3.2.
- Flow: semua `durasi` 8 dan `waktu` berlangkah 8 detik. Seedance: setiap `durasi` ≤ 30 dan `waktu` bersambung dari `00:00`.
- Dialog semua klip (teks di dalam tanda kutip pada bagian Dialogue) bila disambung sama dengan teks naskah di
  `bahan_influencer` tanpa timestamp dan tanpa arahan dalam kurung siku.

**Disimpan per klip** di `klip_video`, ditambah kolom kerja: `status`, `file_video`, `file_audio`, `frame_terakhir`, dan `diterapkan_ke_ai` (checklist manual "Sudah diterapkan ke AI", awalnya `false`, diubah lewat `PATCH /influencer-videos/clips/:clipId/applied`). Checklist ini terpisah dari `status` produksi.

### 3.4 Membuat klip di generator (di luar tool)

Pengguna menyalin `prompt` tiap klip dari tool ke generator, lalu mengunggah hasilnya.

| Generator | Gambar awal tiap klip | File tambahan yang diunggah |
|---|---|---|
| Seedance | selalu gambar karakter final | bila suara sendiri: rekaman audio per klip (`file_audio`) |
| Flow / Gemini | klip 1 dari gambar karakter final; klip berikutnya dari frame terakhir klip sebelumnya | `frame_terakhir` tiap klip, supaya rantai bisa dilanjutkan bila satu klip dibuat ulang |

Status klip: `belum` → `jadi` atau `ulang`. Klip yang memuat huruf apa pun selain label asli produk ditandai `ulang`. Checklist `diterapkan_ke_ai` dicentang manual di samping tombol Salin untuk menandai prompt klip sudah dipakai ke generator; tidak mengubah `status`.

### 3.5 Editing dan publikasi

Data dari flow video pendek dipakai di sini:

| Pekerjaan | Sumber data |
|---|---|
| Gabung semua klip menjadi A-roll | `klip_video` berurutan |
| Timpa B-roll dari kata awal sampai kata akhir | `visual_plan.broll[]`: cari footage dengan kata kunci ID/EN dan link bukti, buat gambar dari `prompt-ai`, atau rekam sendiri produk (sesuai `jenis_aset`) |
| Teks di layar tiap klip | `visual_plan.klip[].teks-layar` |
| Subtitle | dibuat di editor (video AI sengaja tanpa huruf) |
| Ganti suara (Flow + suara sendiri) | audio hasil editing diubah lewat voice changer |
| Cover | `visual_plan.cover` |
| Unggah per platform | `caption_video.platform` |

**Diunggah setelah editing:** file video final, file cover, dan (opsional) status terbit per platform.
Setelah itu `konsep_video.tahap` menjadi `video_siap`, lalu `terbit`.

---

## 4. Rancangan tabel (usulan)

Tabel yang menyimpan file JSON memakai kolom umum yang sama dengan flow video pendek: `input`, `file_json`,
`status`, `diunggah_pada`, `diubah_pada`. Kolom berawalan `file_` berisi lokasi file media yang diunggah.

| Tabel | Relasi | Kolom khusus |
|---|---|---|
| `karakter_ai` | — | `nama`, `deskripsi`, `mode_referensi`, `prompt_utama`, `negative_prompt`, `anchor_karakter`, `file_referensi`, `file_sheet` |
| `produk_ai` | `produk_id` → produk (sama dengan `riset.produk_id`) | `jenis`, `nama`, `ukuran`, `isi`, `catatan`, `prompt_utama`, `negative_prompt`, `anchor_produk`, `file_foto_asli` (JSON daftar file), `file_sheet` |
| `pose_karakter` | `karakter_ai_id`, `induk_id` → `pose_karakter`, `produk_ai_id` (bila tahap `pegang`) | `tahap` (`matching`/`outfit`/`pegang`), `nama`, `prompt`, `rasio`, `file_referensi` (Gambar 2: pose atau pakaian), `file_hasil` |
| `video_influencer` | `konsep_video_id`, `pose_karakter_id`, `produk_ai_id` (opsional) | `generator`, `angle`, `pegang`, `demo`, `suara_sendiri`, `aset_suara`, `ciri_suara`, `jumlah_klip`, `file_video_final`, `file_cover` |
| `klip_video` | `video_influencer_id` | `urutan`, `label`, `waktu`, `durasi`, `gambar_awal`, `angle`, `prompt`, `status`, `diterapkan_ke_ai`, `file_video`, `file_audio`, `frame_terakhir` |

Isian form langkah 3-5 (`pakaian`, `kemiripan`, `bawahan`, `cara`) cukup disimpan di kolom `input` milik
`pose_karakter`. `klip_video` tidak punya `file_json` sendiri; file-nya disimpan sekali di `video_influencer`.

---

## 5. Aturan konsistensi

1. **Aset jangan ditimpa.** Semua pose dan video bergantung pada character sheet dan product sheet. Bila karakter atau
   produk dibuat ulang, buat baris baru, jangan menimpa yang lama, supaya video lama tetap bisa ditelusuri.
2. **Anchor dipakai verbatim.** `anchor_karakter` dan `anchor_produk` disalin apa adanya ke setiap form berikutnya.
   Jangan diringkas atau diterjemahkan.
3. **Produk harus sama.** `produk_ai` yang dipakai di pegang produk dan influencer video harus produk yang sama dengan
   `riset` milik konsep video itu.
4. **Pose sesuai funnel.** TOFU memakai pose tanpa produk, karena naskah dan visual planner TOFU dilarang menampilkan
   produk. MOFU/BOFU memakai pose tahap `pegang` bila bahan punya momen produk.
5. **Rasio vertikal.** Bahan dari visual planner selalu 9:16, jadi gambar karakter final juga harus vertikal 9:16.
   Tool memeriksa `pose_karakter.rasio` (dibaca dari ukuran file yang diunggah) sebelum membuka langkah video.
6. **Video jadi usang bila bahannya berubah.** Visual plan diunggah ulang → `video_influencer` ditandai `usang`
   (lihat tabel usang di flow video pendek). Pose final diganti → video lama tidak otomatis usang, tetapi video baru
   harus memakai pose baru.

---

## 6. Catatan prompt

Semua prompt di cabang ini sudah menghasilkan file JSON sesuai bagian 2 dan 3. Aturan amplopnya disusun oleh
`fileJsonTask()` di `lib/prompts/file-json.js` (versi bahasa Inggris, karena prompt cabang ini berbahasa Inggris),
sedangkan nama key tetap seperti di dokumen ini.

1. **Aturan isi prompt tetap berlaku.** Jumlah kata, urutan bagian, klausa larangan teks, dan balasan penolakan
   (misalnya "Lampirkan dulu gambar ...", "Naskah terlalu panjang ...") tidak berubah. Penolakan tetap dibalas di
   chat tanpa file.
2. **Kolom naskah influencer video menerima file JSON.** `dariJson()` di `lib/prompts/influencer-video.js` mengambil
   `bahan-influencer` dari `visual-planner.json`, potongan dari `naskah.json`, atau membuka nilai string yang disalin
   dari dalam file. Setelah itu `bacaNaskah()` mengenali bahan visual planner dari baris `RASIO VIDEO` seperti
   sebelumnya.
3. **Satu-satunya tulisan yang boleh tampil di video adalah label asli produk.** Teks di layar, subtitle, dan cover
   selalu ditambahkan saat editing dari data visual plan, bukan oleh generator video.
4. **Aset suara wajib di dua tempat.** `asetSuara` wajib di riset dan di influencer video builder. Ambil dari
   `riset.aset_suara` supaya persona suara di naskah dan di video sama.
