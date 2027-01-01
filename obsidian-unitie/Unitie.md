# Unitie — Spesifikasi produk

**Univeritas · Desain produk · Draf 0.2 · 1 Januari 2027**

Unitie adalah pengelola skema properti untuk Obsidian. Pengguna mendefinisikan sebuah properti sekali, lalu merangkainya menjadi skema untuk berbagai jenis catatan. Setiap orang yang memakai vault dapat menemukan arti suatu nilai, alasan penggunaannya, dan objek yang menggunakannya.

Nama **Unitie** mengambil dua makna *tie*. **Mengikat** berarti menyatukan properti di seluruh vault menjadi satu rangkaian. **Seri atau imbang** menggambarkan keseimbangan antara standar bersama dan kebebasan menyusun setiap jenis catatan.

> Satu properti, satu makna di seluruh vault.

**Lisensi Unitie** — [GNU GPL versi 3 saja](LICENSE) (`GPL-3.0-only`).

**Prioritas rilis pertama** — Pengelola dapat menyiapkan standar vault dari awal, membuat catatan sesuai standar, dan menerbitkan panduan Markdown yang bisa dibaca tanpa Unitie. Seluruh alur ini harus berjalan hanya dengan Obsidian dan Unitie.

## 1. Posisi dalam Univeritas

| Produk | Tanggung jawab |
| --- | --- |
| Unitie | Kamus data, skema objek, templat, pilihan nilai, tampilan, dan dokumentasi |
| Obsidian | Catatan Markdown, properti native, dan tautan antarcatatan |
| Obsidian Bases | Pemilihan, penyaringan, dan pengelompokan catatan |

Unitie dikembangkan di proyek tersendiri. Pengguna dapat memakai kamus tanpa mengaktifkan pembuatan catatan atau pewarnaan. Kamus dan skema Unitie dapat digunakan langsung di Obsidian. Plugin lain dapat membaca definisi melalui API opsional.

## 2. Pengalaman utama

Seorang pengelola vault membuat templat dasar yang memuat properti bersama. Saat menyusun skema **Project** dan **Task**, ia memilih **Status** dari kamus. Keduanya kini memakai kunci `status`, definisi, pilihan, urutan, dan warna yang sama.

Ketika rekan tim ingin membuat `status_task`, Unitie menampilkan **Status** beserta definisi dan contoh nilainya. Rekan tersebut dapat memakai kembali properti yang ada. Untuk **Book**, ia membuat `reading_status` karena *Reading* dan *Finished* menjelaskan proses yang berbeda.

Ketika anggota baru bertanya kapan memakai *On hold*, ia membuka nilai itu dari skema Project, membaca panduannya, lalu kembali ke Project. Pengelola dapat membagikan definisi yang sama ke vault lain tanpa menyertakan catatan proyek.

**Ukuran keberhasilan utama** adalah kemampuan menyelesaikan alur tersebut tanpa mengedit JSON, menduplikasi definisi, atau mengubah catatan lama.

## 3. Aturan kamus data

| Entitas | Data yang dimiliki | Aturan |
| --- | --- | --- |
| Jenis objek | ID, nama, deskripsi, panduan, penanda jenis, templat | Satu jenis dapat merujuk banyak properti |
| Properti | ID, kunci frontmatter, label, deskripsi, panduan, tipe penyimpanan, editor, ikon | Satu definisi global dapat dipakai banyak jenis objek |
| Pemakaian properti | Referensi properti, posisi, nilai awal, anjuran pengisian | Berlaku pada skema terkait |
| Pilihan nilai | ID, nilai tersimpan, label, deskripsi, contoh penggunaan, warna, ikon, urutan | Berlaku sama pada setiap pemakaian properti induk |
| Templat | Nama, isi Markdown, referensi skema | Isi dapat bervariasi tanpa menyalin definisi properti |

ID stabil menghubungkan definisi di dalam paket. Kunci dan nilai tersimpan menghubungkan kamus dengan frontmatter. Mengubah label **Status** menjadi **Tahap pekerjaan** hanya memperbarui tampilan. Mengganti kunci `status` atau nilai tersimpan `Done` memerlukan migrasi data terpisah.

### Note standard dan skema objek

Unitie meningkatkan pengalaman Obsidian, bukan membuat sistem skema baru. Unitie menyediakan dan mengelola properti. Objek menstandarkan cara catatan dari satu jenis dibuat. Urutannya: properti didefinisikan dulu, objek kemudian. Pengisian otomatis stempel waktu dan judul adalah tugas plugin Linter, sehingga Unitie tidak menambah isian otomatis, preset, atau pembuat frontmatter.

- **Note standard** adalah standar metadata untuk semua catatan, misalnya `created`, `modified`, dan `tags`. Ia bukan objek setingkat Project atau Task, punya halaman sendiri, dan propertinya masuk ke setiap catatan yang dibuat melalui Unitie, ditambah properti milik objeknya. Format data tersimpannya tetap `base`.
- Skema objek menambahkan referensi properti. Halaman objek menandai properti warisan dari Note standard dan menyediakan jalan membukanya. Jika properti warisan dipilih lagi, editor membuka pemakaian yang sudah ada. Hasil akhir hanya memuat satu kunci.
- Urutan awal mengikuti Note standard lalu skema objek. Setiap objek dapat menyimpan urutan dan nilai awal sendiri. Nilai awal harus sesuai dengan tipe dan pilihan global.
- Halaman Note standard menampilkan daftar objek terdampak. Catatan lama tetap utuh.
- Penanda jenis dapat dikonfigurasi. Contoh awal memakai `type: project`. Jika jenis tidak dikenali, kamus global tetap tersedia. Unitie tidak menebak jenis dari nama file.

### Batas definisi global

Objek tidak dapat mengganti arti, tipe, pilihan, warna, ikon, atau urutan pilihan suatu properti. Jika kebutuhan berbeda, pengguna dapat membuat properti baru dengan kunci dan definisi tersendiri. Dua properti boleh memiliki teks nilai yang sama dengan arti berbeda. Pencarian visual selalu memakai pasangan kunci properti dan nilai tersimpan.

Nilai aktual di luar daftar tetap terlihat dan ditandai sebagai belum terdaftar. Pengguna dapat mendokumentasikannya atau membiarkannya. Mengarsipkan pilihan menyembunyikannya dari saran baru dan mempertahankan arti serta tampilan nilai lama.

## 4. Desain ruang kerja

Unitie dibuka sebagai tab Obsidian. Pengaturan plugin memuat preferensi umum. Setiap halaman kerja memiliki satu judul, satu tindakan utama, tombol kembali pada halaman rincian, dan rincian yang dapat dibuka sesuai kebutuhan.

| Halaman | Pertanyaan utama | Tindakan utama |
| --- | --- | --- |
| Ringkasan | Apa saja yang sudah didefinisikan dan perlu ditinjau? | Buka kamus |
| Properti | Apakah definisi yang saya perlukan sudah ada? | Cari atau buat properti |
| Detail properti | Apa artinya dan siapa yang terdampak jika diubah? | Kelola pilihan |
| Detail nilai | Kapan nilai ini digunakan? | Edit panduan dan tampilan |
| Note standard | Properti apa yang masuk ke setiap catatan? | Tambah properti |
| Objek | Jenis catatan apa yang tersedia? | Buat jenis objek |
| Detail objek | Properti dan templat apa yang digunakan, dan mana yang diwarisi? | Tambah properti |
| Kualitas data | Apa yang belum konsisten? | Bandingkan temuan |
| Impor dan ekspor | Apa yang akan dipindahkan atau berubah? | Tinjau paket |

Urutan menu dan daftar bagian: Ringkasan, Properti, Note standard, Objek, Buat catatan, Kualitas data, Paket, Dokumentasi. Selama kamus belum punya properti, halaman Note standard dan Objek mengarahkan ke Properti lebih dulu.

### Contoh halaman fokus

~~~text
← On hold                                    [Edit nilai]
Status · Digunakan oleh Project dan Task

Kapan digunakan
Pekerjaan sudah berjalan lalu dihentikan sementara.
Gunakan Planned bila pekerjaan belum dimulai.

Nilai tersimpan      On hold
Warna                Oranye
Ikon                 Jeda

Pratinjau            [Ⅱ On hold]
Digunakan oleh       Project · Task
~~~

Halaman nilai yang sama dapat dibuka melalui **Unitie / Properti / Status / On hold**. Tombol kembali (panah di samping judul) membuka halaman induk serta memulihkan filter, posisi gulir, dan fokus sebelumnya. Pada tautan langsung tanpa riwayat, tombol itu mengikuti susunan kamus.

- **Tambah properti** menampilkan pencarian lebih dahulu. Hasil memuat kunci, arti, contoh pilihan, dan objek pemakai. Kemiripan nama hanya menjadi saran.
- **Edit definisi global** menampilkan semua objek terdampak. **Atur di Project** hanya memuat pengaturan lokal yang diizinkan.
- **Dokumentasi** menyediakan ringkasan singkat dan catatan Markdown pada objek, properti, dan nilai. Definisi kosong muncul sebagai pekerjaan dokumentasi yang belum selesai.
- **Panel sempit** menampilkan satu halaman per waktu. Navigasi samping berubah menjadi menu; tombol kembali dan judul tetap sebaris.
- Semua tindakan dapat diakses dengan papan ketik. Pengurutan menyediakan tombol naik dan turun. Label dan ikon tetap terbaca tanpa warna. Pratinjau mengikuti tema terang dan gelap.

## 5. Pembuatan dan pengisian catatan

Unitie menyusun frontmatter dari referensi skema, lalu menambahkan isi templat Markdown. Jika templat lama sudah memuat kunci yang sama dengan nilai berbeda, pengguna memilih nilai dalam pratinjau sebelum pembuatan. Unitie tidak menghasilkan dua kunci identik.

~~~yaml
---
type: project
status: Planned
priority: Medium
owner: "[[Ayu]]"
---
~~~

| Editor Unitie | Penyimpanan native | Perilaku |
| --- | --- | --- |
| Pilihan tunggal | Teks | Memilih satu nilai |
| Pilihan jamak | Daftar | Menambahkan nilai tanpa duplikasi |
| Relasi | Teks atau daftar | Menyimpan tautan sesuai pengaturan vault |
| Angka atau progres | Angka | Memisahkan format tampilan dari angka |
| Tanggal, tanggal dan waktu, kotak centang | Tipe native terkait | Mempertahankan semantik Obsidian |

Pilihan awal diisi hanya saat membuat catatan. Anjuran pengisian menghasilkan peringatan yang dapat dilewati. Unitie tidak mengubah status berdasarkan aktivitas, memaksa alur tugas, atau menyisipkan metadata internal ke setiap catatan.

Lokasi catatan diisi lewat **Folder** (opsional, dengan saran folder vault) dan **Nama catatan**. Folder kosong berarti lokasi catatan baru bawaan Obsidian. Objek dapat menunjuk satu berkas templat Templater: pratinjau tidak menjalankannya, dan setelah catatan dibuat Unitie hanya melengkapi properti skema. Templat boleh memindahkan catatan (`tp.file.move`); Unitie mengikuti lokasi akhirnya dan tidak mengembalikannya. Jika berkas atau Templater tidak ada, templat Markdown bawaan dipakai.

## 6. Adopsi vault lama dan kualitas data

Pemindaian pertama bersifat baca-saja. Kamus membedakan properti terkelola, properti yang baru ditemukan, dan definisi tanpa pemakaian. Jumlah pemakaian skema dan jumlah catatan aktual ditampilkan terpisah.

Untuk pasangan `status` dan `task_status`, halaman perbandingan menampilkan tipe, arti, distribusi nilai, objek pemakai, serta jumlah catatan yang memiliki kedua kunci. Pengguna dapat mempertahankan dua definisi. Unitie tidak menyimpulkan bahwa *Done* dan *Completed* setara tanpa keputusan pengguna.

Audit juga menandai tipe tidak cocok, nilai belum terdaftar, properti yang dianjurkan tetapi kosong, dan dokumentasi yang belum lengkap. Migrasi massal berada di luar rilis awal. Desain migrasi kelak harus menangani konflik per catatan, referensi Bases dan templat yang dapat diperiksa, batas pemeriksaan, cadangan, dan pemulihan.

## 7. Portabilitas dan kerja bersama

**Paket JSON berversi** merupakan format pertukaran. **Dokumentasi Markdown** merupakan hasil baca yang dapat dibagikan. Pengguna dapat mengekspor seluruh kamus atau sebagian objek. Ekspor sebagian menyertakan seluruh definisi yang dirujuk tepat sekali.

Contoh paket minimal berikut mengikat dua objek ke satu properti. ID dan nama bidang merupakan rancangan awal.

~~~json
{
  "schemaVersion": 1,
  "name": "Pekerjaan",
  "properties": [
    {
      "id": "p-status",
      "key": "status",
      "label": "Status",
      "description": "Tahap pelaksanaan pekerjaan.",
      "storage": "text",
      "editor": "select",
      "options": [
        {
          "id": "v-planned",
          "value": "Planned",
          "description": "Sudah direncanakan dan belum dimulai.",
          "color": "purple"
        },
        {
          "id": "v-hold",
          "value": "On hold",
          "description": "Pekerjaan yang sudah dimulai lalu dijeda.",
          "color": "orange"
        }
      ]
    }
  ],
  "objects": [
    {
      "id": "project",
      "name": "Project",
      "description": "Inisiatif dengan hasil yang ditentukan.",
      "properties": [{"ref": "p-status", "defaultOption": "v-planned"}]
    },
    {
      "id": "task",
      "name": "Task",
      "description": "Satu tindakan yang dapat diselesaikan.",
      "properties": [{"ref": "p-status"}]
    }
  ]
}
~~~

Urutan elemen dalam daftar menentukan urutan tampilan. Paket lengkap dapat menyertakan skema dasar, ikon, panduan, dan templat yang dipilih secara eksplisit. Ekspor tidak memuat isi catatan pengguna, daftar file pemakai, statistik vault, atau kredensial. Pratinjau memperlihatkan teks dokumentasi dan templat yang ikut dibagikan.

### Kontrak impor

1. Periksa versi, tipe, keunikan ID dan kunci, referensi, serta nilai awal. Hentikan impor bila paket rusak atau versinya belum didukung.
2. Kelompokkan definisi menjadi baru, identik, dan konflik. Tampilkan perbedaan termasuk warna, urutan, dan dokumentasi. Kunci sama dengan ID berbeda memerlukan peninjauan sebelum dipetakan.
3. Pengguna memilih untuk memakai definisi lokal, membuat definisi terpisah dengan kunci baru, atau menerima perubahan global setelah meninjau dampaknya. Petakan ulang semua referensi terkait.
4. Tampilkan ringkasan akhir. Pembatalan tidak mengubah vault. Simpan salinan konfigurasi sebelumnya dan terapkan perubahan sebagai satu kesatuan. Pulihkan konfigurasi jika penyimpanan gagal.
5. Impor ulang paket identik tidak menambah definisi. Impor tidak mengeksekusi perintah atau skrip templat dan tidak menulis ulang catatan.

Dokumentasi Markdown menghasilkan indeks, halaman objek, serta halaman properti dengan tabel nilai dan tautan balik ke objek pemakai. Regenerasi hanya boleh menimpa keluaran yang dikenali dan belum diedit. Jika ada perubahan manual, tawarkan salinan baru.

Paket JSON pada bagian ini hanya berlaku untuk format asli Unitie. Pengguna dapat menyelesaikan penyiapan vault dan membuat dokumentasi tanpa membuat atau mengimpor paket.

## 8. Modul dan integrasi

| Modul | Tanggung jawab |
| --- | --- |
| Kamus | Identitas, definisi, referensi, validasi, dan versi |
| Objek dan templat | Penyusunan skema efektif serta pembuatan catatan |
| Pilihan dan tampilan | Editor, saran, ikon, dan warna berbasis tema |
| Indeks pemakaian | Penghitungan, pencarian, dan audit baca-saja |
| Pertukaran | Paket, konflik, dan dokumentasi |
| Integrasi | API metadata baca-saja untuk plugin dan skrip |

Kamus menjadi sumber definisi. Frontmatter menjadi sumber nilai aktual. Indeks dapat dibangun ulang. Saat indeks belum selesai, UI menunjukkan progres dan tidak menyatakan bahwa suatu properti tidak dipakai.

### Tampilan di Obsidian Bases

Unitie memberi gaya pada view Table, Cards, dan List bawaan. Pengguna tidak perlu membuat view baru, dan berkas `.base` tidak berubah.

- Pencarian gaya memakai ID properti milik Bases dan nilai mentah catatan. Nama kolom yang diganti pengguna dan teks tampilan tidak dipakai. Jika identitas sel tidak pasti, sel dibiarkan seperti aslinya.
- Hanya properti catatan yang diberi gaya. Formula dan properti file dilewati, termasuk `file.tags`.
- Aturan visibilitas properti catatan tidak berlaku pada kolom Bases.
- Setiap properti dapat mengatur view yang diberi gaya dan bentuk nilainya (**Badge** atau **Dot and icon**). Setelan disimpan pada `presentation.bases`; bawaannya badge di semua view.
- SDK Obsidian tidak menyediakan cara mengubah perender view bawaan. Pengetahuan tentang struktur internal dibatasi pada satu adapter, `src/platform/BasesViews.ts`. Jika strukturnya berubah pada versi Obsidian berikutnya, view kembali ke tampilan asli.

### API metadata publik

[API metadata baca-saja v1](docs/metadata-api.md) menyediakan pencarian definisi berdasarkan kunci, pilihan berurutan, tampilan berdasarkan pasangan kunci dan nilai, serta pemberitahuan perubahan dengan fungsi pelepasan langganan. Konsumen menerima data baca-saja. API tidak memberi kewenangan untuk menulis catatan.

Konsumen dapat memakai definisi dan pilihan kamus untuk memberi label pada tampilan, menyusun filter, atau menambahkan konteks pada laporan. Konsumen tetap dapat membaca nilai aktual dari frontmatter dan menentukan perilaku ketika definisi tidak tersedia.

### Dukungan plugin lain

Unitie mengambil inspirasi dari pemicu dan templat [Objects](https://github.com/Finn-Kraemer/obsidian-objects), pemilihan nilai [Property Presets](https://github.com/parkisutama/obsidian-property-presets), serta tampilan properti [Pretty Properties](https://github.com/anareaty/pretty-properties). Target jangka panjangnya adalah menyediakan kemampuan tersebut langsung di Unitie.

**Pemakaian bersamaan dengan Pretty Properties atau Objects tidak didukung dalam MVP.** Jika tampilan properti bertumpuk atau satu pemicu menjalankan dua tindakan, nonaktifkan plugin yang menangani fungsi serupa. Unitie tidak menonaktifkan plugin lain secara otomatis. Cantumkan batas dukungan ini di panduan pemasangan dan pemecahan masalah.

MVP tidak membaca konfigurasi ketiga plugin tersebut dan tidak bergantung pada API mereka. Pemindaian vault hanya membaca properti catatan. Pertimbangkan importir lama hanya jika ada kebutuhan pengguna yang nyata.

## 9. Tahapan pengembangan

| Tahap | Hasil yang dapat diuji |
| --- | --- |
| MVP 1 · Kamus data | Definisikan properti dan pilihan nilai global |
| MVP 2 · Editor objek | Susun skema dasar dan jenis objek seperti Project dan Task, lalu tulis panduan tiap objek |
| MVP 3 · Editor properti | Atur tipe, editor, warna, ikon, dan nilai awal per skema. Tulis panduan properti dan pilihan nilai |
| MVP 4 · Kualitas data | Pindai vault secara baca-saja, temukan properti lama, dan periksa nilai yang belum terdaftar |
| MVP 5 · Pembuatan catatan | Buat catatan dari satu templat dengan pratinjau skema dan konflik |
| MVP 6 · Impor dan ekspor | Pertukarkan paket asli Unitie antar-vault |
| MVP 7 · Dokumentasi Markdown | Hasilkan indeks dan halaman panduan yang saling terhubung. Lindungi suntingan manual saat regenerasi |
| Penggunaan sehari-hari | Editor properti, saran YAML, relasi, beberapa templat, pemicu pembuatan, audit lanjutan |
| Integrasi | Sediakan API metadata baca-saja dan berversi. Uji lookup, langganan perubahan, serta perilaku konsumen ketika metadata tidak tersedia. |
| Fitur lanjutan | Lengkapi pemicu, format visual, progres, sampul, banner, dan ikon catatan |
| Migrasi data vault | Peninjauan konflik, perubahan massal dengan pemulihan, dan laporan referensi yang belum dapat diperiksa |
| Terakhir · opsional | Evaluasi impor konfigurasi Objects, Pretty Properties, dan Property Presets bila dibutuhkan |

## 10. Kriteria penerimaan MVP

| ID | Skenario | Hasil yang harus terlihat |
| --- | --- | --- |
| U01 | Project dan Task menambahkan Status | Kamus memuat satu definisi dengan dua objek pemakai |
| U02 | Warna dan panduan On hold diubah dari Project | Task menampilkan perubahan yang sama tanpa perubahan isi catatan |
| U03 | Pengguna mencari status_task | Status yang sudah ada dapat dibandingkan dan dipakai kembali |
| U04 | Book memakai reading_status | Pilihan Book tidak mengubah status pekerjaan |
| U05 | Properti dasar ditambahkan lagi di Project | Pratinjau dan file akhir hanya memiliki satu kunci tersebut |
| U06 | Pengguna kembali dari detail nilai pada panel sempit | Jalur, fokus, dan filter semula pulih |
| U07 | Vault lama berisi nilai asing | Nilai tetap terlihat dan pemindaian tidak mengubah file |
| U08 | Paket diekspor lalu diimpor dua kali di vault kosong | Definisi, urutan, warna, dokumentasi, dan referensi tetap setara tanpa duplikasi |
| U09 | Paket memiliki konflik atau referensi putus | Pembatalan atau kegagalan mempertahankan konfigurasi awal |
| U10 | Unitie dinonaktifkan setelah membuat catatan | Properti dan tautan tetap terbaca di Obsidian dan dapat digunakan oleh Bases |
| U11 | Pengguna mengurutkan pilihan tanpa tetikus | Urutan dapat diubah dengan papan ketik dan dibaca pada kedua tema |
| U12 | Di vault kosong dengan hanya Unitie sebagai plugin komunitas, pengguna menyusun Project dan Task, membuat catatan, lalu menghasilkan panduan | Tanpa JSON atau impor, indeks menautkan kedua objek ke satu halaman Status yang memuat panduan On hold dan tautan balik. Semua halaman tetap terbaca saat Unitie dinonaktifkan |
| U13 | Pengguna memperbarui definisi dan menghasilkan ulang panduan setelah satu halaman diedit manual | Halaman yang belum diedit diperbarui, suntingan manual tetap utuh, dan Unitie menawarkan salinan baru |

## 11. Keputusan sebelum implementasi

- Tentukan lokasi penyimpanan kamus aktif dan cara mendeteksi dua perubahan bersamaan pada vault tersinkronisasi.
- Uji apakah satu penanda jenis per catatan cukup untuk kebutuhan awal. Rancangan ini mengasumsikan satu jenis utama.
- Pilih strategi untuk ID stabil, perubahan kapitalisasi kunci, dan konflik antar-vault.
- Uji prototipe navigasi di desktop dan seluler, terutama alur dari objek ke nilai lalu kembali.
- Tentukan folder keluaran dokumentasi dan cara mengenali hasil yang telah diedit manual.
