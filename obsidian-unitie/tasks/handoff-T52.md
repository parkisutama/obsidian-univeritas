# T52 · Unimian Swimlane

- K · Koordinator. Berkas sasaran: UnitieAdapter, BasesSwimlaneView, boardRenderer, unitie-adapter.test.ts di Unimian. Kondisi awal Unimian main 6c1507e, tracking lokal 0/0; perubahan .gitignore dan skills adalah milik pengguna dan dipertahankan.
- Kode disiapkan di /tmp/unitie-t52. API v1 opsional, penghentian langganan, abaikan pembacaan lama, prioritas urutan pengguna, opsi aktif untuk kolom kosong, data aktual di luar kamus tetap tampil.
- Target: typecheck, lint dan tes konsumen Unimian, lalu uji plugin hilang/aktif di Obsidian. Langkah berikutnya: pasang empat file terlingkup dengan izin lintas root.
- Selesai: empat file integrasi diterapkan di Unimian. Typecheck, Biome terlingkup, build, dan 1.205 tes lulus. Obsidian mengonfirmasi metadata kolom, opsi kosong, nilai di luar kamus, serta fallback ketika API disimulasikan tidak tersedia. Artefak lama tersimpan sementara di /tmp/unitie-native-backup. Fixture sintetis dibersihkan; konfigurasi plugin tidak diubah. Ditutup.
