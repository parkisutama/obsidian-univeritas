# T04 · serah terima Store

- Peran K, subagen Codex. Batas penulisan pelaksanaan ini mencakup `src/platform/Store.ts`, `tests/store.test.ts` dan catatan ini. Integrasi domain dan adapter ditangani koordinator.
- Kondisi awal kedua berkas implementasi dan uji belum ada. Direktori plugin muncul sebagai tidak terlacak dalam Git induk. Perubahan di luar lingkup dipertahankan.
- Implementasi mengantrekan penulisan, memvalidasi snapshot, memeriksa basis dua kali, memverifikasi cadangan dan memeriksa hasil tulis dari penyimpanan. Invalidasi eksternal memerlukan pemuatan ulang.
- Pemeriksaan tipe terisolasi dan 13 uji Store dengan adapter palsu lulus. Pemeriksaan tipe repositori menunggu modul domain yang diimpor oleh UI. Skenario meliputi pemuatan ulang, revisi usang, perubahan eksternal, cadangan berbeda, kegagalan tulis dan batas tanpa compare-and-swap lintas perangkat.
- Berikutnya koordinator mengintegrasikan model dan adapter. Uji restart vault Obsidian sementara dan akses direktori desktop/seluler masih perlu dilakukan.

Koordinator telah menghubungkan Store ke adapter Obsidian dan UI kamus. Perintah instalasi frozen, typecheck, build dan 22 tes lulus. Obsidian CLI tidak menemukan instance aktif. Uji pengaktifan ulang T03, restart T04 dan U03 di T07 masih terbuka.
