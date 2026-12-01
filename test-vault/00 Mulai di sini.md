---
title: Mulai di sini
tags: [demo, panduan]
---

# Vault uji Univeritas

Semua konten fiktif. Proyek: menyiapkan artikel produktivitas, meninjau hasilnya, dan membahas issue.

1. Buka folder test-vault sebagai vault di Obsidian desktop minimal 1.14.4. Aktifkan community plugins jika diminta, lalu aktifkan Unimian, Unisastra, dan Unistoria. Pastikan core plugin Bases aktif.
2. Buka [[Papan proyek.base]] dan pilih view Data sumber, Kanban - Swimlane, Gantt, atau Timeline. Tanggal contoh 23 November?1 Desember 2026; navigasikan ke periode itu bila dibuka kemudian.
3. Ikuti [[Panduan Unimian]], [[Menulis produktif dengan Unisastra]], dan [[Issue management dengan Unistoria]].
4. Jalankan [[Skenario pengujian]], lalu isi [[Hasil pengujian]].

## Pemakaian ulang

Sebelum pengujian mutasi, salin seluruh folder vault ke lokasi uji lain saat Obsidian tertutup. Simpan salinan awal untuk mengulang latihan. Jangan gunakan git restore atau reset pada vault berisi hasil yang ingin disimpan.

Build lokal sudah disalin ke .obsidian/plugins. Identitas dan hash ada di [[build-snapshot.json]]. Build belum dibangun ulang dan HEAD sumber bukan bukti asal build.

## Jika menyalin dari Git

Binary plugin dan data runtime tidak dilacak. Salin main.js, manifest.json, styles.css dari masing-masing obsidian-PLUGIN/dist ke .obsidian/plugins/PLUGIN. Untuk Unistoria, jalankan Create space dan pilih folder 30 Issues yang sudah ada; pilih Open topics. Instalasi lokal awal sudah memiliki pointer space ini.

Tidak ada tema, plugin tambahan, sync, atau publikasi yang diperlukan.
