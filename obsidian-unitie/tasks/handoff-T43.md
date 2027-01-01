# T43 · Editor properti

- Peran L, GPT-6 Luna. Penulis `src/ui/PropertyPage.ts` saja. Koordinator menangani integrasi Settings, kontrak aksi, CSS, dan tes.
- Kondisi awal: tidak ada perubahan lokal pada berkas Unitie. Perubahan pengguna di luar direktori plugin dipertahankan.
- Target: bidang properti langsung terlihat; Delete property di dekat Save dengan pemeriksaan pemakaian dan konfirmasi yang sudah ada. Tes editor properti dan typecheck.
- Langkah berikutnya: L mengedit PropertyPage, koordinator memasang integrasi dan memverifikasi.

L menyerahkan editor properti. Koordinator mengintegrasikan aksi header, kontrol ringkas, dan tab pengaturan bawaan Obsidian. Perintah lama membuka Settings dan tautan properti tetap menuju detail. Typecheck, build, diff check, dan 398 tes lulus. Pemeriksaan visual build ini masih terbuka karena Obsidian Desktop gagal diluncurkan di sandbox.

Build dipasang ke Univault dan dimuat ulang melalui Obsidian CLI. Obsidian 1.16.2 mengonfirmasi Unitie muncul di sidebar Community plugins, tab aktif ber-ID `unitie`, judul Overview, dan menu bagian terpasang. Tampilan tombol pada kedua tema belum diperiksa.
