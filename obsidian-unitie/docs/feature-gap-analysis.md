# Analisis kesenjangan fitur Unitie

1 Januari 2027. Pembandingnya adalah Pretty Properties oleh Anareaty, Objects oleh Finn Kraemer, dan Property Presets oleh Parkis Utama. Status pembanding mengikuti fitur yang didokumentasikan publik. Status Unitie didasarkan pada kode workspace dan [QA tercatat](qa.md). Plugin pembanding tidak dijalankan dalam sesi ini.

**Ada** berarti fungsi inti tersedia. **Sebagian** berarti ada implementasi dasar atau alur terkait dengan selisih yang dijelaskan. **Belum** berarti belum ada alur tersebut. **Belum teruji** menandai kompatibilitas yang belum dibuktikan melalui QA langsung.

## Pretty Properties

[Dokumentasi fitur](https://github.com/anareaty/pretty-properties#readme) · [Rilis 2.3.10](https://github.com/anareaty/pretty-properties/releases/tag/2.3.10)

| Fitur pembanding | Status | Implementasi dan kesenjangan Unitie |
| --- | --- | --- |
| Warna pada nilai teks, daftar, dan tag di metadata | Ada | Unitie memberi warna pada nilai yang cocok dengan opsi kamus. QA desktop mencakup Live Preview, Reading view, dan panel properti samping. |
| Pilihan warna tema/kustom | Ada | Warna dan ikon opsi diatur dari detail opsi dalam kamus dan ditampilkan di pemilih. |
| Edit warna dari menu nilai pada catatan | Belum | Pengaturan warna ada di kamus. |
| Warna teks dan latar independen, default/transparan, dan pengaturan palet | Sebagian | Satu warna tersimpan per opsi. Belum ada kontrol independen atau konfigurasi daftar warna menu seperti di Pretty Properties. |
| Pewarnaan tag inline dan sinkronisasi Notebook Navigator | Belum | Dekorator Unitie menangani baris metadata catatan. |
| Selektor CSS berdasarkan nilai | Sebagian | Unitie menggunakan atribut internal berdasarkan ID opsi dan variabel warna. Belum ada kontrak CSS publik berdasarkan nilai. |
| Tombol pilihan teks dengan aturan folder dan opsi dari nilai yang pernah dipakai | Sebagian | Pemilih Unitie mendukung teks, daftar, dan tag dengan opsi per kunci kamus. Nilai dari catatan bisa diadopsi melalui Settings, tanpa pemuatan otomatis ke pemilih atau penyaringan berdasarkan folder/objek. |
| Dekorasi warna dan format tanggal di Bases | Belum | Bases membaca frontmatter Unitie secara native. Unitie tidak menerapkan dekorasi pada sel Bases. |
| Cover dari metadata dengan pilihan bentuk dan posisi | Belum | Belum ada renderer cover. |
| Banner gambar, warna, atau gradien | Belum | Belum ada renderer banner, editor gradien, atau generator gradien. |
| Ikon catatan dari gambar, emoji, atau ikon Obsidian | Belum | Ikon Unitie menandai definisi dan opsi. Tidak ada ikon pada judul atau bagian atas catatan. |
| Sembunyikan properti tertentu/kosong, header, tombol tambah, dan blok metadata | Belum | Belum ada aturan visibilitas atau perintah untuk menampilkan kembali properti tersembunyi. |
| Warna tanggal relatif dan format tanggal/waktu kustom | Belum | Unitie membaca dan merangkum tanggal/waktu. Tampilan saat mengedit mengikuti widget native. |
| Template format tampilan dan helper durasi | Belum | Templat Unitie dipakai saat pembuatan catatan. Belum ada format render nilai berbasis template. |
| Progress bar angka/teks numerik dan maksimum dari properti lain | Sebagian | Editor progress ada dalam skema dan menerima angka, tetapi belum merender progress bar, rasio, atau maksimum. Pretty Properties mendokumentasikan progress bar di catatan dan memberi contoh formula terpisah untuk Bases. |
| Klik nilai untuk mencari di vault | Belum | Unitie punya pencarian kamus dan tabel pemakaian nilai, tanpa pintasan pencarian vault dari nilai catatan. |
| Sisip gambar/emoji dan hapus tag inline | Belum | Pemilih ikon Unitie digunakan untuk definisi dan opsi. |
| API publik untuk warna atau gradien, termasuk dari Templater | Belum | Unitie mendukung tautan langsung ke detail dan integrasi pembuatan dengan Templater, tanpa API tampilan publik. |
| Bahasa Inggris dan Rusia | Belum | UI Unitie saat ini berbahasa Inggris. |

Rujukan Unitie. [Dekorasi dan pemilih](../src/ui/PropertyValues.ts) · [Warna](../src/ui/ColorPicker.ts) · [Model](../src/domain/Model.ts) · [Validasi skema](../src/domain/Schema.ts).

## Objects

[Dokumentasi fitur, pengaturan, dan dukungan platform oleh Finn Kraemer](https://github.com/Finn-Kraemer/obsidian-objects#readme)

| Fitur pembanding | Status | Implementasi dan kesenjangan Unitie |
| --- | --- | --- |
| Definisi tipe, templat per tipe, dan pengisian frontmatter | Ada | Objek memiliki penanda kunci/nilai dan templat. Catatan baru memakai Note standard, skema objek, dan nilai awal. |
| Integrasi Templater dan pemeriksaan statusnya | Sebagian | Unitie memilih file Templater per objek dan memberi tahu jika plugin atau file belum tersedia. Jalur tersebut kembali ke templat Markdown. Pemeriksaan ini muncul di alur pembuatan. |
| Variabel judul, tanggal, dan waktu tanpa Templater | Belum | Templat Markdown digabung dengan frontmatter. Variabel dinamis dapat dipakai melalui Templater. |
| Pemicu di editor dengan simbol yang dapat diganti dan saran tipe | Belum | Pembuatan dimulai dari Create note di Settings. Belum ada pemicu atau suggester tipe di editor. |
| Pemetaan pemicu ke templat, folder, properti, dan sakelar aktif | Sebagian | Objek bisa dipetakan ke templat dan properti. Belum ada pemicu, folder bawaan per objek, atau sakelar per pemicu. |
| Folder templat global, folder output bawaan, dan routing menurut tipe | Sebagian | Unitie menyediakan pemilih folder manual dan memakai lokasi catatan baru Obsidian saat kosong. Templater dapat memindahkan file. Routing bawaan per objek belum ada. |
| Saran catatan lama berdasarkan folder dan metadata | Belum | Unitie menolak jalur bentrok dan memiliki penanda tipe. Belum ada pencarian catatan lama dalam alur pembuatan. |
| Buat atau pakai catatan lama dan sisipkan tautan di kursor | Belum | Catatan baru dibuka dari Settings. Tidak ada mode pakai ulang dan penyisipan tautan di editor asal. |
| Buka catatan baru atau buat di latar | Sebagian | Unitie membuka catatan setelah membuatnya. Belum ada pilihan membuat di latar. |
| Pemetaan pemicu ke perintah Obsidian | Belum | Unitie punya perintahnya sendiri. |
| Filter catatan terarsip lewat tag/properti | Belum | Arsip Unitie berlaku pada opsi kamus. Tidak ada filter catatan terarsip dalam pencarian objek. |
| Desktop dan mobile | Belum teruji di mobile | Manifest Unitie mengizinkan mobile. QA tercatat di desktop. Objects mendokumentasikan uji Linux, Android, dan iOS. |

Rujukan Unitie. [Model objek](../src/domain/Model.ts) · [Skema](../src/domain/Schema.ts) · [Pembuatan catatan](../src/ui/CreateDialog.ts) · [Perintah](../src/main.ts).

## Property Presets

[Dokumentasi fitur, semantik tipe, penyimpanan, dan perintah](https://github.com/parkisutama/obsidian-property-presets#readme)

| Fitur pembanding | Status | Implementasi dan kesenjangan Unitie |
| --- | --- | --- |
| Tombol preset di Live Preview dan Reading view | Ada | Tombol muncul untuk kunci dengan opsi aktif. Panel properti samping juga tercakup dalam QA desktop. |
| Pilihan teks tunggal | Ada | Pilihan mengganti nilai. Unitie juga bisa mengosongkannya. |
| Daftar, multitext, dan tag tanpa duplikasi | Ada | Unitie menambah pilihan yang belum ada dan melepas pilihan yang dipilih ulang. Nilai lain dipertahankan. Multitext native memakai penyimpanan list. |
| Preset angka, tanggal, datetime, dan checkbox yang didokumentasikan | Sebagian | Unitie mengenal tipe tersebut dalam penyimpanan, ringkasan dan tipe widget. Pemilih preset hanya menangani teks, daftar, dan tag. |
| Saran otomatis saat mengetik YAML di Source mode | Belum | Perintah Set property value memberi akses ke pemilih dan menulis frontmatter setelah konfirmasi pilihan. Belum ada saran di kursor YAML. |
| Konfigurasi per vault | Ada | Kamus Unitie dikelola dari Settings dan membawa label, panduan, urutan, warna, ikon, serta arsip. |
| Pengeditan presets.json dan types.json, termasuk melalui modal | Sebagian | Unitie memberi editor visual dan pengaturan tipe Obsidian dengan konfirmasi. Belum ada pembaca, penulis, atau importir format konfigurasi Property Presets. |
| Pemuatan ulang eksternal, perintah reload dan refresh ikon | Sebagian | Dekorasi diperbarui setelah simpan dan melalui callback perubahan pengaturan eksternal. Belum ada perintah refresh khusus atau pemantauan file Property Presets. |
| Mobile | Belum teruji | Manifest mengizinkan mobile dan perintah menyediakan jalur akses ke pemilih. Pengujian perangkat mobile belum tercatat. |

Rujukan Unitie. [Semantik nilai](../src/domain/Values.ts) · [Pemilih](../src/ui/PropertyValues.ts) · [Tipe Obsidian](../src/platform/VaultProperties.ts) · [Pemuatan ulang](../src/main.ts).

## Kemampuan Unitie yang sudah tersedia

| Kemampuan | Implementasi |
| --- | --- |
| Kamus bersama dan Note standard | Definisi properti memiliki ID stabil. Setiap objek memakai skema dasar dan dapat mengatur nilai awal, urutan, serta anjuran per penggunaan. [Skema](../src/domain/Schema.ts) |
| Inventaris dan adopsi dari vault | Daftar properti terkelola dan belum terkelola, tipe, jumlah pemakaian, serta adopsi nilai yang ditemukan di catatan menjadi opsi. [Kamus](../src/ui/Dictionary.ts) · [Detail properti](../src/ui/PropertyPage.ts) |
| Audit dan pemeriksaan sebelum penghapusan | Audit kunci/opsi asing dan ketidakcocokan tipe. Penghapusan memeriksa catatan dan skema yang masih menggunakan definisi. [Audit](../src/domain/Audit.ts) · [Penghapusan](../src/domain/Delete.ts) |
| Konflik templat | Jalur Markdown memberi pratinjau dan pilihan resolusi konflik. Jalur Templater memberi pratinjau properti yang akan diperiksa, mempertahankan nilai dari templat, lalu melaporkan perbedaan nilai awal. [Pembuatan](../src/ui/CreateDialog.ts) |
| Paket dan dokumentasi Markdown | Unitie mendukung ekspor/impor definisi dengan resolusi konflik dan dokumentasi Markdown dengan pemeriksaan sebelum keluaran lama ditimpa. [Paket](../src/ui/Exchange.ts) · [Kebijakan keluaran](../src/domain/OutputPolicy.ts) |
| Ikon properti, nilai, dan catatan | Pemilih ikon Lucide dipakai untuk definisi properti, nilai, dan properti catatan. Folder SVG lokal vault menambahkan ikon `unitie-…` hingga 500 berkas, melaporkan berkas yang dilewati, dan tidak ikut diekspor dalam paket. [Pemilih](../src/ui/IconPicker.ts) · [Folder ikon](../src/platform/IconFolder.ts) |

## Urutan penutupan kesenjangan

| Prioritas | Kesenjangan | Hasil yang dapat diuji |
| --- | --- | --- |
| 1 | Alur Objects di editor | Pengguna memilih tipe dari editor, memilih catatan lama atau membuat yang baru, lalu menyisipkan tautan di kursor. Skema dan alur pembuatan Unitie tetap menjadi sumber definisi. |
| 1 | Autocomplete YAML | Saran muncul ketika kursor berada pada nilai frontmatter dan memakai opsi aktif dari kamus yang sama dengan pemilih visual. |
| 2 | Editor progress dan relation | Progress merender kemajuan dari angka. Relation menyediakan pemilih catatan dengan tautan native dan, bila dikonfigurasi, penyaringan berdasarkan tipe objek. |
| 2 | Migrasi Property Presets | Pengguna dapat meninjau pemetaan tipe dan nilai, serta konflik, sebelum mengimpor kedua file konfigurasi. |
| 2 | Konteks per objek | Folder tujuan bisa ditetapkan per objek. Pilihan yang ditampilkan bisa dibatasi per objek sambil mempertahankan definisi kamus bersama. |
| 3 | Paritas visual Pretty Properties | Format tanggal, visibilitas properti, dan gaya di Bases bisa dinilai terpisah. Cover, banner, gradien, dan API tampilan adalah perluasan visual tersendiri. |

Ukuran prioritas di atas adalah dampak pada alur sehari-hari dan pemanfaatan fondasi Unitie yang sudah tersedia. Kompatibilitas saat memakai plugin lain yang memodifikasi baris metadata dan dukungan perangkat mobile masih memerlukan QA langsung. [QA Unitie](qa.md) · [Batas kompatibilitas](../README.md).
