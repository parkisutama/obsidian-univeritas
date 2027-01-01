# Unitie · koordinasi subagen

Untuk pelaksanaan [rencana Unitie](tasks/plan.md), gunakan [daftar tugas](tasks/todo.md) sebagai sumber status. Koordinator aktif menjalankan pengalihan berikut tanpa menunggu instruksi ulang. Aturan ini berlaku pada pekerjaan agen, bukan pada plugin yang dipasang pengguna.

## Urutan model per peran

| Peran | Utama | Cadangan 1 | Cadangan 2 | Cadangan 3 |
| --- | --- | --- | --- | --- |
| K · integrasi yang didelegasikan | Codex GPT-6.2 Sol | Claude Sonnet | Codex GPT-6 Luna untuk bagian rutin | Koordinator aktif |
| R · arsitektur dan risiko data | Claude Opus | Codex GPT-6.2 Sol high | Claude Sonnet | Peninjau Codex Astra independen |
| L · domain dan UI | Codex GPT-6 Luna | Claude Sonnet | Codex GPT-6.2 Sol | Claude Haiku untuk bagian rutin |
| F · contoh sintetis, tes dan dokumentasi | OpenCode DeepSeek V4.1 Flash Free | Claude Haiku | Codex GPT-6 Luna | Codex GPT-6.2 Sol |

Pilih model yang tersedia dan terautentikasi. Untuk Claude CLI gunakan alias `opus`, `sonnet`, `haiku`. Prioritaskan Sonnet 5.6 jika ID versi tersebut terkonfirmasi. Untuk subagen Codex gunakan `gpt-6.2-sol`, `gpt-6-luna` atau `gpt-6.3-astra`. Untuk F gunakan `opencode/deepseek-v4.1-flash-free`. Jangan menganggap akses katalog sebagai bukti kuota. Jangan mengirim isi vault, kredensial atau data pribadi ke penyedia.

## Pengalihan oleh koordinator

1. Sebelum delegasi, catat ID, peran, model, batas berkas, kondisi awal termasuk perubahan lokal, target uji dan langkah berikutnya di `tasks/handoff-Txx.md` dengan nomor tugas sebenarnya. Perbarui sesudah setiap perubahan bermakna dan uji. Maksimal dua tugas paralel, satu penulis per berkas.
2. Jika konteks penuh atau batas keluaran memotong pekerjaan, lanjutkan di sesi baru dengan ringkasan dan potongan tugas lebih kecil. Jika kuota token habis, langsung pilih cadangan berikutnya. Lewati semua model yang memakai kuota akun yang sama sampai waktu reset yang dilaporkan. Jika hanya satu model sibuk atau tidak tersedia, lewati model itu saja.
3. Untuk pembatasan laju sementara, ikuti waktu tunggu layanan bila singkat dan coba sekali lagi. Jika gagal, pilih penyedia lain yang tersedia. Jangan mengulang model yang sudah gagal dalam putaran yang sama. Kegagalan tes, penolakan izin dan kesalahan kode tidak memicu perpindahan untuk menghindari pembatasan.
4. Pastikan pekerja lama berhenti sebelum pengganti menulis. Jika statusnya belum pasti, lanjutkan hanya pekerjaan terpisah. Bandingkan isi aktual dengan catatan awal, termasuk berkas baru yang belum dilacak Git. Pertahankan pekerjaan pengguna. Catat hasil parsial, alasan pindah dan model pengganti. Kirim hanya konteks tugas yang diperlukan.
5. Pengganti memeriksa perubahan parsial dan mengulang uji terkait sebelum melanjutkan. Untuk penulisan data atau impor yang terputus, periksa keadaan akhir terlebih dahulu. Jangan mengulang efek samping secara buta. Tugas selesai hanya setelah bukti verifikasi diperiksa. Peninjau independen tidak boleh meninjau pekerjaannya sendiri.
6. Bila tidak ada cadangan yang sesuai, simpan status terhambat dan lanjutkan tugas independen yang siap. Pada awal sesi berikutnya, baca semua catatan serah terima yang masih aktif sebelum membagikan pekerjaan. Tutup catatan setelah integrasi terverifikasi.

Prosedur ini membutuhkan koordinator aktif. Jika sesi induk berhenti, catatan digunakan untuk melanjutkan saat koordinator berikutnya aktif. Tidak ada proses latar yang memulai ulang sesi induk.
