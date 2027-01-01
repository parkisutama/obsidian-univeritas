# T62 · Standar rekayasa dan jalur rilis Unitie

- **Peran dan model:** rilis dan standar, Codex `gpt-6.3-astra` effort high melalui `codex exec`.
- **Tempat kerja:** worktree `.worktrees/unitie-release`, cabang `chore/unitie-release-standard`, dari `eff0584`. Tanpa `univault/` dan perubahan lokal lain.
- **Batas berkas:** semua kecuali `src/`, `styles.css`, `tasks/`, dan tes yang sudah ada. Berkas itu sedang diubah T61.
- **Tujuan:** Unitie memenuhi `docs/obsidian-plugin-engineering-standard.md` dan memakai release-please seperti Unimian, Unisastra, dan Unistoria.
- **Kondisi awal:** Unitie belum punya lint, commitlint, hook, CI, atau alur rilis. Repo `parkisutama/obsidian-unitie` belum ada, sedangkan workflow di subfolder tidak dijalankan GitHub.
- **Tidak dilakukan agen:** commit, push, tag, pembuatan repo, atau tulis apa pun ke GitHub.
- **Paralel:** berjalan bersama dua agen T61 atas permintaan pengguna, melebihi batas dua tugas di `AGENTS.md`. Berkasnya tidak beririsan.
- **Langkah berikutnya:** koordinator memeriksa diff dan hasil verifikasi, menggabungkannya setelah T61, menjalankan pemformatan `src/`, lalu mengulang `verify`.
