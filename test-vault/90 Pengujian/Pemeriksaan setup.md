---
tags: [demo, pengujian]
---

# Pemeriksaan setup

Pemeriksaan lokal pada 25 November 2026:

- PASS: YAML pada 20 note dan file Base dapat diparse menggunakan dependency YAML yang sudah terpasang.
- PASS: 29 wikilink mengarah ke file yang tersedia.
- PASS: lima message memiliki ID unik, status yang dikenal, dan target topic/parent yang tersedia. Destination link menggunakan encoding spasi seperti serializer Unistoria.
- PASS: tujuh note pekerjaan dan empat konfigurasi view tersedia.
- PASS: sembilan asset plugin hasil salinan cocok SHA-256 dengan snapshot.
- PASS: git diff --check pada perubahan yang dilacak.

Ini pemeriksaan struktur fixture, bukan suite test plugin atau acceptance Obsidian. Semua 17 skenario native masih belum diuji. Tidak dilakukan rebuild; asal dist terhadap HEAD belum dibuktikan. Perubahan lokal investigation.cany/ pada checkout Unisastra tidak disentuh.

Kontrak konfigurasi diperiksa dari source lokal: opsi Swimlane, Gantt, Timeline; serializer dan schema topic/message serta settings Unistoria; panduan mode Unisastra di docs workspace.

Lanjutkan dengan [[Skenario pengujian]] dan isi [[Hasil pengujian]].
