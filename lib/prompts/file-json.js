import "server-only";

// Aturan bersama untuk prompt yang hasilnya berupa file JSON (pola riset.json):
// amplop { "type", "data" }, rapi berindentasi, isi file hanya JSON.
// File ini diunggah ke tool pembuat konsep video lalu disimpan ke database
// (lihat docs/flow-video-pendek.md dan docs/flow-ai-influencer.md).

// kerangka = objek contoh struktur file; nilai "type"-nya dipakai di aturan.
export function tugasFileJson(namaFile, kerangka) {
  return [
    "Langsung hasilkan file " +
      namaFile +
      " berisi JSON yang rapi dan berindentasi seperti kerangka di bawah (BUKAN single-line), dengan struktur persis:",
    JSON.stringify(kerangka, null, 2),
    '- Key "type" WAJIB bernilai persis "' +
      kerangka.type +
      '"; semua key isi berada di dalam objek "data".',
    "- Escape di dalam string: newline → \\n, double quote → \\\", backslash → \\\\.",
    "- Isi file hanya JSON: TIDAK ADA teks lain, TIDAK ADA markdown code block.",
    "- Jika kamu tidak bisa membuat file, tampilkan JSON yang sama persis di chat dalam SATU code block ```json, tanpa teks lain sebelum atau sesudahnya.",
  ];
}

// Versi bahasa Inggris untuk prompt cabang karakter AI.
export function fileJsonTask(fileName, skeleton) {
  return [
    "Create the file " +
      fileName +
      " directly, containing neatly indented JSON (NOT single-line) with exactly this structure:",
    JSON.stringify(skeleton, null, 2),
    '- The key "type" MUST be exactly "' +
      skeleton.type +
      '"; every content key sits inside the "data" object.',
    "- Escape inside strings: newline → \\n, double quote → \\\", backslash → \\\\.",
    "- The file contains only JSON: no other text and no markdown code fence.",
    "- If you cannot create files, show the exact same JSON in the chat inside ONE ```json code block, with no text before or after it.",
  ];
}

// Membaca isi kolom form yang ditempel dari file JSON hasil prompt Zenka.
// Mengembalikan hasil JSON.parse (objek atau string), atau undefined bila bukan JSON.
// Pagar ```json ikut dibuang, dan nilai string yang disalin dari dalam file tanpa
// tanda kutip (\n masih berupa teks) juga dibuka.
export function uraiJson(teks) {
  const coba = (s) => {
    try {
      return JSON.parse(s);
    } catch {
      return undefined;
    }
  };
  const t = teks.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const hasil = coba(t);
  if (hasil !== undefined) return hasil;
  if (!t.includes("\n") && t.includes("\\n")) return coba('"' + t + '"');
  return undefined;
}

// Key "potongan" dari naskah.json menjadi baris "00:00-00:08 teks", atau null bila tidak ada.
export function barisPotongan(json) {
  const potongan = json?.data?.potongan;
  if (!Array.isArray(potongan) || !potongan.length) return null;
  return potongan
    .map((p) => String(p?.waktu ?? "").trim() + " " + String(p?.teks ?? "").trim())
    .join("\n");
}
