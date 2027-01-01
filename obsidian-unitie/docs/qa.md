# QA Unitie

## Univault · Obsidian Desktop 1.16.2

Uji langsung melalui Obsidian CLI dengan data sintetis. Folder hasil uji dipindahkan ke Trash dan definisi uji dihapus dari kamus aktif. Cadangan lokal masih dapat menyimpan rekaman pengujian.

| Area | Verifikasi |
| --- | --- |
| Aktivasi | Dua siklus nonaktif/aktif meninggalkan satu command dan satu tab |
| Kamus | Pencarian tanpa membedakan kapitalisasi, duplikat ditolak, data bertahan setelah reload |
| Skema | Project dan Task menampilkan properti dasar yang sama satu kali |
| Audit | Perbandingan isi Markdown sebelum dan sesudah pemindaian identik |
| Editor nilai | Navigasi langsung membuka nilai, panduan tersimpan, urutan pilihan berubah, filter pulih, nilai awal objek tersimpan |
| Pembuatan catatan | Konflik templat diselesaikan lewat pratinjau. File memuat nilai pilihan dan isi templat. Bases menampilkan properti native saat Unitie dinonaktifkan |
| Paket asli | Impor dua kali mempertahankan ID revisi pada impor kedua |
| Dokumentasi | Indeks memuat kedua jenis objek. Regenerasi mempertahankan edit manual |

Suite otomatis memeriksa validasi tipe, referensi, duplikasi, urutan, kegagalan simpan, format paket, dan kebijakan perlindungan keluaran. Uji di perangkat seluler masih terbuka. Konflik sinkronisasi lintas perangkat belum diuji di Obsidian. Simulasi urutan penulisan tersedia pada ADR-001.

Build terakhir lulus 50 tes otomatis. Tinjauan langsung perlu dilengkapi untuk perangkat seluler, kegagalan I/O di Obsidian, dan vault kosong terpisah.

Injeksi kegagalan `saveData` pada instance Obsidian memverifikasi bahwa perubahan ditolak dan data serta ID revisi sebelumnya tetap utuh. Uji ini menyuntikkan kegagalan sebelum penulisan. Simulasi blok tulis parsial dilakukan dengan adapter palsu.

## Status U01–U13 · 1 Januari 2027

"Langsung" berarti pernah dijalankan di Univault pada sesi sebelumnya. "Otomatis" berarti tes dengan adapter atau DOM tiruan.

| ID | Bukti | Belum diverifikasi |
| --- | --- | --- |
| U01 | Langsung dan otomatis | — |
| U02 | Langsung: warna dan panduan diubah dari Project, terlihat dari Task | — |
| U03 | Langsung dan otomatis: `status_task` menyarankan `status`. Hasil memuat arti, contoh pilihan, dan objek pemakai | — |
| U04 | Langsung: Book hanya memakai `reading_status`, pilihan `status` tidak berubah | — |
| U05 | Otomatis dan langsung | — |
| U06 | Langsung pada panel 320 px: jalur, fokus, dan filter pulih | Posisi gulir pada daftar panjang, perangkat seluler asli |
| U07 | Otomatis dan langsung (isi berkas identik) | — |
| U08 | Impor dua kali diuji langsung | Vault kosong |
| U09 | Otomatis dan injeksi kegagalan `saveData` | — |
| U10 | Langsung dengan Bases | — |
| U11 | Langsung: urutan diubah dengan papan ketik, tampilan diperiksa pada tema terang dan gelap (Baseline) | Pembaca layar |
| U12 | Alur dan indeks diuji langsung | Vault kosong dengan hanya Unitie |
| U13 | Otomatis dan langsung | — |

Pengujian langsung memakai penekanan tombol Electron di Univault dengan data sintetis. Kamus dikosongkan kembali sesudahnya dan tema dikembalikan ke terang. Cadangan lokal mungkin masih memuat data uji.

Temuan dan perbaikan: fokus jatuh ke `body` saat membuka halaman properti atau mengganti skema. Keduanya sudah diperbaiki dan diuji ulang. Hasil pencarian dan tata letak editor kemudian diperbaiki, lalu diperiksa pada tema terang di lebar penuh dan 320 px.
