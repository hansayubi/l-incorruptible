# Sistem Teks Editor (Jurnal & Timeline) — panduan memindahkan ke aplikasi lain

Dokumen ini merangkum cara kerja editor tulisan di Líncorruptible supaya bisa dipasang di aplikasi lain.
Sumber kebenaran tetap kodenya; setiap bagian di bawah menyebut berkas aslinya.

Editor ini dipakai di dua halaman: **/journal** (jurnal pribadi) dan **/timeline/write** (cerita di balik catatan Timeline).
Keduanya memakai komponen dan pola yang sama; yang berbeda hanya data dan bentuk simpannya.

---

## 1. Gambaran besar

```
┌─ Screen (portal layar penuh, tema gelap/terang) ───────────────────────────┐
│  bilah atas · sidebar daftar · kolom tulis                                  │
│     judul (textarea tumbuh)   tanggal (DatePicker)   detail (select dsb.)   │
│     JournalEditor  ← TipTap, isi = MARKDOWN                                 │
└───────────────┬──────────────────────────────────────────────────────────────┘
                │ onBody(markdown) → draf per id
                ▼
          SaveQueue (autosimpan ±1 dtk, status jujur, coba ulang)
                │ POST /api/…/save  (JSON, hanya dev/admin)
                ▼
     server: validasi + bersihkan → tulis berkas JSON ATOMIK (tmp → rename)
                │
     tampilan publik: Markdown → blok/inline aman (mini-markdown.ts), tanpa HTML mentah
```

Prinsip yang membuatnya andal:

1. **Isi disimpan sebagai Markdown** (bukan HTML/JSON ProseMirror). Mudah dibaca, di-diff, diekspor, dan dirender ulang dengan parser sendiri.
2. **Skema ketat**: hanya node/mark yang diizinkan, jadi tempelan dari Word/web otomatis bersih.
3. **Tidak ada data hilang**: antrean simpan per entri, satu permintaan pada satu waktu, draf baru dibuang hanya setelah server menjawab `ok`.
4. **Semua masukan dianggap tak tepercaya di server** (panjang, format tanggal, id, tipe gambar, nama berkas).

---

## 2. Dependensi

```json
"@tiptap/react": "^3", "@tiptap/pm": "^3", "@tiptap/starter-kit": "^3",
"@tiptap/extension-image": "^3", "@tiptap/extension-placeholder": "^3", "@tiptap/markdown": "^3"
```

Lisensi MIT. Editor dimuat **lazy** (`React.lazy` pada halaman tulis) supaya tidak masuk bundel pengunjung biasa.
`@tiptap/markdown` yang membuat `editor.getMarkdown()` dan `contentType: "markdown"` tersedia.

---

## 3. Berkas yang disalin

| Berkas | Fungsi | Bergantung pada |
|---|---|---|
| `src/components/journal/JournalEditor.tsx` | Editor TipTap + toolbar + unggah gambar | `adminApi.uploadJournalImage` (bisa diganti prop `uploadImage`), `journal-prompts.ts` (opsional) |
| `src/components/journal/save-queue.ts` | Antrean simpan otomatis (TS murni) | tidak ada |
| `src/components/journal/Screen.tsx` + `screen-theme.ts` | Layar penuh (portal) + tema gelap | CSS `.jr-screen` |
| `src/components/journal/DatePicker.tsx` | Pemilih tanggal kustom | CSS `.jr-dp-*` |
| `src/lib/mini-markdown.ts` | Parser Markdown aman untuk TAMPILAN | tidak ada |
| `server/journal-blocks.ts` | Markdown → blok artikel (hanya bila perlu "publish") | tidak ada |
| `server/private-data.ts` (bagian jurnal) | Contoh simpan/validasi/hapus lunak/gambar | `assertAdmin()` |
| `src/styles/globals.css` (blok `.jr-*`, ±baris 1287–1430) | Seluruh gaya editor | token warna `--color-*` |

Pola halaman lengkap: lihat `src/pages/JournalPage.tsx` (jurnal) dan `src/pages/TimelineWritePage.tsx` (versi lebih ramping,
payload ber-`id` stabil, satu judul + satu editor per bahasa).

---

## 4. Komponen editor (`JournalEditor`)

### 4.1 API

```tsx
<JournalEditor
  key={`${entry.id}-${lang}`}   // ganti entri/bahasa = PASANG ULANG komponen (lihat jebakan 1 di bagian 11)
  initialBody={markdown}        // isi awal; hanya dibaca saat dipasang
  onBody={(md) => ...}          // dipanggil tiap perubahan, argumen = Markdown utuh
  onNotice={(msg) => toast(msg)}// pesan singkat (tautan salah, gambar gagal, dsb.)
  uploadImage={async (file) => "/url/gambar"}  // opsional; bawaan = gambar privat jurnal
  prompts={false}               // tombol "Pertanyaan pemantik" (khusus jurnal)
  placeholder="Hari ini gimana?"
  label="Tulisan jurnal"        // aria-label area tulis
  ui={{ bold: "Bold (Ctrl+B)", … }}  // teks antarmuka; bawaan Indonesia, tipe `EditorUi`
/>
```

### 4.2 Skema (apa yang boleh ada di tulisan)

`StarterKit` dengan: heading hanya **H2 & H3**, **tanpa** code, codeBlock, strike, underline. Link `openOnClick:false`,
`autolink:true`, atribut `rel="noopener noreferrer nofollow"` + `target=_blank`. Gambar `inline:false`, `allowBase64:false`.
Jadi isi hanya: paragraf, H2/H3, kutipan, daftar poin/bernomor, pemisah (`---`), gambar, **tebal**, *miring*, tautan.

### 4.3 Antarmuka

- **Teks diblok → BubbleMenu** (B, I, Tautan, T besar, T kecil, kutipan). Ctrl/Cmd+K membuka kolom tautan.
- **Baris kosong → FloatingMenu** `+` di margin kiri: Gambar, Pemisah, Daftar, Daftar bernomor, Pertanyaan (opsional).
- **Layar sentuh** (`pointer: coarse`): bilah format di bawah layar; naik mengikuti keyboard lewat `visualViewport`
  (`useKeyboardInset`).
- **Pintasan**: Ctrl+B / I / K, **Ctrl+Enter = sisipkan pemisah**, `* ` / `1. ` membuat daftar.
- **Tautan**: hanya `http(s)://` dan `mailto:`; tanpa skema otomatis ditambah `https://` (`normalizeUrl`). Kolom tautan memaksa fokus
  dengan percobaan ulang ±1 dtk karena BubbleMenu baru tampil ±250 ms setelah teks diblok.
- **Gambar**: tempel (Ctrl+V), seret-lepas, atau tombol → `uploadImage(file)` → URL → `setImage`. Satu gambar gagal tidak menghentikan yang lain.

### 4.4 Ekstensi kustom `JournalMarks`

Plugin ProseMirror yang memberi dekorasi: kata **`TK`** ditandai di teks (`.jr-tk`) dan paragrafnya diberi `.jr-has-tk`
(penanda "to come": bagian yang belum diisi); paragraf aktif diberi `.jr-active` untuk **mode fokus** (CSS meredupkan yang lain).
Buang saja bila tidak perlu.

### 4.5 Pola "ref terbaru"

`useEditor` membuat ekstensi **sekali**, jadi fungsi yang berubah (`onNotice`, `uploadImage`, dsb.) disalurkan lewat `useRef`
(`openLinkRef`, `insertImagesRef`) yang diperbarui di `useEffect`. Pertahankan pola ini bila mengubah kode.

---

## 5. Simpan otomatis (`SaveQueue`)

TypeScript murni (tanpa React/DOM), generik `SaveQueue<D>`.

```ts
const queue = new SaveQueue<Draft>(
  async (id, draft) => (await api.save({ id, ...draft })).ok,   // true = server menjawab ok
  (status) => statusListener(status),                            // idle|pending|saving|saved|error
  1000,   // jeda setelah perubahan terakhir (ms)
  8000,   // jeda coba ulang saat gagal (ms)
);

queue.set(id, draft);     // tiap ketikan; kirim ±1 dtk setelah perubahan terakhir
await queue.flush();      // paksa kirim SEKARANG (pindah entri, kembali, publish, ekspor)
queue.dirty               // ada yang belum tersimpan?
queue.draftOf(id)         // draf tertunda (untuk memuat ulang saat pindah balik)
queue.retry();            // tombol "coba lagi"
```

Aturan keselamatan data (jangan dilonggarkan):

1. Tiap entri punya draf terbaru **sendiri** (kunci = id) — pindah entri tidak menimpa entri lain.
2. **Satu** penyimpanan berjalan pada satu waktu (berurutan) → tak ada balapan.
3. Draf dibuang dari antrean **hanya** setelah server `ok` **dan** drafnya tak berubah selama permintaan berjalan
   (`this.drafts.get(id) === draft`).
4. Gagal → draf tetap di antrean, status `error`, ulang otomatis berkala. UI menampilkan "Gagal menyimpan" + tombol coba lagi.
   Teks "Tersimpan" hanya muncul setelah respons `ok`.

Pemasangan yang dipakai di halaman:

- Instansi antrean di **level modul** (bukan state komponen) → tetap berjalan meski halaman ditinggalkan.
- `statusListener` modul diganti oleh komponen yang sedang tampil (`useEffect`), supaya status tampil di bilah.
- `beforeunload` (bila `dirty`: `flush()` + `preventDefault()`), `visibilitychange` ke `hidden` (flush), dan cleanup efek (flush).
- Sebelum aksi yang membaca data server (publish, ekspor, pindah halaman): `await queue.flush()`.
- Tidak menyimpan entri kosong: di Timeline, entri **tanpa judul tidak dikirim** (`hasTitle`).

---

## 6. Layar penuh & tema (`Screen`, `screen-theme`)

- `Screen` = `createPortal` ke `document.body`, `position: fixed; inset: 0; z-index: 100`, mengunci gulir `<html>`.
  Gaya penentu dipasang **inline** juga agar lembar tak jatuh ke alur halaman saat CSS belum termuat (HMR).
  Alasan portal: pembungkus transisi halaman membentuk *stacking context* dan akan menutupi layar penuh.
- Laci/menu/dialog halaman harus dirender **di dalam** `<Screen>` (bukan portal ke body) agar ikut tema dan tidak tertutup.
- Tema: kelas `.jr-dark` pada `.jr-screen` **menimpa token warna** (`--color-paper/ink/olive/umber/fog/brass`) dan `color-scheme: dark`.
  Pilihan disimpan di `localStorage["jr-theme"]`; gelap adalah bawaan (`readDark`, `useDarkTheme`).
- Jebakan: `<select>`/`<textarea>` tanpa warna sendiri mewarisi warna body (gelap) → hampir tak terbaca di tema gelap.
  Beri `text-ink` dan gaya `option` (`.jr-screen select option { background: var(--color-paper); color: var(--color-ink) }`).

---

## 7. Pemilih tanggal (`DatePicker`)

Menggantikan `<input type="date">` bawaan browser. Teks tanggal = tombol pemicu; panel **hari → bulan → tahun** (klik judul),
panah ‹ ›, kolom ketik cepat ("14/09/2026"), tombol "Hari ini" dan "Hapus" (`allowClear`), titik penanda tanggal yang sudah
punya isi (`loadMarks`), keyboard (panah, PageUp/PageDown, Home/End, Enter, Esc). Props penting: `value` (YYYY-MM-DD),
`onChange`, `max`, `locale`, `labels`, `loadMarks`, `allowClear`. Format simpan selalu **`YYYY-MM-DD`** (string), tanpa zona waktu.

---

## 8. Sisi server (pola penyimpanan)

Contoh: `server/private-data.ts` (jurnal) dan `server/public-content.ts` (Timeline).

- **Penyimpanan**: satu berkas JSON (`private/journal.json` = `Entry[]`). Penulisan **atomik**: tulis `*.tmp` lalu `renameSync`.
- **Upsert per entri**: `upsertJournalEntry(raw)` memuat semua, mengganti **satu** entri menurut `id`, menulis ulang.
  Entri baru disisipkan di depan. Entri lain tidak disentuh.
- **Validasi masukan** (`cleanJournalEntry`): `id` hanya `[\w-]{1,64}` (selain itu uuid baru); `date` harus `YYYY-MM-DD`;
  `title` ≤ 200; `body` ≤ 500.000 karakter; `tags` unik ≤ 20 × 40 huruf; `mood` ≤ 40.
  `createdAt` dipertahankan dari entri lama, `updatedAt` diisi server.
- **Kolom yang "tak dikirim = pertahankan"**: `done`, `drafts`, `published`, `deletedAt`, dan di Timeline `link`.
  Klien yang tidak tahu kolom itu tidak boleh menghapusnya saat menyimpan — periksa dengan `"kolom" in input`.
- **Hapus lunak**: `deletedAt` (ISO), bisa dipulihkan; daftar menyaringnya. Timeline: hapus keras + toast **Urungkan 9 dtk**
  yang menyimpan ulang snapshot.
- **Gambar**: klien kirim `{mime, data(base64)}` → server cek tipe (`png/jpeg/webp/gif`), ukuran ≤ 8 MB, simpan sebagai
  `<uuid>.<ext>` (nama acak, tanpa jalur dari pengguna). Dibaca lewat `GET …/image/:nama` dengan nama divalidasi ketat
  (`^[\w-]{1,64}\.(png|jpg|webp|gif)$`), header `X-Content-Type-Options: nosniff`.
  Timeline: gambar publik ke `public/img/timeline/` dan **dipangkas** saat tak dirujuk lagi.
- **Keamanan rute**: setiap handler memanggil `assertAdmin()`; API menolak Origin lain dan non-JSON (anti-CSRF ke localhost);
  hanya aktif di dev server. Untuk aplikasi lain: ganti `assertAdmin()` dengan autentikasi/otorisasi sungguhan.
- **HMR dev**: autosimpan menulis berkas konten tiap ±1 dtk → Vite memuat ulang halaman. Plugin menahan HMR berkas itu 5 dtk
  setelah simpan (`quietUntil` + `handleHotUpdate`). Tidak perlu bila berkas simpan di luar pengawasan Vite.

---

## 9. Menampilkan hasilnya

- **Tampilan publik** (`src/lib/mini-markdown.ts` + `RichText.tsx`): parser murni — paragraf, `##`/`###`, `>`, daftar, `---`, gambar;
  inline `**tebal**`, `*miring*`, `[tautan](url)`. Aman: **tanpa HTML mentah**, tautan hanya `http(s)`/`mailto`,
  gambar hanya alamat situs sendiri (`/img/…`). Teks polos lama tetap jadi paragraf biasa.
- **Konversi ke blok data** (`server/journal-blocks.ts`): `parseMarkdown` → `ParsedBlock[]` (p, h, quote, ul, ol, hr, image),
  `stripInline` membuang format inline jadi teks polos; dipakai saat "publish" jurnal menjadi artikel.
  Perhatikan: baris keras (Shift+Enter, `"  ⏎"`) **memecah** paragraf jadi blok sendiri.

---

## 10. Terjemahan antarmuka

`EditorUi` (di `JournalEditor.tsx`) berisi semua teks tombol/pesan editor. Bawaan Indonesia; halaman lain mengirim prop `ui`
sesuai bahasa. Halaman Timeline memakai kamus situs (`ed.*` untuk toolbar, `tw.*` untuk halaman, `tl.*` dipakai ulang).
Judul memakai `AutoTitle` (textarea yang tumbuh sesuai isi, tidak terpotong). Tanggal diformat lewat `Intl` + kode bahasa.

---

## 11. Langkah memasang di aplikasi lain

1. Pasang dependensi TipTap (bagian 2) dan salin berkas (bagian 3).
2. Salin blok CSS `.jr-*` dan definisikan token warna `--color-paper, ink, olive, umber, fog, brass, moss, gold`
   (atau petakan ke token Anda). Font: `--jr-sans`, `--font-playfair` (cadangan Georgia).
3. Tentukan bentuk data entri (`id`, `date`, `title`, `body` Markdown, + kolom Anda) dan buat endpoint **upsert**,
   **list**, **hapus (lunak)**, **unggah gambar**, **baca gambar** mengikuti bagian 8.
4. Buat instansi `SaveQueue` di level modul; sambungkan `onBody` → `queue.set(id, draft)` dan pasang pelindung
   `beforeunload`/`visibilitychange` (bagian 5).
5. Bungkus halaman dengan `<Screen>` bila ingin layar penuh; letakkan laci/menu di dalamnya.
6. Gunakan `key` pada `<JournalEditor>` untuk mengganti entri/bahasa.
7. Untuk menampilkan: pakai `mini-markdown.ts` (atau parser Markdown Anda yang juga tanpa HTML mentah).
8. Muat editor secara **lazy** dan jaga agar kode admin tidak ikut bundel publik (`import.meta.env.DEV` + rute dev-only).

### Jebakan yang pernah terjadi

1. **Ganti entri tanpa `key`** → editor menampilkan isi lama. `initialBody` hanya dibaca saat dipasang; selalu remount.
2. **Ekstensi memegang fungsi usang** → pakai pola ref (bagian 4.5).
3. **Draf hilang saat pindah entri cepat** → selalu `queue.flush()` sebelum pindah, dan jangan hapus draf yang berubah selama menyimpan.
4. **Halaman memuat ulang sendiri saat autosimpan** (HMR berkas konten) → tahan HMR sesaat (bagian 8) atau simpan di luar pengawasan.
5. **Layar penuh tertutup transisi halaman** → portal ke `body`, bukan render biasa.
6. **Teks `<select>` tak terbaca di tema gelap** → beri warna eksplisit (bagian 6).
7. **BubbleMenu menolak fokus kolom tautan** → coba fokus berulang (bagian 4.3).
8. **Klien lama menimpa kolom baru** → di server, kolom yang tidak dikirim dipertahankan.
9. **Gambar yang diunggah tapi tak pernah disimpan** menumpuk → pangkas gambar yatim secara berkala.
10. **Server berubah tapi API terasa lama** → restart dev server setelah mengubah `server/`.
