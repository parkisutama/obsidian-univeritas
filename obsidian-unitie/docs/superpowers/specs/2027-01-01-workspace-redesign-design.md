# Desain ulang ruang kerja Unitie

## Tujuan

Tab Unitie mengikuti [Unitie.md §4](../../../Unitie.md): satu halaman fokus dengan satu judul, satu tindakan utama, breadcrumb, dan rincian yang dibuka saat perlu. Pengelola vault bisa berpindah dari objek ke properti ke nilai, lalu kembali ke tempat semula.

**Bukan tujuan:** fitur data baru, mengubah format kamus atau paket, menerjemahkan UI, dan menambah dependensi.

## Pendekatan

| Pilihan | Untung | Rugi |
| --- | --- | --- |
| **Sidebar + halaman (dipilih)** | Sesuai §4, ramah panel sempit | Objek dan detail nilai disusun ulang |
| Dua panel ala Notebook Navigator | Cepat berpindah item | Sempit, menyimpang dari satu halaman fokus |
| Rapikan yang ada | Paling cepat | Tanpa Ringkasan dan breadcrumb |

## Kerangka

- **Sidebar:** Overview, Objects, Properties, Data quality, Create note, Packages, Documentation. Ikon dan teks, halaman aktif diberi latar aksen.
- **Panel di bawah 600 px:** sidebar diganti satu dropdown di atas halaman.
- **Header halaman:** breadcrumb, judul, dan paling banyak satu tombol utama (`mod-cta`). Breadcrumb dipakai untuk kembali. Di panel sempit, bagian tengahnya diringkas menjadi `…`.
- **Baris daftar:** judul, keterangan redup, lencana jumlah, tanda `›`. Seluruh baris bisa diklik dan dipakai dengan papan ketik.
- **Kembali:** filter, posisi gulir, dan fokus pulih.

Acuan tampilan: baris dan header Notebook Navigator, baris pengaturan dan tombol kembali Unisastra, penanda tab aktif Unimian. Hanya memakai variabel CSS Obsidian.

## Halaman

| Halaman | Isi | Tindakan utama |
| --- | --- | --- |
| Overview | Jumlah objek, properti, definisi tanpa deskripsi, dan jalan pintas ke tiap halaman | Open dictionary |
| Objects | Daftar objek dan baris Base schema | New object |
| Object | Properti efektif (urutkan, buka, atur pemakaian), panduan, templat | Add property |
| Properties | Cari, lalu daftar dengan arti, contoh nilai, dan pemakai | New property |
| Property | Arti, pemakai, daftar nilai, pengaturan (label, deskripsi, panduan, ikon, tipe, editor) | Save |
| Value | Kapan digunakan, nilai tersimpan, label, warna, ikon, arsip, pratinjau, pemakai | Save |
| Data quality | Tampilan sekarang, diberi header yang sama | Scan vault |
| Create note | Objek, jalur, templat, pratinjau | Create note |
| Packages | Dua bagian: Export dan Import | Sesuai bagian |
| Documentation | Folder, opsi salinan, hasil | Generate |

Formulir tambah (objek, properti, pemakaian) muncul saat diminta, tidak selalu terbuka. Detail nilai menyimpan langsung ke kamus.

## Urutan pengerjaan

Satu commit per langkah, tiap langkah tetap bisa dipakai:

1. Kerangka: sidebar, header, breadcrumb, panel sempit.
2. Overview.
3. Properties, Property, Value.
4. Objects, Object.
5. Data quality, Create note, Packages, Documentation.

## Pemeriksaan

Tes lebih dulu untuk perilaku (navigasi, breadcrumb, pemulihan). Tiap langkah dilihat di Univault pada tema terang, gelap, dan lebar 320 px. Semua tindakan tetap bisa dipakai dengan papan ketik. Tanpa push.

## Diserahkan ke pelaksana

Jarak, ukuran huruf, pilihan ikon Lucide, dan pemecahan berkas di `src/ui/`.
