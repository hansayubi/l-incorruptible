# Al-Qur'an (/quran)

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Al-Qur'an (`/quran`, `/quran/:n`)
- Dibuka dari tombol "Baca Al-Qur'an / القرآن الكريم" di widget Waktu Sholat (`PrayerTimesCard.tsx`). Halaman `src/pages/QuranPage.tsx`
  (daftar 114 surat + pencarian nama/nomor; tampilan satu surat: basmalah, ayat Arab Amiri besar, terjemahan EN & ID bisa di-toggle,
  bawaan mengikuti bahasa situs; surat sebelumnya/berikutnya).
- Data dibuat `node scripts/fetch-quran.mjs` (sumber Tanzil lewat api.alquran.cloud: Uthmani + Saheeh International + Kemenag RI):
  `content/quran-surahs.json` (meta, masuk bundle) + `public/quran/<n>.json` (`{a, en, id}`, diambil di browser lewat fetch di useEffect
  → bundle kecil & hidrasi aman). Teks Arab JANGAN diketik/diubah manual (CC BY 3.0, wajib utuh + atribusi di Kredit). Basmalah di ayat 1
  dibuang oleh skrip dan ditampilkan terpisah (kecuali Al-Fatihah & At-Taubah). Prerender: /quran + 114 surat otomatis.
- Sampul rak: `public/img/books/the-noble-quran.jpg` = lembar naskah mushaf ca. 1180 (Met Museum Open Access, CC0, objek 448283, diperkecil 900px; dikreditkan di /credits).
- Basmalah: `src/lib/bismillah.ts` — Syekh Mishary Rashid Alafasy (everyayah.com/data/Alafasy_128kbps/001001.mp3, DI-STREAM, tidak disalin ke repo), diputar
  otomatis SEKALI per sesi (modul; reset saat refresh). `greetOnce` dipanggil dari KLIK tautan ke /quran (judul widget Waktu Sholat & kartu Al-Qur'an di rak — di dalam
  gestur pengguna, lolos autoplay) dan dari QuranPage (masuk langsung via URL → bila diblokir browser, ditunda ke interaksi pertama). Tombol "▶ بِسْمِ ٱللَّهِ" di header /quran = putar ulang/hentikan. Lisensi rekaman qari belum diverifikasi formal; dikreditkan di /credits.
- Terjemahan HANYA EN & ID (bukan 5 bahasa — terjemahan Qur'an tidak ditulis sendiri/AI). Audio murottal penuh BELUM ada (user masih mencari qari; baru Basmalah Alafasy).
  Belum ada: pencarian ayat, tafsir.
- CADANGAN progres (mode admin saja): tiap perubahan juga ditulis ke `private/quran-progress.json` (gitignored, tapi folder proyek ada di OneDrive) lewat
  `GET/PUT /api/admin/quran-progress`; saat dibuka `updatedAt` yang lebih baru menang → profil browser terhapus / ganti browser / laptop baru = progres pulih dari file.
  TIDAK perlu database. Jangan tulis data uji ke file itu (akan dipulihkan ke browser).
- Progres baca (`src/lib/quran-progress.ts`, prefStore localStorage "quran-progress", PER BROWSER — bukan data situs): ayat dibaca per surat + jumlah khatam.
  /quran: tombol ✓ per ayat, "tandai seluruh surat", panel progres + tombol **Khatam** (disabled sampai 6.236 ayat tertandai; klik → konfirmasi → khatam +1 &
  tanda baca dikosongkan). Rak Reading punya bagian paling atas "The Holy Book" (hobbies.json) berisi entri `live: "quran"` + `to: "/quran"`:
  bar = surat selesai / 114 (`QuranShelfProgress` di HobbyPage.tsx), di bawahnya ayat dibaca & ×khatam. Entri `to` di layout books = judul + kartu jadi tautan.

## Perlengkapan pembaca (21 Des 2026, Catatan Edisi No. 38)
- Komponen `src/components/quran/`: `SearchBox` (cari kata Arab/EN/ID + rujukan "2:255"; indeks dibangun MALAS lewat `src/lib/quran-search.ts` = fetch 114 `public/quran/<n>.json`, 6 paralel, di-cache modul),
  `MyLibrary` (kartu Lanjutkan, bookmark, catatan), `StatsPanel` (streak/grafik 30 hari/rata-rata 14 hari/perkiraan khatam; hari dari `useServerNow()` → null saat prerender), `JuzList`.
- Data: `src/lib/quran-extras.ts` (prefStore "quran-extras": `last`, `bookmarks`, `notes` ≤1000 huruf per ayat, `prefs` {size, nums, autoMark}); mode admin dicadangkan ke
  `private/quran-extras.json` via `GET/PUT /api/admin/quran-extras` (updatedAt terbaru menang, pola sama dengan quran-progress). Server berubah → restart dev server.
- Juz: `content/quran-juz.json` dibuat `node scripts/fetch-quran-juz.mjs` (api.alquran.cloud; JANGAN diketik tangan) + `src/lib/quran-juz.ts`.
- Audio: `src/lib/quran-audio.ts` — murottal per ayat Alafasy, stream everyayah.com `Alafasy_128kbps/SSSAAA.mp3`; satu pemutar bersama, mode berurutan (`continuous`), patuh mute-all,
  menghentikan Basmalah; opsi "tandai dibaca otomatis" (default mati). Berhenti saat surat ditutup. Lisensi rekaman belum diverifikasi formal (sama dengan Basmalah).
- Statistik di `quran-progress.ts` (`streaks`, `lastDays`, `getProgress`). "Bacaan terakhir" (`quran-extras.last`) = ayat yang terakhir DICENTANG (`markAyah` di QuranPage; "tandai seluruh surat" → ayat terakhir surat itu; auto-tandai audio ikut), BUKAN posisi gulir.
- Tautan `#vN` menggulir + `.tl-flash` ke ayat. Kunci kamus `quran.*` baru (5 bahasa). Belum ada: tafsir.

## Layar penuh 3 kolom & tafsir (21 Des 2026, Catatan Edisi No. 38)
- `App.tsx`: untuk /quran lembar koran tidak dibatasi `max-w-6xl` (`wide`, hanya bila bukan LIMITED). `QuranShell.tsx` = grid kiri (`QuranNav`) · tengah · kanan (`SurahSidebar`);
  ≥ lg sidebar `sticky top-[4.75rem]` + gulir sendiri, < lg jadi laci (Esc/klik latar/klik tautan menutup). /quran memilih panel lewat hash: (kosong) beranda, `#cari`, `#juz`, `#library`, `#statistik`. Daftar surat tidak lagi di tengah.
- Tafsir per ayat (tombol 📖): `src/lib/quran-tafsir.ts` + `TafsirPanel.tsx`; Quran.com API `tafsirs/{169 Ibn Kathir EN | 16 Muyassar AR}/by_ayah/n:a`, di-fetch di browser, HTML dipecah jadi paragraf polos, pilihan di `prefs.tafsir`.
  Tafsir Indonesia TIDAK ada di sumber ini.
- INDEKS TEMATIK (topik) BELUM ADA: api.quran.com tak punya endpoint topik; ontologi Quranic Arabic Corpus hanya lewat formulir unduh ber-email (GPL, "changing not allowed") → tidak dipakai. Tanya user sebelum memilih sumber lain.
- Tombol melayang (`FloatingNav.tsx`, dipasang di QuranShell): ↑ kembali ke atas (muncul setelah gulir > 400 px) dan ⤓ menuju ayat terakhir yang dicentang (`quran-extras.last` → `/quran/n#vA`; muncul bila sudah ada posisi). Di ≥ lg digeser ke kiri sidebar kanan.
- FAVORIT vs BOOKMARK (21 Des 2026, permintaan user): ★ = Favorit (`favorites`, data lama `bookmarks` dimigrasi di sanitize); 🔖 = Bookmark bebas banyak ber-label ≤40 huruf (`marks`; pasang/ubah label/hapus lewat `MarkBox` di QuranPage). Keduanya tampil di panel "Lanjutkan, penanda & catatan" (MyLibrary). Server `saveQuranExtras` menyimpan `favorites` + `marks`.
