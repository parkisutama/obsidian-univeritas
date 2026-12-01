---
tags: [demo, pengujian]
---

# Skenario pengujian

Semua status awal **belum diuji native**. Jalankan pada salinan vault; catat versi Obsidian, OS, hash build, langkah, hasil aktual, dan bukti di [[Hasil pengujian]].

| ID | Langkah | Hasil yang diharapkan |
| --- | --- | --- |
| V01 | Buka vault dan aktifkan ketiga plugin | Tidak ada error pemuatan; Bases tersedia |
| U01 | Buka Data sumber lalu Swimlane | Ada 7 note, terkelompok status dan team sesuai panduan |
| U02 | Ubah status T03 dari Doing ke Todo di note, reopen Base | Kartu berpindah kolom; tanggal dan isi tetap |
| U03 | Buka Gantt pada periode contoh | Enam pekerjaan bertanggal terbaca; T05 satu hari, T03 progress 45 |
| U04 | Coba geser Gantt saat Read only; lalu matikan dan geser T03 | Saat read-only tanggal tetap; setelah diizinkan tanggal tersimpan, reopen konsisten |
| U05 | Buka Timeline, ubah zoom dan buka bar dengan keyboard | Label terbaca, note yang benar terbuka, tanpa kehilangan data |
| U06 | Jadwalkan T07 dari Unscheduled; resize satu bar | Note tanggal terisi/berubah, Data sumber dan Gantt konsisten |
| S01 | Normal ? Idea, fokus heading/list lalu keluar fokus | Konten utuh; cabang yang difokuskan sesuai pilihan |
| S02 | Idea: tulis lalu coba edit mundur; pindah Editing | Hemingway membatasi edit mundur; Editing mengizinkan koreksi |
| S03 | Writing: tambah paragraf panjang, pindah Editing | Typewriter/dimming terlihat; whitespace dan current line mengikuti recipe |
| S04 | Source mode, seleksi ? Bold toolbar ? Undo | Satu undo mengembalikan teks; tidak menggandakan isi |
| I01 | Buka ISS-001 dan thread | Laporan dan dua balasan terhubung, tanpa data problem |
| I02 | Reply ? tulis dengan Unisastra ? Publish | Satu file pesan baru; teks tampil pada thread yang tepat |
| I03 | Lanjutkan draf, restore pesan removed | Status berubah pada file yang benar; tidak ada duplikat |
| I04 | Remove laporan lalu restore | Thread tersembunyi/pulih; file tidak terhapus |
| X01 | Tutup dan buka Obsidian lagi | Jadwal, teks, pesan, dan status tersimpan konsisten |
| X02 | Ulangi baca di panel sempit, tema terang/gelap, navigasi keyboard | Kontrol terbaca dan dapat dijangkau; catat masalah visual |

Kasus tanggal kosong T07 disengaja. Data malformed, beban ribuan note, mobile, dan popout bukan cakupan baseline ini. Untuk mobile uji Unimian/Unisastra terpisah; Unistoria desktop-only.

Jika gagal: hentikan perubahan pada record itu, simpan bukti sebelum memperbaiki, catat expected/actual dan error console bila ada. Reproduksi pada salinan awal; jangan mengubah status menjadi lulus karena build atau tes otomatis berhasil.
