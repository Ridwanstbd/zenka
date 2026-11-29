# Flow Data Konversi

Dokumen ini memetakan data hasil dua prompt yang dipakai untuk mengubah calon konsumen menjadi pembeli dan pembeli
menjadi sumber testimoni:

1. WhatsApp series (`whatsapp-series`, cabang `fondasi`)
2. Pesan pemicu testimoni (`pesan-pemicu-testimoni`, cabang `konversi`)

Prinsip kerjanya sama dengan [flow video pendek](flow-video-pendek.md#0-prinsip-kerja): prompt tetap siap salin,
AI di chat milik pengguna menghasilkan **file JSON**, file itu diunggah ke tool lalu disimpan ke database. egos-api dan
egos-web tidak memanggil API AI dan tidak menyimpan API key. Amplop file mengikuti
[format yang sama](flow-video-pendek.md#2-format-file-json): `{"type": ..., "data": {...}}`, disusun oleh
`tugasFileJson()` di `lib/prompts/file-json.js`.

| Prompt | Nama file | `type` | Disimpan di |
|---|---|---|---|
| `whatsapp-series` | `whatsapp-series.json` | `whatsapp-series` | `whatsapp_series` |
| `pesan-pemicu-testimoni` | `pesan-pemicu-testimoni.json` | `pesan-pemicu-testimoni` | `pesan_testimoni` |

Kedua tool tidak bergantung pada konsep video. Hubungannya dengan data lain cukup lewat produk (`produk_id`), dan
untuk testimoni juga lewat riset (lihat 2.1).

---

## 1. WhatsApp series (`whatsapp-series`) → `whatsapp-series.json`

### 1.1 Isian form

| Kelompok | Kolom |
|---|---|
| Bisnis | `nama`, `niche`, `audiens` |
| Penawaran | `produk`, `jenis` (`fisik`/`digital`), `urgensi` |
| Gaya komunikasi | `gaya`, `sapaan`, `testi`, `keberatan` |
| Struktur series | `perlakuan` (`aktif`/`pasif`), `trigger`, `kata`, `jumlah` (`3`/`5`/`7`), `ab`, `qr`, `cabang`, `ops` |

Kolom kosong tampil di prompt sebagai `[isi ...]`, jadi teks pesan bisa memuat placeholder itu. Teks pesan juga
memakai placeholder `{nama}`, `{produk}`, `{nama_saya}`, dan `{testimoni}`. Simpan apa adanya; placeholder diisi saat
pesan dikirim.

### 1.2 Isi file

```json
{
  "type": "whatsapp-series",
  "data": {
    "pesan-trigger": ["...", "...", "..."],
    "link-trigger": "wa.me/{nomor_saya}?text=...",
    "pesan": [
      {
        "urutan": 1,
        "label": "Pesan 1 – Sapaan & Gali Kebutuhan",
        "waktu-kirim": "segera setelah calon konsumen mengirim pesan pertama",
        "tujuan": "...",
        "teks": "...",
        "variasi-b": "...",
        "balasan-cepat": [{ "respons": "Berapa harganya?", "balasan": "..." }]
      }
    ],
    "percabangan": { "tertarik": "...", "menunda": "...", "tidak-membalas": "..." },
    "tips-operasional": ["...", "..."]
  }
}
```

Key yang fiturnya tidak dicentang di form tetap ada dengan nilai `null`, supaya bentuk data selalu sama:

| Key | Terisi bila | Selain itu |
|---|---|---|
| `pesan-trigger`, `link-trigger` | `perlakuan = pasif` dan `trigger` dicentang | `null` |
| `pesan[].variasi-b` | `ab` dicentang (`teks` = variasi A) | `null` |
| `pesan[].balasan-cepat` | `qr` dicentang (2-3 objek) | `null` |
| `percabangan` | `cabang` dicentang | `null` |
| `tips-operasional` | `ops` dicentang | `null` |

### 1.3 Validasi saat unggah

- Jumlah `pesan` sama dengan `jumlah` di form, `urutan` berurutan dari 1.
- `teks` (dan `variasi-b`) tiap pesan maksimal 80 kata.
- `perlakuan = pasif`: `teks` pesan 1 tidak memuat `{nama}`.
- Key bernilai `null` sesuai tabel di atas; `balasan-cepat` berisi 2-3 objek bila terisi.
- `pesan-trigger` berisi 3 pesan, masing-masing maksimal 15 kata, dan memuat kata kunci `kata` bila diisi.

---

## 2. Pesan pemicu testimoni (`pesan-pemicu-testimoni`) → `pesan-pemicu-testimoni.json`

### 2.1 Isian form

`toko`, `produk`, `jenis`, `pembeli`, `status`, `gaya`, `panggilan`, `media`, `topik` (daftar centang), `jumlah`
(1-10 variasi), `maxk` (maksimal kalimat per pesan, 1-6), `catatan`.

`jenis` bernilai `kosmetik`, `suplemen`, `alat kesehatan`, atau `sensitif-pribadi` termasuk **produk teratur**:
prompt menambahkan aturan anti-klaim khasiat dan meminta pengingat internal.

Prompt ini membaca "knowledge di awal chat" (hasil Zenka Riset) untuk suara merek dan bahasa pembeli. Jalankan di chat
yang diawali hasil riset produk yang sama, misalnya teks knowledge yang disusun tool dari tabel `riset`.

### 2.2 Isi file

```json
{
  "type": "pesan-pemicu-testimoni",
  "data": {
    "pesan": [
      { "teknik": "A", "waktu-kirim": "...", "teks": "..." }
    ],
    "balasan": {
      "positif": "...",
      "keluhan": "...",
      "diam-3-hari": "..."
    },
    "pengingat": null
  }
}
```

| Key | Isi |
|---|---|
| `pesan[].teknik` | huruf teknik pemancing: A pengalaman, B perbandingan, C perbaikan, D momen, E tanpa pertanyaan |
| `pesan[].waktu-kirim` | kapan sebaiknya dikirim, sesuai status pesanan |
| `pesan[].teks` | teks pesan siap kirim |
| `balasan` | balasan untuk pembeli yang menjawab positif, menyampaikan keluhan, atau diam 3 hari |
| `pengingat` | produk teratur: pengingat bahwa testimoni berisi klaim khasiat hanya untuk internal; produk biasa: `null` |

### 2.3 Validasi saat unggah

- Jumlah `pesan` sama dengan `jumlah` di form; `teknik` salah satu dari A-E.
- Tiap `teks` tidak lebih dari `maxk` kalimat dan tidak memuat kata penggiring yang dilarang prompt:
  "manjur", "gacor", "mantap", "ampuh", "terbukti", "hasilnya luar biasa".
- `pengingat` terisi untuk produk teratur dan `null` untuk produk biasa.
- Produk teratur: periksa kalimat keselamatan "hentikan pemakaian dan kabari kami" di teks pesan, karena prompt
  mewajibkannya.

---

## 3. Rancangan tabel (usulan)

Kolom umum sama dengan flow video pendek: `id`, `input` (JSON isian form), `file_json` (isi file apa adanya),
`status`, `diunggah_pada`, `diubah_pada`.

| Tabel | Relasi | Kolom khusus |
|---|---|---|
| `whatsapp_series` | `produk_id` → produk (opsional) | `perlakuan`, `jenis_produk`, `jumlah_pesan`, `pesan` (JSON), `pesan_trigger` (JSON), `link_trigger`, `percabangan` (JSON), `tips_operasional` (JSON) |
| `pesan_testimoni` | `produk_id` → produk (opsional), `riset_id` → `riset` (opsional) | `jenis_produk`, `produk_teratur`, `status_pesanan`, `media`, `pesan` (JSON), `balasan` (JSON), `pengingat` |

Satu produk boleh punya banyak series dan banyak set pesan testimoni, misalnya satu per perlakuan (aktif/pasif) atau
per status pesanan.

---

## 4. Catatan

- Form WhatsApp series dan pesan pemicu testimoni sudah menyimpan seluruh isiannya di browser (`simpan` di
  `lib/tools.js`). Itu hanya kenyamanan di browser; data yang dipakai bersama tetap yang diunggah ke database.
- Pada perlakuan `aktif`, data calon konsumen (nama dan nomor dari form) dikirim worker ke bot Telegram. Penyimpanan
  data calon konsumen itu di luar cakupan dokumen ini; yang disimpan di sini hanya template series-nya.
