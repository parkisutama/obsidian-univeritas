# Rencana implementasi Unitie

Dasar kerja 5e75af7 dan [spesifikasi lokal 0.2](../Unitie.md). Urutan produk telah disetujui. Rancangan teknis ini untuk ditinjau sebelum implementasi. [Daftar tugas](todo.md) memuat batas berkas, dependensi dan bukti tiap pekerjaan.

## Hasil pertama yang dapat dipakai

Setelah tahap 3, buat Project dan Task di tab Unitie, gunakan satu Status, beri panduan dan warna pada On hold, tutup dan buka kembali vault. Kedua objek harus menunjukkan definisi yang sama. Setelah tahap 5, buat catatan pertama tanpa impor. Setelah tahap 7, bagikan indeks Markdown yang tetap berfungsi tanpa plugin.

## Usulan teknis

- Gunakan TypeScript strict, Obsidian Plugin dan ItemView, pnpm, esbuild dan Vitest mengikuti alat Unimian. Modul domain menerima data biasa. Hanya adapter yang memakai API Obsidian. Komposisi dan pelepasan event dimiliki main.ts. Uji di vault sementara desktop dan panel sempit sebelum mencoba di vault kerja.
- Satu kamus per vault melalui loadData/saveData. Pisahkan versi format, revisi penyimpanan, data kamus dan catatan hasil generator. Serialkan perubahan lokal, baca ulang revisi sebelum menyimpan dan tolak perubahan usang. Simpan snapshot terakhir untuk pemulihan. Ini belum menjamin transaksi lintas perangkat. MVP mengasumsikan satu penulis aktif. Uji konflik sinkronisasi sebelum merekomendasikan penyuntingan bersama.
- ID acak stabil melalui pembuat ID yang dapat diganti saat tes. Pertahankan ejaan kunci, tandai benturan kapitalisasi untuk ditinjau. Satu penanda jenis utama yang dapat diatur. Komposisi dasar lalu objek mengizinkan posisi, nilai awal dan anjuran lokal. Definisi global tidak berubah.
- Indeks membaca metadata Markdown, dapat dibangun ulang dan tidak ikut ekspor. Pembuatan catatan hanya membuat berkas baru. Importir hanya menerima paket asli Unitie. Generator memakai folder pilihan pengguna dan daftar ID, jalur serta hash konten terakhir di konfigurasi lokal. Bila bukti kepemilikan hilang, tawarkan salinan.
- Rancang lookup baca-saja berdasarkan kunci dan pasangan kunci/nilai sejak tahap 1. API publik berversi, integrasi Swimlane, trigger lanjutan dan migrasi berada setelah MVP. Tidak ada dependensi pada plugin referensi. Lisensi GPL-3.0-only.

## Urutan dan titik pemeriksaan

| Tahap | Tugas | Bukti sebelum lanjut |
| --- | --- | --- |
| Fondasi | T01–T04 | Plugin dimuat dan dilepas, data bertahan setelah restart |
| 1 Kamus | T05–T07 | Pencarian dan pembuatan definisi dari UI |
| 2 Objek | T08–T10 | Project dan Task berbagi Status, satu kunci per skema |
| 3 Properti | T11–T14 | Edit global, navigasi kembali, papan ketik dan kedua tema |
| 4 Kualitas | T15–T17 | Jumlah aktual terpisah dan isi berkas tetap identik |
| 5 Catatan | T18–T20 | Pratinjau konflik, catatan terbaca di Bases tanpa Unitie |
| 6 Paket | T21–T24 | Ekspor parsial, impor dua kali dan pemulihan kegagalan |
| 7 Markdown | T25–T28 | Panduan tertaut, edit manual aman, U01–U13 teruji |

## Pembagian kerja

Koordinator Codex memegang kontrak, main.ts, konfigurasi build, integrasi dan verifikasi akhir. Opus meninjau keputusan mahal dan risiko kehilangan data. Agen Codex ringan mengerjakan fungsi murni dan UI terbatas. OpenCode Free menangani contoh sintetis, tes dan dokumentasi. Jangan kirim isi vault atau kredensial ke penyedia. Cek ketersediaan model sebelum penugasan. Saat kuota, konteks atau layanan habis, ikuti [prosedur pengalihan otomatis](../AGENTS.md). Setiap peran punya cadangan lintas penyedia. Kode di daftar tugas menunjuk peran sehingga penggantian model tidak mengubah pemilik pekerjaan atau kriteria lulus.

Urutan tahap tetap. Setelah kontrak masukan dan keluaran dibekukan, pasangan T05/T06, T08/T09, T11/T12, T15/T16, T18/T19, T21/T22 dan T25/T26 dapat berjalan paralel. Setiap agen menerima satu tugas, menulis hanya berkas miliknya dan melaporkan hasil uji. Koordinator menyatukan hasil sebelum tugas berikutnya. Jika kontrak berubah, hentikan pekerjaan yang bergantung padanya sampai contoh bersama lulus.

Sebelum implementasi yang mengikat, tinjau keputusan penyimpanan dan identitas pada T01 sesuai ENGINEERING.md. Risiko terbesar ada pada tulis berkas dan impor. Simulasikan kegagalan di vault sementara dan periksa hasil setelah restart.

## Hasil tinjauan awal

Opus menyarankan membekukan kontrak sebelum pekerjaan paralel, membatasi dua jalur, menserialkan penulisan dan menguji impor berulang. Terapkan dua jalur tersebut dengan satu penulis per berkas. Pertahankan urutan produk yang disetujui meski Opus mengusulkan audit lebih awal dan paket terakhir. Alternatif satu berkas per definisi perlu dibandingkan di T01 karena memudahkan isolasi konflik tetapi mempersulit pemulihan paket lintas definisi. Untuk dokumentasi, lindungi seluruh berkas yang diedit sesuai U13.
