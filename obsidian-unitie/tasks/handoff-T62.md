# T62 · Standar rekayasa dan jalur rilis Unitie

- **Peran dan model:** rilis dan standar, Codex `gpt-6.3-astra` effort high melalui `codex exec`.
- **Tempat kerja:** worktree `.worktrees/unitie-release`, cabang `chore/unitie-release-standard`, dari `eff0584`. Tanpa `univault/` dan perubahan lokal lain.
- **Batas berkas:** semua kecuali `src/`, `styles.css`, `tasks/`, dan tes yang sudah ada. Berkas itu sedang diubah T61.
- **Tujuan:** Unitie memenuhi `docs/obsidian-plugin-engineering-standard.md` dan memakai release-please seperti Unimian, Unisastra, dan Unistoria.
- **Kondisi awal:** Unitie belum punya lint, commitlint, hook, CI, atau alur rilis. Repo `parkisutama/obsidian-unitie` belum ada, sedangkan workflow di subfolder tidak dijalankan GitHub.
- **Tidak dilakukan agen:** commit, push, tag, pembuatan repo, atau tulis apa pun ke GitHub.
- **Paralel:** berjalan bersama dua agen T61 atas permintaan pengguna, melebihi batas dua tugas di `AGENTS.md`. Berkasnya tidak beririsan.
- **Hasil:** standar dan jalur rilis sudah digabung. Dua agen Sonnet membereskan temuan TypeScript ketat dan Biome, dan satu agen menambah tes penyimpanan serta dokumentasi.
- **Verifikasi 1 Januari 2027:** typecheck, Biome, ESLint, 568 tes, cakupan, build, artefak, dan kesesuaian lolos. Cakupan: pernyataan 91,46%, cabang 84,42%, fungsi 92,4%, baris 93,61%.
- **Belum lolos di salinan kerja lokal:** `lint:md` menemukan tautan ke `keterlacakan.md` yang tidak ada, di `spesifikasi-knowledge-management-action-system.md:843`. Berkas itu milik pengguna dan tidak dilacak Git.
- **Langkah berikutnya:** keputusan pengguna untuk membuat repo `parkisutama/obsidian-unitie`, lalu ikuti [panduan pemisahan](../../docs/unitie-extraction.md). Alur rilis belum pernah dijalankan di GitHub.
