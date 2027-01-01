# T53 · Perluasan tampilan properti ke Obsidian Bases bawaan

**Selesai, 1 Januari 2027.** T53–T59 terpasang dan diverifikasi. Lihat hasil di bagian akhir dan [QA](../docs/qa.md#tampilan-properti-di-bases-bawaan-t53t59).

**Status awal, 1 Januari 2027.** Diskusi kelayakan selesai. T53–T59 adalah usulan urutan kerja. Investigasi native, implementasi, dan pengujian khusus Bases belum dimulai. Koordinator berikutnya memulai T53. Belum ada delegasi atau model yang ditugaskan.

## Tujuan produk

Terapkan definisi visual kamus Unitie pada Table, Cards, dan List bawaan Obsidian Bases. Pengguna tetap bekerja di view yang sudah mereka pakai. Fokus pada Unitie sebagai pengelola metadata mandiri. Integrasi konsumen API v1 adalah pekerjaan terpisah yang sudah selesai. Hindari ketergantungan pada Unimian, Pretty Properties, atau Property Presets. Dokumentasi produk harus berlaku umum bagi pengguna Obsidian.

## Kondisi awal dan rujukan

- Baca [AGENTS.md](../AGENTS.md), [status tugas](todo.md), catatan serah terima aktif, [spesifikasi](../Unitie.md) dan [QA](../docs/qa.md). Periksa git status serta berkas baru. Banyak perubahan sesi sebelumnya belum dikomit, termasuk penggantian Workspace dengan Settings. Pertahankan pekerjaan lokal. T43 masih terbuka di daftar tugas dengan catatan QA terpisah.
- T44–T52 tercatat selesai. Build sebelumnya terpasang di Univault. Bukti terakhir mencatat Obsidian Desktop 1.16.2 dan 428 tes Unitie lulus. Jalankan ulang untuk menentukan kondisi saat sesi baru. Analisis gap terdahulu mendahului implementasi T44–T52.
- [PropertyValues](../src/ui/PropertyValues.ts) memantau markdown dan file-properties, mencari baris metadata native, dan membersihkan dekorasi. [PropertyPresentation](../src/ui/PropertyPresentation.ts) menangani progres 0–100, format tanggal dan visibilitas catatan. Lihat juga [Values](../src/domain/Values.ts), [Model](../src/domain/Model.ts), [editor properti](../src/ui/PropertyPage.ts), [main](../src/main.ts) dan [CSS](../src/styles/index.css).
- [API v1](../docs/metadata-api.md) memberi konsumen eksternal lookup baca-saja. Gunakan model internal untuk aturan visual Unitie. Settings memakai tab atas, kontrol properti langsung terlihat, dan hover mengikuti seluruh kartu.

## T53 · Investigasi sebelum mengubah produk

1. Periksa SDK yang terpasang dan dokumentasi resmi. Pemeriksaan awal menemukan registerBasesView untuk view khusus. Hook publik yang mengubah renderer sel bawaan belum ditemukan. Verifikasi kembali. Dekorasi DOM merupakan hipotesis teknis yang perlu dibuktikan.
2. Gunakan Base dan catatan sintetis di folder QA sementara. Uji [Table](https://obsidian.md/help/bases/views/table), [Cards](https://obsidian.md/help/bases/views/cards) dan [List](https://obsidian.md/help/bases/views/list), termasuk Base tertanam jika tersedia. Periksa cara mengidentifikasi view bawaan, kunci properti asli, nilai mentah, mode edit, dan penggunaan ulang elemen saat scroll atau filter berubah.
3. Bedakan properti note, file, formula, ringkasan, dan judul kolom yang diganti pengguna. Uji dua kunci dengan nilai sama tetapi warna berbeda, teks, daftar, tag, angka, tanggal, nilai asing dan kosong. Bila identitas ambigu, lewati dekorasi. Hindari menebak dari label atau teks tampilan.
4. Catat bukti per view di docs/qa.md. Ukur apakah identitas masih benar setelah sort, filter, edit dan scroll. Tentukan permukaan yang aman. Mulai dari Table bila identitas sel terbukti stabil. Catat keterbatasan setiap view lainnya secara terpisah.

## Urutan lanjutan yang diusulkan

| Tugas | Hasil yang perlu dibuktikan |
| --- | --- |
| T54 | Pisahkan pemetaan kunci dan nilai ke gaya dari adapter tiap view. Pakai ulang logika kamus. Hindari pemindaian vault atau pembacaan disk per sel. |
| T55 | Table menampilkan warna, ikon, dan badge untuk nilai yang cocok. Saat edit, seleksi dan salin-tempel tetap memakai nilai native. |
| T56 | Terapkan fitur yang lolos T53 pada Cards dan List. Uji kartu dengan properti berbeda dan elemen yang dirender ulang. |
| T57 | Tampilkan progres dan tanggal dari konfigurasi yang sudah ada. Jaga angka 0, nilai invalid, serta tanggal tanpa pergeseran zona waktu. |
| T58 | Tambahkan tooltip deskripsi dan pilihan penerapan per view di editor properti. Usulan awal berupa kontrol Display dan default global. Putuskan bentuk akhir setelah T53. |
| T59 | Uji kedua tema, keyboard, edit, undo, salin-tempel, grouping, sort, filter, scroll cepat, perubahan kamus, reload, dan penonaktifan. Catat kinerja dan bukti keutuhan data. |

Warna tanggal relatif, ikon header, dropdown penyuntingan sel, dan editor relasi masih berupa kandidat. Pisahkan dari pekerjaan tampilan inti. Aturan sembunyikan metadata catatan tidak otomatis berlaku pada kolom Bases.

## Batas implementasi dan verifikasi

- Gunakan CSS bertema dan elemen presentasi yang dapat dilepas. Batasi observer pada view terkait. Hindari loop mutasi dan dekorasi ganda. Lepaskan gaya saat sel dipakai ulang, editor aktif, view ditutup, atau plugin dinonaktifkan.
- Dekorasi hanya membaca data. Bandingkan isi Markdown dan file .base sebelum dan sesudah uji tampilan. Pisahkan uji edit native yang sengaja mengubah fixture. Hapus hanya fixture buatan sesi tersebut.
- Jalankan tes fokus, pnpm typecheck, pnpm test, pnpm build dan git diff --check. Bila menguji di Univault, verifikasi file build di folder plugin dan muat ulang lewat Obsidian CLI. Settings bisa berada di jendela tersendiri. Catat versi dan bukti aktual.
- Sebelum delegasi, perbarui handoff sesuai AGENTS.md dengan ID, model, batas berkas, kondisi awal, target uji dan langkah berikutnya. Utamakan OpenCode Free untuk tugas sintetis yang sesuai. Maksimal dua tugas paralel, satu penulis per berkas. Ikuti aturan pengalihan bila kuota habis. Jangan kirim data vault, kredensial atau data pribadi ke penyedia.

## Hasil T53 (1 Januari 2027, Obsidian 1.16.2)

Koordinator Claude Opus. SDK 1.14.4 hanya menyediakan `registerBasesView` untuk view baru, tanpa hook renderer sel. Dekorasi DOM dipakai melalui adapter terisolasi.

| Pertanyaan | Bukti |
| --- | --- |
| Menemukan view | Pohon komponen `_children` dari leaf memuat view dengan `type` table/cards/list, termasuk Base tertanam dan blok kode `base`, pada Live Preview dan Reading view. Tidak perlu menambal factory. |
| Table | `.bases-td[data-property="note.x"]`. Header tanpa atribut, tetapi objek `header.cells[].prop` tersedia. Sel dipakai ulang per baris dan dikosongkan saat nilainya berubah. |
| Cards | `.bases-cards-property[data-property]`. Tinggi baris tetap. |
| List | DOM tanpa identitas dan properti kosong dihilangkan. Identitas hanya dari `groups[].rows[].cells[].propertyId`. Tinggi baris diukur sebelum dekorasi. |
| Nilai mentah | Table: `renderer.val` (JSON, mutakhir setelah edit). Lainnya: `entry.getRawProperty(key)`. Teks tampilan tidak dipakai untuk menentukan identitas. |
| Salin | `copyToClipboard` mengekspor data entry, bukan DOM. |
| Kolom formula dan file | Prefiks berbeda, sehingga dilewati, termasuk `formula.x` bernama sama dan `file.tags`. |
| Lebar kolom | `columnInfo[].contentWidth` hanya di memori; `.base` menyimpan `customWidth` saja. |

Batas berkas: adapter internal `src/platform/BasesViews.ts`; lifecycle dan render `src/ui/BasesDecorator.ts`; aturan `src/domain/Presentation.ts`.
