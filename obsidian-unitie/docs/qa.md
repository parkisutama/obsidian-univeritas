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

## Tampilan properti di Bases bawaan (T53–T59)

Obsidian 1.16.2 Desktop, 1 Januari 2027. Edit, salin, tempel, dan gulir diuji di Univault dengan 301 catatan sintetis dan kamus dalam memori. Performa, tema, Settings, dan uji akhir memakai Obsidian terpisah dengan vault sementara (3.301 catatan). Masukan tetikus dan papan ketik dikirim lewat Chrome DevTools Protocol. Semua fixture sudah dihapus. Typecheck, build, dan 480 tes lulus.

| Skenario | Hasil |
| --- | --- |
| Dua kunci dengan nilai sama memakai warna masing-masing; kolom bernama lain tetap dikenali | Lulus di ketiga view |
| Formula bernama sama dengan properti, `file.tags`, nilai asing dan kosong | Lulus: tetap native |
| 30 loncatan gulir pada tabel, tabel bergrup, tabel dengan sort dan filter, kartu, kartu bergrup, dan daftar | Lulus: 0 nilai salah gaya, 0 baris daftar bertumpuk |
| Pencarian di toolbar | Lulus |
| Edit teks, angka, tanggal, dan pil di Table; undo | Lulus: nilai native tersimpan, gaya mengikuti |
| Klik area kosong sel, batang progres, dan tanggal terformat | Lulus: editor native terbuka |
| Salin satu sel dan rentang; tempel ke sel lain | Lulus: nilai tersimpan, bukan tampilan |
| Progres 0, 50, 100; 120 dan tanggal kosong tetap native | Lulus |
| Tooltip nilai, header kolom, dan label kartu | Lulus |
| Base tertanam (Cards) dan blok kode `base` (Table) di Live Preview dan Reading view | Lulus |
| Mematikan gaya per view, mengganti Badge ke Dot and icon, menyimpan dari Settings | Lulus: Base yang terbuka langsung berubah |
| Tema terang dan gelap | Lulus untuk ketiga view dan Settings |
| Memuat ulang Unitie saat List berada di tab tersembunyi, lalu menampilkannya | Lulus: tinggi baris benar |
| Menonaktifkan Unitie | Lulus: tidak ada atribut, elemen, atau gaya tersisa, termasuk pada baris cadangan |
| Hash Markdown dan `.base` sebelum dan sesudah uji tampilan | Identik |

Tinjauan independen menemukan enam cacat, antara lain tinggi baris di tab tersembunyi, pembersihan pada struktur view yang tidak dikenal, dan nama aksesibel pada tooltip. Semuanya diperbaiki dengan tes, lalu gulir, tab tersembunyi, dan penonaktifan diuji ulang pada build akhir. Uji edit, tooltip, dan performa dijalankan sebelum perbaikan itu.

Biaya per langkah gulir, milidetik, viewport 1600×1000, rendering perangkat lunak. Angka adalah median dan maksimum.

| View | Obsidian saja | Tambahan Unitie |
| --- | --- | --- |
| Table, 3.301 baris, gulir halus | 4,3 · 21 | 1,6 · 2,1 |
| Table, 3.301 baris, loncatan | 41 · 80 | 4,5 · 11 |
| Cards, 3.301 kartu, gulir halus | 1,9 · 4,7 | 0 · 1,5 |
| Cards, 3.301 kartu, loncatan | 6,7 · 12 | 1,7 · 21 |

List diukur sebagai waktu total termasuk layout pada 301 baris. Gulir halus 0,1 · 17 tanpa Unitie dan 0,1 · 53 dengan Unitie. Loncatan 24 · 33 dan 44 · 75.

Keterbatasan:

- List lebih berat karena baris yang diberi gaya harus ditata dua kali. Obsidian sendiri mengukur daftar panjang secara bertahap, sekitar 120 baris per detik, dan fase ini sekitar 20% lebih lambat dengan Unitie.
- List tidak punya label, sehingga deskripsi properti muncul pada nilainya.
- Lebar otomatis kolom Table ditambah untuk ikon, progres, dan tanggal. Kolom yang lebarnya sudah diatur pengguna dapat memotong nilai.
- Judul grup, baris ringkasan, view dari plugin lain, dan pratinjau hover tidak diberi gaya.

Belum diuji: jendela popout (rendering tanpa layar tidak memuat baris), canvas, perangkat seluler, pembaca layar, dan versi Obsidian selain 1.16.2.

## Navigasi dan tampilan Settings (T43, T60)

Penyebab judul hilang: Obsidian menyembunyikan `h1` di Settings (`.vertical-tab-content h1`), sehingga hanya breadcrumb "Properties ›" yang tampak. Judul kini `h2`, dan breadcrumb diganti tombol kembali ke halaman induk.

Diperiksa di Obsidian 1.16.2, vault sintetis terisolasi, pada tema terang dan gelap selebar 1169 px serta tema gelap selebar 560 px: delapan tab, properti belum terkelola, properti, nilai, dan objek.

- Delapan tab muat satu baris pada 1169 px dan menjadi tiga baris pada 560 px. Tidak ada elemen yang meluber.
- Tombol kembali hanya muncul di halaman rincian. Fokus pindah ke judul saat membuka rincian dan kembali ke baris asal saat kembali.
- Dialog konflik Create note, hasil pindai Data quality, dan tinjauan impor tidak dibuka dalam pemeriksaan tampilan ini.

## Perombakan UI/UX Settings (T61)

Diperiksa di Obsidian 1.16.2 pada vault sintetis terisolasi: tema terang selebar 1169 px dan tema gelap selebar 560 px. Halaman: Overview, Properties, Note standard, Objects, Create note dengan konflik, Data quality sebelum dan sesudah pindai, Packages dengan tinjauan impor, Docs, properti belum terkelola, properti dengan tipe tidak cocok, nilai, dan objek dengan formulir pemakaian terbuka.

- Tidak ada elemen yang meluber, termasuk dengan deskripsi dan nilai yang sangat panjang.
- Baris judul dengan Save tetap terlihat saat halaman digulir.
- Missing description membuka Properties dengan saringan No description.
- Temuan Data quality membuka halaman properti atau objek, dan tombol kembali menuju Data quality. Hasil pindai tidak disimpan, jadi pemindaian perlu diulang.
- Mengurutkan nilai mempertahankan fokus. Draf muncul saat isian berubah, dan Save menyimpannya.
- Belum diperiksa: ponsel, pembaca layar, tema komunitas, dan modal pembuatan catatan dari editor.

## Build standar rekayasa (T62)

Build `dist/` versi 0.0.1 diperiksa di Obsidian 1.16.2 pada vault sintetis terisolasi, tema terang 1169 px dan gelap 560 px.

- Biome memindahkan urutan aturan CSS. Gaya terhitung semua elemen dibandingkan antara CSS lama dan baru di halaman Settings serta view Table, Cards, dan List: tidak ada perbedaan. Halaman objek hanya dibandingkan pada tema gelap.
- Catatan dan berkas `.base` tidak berubah setelah pemeriksaan.
- Folder dokumentasi dengan spasi di awal atau akhir kini dibuat dengan nama yang sama seperti tujuan halamannya. Sebelumnya pembuatan dokumentasi gagal. Diuji lewat tes otomatis, belum di Obsidian.

## Custom SVG icons (T64)

Direct Obsidian icon API probe on desktop 1.16.2, isolated profile and synthetic vault, 1 January 2027. The plugin build was not loaded during this probe.

| Check | Result |
| --- | --- |
| `addIcon` registers an ID in `getIconIds`; `removeIcon` removes it | Passed |
| `setIcon` renders sanitizer output mapped into Obsidian's 100-unit outer frame | Passed: a 24-unit circle at `cx=12`, `cy=12`, `r=10` rendered 80 px wide fully inside a 96 px icon |

Not checked in that direct API probe: the built plugin loading a vault SVG folder and Unimian Map rendering. Both are covered by the native check below.

### Vault folder, Map rendering and lifecycle

Checked on desktop Obsidian 1.16.2 with an isolated profile and synthetic vault, 1 January 2027. Unitie `pnpm run verify` passed (54 files, 662 tests, coverage, build and conformance); Unimian `pnpm run verify` passed (79 files, 1227 tests, coverage, build and conformance). The native run loaded the Unimian build with the Unitie Task 4–5 working tree combined with the T63 icon-editor source changes.

- **Settings form:** **Settings → Unitie → Properties → Custom icons** showed the saved folder `Icons`. With one valid star SVG and one unsafe SVG it showed `1 icon added. 1 file skipped.` and `Icons/Bad.svg: The SVG has an unsupported element: script.` (settings popout window, 600 px).
- **Choose icons in a note:** The icon button on the `icon` property row opened the picker. Choosing Lucide `compass` wrote `icon: compass` and preserved `keep: untouched`. The picker also listed `unitie-qa-star`; choosing it wrote `icon: unitie-qa-star`.
- **Open Map:** While the note changed, the open Unimian Map redrew live: Lookout rendered `lucide-compass` and Harbor rendered the sanitized custom star in Obsidian's 100-unit frame. Status read `2 mapped · 0 skipped · Tiles off`.
- **Edit the SVG:** Replacing the star polygon with a circle in `Icons/QA Star.svg` triggered one refresh. The open Map marker changed to the circle without reloading, and the report still contained only `unitie-qa-star`.
- **Disable Unitie:** Disabling Unitie removed the custom icon (`getIcon("unitie-qa-star")` returned `null`). The open Map fell back to `lucide-map-pin` for the custom value while bare `compass` still resolved to `lucide-compass`. Re-enabling Unitie restored the star and redrew the Map.
- **Narrow width and dark theme:** At 320 px in `theme-dark`, with the left sidebar collapsed (276 px map), both 32×32 markers stayed within the map and their 16×16 icons were fully visible after **Fit markers**. Repeating the picker choice at that size and theme wrote `icon: tent` and then `icon: unitie-qa-star`; the open Map showed both the custom star and the Lucide compass.
- **Caveat:** after resizing the open Map from desktop width to 320 px, the previous center left both markers outside the viewport until **Fit markers** was clicked. Icon resolution itself remained correct.

Not checked: Obsidian 1.14.4 desktop, mobile, Unimian Map in a popout window, and a screen reader.
