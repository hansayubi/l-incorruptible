import type { Localized } from "./i18n";

export type Level = { id: string; weight: number; name: Localized; description: Localized };

// Level ACHIEVEMENT (juga inti skala Planning), tingkat 1 → 5; `weight` = bobot ukuran marker kalender. SATU TEMPAT untuk nama & keterangan (5 bahasa): ubah teks di sini saja.
// Nama tampil di dropdown pop-up gulungan; keterangan tampil di bagian bawah kartu pencapaian (Timeline.tsx).
// Teks Indonesia mengikuti EYD & KBBI (bahasa baku, tanpa kata ganti cakapan).
export const LEVELS = [
  {
    id: "greater",
    weight: 5,
    name: { en: "Greater", id: "Agung", fr: "Capital", ja: "大成", shk: "Greater" },
    description: {
      en: "A turning point in life: it changes the course of one's life and is recognised far beyond one's own circle.",
      id: "Titik balik kehidupan: mengubah arah hidup dan diakui jauh di luar lingkungan sendiri.",
      fr: "Un tournant de la vie : il change le cours d’une existence et se voit reconnu bien au-delà de son propre cercle.",
      ja: "人生の転機である。生き方の向きを変え、身近な輪をはるかに越えて認められる。",
      shk: "A turning of life’s tide: it altereth the course of one’s days and is acknowledged far beyond one’s own circle.",
    },
  },
  {
    id: "major",
    weight: 4,
    name: { en: "Major", id: "Besar", fr: "Majeur", ja: "重大", shk: "Major" },
    description: {
      en: "A great achievement recognised by outside parties or institutions, such as passing a selection, winning an award, or becoming self-sufficient in business.",
      id: "Pencapaian besar yang diakui pihak luar atau lembaga, seperti lolos seleksi, meraih penghargaan, atau mandiri dalam berusaha.",
      fr: "Une grande réussite reconnue par des tiers ou des institutions : réussir une sélection, recevoir une distinction ou devenir autonome dans son activité.",
      ja: "外部の人々や機関に認められる大きな成果である。選考の通過、受賞、事業での自立などがこれにあたる。",
      shk: "A great feat acknowledged by those without or by institutions, as passing a trial of selection, winning an honour, or standing upon one’s own in trade.",
    },
  },
  {
    id: "notable",
    weight: 3,
    name: { en: "Notable", id: "Berarti", fr: "Notable", ja: "顕著", shk: "Notable" },
    description: {
      en: "A complete result that others use or see, such as a finished work, a working system, or a product sold.",
      id: "Hasil utuh yang dipakai atau dilihat orang lain, seperti karya yang rampung, sistem yang berjalan, atau produk yang terjual.",
      fr: "Un résultat abouti, utilisé ou vu par d’autres : une œuvre achevée, un système qui fonctionne ou un produit vendu.",
      ja: "他者が使い、あるいは目にする完成した成果である。仕上がった作品、動く仕組み、売れた製品などがこれにあたる。",
      shk: "A result made whole, which others do use or behold, as a work completed, a system that runneth, or a ware that is sold.",
    },
  },
  {
    id: "minor",
    weight: 2,
    name: { en: "Minor", id: "Kecil", fr: "Mineur", ja: "小成", shk: "Minor" },
    description: {
      en: "A small, concrete result that can be shown, such as one course completed or one work finished.",
      id: "Hasil kecil yang konkret dan dapat ditunjukkan, seperti satu kursus yang tuntas atau satu karya yang rampung.",
      fr: "Un petit résultat concret que l’on peut montrer : un cours mené à terme ou une œuvre achevée.",
      ja: "示すことのできる小さく具体的な成果である。講座を一つ修了する、作品を一つ仕上げるなどがこれにあたる。",
      shk: "A small and certain result that may be shown, as one course brought to its end or one work completed.",
    },
  },
  {
    id: "lesser",
    weight: 1,
    name: { en: "Lesser", id: "Awal", fr: "Modeste", ja: "第一歩", shk: "Lesser" },
    description: {
      en: "A first step or a personal victory whose effect is, for now, felt only by oneself.",
      id: "Langkah awal atau kemenangan pribadi yang dampaknya baru dirasakan oleh diri sendiri.",
      fr: "Un premier pas ou une victoire personnelle dont l’effet ne se fait encore sentir que pour soi-même.",
      ja: "最初の一歩、あるいは個人的な勝利である。その影響はまだ自分自身にしか及んでいない。",
      shk: "A first step or a private victory, whose fruit as yet is tasted by oneself alone.",
    },
  },
] as const satisfies readonly Level[];


// ATURAN di bawah ini mengikuti lembar "Legenda" berkas Life Plan pemilik (10 Des 2026): teks Indonesia = rumusan pemilik (dirapikan seperlunya),
// bahasa lain = terjemahan redaksi. `weight` = bobot ukuran marker kalender (TimelineCalendar.tsx), BUKAN urutan tampil.

// Level CANON EVENT (urutan = urutan dropdown di berkas pemilik).
export const CANON_LEVELS = [
  {
    id: "origin",
    weight: 1,
    name: { en: "Origin", id: "Asal Mula", fr: "Origine", ja: "起源", shk: "Origin" },
    description: {
      en: "The starting point of life.",
      id: "Titik awal kehidupan.",
      fr: "Le point de départ de la vie.",
      ja: "人生の出発点である。",
      shk: "The starting point of life.",
    },
  },
  {
    id: "encounter",
    weight: 1,
    name: { en: "Encounter", id: "Pertemuan", fr: "Rencontre", ja: "出会い", shk: "Encounter" },
    description: {
      en: "An event lived through, or a meeting with someone without further interaction; for example a birthday, a disaster, or a reunion that does not continue.",
      id: "Peristiwa yang dialami, atau pertemuan dengan seseorang tanpa interaksi lanjutan; misalnya ulang tahun, bencana, atau pertemuan kembali tanpa interaksi berkelanjutan.",
      fr: "Un événement vécu, ou une rencontre sans échange ultérieur : un anniversaire, une catastrophe, ou des retrouvailles restées sans suite.",
      ja: "経験した出来事、あるいはその後の交流を伴わない人との出会いである。誕生日、災害、交流の続かない再会などがこれにあたる。",
      shk: "An event endured, or a meeting with another that hath no sequel; as a birthday, a calamity, or a reunion that goeth no further.",
    },
  },
  {
    id: "acquainted-fate",
    weight: 2,
    name: { en: "Acquainted Fate", id: "Takdir Perkenalan", fr: "Destin croisé", ja: "知り合う縁", shk: "Acquainted Fate" },
    description: {
      en: "A meeting with someone who then becomes known, with limited and light interaction. Should the interaction become sustained and intense, the level rises to Intertwined Fate.",
      id: "Pertemuan dengan seseorang yang kemudian dikenal, dengan interaksi terbatas dan tidak intens. Apabila interaksi menjadi berkelanjutan dan intens, levelnya naik menjadi Takdir Bertaut.",
      fr: "Une rencontre avec une personne que l’on finit par connaître, aux échanges limités et peu intenses. Si les échanges deviennent suivis et intenses, le niveau passe à Destin entrelacé.",
      ja: "出会った人と知り合いになるが、交流は限られ、深くはない。交流が継続して深まれば「結ばれた縁」に上がる。",
      shk: "A meeting with one who thereafter is known, yet with converse scant and slight. Should the converse grow constant and deep, the level riseth to Intertwined Fate.",
    },
  },
  {
    id: "intertwined-fate",
    weight: 3,
    name: { en: "Intertwined Fate", id: "Takdir Bertaut", fr: "Destin entrelacé", ja: "結ばれた縁", shk: "Intertwined Fate" },
    description: {
      en: "A meeting with someone followed by sustained and intense interaction, including a reunion after contact was lost.",
      id: "Pertemuan dengan seseorang yang diikuti interaksi berkelanjutan dan intens, termasuk pertemuan kembali setelah kehilangan kontak.",
      fr: "Une rencontre suivie d’échanges durables et intenses, y compris des retrouvailles après une perte de contact.",
      ja: "継続的で深い交流へとつながる人との出会いである。連絡が途絶えた後の再会も含む。",
      shk: "A meeting with one, followed by converse constant and deep; a reunion after long silence counteth too.",
    },
  },
  {
    id: "parting",
    weight: 3,
    name: { en: "Parting", id: "Perpisahan", fr: "Séparation", ja: "別離", shk: "Parting" },
    description: {
      en: "A farewell or loss of contact not of one’s own choosing; if it is by one’s own choice, it is recorded as a Volitional Event.",
      id: "Perpisahan atau kehilangan kontak yang bukan atas pilihan pribadi; apabila atas pilihan pribadi, dicatat sebagai Peristiwa Pilihan.",
      fr: "Une séparation ou une perte de contact qui ne relève pas d’un choix personnel ; si elle est choisie, elle s’inscrit comme Événement choisi.",
      ja: "自らの選択によらない別れ、あるいは連絡の途絶である。自ら選んだ場合は「選択の出来事」として記す。",
      shk: "A farewell or a silence fallen not by one’s own choosing; if chosen, it is set down as a Volitional Event.",
    },
  },
  {
    id: "turning-point",
    weight: 4,
    name: { en: "Turning Point", id: "Titik Balik", fr: "Tournant", ja: "転換点", shk: "Turning Point" },
    description: {
      en: "An event that changes the direction of one’s life.",
      id: "Peristiwa yang mengubah arah hidup.",
      fr: "Un événement qui change la direction de la vie.",
      ja: "人生の向きを変える出来事である。",
      shk: "An event that altereth the direction of one’s life.",
    },
  },
  {
    id: "life-defining",
    weight: 5,
    name: { en: "Life Defining", id: "Penentu Hidup", fr: "Déterminant", ja: "人生を決定づけるもの", shk: "Life Defining" },
    description: {
      en: "An event that determines who one is in the long run.",
      id: "Peristiwa yang menentukan siapa diri dalam jangka panjang.",
      fr: "Un événement qui détermine, sur le long terme, qui l’on est.",
      ja: "長い目で見て、自分が何者であるかを決める出来事である。",
      shk: "An event that determineth, in the long course, who one is.",
    },
  },
  {
    id: "destiny",
    weight: 5,
    name: { en: "Destiny", id: "Takdir", fr: "Destin", ja: "宿命", shk: "Destiny" },
    description: {
      en: "The summit or the end of a journey of life.",
      id: "Peristiwa puncak atau akhir sebuah perjalanan hidup.",
      fr: "Le sommet ou la fin d’un chemin de vie.",
      ja: "人生の旅路の頂点、あるいは終わりとなる出来事である。",
      shk: "The summit or the close of a journey of life.",
    },
  },
  {
    id: "inevitable",
    weight: 4,
    name: { en: "Inevitable", id: "Keniscayaan", fr: "Inéluctable", ja: "不可避", shk: "Inevitable" },
    description: {
      en: "An event certain to come that no one can avoid, beyond personal will; for example ageing, loss, or the end of life.",
      id: "Peristiwa yang pasti terjadi dan tidak dapat dihindari oleh siapa pun, di luar kehendak pribadi; misalnya penuaan, kehilangan, atau akhir kehidupan.",
      fr: "Un événement certain, que nul ne peut éviter, hors de toute volonté personnelle : le vieillissement, la perte ou la fin de la vie.",
      ja: "誰にも避けられず、個人の意志を超えて必ず訪れる出来事である。老い、喪失、人生の終わりなどがこれにあたる。",
      shk: "An event that surely cometh and none may shun, beyond all private will; as age, loss, or the end of life.",
    },
  },
] as const satisfies readonly Level[];
export const DEFAULT_CANON_LEVEL = "origin";

/** "Crossroads of Fate": level tertinggi Volitional Event, juga berlaku untuk Planning. */
const CROSSROADS = {
  id: "crossroads",
  weight: 6,
  name: { en: "Crossroads of Fate", id: "Persimpangan Takdir", fr: "Carrefour du destin", ja: "運命の岐路", shk: "Crossroads of Fate" },
  description: {
    en: "A personal decision that changes the direction of one’s life.",
    id: "Keputusan pribadi yang mengubah arah hidup.",
    fr: "Une décision personnelle qui change la direction de la vie.",
    ja: "人生の向きを変える自らの決断である。",
    shk: "A choice of one’s own that altereth the direction of one’s life.",
  },
} as const satisfies Level;

// Level VOLITIONAL EVENT (tertinggi → terendah).
export const VOLITIONAL_LEVELS = [
  CROSSROADS,
  {
    id: "greater-will",
    weight: 5,
    name: { en: "Greater Will", id: "Kehendak Agung", fr: "Volonté capitale", ja: "大いなる決断", shk: "Greater Will" },
    description: {
      en: "A personal decision with broad, long-term effect on several areas of life at once, yet short of changing its direction.",
      id: "Keputusan pribadi yang berdampak luas dan jangka panjang pada beberapa bidang kehidupan sekaligus, tetapi belum sampai mengubah arah hidup.",
      fr: "Une décision personnelle aux effets larges et durables sur plusieurs domaines de la vie à la fois, sans toutefois en changer la direction.",
      ja: "人生の複数の領域に同時に、広く長く影響する自らの決断である。ただし人生の向きを変えるまでには至らない。",
      shk: "A choice of one’s own whose effect is broad and long upon many parts of life at once, yet stoppeth short of turning its course.",
    },
  },
  {
    id: "major-will",
    weight: 4,
    name: { en: "Major Will", id: "Kehendak Besar", fr: "Volonté majeure", ja: "重大な決断", shk: "Major Will" },
    description: {
      en: "A personal decision with great effect on one area of life, lasting for years; for example attending a boarding high school or asking someone to commit.",
      id: "Keputusan pribadi yang berdampak besar pada satu bidang kehidupan dan berlangsung bertahun-tahun; misalnya melanjutkan SMA berasrama atau mengajak seseorang berkomitmen.",
      fr: "Une décision personnelle à l’effet important sur un domaine de la vie, pour des années : entrer dans un lycée en internat ou proposer à quelqu’un de s’engager.",
      ja: "人生の一つの領域に大きく影響し、何年も続く自らの決断である。全寮制の高校への進学や、誰かに将来を約束しようと申し出ることなどがこれにあたる。",
      shk: "A choice of one’s own of great effect upon one part of life, enduring for years; as going to a boarding school or bidding another to plight their troth.",
    },
  },
  {
    id: "significant-will",
    weight: 3,
    name: { en: "Significant Will", id: "Kehendak Berarti", fr: "Volonté notable", ja: "意義ある決断", shk: "Significant Will" },
    description: {
      en: "A personal decision with a real, memorable effect, though limited in scope or brief in time; for example climbing a mountain for the first time or beginning a relationship.",
      id: "Keputusan pribadi yang berdampak nyata dan layak dikenang, tetapi lingkupnya terbatas atau waktunya tidak panjang; misalnya mendaki gunung untuk pertama kali atau memulai hubungan.",
      fr: "Une décision personnelle à l’effet réel et mémorable, mais de portée limitée ou de courte durée : gravir une montagne pour la première fois ou commencer une relation.",
      ja: "実際に影響があり記憶に残るが、範囲が限られるか期間の短い自らの決断である。初めての登山や、交際の始まりなどがこれにあたる。",
      shk: "A choice of one’s own of true and memorable effect, yet narrow in compass or short in time; as climbing a mountain the first time or beginning a courtship.",
    },
  },
  {
    id: "minor-will",
    weight: 2,
    name: { en: "Minor Will", id: "Kehendak Kecil", fr: "Volonté mineure", ja: "小さな決断", shk: "Minor Will" },
    description: {
      en: "An everyday personal decision with small or passing effect; for example starting to learn a skill, joining a community, or taking part in community service.",
      id: "Keputusan pribadi sehari-hari yang berdampak kecil atau sementara; misalnya mulai belajar suatu keterampilan, bergabung ke sebuah komunitas, atau mengikuti KKN.",
      fr: "Une décision personnelle du quotidien à l’effet faible ou passager : apprendre une compétence, rejoindre une communauté ou participer à un service communautaire.",
      ja: "影響が小さい、あるいは一時的な日々の自らの決断である。技能を学び始める、共同体に加わる、地域奉仕活動に参加するなどがこれにあたる。",
      shk: "A daily choice of one’s own, of small or passing effect; as learning a skill, joining a fellowship, or serving the commonweal awhile.",
    },
  },
  {
    id: "lesser-will",
    weight: 1,
    name: { en: "Lesser Will", id: "Kehendak Awal", fr: "Volonté modeste", ja: "ささやかな決断", shk: "Lesser Will" },
    description: {
      en: "A personal decision of very small effect, or one that holds for a single occasion; for example the first step on a project.",
      id: "Keputusan pribadi yang berdampak sangat kecil atau hanya berlaku pada satu kesempatan; misalnya langkah awal pengerjaan sebuah proyek.",
      fr: "Une décision personnelle à l’effet minime ou valable une seule fois : le premier pas d’un projet.",
      ja: "影響がごく小さい、あるいは一度きりの自らの決断である。プロジェクトに着手する最初の一歩などがこれにあたる。",
      shk: "A choice of one’s own of slightest effect, or holding for one occasion only; as the first step upon a project.",
    },
  },
] as const satisfies readonly Level[];

// Level PLANNING = Crossroads of Fate + skala Achievement.
export const PLANNING_LEVELS = [CROSSROADS, ...LEVELS] as const satisfies readonly Level[];

/** Planning terlaksana → Volitional Event: level dipetakan ke skala "will" yang setara (FulfillScroll.tsx). */
export const PLAN_TO_WILL: Record<string, string> = {
  crossroads: "crossroads",
  greater: "greater-will",
  major: "major-will",
  notable: "significant-will",
  minor: "minor-will",
  lesser: "lesser-will",
};

// JENIS catatan timeline — empat dimensi (rumusan pemilik): Canon Event = what life imposes · Volitional Event = what I choose ·
// Achievement = what I accomplish · Planning = what I intend. Tanpa `kind` = achievement.
// Skala level per jenis: canon → CANON_LEVELS · volitional → VOLITIONAL_LEVELS · achievement → LEVELS · planning → PLANNING_LEVELS.
// planning = rencana ke depan (BELUM terjadi; bagian "What Is Yet to Come"). Planning yang TERLAKSANA → volitional
// (tombol "Tandai terlaksana" di kartu, mode admin; FulfillScroll.tsx). Tampil sebagai tag di sisi kanan kartu (Timeline.tsx).
// `tagline` = keterangan singkat jenis (kepala bagian timeline). `definition` = definisi lengkap dari Legenda pemilik
// ("How to read" & pop-up edit). `tag` = kelas tag jenis (kartu, pop-up, kepala bagian).
export const KINDS = [
  {
    id: "canon",
    name: { en: "Canon Event", id: "Peristiwa Niscaya", fr: "Événement inéluctable", ja: "宿命の出来事", shk: "Event Fore-ordained" },
    tagline: { en: "What life imposes.", id: "Yang ditetapkan kehidupan.", fr: "Ce que la vie impose.", ja: "人生が課すもの。", shk: "What life imposeth." },
    definition: {
      en: "An occurrence beyond personal will, wholly the will of God, and unchangeable. Recorded only after it has happened.",
      id: "Kejadian di luar kehendak pribadi, sepenuhnya merupakan kehendak Tuhan, dan tidak dapat diubah. Hanya dicatat setelah terjadi.",
      fr: "Un fait hors de la volonté personnelle, entièrement voulu par Dieu, et immuable. Consigné seulement une fois advenu.",
      ja: "個人の意志の外にあり、すべて神の御心によるもので、変えることのできない出来事である。起きた後にのみ記す。",
      shk: "A happening beyond private will, wholly the will of God, and past all changing. Set down only once it hath come to pass.",
    },
    tag: "border-ink bg-ink text-paper",
  },
  {
    id: "volitional",
    name: { en: "Volitional Event", id: "Peristiwa Pilihan", fr: "Événement choisi", ja: "選択の出来事", shk: "Volitional Event" },
    tagline: { en: "What I choose.", id: "Yang saya pilih.", fr: "Ce que je choisis.", ja: "自ら選ぶもの。", shk: "What I do choose." },
    definition: {
      en: "An event that happens by personal choice. Recorded only after it has happened; until then, it is recorded as Planning.",
      id: "Peristiwa yang terjadi karena pilihan pribadi. Hanya dicatat setelah terjadi; apabila belum terjadi, dicatat sebagai Perencanaan.",
      fr: "Un événement né d’un choix personnel. Consigné seulement une fois advenu ; d’ici là, il figure en Planification.",
      ja: "自らの選択によって起きる出来事である。起きた後にのみ記し、まだ起きていなければ「計画」として記す。",
      shk: "An event that cometh of one’s own choosing. Set down only once it hath come to pass; ere then, it standeth as Planning.",
    },
    tag: "border-ink text-ink",
  },
  {
    id: "achievement",
    name: { en: "Achievement", id: "Pencapaian", fr: "Réussite", ja: "成果", shk: "Achievement" },
    tagline: { en: "What I accomplish.", id: "Yang saya capai.", fr: "Ce que j’accomplis.", ja: "成し遂げるもの。", shk: "What I accomplish." },
    definition: {
      en: "A result already attained. Until it is attained, it is recorded as Planning.",
      id: "Hasil yang telah tercapai. Apabila belum tercapai, dicatat sebagai Perencanaan.",
      fr: "Un résultat atteint. Tant qu’il ne l’est pas, il figure en Planification.",
      ja: "すでに達成された成果である。未達成のうちは「計画」として記す。",
      shk: "A result already won. Till it be won, it standeth as Planning.",
    },
    tag: "border-brass text-brass",
  },
  {
    id: "planning",
    name: { en: "Planning", id: "Perencanaan", fr: "Planification", ja: "計画", shk: "Planning" },
    tagline: { en: "What I intend.", id: "Yang saya niatkan.", fr: "Ce que je projette.", ja: "志すもの。", shk: "What I intend." },
    definition: {
      en: "Everything that has not yet happened: planned steps, targets, and decisions.",
      id: "Seluruh hal yang belum terjadi: langkah, target, dan keputusan yang direncanakan.",
      fr: "Tout ce qui n’est pas encore advenu : étapes, objectifs et décisions prévus.",
      ja: "まだ起きていないすべての事柄、すなわち計画した歩み、目標、決断である。",
      shk: "All that hath not yet come to pass: steps, marks, and choices intended.",
    },
    tag: "border-dashed border-brass text-brass",
  },
] as const satisfies readonly { id: string; name: Localized; tagline: Localized; definition: Localized; tag: string }[];
/** Catatan rencana (belum terjadi) — bagian "What Is Yet to Come". */
export const isPlanning = (e: { kind?: string }) => e.kind === "planning";
export type KindId = (typeof KINDS)[number]["id"];
export const kindOf = (v: unknown): (typeof KINDS)[number] => KINDS.find((k) => k.id === v) ?? KINDS.find((k) => k.id === "achievement")!; // tanpa jenis = achievement
/** Nilai `kind` yang sah untuk disimpan (server); tak dikenal → achievement. */
export const cleanKind = (v: unknown): KindId => kindOf(v).id;

export type LevelId = (typeof LEVELS)[number]["id"];
export const DEFAULT_LEVEL: LevelId = "lesser";

/** Skala level menurut jenis catatan. */
export const levelsFor = (kind: unknown): readonly Level[] =>
  kind === "canon" ? CANON_LEVELS : kind === "volitional" ? VOLITIONAL_LEVELS : kind === "planning" ? PLANNING_LEVELS : LEVELS;
export const defaultLevelFor = (kind: unknown): string => (kind === "canon" ? DEFAULT_CANON_LEVEL : kind === "volitional" ? "lesser-will" : DEFAULT_LEVEL);

/** Level sah menurut jenisnya; catatan lama / nilai tak dikenal → default jenis itu (Lesser / Origin / Lesser Will). */
export function levelOf(v: unknown, kind?: unknown): Level {
  const list = levelsFor(kind);
  return list.find((l) => l.id === v) ?? list.find((l) => l.id === defaultLevelFor(kind))!;
}

// ---- Kolom tambahan dari berkas Life Plan: AREA · FASE · STATUS (semuanya opsional di data) ----

/** Bidang kehidupan tempat catatan berada. */
export const AREAS = [
  { id: "self", name: { en: "Self", id: "Diri", fr: "Soi", ja: "自己", shk: "Self" } },
  { id: "relations", name: { en: "Relationships", id: "Relasi", fr: "Relations", ja: "人間関係", shk: "Fellowship" } },
  { id: "family", name: { en: "Family", id: "Keluarga", fr: "Famille", ja: "家族", shk: "Family" } },
  { id: "spiritual", name: { en: "Spiritual", id: "Spiritual", fr: "Spirituel", ja: "信仰", shk: "Spiritual" } },
  { id: "education", name: { en: "Education", id: "Pendidikan", fr: "Éducation", ja: "教育", shk: "Learning" } },
  { id: "career", name: { en: "Career", id: "Karier", fr: "Carrière", ja: "職業", shk: "Calling" } },
  { id: "works", name: { en: "Works", id: "Karya", fr: "Œuvres", ja: "作品", shk: "Works" } },
  { id: "business", name: { en: "Business", id: "Bisnis", fr: "Affaires", ja: "事業", shk: "Trade" } },
  { id: "finance", name: { en: "Finance", id: "Keuangan", fr: "Finances", ja: "財務", shk: "Coffers" } },
  { id: "legacy", name: { en: "Legacy", id: "Legacy", fr: "Héritage", ja: "遺産", shk: "Legacy" } },
  { id: "world", name: { en: "World", id: "Dunia", fr: "Monde", ja: "世界", shk: "World" } },
] as const satisfies readonly { id: string; name: Localized }[];
export const areaOf = (v: unknown) => AREAS.find((a) => a.id === v);

/** Fase hidup (Legenda pemilik). `years` & `ages` inklusif; fase 0 (Asal) = sebelum rencana dimulai, tanpa fokus. */
export const PHASES = [
  {
    n: 0,
    name: { en: "Origins", id: "Asal", fr: "Origines", ja: "起源", shk: "Origins" },
    years: [2002, 2025],
    ages: [0, 23],
    focus: null,
  },
  {
    n: 1,
    name: { en: "Foundation", id: "Fondasi", fr: "Fondation", ja: "基礎", shk: "Foundation" },
    years: [2026, 2028],
    ages: [24, 26],
    focus: {
      en: "Putting finances in order, legalising the name, language tests, a portfolio, the ALYBE experiment, Hajj registration.",
      id: "Penataan keuangan, legalitas nama, tes bahasa, portofolio, eksperimen ALYBE, pendaftaran haji.",
      fr: "Mise en ordre des finances, légalisation du nom, tests de langue, portfolio, expérience ALYBE, inscription au hajj.",
      ja: "家計の整理、氏名の法的手続き、語学試験、ポートフォリオ、ALYBE の試み、ハッジの登録。",
      shk: "Setting the coffers in order, making the name lawful, trials of tongues, a portfolio, the ALYBE venture, enrolment for the Hajj.",
    },
  },
  {
    n: 2,
    name: { en: "The Leap", id: "Lompatan", fr: "Le Saut", ja: "飛躍", shk: "The Leap" },
    years: [2029, 2032],
    ages: [26, 30],
    focus: {
      en: "Master’s study, settling the main source of income, marriage.",
      id: "Studi S2, penetapan sumber penghasilan utama, pernikahan.",
      fr: "Master, choix de la principale source de revenus, mariage.",
      ja: "修士課程、主な収入源の確立、結婚。",
      shk: "Study for the master’s degree, fixing the chief source of living, marriage.",
    },
  },
  {
    n: 3,
    name: { en: "Economic Pillar", id: "Pilar Ekonomi", fr: "Pilier économique", ja: "経済の柱", shk: "The Pillar of Means" },
    years: [2033, 2042],
    ages: [31, 40],
    focus: {
      en: "Family, land and a house, one business as the main source of income, the legal entity of Ayubi Group.",
      id: "Keluarga, kavling dan rumah, satu bisnis sebagai sumber utama, badan hukum Ayubi Group.",
      fr: "Famille, terrain et maison, une entreprise comme principale source de revenus, statut juridique d’Ayubi Group.",
      ja: "家族、土地と住まい、主な収入源となる一つの事業、Ayubi Group の法人化。",
      shk: "Family, land and a house, one trade as the chief source of living, the lawful founding of Ayubi Group.",
    },
  },
  {
    n: 4,
    name: { en: "Ayubi Group", id: "Ayubi Group", fr: "Ayubi Group", ja: "Ayubi Group", shk: "Ayubi Group" },
    years: [2043, 2052],
    ages: [41, 50],
    focus: {
      en: "The group running on its own, retirement assets, succession.",
      id: "Kemandirian operasional grup, aset pensiun, suksesi.",
      fr: "Autonomie opérationnelle du groupe, actifs de retraite, succession.",
      ja: "グループ運営の自立、老後の資産、後継。",
      shk: "The group standing upon its own, provision for old age, succession.",
    },
  },
  {
    n: 5,
    name: { en: "Legacy", id: "Legacy", fr: "Héritage", ja: "遺産", shk: "Legacy" },
    years: [2053, 2067],
    ages: [51, 65],
    focus: {
      en: "The Hajj, the Ayubinata family archive, handover, waqf.",
      id: "Ibadah haji, arsip keluarga Ayubinata, serah terima, wakaf.",
      fr: "Le hajj, les archives de la famille Ayubinata, la passation, le waqf.",
      ja: "ハッジ、アユビナタ家の記録、引き継ぎ、ワクフ。",
      shk: "The Hajj, the archive of the house of Ayubinata, the handing-over, the waqf.",
    },
  },
] as const satisfies readonly { n: number; name: Localized; years: readonly [number, number]; ages: readonly [number, number]; focus: Localized | null }[];
export const phaseOf = (v: unknown) => PHASES.find((p) => p.n === v);

/** Status catatan. Default bila kosong: planning → planned, lainnya → done. Kartu hanya menandai status yang BUKAN default. */
export const STATUSES = [
  { id: "planned", name: { en: "Planned", id: "Rencana", fr: "Prévu", ja: "予定", shk: "Intended" } },
  { id: "ongoing", name: { en: "Under way", id: "Berjalan", fr: "En cours", ja: "進行中", shk: "Afoot" } },
  { id: "done", name: { en: "Done", id: "Selesai", fr: "Accompli", ja: "完了", shk: "Done" } },
  { id: "cancelled", name: { en: "Cancelled / changed", id: "Batal / berubah", fr: "Annulé / modifié", ja: "中止・変更", shk: "Forsaken / altered" } },
] as const satisfies readonly { id: string; name: Localized }[];
export const defaultStatusFor = (kind: unknown) => (kind === "planning" ? "planned" : "done");
export const statusOf = (v: unknown, kind?: unknown) => STATUSES.find((s) => s.id === v) ?? STATUSES.find((s) => s.id === defaultStatusFor(kind))!;

/** Fase sebuah catatan: kolom `phase` bila diisi, selain itu fase yang rentang tahunnya memuat tahun catatan. */
export const phaseFor = (e: { phase?: number }, year: number) => phaseOf(e.phase) ?? PHASES.find((p) => year >= p.years[0] && year <= p.years[1]);

/** Usia (tahun penuh) pada tanggal YYYY-MM-DD; tanpa tanggal / tanpa tanggal lahir → null. Murni (aman untuk prerender). */
export function ageOn(date: string | undefined, birth: string | undefined): number | null {
  if (!date || !birth) return null;
  const [y, m, d] = date.split("-").map(Number);
  const [by, bm, bd] = birth.split("-").map(Number);
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 0 ? age : null;
}
