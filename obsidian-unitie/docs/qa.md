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

Build terakhir lulus 78 tes otomatis. Tinjauan langsung perlu dilengkapi untuk perangkat seluler, kegagalan I/O di Obsidian, dan vault kosong terpisah.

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
| U08 | Langsung: ekspor, kamus dikosongkan, impor dua kali. Isi setara, tanpa duplikasi, ID revisi tetap pada impor kedua | Vault terpisah (dipakai Univault dengan kamus kosong) |
| U09 | Otomatis dan injeksi kegagalan `saveData` | — |
| U10 | Langsung dengan Bases | — |
| U11 | Langsung: urutan diubah dengan papan ketik, tampilan diperiksa pada tema terang dan gelap (Baseline) | Pembaca layar |
| U12 | Langsung: hanya Unitie aktif, Project dan Task disusun lewat UI, catatan dan panduan dibuat, tautan utuh saat Unitie dinonaktifkan | Vault terpisah (dipakai Univault) |
| U13 | Otomatis dan langsung | — |

Pengujian langsung memakai penekanan tombol Electron di Univault dengan data sintetis. Kamus dikosongkan kembali sesudahnya dan tema dikembalikan ke terang. Cadangan lokal mungkin masih memuat data uji.

Temuan dan perbaikan: fokus jatuh ke `body` saat membuka halaman properti atau mengganti skema. Keduanya sudah diperbaiki dan diuji ulang. Hasil pencarian dan tata letak editor kemudian diperbaiki, lalu diperiksa pada tema terang di lebar penuh dan 320 px.

Uji U12 menemukan pembuatan catatan gagal bila folder tujuan belum ada. Unitie sekarang membuat folder induk yang belum ada.

Pemilik memutuskan Univault boleh dipakai untuk U08 dan U12 karena isinya data contoh. 

Nama berkas panduan sekarang memakai label atau nama (`Status.md`), dengan pembeda dalam kurung bila bentrok. Mengganti label menghasilkan berkas baru. Berkas lama tidak dihapus.

## Perbaikan kemudahan pakai

Diperiksa di Univault pada tema terang: deskripsi properti bisa diisi, catatan baru memuat semua properti skema, dialog pembuatan memperingatkan anjuran yang kosong, temuan Data quality dikelompokkan (maksimal 50 baris per kelompok), dan tombol Packages berada di atas pratinjau. Kolom deskripsi hanya diuji otomatis.

## Adopsi properti dari audit

Diperiksa di Univault (498 catatan): ringkasan, tabel pemakaian, temuan per jenis masalah, tombol **Add to dictionary**, lebar 320 px, dan tema gelap. `awal` ditambahkan sebagai tanggal tanpa temuan tipe keliru. Saringan, tautan catatan, dan pemulihan fokus diuji otomatis.

## Desain ulang ruang kerja

Diperiksa di Univault: semua halaman pada tema terang; Overview, detail objek, dan detail nilai pada lebar 320 px; detail nilai pada tema gelap; pemilih ikon; draf Settings yang bertahan setelah pindah halaman tanpa tersimpan. Suite otomatis: 194 tes.

Belum diuji: pembaca layar, perangkat seluler asli, dan penekanan tombol sungguhan untuk halaman baru.

Keterbatasan yang diketahui:
- Nilai yang salah ketik hanya bisa diarsipkan, belum bisa dihapus.
- Enter tidak menyimpan di halaman properti dan nilai.
- Formulir New property, Add property, dan Edit usage tidak punya tombol Cancel.
- Draf hilang bila tab Unitie ditutup. Formulir objek, properti baru, dan pemakaian belum menyimpan draf.
- Export menimpa isi kotak Import.

## Templater, Note standard dan property manager (2027-01-01)

Obsidian 1.16.2, Templater 2.27.0, Univault, build `dd6d3e1`. Typecheck, build dan 347 tes lulus. Dijalankan lewat DOM dengan `eval`; papan ketik hanya untuk saran folder.

| Skenario | Hasil |
| --- | --- |
| Templat mengisi `status: Active` dan `tp.file.title` | Lulus: nilai templat dipertahankan, `type: project` ditambahkan |
| Folder kosong, templat memakai `tp.file.move()` | Lulus: catatan tetap di folder tujuan templat |
| Berkas catatan sudah ada | Lulus: ditolak |
| Berkas templat diganti nama | Lulus: pesan tampil, templat bawaan dipakai |
| Saran folder: ketik, panah bawah, Enter | Lulus |
| Urutan menu, Note standard, tautan Used by | Lulus |
| Daftar 80 properti vault, detail properti yang belum dikelola | Lulus |
| Apply type (`awal` date ke text lalu kembali) | Lulus, dengan konfirmasi; `types.json` dipulihkan |
| Delete property pada `status` yang masih dipakai | Lulus: ditolak, catatan dan objek disebut |
| Create note pada tema gelap dan lebar 320 px | Lulus |

Belum diuji: folder kosong tanpa `tp.file.move()`, templat dengan `tp.system.prompt` atau yang menulis setelah selesai, setelan Templater "Trigger on new file creation", Delete property yang berhasil, Linter mengisi properti kosong, pembaca layar dan perangkat seluler.

## Pemilih nilai di properti catatan dan nilai menurut tipe (2027-01-01)

Obsidian 1.16.2, Univault. Typecheck, build dan 399 tes lulus. Uji utama pada build `ad67aee`, uji ulang temuan tinjauan pada `0089be4`.

| Skenario | Hasil |
| --- | --- |
| Warna dan ikon di Live Preview, Reading view, panel properti samping; terang dan gelap | Lulus |
| Pilih nilai teks; tambah dan lepas nilai daftar, nilai tak terdaftar tetap utuh | Lulus |
| Kursor di dalam nilai, pilih lewat **Set property value**, lalu klik di luar (teks dan daftar) | Lulus: pilihan tidak tertimpa |
| Klik tombol dengan tetikus saat kursor di dalam nilai | Lulus |
| Mengetik langsung di properti | Lulus |
| Plugin dimatikan | Lulus: semua tambahan hilang |
| `awal` (tanggal), `urutan` (angka), `status` (teks) | Lulus: ringkasan atau tabel sesuai tipe (build `ad67aee`) |

Belum diuji langsung: bagian **Values** yang disembunyikan untuk angka, tanggal dan kotak centang (hanya tes otomatis), jendela popout dan ponsel.

## API metadata, alur objek editor, dan presentasi

Obsidian 1.16.2 Desktop di Univault, build lokal Unitie dan Unimian. Pengujian menggunakan folder sintetis sementara dan kamus in-memory. Uji memulihkan sumber kamus asli serta menghapus fixture yang dibuat.

| Skenario | Hasil |
| --- | --- |
| API v1 mengembalikan opsi tak dapat diubah dan mencocokkan kunci/nilai | Lulus |
| Swimlane membaca urutan, label, warna, deskripsi, dan menampilkan opsi aktif yang kosong | Lulus |
| Swimlane tetap menampilkan nilai asing, tidak membuat kolom kosong untuk opsi arsip, dan kembali ke grup asli ketika API disimulasikan hilang | Lulus |
| Pemilih editor menautkan catatan lama, membuat catatan baru pada folder bawaan objek, dan menyisipkan tautan | Lulus |
| Pemicu mengganti token yang tertangkap dengan tautan ke catatan pilihan | Lulus |
| Templater memindahkan file, Unitie menambahkan penanda objek, dan tautan memakai lokasi akhir | Lulus |
| Progress 50, format tanggal, sembunyikan, dan tampilkan kembali properti | Lulus |
| YAML identik sebelum dan sesudah perubahan presentasi | Lulus |

Unitie lulus typecheck, build, dan 428 tes. Unimian lulus typecheck, Biome pada file yang diubah, build, dan 1.205 tes. Uji langsung di atas menggunakan tema aktif dan tampilan utama catatan. Matriks kedua tema, jendela popout, panel samping untuk fitur presentasi baru, dan perangkat seluler belum diverifikasi langsung.
