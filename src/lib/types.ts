import type { Lang, Localized } from "./i18n";

/** `to` (opsional) = judul jadi tautan ke halamannya sendiri, mis. "/learning/data-science". */
export type Item = { title: Localized; note?: Localized; to?: string };

/** Daftar item berkategori (Interests, Currently Learning): subjudul kecil + daftarnya. */
export type ItemGroup = { category: Localized; items: Item[] };

export type Profile = {
  masthead: string;
  motto: Localized;
  name: string;
  /** Bagian dari `name` yang ditulis dengan huruf tulisan tangan (opsional). */
  nameScript?: string;
  /** Tahun website pertama terbit, untuk baris copyright. */
  since: number;
  /** Pengaturan timeline horizontal di halaman /timeline. */
  timeline: {
    /** Rentang tahun (inklusif): satu titik per tahun. */
    start: number;
    end: number;
    /** Tahun lahir → diberi bendera. */
    birthYear?: number;
    /** Tanggal lahir (YYYY-MM-DD) → usia pada tiap catatan timeline. */
    birthDate?: string;
    /** Jumlah pencapaian minimal dalam setahun agar titiknya jadi bintang kuning. */
    starMin: number;
  };
  aliases: string[];
  location: Localized;
  headline: Localized;
  /** Path foto profil di folder public/ (mis. "/foto-hans.jpg"). Kosong = placeholder. */
  photo?: string;
  about: Localized;
  /** Minat: judul + penjelasan singkat (ditampilkan seperti daftar "Currently Learning"). */
  interests: ItemGroup[];
  learning: ItemGroup[];
  nextUp: ItemGroup[];
  projects: Dispatch;
  education: Dispatch;
  experience: Dispatch;
};

/** Blok berita bergaya "Dispatches" di halaman depan (proyek, pendidikan, pekerjaan):
 *  kicker + "Terakhir diperbarui" + satu/lebih judul besar, masing-masing berisi daftar yang bisa diklik. */
export type Dispatch = {
  kicker: Localized;
  /** Diisi manual, mis. "November 2026" — bukan tanggal otomatis. */
  updated: Localized;
  /** Judul besar setara (mis. "Personal Projects", "Commercial Projects"), masing-masing berisi kategori. */
  sections: ProjectSection[];
};

export type ProjectSection = {
  title: Localized;
  /** Pemilik/induk semua entri di judul ini, tampil di samping judul: "Commercial Projects · AYUBI Group". */
  org?: Localized;
  /** Tautan untuk nama `org` (mis. "/ayubi-group" → halaman khusus grup). */
  orgTo?: string;
  groups: ProjectGroup[];
};

export type ProjectGroup = {
  /** Nama kategori / subjudul, mis. "Art & Illustration" atau "AYUBI Group". Kosong = tanpa subjudul. */
  title?: Localized;
  items: Project[];
};

export type Project = {
  title: Localized;
  /** Judul jadi tautan ke halaman lain (mis. "/ayubinata"). */
  to?: string;
  /** Judul jadi tautan ke situs luar (tab baru), mis. halaman proyek. */
  href?: string;
  /** Induk/organisasi (opsional), tampil kecil di atas judul: "AYUBI Group ›". */
  org?: Localized;
  /** Keterangan singkat di bawah judul (selalu tampil), mis. "Novel". */
  tagline?: Localized;
  /** Penjelasan. Kosong = "Rincian menyusul". */
  body?: Localized;
  /** Sub-poin opsional: judul tebal + penjelasan. */
  points?: { title: Localized; body: Localized }[];
  /** Dasbor inkubasi (/ayubi-group), diisi pemilik. Kosong = "—" (tidak dikarang). */
  stage?: "idea" | "validate" | "prototype" | "launch" | "grow";
  /** Tonggak usaha (tanggal YYYY-MM-DD + nama; `done` = tercapai). Diisi dari dasbor admin. */
  milestones?: { date: string; label: Localized; done?: boolean }[];
};

/** Hobi (content/hobbies.json): tag di halaman depan → halaman sendiri di /hobbies/<slug>. */
export type Hobby = {
  slug: string;
  title: Localized;
  intro: Localized;
  /** Satu atau lebih bagian, mis. "The Bookshelf" lalu "Typology". */
  sections: HobbySection[];
  /** Lambang di atas judul halaman (mis. lambang keluarga Ayubinata). */
  emblem?: { src: string; caption: Localized };
};

export type HobbySection = {
  heading: Localized;
  /** Ringkasan/overview di bawah judul bagian. */
  summary?: Localized;
  /** list = daftar bernomor; books = rak buku bersampul; gallery = kisi foto; roadmap = tahapan belajar berstatus;
   *  tree = silsilah keluarga (entri dengan id/parent). */
  layout: "list" | "books" | "gallery" | "roadmap" | "tree";
  /** layout list: tampil sebagai kartu umpan (feed) ala Medium — meta, judul, cuplikan, gambar, label bahasa. Tanpa ini = baris bernomor biasa. */
  feed?: boolean;
  /** Baris bisa diklik untuk membuka `body`/`points` (kosong → "Rincian menyusul"). Hanya layout list. */
  expandable?: boolean;
  entries: HobbyEntry[];
  /** Jumlah baris/bingkai kosong yang ditampilkan selama `entries` masih kosong. */
  placeholders?: number;
  /** layout gallery: "contain" = gambar utuh (dokumen/sertifikat), bawaan "cover" = dipotong pas bingkai 4:3 (foto). */
  fit?: "cover" | "contain" | "natural";
  /** Isi `entries` otomatis dari proyek komersial milik org ini (profile.json → projects, `section.org`). */
  fromProfile?: string;
};

export type HobbyEntry = {
  title: Localized;
  /** Keterangan singkat (untuk buku: subjudul). */
  note?: Localized;
  /** Penulis (layout books). */
  author?: string;
  /** Sampul buku (layout books), path di public/, mis. "/img/books/judul.jpg". */
  cover?: string;
  /** Jumlah bab buku (layout books) → progress bar. */
  chapters?: number;
  /** Bab yang sudah dibaca. Kosong = belum dicatat ("— / 12 bab"). */
  chaptersRead?: number;
  /** Status tahap belajar (layout roadmap). Bila ada `topics` yang dicentang, status dihitung otomatis. */
  status?: "done" | "progress" | "planned";
  /** Sub-topik tahap (layout roadmap) sebagai checklist + sumber belajarnya. */
  topics?: RoadmapTopic[];
  /** Penjelasan saat baris dibuka (section expandable). */
  body?: Localized;
  points?: { title: Localized; body: Localized }[];
  /** Foto (layout gallery), path di public/, mis. "/img/foto.jpg". */
  src?: string;
  /** Progress bar diambil dari penyimpanan browser, bukan dari `chaptersRead` (kini hanya "quran": src/lib/quran-progress.ts). */
  live?: "quran";
  /** Tulisan jurnal PRIVAT (hanya tampil di mode dev; digabung dari private/ oleh src/lib/private-content.ts). */
  private?: boolean;
  /** Judul jadi tautan ke halaman lain (mis. "/ayubi-group"). */
  to?: string;
  /** Tautan ke situs luar (dibuka di tab baru), mis. portofolio seni. */
  href?: string;
  /** Tombol kertas terlipat di samping › (baris expandable): buka artikel penuh. "/..." = halaman website, selain itu situs luar. */
  read?: string;
  /** Tulisan orang lain yang dimuat ulang: penulis asli + sumber. Tampil sebagai disclaimer "bukan tulisan saya". */
  credit?: { author: string; source?: string; href?: string; /** isi entri = ringkasan redaksi, bukan teks asli */ summary?: boolean };
  /** Daftar materi/modul (mis. silabus kursus di halaman Sertifikat), dikelompokkan; tampil sebagai lipatan di bawah keterangan. */
  syllabus?: { group: Localized; items: string[] }[];
  /** Tautan tambahan di rincian entri yang dibuka (mis. repositori GitHub); `note` = keterangan kecil. */
  links?: { label: Localized; href: string; note?: Localized }[];
  /** Silsilah (layout tree): id simpul & id orang tua. Tanpa `parent` = akar pohon. */
  id?: string;
  parent?: string;
  /** Silsilah: simpul yang ditonjolkan (mis. pendiri marga). */
  highlight?: boolean;
  /** Silsilah: simpul yang belum ada (mis. keturunan yang akan datang) → bingkai putus-putus. */
  pending?: boolean;
  /** Silsilah: id pasangan → simpul ini tampil di samping pasangannya, disambung garis ganda (pernikahan). */
  spouse?: string;
  /** Layout list: sub-bab. Entri berurutan dengan `group` sama dikelompokkan di bawah judul h3 (nomor mulai lagi). */
  group?: Localized;
  /** Katalog nama (rencana nama anak di /ayubinata): unsur nama + asal bahasa + arti, makna keseluruhan, karakter, catatan.
   *  Tampil di rincian baris expandable (layout list). */
  name?: {
    parts: { name: string; origin: Localized; meaning: Localized }[];
    whole: Localized;
    character: Localized;
    remark?: Localized;
  };
};

export type RoadmapTopic = {
  title: string;
  /** Sudah dikuasai → dicentang. */
  done?: boolean;
  /** Sumber belajar: judul + jenis (Course, Article, Paper, Book, eBook, …). */
  resources?: { title: string; type: string }[];
};

/** Artikel tulisan orang lain yang dimuat ulang (content/articles.json, halaman /articles/:slug).
 *  Semua teks Localized: `en` = teks sumber, bahasa lain = terjemahan redaksi (WAJIB lengkap 5 bahasa). */
export type Article = {
  slug: string;
  /** "reprint" (bawaan) = tulisan orang lain → kotak "bukan tulisan saya" + sumber; "own" = tulisan pemilik website. */
  kind?: "reprint" | "own";
  /** Bahasa teks sumber (bawaan "en"); bahasa lain diberi keterangan terjemahan. */
  sourceLang?: Lang;
  /** Keterangan terjemahan khusus artikel ini (menggantikan keterangan bawaan; mis. teks sumber domain publik). */
  translatedNote?: Localized;
  /** Kicker di atas judul (bawaan "The Socionics Reader"). */
  kicker?: Localized;
  /** Tautan kembali di kaki halaman (bawaan: halaman Reading). */
  back?: { to: string; label: Localized };
  /** Ringkasan pendek (dipakai di daftar portofolio). */
  summary?: Localized;
  /** Tulisan sendiri yang tampil di "Publikasi Terbaru" (halaman depan): kategori + tanggal terbit (YYYY-MM-DD). */
  category?: "journal" | "opinion" | "research";
  date?: string;
  title: Localized;
  subtitle?: Localized;
  author: string;
  year?: number;
  /** Keterangan asal-usul tulisan (mis. transkrip konferensi), tampil miring di atas isi. */
  dateline?: Localized;
  source?: { name: string; href: string };
  original?: { name: string; href: string };
  license?: { name: string; href: string };
  sections: { heading?: Localized; paragraphs?: Localized[]; blocks?: ArticleBlock[] }[];
};

/** Blok isi artikel: paragraf, subjudul, daftar, atau tabel (sel = Localized). */
export type ArticleBlock =
  | { p: Localized }
  | { h: Localized }
  /** Kutipan, pemisah, dan gambar (dipakai jurnal yang dipublish; gambar = `/img/...`). */
  | { quote: Localized }
  | { hr: true }
  | { image: { src: string; alt?: Localized } }
  | { list: Localized[]; ordered?: boolean }
  | { table: { head: Localized[]; rows: Localized[][] } }
  /** Daftar sumber bernomor (mulai dari `start`); `href` = seluruh baris jadi tautan luar. */
  | { sources: { text: Localized; href?: string }[]; start?: number };

/** `date` = YYYY-MM-DD (opsional): menentukan bulan & tanggal di /timeline; entri tanpa tanggal tampil di "tanpa tanggal". */
export type TimelineEntry = { /** uuid stabil (diberi saat dibuka di editor /timeline/write); entri lama bisa tanpa id */ id?: string; title: Localized; description: Localized; date?: string; level?: string; kind?: "achievement" | "canon" | "volitional" | "planning";
  /** Kolom Life Plan (opsional): bidang kehidupan (AREAS), fase hidup 0–5 (PHASES), status (STATUSES) — timeline-levels.ts */
  area?: string;
  phase?: number;
  status?: string;
  /** Alasan rencana TIDAK terpenuhi (diisi di dialog "Plan fulfilled" bila memilih Tidak; teks bebas, tampil di EntryScroll). */
  reason?: string;
  /** Alamat dalam situs (mis. /articles/slug) — dipakai catatan yang berasal dari jurnal yang dipublish; tampil sebagai tautan di EntryScroll. */
  link?: string;
};
export type TimelineYear = { year: number; entries: TimelineEntry[] };

export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD (tanggal tulisan, zona waktu perangkat)
  title: string; // boleh kosong → daftar memakai tanggal
  body: string; // Markdown
  createdAt?: string; // ISO — dibuat
  updatedAt?: string; // ISO — terakhir diubah (terpisah dari createdAt)
  mood?: string; // opsional
  tags?: string[]; // opsional
  /** Ditandai SELESAI ditulis (belum tentu terbit). Status tampil: terbit > selesai > draf. */
  done?: boolean;
  deletedAt?: string; // ISO — hapus lunak (bisa dipulihkan)
  /** Draf versi bahasa lain (EN/JP) yang diketik di panel kanan editor jurnal; mengisi dialog Publikasikan. */
  drafts?: Partial<Record<"en" | "ja", { title: string; text: string }>>;
  /** Terisi bila entri ini sudah dipublish ke halaman publik (seri di /hobbies/journal). */
  published?: {
    series: string;
    slug: string;
    at: string;
    home: boolean;
    /** Terbit PRIVAT (hanya pemilik, tersimpan di private/, tampil di mode dev saja) — bukan di content/. */
    private?: boolean;
    /** Terjemahan yang pernah diketik di dialog publish (supaya terisi lagi saat "Perbarui versi publik"). */
    tr?: Partial<Record<"en" | "ja", { title: string; text: string }>>;
    /** Catatan Timeline yang dibuat dari publish ini (id entri Timeline + jenis & level yang dipilih). */
    timeline?: { id: string; kind: string; level: string };
  };
};

export type ActionResult = { ok: boolean; message: string };

// ---- Google Calendar & Tasks (khusus mode admin, lewat server/google-calendar.ts) ----

export type CalendarEvent = {
  id: string;
  title: string;
  /** Acara seharian: tanggal "YYYY-MM-DD"; acara berjam: waktu ISO. */
  start: string;
  /** Akhir — seharian: tanggal "YYYY-MM-DD" EKSKLUSIF; berjam: waktu ISO. */
  end: string;
  allDay: boolean;
  location?: string;
  /** Nama kalender asal (dari X-WR-CALNAME). */
  calendar?: string;
};

export type CalendarTask = {
  id: string;
  title: string;
  /** Tenggat "YYYY-MM-DD" (Google Tasks hanya menyimpan tanggal). */
  due: string;
  done: boolean;
  list: string;
  notes?: string;
};

export type CalendarFeed = {
  events: CalendarEvent[];
  tasks: CalendarTask[];
  errors: string[];
};

export type CalendarStatus = {
  /** jumlah alamat iCal di private/google.json */
  icalCount: number;
  /** client OAuth sudah diisi */
  oauthConfigured: boolean;
  /** refresh token Google Tasks tersimpan */
  tasksConnected: boolean;
};
