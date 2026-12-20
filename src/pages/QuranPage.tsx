import { asset } from "@/lib/asset";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router";
import { Link } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah, type Surah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { greetOnce, playBismillah, stopBismillah, useBismillahPlaying } from "@/lib/bismillah";
import { usePageTitle } from "@/lib/meta";
import {
  ayahsRead,
  getProgress,
  isAyahRead,
  isComplete,
  khatam,
  setSurah,
  surahsDone,
  toggleAyah,
  totalAyahsRead,
  TOTAL_AYAHS,
  TOTAL_SURAHS,
  useQuranProgress,
} from "@/lib/quran-progress";
import NotFoundPage from "@/pages/NotFoundPage";
import JuzList from "@/components/quran/JuzList";
import QuranNav from "@/components/quran/QuranNav";
import QuranShell from "@/components/quran/QuranShell";
import SurahSidebar from "@/components/quran/SurahSidebar";
import TafsirPanel from "@/components/quran/TafsirPanel";
import MyLibrary from "@/components/quran/MyLibrary";
import SearchBox from "@/components/quran/SearchBox";
import StatsPanel from "@/components/quran/StatsPanel";
import { setOnAyahEnd, playAyah, stop as stopAudio, togglePause, useQuranAudio } from "@/lib/quran-audio";
import { getMark, isFavorite, key as noteKey, MARK_LABEL_MAX, NOTE_MAX, removeMark, saveNote, setLast, setMark, setPrefs, toggleFavorite, useQuranExtras } from "@/lib/quran-extras";
import { juzOf, juzStartingAt } from "@/lib/quran-juz";

// /quran (daftar 114 surat) dan /quran/:n (satu surat) — dibuka dari tombol di widget Waktu Sholat.
// Daftar surat = content/quran-surahs.json (masuk bundle); teks ayat = public/quran/<n>.json, diambil di browser
// supaya bundle tetap kecil dan render server = client (hidrasi). Dibuat oleh scripts/fetch-quran.mjs (sumber: Tanzil).

type SurahText = { a: string[]; en: string[]; id: string[] };

const arNum = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

// Tombol dengar Basmalah (Syekh Mishary Rashid Alafasy): putar ulang / hentikan.
function BismillahButton() {
  const { lang } = useLang();
  const playing = useBismillahPlaying();
  return (
    <button
      type="button"
      onClick={() => (playing ? stopBismillah() : void playBismillah().catch(() => {}))}
      aria-pressed={playing}
      aria-label={DICT[lang]["quran.bismillahPlay"]}
      title={DICT[lang]["quran.bismillahPlay"]}
      className={`inline-flex items-center gap-3 border border-ink/60 px-4 py-1.5 transition-colors ${playing ? "bg-ink text-paper" : "hover:bg-brass/10"}`}
    >
      <span aria-hidden className="text-xs">{playing ? "■" : "▶"}</span>
      <span lang="ar" dir="rtl" className="font-arabic text-2xl leading-[2] pt-1">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
    </button>
  );
}

function Bar({ value, total, label }: { value: number; total: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className="h-1.5 bg-fog/60 border border-ink/20"
    >
      <div className="h-full bg-brass" style={{ width: `${(value / total) * 100}%` }} />
    </div>
  );
}

// Panel progres di /quran: bar ayat, surat selesai, jumlah khatam, tombol Khatam (aktif hanya bila semua ayat sudah dibaca).
function KhatamPanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const p = useQuranProgress();
  const read = totalAyahsRead(p);
  const ready = isComplete(p);
  const onKhatam = () => {
    if (ready && window.confirm(t["quran.khatamConfirm"])) khatam();
  };
  return (
    <section className="max-w-xl mx-auto mb-8 border border-ink p-3 bg-paper shadow-[3px_3px_0_var(--color-fog)]">
      <Bar value={read} total={TOTAL_AYAHS} label={t["quran.versesRead"]} />
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[0.7rem] uppercase tracking-[0.12em] text-umber tabular-nums">
        <span>
          {read.toLocaleString("en-US")} / {TOTAL_AYAHS.toLocaleString("en-US")} {t["quran.versesRead"]}
        </span>
        <span>
          {surahsDone(p)} / {TOTAL_SURAHS} {t["quran.surahsRead"]}
        </span>
        <span className="text-brass">
          {t["quran.khatamDone"]}: {p.khatam} {t["quran.times"]}
        </span>
      </p>
      <div className="mt-3 flex flex-col items-center gap-1.5">
        <button
          type="button"
          disabled={!ready}
          onClick={onKhatam}
          className="border border-ink px-6 py-1.5 font-display font-bold tracking-wider transition-colors enabled:bg-ink enabled:text-paper enabled:hover:bg-brass enabled:hover:border-brass disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t["quran.khatam"]}
        </button>
        {!ready && <p className="text-center text-xs italic text-umber">{t["quran.khatamHint"]}</p>}
      </div>
    </section>
  );
}

export default function QuranPage() {
  const { n } = useParams();
  useEffect(greetOnce, []); // Basmalah dibacakan saat pertama kali masuk (sekali per pembukaan website)
  const surah = n === undefined ? undefined : getSurah(n);
  return (
    <QuranShell nav={<QuranNav />} surahs={<SurahSidebar active={surah?.n} />}>
      {n === undefined ? <SurahIndex /> : surah ? <SurahView key={surah.n} surah={surah} /> : <NotFoundPage />}
    </QuranShell>
  );
}

// /quran: kepala + satu panel yang dipilih dari navigasi kiri (hash). Daftar surat ada di sidebar kanan.
function SurahIndex() {
  usePageTitle("Qur’an");
  const { hash } = useLocation();
  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">
          <T k="quran.kicker" />
        </p>
        <h1 className="type-page-title font-display mt-2">
          <T k="quran.title" />
        </h1>
        <p lang="ar" dir="rtl" className="font-arabic text-3xl text-brass mt-1">
          القرآن الكريم
        </p>
        <p className="italic text-olive mt-3 max-w-2xl mx-auto leading-relaxed">
          <T k="quran.intro" />
        </p>
        <div className="mt-4">
          <BismillahButton />
        </div>
        <div className="rule-double mt-6" />
      </header>

      {hash === "#cari" ? (
        <SearchBox />
      ) : hash === "#juz" ? (
        <JuzList />
      ) : hash === "#library" ? (
        <MyLibrary />
      ) : hash === "#statistik" ? (
        <>
          <KhatamPanel />
          <StatsPanel />
        </>
      ) : (
        <>
          <SearchBox />
          <MyLibrary />
          <KhatamPanel />
          <StatsPanel />
        </>
      )}

      <p className="mt-10 text-xs italic text-umber leading-relaxed max-w-2xl mx-auto text-center">
        <T k="quran.source" />
      </p>
    </article>
  );
}

// Centang ayat; "bacaan terakhir" = ayat yang terakhir DICENTANG (bukan posisi gulir). Mencabut centang tidak mengubahnya.
function markAyah(n: number, a: number) {
  const wasRead = isAyahRead(getProgress(), n, a);
  toggleAyah(n, a);
  if (!wasRead) setLast(n, a);
}

const AR_SIZE = ["text-[1.35rem] sm:text-[1.75rem]", "text-[1.65rem] sm:text-3xl", "text-3xl sm:text-5xl"];

// Catatan pribadi satu ayat: simpan otomatis (jeda 600 ms).
function NoteBox({ n, a, initial, placeholder }: { n: number; a: number; initial: string; placeholder: string }) {
  const [v, setV] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (text: string) => {
    setV(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveNote(n, a, text), 600);
  };
  return (
    <textarea
      autoFocus
      value={v}
      maxLength={NOTE_MAX}
      onChange={(e) => change(e.target.value)}
      onBlur={() => {
        clearTimeout(timer.current);
        saveNote(n, a, v);
      }}
      placeholder={placeholder}
      aria-label={placeholder}
      rows={3}
      className="mt-2 block w-full border border-ink/60 bg-transparent px-2 py-1.5 text-sm leading-relaxed placeholder:italic placeholder:text-umber/70 focus:outline-none focus:bg-brass/10"
    />
  );
}

// Bookmark satu ayat: label singkat opsional; boleh dipasang di banyak ayat.
function MarkBox({ initial, placeholder, saveText, removeText, onSave, onRemove }: { initial?: { label: string }; placeholder: string; saveText: string; removeText: string; onSave: (label: string) => void; onRemove: () => void }) {
  const [v, setV] = useState(initial?.label ?? "");
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <input
        autoFocus
        value={v}
        maxLength={MARK_LABEL_MAX}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 border border-ink/60 bg-transparent px-2 py-1 text-sm placeholder:italic placeholder:text-umber/70 focus:outline-none focus:bg-brass/10"
      />
      <button type="submit" className="text-btn">
        {saveText}
      </button>
      {initial && (
        <button type="button" className="text-btn text-btn-danger" onClick={onRemove}>
          {removeText}
        </button>
      )}
    </form>
  );
}

function SurahView({ surah }: { surah: Surah }) {
  usePageTitle(`Qur’an: ${surah.name}`);
  const { lang } = useLang();
  const t = DICT[lang];
  const { hash } = useLocation();
  const progress = useQuranProgress();
  const extras = useQuranExtras();
  const audio = useQuranAudio();
  const doneCount = ayahsRead(progress, surah.n);
  const [text, setText] = useState<SurahText | null>(null);
  const [failed, setFailed] = useState(false);
  const [noteOpen, setNoteOpen] = useState<number | null>(null);
  const [tafsirOpen, setTafsirOpen] = useState<number | null>(null);
  const [markOpen, setMarkOpen] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  // terjemahan: bawaan mengikuti bahasa situs (ID → Indonesia, lainnya → Inggris); pembaca bisa mengubah
  const [override, setOverride] = useState<{ en: boolean; id: boolean } | null>(null);
  const show = override ?? { en: lang !== "id", id: lang === "id" };
  const { size, nums, autoMark } = extras.prefs;
  const playing = audio && audio.surah === surah.n ? audio : null;

  useEffect(() => {
    let live = true;
    fetch(asset(`/quran/${surah.n}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<SurahText>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => live && setText(d))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [surah.n]);

  // tautan #vN (dari Lanjutkan / bookmark / pencarian / juz): gulir ke ayat dan beri sorotan sesaat
  useEffect(() => {
    if (!text || !/^#v\d+$/.test(hash)) return;
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.classList.remove("tl-flash");
    void el.offsetWidth;
    el.classList.add("tl-flash");
  }, [text, hash]);

  // audio: ayat berbunyi → gulir mengikuti; opsi tandai dibaca otomatis; berhenti saat surat ditutup
  useEffect(() => {
    if (playing?.continuous) document.getElementById(`v${playing.ayah}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [playing?.ayah, playing?.continuous]);
  useEffect(() => {
    setOnAyahEnd((s, a) => {
      if (autoMark && s === surah.n && !isAyahRead(getProgress(), s, a)) markAyah(s, a);
    });
    return () => setOnAyahEnd(null);
  }, [autoMark, surah.n]);
  useEffect(() => () => stopAudio(), [surah.n]);

  const prev = getSurah(surah.n - 1);
  const next = getSurah(surah.n + 1);
  const toggle = (k: "en" | "id") => setOverride({ ...show, [k]: !show[k] });

  const copyAyah = useCallback(
    (i: number) => {
      if (!text) return;
      const tr = lang === "id" ? text.id[i] : text.en[i];
      const out = `${text.a[i]} ﴿${arNum(i + 1)}﴾\n${tr}\n— QS ${surah.name} ${surah.n}:${i + 1}`;
      void navigator.clipboard?.writeText(out).then(() => {
        setCopied(i);
        setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500);
      });
    },
    [text, lang, surah],
  );

  const act = "px-1.5 py-0.5 text-sm leading-none text-umber transition-colors hover:text-brass focus-visible:text-brass";

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">
          <Link to="/quran" className="no-underline hover:underline">
            ← <T k="quran.all" />
          </Link>
        </p>
        <p lang="ar" dir="rtl" className="font-arabic text-[clamp(2.75rem,12vw,4.5rem)] leading-[1.8] mt-2 text-ink">
          سُورَةُ {surah.ar}
        </p>
        <h1 className="type-surah-title font-display mt-1">
          {surah.n}. {surah.name}
        </h1>
        <p className="italic text-olive mt-1">
          {surah.meaning} · {surah.ayahs} <T k="quran.verses" /> · {surah.place === "Makkiyah" ? t["quran.meccan"] : t["quran.medinan"]} · {t["quran.juz"]} {juzOf(surah.n, 1)}
        </p>
        <div className="rule-double mt-5" />

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="kicker !mb-0">
            <T k="quran.tr" />
          </span>
          {(["en", "id"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={show[k]}
              onClick={() => toggle(k)}
              className={`border border-ink px-3 py-0.5 font-display font-bold tracking-wider transition-colors ${
                show[k] ? "bg-ink text-paper" : "hover:bg-brass/10"
              }`}
            >
              {k.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1" role="group" aria-label={t["quran.arSize"]}>
            <span className="kicker !mb-0">{t["quran.arSize"]}</span>
            {([0, 1, 2] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={size === v}
                onClick={() => setPrefs({ size: v })}
                lang="ar"
                className={`border border-ink/60 px-2 leading-7 font-arabic transition-colors ${size === v ? "bg-ink text-paper" : "hover:bg-brass/10"}`}
                style={{ fontSize: `${0.95 + v * 0.2}rem` }}
              >
                ا
              </button>
            ))}
          </span>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={nums} onChange={(e) => setPrefs({ nums: e.target.checked })} />
            {t["quran.nums"]}
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={autoMark} onChange={(e) => setPrefs({ autoMark: e.target.checked })} />
            {t["quran.autoMark"]}
          </label>
        </div>

        <div className="mt-3">
          <button type="button" className="text-btn" onClick={() => (playing?.continuous ? stopAudio() : playAyah(surah.n, 1, surah.ayahs, true))}>
            {playing?.continuous ? `■ ${t["quran.stopAudio"]}` : `▶ ${t["quran.playSurah"]}`}
          </button>
        </div>

        <div className="mt-5 max-w-sm mx-auto">
          <Bar value={doneCount} total={surah.ayahs} label={t["quran.versesRead"]} />
          <p className="mt-1 flex items-center justify-between gap-3 text-[0.7rem] uppercase tracking-[0.12em] text-umber tabular-nums">
            <span>
              {doneCount} / {surah.ayahs} {t["quran.versesRead"]}
            </span>
            <button
              type="button"
              onClick={() => {
                const done = doneCount !== surah.ayahs;
                setSurah(surah.n, done);
                if (done) setLast(surah.n, surah.ayahs);
              }}
              className="border border-ink/60 px-2 py-0.5 normal-case tracking-normal hover:bg-brass/10"
            >
              {doneCount === surah.ayahs ? t["quran.clearAll"] : t["quran.markAll"]}
            </button>
          </p>
        </div>
      </header>

      {surah.n !== 1 && surah.n !== 9 && (
        <p lang="ar" dir="rtl" className="font-arabic text-center text-3xl sm:text-4xl text-brass mb-8 leading-loose">
          {BASMALA}
        </p>
      )}

      {failed ? (
        <p className="text-center italic text-umber">
          <T k="quran.error" />
        </p>
      ) : !text ? (
        <p className="text-center italic text-umber">
          <T k="quran.loading" />
        </p>
      ) : (
        <ol className="max-w-3xl mx-auto">
          {text.a.map((ar, i) => {
            const a = i + 1;
            const juz = a > 1 || surah.n === 1 ? juzStartingAt(surah.n, a) : undefined;
            const note = extras.notes[noteKey(surah.n, a)];
            const active = playing?.ayah === a;
            return (
              <li key={i} id={`v${a}`} data-ayah className={`border-b border-fog py-4 scroll-mt-24 ${active ? "bg-brass/10" : ""}`}>
                {juz && juz > 1 && (
                  <p className="kicker text-center !mb-3 !-mt-1">
                    — {t["quran.juz"]} {juz} —
                  </p>
                )}
                <div className="flex items-start gap-3" dir="rtl" lang="ar">
                  <button
                    type="button"
                    aria-pressed={isAyahRead(progress, surah.n, a)}
                    aria-label={`${t["quran.markRead"]}: ${a}`}
                    title={t["quran.markRead"]}
                    onClick={() => markAyah(surah.n, a)}
                    className={`mt-3 grid size-6 shrink-0 place-items-center border text-xs transition-colors ${
                      isAyahRead(progress, surah.n, a) ? "border-brass bg-brass text-paper" : "border-ink/40 text-transparent hover:border-brass hover:text-brass/60"
                    }`}
                  >
                    ✓
                  </button>
                  <p className={`flex-1 font-arabic leading-[2.3] text-ink ${AR_SIZE[size]}`}>
                    {ar}
                    {nums && <span className="mx-2 text-brass whitespace-nowrap">﴿{arNum(a)}﴾</span>}
                  </p>
                </div>
                {show.en && (
                  <p lang="en" className="mt-2 leading-relaxed">
                    <span className="mr-1.5 font-display text-xs font-bold text-brass tabular-nums">{a}</span>
                    {text.en[i]}
                  </p>
                )}
                {show.id && (
                  <p lang="id" className={`${show.en ? "mt-1.5 italic text-olive" : "mt-2"} leading-relaxed`}>
                    <span className="mr-1.5 font-display text-xs font-bold text-brass tabular-nums">{a}</span>
                    {text.id[i]}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-1 text-umber">
                  <button type="button" className={act} aria-pressed={active && playing?.playing} aria-label={`${active && playing?.playing ? t["quran.pause"] : t["quran.play"]}: ${a}`} title={active && playing?.playing ? t["quran.pause"] : t["quran.play"]} onClick={() => playAyah(surah.n, a, surah.ayahs)}>
                    {active && playing?.playing ? "❚❚" : "▶"}
                  </button>
                  <button type="button" className={`${act} ${isFavorite(extras, surah.n, a) ? "!text-brass" : ""}`} aria-pressed={isFavorite(extras, surah.n, a)} aria-label={`${t["quran.favorite"]}: ${a}`} title={t["quran.favorite"]} onClick={() => toggleFavorite(surah.n, a)}>
                    {isFavorite(extras, surah.n, a) ? "★" : "☆"}
                  </button>
                  <button type="button" className={`${act} ${getMark(extras, surah.n, a) ? "!text-brass" : ""}`} aria-pressed={!!getMark(extras, surah.n, a)} aria-expanded={markOpen === a} aria-label={`${t["quran.bookmark"]}: ${a}`} title={t["quran.bookmark"]} onClick={() => setMarkOpen(markOpen === a ? null : a)}>
                    🔖
                  </button>
                  <button type="button" className={`${act} ${note ? "!text-brass" : ""}`} aria-expanded={noteOpen === a} aria-label={`${t["quran.note"]}: ${a}`} title={t["quran.note"]} onClick={() => setNoteOpen(noteOpen === a ? null : a)}>
                    ✎
                  </button>
                  <button type="button" className={`${act} ${tafsirOpen === a ? "!text-brass" : ""}`} aria-expanded={tafsirOpen === a} aria-label={`${t["quran.tafsir"]}: ${a}`} title={t["quran.tafsir"]} onClick={() => setTafsirOpen(tafsirOpen === a ? null : a)}>
                    📖
                  </button>
                  <button type="button" className={act} aria-label={`${t["quran.copy"]}: ${a}`} title={t["quran.copy"]} onClick={() => copyAyah(i)}>
                    {copied === i ? <span className="text-xs">{t["quran.copied"]}</span> : "⧉"}
                  </button>
                </div>
                {markOpen === a && (
                  <MarkBox
                    initial={getMark(extras, surah.n, a)}
                    placeholder={t["quran.markLabel"]}
                    saveText={t["quran.markSave"]}
                    removeText={t["quran.markRemove"]}
                    onSave={(label) => {
                      setMark(surah.n, a, label);
                      setMarkOpen(null);
                    }}
                    onRemove={() => {
                      removeMark(surah.n, a);
                      setMarkOpen(null);
                    }}
                  />
                )}
                {tafsirOpen === a && <TafsirPanel n={surah.n} a={a} />}
                {noteOpen === a ? (
                  <NoteBox n={surah.n} a={a} initial={note?.t ?? ""} placeholder={t["quran.notePh"]} />
                ) : (
                  note && <p className="mt-2 whitespace-pre-wrap border-l-2 border-brass/60 pl-3 text-sm italic leading-relaxed text-olive">{note.t}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <nav className="mt-10 flex items-center justify-between gap-4 text-sm">
        {prev ? (
          <Link to={`/quran/${prev.n}`} className="no-underline hover:underline">
            ← <T k="quran.prev" />: <span className="font-display font-bold">{prev.name}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/quran/${next.n}`} className="no-underline hover:underline text-right">
            <T k="quran.next" />: <span className="font-display font-bold">{next.name}</span> →
          </Link>
        ) : (
          <span />
        )}
      </nav>

      <p className="mt-8 text-xs italic text-umber leading-relaxed max-w-2xl mx-auto text-center">
        <T k="quran.source" /> <span>{t["quran.audioNote"]}</span>
      </p>

      {playing && (
        <div role="region" aria-label={t["quran.nowPlaying"]} className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 border border-ink bg-paper px-4 py-2 text-sm shadow-[3px_3px_0_var(--color-fog)]">
          <span className="font-display font-bold">
            {surah.name} {surah.n}:{playing.ayah}
          </span>
          <button type="button" className="text-btn" onClick={togglePause}>
            {playing.playing ? `❚❚ ${t["quran.pause"]}` : `▶ ${t["quran.play"]}`}
          </button>
          <button type="button" className="text-btn" onClick={() => stopAudio()}>
            ■ {t["quran.stopAudio"]}
          </button>
        </div>
      )}
    </article>
  );
}
