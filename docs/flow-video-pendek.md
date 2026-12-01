# Flow Data Video Pendek

Dokumen ini memetakan aliran data untuk **tool pembuat konsep video** yang akan dibangun nanti.
Yang disimpan ke database adalah **file JSON hasil jawaban AI** dari empat prompt Zenka:

1. Riset audiens dan strategi funnel (`riset`)
2. Caption video pendek (`caption-video-pendek`)
3. Naskah video pendek (`naskah-video-pendek`)
4. Visual planner video pendek (`visual-planner-video-pendek`)

Hasil akhirnya, `bahan-influencer` dari visual planner, menjadi bahan utama cabang AI influencer.
Kelanjutannya ada di [flow-ai-influencer.md](flow-ai-influencer.md).

---

## 0. Prinsip kerja

- **Prompt tetap siap salin.** Pengguna mengisi form, menyalin prompt, lalu menempelnya ke chat AI miliknya sendiri
  (ChatGPT, Gemini, atau Claude).
- **Tanpa API key.** egos-api dan egos-web tidak memanggil API AI dan tidak menyimpan kredensial apa pun.
  Semua pekerjaan AI terjadi di akun chat AI pengguna.
- **Hasil prompt berupa file JSON.** AI diminta membuat satu file `.json` (pola yang sudah dipakai `riset.json`).
  Pengguna mengunggah file itu ke tool, lalu tool memvalidasi dan menyimpannya.

```
1. Isi form ──► 2. Salin prompt ──► 3. Tempel di chat AI ──► 4. AI membuat file .json
                                                                      │
          6. Tool memvalidasi & menyimpan ke database ◄── 5. Unggah file ke tool
```

Ketentuan unggah:
- Tool menerima file `.json` **atau** teks JSON yang ditempel. Teks dipakai bila chat AI tidak bisa membuat file dan
  hanya menampilkan JSON di code block.
- Bila AI menolak mengerjakan (misalnya naskah gagal ditulis karena urutan salah), AI tidak membuat file, jadi tidak
  ada yang diunggah. Tool tidak perlu menyimpan penolakan.
- Bila validasi gagal, tool menampilkan daftar kesalahannya. Pengguna bisa meminta AI di chat yang sama
  memperbaiki file-nya, lalu mengunggah ulang.
- Data tersimpan ditampilkan di halaman konsep dengan tombol salin, supaya bisa ditempel ke form prompt berikutnya.

---

## 1. Gambaran alur

```mermaid
flowchart TD
  R["Riset<br/>riset.json"] -->|target-strategi, awesome-description| T["Topik video pendek<br/>20 ide VH (teks)"]
  T -->|1 ide dipilih| K[("konsep_video")]
  K -->|judul, funnel, gaya, CTA| C["Caption<br/>caption.json"]
  C -->|frasa-fokus| N["Naskah<br/>naskah.json"]
  K -->|judul, Alasan + Bukti, funnel, gaya, CTA| N
  N -->|potongan| V["Visual planner<br/>visual-planner.json"]
  V -->|bahan-influencer| AI["Influencer video builder<br/>(flow-ai-influencer.md)"]
  R -->|aset suara| AI
  C -.->|caption per platform| PUB["Publikasi"]
```

| Urutan | Prompt | Isian form diambil dari | File hasil | Disimpan di |
|---|---|---|---|---|
| 1 | `riset` | diisi pengguna | `riset.json` | `riset` |
| 2 | `topik-video-pendek` | `riset` | — (teks di chat) | 1 ide terpilih menjadi `konsep_video` |
| 3 | `caption-video-pendek` | `konsep_video` | `caption.json` | `caption_video` |
| 4 | `naskah-video-pendek` | `konsep_video` (+ frasa fokus dari caption di chat yang sama) | `naskah.json` | `naskah_video` |
| 5 | `visual-planner-video-pendek` | `naskah_video` | `visual-planner.json` | `visual_plan` |
| 6 | `influencer-video` | `visual_plan` + `riset` | lihat flow AI influencer | lihat flow AI influencer |

### Satuan data

- **1 riset = 1 produk.** Satu riset dipakai oleh banyak konsep video.
- **1 konsep video = 1 ide topik**, berisi tepat 1 caption, 1 naskah, dan 1 visual plan yang aktif.
  Bila salah satu file diunggah ulang, versi lama boleh disimpan sebagai riwayat, tetapi hanya satu yang aktif.

---

## 2. Format file JSON

Semua file memakai amplop yang sama dengan `riset.json`:

```json
{
  "type": "<jenis file>",
  "data": { }
}
```

Aturan yang berlaku untuk semua file (sama dengan aturan di prompt riset):
- isi file hanya JSON, berindentasi (bukan satu baris), tanpa teks lain dan tanpa pagar markdown;
- escape: baris baru → `\n`, tanda kutip → `\"`, backslash → `\\`;
- nama key memakai kebab-case, mengikuti `riset.json`. Kolom database memakai snake_case
  (`target-strategi` → `target_strategi`).

| Prompt | Nama file | `type` |
|---|---|---|
| `riset` | `riset.json` | `reasearch` |
| `caption-video-pendek` | `caption.json` | `caption-video-pendek` |
| `naskah-video-pendek` | `naskah.json` | `naskah-video-pendek` |
| `visual-planner-video-pendek` | `visual-planner.json` | `visual-planner-video-pendek` |

`type` dipakai tool untuk menolak file yang diunggah di langkah yang salah, misalnya `naskah.json` diunggah di
langkah caption. `type` file baru sama dengan slug prompt-nya; hanya riset yang memakai `reasearch`
(lihat [bagian 7](#7-catatan-prompt)).

Amplop yang sama dipakai prompt karakter AI ([flow-ai-influencer.md](flow-ai-influencer.md)) serta WhatsApp series
dan pesan pemicu testimoni ([flow-konversi.md](flow-konversi.md)).

Aturan amplop untuk prompt caption, naskah, dan visual planner disusun oleh `tugasFileJson()` di
`lib/prompts/file-json.js`, termasuk cadangan "tampilkan JSON di satu code block ```json" bila chat AI tidak bisa
membuat file. Prompt riset masih memakai aturannya sendiri di `lib/prompts/riset.js`.

---

## 3. Detail per langkah

### 3.1 Riset (`riset`) → `riset.json`

**Isian form** (semua wajib): `produk`, `deskripsi`, `asetSuara`. Ketiganya juga disimpan, karena file JSON tidak
memuatnya.

**Isi file** (format yang sudah berlaku sekarang):

```json
{
  "type": "reasearch",
  "data": {
    "target-strategi": "Target pasar ... Identitas akun ... Audiens ... Strategi TOFU ... MOFU ... BOFU ... Referensi ...",
    "awesome-description": "Headline ... Manfaat Andalan ... Dan Masih Banyak Keuntungan Lainnya ... Spesifikasi Lengkap ..."
  }
}
```

| Key | Isi |
|---|---|
| `target-strategi` | 1 baris asumsi target pasar, identitas akun (nama akun, bio maksimal 150 karakter beserta jumlahnya), audiens, strategi TOFU/MOFU/BOFU (MOFU dengan jurnal judul + URL), referensi bernomor |
| `awesome-description` | deskripsi penjualan Level 3: headline, 3-5 manfaat andalan, manfaat tambahan, spesifikasi lengkap |

**Validasi:** `type` persis `"reasearch"`; kedua key ada dan tidak kosong. Bila isinya memuat
"belum terverifikasi, perlu dicari manual", simpan dengan tanda `referensi_terverifikasi = false`.

**Dipakai oleh:**
- Topik video pendek: `produk` ← `riset.produk`, `riset` ← `target_strategi`, `ground` ← `awesome_description`.
- Pesan pembuka chat konsep (lihat [bagian 4](#4-urutan-di-chat-ai)).
- Influencer video builder: `asetSuara` ← `riset.aset_suara`.

### 3.2 Topik video pendek (`topik-video-pendek`): penghubung

Topik tidak menghasilkan file dan tidak wajib disimpan. Pengguna memilih 1 dari 20 ide di chat, lalu menempelkan
3 barisnya ke tool untuk membuat konsep video:

```
VH1T1 Judul ide
- Alasan: [KESALAHAN-UMUM] 1 kalimat
- Bukti: 1 kalimat
```

| Kolom `konsep_video` | Cara mengambil dari 3 baris itu |
|---|---|
| `kode` | `VH1T1`, regex `^VH(\d+)([TMB])(\d+)\s+(.+)$` |
| `funnel` | huruf ke-2 kode: `T` = TOFU, `M` = MOFU, `B` = BOFU |
| `judul` | sisa baris pertama setelah kode |
| `tag_jenis` | tag di awal Alasan, mis. `KESALAHAN-UMUM` (salah satu dari 10 tag di `lib/prompts/ragam-angle.js`) |
| `alasan` | baris Alasan **utuh termasuk tag**-nya |
| `bukti` | baris Bukti |

Pengguna juga mengisi pengaturan bersama konsep: `durasi`, `sapaan`, `gaya`, `ajakan`, `ajakanCustom`.

Opsional untuk nanti: topik juga bisa diubah menghasilkan `topik.json` berisi 20 ide supaya tersimpan sebagai bank ide.

### 3.3 Caption video pendek (`caption-video-pendek`) → `caption.json`

**Isian form:**

| Kolom form | Asal |
|---|---|
| `judul` (wajib) | `konsep_video.judul` |
| `funnel` | `konsep_video.funnel` |
| `durasi`, `sapaan`, `gaya`, `ajakan`, `ajakanCustom` | `konsep_video` (sama persis dengan yang dipakai di naskah) |

**Isi file:**

```json
{
  "type": "caption-video-pendek",
  "data": {
    "judul": "judul topik persis seperti di prompt",
    "frasa-fokus": "cara merawat kulit kering",
    "tiktok": { "caption": "...", "hashtag": ["#...", "#...", "#..."] },
    "instagram-reels": { "caption": "...", "hashtag": ["#...", "#...", "#...", "#...", "#..."] },
    "facebook-reels": { "caption": "...", "hashtag": ["#...", "#..."] },
    "threads": { "caption": "... #topictag" },
    "youtube-shorts": {
      "judul": "cara merawat kulit kering ...",
      "caption": "...",
      "hashtag": ["#shorts", "#...", "#..."]
    },
    "kategori-youtube": "Education",
    "tag-youtube": "cara merawat kulit kering, tag kedua, ..."
  }
}
```

`tag-youtube` sengaja berupa satu string siap tempel ke YouTube Studio, karena batas 500 karakternya dihitung
termasuk koma dan spasi.

**Validasi:**
- `judul` sama dengan `konsep_video.judul` (mencegah file konsep lain terunggah di sini).
- Jumlah hashtag: TikTok 3, Instagram Reels 5, Facebook Reels 2, YouTube Shorts 3 dan salah satunya `#shorts`;
  Threads tepat 1 topic tag di dalam caption. Semua hashtag huruf kecil.
- `frasa-fokus` ada di 80 karakter pertama kelima caption, di awal judul YouTube, dan sama dengan tag pertama
  `tag-youtube`.
- Judul YouTube ≤ 60 karakter tanpa hashtag; `tag-youtube` ≤ 500 karakter.
- `kategori-youtube` salah satu dari 14 kategori resmi YouTube yang tertulis di prompt.

**Dipakai oleh:** naskah (frasa fokus), dan publikasi setelah video jadi (caption per platform).

### 3.4 Naskah video pendek (`naskah-video-pendek`) → `naskah.json`

**Isian form:**

| Kolom form | Asal |
|---|---|
| `judul` (wajib) | `konsep_video.judul` |
| `alasan` (wajib) | `konsep_video.alasan` + baris baru + `konsep_video.bukti`. Tag di awal Alasan wajib ikut, karena prompt membaca angle dari tag itu |
| `funnel` | `konsep_video.funnel` |
| `durasi`, `sapaan`, `gaya`, `ajakan`, `ajakanCustom` | `konsep_video` |

Frasa fokus tidak punya kolom form. AI membacanya dari caption di chat yang sama, jadi prompt naskah wajib
ditempel tepat setelah AI selesai menjawab prompt caption (lihat bagian 4).

**Isi file:**

```json
{
  "type": "naskah-video-pendek",
  "data": {
    "judul": "judul topik persis seperti di prompt",
    "frasa-fokus": "cara merawat kulit kering",
    "naskah-utuh": "satu paragraf naskah ...",
    "estimasi": "Durasi aktual 64 detik (8 klip × 8 detik), 156 kata.",
    "durasi-aktual": 64,
    "jumlah-kata": 156,
    "potongan": [
      { "waktu": "00:00-00:08", "teks": "..." },
      { "waktu": "00:08-00:16", "teks": "..." }
    ]
  }
}
```

Durasi pilihan dibulatkan ke atas ke kelipatan 8 detik (1 potongan = 1 klip 8 detik):

| Durasi pilihan | `durasi-aktual` | Jumlah `potongan` | Target kata | Batas kata (diterima influencer video) |
|---|---|---|---|---|
| 30 Detik | 32 | 4 | 76-80 | 70-90 |
| 60 Detik | 64 | 8 | 152-160 | 140-170 |
| 90 Detik | 96 | 12 | 228-240 | 210-250 |

**Validasi:**
- `judul` sama dengan konsep; `frasa-fokus` sama dengan `caption_video.frasa_fokus`.
- `durasi-aktual` dan jumlah `potongan` sesuai `konsep_video.durasi`; `waktu` berurutan dalam langkah 8 detik
  tanpa celah, dimulai `00:00-00:08`.
- Semua `teks` potongan disambung (spasi dinormalkan) sama dengan `naskah-utuh`.
- `frasa-fokus` muncul tepat 1 kali di `naskah-utuh` dan tidak di kalimat pertama (hook).
- Jumlah kata dihitung ulang oleh tool (angka `jumlah-kata` dari AI hanya pembanding) dan harus masuk kolom
  "Batas kata".

**Disimpan juga:** `blok_potongan`, yaitu gabungan `waktu + spasi + teks` per baris. Teks ini yang disalin ke form
visual planner.

**Dipakai oleh:** visual planner (`blok_potongan`).

### 3.5 Visual planner video pendek (`visual-planner-video-pendek`) → `visual-planner.json`

**Isian form:** `naskah` (wajib) ← `naskah_video.blok_potongan`. Kolom ini juga menerima isi `naskah.json` utuh:
penyusun prompt (`bacaPotongan()`) mengubah key `potongan` menjadi baris `waktu teks` sebelum dimasukkan ke prompt.

**Isi file:**

```json
{
  "type": "visual-planner-video-pendek",
  "data": {
    "funnel": "MOFU",
    "klip": [
      {
        "waktu": "00:00-00:08",
        "teks": "potongan naskah verbatim",
        "teks-layar": "...",
        "gerak-tangan": "...",
        "intonasi": "...",
        "ekspresi": "Menghadap kamera, ...",
        "momen-produk": "-"
      }
    ],
    "broll": [
      {
        "kata-awal": "...",
        "kata-akhir": "...",
        "transkrip": "...",
        "sumber-visual": "Stok B-Roll",
        "wajib-tampil": "...",
        "kata-kunci-id": ["...", "..."],
        "kata-kunci-en": ["...", "..."],
        "link-bukti": "https://...",
        "prompt-ai": "Tidak Perlu AI, Cari Footage di Internet dengan Kata Kunci"
      }
    ],
    "cover": {
      "konsep": "...",
      "teks-overlay": "...",
      "prompt-ai": "Tidak Perlu AI"
    },
    "bahan-influencer": "RASIO VIDEO: 9:16 vertikal penuh (1080x1920), ...\n\n00:00-00:08 ... [Ekspresi: Menghadap kamera, ... | Tangan: ... | Intonasi: ... | Produk: ...]\n00:08-00:16 ...",
    "prompt-motion-graphic": "Buatkan video talking head dengan motion graphic.\nSemua transisi dan visual video dibuat mengacu pada video referensi style yang saya lampirkan di chat ini.\nUrutan konten:\nSegmen 1: ...\nSegmen 2: ..."
  }
}
```

Catatan isi:
- `funnel` adalah funnel yang disimpulkan AI. Tool membandingkannya dengan `konsep_video.funnel`.
- `broll` berupa array kosong `[]` bila tidak ada bagian transkrip yang ditimpa.
- `link-bukti` berisi `"-"` bila tidak ada link gambar yang terverifikasi.
- `sumber-visual` salah satu dari: Stok B-Roll, Gambar AI, Tangkapan Layar, Shot Produk, Demo Produk.
- `bahan-influencer` adalah blok teks utuh, termasuk baris `RASIO VIDEO`, dengan `\n` sebagai pemisah baris.
- `prompt-motion-graphic` adalah prompt optimasi video talking head + motion graphic dalam SATU string siap tempel ke chat pembuat video: diawali "Buatkan video talking head dengan motion graphic.", mengacu pada video referensi style yang dilampirkan di chat, lalu "Urutan konten:" dan satu baris `Segmen N` per potongan naskah. Komposisi menggabungkan motion graphic dan avatar AI yang berbicara; format portrait, tanpa musik latar, SFX ringan tidak boleh menimpa voiceover karakter. Jumlah segmen wajib sama dengan jumlah potongan naskah; tiap segmen memakai klip, B-roll, dan cover dari visual planner ini.

Tool menurunkan kolom `jenis_aset` tiap B-roll dari `prompt-ai`:

| Isi `prompt-ai` | `jenis_aset` |
|---|---|
| `Tidak Perlu AI, Cari Footage di Internet dengan Kata Kunci` | `cari_footage` |
| `Tidak Perlu AI, Rekam Sendiri Produk Asli` | `rekam_produk` |
| prompt berbahasa Inggris | `generate_ai` |

**Validasi:**
- Jumlah `klip` sama dengan jumlah potongan naskah; `waktu` dan `teks` tiap klip sama persis dengan potongannya.
- `klip[0].teks-layar` sama dengan `cover.teks-overlay`.
- `kata-awal` dan `kata-akhir` tiap B-roll ada di transkrip; B-roll urut sesuai transkrip dan tidak tumpang tindih.
- Funnel TOFU: semua `momen-produk` dan elemen `Produk:` di `bahan-influencer` berisi `-`, dan tidak ada B-roll
  dengan sumber Shot Produk atau Demo Produk.
- `bahan-influencer` diawali baris `RASIO VIDEO`, jumlah baris bertimestamp sama dengan jumlah potongan, dan
  `Ekspresi` baris pertama diawali `Menghadap kamera`.
- `prompt-motion-graphic` wajib ada dan tidak kosong, serta memuat penanda `Segmen 1` sampai `Segmen N` berurutan
  dengan N = jumlah potongan naskah (4/8/12).

**Dipakai oleh:**
- Influencer video builder: `bahan_influencer` (disalin utuh ke form, lihat bagian 7).
- Editing: `broll`, `klip[].teks_layar`, `cover`.
- Pembuatan video talking head + motion graphic: `prompt_motion_graphic` (disalin utuh ke chat pembuat video, dengan video referensi style dilampirkan di chat yang sama).

---

## 4. Urutan di chat AI

Prompt caption, naskah, dan visual planner membaca konteks dari riwayat chat: hasil riset sebagai "knowledge di awal
chat", angle dari ide di riwayat, dan (khusus naskah) frasa fokus dari jawaban caption tepat sebelumnya. Karena semua
prompt ditempel manual, urutan di chat menentukan hasilnya.

**Satu chat AI per konsep video**, dengan urutan:

| Pesan | Isi yang ditempel | File yang diunggah ke tool |
|---|---|---|
| 1 | **Knowledge konsep**: teks siap salin dari tool (lihat di bawah) | — |
| 2 | Prompt caption | `caption.json` |
| 3 | Prompt naskah, **tepat setelah** jawaban caption | `naskah.json` |
| 4 | Prompt visual planner | `visual-planner.json` |

Knowledge konsep disusun tool dari data tersimpan, tanpa AI:

```
INSTRUKSI UNTUK AI (WAJIB DITAATI): Jadikan seluruh isi pesan ini sebagai knowledge/konteks utama di chat ini. Gunakan Produk, Target & Strategi, Awesome Description, serta Topik terpilih (judul, alasan, bukti) di bawah sebagai sumber kebenaran. Jangan minta saya mengulang data ini; pakai knowledge ini saat menjawab dan saat menyusun caption, naskah, dan visual planner.

HASIL ZENKA RISET
Produk: {riset.produk}
{riset.target_strategi}

AWESOME DESCRIPTION
{riset.awesome_description}

TOPIK TERPILIH
Judul topik: {konsep_video.judul}
Kode: {konsep_video.kode}
- Alasan: {konsep_video.alasan}
- Bukti: {konsep_video.bukti}
```

Bila salah satu langkah diulang, ulangi juga langkah sesudahnya di chat yang sama, mulai dari caption bila frasa
fokus ikut berubah. Riset dan topik boleh dikerjakan di chat lain.

---

## 5. Rancangan tabel (usulan)

Kolom umum setiap tabel yang menyimpan file JSON:

| Kolom umum | Keterangan |
|---|---|
| `id` | primary key |
| `input` | JSON nilai isian form yang disiapkan tool untuk langkah itu (yang disalin pengguna ke form prompt) |
| `file_json` | isi file JSON apa adanya, supaya bisa dibaca ulang bila format berubah |
| `status` | `aktif`, `usang`, `riwayat` |
| `diunggah_pada`, `diubah_pada` | waktu |

Kolom khusus tiap tabel:

| Tabel | Relasi | Kolom khusus |
|---|---|---|
| `riset` | `produk_id` → produk (opsional, mis. `products.id` di egos-api) | `produk`, `deskripsi`, `aset_suara`, `target_strategi`, `awesome_description`, `referensi_terverifikasi` |
| `konsep_video` | `riset_id` → `riset` | `kode`, `judul`, `funnel`, `tag_jenis`, `alasan`, `bukti`, `durasi`, `sapaan`, `gaya`, `ajakan`, `ajakan_custom`, `tahap` |
| `caption_video` | `konsep_video_id` → `konsep_video` | `frasa_fokus`, `platform` (JSON: tiktok, instagram-reels, facebook-reels, threads, youtube-shorts), `kategori_youtube`, `tag_youtube` |
| `naskah_video` | `konsep_video_id` → `konsep_video` | `naskah_utuh`, `estimasi`, `jumlah_kata` (hitungan tool), `durasi_aktual`, `potongan` (JSON), `blok_potongan` |
| `visual_plan` | `konsep_video_id` → `konsep_video` | `funnel_ai`, `klip` (JSON), `broll` (JSON, plus `jenis_aset` per item), `cover` (JSON), `bahan_influencer` |

`konsep_video` tidak punya `file_json` karena dibuat dari 3 baris ide yang ditempel, bukan dari file.

`konsep_video.tahap` mencatat posisi konsep di alur:
`draf` → `caption_siap` → `naskah_siap` → `visual_siap` → `video_diproses` → `video_siap` → `terbit`.
Tiga tahap terakhir diisi oleh flow AI influencer.

Bila format JSON suatu prompt berubah besar di kemudian hari, tambahkan key `"versi"` di amplop file
(file tanpa `versi` dianggap versi 1), supaya tool tahu cara membacanya.

---

## 6. Aturan konsistensi antar-langkah

1. **Satu sumber untuk pengaturan bersama.** `funnel`, `durasi`, `sapaan`, `gaya`, `ajakan` disimpan di
   `konsep_video` dan dipakai sama persis di form caption dan naskah. Durasi menentukan jumlah potongan naskah,
   jumlah klip visual planner, dan jumlah klip video.
2. **Urutan unggah wajib.** Tool hanya membuka unggah naskah bila caption sudah tersimpan, visual planner bila naskah
   sudah tersimpan, dan influencer video bila visual plan sudah tersimpan.
3. **Hasil turunan jadi usang bila sumbernya diunggah ulang.**

   | Yang diunggah ulang / diubah | Ditandai `usang` |
   |---|---|
   | riset | tidak otomatis; beri peringatan di konsep yang memakai riset itu |
   | caption (frasa fokus bisa berubah) | naskah, visual plan, video |
   | naskah | visual plan, video |
   | visual plan | video |
   | pengaturan bersama di `konsep_video` | caption, naskah, visual plan, video |

---

## 7. Catatan prompt

Prompt di `lib/prompts/` sudah disesuaikan dengan dokumen ini:

- Caption, naskah, dan visual planner menghasilkan `caption.json`, `naskah.json`, dan `visual-planner.json` dengan
  struktur di bagian 3. Pemeriksaan isi yang sudah ada (jumlah hashtag, jumlah kata, timestamp, dan lain-lain)
  tetap berlaku untuk isi key-nya.
- Naskah membaca frasa fokus dari key `frasa-fokus` di `caption.json` terbaru. Untuk caption format lama (teks
  berbagian), ia tetap bisa mencarinya di 80 karakter pertama tiap caption. Syarat "pesan sebelumnya harus perintah
  caption" tetap berlaku, dan bila gagal AI hanya membalas pesan gagal tanpa membuat file.
- Visual planner menulis `funnel` yang ia simpulkan, dan menerima isi `naskah.json` utuh di kolom `naskah`.
- Prompt topik video pendek masih menjawab berupa teks di chat (lihat bagian 3.2).

Hal yang perlu diingat saat membangun tool:

1. **Ejaan `"reasearch"`** di `riset.json` sudah dipakai prompt riset. Tool harus menerimanya apa adanya. Bila nanti
   ingin dibetulkan menjadi `research`, ubah prompt dan validasi tool bersamaan, dan biarkan tool tetap menerima ejaan
   lama untuk file yang sudah ada.
2. **Ada dua arti "frasa fokus".** Di caption dan naskah artinya frasa SEO 2-5 kata yang *tidak boleh* ada di hook.
   Di visual planner, "frasa fokus" adalah 3-6 kata inti hook untuk teks overlay. Simpan terpisah:
   `caption_video.frasa_fokus` dan `visual_plan.cover.teks-overlay`.
3. **`bahan-influencer` harus utuh.** Influencer video builder mengenali bahan dari visual planner lewat baris
   `RASIO VIDEO`. Bila baris itu hilang, jumlah klip kembali mengikuti kolom durasi dan naskah dipotong di akhir
   kalimat, sehingga klip tidak lagi sejajar dengan posisi B-roll. Kolom naskah di influencer video builder menerima
   isi `visual-planner.json` utuh, atau nilai `bahan-influencer` yang disalin dari dalam file (dengan `\n` masih
   berupa teks); keduanya dibaca otomatis.
