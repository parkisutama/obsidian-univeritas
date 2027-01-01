# Handoff T05 · kamus

- ID/peran/model: T05, L (domain/UI), agen `/root/dictionary` (Codex GPT-6; varian katalog tidak tersedia dalam konteks agen).
- Batas berkas: `src/domain/Dictionary.ts`, `tests/dictionary.test.ts`, `tasks/handoff-T05.md` saja.
- Kondisi awal: `src/domain/Model.ts` tersedia dengan `Dictionary`, `PropertyDefinition`, dan `ValueOption`; T05 belum memiliki modul maupun tes. Direktori plugin terlihat sebagai tidak terlacak di Git induk, dan ada perubahan lokal di luar cakupan tugas (`../.gitignore`, dokumentasi tetangga, serta direktori tetangga); tidak disentuh.
- Target verifikasi: `pnpm exec vitest run tests/dictionary.test.ts`; `pnpm typecheck`.
- Implementasi: tambah properti dengan ID acak yang dapat diinjeksi, storage/editor teks, dan penolakan ID/kunci duplikat. Normalisasi kunci menggunakan NFC dan huruf kecil sambil mempertahankan ejaan. Pencarian mencocokkan substring key/label tanpa peka kapitalisasi dan NFC. Lookup opsi mencocokkan properti melalui key lalu nilai opsi secara persis dalam properti itu.
- Bukti: `pnpm exec vitest run tests/dictionary.test.ts` lulus (3 tes); `pnpm typecheck` lulus.
- Berikutnya: koordinator meninjau dan mengintegrasikan T05 bersama fixture T06, lalu melanjutkan UI T07. Tes tidak mengklaim penyetaraan aksen: NFC menyatukan bentuk Unicode tersusun/terurai, tetapi `resume` tetap berbeda dari `résumé`.
