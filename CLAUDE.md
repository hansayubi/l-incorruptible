# Líncorruptible

Website personal bergaya surat kabar klasik (era Victoria / revolusi industri).
Vite 8 + React 19 + React Router 8 (SPA + prerender) + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`).

## ⚠ Catatan Edisi (patch notes) — WAJIB diperbarui setiap ada perubahan website
- Setiap perubahan yang terlihat pengunjung → catat di `content/changelog.json` (halaman `/changelog`, `src/pages/ChangelogPage.tsx`).
- Satu nomor = satu batch pembaruan (biasanya satu commit/push). Perubahan yang **belum di-commit** digabung ke
  nomor terbaru; setelah nomor itu ter-commit, perubahan berikutnya membuka nomor baru (`number` +1, tanggal hari itu).
  `volume` naik hanya untuk perombakan besar (nomor kembali ke 1) — tanyakan user dulu.
- Format entri: `volume`, `number`, `date` (YYYY-MM-DD), `headline` & `items` (Localized, isi kelima bahasa —
  ditulis gaya pengumuman redaksi koran; `shk` gaya Shakespeare, `ja` gaya だ・である). Hanya hal yang tampak di
  website publik — jangan sebut fitur admin/privat.
- Edisi terbaru otomatis tampil di masthead ("Vol. I · No. III", tautan ke `/changelog`) dan footer. Helper: `src/lib/changelog.ts`.

## Arsitektur publik vs privat
- **Publik**: `content/profile.json`, `content/timeline.json` → di-commit, di-`import` langsung ke bundle (`src/lib/content.ts`).
- **Privat**: `private/plans.json` (rencana), `private/journal.json` (jurnal) → **di .gitignore**, hanya di laptop.
- Mode admin = `import.meta.env.DEV` (`src/lib/admin.ts`). Saat build bernilai `false`, jadi kode admin
  (lazy import yang dijaga `import.meta.env.DEV`) terbuang dari bundle. HALAMAN ADMINISTRATOR (/admin, /admin/jurnal) SUDAH DIHAPUS atas
  permintaan user (24 Nov 2026) — fitur admin kini menempel di halaman publik saat dev: "+ Tambah pencapaian" di /timeline
  (`AddAchievementButton`, pojok kanan catatan tahun terpilih → `POST /api/admin/timeline/entry` → content/timeline.json) dan Publish di masthead.
  Editor rencana privat & jurnal ikut hilang (data `private/plans.json`/`journal.json` & API-nya tetap ada; tombol "Show future plans" / PlansToggle & prop `plans` SUDAH DIHAPUS dari timeline atas permintaan user).
- Baca/tulis data lewat **API dev server** `server/admin-api.ts` (plugin Vite, `apply: "serve"`) di `/api/admin/*`.
  Plugin ini tidak ada di `vite build` / `vite preview` → tidak pernah online.
- Setiap handler API WAJIB memanggil `assertAdmin()` (`server/guard.ts`). Setiap pembacaan `private/` lewat
  `server/private-data.ts`; kode di `src/` TIDAK BOLEH meng-import apa pun dari `server/` atau membaca `private/`.
- API menolak request dengan Origin lain atau non-JSON (proteksi CSRF ke localhost).
- Client memanggil API lewat `src/lib/admin-api.ts`.
- Dev server dikunci ke `localhost:411` (`vite.config.ts`, `strictPort`).
- Tombol Publish (`PublishEar`, baris kecil masthead, dev saja; `publish()` di `server/admin-api.ts`) = `git add content` + commit + push.
- Setelah build, cek `dist/` tidak mengandung teks admin (mis. "Tambah pencapaian", "/api/admin").

## ⚠ MODE PELUNCURAN TERBATAS (online) — 8 Des 2026, permintaan user (Catatan Edisi No. 31)
- Website ONLINE hanya membuka: Home · Portfolio · Certificates · Contact, bahasa EN. Mode dev (laptop) TIDAK terbatas.
- Sakelar: `LIMITED` di `src/lib/launch.ts` (`!DEV && VITE_FULL_SITE !== "1"`), daftar `OPEN_ROUTES`, `isOpenPath()`.
  Rute lain dibungkus `{!LIMITED && …}` di `App.tsx` (→ 404) dan tidak di-prerender (`isOpenPath` diekspor dari entry-server ke prerender.mjs).
- Tautan: SEMUA `Link`/`NavLink` di kode publik di-import dari `@/components/SiteLink` (BUKAN react-router) → tujuan tertutup = teks redup
  `.site-off` (globals.css) bertooltip `launch.soon`. Tombol fitur lain dibungkus `<Locked>` (redup + `inert`): musik, mata & roda gigi,
  bahasa, sembunyikan kertas, cetak, jam WIB, Meja Belajar. Tautan/tombol baru di halaman publik WAJIB lewat SiteLink/Locked.
- Membuka fitur: tambahkan rutenya ke `OPEN_ROUTES`; membuka semua: build dengan `VITE_FULL_SITE=1`. Tanyakan user dulu.

## Build & prerender
- BASE PATH (GitHub Pages, repo `hansayubi/l-incorruptible`): build & `vite preview` memakai `base: "/l-incorruptible/"` (`vite.config.ts`);
  dev tetap "/". Router `basename = ROUTER_BASE` (`src/lib/asset.ts`; main.tsx & entry-server). Alamat berkas `public/` di KODE WAJIB
  lewat `asset("/img/…")`; "/img/…" & "/music/…" di `content/*.json` diberi awalan otomatis (plugin `contentAssetBase`). Tautan antarhalaman cukup `Link`.
  Cek hasil build di `http://localhost:411/l-incorruptible/` (bukan akar).
- `npm run build` = `tsc` → `vite build` (client) → `vite build --ssr src/entry-server.tsx` → `scripts/prerender.mjs`.
- Prerender menulis `dist/index.html`, `dist/timeline/index.html`, `dist/gamma/index.html`, `dist/contact/index.html`, `dist/changelog/index.html`, `dist/calendar/index.html`, halaman hobi & belajar, `dist/404.html` (daftar di `ROUTES`),
  mengisi `<title>`/description dari `src/lib/meta.ts`. Client lalu `hydrateRoot` (`src/main.tsx`).
- Halaman publik baru: tambahkan `<Route>` di `src/App.tsx`, entri di `ROUTES` (prerender) dan `TITLES` (`meta.ts`),
  dan panggil `usePageTitle()` di halamannya.
- Render harus sama di server & client (hydration): jangan baca `window`/`localStorage`/`Date` saat render — pakai `useEffect`.

## Bahasa (EN / ID / FR / JP / SHK)
- `LANGS = en, id, fr, ja, shk` (= kunci di content/*.json). Label tombol dari `LANG_SHORT` (Jepang "JP"),
  `<html lang>` dari `LANG_HTML` (`shk` → "en").
  Menambah bahasa: `LANGS`, `LANG_NAMES`, `LANG_SHORT`, `LANG_HTML`, kamus di `DICT`, lalu isi teks di `content/*.json`.
- `shk` = English Shakespearean (Early Modern English: thou/thee, -eth, 'tis). Pengunjung disapa "thou";
  profil memakai nama "Hans" (tanpa kata ganti bergender). CV tetap EN.
- Jepang: font cadangan Noto Serif JP (400/700, @fontsource, unicode-range); `.italic` dimatikan untuk `:lang(ja)`.
  Konten Jepang ditulis gaya koran (だ・である調), tanpa kata ganti bergender.
- Default EN. Bahasa disimpan di state `LangProvider` (client, di `App.tsx`): terbawa antar halaman,
  reset ke EN saat website dibuka ulang. Tidak ada routing per bahasa.
- Teks UI: kamus `DICT` di `src/lib/i18n.ts` → pakai `<T k="..." />`.
- Teks konten: tipe `Localized` (`string` atau `{en,id,fr}`) → pakai `<L v={...} />` / `<LParagraphs />`.
  Fallback ke EN bila bahasa kosong.
- Context + `useLang()` ada di `src/components/i18n/lang-context.ts` (file komponen hanya boleh export komponen — aturan fast refresh).
- Tombol `LangSwitcher` di navbar: klik = bahasa berikutnya, klik kanan = dropdown.
- Tombol & teks admin di /timeline (tombol tambah, pop-up gulungan, Publish di masthead) SUDAH diterjemahkan ke 5 bahasa: kunci `tl.*` di DICT (placeholder `{kind}` `{lang}` `{year}` diganti lewat `.replace`); pesan sukses disusun di klien. Admin lain (+ Tambah Reading/Writing, Habit, Keuangan, dll.) masih berbahasa Indonesia.

## Struktur
- `index.html` — template (placeholder `<!--app-head-->`, `<!--app-html-->` untuk prerender)
- `src/main.tsx` (entry client + import font & CSS), `src/entry-server.tsx` (render untuk prerender), `src/App.tsx` (layout + routes)
- `src/pages/` — `HomePage`, `TimelinePage`, `GammaPage`, `NotFoundPage` (folder `admin/` sudah dihapus)
- NAVBAR HIJAU SUDAH DIHAPUS (21 Des 2026, permintaan user): diganti `src/components/TopBar.tsx` = bilah kertas bergaris ganda di PUNCAK `.page-sheet` (baris pertama lembar, TIDAK sticky/fixed, semua halaman;
  kiri tombol musik + `MusicPanel`, tengah Home · Portfolio · Certificates · Contact (`NAV_LINKS` di `src/lib/nav-links.ts`), kanan bahasa + roda gigi `NavIcons`). Atribut `data-navbar data-snapshot-skip` dipertahankan (CSS bare/typing/snapshot memakainya).
  Saat halaman digulir > 300 px muncul `src/components/FloatDock.tsx` = DOCK KAPSUL ala Instagram di tengah-bawah (Home/Portfolio/Certificates/Contact · musik putar-jeda · bahasa berikutnya · pengaturan · ↑ ke atas; kelas `.float-dock`, tersembunyi saat bare/typing/cetak).
  Tidak ada lagi tinggi navbar yang perlu dikompensasi: sticky offset memakai `top-[calc(var(--tb,0px)+1rem)]`, jam dinding tanpa `margin-top` kompensasi. Tombol Qur'an ⤓ (`quran/FloatingNav.tsx`) & bilah audio Qur'an dinaikkan agar tak menabrak dock. Tombol cetak TIDAK ada di bilah atas (hanya di baris kecil masthead).
  Baris kecil DI ATAS baris tanggal masthead (Masthead.tsx, data-snapshot-skip): "Hide/Show papers" (md+, `cardsHidden` di display-settings,
  juga sakelar di Settings → Display) · Print (`PrintButton ear`) · **Publish** (dev saja; dulu "Quiller Realm" → /admin, halaman itu dihapus). FOOTER = hanya baris "© tahun Nama. All rights reserved." → /credits (permintaan user). Timeline ditautkan dari
  halaman depan, Catatan Edisi dari masthead, palet & desain di halaman Kredit.
- `src/components/` — TopBar, FloatDock, Masthead, Timeline, Section, Dispatch, Footer, PlansToggle; `admin/` editor; `i18n/`
- `src/lib/` — `types.ts`, `content.ts`, `admin.ts`, `admin-api.ts`, `meta.ts`, `i18n.ts`, `format.ts`, `palette.ts`
- `src/styles/globals.css` — token Tailwind + komponen CSS
- `server/` — kode Node khusus dev server (API admin, baca/tulis JSON, git). Import relatif pakai ekstensi `.ts`.
- `public/` — file statis (favicon)

## Desain
- STANDAR TIPOGRAFI = KATALOG kelas `.type-*` di globals.css (`@layer components`, blok "STANDAR TIPOGRAFI (katalog)"): ukuran ASLI situs (standar 48/40/32/24/20 px sempat dicoba lalu DIKEMBALIKAN atas permintaan user). Tiap `<h1>`–`<h4>` memakai SATU kelas `.type-*` (mis. `type-page-title`, `type-section`, `type-display`, `type-year`, `type-masthead`); JANGAN menulis `text-*`/`font-black`/`leading-*` langsung pada judul — ubah/ tambah kelas di katalog. Body tetap bawaan (16px/1.5).
- Palet (token Tailwind di `src/styles/globals.css`): `paper #f5eedc` (lembar koran, sepia terang), `parchment #ebdfc4` (latar luar), `fog #d6cab2`, `brass #775735`,
  `ink #1f1e18`, `olive #39372a`, `olive-deep #2d2c22`, `umber #544b3d`, `moss #454d32` (dulu navbar; kini dipakai tombol/aksen lain),
  `gold #d4a72c` (bintang timeline).
  Efek buku tua (halus): `body::before` fixed (granul feTurbulence, vinyet tepi, bercak foxing) + `.page-sheet::before`;
  `.page-sheet` kini berlatar paper di atas body parchment. Tidak dicetak saat Ctrl+P.
  Daftar yang sama ada di `src/lib/palette.ts` (ditampilkan di footer) — jaga tetap sinkron
  (catatan: user menulis `544b3`, diasumsikan `#544b3d`).
- BENTUK UI = LANCIP (21 Des 2026, permintaan user): tombol, kartu, tab, sakelar, input TIDAK membulat (tanpa `rounded-*`/`border-radius`); footer = pita hijau `moss` selebar lembar. Pengecualian sengaja: titik/penanda data (garis tahun & kalender Timeline, legenda, titik kecil), bilah gulir dekoratif, gulungan. Jangan menambah `rounded-*` pada UI baru.
- Font (self-host via paket `@fontsource/*`, di-import di `src/main.tsx`; nama family dipetakan di `:root` globals.css):
  UnifrakturMaguntia (masthead), Playfair Display (judul), Old Standard TT (isi),
  Mrs Saint Delafield (tulisan tangan untuk bagian nama `nameScript` di halaman depan;
  CSS var `--font-handwriting` → kelas `font-script`), Noto Serif JP (cadangan huruf Jepang).
  Daftar font juga ada di Footer — jaga sinkron.
- Scrollbar HALAMAN: bawaan browser disembunyikan (`html { scrollbar-width: none }` + `html::-webkit-scrollbar`) dan TIDAK diganti indikator apa pun (permintaan user 21 Des 2026: `PageScrollbar` dihapus). Gulir tetap lewat roda/sentuh/keyboard + tombol ↑ di dock.
- Scrollbar area gulir LAIN (popover musik, dll.): gaya klasik via `::-webkit-scrollbar` (JANGAN set `scrollbar-color` global —
  itu mematikan gaya webkit); Firefox: `scrollbar-width: thin` di `@supports (-moz-appearance: none)`. Kelas `.no-scrollbar` = bisa digulir tanpa scrollbar.

## Perintah
- `npm run dev` — http://localhost:411 (mode admin aktif)
- `npm run build` / `npm run preview` (alias `start`) — production (mode admin mati)
- `npm run lint`, `npx tsc --noEmit`

## Catatan
- User ngobrol pakai bahasa Indonesia kasual tapi pengen dijawab secara formal seakan akan claude adalah asisten dia (CEO).
- `@eslint/js` dikunci ke v9 (v10 butuh ESLint 10).

## 📚 Arsip catatan fitur (`docs/notes/`) — CLAUDE.md hanya memuat 3 edisi terbaru
- CLAUDE.md = aturan inti + catatan fitur yang tersentuh di **3 edisi Catatan Edisi terbaru** (kini No. 33–35). Catatan fitur lain
  dipindah UTUH ke `docs/notes/`. **WAJIB membaca berkas arsip yang relevan SEBELUM mengubah fitur itu** (aturannya tetap berlaku).
- ROTASI (permintaan user): setiap edisi baru dibuka, bagian fitur di "Fitur 3 edisi terbaru" yang tidak lagi tersentuh di 3 edisi
  terbaru dipindah utuh ke berkas arsip yang cocok (atau berkas baru + baris di tabel ini). Fitur arsip yang diubah lagi → bagiannya
  dipindah kembali ke CLAUDE.md. Jangan meringkas/membuang isi saat memindah.

| Berkas | Isi |
|---|---|
| [docs/notes/ayubi-group.md](docs/notes/ayubi-group.md) | Halaman AYUBI Group (`/ayubi-group`) |
| [docs/notes/contact-cv.md](docs/notes/contact-cv.md) | Halaman Contact & CV · Media sosial (halaman Contact) & Tampilan (Settings) |
| [docs/notes/habit-tracker.md](docs/notes/habit-tracker.md) | Habit Tracker (`/habits`) |
| [docs/notes/finance-monetea.md](docs/notes/finance-monetea.md) | Finance (halaman depan) & aplikasi Monetea — halaman /finance SUDAH DIHAPUS |
| [docs/notes/halaman-depan.md](docs/notes/halaman-depan.md) | Blok "Dispatches" (halaman depan: Proyek, Riwayat Pendidikan, Pengalaman Kerja) · Interests & Currently Learning (halaman depan) · Jam WIB & tahun "Anno" di masthead · Margin kanan halaman depan: Publikasi Terbaru + Surat Pengumuman · Lembar koran (kolom utama) · Margin kiri halaman depan: Daily Chores (MODE ADMIN saja) |
| [docs/notes/hobi-reading-writing.md](docs/notes/hobi-reading-writing.md) | Halaman hobi (`/hobbies/:slug`) · Tombol "+ Tambah" (Reading & Writing, mode admin) · Halaman buku (`/books/:slug`) — Reading → The Bookshelf |
| [docs/notes/jam-dinding-gamma.md](docs/notes/jam-dinding-gamma.md) | Jam dinding & ornamen latar (pengganti menara Big Ben) |
| [docs/notes/jam-dinding-settings.md](docs/notes/jam-dinding-settings.md) | Jam Dinding di Settings · Isi piringan jam dinding (Settings → Jam Dinding, di bawah pilihan model) · Roda gigi jam dinding (Settings → Grafis → panel "Roda Gigi") · Model jam dinding (Settings → Jam Dinding, paling atas) · Gerak jarum (Settings → Jam Dinding) · Gambar piringan (Settings → Jam Dinding, paling atas setelah model & gerak jarum) · Jarum tata surya (Settings → Jam Dinding, sakelar + lapisan) · Jam ke 2 (Settings → Jam Dinding, sakelar + isi) |
| [docs/notes/kalender.md](docs/notes/kalender.md) | Kalender (`/calendar`, "The Almanac") |
| [docs/notes/learning.md](docs/notes/learning.md) | Halaman belajar (`/learning/:slug`) = Learning Path · Meja Belajar (Study Desk) |
| [docs/notes/mind-palace.md](docs/notes/mind-palace.md) | Mind Palace (`/gamma/mind-palace`, PRIVAT — dev saja) |
| [docs/notes/musik.md](docs/notes/musik.md) | Pemutar musik (gramofon) |
| [docs/notes/portofolio-hof-sertifikat-kredit.md](docs/notes/portofolio-hof-sertifikat-kredit.md) | Halaman Portofolio (`/portfolio`, `/portfolio/:slug`) · Hall of Fame (`/hall-of-fame`) · Halaman Sertifikat (`/certificates`) · Halaman Kredit (`/credits`) |
| [docs/notes/quran.md](docs/notes/quran.md) | Al-Qur'an (`/quran`, `/quran/:n`) |
| [docs/notes/settings-suara-cetak.md](docs/notes/settings-suara-cetak.md) | Settings: 5 tab (`SettingsPage.tsx`, tab aktif di hash URL #display/#graphic/#audio/#access/#text) · Pengaturan suara (`/settings`) · Cetak Surat Kabar (PNG) · Navbar: ikon mata & roda gigi |
| [docs/editor-system.md](docs/editor-system.md) | Panduan sistem teks editor (JournalEditor/TipTap, SaveQueue, Screen, DatePicker, server) untuk dipindahkan ke aplikasi lain |

# Fitur 3 edisi terbaru (No. 33: nama anak ke-13–15 + sub-bab Putra/Putri di /ayubinata [berlanjut dari No. 32]; privat di masa No. 33: The Editor's Study /study + aplikasi desktop membuka /study · No. 34: kalender (kanan) & countdown (kiri) Timeline jadi kertas melayang + kejelasan Timeline; privat di masa No. 34: Jurnal pribadi /journal · No. 35: cerita Timeline dirender kaya + panel Leisure menaut ke The Vanishing Hourglass; privat di masa No. 35: editor entri Timeline /timeline/write)

## Timeline horizontal (`/timeline`; dibuka juga dari tombol di halaman Gamma)
- ATURAN LIFE PLAN (10 Des 2026, permintaan user; sumber = berkas Excel user "Life Plan Hans 2026–2067.xlsx", lembar Life Plan + Legenda):
  ISI `content/timeline.json` = impor berkas itu (353 catatan 2002–2067; judul & deskripsi ditulis user dalam `id`, lalu DITERJEMAHKAN
  ke en/fr/ja/shk oleh redaksi (10 Des 2026, permintaan user; ja gaya だ・である, shk Shakespearean tanpa kata ganti bergender untuk Hans).
  Catatan baru/impor ulang: isi kelima bahasa juga). Aturan di `src/lib/timeline-levels.ts` (teks ID = rumusan Legenda user, bahasa lain terjemahan redaksi):
  canon → `CANON_LEVELS` 9 level (origin, encounter, acquainted-fate, intertwined-fate, parting, turning-point, life-defining, destiny, inevitable);
  volitional → `VOLITIONAL_LEVELS` (crossroads, greater-will, major-will, significant-will, minor-will, lesser-will; default lesser-will);
  achievement → `LEVELS`; planning → `PLANNING_LEVELS` (crossroads + LEVELS). Tiap level punya `weight` (ukuran marker kalender).
  `KINDS[].definition` = definisi jenis dari Legenda (pop-up edit & "How to read"). KOLOM BARU di `TimelineEntry` (opsional): `area` (`AREAS`, 11 bidang),
  `phase` 0–5 (`PHASES`: nama, tahun, usia, fokus; kosong → `phaseFor()` menurut tahun), `status` (`STATUSES` planned/ongoing/done/cancelled;
  default planning → planned, lainnya → done). USIA dihitung dari `profile.timeline.birthDate` (`ageOn`), TIDAK disimpan.
  Tampilan: kartu = baris kecil "Age n · Bidang" + tag status bila bukan default (cancelled → judul dicoret); `EntryScroll` = usia di samping tanggal +
  Bidang · Fase · Status; `PhaseBanner` (YearTimeline.tsx) di bawah tahun = fase tahun itu + rentang + fokus; "How to read" + definisi jenis, daftar fase,
  catatan tanggal Ramadan/hari raya (`tl.key.hijri`). Pop-up edit admin: pilihan Bidang · Fase ("Menurut tahun") · Status. Server `cleanExtra()` memvalidasi.
  Impor CSV menerima kolom area|bidang, phase|fase, status, mengabaikan "Usia", melewati baris di atas header (format lembar Life Plan bisa langsung diimpor).
  Kalau user mengirim berkas Life Plan versi baru: impor ulang dengan aturan yang sama (skrip konversi tidak disimpan di repo).
- `src/components/YearTimeline.tsx`: satu titik per tahun di garis horizontal. Pengaturan di `timeline`
  pada `content/profile.json`: `start`/`end` (2002–2067 inklusif = 66 titik), `birthYear`, `starMin`.
  Efek HOVER (9 Des 2026, No. 34, permintaan user; fisheye LAMA dihapus — jangan dibuat ulang): titik TERDEKAT kursor = pusat (pindah langsung, bukan
  bertahap) → pusat +70% & MELOMPAT ke atas lalu tetap melayang selama di-hover (easing `HOP_EASE` melewati sasaran), tetangga ±1 +20%, ±2 +10%
  (`GROW`); GARIS ikut melengkung naik (SVG path Catmull-Rom `linePath`, dianimasikan lewat properti CSS `d`, jumlah perintah tetap n−1; atribut `d` = cadangan Safari):
  tinggi angkat `LIFT` = [9, 4, 1,5] px untuk pusat/±1/±2 (titik & bendera ikut naik supaya menempel di garis; sebelum ukuran terbaca = garis CSS lurus); celah yang terlalu rapat dilebarkan (`GAP` px antartepi) dan kelebihannya diambil merata dari celah titik normal di sisi itu (`layout()`) →
  ujung garis tetap, tak tumpang-tindih. Transisi 150 ms. Keyboard (fokus Tab/panah) = pusat di tahun terpilih. Layar sentuh: tanpa efek.
  Tahun tampil di atas titik yang di-hover (di atas lompatannya).
  Klik/panah = pilih tahun → catatan tahun itu tampil di bawah (komponen `Timeline`): TAHUN besar di tengah, lalu pencapaian
  dikelompokkan per BULAN (`TimelineEntry.date` YYYY-MM-DD opsional, nama bulan Intl sesuai bahasa), tiap baris diawali angka tanggal;
  tanpa tanggal → kelompok "Tanpa tanggal" di akhir. MODE ADMIN: tambah/edit/hapus entri = HALAMAN TULIS PENUH `/timeline/write` (lihat bagian "Editor entri Timeline" di bawah; pop-up `AchievementScroll` SUDAH DIHAPUS 19 Des 2026);
  server lama `POST /timeline/entry[/update|/delete]` (index = posisi asli di entries; server mengurutkan entri per tanggal) tetap dipakai CSV/FulfillScroll.
  IMPOR CSV (mode admin, 10 Des 2026, permintaan user): tombol "Import CSV" (`tl.import`) di samping "+ Add entry" (`AddAchievementButton`) → gulungan
  `admin/ImportCsvScroll.tsx`: berkas diparse & divalidasi di browser (`admin/timeline-csv.ts`: pemisah , ; Tab otomatis, UTF-8/Windows-1252, kolom
  date|tanggal · year|tahun · kind|jenis (id/nama 5 bahasa/alias) · level (id/nama) · title_<lang> · description_<lang>, "title" polos = EN; tanggal
  YYYY-MM-DD atau DD/MM/YYYY; tanpa tanggal & tahun → tahun terpilih) → pratinjau per baris (galat merah, dilewati) → `POST /timeline/entry/import`
  (`importTimelineEntries`: validasi ulang semua dulu, lalu `addTimelineEntries` menulis sekali; duplikat tahun+tanggal+judul dilewati). Tombol "Download
  template" = CSV contoh ber-BOM. Teks `tl.import.*` 5 bahasa. Admin → TIDAK dicatat di Catatan Edisi.
- Simbol: titik brass = ada catatan, ★ kuning (`--color-gold`) = ≥ `starMin` pencapaian, bendera brass =
  tahun lahir, bendera kotak-kotak = tahun sekarang (dibaca di browser via `useSyncExternalStore`,
  null saat prerender), abu-abu = kosong. Ada legenda di atas garis.
- Ringkasan Planning & Event (dulu `TimelineGlance.tsx` + `src/lib/upcoming.ts`, kolom 1 Year/Month/Week Ahead & Ago di bawah legenda) SUDAH DIHAPUS (8 Des 2026, permintaan user; Catatan Edisi No. 30) beserta kunci kamus `up.*`. Jangan dibuat ulang tanpa diminta.
- KALENDER TIMELINE (`TimelineCalendar.tsx`, di bawah tahun pada /timeline): 12 bulan tahun aktif + grid tanggal bulan aktif (6 baris tetap supaya tak ada loncatan) dengan angka Masehi + angka Hijriah kecil; keterangan bawah = tanggal terpilih "24 November 2026 / 4 Jumadil Akhir 1448 H" (`toHijri`; nama bulan Hijriah Latin: ID baku "Jumadil Akhir", bahasa lain transliterasi Inggris; Hijriah baru tampil setelah mount → hidrasi aman). Tahun = state `selected` YearTimeline (TANPA state tahun ganda); bulan/tanggal tersimpan bersama tahunnya (`cal`, otomatis kosong saat tahun ganti). Klik BULAN = hanya ganti tab bulan (TIDAK menggulir, permintaan user); klik TANGGAL BERTANDA → `scrollIntoView` ke `[data-tl-date]` (+ sorotan `.tl-flash`), tanggal tanpa catatan cukup dipilih; gulir → IntersectionObserver pada judul bulan memperbarui bulan aktif (dikunci ±1,1 dtk saat gulir otomatis). Marker: Canon Event = bulat hitam, Volitional = belah ketupat moss, Achievement = bulat brass, Planning = cincin putus-putus; UKURAN = bobot level tertinggi = properti `weight` tiap level di timeline-levels.ts (1–6; Crossroads of Fate = 6). Hanya catatan BERTANGGAL yang muncul di kalender.
- KARTU timeline: KLIK kartu (semua pengunjung) → pop-up LIHAT `EntryScroll.tsx` (gulungan; cerita/deskripsi di balik catatan; deskripsi TIDAK tampil di kartu lagi; kosong → "belum ada cerita"). Ikon EDIT (pena + kertas, `EditIcon` di Timeline.tsx) hanya admin, di kanan tag → navigasi ke `/timeline/write?year=&index=` (halaman tulis). Props `onView`/`onEdit`.
- TOMBOL di /timeline, /gamma & pop-up gulungan = TOMBOL TEKS `.text-btn` (globals.css; tanpa border/latar, kapital berjarak, brass, garis bawah saat hover; varian `-muted` & `-danger`). Jangan pakai `.btn` berbingkai di area ini (permintaan user: konsisten, teks saja).
- EMPAT JENIS catatan di /timeline (8 Des 2026, No. 30; rumusan user): Canon Event = what life imposes · Volitional Event = what I choose · Achievement = what I accomplish · Planning = what I intend. Tagline = rumusan itu (`KINDS[].tagline`), kelas tag tiap jenis = `KINDS[].tag` (dipakai kartu, EntryScroll, PartHead — jangan tulis ulang kelasnya). Volitional: tag garis ink, marker kalender belah ketupat moss, skala level = VOLITIONAL_LEVELS (lihat ATURAN LIFE PLAN), ID "Peristiwa Pilihan". Server memvalidasi jenis lewat `cleanKind()`.
- PLANNING TERLAKSANA (mode admin): tombol ✓ "Tandai terlaksana" di kartu Planning (`onFulfill`, Timeline.tsx) → `admin/FulfillScroll.tsx`: pilih tanggal terlaksana (default hari ini) + JENIS hasil (Canon/Volitional/Achievement, default Volitional) + LEVEL pada skala jenis itu (10 Des 2026, permintaan user: TIDAK lagi otomatis Volitional; saran awal `suggestLevel`: volitional → PLAN_TO_WILL, achievement → level sama, canon → bawaan) → `updateTimelineEntry`, status done; judul/cerita/bidang/fase tetap, tanggal tahun lain → pindah tahun. Manual, BUKAN otomatis saat tanggal lewat (keputusan user). Setelah tanggal ada pilihan "Terpenuhi? Ya/Tidak" (20 Des 2026, permintaan user): Tidak → Jenis & Level TETAP dipilih (alasan tak terlaksana, mis. Canon karena sakit / Volitional karena memilih), catatan tetap pindah ke "What Has Been Lived" dengan status `cancelled` (judul dicoret); kolom teks "Tidak terpenuhi karena" (`TimelineEntry.reason`, ≤500 huruf, teks bebas satu bahasa; `cleanExtra`; diisi juga di editor penuh /timeline/write (muncul saat status Batal); tampil di EntryScroll, kunci `tl.reason`); tombol kirim = "Save" (`tl.save`).
- Dua bagian per tahun terpilih (`YearTimeline.tsx`): TAHUN besar di tengah paling atas + pembatas (`Divider`), lalu ATAS "What Has Been Lived" (Canon Event · Volitional Event · Achievement; `<Timeline only="lived">`), PEMBATAS elegan (garis gradasi brass + ornamen ❦, tanpa tulisan), BAWAH "What Is Yet to Come" (kind `planning`; `only="planning"`: garis putus-putus, titik kosong, tag putus-putus). Planning = rencana PUBLIK (bukan `private/plans.json`), memakai skala PLANNING_LEVELS (Crossroads of Fate + LEVELS). Titik/bintang di garis tahun hanya menghitung catatan yang sudah dijalani; tahun dengan rencana saja = cincin kosong brass. Tagline tiap jenis di `KINDS[].tagline` (timeline-levels.ts); teks bagian `tl.*`.
- COUNTDOWN (`LifeCountdown.tsx`, `src/lib/countdown.ts`): SEJAK No. 34 (permintaan user) = KERTAS MELAYANG di margin KIRI (`MarginPaper side="left"`, kicker `cd.title`, judul `cd.left`, isi `LifeCountdownCard` (No. 35) = JAM PASIR SVG `HourglassGlyph.tsx` (sisa pasir = `sandFraction(now, birthDate)` di countdown.ts: (akhir−sekarang)/(akhir−lahir), kunci `cd.sand`) + TAHUN · BULAN besar + satu baris kecil Minggu·Hari·Jam·Menit·Detik (3 kolom bila kertas sempit, container query `@container`); tab "Countdown" di md–106rem; sticky seperti kalender); baris datar `LifeCountdown` hanya tampil di layar < md atau saat "Hide papers" aktif. Posisi baris datar: tepat DI BAWAH judul halaman "The Hours of Vanishing" di /timeline (lalu bagian "Timeline" = h2 `timeline.section` + subjudul petunjuk `timeline.hint`, legenda, dan garis tahun), sisa waktu hingga 4 November 2067 00:00 WIB — Tahun · Bulan · Minggu · Hari · Jam · Menit · Detik, selisih KALENDER (bulan penuh dulu, hari dipotong ke akhir bulan), berdetak lewat `useServerNow()` (prerender: "––"). Ubah tanggal akhir di `LIFE_END`. Teks `cd.*` 5 bahasa.
- JENIS catatan (`TimelineEntry.kind`: achievement | canon | volitional | planning; tanpa kind = achievement; `KINDS` di timeline-levels.ts): "Canon Event" = kejadian yang tak bisa dihindari & harus dihadapi; punya skala level SENDIRI (`CANON_LEVELS`, 9 level — lihat ATURAN LIFE PLAN; default Origin; `levelOf(level, kind)`, `levelsFor(kind)`). Tag di sisi KANAN kartu, bertumpuk: JENIS (Achievement = garis brass, Canon Event = hitam penuh) + LEVEL di bawahnya (garis tipis redup, nama level sesuai bahasa; untuk kedua jenis); dropdown "Jenis" di panel Detail halaman tulis (dropdown Level menampilkan skala sesuai jenis; ganti jenis → level kembali ke default jenis itu).
- LEVEL pencapaian (`TimelineEntry.level`: greater/major/notable/minor/lesser; tanpa level = lesser): nama & keterangan di SATU konstanta `src/lib/timeline-levels.ts` (`LEVELS`, Localized 5 bahasa; `KINDS` juga). Teks Indonesia di halaman Timeline WAJIB baku (EYD & KBBI): "Lini Masa", tanpa "lu/gue". Level ID: Agung · Besar · Berarti · Kecil · Awal; Canon Event ID = "Peristiwa Niscaya". Dropdown "Level" (hanya nama) di panel Detail halaman tulis; keterangan level tampil kecil & redup di bagian bawah kartu pencapaian (`Timeline.tsx`). Server memvalidasi level (default lesser).
- Rencana privat TIDAK lagi ditampilkan di timeline (PlansToggle dihapus); `private/plans.json` & API `/plans` di server masih ada tapi tak dipakai klien.
- TATA LETAK & KEJELASAN (9 Des 2026, Catatan Edisi No. 34, permintaan user; dikerjakan di branch `timeline-ux`): (1) KALENDER = KERTAS MELAYANG (widget) di margin kanan, pola kertas halaman depan (permintaan user, menggantikan tata letak dua kolom yang sempat dibuat): komponen umum `MarginPaper.tsx` (`side` left/right, PaperCard A4; CSS `.front-margin`), kalender = side right, kicker `tl.cal`, judul = PENGGESER TAHUN ‹ tahun › (`YearStep small`; dipindah dari kolom utama atas permintaan user; kertas tampil juga di tahun kosong) — ≥ 106rem mengisi margin, md–106rem = tab vertikal "Calendar" (`tl.calTab`) di tepi kanan; BEDA dari halaman depan: kartu MENEMPEL (sticky `top-[4.75rem]` di dalam kolom absolute top-8…bottom-0). Isi = `<TimelineCalendar compact>` (tanpa bingkai, sel h-8, bulan 6 kolom). Di bawah md ATAU saat "Hide papers" (`useCardsHidden`) kalender tampil di kolom utama di bawah tahun (navigasi tak boleh hilang). Tahun kosong → tanpa kertas. Kolom utama = satu kolom: [tahun ‹ › + pembatas — hanya bila kertas tak terbuka penuh: < 106rem atau Hide papers; `min-[106rem]:hidden`] → Lived → Planning. (2) Klik BULAN tetap TIDAK menggulir, tetapi judul bulan `[data-tl-month]` di daftar catatan diberi `.tl-flash`. (3) Legenda garis tahun + legenda kalender digabung dalam SATU `<details>` terlipat "How to read ▾" (`TimelineKey` di YearTimeline.tsx; isi kalender = `CalendarKey` diekspor dari TimelineCalendar.tsx; kunci `tl.key*`); legenda lama di atas garis & di bawah kalender dihapus. (4) TAHUN KOSONG (tanpa catatan & rencana) = tahun ‹ › + `timeline.noyear` + tombol ↤/↦ ke tahun bercatatan terdekat (`tl.prevFilled/nextFilled`), tanpa kalender; "What Has Been Lived" disembunyikan di tahun > tahun sekarang yang belum berisi, "What Is Yet to Come" di tahun < tahun sekarang tanpa rencana (saat prerender `thisYear` = null → keduanya tampil). (5) TAG jenis & level (kartu, PartHead, EntryScroll) = kelas `.kind-tag` (globals.css, di luar layer): padding kanan dikurangi letter-spacing + `text-box: trim-both cap alphabetic` (@supports) → teks kapital tepat di tengah; warna tetap dari `KINDS[].tag`. JANGAN kembali ke `border px-1.5 py-0.5`. Usulan lanjutan yang BELUM dikerjakan (menunggu keputusan user): label tahun terpilih permanen di garis + auto-scroll garis di ponsel, kartu lebih ringkas (keterangan level → tooltip, penanda "Baca cerita" hanya bila ada cerita), tahun di hash URL (#2024), panah ←/→ global, countdown satu baris.

## Al-Qur'an: perlengkapan pembaca (21 Des 2026 — Catatan Edisi No. 38)
- Pencarian ayat, Lanjutkan membaca, bookmark, catatan per ayat, audio per ayat, juz, statistik/streak. Rincian & aturan: [docs/notes/quran.md](docs/notes/quran.md) (bagian "Perlengkapan pembaca") — BACA sebelum mengubah.
  Komponen di `src/components/quran/`, data `src/lib/quran-extras.ts` (cadangan `private/quran-extras.json` lewat `/api/admin/quran-extras`), juz dari `scripts/fetch-quran-juz.mjs`.

## AYUBI Group = dasbor Inkubasi Perusahaan (`/ayubi-group`, 21 Des 2026 — Catatan Edisi No. 38)
- Dasbor layar penuh 3 kolom (pola /quran) bergaya contoh user; data usaha dari Commercial Projects di profile.json + field publik opsional `stage`/`milestones` (kosong = "—", jangan dikarang). MODE ADMIN menambah alat kerja (tugas, Business Model Canvas, KPI, catatan, risiko, dokumen; privat di `private/incubator.json`, tahap/tonggak ke profile.json lewat `/api/admin/incubator*`); keuangan = aplikasi Monetea (tombol saja). PLANNING berjenjang 10/5/1 thn · 6/3 bln (periode kalender; lingkup grup `#plan` + per usaha `#v<n>-plan`; pohon sasaran, tugas, KPI, tonggak publik) bisa DIKIRIM ke Timeline dengan jenis & level pilihan (`syncGoalTimeline`). Rincian: [docs/notes/ayubi-group.md](docs/notes/ayubi-group.md) — BACA sebelum mengubah. Kode: `src/pages/AyubiGroupPage.tsx`, `src/components/incubator/`, `src/lib/incubator.ts`.

## Layar loading antar halaman (19 Des 2026, permintaan user — Catatan Edisi No. 35)
- `src/components/PageLoader.tsx` (dipasang di `App.tsx` dalam `LangProvider`): setiap PATH berganti → kertas parchment penuh + jam pasir kecil + "L’Incorruptible" menutup layar SEKETIKA (render yang sama dengan pergantian rute: `pathname !== ready`), lalu memudar bila (1) tak ada `[data-route-fallback]` (Suspense rute di App.tsx), (2) `document.fonts` siap, (3) gambar dekat layar pertama selesai — dua pemeriksaan berturut-turut, minimal 350 ms, maksimal 3 dtk (`MIN_MS/MAX_MS`). Query/hash TIDAK memicu. Muat pertama/prerender tidak ditutup. z-190 (di bawah transisi Hourglass z-200). Teks sr-only `load.text`. Mind Palace (layout sendiri) tidak memakainya.
- Suspense baru untuk rute WAJIB membawa atribut `data-route-fallback` agar loader menunggunya.
- PERSEN & TAHAN: loader menampilkan angka kemajuan 0–100% + bilah tipis (dihitung `progress()`: font 26 + potongan kode halaman 26 + gambar 30 + waktu minimum 10 + dasar 8; naik monoton, 100% saat dipudarkan). `hardReload()` (page-boot.ts) mengirim event `pl-show` → loader MENAHAN layar (kemajuan naik pelan ke ±90%) lalu memuat ulang; dipakai JournalPage.reloadSoon (setelah publish/tarik yang menyentuh Timeline) supaya tak ada kedip. Di /journal & /timeline/write loader ikut tema gelap (`page-loader-dark`, `readDark()`).
- MUAT ULANG PENUH (dev): navigasi keras yang ingin tetap berloader memakai `hardNavigate(url)` (`src/lib/page-boot.ts`, menyetel sessionStorage `pl-boot`); PageLoader menutup layar sejak render pertama lalu memudar. Dipakai tombol kembali /timeline/write → /timeline (membutuhkan muat ulang agar `timeline.json` segar).

## Editor entri Timeline (`/timeline/write`, DEV saja; 19 Des 2026, permintaan user — Catatan Edisi No. 35)
- Halaman penuh ala Jurnal menggantikan pop-up `AchievementScroll`: `src/pages/TimelineWritePage.tsx` (lazy, route dev-only di App.tsx). Pintu masuk: "+ Add entry" (`?year=`), ikon pena kartu (`?year=&index=` → diganti `?id=`).
  MEMAKAI ULANG komponen Jurnal: `JournalEditor` (props baru `uploadImage`/`prompts`/`placeholder`/`label`), `SaveQueue<D>` (generik; antrean per id, status jujur), kelas `.jr-*`. Tab bahasa EN·ID·FR·JP·SHK → satu judul + satu editor per tab (Markdown); detail (jenis/level/bidang/fase/status) di disclosure; laci daftar semua entri (cari + per tahun); menu ⋯: Entri baru, Mode fokus, Impor CSV (`ImportCsvScroll`), Ekspor Markdown (entri ini), Hapus (toast Urungkan 9 dtk = simpan ulang snapshot).
- ID STABIL: `TimelineEntry.id` (uuid) diberi MALAS saat entri lama dibuka (`openTimelineEntry`), entri baru langsung. Server: `upsertTimelineEntryById`/`deleteTimelineEntryById`/`listTimelineEntries`/`getTimelineEntryById`/`saveTimelineImage` (public-content.ts), rute `/timeline/entries|entry/open|entry/save|entry/remove|image`.
  Entri tanpa judul TIDAK disimpan. `writeTimelineFile` atomik (tmp→rename). `updateTimelineEntry` (index) mempertahankan id.
- AUTOSIMPAN menulis `content/timeline.json` tiap ±1 dtk → plugin admin-api menahan HMR berkas itu 5 dtk setelah simpan (`quietUntil` + `handleHotUpdate`), jadi halaman tidak reload. Kembali ke Timeline lewat navigasi KERAS (`window.location.assign("/timeline")`) agar isi terbaru termuat.
- Gambar editor → `public/img/timeline/<uuid>.<ext>` (publik, ≤8 MB, png/jpeg/webp/gif); dipangkas saat tak lagi dirujuk entri mana pun (saat simpan/hapus entri tersebut; unggahan yang tak pernah disimpan bisa tertinggal).
- TAMPILAN PUBLIK: cerita = Markdown; `EntryScroll` merender lewat `RichText` + `src/lib/mini-markdown.ts` (paragraf, ##/### → h4, kutipan, daftar, ---, gambar `/img/…` lewat `asset()`, **tebal**, *miring*, tautan http(s)/mailto; tanpa HTML mentah). Teks polos lama = paragraf seperti sebelumnya.
- Teks UI halaman ini DITERJEMAHKAN ke 5 bahasa mengikuti bahasa situs: kunci `tw.*` (halaman) & `ed.*` (toolbar editor) di DICT, plus `tl.*` yang dipakai ulang; `JournalEditor` menerima prop `ui` (`EditorUi`, bawaan Indonesia untuk Jurnal). Tanggal lewat `Intl` + `LANG_HTML`. Pesan galat dari server tetap Indonesia. Judul = `AutoTitle` (textarea yang tumbuh, tidak terpotong).

## Jurnal pribadi (`/journal`, PRIVAT — dev saja; 19 Des 2026, permintaan user)
- Halaman `src/pages/JournalPage.tsx` (lazy, route dijaga `import.meta.env.DEV` di App.tsx; online = tidak ada). Dibuka dari `/hobbies/journal` ("Tulis Jurnal →", hanya `isAdmin`).
  Halaman hobi publik `/hobbies/journal` (Journaling › Refracted Light) TIDAK PERNAH menampilkan isi jurnal. Privat → TIDAK dicatat di Catatan Edisi.
- Data `private/journal.json` = `JournalEntry[]` (`types.ts`: id, date YYYY-MM-DD, title boleh kosong, body = MARKDOWN, createdAt, updatedAt, mood?, tags?, deletedAt?); gambar `private/journal-files/` (nama acak).
  Server: `server/private-data.ts` (`upsertJournalEntry`, `setJournalDeleted` = hapus LUNAK, `importJournal` = lewati id yang sudah ada, `saveJournalImage`/`readJournalImage`; tulis ATOMIK tmp→rename)
  + rute `/api/admin/journal` (GET, POST simpan, DELETE `:id`, POST `:id/restore`, POST `import`, POST `image`, GET `image/:nama` biner). Klien `src/lib/admin-api.ts`. Restart dev server setelah mengubah `server/`.
- Editor = TipTap (`@tiptap/*`, MIT; dimuat lazy, tidak masuk bundle online) di `src/components/journal/JournalEditor.tsx`: toolbar melayang saat teks diblok, tombol + di baris kosong (gambar, pemisah, daftar, pertanyaan pemantik),
  bilah bawah di layar sentuh (naik mengikuti keyboard lewat visualViewport), Ctrl/Cmd+B/I/K + Ctrl+Enter (pemisah), "* "/"1. " daftar, "TK" bertanda di teks + margin, mode fokus (kelas `jr-active` + CSS `.jr-focus`).
  Tempelan dibersihkan oleh skema ProseMirror. Link hanya http(s)/mailto. Teks UI sengaja Indonesia santai langsung di komponen (bukan DICT, seperti admin lain). CSS `.jr-*` di akhir globals.css.
- LAYAR PENUH (19 Des 2026, permintaan user): `/journal` menutup seluruh jendela (komponen `Screen` di JournalPage.tsx = portal ke body, `.jr-screen` fixed inset-0 z-100, gulir html dikunci; navbar & rongga atas tertutup, tak ada lagi efek meredup untuk navbar). TATA LETAK ala editor Medium (referensi user): bilah atas selebar layar bergaris bawah (`<header class="jr-bar">` di luar `.jr-page`): kiri "← Kembali" (→ /hobbies/journal, menyimpan dulu) · merek "L’Incorruptible" · status simpan; kanan "Jurnal" (laci) · pil "Publikasikan"/"Perbarui" (hijau moss, = menu Publikasikan) · ⋯. TEMA GELAP bawaan (`.jr-screen.jr-dark` menimpa token warna hanya di dalam lembar; sakelar "Tema gelap" di menu ⋯, disimpan di localStorage `jr-theme`). Toast z-120. Lembar/tema dipakai BERSAMA oleh semua halaman berbasis `JournalEditor`: `components/journal/Screen.tsx` (portal layar penuh) + `screen-theme.ts` (`useDarkTheme`); laci/menu WAJIB dirender di dalam `<Screen>` (bukan portal ke body). Kini dipakai /journal dan /timeline/write (bilah sama tanpa pil Publikasikan; sakelar `tw.dark` di menu ⋯). Halaman baru berbasis editor ini harus memakai `<Screen>` yang sama. DAFTAR TULISAN = SIDEBAR PERMANEN di kiri (≥ 56rem; `.jr-screen` diberi padding-kiri 19rem; tombol "Jurnal"/"Entries" di bilah DIHAPUS atas permintaan user); di layar sempit sidebar tersembunyi & dibuka sebagai laci lewat item menu ⋯ (`.jr-narrow-only`, kelas `.jr-drawer-open`). Daftar Timeline diambil ulang tiap entri tersimpan (prop `refresh`).
- KARTU UMPAN ALA MEDIUM (19 Des 2026, permintaan user; Catatan Edisi No. 36): bagian hobi ber-`layout:"list"` + `feed:true` (halaman Writing: kedua bagian; Journaling: tiap seri — seri baru dari publish otomatis `feed:true`) dirender `components/FeedCards.tsx` (dipanggil dari `ListLayout` di HobbyPage.tsx) alih-alih baris bernomor: meta "No. · seri · tanggal · N mnt baca", judul Playfair + cuplikan (ringkasan artikel / `body` / catatan panjang), kotak kanan = gambar pertama artikel atau cap tanggal/inisial, label (catatan pendek, bahasa tersedia EN/ID/JP dari isi artikel), tombol salin tautan. Gaya tetap koran (kertas/tinta/kuningan). Data publik saja; kunci kamus `feed.*`. `layout` tetap "list" karena server (journal-publish/public-content) mensyaratkannya.
- TATA LETAK 3 KOLOM /journal (19 Des 2026, permintaan user): KIRI = `JournalNav.tsx` (gaya Medium: Beranda · Draf · Selesai · Diterbitkan · Timeline → /timeline/write · Seri → /hobbies/journal · Terhapus, lalu daftar SERI & TAG; item status/seri/tag = filter), TENGAH = editor, KANAN = `JournalList` (pencarian + filter + daftar tulisan; kelas `jr-drawer-right`; tampilan Terhapus bila filter `trash`). Filter dibagi lewat `useJournalFilter()` (journal-filter.ts, sessionStorage). /timeline/write TETAP memakai daftar di kiri (tanpa `jr-drawer-right`). Navigator bahasa kini TOMBOL "文 ID" di bilah atas (menu turun, `TranslationPanel.tsx`) — panel kanan lama dihapus. Layar sempit (< 56rem): nav kiri tersembunyi; daftar kanan = laci dari menu ⋯.
- HALAMAN BARU, STATUS & FILTER (19 Des 2026, permintaan user): `/journal` polos SELALU membuka halaman kosong ("Tulis Jurnal →"); alamat memuat `?id=<tulisan>` (disinkronkan lewat `history.replaceState` selama tulisan sudah tersimpan) supaya muat ulang/publish kembali ke tulisan yang sama. Status tampil = `statusOf()` (journal-utils.ts): terbit > selesai (`JournalEntry.done`, menu ⋯ "Tandai selesai"/"Kembalikan ke draf"; server `cleanJournalEntry` mempertahankan bila tak dikirim) > draf. Sidebar `JournalList`: pil filter Semua·Draf·Selesai·Terbit (dengan jumlah) + chip tag (klik = filter, klik lagi = cabut) + "Hapus filter"; dipadukan dengan pencarian; disimpan di sessionStorage (`jr-f-status`, `jr-f-tag`); titik warna status di tiap butir.
- TENGAH PAS & VERSI BAHASA LAIN (19 Des 2026, permintaan user): `.jr-screen` ber-padding SIMETRIS 19rem kiri-kanan (kiri = sidebar, kanan = ruang tombol/panel) dan `.jr-bar` memakai margin negatif sama → kolom tulisan & bilah atas tepat di tengah LAYAR (juga /timeline/write); `.jr-col` ber-padding simetris. Di /journal ada tombol melayang kanan "Bahasa: ID" → NAVIGATOR bahasa `TranslationPanel.tsx` (daftar ID · EN · JP dengan status/jumlah blok; hanya navigasi, tanpa editor sendiri): memilih bahasa membuat judul + editor UTAMA di tengah berganti ke versi itu (kosong bila belum ada; `JournalEditor` di-remount lewat key `id-lang`). ID = kolom entri (`title`/`body`); EN/JP tersimpan otomatis sebagai `JournalEntry.drafts` (privat; server `cleanDrafts` di private-data.ts, dipertahankan bila tak dikirim; helper `tr-langs.ts`) dan menjadi isian awal dialog Publikasikan (menang atas `published.tr`). Perubahan server/ → restart dev server.
- PEMILIH TANGGAL KUSTOM (19 Des 2026, permintaan user): `components/journal/DatePicker.tsx` menggantikan `<input type="date">` bawaan browser di /journal & /timeline/write (teks tanggal = tombol pemicu; panel hari → bulan → tahun lewat klik judul, panah ‹ ›, kolom ketik cepat "14/09/2026", "Hari ini", "Hapus" (Timeline saja), titik penanda tanggal yang sudah punya entri lewat `loadMarks`, keyboard panah/PageUp/PageDown/Home/End/Enter/Esc). Prop `max` (Jurnal = hari ini); gaya `.jr-dp-*` di globals.css; teks Timeline = kunci `tw.dp*`. Pakai komponen ini untuk tanggal di halaman berbasis editor lain.
- Simpan otomatis ±1 dtk: `save-queue.ts` (murni, tanpa React) — draf per id, satu simpan pada satu waktu, buang draf hanya bila server `ok` & draf tak berubah, gagal → tetap di antrean + "Gagal menyimpan" + coba lagi otomatis 8 dtk/tombol.
  Antrean hidup di level modul (bertahan saat pindah halaman). "Tersimpan" hanya setelah respons ok. Navbar & bilah halaman meredup lewat `html[data-typing]` saat mengetik.
- PUBLISH KE SERI (19 Des 2026, permintaan user): menu ⋯ → "Publikasikan…" (`components/journal/PublishDialog.tsx`; entri terbit → "Perbarui versi publik…" + "Tarik dari publik" + catatan "Dipublish di <seri>"). Seri = bagian (section, `layout:"list"`) hobi `journal` di `content/hobbies.json`;
  dialog memilih seri atau "+ Seri baru…" (nama EN/ID/JA). Teks publik ID (= isi tersimpan, sumber) + EN + JA (Markdown, diketik pemilik; blok dicocokkan menurut INDEKS dengan versi ID — beda jenis/jumlah → blok itu memakai teks ID, ada peringatan di dialog; baris keras "  ⏎"/"\⏎" (Shift+Enter) MEMECAH paragraf jadi blok sendiri, dan paragraf/subjudul/kutipan dianggap sejenis; penghitung klien = `blockCount` di tr-langs.ts, harus sejalan dengan `parseMarkdown`). Server `server/journal-publish.ts`
  (`publishJournalEntry`/`updateJournalPublication`/`unpublishJournalEntry`, `listJournalSeries`) + `server/journal-blocks.ts` (Markdown → `ArticleBlock`; inline tebal/miring/tautan dibuang jadi teks polos) membuat artikel `kind:"own"` (`sourceLang:"id"`, `translatedNote` khusus, `kicker` = seri, `back` → /hobbies/journal; `category:"journal"` HANYA bila kotak
  "Tampilkan juga di Publikasi Terbaru" dicentang) di `content/articles.json` + baris di seri. Gambar yang dipakai disalin ke `public/img/journal/<slug>-<n>.<ext>` (hanya yang direferensikan; nama baru). Mood, tag, tanggal dibuat TIDAK pernah ikut. `JournalEntry.published` = {series, slug, at, home, tr} (tr = terjemahan terakhir untuk mengisi ulang dialog).
  CATAT DI TIMELINE (19 Des 2026, permintaan user): kotak "Catat juga di Timeline" di dialog → muncul pilihan "Sebagai" (Canon/Volitional/Achievement; Planning tidak ditawarkan) + "Level" (skala sesuai jenis, `levelsFor`). Server `syncTimeline` (journal-publish.ts) membuat entri Timeline (id uuid, tanggal = tanggal tulisan, judul = judul artikel, cerita = kutipan artikel, `link: "/articles/<slug>"`); `published.timeline` = {id, kind, level}. Perbarui → hanya jenis/level/tanggal/tautan yang disegarkan (judul & cerita yang sudah disunting di /timeline/write TIDAK ditimpa); kotak dicabut atau "Tarik dari publik" → entri Timeline ikut dihapus. `TimelineEntry.link` ditampilkan `EntryScroll` ("Baca tulisan jurnalnya →", `tl.readJournal`) dan dipertahankan editor Timeline & "Tandai terlaksana". Rute publish menahan HMR `timeline.json` (`quietUntil`) lalu JournalPage memuat ulang dirinya sendiri (`reloadSoon`, pesan toast dibawa lewat sessionStorage `jr-toast`) supaya data Timeline di bundel segar.
  VISIBILITAS (20 Des 2026, permintaan user): dialog punya pilihan "Publik" / "Hanya saya". Privat = `PublishInput.visibility:"private"` → artikel + baris seri disimpan di `private/published-private.json` (BUKAN content/, tak ikut Publish/online; gambar tetap di private/journal-files lewat API dev), `JournalEntry.published.private`; Timeline & Latest Publications dimatikan untuk privat. Klien dev memuatnya lewat `GET /journal/private-published` → `src/lib/private-content.ts` (dipanggil di state-sync-boot & setelah publish) → `setPrivateContent` di content.ts menggabungkannya ke `getHobby`/`getArticle` (kartu bertanda `feed.private`). Ganti visibilitas lewat "Perbarui" memindahkan tulisan antara content/ dan private/. Tidak dicatat di Catatan Edisi (admin).
  Konten baru baru online setelah tombol Publish masthead (commit + push) — dialog memperingatkan. Blok artikel baru: `quote`, `hr`, `image` (dirender `ArticlePage.tsx`). Perubahan `server/` → restart dev server.
- Ekspor Markdown/JSON & impor JSON di menu ⋯ (klien: `journal-utils.ts`). Gambar TIDAK ikut ekspor → backup juga folder `private/journal-files/`. Tautan ke item arsip lain belum dibuat.

## The Editor's Study (`/study`, PRIVAT — dev saja; 9 Des 2026, permintaan user)
- Ruang kerja 3D bergaya ±1900–1910-an (Edwardian) = PUSAT NAVIGASI. Tautan "The Editor’s Study" di samping "— Hall of Fame —" di bawah judul masthead
  (`isAdmin && …` di Masthead.tsx → hilang dari build). Route di App.tsx dijaga `import.meta.env.DEV` (lazy `StudyPage`), di dalam layout biasa
  (MusicProvider tetap hidup → musik tidak putus). LANGSUNG 3D & LAYAR PENUH (permintaan user, tanpa halaman/judul): panggung `fixed inset-0 z-[200]`
  di-PORTAL ke body (pembungkus `.page-fade` membentuk stacking context), gulir html dikunci; klik tautan masthead sekaligus `requestFullscreen()`
  pada <html> (wajib di dalam klik). Bilah tipis: nama ruangan (kiri atas), judul lagu (kiri bawah), Full screen + ✕ (kanan atas; ✕/Esc di luar
  fullscreen = kembali). Fullscreen dilepas saat halaman ditutup. Privat → TIDAK dicatat di Catatan Edisi. Setelah build, cek dist tanpa "WebGLRenderer"/"Editor's Study".
- Halaman `src/pages/StudyPage.tsx` (label 5 bahasa di `SPOTS`); adegan three.js (paket `three`,
  TANPA react-three-fiber) di `src/components/study/study-scene.ts` (`createStudy` → resize/setPointer/pick/setHover/anchor/dispose), dimuat lazy.
- Semua model DIBANGUN SENDIRI dari bentuk dasar + tekstur kanvas prosedural (tanpa aset luar). Ruang 6×6×3,2 m; kamera TETAP di sudut depan-kiri
  menghadap sudut belakang-kanan (POV dari gambar contoh user), hanya bergeser sedikit mengikuti kursor (mati dengan kurangi-gerak). Tidak bisa berjalan.
- Benda → tujuan (keputusan user): meja partner (mesin tik) → Writing · papan kolase → HALAMAN UTAMA `/` (hotspot `front`; dulu Mind Palace, diubah atas permintaan user) · 3 bingkai → Hall of Fame · Certificates · Portfolio ·
  rak buku kanan → Reading · jendela → Calendar · jam dinding → Timeline · gramofon → putar/jeda musik (`useMusic().toggle()`; panel musik di navbar tertutup layar penuh).
  Sorot = pendar tipis (material dikloning per benda) + label kartu koran.
- KLIK (permintaan user 9 Des 2026): papan kolase → pindah ke `/` dan LAYAR PENUH DIPERTAHANKAN (`keepFull`; bila belum fullscreen, diminta saat klik itu).
  Benda lain → POP-UP kertas di atas ruangan (tetap di /study): halaman asli dirender lewat `<Routes location={popPath}>` dari daftar `POPUP_ROUTES`
  (StudyPage.tsx), dibungkus `UNSAFE_RouteContext.Provider` kosong (Routes bertingkat di dalam rute /study menolak alamat di luar /study).
  Tautan di dalam pop-up (fase capture, sebelum Link) ke halaman di daftar itu → tetap di pop-up (tumpukan riwayat + tombol ←); tautan lain → pindah halaman.
  BINGKAI pop-up: kayu gelap bergradasi + lis kuningan berpendar + ornamen ❖ di sudut, garis ganda tinta di dalam tepi kertas. JANGAN pakai kelas
  `.page-sheet` di pop-up (disembunyikan mode "bare" & bayangannya — CSS tanpa layer — menimpa utilitas); serat kertas disalin inline.
  Tombol pop-up: ← Kembali · "Open full page ↗" · ✕; klik latar / Esc = tutup pop-up (Esc berikutnya menutup ruangan).
- TAMPILAN = HOLOGRAM kuning-tembaga (contoh kedua user: kota wireframe keemasan): `hologramize()` mengubah tiap mesh jadi isi gelap (`FILL`,
  sedikit rona warna asli) + garis tepi `EdgesGeometry` warna `AMBER` (aditif); lantai = kisi bercahaya (`floorGridTex`), dinding = kisi tipis;
  bloom (`UnrealBloomPass`, ambang tinggi supaya tidak silau) + halo lampu meja; kertas melayang, buku & kertas di lantai, butir cahaya (bokeh);
  garis scan + vinyet = overlay CSS di StudyPage. Benda "nyata" (`userData.real`: kertas, buku, papan gabus, bingkai, piringan jam, permadani)
  tetap bertekstur dengan rona sepia (`userData.tint`). Tanpa lampu/bayangan three.js (semua MeshBasic). Sorot = garis benda menyala lebih terang.
  Langit jendela (terang-gelap) & jarum jam mengikuti jam WIB (`wibParts(serverNowMs())`). Gaya realistis versi pertama sudah diganti atas permintaan user.
  Papan gabus (Mind Palace) berisi KOLASE PRIBADI user (WP.png → `src/components/study/pinboard.jpg`, 2048px, di-.gitignore karena berisi foto pribadi;
  dimuat lewat `import.meta.glob` → bila berkas tidak ada, kembali ke papan gabus prosedural `corkTex`), dipotong "cover", rona `#cbb38e`.
  RENCANA TERTUNDA: ruangan ini sebagai pengganti desktop Windows (shell) → draf `docs/plans/editor-study-windows-shell.md`.
  Detail gambar contoh pertama (peri bercahaya, stik gim, lingkaran sihir) sengaja TIDAK ditiru; lingkaran sihir → permadani.

## Aplikasi desktop & peluncur 1-klik (L'Incorruptible.exe)
- Berbasis JENDELA native (Electron, devDependency; BUKAN lagi Edge --app). `electron/main.cjs` (proses utama) + `electron/splash.html` & `splash-preload.cjs`.
  Jalankan manual: `npm run app`. Website tetap Vite dev server di localhost:411 (mode admin); build publik tidak memuat kode Electron (`electron/**` di-ignore ESLint).
- `L'Incorruptible.exe` (sumber `tools/launcher/Launcher.cs`, kompilasi: `powershell -ExecutionPolicy Bypass -File tools/launcher/build.ps1`, di .gitignore) kini TIPIS:
  cari folder project → jalankan `node_moduleselectrondistelectron.exe electronmain.cjs`. Butuh `npm install` (binary Electron; bila belum ada: `node node_modules/electron/install.js`).
  Catatan: build.ps1 gagal menimpa .exe bila .exe lama sedang berjalan — tutup dulu.
- Alur `main.cjs`: single-instance lock → SPLASH muncul seketika (560×340 tanpa bingkai, tengah layar, ala Photoshop: bingkai ganda gaya koran, masthead blackletter, edisi dari changelog,
  baris status miring + bar progres; status dikirim lewat IPC) → bila port 411 belum aktif jalankan `npm run dev` tanpa jendela (log `%LOCALAPPDATA%LIncorruptibledev-server.log`),
  polling HEAD tiap 400 ms (≤ 90 dtk; port dicek di ::1 DAN 127.0.0.1 karena Vite bind "localhost") → jendela utama dibuat tersembunyi, setelah `did-finish-load` splash memudar & jendela tampil.
  Keluar/tutup jendela → `taskkill /T` HANYA server yang dinyalakan app ini (server yang sudah menyala sebelumnya dibiarkan).
- BILAH JUDUL & TOMBOL JENDELA (19 Des 2026, permintaan user): `titleBarStyle: "hidden"` TANPA `titleBarOverlay`; `DesktopTitleBar.tsx` menggambar bilah 36 px + tombol minimize/maximize(restore)/close bergaya VS Code (46×36, ikon garis tipis, close merah saat hover; warna = currentColor bilah). Kendali lewat IPC `win` (`desktop.windowControl`), status lewat `win-state` + event `maximized` (preload.cjs/main.cjs). Konsekuensi: tidak ada snap layout Windows 11 di tombol maximize. Perubahan electron/ → tutup & buka ulang aplikasinya.
- HALAMAN PERTAMA = `/study` (The Editor’s Study, ruang 3D) — permintaan user 9 Des 2026 (`main.loadURL(`${URL_APP}study`)`); ✕/Esc di ruang itu → halaman utama.
- Jendela: 1440×920 (ukuran/posisi terakhir di `%LOCALAPPDATA%LIncorruptiblewindow.json`), menu dihapus; pintasan manual F11 layar penuh, F12/Ctrl+Shift+I DevTools, Ctrl+R muat ulang, Ctrl +/−/0 zoom.
  Hanya localhost:411 yang dimuat di jendela; tautan http lain → browser bawaan. contextIsolation aktif, tanpa nodeIntegration.
- DATA DIBAGI Edge ⇄ Electron (permintaan user): profil browser keduanya terpisah (Edge `app-profile`, Electron `electron-profile`), jadi salinan INDUK pengaturan disimpan di laptop lewat API dev: `server/browser-state.ts` → `private/browser-state.json` (localStorage) + `private/browser-state-files/` (gambar latar/piringan), endpoint `/api/admin/browser-state[/file/:key]`. Klien `src/lib/state-sync.ts`, dijalankan paling awal dari `src/state-sync-boot.ts` (top-level await, diimpor pertama di main.tsx; `import.meta.env.DEV` → terbuang di build online): saat dibuka SERVER MENANG bila sudah ada data (localStorage & IndexedDB ditimpa; penanda `img-sync:*` lokal saja), bila server kosong data browser ini menjadi data awal; setelah itu `Storage.prototype.setItem/removeItem/clear` ditambal → tiap perubahan dikirim (debounce 400 ms), gambar lewat hook di `image-store.ts` (`pushImage`/`removeImage`). Server harus di-restart sekali setelah fitur ini ditambah. Tidak berlaku untuk pengunjung online. Migrasi awal profil Edge→Electron (`.migrated-from-edge`) tetap ada sebagai cadangan bila server sync belum tersedia.
- Profil browser-side (localStorage pemutar/Pomodoro/Settings, IndexedDB gambar latar) Electron = `%LOCALAPPDATA%LIncorruptibleelectron-profile`, awalnya disalin SEKALI dari Edge (migrasi di main.cjs).
- Shortcut di Desktop pengguna (`L'Incorruptible.lnk`).

## Halaman marga Ayubinata (`/ayubinata`)
- Dibuka dari "Ayubinata" (tulisan tangan, `nameScript`) di baris "By …" halaman depan (`ScriptName` di HomePage.tsx, kini `<Link>`).
- Data `content/ayubinata.json`, halaman `FamilyPage` (HobbyPage.tsx, kicker "The Family Name"). Isi dari user: marga diinisiasi
  sendiri oleh Hans (bukan warisan); terinspirasi Salahuddin Al-Ayyubi (Dinasti Ayyubiyah, dinamai dari ayahnya Najmuddin Ayyub)
  dan nilai-nilai kisah Nabi Ayyub; visi = bagian dari pembaharu dunia Islam, misi = dampak positif bagi kemajuan umat.
  Tegaskan PENGHORMATAN, bukan klaim keturunan.
  Origins → entri Saladin punya `read` (tombol kertas → Britannica) + `links` (Britannica, ringkasan di Reading Room).
- Lambang keluarga: `public/img/ayubinata-emblem.png` (900px, dipotong dari file asli user 5767px; kaligrafi Kufi persegi,
  teratai 8 kelopak, deretan buku). Bagian "The Emblem" (setelah "The Name") = TAFSIRAN REDAKSI per unsur
  (Kufi persegi, bintang 8 sudut/Rub el Hizb, teratai 8 kelopak ↔ kesabaran Nabi Ayyub, lingkaran ganda, buku ↔ Iqra', warna),
  ditandai sebagai satu penafsiran. Bunyi kaligrafi Kufi BELUM diketahui — jangan ditebak; tanyakan user. Tampil di bawah kicker "The Family Name", di atas judul, lewat `emblem: { src, caption }` pada data halaman (TopicPage).
- Bagian "Family Members" (setelah The Emblem) = SILSILAH (`layout: tree`, `TreeLayout` di HobbyPage.tsx, garis via CSS `.ftree`):
  Siti Walimah (Ayubinata) [id walimah] → Nurhanif Shiddiq Agustian Ayubinata [id hans, `highlight` = pendiri, tautan ke /] →
  "Heirs to come" [`pending`, bingkai putus-putus]. Istri [id wife, `spouse: hans`, `pending`, belum ada/nama belum diisi]: "Lady of the House of Ayubinata" + `body`
  "Awaited, in God's good time." (`body` tampil miring kecil di kotak). Ibu = "Mother of the founder" (BUKAN Matriarch —
  kepala keluarga adalah Hans: "Founder & Head of the House"). Pasangan tampil di
  kanan simpulnya (sm+) atau di bawahnya (mobile), disambung garis ganda; tidak ikut alur induk→anak. Anggota baru = entri dengan `id` + `parent` (id orang tua); saudara
  sekandung = beberapa entri dengan parent yang sama → otomatis bercabang.
- Bagian "Names for the Children" (setelah Family Members, `layout: list`, `expandable`) = KATALOG rencana nama anak (Catatan Edisi No. 32, 12 nama; No. 33 menambah "Reyna Nadiratuddina Rahima Ayubinata" (9 Des 2026) → 13 nama, termasuk catatan linguistik di `remark`; lalu "Haydar Rasyid Mahendra Ayubinata" (putra, 9 Des 2026) → 14 nama; lalu "Harun Yahya Arashid Ayubinata" (putra, 9 Des 2026, `remark` = catatan transliterasi Arashid) → 15 nama; urutan entri: PUTRA dulu lalu PUTRI, masing-masing menurut abjad — entri baru disisipkan sesuai urutan ini; tiap entri punya `group` (Sons/Daughters, 5 bahasa) → `ListLayout` menampilkan SUB-BAB h3 `type-subsection` per kelompok berurutan, nomor Romawi mulai lagi tiap sub-bab; fitur `group` berlaku untuk semua layout list). Tiap entri: `title` = nama lengkap, `note` = jenis kelamin (Putra/Putri; kembar → "Daughter · first/second of the twins"), `name` = { parts[{name, origin, meaning}] (unsur terakhir selalu Ayubinata/nama keluarga), whole (makna keseluruhan), character (karakter filosofis), remark? (catatan) } → dirender `NameStudy` (HobbyPage.tsx, kunci kamus `name.*`). Isi arti dari user (8 Des 2026); "Anatasya Zoya Ayubinata" sudah dihapus atas permintaan user (ejaan yang dipakai: Anastasya). Jangan mengarang arti nama baru — tanyakan user.
- Bagian "The Family's Works" (karya/produk keluarga): (1) nama marga yang diwariskan ke keturunan, (2) AYUBI Group sebagai
  salah satu AMAL USAHA keluarga (tautan `to`). Halaman grup menautkan balik ke /ayubinata. Entri hobi/halaman mendukung `to` (judul jadi Link).
