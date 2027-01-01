# Unitie MVP · daftar tugas

Ikuti [rencana](plan.md) dan [U01–U13](../Unitie.md). Gunakan [urutan model dan pemulihan](../AGENTS.md) untuk setiap peran. K = integrasi, R = peninjauan, L = implementasi, F = contoh dan tes. Jalur relatif terhadap src/ kecuali yang diawali ./ dari root plugin. Untuk setiap modul TypeScript logika, sertakan tes senama di tests/ dan jalankan `pnpm exec vitest run <nama>`. Pada setiap akhir tahap jalankan `pnpm typecheck`, `pnpm test`, `pnpm build` dan skenario UI tahap tersebut. Catat hasil sebelum mencentang.

## Fondasi

- [x] T01 · K + R · awal · ./docs/decisions/{001-storage,002-identity}.md. Bandingkan snapshot tunggal dengan berkas per definisi dan tetapkan kebijakan ID, konflik, pemulihan. Verifikasi dengan simulasi dua penulis dan tinjauan pemilik.
  - Kajian teknis selesai. [Serah terima Sol Low](handoff-T01.md) · [ADR-001](../docs/decisions/001-storage.md) · [ADR-002](../docs/decisions/002-identity.md). Disahkan pemilik.
- [x] T02 · K · kajian teknis T01 selesai · ./package.json, ./pnpm-lock.yaml, ./tsconfig.json, ./esbuild.config.mjs. Siapkan skrip dan versi terkunci. Uji instalasi frozen dan cek skrip tersedia.
- [x] T03 · K · T02 · ./manifest.json, main.ts, ui/Workspace.ts, ./styles.css. Buka tab kosong melalui perintah. Uji build, aktifkan ulang dua kali dan cek satu perintah tanpa listener ganda.
  - Build, typecheck dan 4 tes mock lulus. Dua siklus nonaktif/aktif di Univault menyisakan satu command dan satu tab setelah command dijalankan dua kali.
- [x] T04 · K · T03 dan pengesahan ADR T01 · platform/Store.ts, domain/Model.ts. Muat dan simpan revisi secara berurutan. Uji restart, konfigurasi rusak, revisi usang dan kegagalan simpan tanpa reset diam-diam.
  - Model, adapter Obsidian dan Store sudah terhubung. 13 uji adapter palsu lulus. Data yang disimpan terbaca setelah reload Univault di Obsidian 1.16.2 Desktop. Direktori cadangan terbentuk melalui adapter.

## 1 · Kamus

- [x] T05 · L · T04 · domain/Dictionary.ts. Cari, buat dan validasi ID serta kunci. Uji benturan kapitalisasi dan lookup kunci/nilai yang sama di dua properti.
- [x] T06 · F · T04 · ./tests/fixtures/work.ts, ./tests/fixtures/invalid.ts. Buat contoh Project, Task, Book dan referensi putus. Cek tipe dan pastikan contoh valid hanya memiliki satu Status.
- [x] T07 · K · T05,T06 · ui/Dictionary.ts, ui/Workspace.ts. Hubungkan pencarian dan pembuatan ke penyimpanan. Uji U03, buka ulang dan pastikan saran tidak menggabungkan otomatis.
  - Pencarian dan penambahan properti terhubung ke Store. Uji di Univault memastikan pencarian tanpa membedakan kapitalisasi, penolakan kunci duplikat, dan persistensi setelah reload. Properti sintetis dibersihkan dari kamus aktif.

## 2 · Objek

- [x] T08 · L · T07 · domain/Schema.ts. Gabungkan skema dasar dan objek menurut ID. Uji U01, U04, U05 serta nilai awal yang salah tipe.
- [x] T09 · L · T07 · ui/ObjectForm.ts. Edit nama, panduan dan penanda jenis. Uji pembatalan dan penanda duplikat.
- [x] T10 · K · T08,T09 · ui/ObjectPage.ts, ui/Workspace.ts. Pilih properti dari kamus dan tampilkan dampak perubahan dasar. Uji U01 dan U05 lewat UI lalu restart.

## 3 · Properti

- [x] T11 · L · T10 · domain/Options.ts. Validasi editor, pilihan, urutan dan arsip. Uji nilai lama tetap dikenali serta pilihan arsip hilang dari saran.
- [x] T12 · L · T10 · ui/Navigation.ts. Pulihkan jalur, posisi, filter dan fokus. Uji U06 dan tautan langsung tanpa riwayat.
  - Navigasi nilai kembali ke editor dan mempertahankan draf. Daftar properti memulihkan filter dan fokus. Tautan langsung menuju editor melalui halaman kamus. Navigasi ke nilai dan kembali diuji di Univault.
- [x] T13 · K · T11,T12 · ui/PropertyPage.ts, ui/ValuePage.ts, ui/Workspace.ts, ./styles.css. Edit panduan, ikon, warna dan urutan dengan pratinjau dampak. Uji U02, U04, U06 dan U11 pada kedua tema.
  - U02, U04, U06 dan U11 lulus uji langsung di Univault, tampilan diperiksa pada kedua tema. Rincian di [laporan QA](../docs/qa.md).
- [x] T14 · L · T13 · ui/ObjectPage.ts, ui/UsageForm.ts. Batasi perubahan lokal pada urutan, anjuran dan nilai awal. Uji perubahan Project tidak mengubah nilai awal Task.
  - Urutan, anjuran dan nilai awal sudah tersedia. Uji CLI mengonfirmasi penyimpanan nilai awal pada objek.

## 4 · Kualitas data

- [x] T15 · L · T14 · platform/MetadataIndex.ts. Indeks Markdown bertahap dengan status progres. Uji perubahan, penghapusan dan penggantian nama saat pemindaian.
- [x] T16 · L · T14 · domain/Audit.ts. Bedakan hitungan skema dan catatan, nilai asing, kunci tak terkelola dan tipe keliru. Uji U07 serta indeks belum lengkap.
- [x] T17 · K · T15,T16 · ui/AuditPage.ts, ui/Workspace.ts. Tampilkan progres dan temuan. Bandingkan hash seluruh catatan sebelum dan setelah scan serta cek pelepasan listener.

## 5 · Pembuatan catatan

- [x] T18 · L · T17 · domain/Compose.ts. Gabungkan satu templat dan skema tanpa kunci ganda. Uji U05, YAML rusak, nilai bertentangan, daftar, angka, tanggal dan tautan.
- [x] T19 · F · T17 · ./tests/fixtures/templates.ts, ./tests/fixtures/expectedNotes.ts. Buat contoh konflik serta keluaran pilihan pengguna. Periksa isi Markdown dan properti asing tetap utuh.
  - Skenario fixture berada di tests/mvp-flows.test.ts.
- [x] T20 · K · T18,T19 · platform/CreateNote.ts, ui/CreateDialog.ts, main.ts. Pilih templat, pratinjau konflik dan buat file baru. Uji batal, nama bentrok, gagal tulis dan U10 di Bases.

## 6 · Paket asli Unitie

- [x] T21 · L · T20 · domain/Export.ts. Ekspor penuh dan sebagian dengan dependensi unik. Periksa tidak ada isi catatan, statistik atau jalur privat.
- [x] T22 · L · T20 · domain/Import.ts. Validasi versi, referensi, konflik ID dan pemetaan ulang. Uji U09, versi asing dan ID berbeda untuk kunci sama.
- [x] T23 · K · T21,T22 · platform/ApplyPackage.ts, platform/Store.ts. Snapshot, terapkan dan pulihkan bila gagal. Uji U08–U09 dengan kegagalan tulis dan restart.
  - Impor menggunakan transaksi Store yang sama dengan perubahan kamus. Tes kegagalan tulis ada pada Store. Injeksi kegagalan saveData di Obsidian mempertahankan ID revisi dan isi kamus aktif.
- [x] T24 · K · T23 · ui/Exchange.ts, ui/Workspace.ts. Tampilkan perbedaan dan pilihan resolusi. Uji batal dan impor dua kali tanpa perubahan kedua atau eksekusi skrip.

## 7 · Dokumentasi Markdown

- [x] T25 · L · T24 · domain/Markdown.ts. Buat indeks, objek, tabel pilihan dan tautan balik. Uji U12 dengan nama khusus dan dua objek berbagi Status.
- [x] T26 · L · T24 · domain/OutputPolicy.ts. Cocokkan jalur, ID dan hash. Uji U13, nama bentrok, jalur keluar folder dan catatan kepemilikan hilang.
- [x] T27 · K · T25,T26 · platform/WriteDocs.ts, ui/Generate.ts, main.ts. Pilih folder, periksa ulang isi saat menulis dan tawarkan salinan. Uji edit bersamaan, kegagalan parsial serta regenerasi U13.
- [x] T28 · K · T27 · ./README.md, ./docs/qa.md. Dokumentasikan pemasangan, batas dukungan plugin lain dan pemulihan. Jalankan U01–U13 di vault uji kosong dan berisi data, simpan bukti serta catat skenario yang belum bisa dijalankan.
  - Panduan pemasangan dan hasil QA tersedia. U01–U13 dijalankan di Univault atas keputusan pemilik. Bukti dan batasnya ada di [laporan QA](../docs/qa.md).

## Desain ulang ruang kerja

Ikuti [rencana](../docs/superpowers/plans/2027-01-01-workspace-redesign.md). Implementasi L oleh Claude Sonnet, tinjauan R per tugas oleh Claude Sonnet, tinjauan akhir oleh Claude Opus.

- [x] T29 Kerangka, rute, sidebar
- [x] T30 Baris daftar dan Overview
- [x] T31 Halaman properti dan nilai
- [x] T32 Halaman objek
- [x] T33 Header halaman lainnya
- [x] T34 Pemilih ikon dan warna
- [x] T35 Hapus objek dan nilai yang tidak dipakai
- [x] T36 Kekurangan kecil yang ditunda
- [x] T37 Daftar semua properti vault
- [x] T38 Detail properti terhadap Obsidian
- [x] T39 Urutan properti dulu dan halaman Note standard
- [x] T40 Create note dengan Templater
- [x] T41 Pemilih nilai berwarna di properti catatan
- [x] T42 Nilai di catatan ditampilkan sesuai tipe properti
- [x] T43 · Pindahkan konfigurasi ke Settings, padatkan editor properti, dan bandingkan fitur dengan tiga plugin rujukan.
  - Implementasi terintegrasi. Typecheck, build, dan 398 tes lulus. QA visual selesai bersama T60. [Serah terima T43](handoff-T43.md).

## 8 · Kesenjangan esensial Objects dan Pretty Properties

Ikuti [rencana tahap 8](plan.md#tahap-8--kesenjangan-esensial-objects-dan-pretty-properties). Property Presets berada di luar tahap ini.

- [x] T44 · L · T15,T39 · Tautkan objek yang sudah ada dari editor.
- [x] T45 · K · T44,T40 · Buat objek dari editor dan sisipkan tautan setelah berhasil.
- [x] Titik pemeriksaan T44–T45 · Uji pakai ulang, pembuatan, batal, konflik, dan Templater.
- [x] T46 · L · T45 · Atur folder bawaan per objek.
- [x] T47 · L · T44,T45 · Tambahkan pemicu objek yang dapat dikonfigurasi.
- [x] Titik pemeriksaan T46–T47 · Uji rentang editor dan folder tujuan.
- [x] T48 · L · T41,T42 · Tampilkan progress bar pada properti angka.
- [x] T49 · L · T42,T48 · Tambahkan format tanggal dan waktu per properti.
- [x] T50 · L · T48 · Atur visibilitas metadata catatan.
- [x] Titik pemeriksaan T48–T50 · Uji tampilan utama, fallback Bases, dan keutuhan YAML. QA tema kedua, panel samping, dan mobile dicatat sebagai lanjutan.

## 9 · API metadata dan konsumen opsional

- [x] T51 · K + F · API metadata baca-saja v1, notifikasi penyimpanan terverifikasi, dan uji kontrak.
- [x] T52 · K · T51 · Validasi API dengan satu konsumen opsional dan uji fallback. [Bukti integrasi](../docs/qa.md#api-metadata-alur-objek-editor-dan-presentasi).

## 10 · Tampilan properti di Bases bawaan

Lihat [handover dan kriteria penerimaan](handoff-T53.md). [Bukti dan keterbatasan](../docs/qa.md#tampilan-properti-di-bases-bawaan-t53t59).

- [x] T53 · Periksa SDK dan identifikasi sel native pada Table, Cards, serta List dengan fixture sintetis.
- [x] T54 · Pakai ulang aturan tampilan kamus melalui adapter per view.
- [x] T55 · Tampilkan warna, ikon, dan badge di Table.
- [x] T56 · Perluas ke Cards dan List sesuai hasil T53.
- [x] T57 · Terapkan presentasi progres dan tanggal.
- [x] T58 · Tambahkan tooltip dan pilihan penerapan per view.
- [x] T59 · Verifikasi interaksi native, performa, cleanup, dan keutuhan data.
- [x] T60 · Ganti breadcrumb Settings dengan tombol kembali dan judul halaman, lalu rapikan lebar, kotak isian, dropdown, dan jarak.
  - 486 tes lulus. Dua belas halaman diperiksa di tema terang, gelap, dan jendela 560 px ([QA](../docs/qa.md)).
- [x] T61 · Rombak UI/UX Settings: kartu Properties ringkas, saringan berjumlah, baris judul lekat, halaman detail bersusun, dan Data quality yang dapat dibuka.
  - 510 tes lulus. Semua halaman dilihat di Obsidian ([rancangan](handoff-T61.md), [QA](../docs/qa.md)).
- [x] T62 · Adopsi standar rekayasa dan jalur rilis release-please ([serah terima](handoff-T62.md)).

## 11 · Properti ikon

- [x] T63 · Editor ikon dan pemilih nilai pada catatan (`3be791d`, `cdd523a`; merged `a60482d`; 679 tes gabungan lulus). [Serah terima](handoff-T63.md).
- [x] T64 · Sanitasi SVG dan registrasi ikon dari folder vault (`fc3774f`, `0171214`; merged `da1c6f1`; 679 tes Unitie dan 1227 tes Unimian lulus; QA Obsidian 1.16.2 tercatat, 1.14.4/mobile/popout/pembaca layar belum). [Serah terima](handoff-T64.md).
