---
title: Unitie
created: 2027-01-01T19:00:00+07:00
tags: [unitie]
lang: id
related: [README.md]
---

# Unitie

[English](README.md)

Unitie adalah plugin Obsidian untuk menyusun kamus data bersama, skema objek, dan dokumentasi vault. Catatan dibuat sebagai Markdown dengan frontmatter biasa dan tetap dapat dibaca melalui Obsidian Bases.

## Pemasangan lokal

Jalankan `pnpm install --frozen-lockfile` lalu `pnpm build`. Salin `main.js`, `manifest.json`, dan `styles.css` dari `dist/` ke folder `.obsidian/plugins/unitie` di vault. Muat ulang vault, aktifkan Unitie di Community plugins, lalu buka **Settings → Unitie** atau jalankan **Unitie: Open settings**.

Gunakan **Properties** untuk mendefinisikan properti. Di **Objects**, pilih skema dasar atau objek, tambahkan properti dari kamus, lalu simpan templat Markdown. **Create note** menampilkan pratinjau konflik. Gunakan **Data quality** untuk membaca metadata, **Packages** untuk menyalin paket JSON Unitie, dan **Docs** untuk menghasilkan panduan Markdown.

Di editor Markdown, **Unitie: Link or create object** mencari catatan bertipe objek atau membuatnya lewat pratinjau, lalu menyisipkan tautan. Folder bawaan dapat diatur per objek. Untuk membuka pemilih saat mengetik, aktifkan pemicu di **Settings → Unitie → Objects**.

Editor **progress** menampilkan indikator 0–100. Detail properti juga menyediakan format tanggal dan aturan visibilitas. Jalankan **Unitie: Reveal or hide hidden properties** untuk meninjau properti yang disembunyikan.

Di properti catatan, nilai yang terdaftar di kamus tampil dengan warna dan ikonnya. Tombol di baris properti membuka pemilih nilai; untuk daftar dan tag, memilih nilai menambah atau menghapusnya. Di mode sumber atau di ponsel, jalankan **Unitie: Set property value**. Catatan hanya ditulis setelah Anda memilih.

Untuk ikon kustom, letakkan berkas SVG langsung di satu folder vault lalu pilih folder itu di **Properties → Custom icons**. Unitie mendaftarkan hingga 500 anak SVG langsung, menamai tiap ikon dengan awalan `unitie-` diikuti nama berkas huruf kecil dengan setiap deret di luar `a-z0-9` diganti tanda hubung, dan melaporkan berkas yang dilewati (lebih dari 32 KB, tidak aman, tidak terbaca, namanya duplikat, atau melewati batas). Jalur folder hanya disimpan di vault tersebut dan tidak ikut diekspor dalam paket. Nama ikon kustom tetap berupa teks biasa di catatan dan tampil sebagai nama tak dikenal saat Unitie dinonaktifkan. Kamus yang memakai editor `icon` memerlukan versi ini di setiap perangkat yang tersinkronisasi, karena versi Unitie sebelumnya menolak editor yang tidak dikenal.

Di view Table, Cards, dan List bawaan Obsidian Bases, nilai yang sama tampil sebagai badge berwarna dengan ikon, progres 0–100, dan format tanggal dari kamus. Arahkan kursor ke nilai, header kolom, atau label kartu untuk membaca deskripsinya. Atur view yang memakai gaya ini dan bentuk nilainya per properti di **Show styling in Bases**. Sel tetap disunting dengan kontrol bawaan Obsidian, dan kolom formula serta properti file tidak diberi gaya.

[API metadata baca-saja v1](docs/metadata-api.md) memungkinkan plugin lain dan skrip membaca definisi properti, pilihan berurutan, label, warna, dan deskripsi dari kamus Unitie.

Pretty Properties dan Objects tidak didukung saat digunakan bersamaan dengan Unitie dalam MVP. Jika dua plugin menangani permukaan yang sama, nonaktifkan salah satunya. Paket Unitie hanya mendukung format Unitie.

## Penyimpanan dan pemulihan

Unitie mengasumsikan satu penulis aktif. Tutup penyuntingan pada perangkat pertama dan tunggu sinkronisasi sebelum berpindah perangkat. Saat terjadi konflik, salin draf yang masih dibutuhkan dan muat ulang halaman Unitie sebelum mencoba kembali. Snapshot dan cadangan berada di folder plugin. Jika snapshot rusak, simpan salinan berkas yang rusak dan pulihkan snapshot terdahulu yang diketahui valid saat Unitie dinonaktifkan.

Regenerasi hanya mengganti keluaran Markdown yang masih cocok dengan hash saat dibuat. Untuk mempertahankan suntingan sekaligus mendapatkan versi terbaru, aktifkan pilihan pembuatan salinan.

Verifikasi perubahan dengan `pnpm run verify`. Hasil verifikasi langsung tercatat di [laporan QA](docs/qa.md).

[Lisensi GPL-3.0-only](LICENSE).
