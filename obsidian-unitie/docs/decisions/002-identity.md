# ADR-002 · Identitas dan konflik definisi

Status disahkan pemilik. Acuan [Unitie §3 dan §7](../../Unitie.md).

Gunakan UUID v4 yang dibuat sekali saat entitas baru disimpan melalui pembuat ID yang dapat diganti saat tes. ID unik di seluruh kamus untuk objek, properti, pilihan dan templat. Jangan membuat ID dari label, posisi atau kunci yang bisa berubah. Pertahankan ID valid dari paket termasuk ID teks contoh spesifikasi. Pisahkan ID revisi dari identitas entitas.

| Kasus | Hasil |
| --- | --- |
| Ubah label, panduan, ikon, warna atau posisi | Pertahankan ID dan nilai frontmatter. Tidak ada penulisan catatan |
| Properti dasar dipilih lagi | Buka pemakaian berdasarkan ID properti, satu kunci akhir |
| Kunci sama atau hanya berbeda kapitalisasi | Pertahankan ejaan asli. Gunakan normalisasi NFC dan huruf kecil untuk mendeteksi kandidat benturan. Blokir definisi ganda sampai ditinjau. Jangan gabungkan data lama otomatis |
| Nilai sama pada dua properti | Tampilan mengikuti pasangan kunci dan nilai tersimpan. ID pilihan terikat ke induknya |
| Nilai arsip atau asing | Pertahankan tampilan lama atau tampilkan nilai asli. Keluarkan arsip dari saran baru |
| ID sama, isi berbeda | Tampilkan selisih dan dampak global. Tolak perpindahan jenis entitas atau induk secara diam-diam |
| ID berbeda, kunci sama | Pilih pemetaan lokal atau kunci baru. Petakan ulang semua referensi termasuk nilai awal sebelum validasi akhir |
| ID ganda dalam paket, referensi putus atau nilai awal salah induk | Tolak paket tanpa mengubah data |
| Kunci atau nilai tersimpan berubah | Tunda perubahan data lama ke migrasi terpisah. Jangan menulis ulang saat edit label atau impor |

T05 menguji benturan Status/status dan label baru. T08 menguji referensi dasar. T11 memeriksa arsip. T22–T23 menguji konflik lintas vault serta impor ulang tanpa perubahan. Pilihan ini menambah kebutuhan pemetaan saat impor, tetapi menjaga referensi selama pengurutan dan perubahan nama.
