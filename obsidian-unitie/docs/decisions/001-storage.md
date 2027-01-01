# ADR-001 · Penyimpanan dan pemulihan kamus

Status disahkan pemilik. T02 dan T03 dapat disiapkan tanpa mengikat format penyimpanan. Acuan [Unitie §7–8](../../Unitie.md) dan [ADR-002](002-identity.md).

## Pilihan

Gunakan satu snapshot aktif per vault melalui loadData/saveData. Kamus kecil dan saling merujuk. Satu kandidat lengkap bisa divalidasi sebelum dipublikasikan. Berkas per definisi memperkecil konflik perubahan terpisah, tetapi impor lintas objek membutuhkan mekanisme commit banyak berkas dan pembaca bisa melihat referensi setengah diperbarui. Tinjau kembali jika pengukuran menunjukkan waktu simpan bermasalah atau diperlukan banyak penulis.

Snapshot berisi versi format internal, revisionId unik, parentRevisionId, kamus dan daftar keluaran dokumentasi. Pisahkan versi paket pertukaran. Indeks pemakaian dapat dibangun ulang. Jangan sertakan revisi, indeks, jalur lokal atau cadangan dalam paket.

## Protokol satu penulis

1. Muat dan validasi seluruh snapshot. Hanya inisialisasi kosong bila instalasi baru terkonfirmasi. Bila data rusak, versi tidak dikenal atau berkas hilang dengan cadangan tersedia, hentikan penulisan dan tawarkan pemeriksaan.
2. Antrekan semua perubahan lokal. Bandingkan basis editor dengan revisi dan isi aktual. Bila berbeda, pertahankan draf, tampilkan konflik dan minta pemuatan ulang atau penerapan ulang setelah ditinjau. Jika kandidat identik, jangan membuat revisi baru.
3. Validasi kandidat lengkap. Sebelum mengganti data, buat cadangan terpisah bernama menurut revisi di direktori data plugin, baca kembali dan cocokkan isinya. Jangan menimpa cadangan yang berbeda. Bila gagal, batalkan. Pertahankan setidaknya satu salinan valid sebelumnya. Uji akses direktori pada desktop dan seluler sebelum mengandalkan adapter.
4. Periksa kembali basis setelah pencadangan, simpan kandidat dengan UUID revisi baru dan induk sebelumnya, lalu baca ulang. Publikasikan ke UI hanya jika revisi dan isi cocok. Bila penulisan gagal, periksa apakah yang tersimpan masih basis, kandidat lengkap, versi lain atau data rusak. Jangan menimpa versi lain. Pulihkan data rusak hanya setelah menyimpan salinan rusak dan konfirmasi pengguna atas cadangan valid. Uji restart setelah pemulihan.

## Batas dan bukti

Model ini tidak menyediakan compare-and-swap lintas perangkat. Dua perangkat dapat lolos pemeriksaan terakhir secara bersamaan. Hentikan penyuntingan di perangkat pertama dan tunggu sinkronisasi sebelum berpindah. Jangan gabungkan salinan konflik otomatis. Cadangan lokal bukan jaminan pemulihan dari konflik sinkronisasi.

Simulasi deterministik berikut dijalankan dengan Python 3. Ini menguji urutan kejadian, belum menguji I/O Obsidian.

~~~python
disk = "r0"
def commit(base, candidate):
    global disk
    if base != disk:
        return "conflict"
    disk = candidate
    return "ok"

a = b = disk
assert commit(a, "rA") == "ok"
assert commit(b, "rB") == "conflict" and disk == "rA"
backup = disk
disk = None  # simulasi penulisan terputus
assert backup == "rA" and disk is None
disk = backup  # setelah konfirmasi
a = b = disk
assert a == disk and b == disk  # dua pemeriksaan sebelum kedua tulis
disk = "rC"
assert disk == "rC"
disk = "rD"
assert disk == "rD" and disk != "rC"  # perubahan C hilang
print("stale rejected, backup retained, race reproduced")
~~~

T04 harus mengulang skenario dengan adapter palsu yang menyuntikkan kegagalan serta uji restart di vault sementara. T23 memverifikasi pembatalan, impor identik dan pemulihan paket.

## Tinjauan R

Opus menilai ringkasan layak untuk MVP satu penulis dengan syarat. Saat perubahan eksternal terdeteksi, bekukan penulisan dan validasi ulang sebelum membuka editor. Periksa dukungan onExternalSettingsChange pada versi target di T04. Nilai null saja tidak membuktikan instalasi baru. Rotasi cadangan hanya setelah versi baru terverifikasi. Rantai induk hanya membantu bila kedua cabang masih tersedia.
