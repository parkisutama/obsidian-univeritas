# Rencana implementasi Unitie

Dasar kerja 5e75af7 dan [spesifikasi lokal 0.2](../Unitie.md). Urutan produk telah disetujui. Rancangan teknis ini untuk ditinjau sebelum implementasi. [Daftar tugas](todo.md) memuat batas berkas, dependensi dan bukti tiap pekerjaan.

## Hasil pertama yang dapat dipakai

Setelah tahap 3, buat Project dan Task di tab Unitie, gunakan satu Status, beri panduan dan warna pada On hold, tutup dan buka kembali vault. Kedua objek harus menunjukkan definisi yang sama. Setelah tahap 5, buat catatan pertama tanpa impor. Setelah tahap 7, bagikan indeks Markdown yang tetap berfungsi tanpa plugin.

## Usulan teknis

- Gunakan TypeScript strict, Obsidian Plugin dan ItemView, pnpm, esbuild dan Vitest mengikuti alat Unimian. Modul domain menerima data biasa. Hanya adapter yang memakai API Obsidian. Komposisi dan pelepasan event dimiliki main.ts. Uji di vault sementara desktop dan panel sempit sebelum mencoba di vault kerja.
- Satu kamus per vault melalui loadData/saveData. Pisahkan versi format, revisi penyimpanan, data kamus dan catatan hasil generator. Serialkan perubahan lokal, baca ulang revisi sebelum menyimpan dan tolak perubahan usang. Simpan snapshot terakhir untuk pemulihan. Ini belum menjamin transaksi lintas perangkat. MVP mengasumsikan satu penulis aktif. Uji konflik sinkronisasi sebelum merekomendasikan penyuntingan bersama.
- ID acak stabil melalui pembuat ID yang dapat diganti saat tes. Pertahankan ejaan kunci, tandai benturan kapitalisasi untuk ditinjau. Satu penanda jenis utama yang dapat diatur. Komposisi dasar lalu objek mengizinkan posisi, nilai awal dan anjuran lokal. Definisi global tidak berubah.
- Indeks membaca metadata Markdown, dapat dibangun ulang dan tidak ikut ekspor. Pembuatan catatan hanya membuat berkas baru. Importir hanya menerima paket asli Unitie. Generator memakai folder pilihan pengguna dan daftar ID, jalur serta hash konten terakhir di konfigurasi lokal. Bila bukti kepemilikan hilang, tawarkan salinan.
- Rancang lookup baca-saja berdasarkan kunci dan pasangan kunci/nilai sejak tahap 1. API publik berversi, validasi dengan konsumen opsional, trigger lanjutan dan migrasi berada setelah MVP. Tidak ada dependensi pada plugin referensi. Lisensi GPL-3.0-only.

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

## Tahap 8 · Kesenjangan esensial Objects dan Pretty Properties

Dasar tahap ini adalah [analisis kesenjangan fitur](../docs/feature-gap-analysis.md). Tujuannya agar pengguna dapat menautkan atau membuat objek sambil menulis, serta membaca metadata catatan dengan lebih mudah. Cakupan tahap ini adalah Objects dan Pretty Properties. Autocomplete YAML, preset lintas tipe, dan migrasi Property Presets berada di luar tahap ini.

### Hasil dan batas cakupan

- **Objects.** Dari editor Markdown, pengguna bisa memilih tipe, menautkan catatan yang sudah ada, atau membuat catatan dengan skema dan templat Unitie. Tambahkan folder tujuan per objek dan pemicu yang dapat dikonfigurasi. Pemicu perintah umum dan filter arsip khusus ditunda sampai kebutuhan alur inti terlihat.
- **Pretty Properties.** Dahulukan progress bar, format tanggal, dan visibilitas metadata. Ketiganya meningkatkan keterbacaan dengan skema Unitie yang ada. Cover, banner, ikon judul, gradien, dekorasi Bases, template render bebas, dan API visual merupakan cakupan lanjutan. Editor relation tetap menjadi kandidat lanjutan yang dapat memakai pencarian objek dari tahap ini.
- **Kompatibilitas.** Pembuatan dari editor memakai aturan Note standard, default, penanda tipe, pratinjau konflik dan Templater yang sudah ada. Aturan visual memengaruhi presentasi catatan dan disimpan sebagai konfigurasi Unitie. Nilai frontmatter tetap native untuk dibaca Obsidian dan Bases.

### T44 · Tautkan objek dari editor

**Hasil.** Perintah editor membuka pemilih tipe dan catatan yang cocok dengan penanda tipe pada metadata. Memilih catatan menyisipkan tautan ke editor asal lewat API tautan Obsidian.

**Penerimaan.** Nama sama di folder berbeda dapat dibedakan. Membatalkan, mengganti catatan aktif selama pemilih terbuka, atau kehilangan konteks editor tidak menghasilkan tulis ke buffer yang salah. Memilih hasil tidak membuat berkas baru.

**Verifikasi.** Tes Vitest untuk pencocokan dan pembatalan, lalu desktop dengan dua folder dan dua catatan bernama sama.

**Dependensi.** T15 dan T39. **Perkiraan.** Sedang. **Berkas.** Adapter lookup metadata, pemilih objek, registrasi perintah, tes terkait.

### T45 · Buat objek dari editor

**Hasil.** Pemilih T44 menyediakan tindakan membuat objek baru. Jalur editor dan halaman Create note berbagi alur pembuatan, komposisi, preview, dan penanganan Templater.

**Penerimaan.** Tautan disisipkan setelah pembuatan berhasil dan hanya bila editor asal masih valid. Tautan memakai lokasi akhir file jika Templater memindahkannya. Saat nama bertabrakan, pengguna batal, atau penulisan gagal, tidak ada tautan palsu atau pengulangan otomatis penulisan.

**Verifikasi.** Jalankan tes pembuatan catatan yang ada dan skenario sukses, batal, konflik, gagal tulis, serta pemindahan oleh Templater di Obsidian.

**Dependensi.** T44 dan T40. **Perkiraan.** Sedang. **Berkas.** CreateDialog, pemilih objek, jalur pembuatan bersama dan tes.

### T46 · Folder bawaan per objek

**Hasil.** Objek dapat menyimpan folder tujuan lokal sebagai nilai bawaan di alur pembuatan. Pengguna dapat mengganti folder untuk satu catatan.

**Penerimaan.** Objek lama tetap terbaca. Jika folder belum diatur atau hilang, UI menampilkan lokasi alternatif dan meminta pengguna meninjau tujuan sebelum membuat. Jalur vault lokal tidak masuk paket ekspor. Jika Templater memindahkan file, penyisipan tautan memakai jalur akhir.

**Verifikasi.** Uji pemuatan data lama, ekspor paket, folder hilang, perubahan folder saat membuat, dan pemindahan oleh Templater.

**Dependensi.** T45. **Perkiraan.** Sedang. **Berkas.** Model objek, editor objek, CreateDialog, tes model dan ekspor/pembuatan.

### T47 · Pemicu objek saat mengetik

**Hasil.** Pemicu yang dapat dihidupkan, dimatikan dan diubah simbolnya membuka alur pilih atau buat objek. Default awal yang diusulkan adalah nonaktif, dengan simbol @ sebagai pilihan awal.

**Penerimaan.** Pemicu bekerja hanya pada teks Markdown yang sesuai. Ketikan biasa, YAML, dan blok kode tidak membuka pemilih. Membatalkan mempertahankan teks asal. Jika berhasil, hanya rentang pemicu yang ditangkap dan masih cocok diganti tautan.

**Verifikasi.** Uji parser konteks dan rentang editor. Uji keyboard, pelengkapan, batal, perubahan simbol, serta pengaktifan ulang plugin tanpa suggester ganda.

**Dependensi.** T44 dan T45. **Perkiraan.** Sedang. **Berkas.** Suggester editor, pengaturan pemicu, registrasi di main.ts dan tes.

### T48 · Progress bar properti angka

**Hasil.** Definisi dengan editor progress menampilkan indikator dari angka yang tersimpan. Angka tetap tersedia melalui kontrol native. Mulai dengan skala 0–100.

**Penerimaan.** Nilai 0, 50, dan 100 terbaca dengan benar. Nilai kosong, tidak valid, dan di luar rentang tetap bisa dikenali dan diedit tanpa penulisan otomatis. Indikator memiliki label aksesibel, muncul satu kali per baris dan hilang saat fitur atau plugin dilepas.

**Verifikasi.** Tes rentang dan siklus renderer. Uji tampilan terang/gelap, edit angka langsung, pergantian catatan, dan panel properti samping.

**Dependensi.** T41 dan T42. **Perkiraan.** Sedang. **Berkas.** Renderer progress, integrasi dengan dekorator, CSS dan tes.

### T49 · Format tanggal dan waktu per properti

**Hasil.** Pengguna memilih format tampilan tanggal atau datetime melalui Settings. Format hanya diterapkan pada presentasi nilai.

**Penerimaan.** Tanggal tanpa jam tidak bergeser karena zona waktu. Datetime dan nilai tidak valid tetap dapat ditinjau serta diedit. Tampilan kembali ke format native saat format Unitie dinonaktifkan.

**Verifikasi.** Uji tanggal di sekitar pergantian hari dan nilai invalid. Uji mode baca dan edit terhadap YAML yang sama di Obsidian.

**Dependensi.** T42 dan hasil siklus renderer T48. **Perkiraan.** Sedang. **Berkas.** Pengaturan format, formatter, integrasi dekorator dan tes.

### T50 · Visibilitas properti pada catatan

**Hasil.** Settings menyediakan pilihan per definisi untuk menampilkan, menyembunyikan saat kosong, atau menyembunyikan pada tampilan normal. Perintah tampilkan kembali tersedia untuk meninjau atau menyunting properti.

**Penerimaan.** Angka 0 dan checkbox false dianggap nilai terisi. Properti tersembunyi bisa dijangkau setelah ditampilkan kembali, isi YAML tidak berubah, dan baris dipulihkan setelah fitur atau plugin dinonaktifkan.

**Verifikasi.** Uji aturan kosong, toggling, dan cleanup. Uji navigasi keyboard serta pastikan diff YAML kosong sebelum dan setelah perubahan visibilitas.

**Dependensi.** T48. **Perkiraan.** Sedang. **Berkas.** Pengaturan visibilitas, integrasi dekorator, perintah tampilkan kembali dan tes.

### Titik pemeriksaan dan koordinasi

1. **Setelah T45.** Uji Project lama dan Project baru dari editor dengan keyboard. Uji konflik jalur, Templater, batal, dan editor yang berubah.
2. **Setelah T47.** Uji folder bawaan dan alur lengkap dari teks pemicu sampai tautan. T46 dan T47 dapat disusun berurutan bila menyentuh alur pembuatan yang sama.
3. **Setelah T50.** Uji ketiga fitur tampilan pada tema terang/gelap serta Live Preview, Reading view, dan panel properti. Bandingkan isi YAML sebelum dan setelah uji tampilan, dan periksa data di Bases dengan Unitie dinonaktifkan.

Setiap titik pemeriksaan menjalankan pnpm typecheck, pnpm test, dan pnpm build. Catat hasil di [QA Unitie](../docs/qa.md) dan status di [daftar tugas](todo.md). Jalur Objects dan Pretty Properties dapat berjalan paralel bila batas berkas terpisah. Koordinator mengintegrasikan perubahan pada main.ts, model atau penyimpanan, dan pengaturan bersama secara berurutan. Ikuti [prosedur serah terima](../AGENTS.md) saat mulai mendelegasikan.
