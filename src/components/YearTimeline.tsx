import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { Timeline } from "@/components/Timeline";
import { CalendarKey, TimelineCalendar } from "@/components/TimelineCalendar";
import { MarginPaper } from "@/components/MarginPaper";
import { useCardsHidden } from "@/lib/display-settings";
import { L } from "@/components/i18n/LangProvider";
import type { DictKey } from "@/lib/i18n";
import { KINDS, PHASES, isPlanning, phaseFor, type KindId } from "@/lib/timeline-levels";
import type { TimelineYear } from "@/lib/types";

// Timeline horizontal interaktif: satu titik per tahun di sepanjang garis.
// Sebelum di-hover semua titik kecil dan berjarak sama. Saat kursor berada di atas garis, titik TERDEKAT
// dengan kursor menjadi pusat (permintaan user, 9 Des 2026; menggantikan efek fisheye): pusat membesar +70% dan
// MELOMPAT ke atas (tetap melayang selama di-hover), tetangga ±1 +20%, ±2 +10% (`GROW`). GARIS ikut melengkung naik
// (tonjolan halus, SVG `linePath`): ±1 & ±2 ikut terangkat sedikit (`LIFT`) supaya tetap menempel di garis. Bila titik yang membesar
// terlalu rapat, jaraknya dilebarkan secukupnya; kelebihannya diambil merata dari celah titik lain di sisi itu,
// sehingga ujung garis tetap di tempat dan tidak ada yang bertumpuk. Pusat berpindah langsung ke titik terdekat,
// semua perubahan dianimasikan 150 ms (kelas `duration-150`). Keyboard (fokus Tab / panah) = pusat di tahun terpilih.
// Klik titik = tampilkan catatan tahun itu.

const DOT = 7; // diameter titik normal (px). Harus < jarak antar titik (≥ 11px di layar tersempit).
const GROW = [1.7, 1.2, 1.1]; // skala menurut jarak ke pusat: 0 = pusat (+70%), 1 = ±1 (+20%), 2 = ±2 (+10%)
const LIFT = [9, 4, 1.5]; // tinggi angkat (px) menurut jarak ke pusat: pusat melompat, ±1 & ±2 ikut naik bersama lengkung garis
const GAP = 2.5; // ruang kosong minimum antartepi titik (px)
// Lompatan sedikit melewati sasaran lalu mengendap → terasa seperti meloncat.
const HOP_EASE = "cubic-bezier(.34,1.8,.64,1)";

const scaleAt = (i: number, c: number | null) => (c == null ? 1 : (GROW[Math.abs(i - c)] ?? 1));
const liftAt = (i: number, c: number | null) => (c == null ? 0 : (LIFT[Math.abs(i - c)] ?? 0));

/** Garis melalui semua titik (kurva Catmull-Rom → kubik). Jumlah perintah SELALU n−1 "C" supaya `d` bisa dianimasikan CSS. */
function linePath(xs: number[], ys: number[]) {
  const pt = (i: number) => [xs[Math.max(0, Math.min(xs.length - 1, i))], ys[Math.max(0, Math.min(ys.length - 1, i))]];
  let d = `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`;
  for (let i = 0; i < xs.length - 1; i++) {
    const [x0, y0] = pt(i - 1), [x1, y1] = pt(i), [x2, y2] = pt(i + 1), [x3, y3] = pt(i + 2);
    const c1 = [x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6];
    const c2 = [x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6];
    d += `C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)}`;
  }
  return d;
}

/** Posisi titik (0..1) saat titik `c` menjadi pusat. `w` = lebar garis (px). */
function layout(n: number, c: number | null, w: number): number[] {
  const base = Array.from({ length: n }, (_, i) => i / (n - 1));
  if (c == null || w <= 0 || n < 2) return base;
  const S = w / (n - 1); // jarak normal antar titik (px)
  const size = (i: number) => DOT * scaleAt(i, c);
  // celah k = jarak titik k → k+1 (px), dilebarkan bila dua titik membesar terlalu rapat
  const gaps = Array.from({ length: n - 1 }, (_, k) => Math.max(S, (size(k) + size(k + 1)) / 2 + GAP));
  // kelebihan tiap sisi diambil merata dari celah titik normal di sisi itu → ujung garis tidak bergeser
  const settle = (ks: number[]) => {
    const extra = ks.reduce((sum, k) => sum + gaps[k] - S, 0);
    const plain = ks.filter((k) => gaps[k] === S);
    if (extra > 0 && plain.length) plain.forEach((k) => (gaps[k] -= extra / plain.length));
  };
  settle(Array.from({ length: c }, (_, k) => k)); // kiri: celah 0..c-1
  settle(Array.from({ length: n - 1 - c }, (_, k) => c + k)); // kanan: celah c..n-2
  const px = new Array<number>(n);
  px[c] = c * S; // titik pusat tetap di tempatnya
  for (let i = c + 1; i < n; i++) px[i] = px[i - 1] + gaps[i - 1];
  for (let i = c - 1; i >= 0; i--) px[i] = px[i + 1] - gaps[i];
  return px.map((p) => p / w);
}

type Props = {
  start: number;
  end: number;
  years: TimelineYear[];
  /** Isi pojok kanan di atas catatan tahun terpilih (mode admin: tombol tambah pencapaian). */
  addSlot?: (year: number) => ReactNode;
  onView?: (year: number, index: number) => void;
  /** Mode admin: ikon pena di kanan tag → edit/hapus. */
  onEdit?: (year: number, index: number) => void;
  /** Mode admin: tombol "Tandai terlaksana" di kartu Planning → jadi Volitional Event. */
  onFulfill?: (year: number, index: number) => void;
  /** Tahun lahir → diberi bendera. */
  birthYear?: number;
  /** Tahun dengan pencapaian sebanyak ini atau lebih → titiknya jadi bintang kuning. */
  starMin: number;
};

const FLAG_H = 22; // tinggi bendera di atas garis (px)

// Tahun sekarang: saat prerender = null (tanpa bendera checkpoint), di browser = tahun dari jam pengunjung.
const noSubscribe = () => () => {};
const currentYear = () => new Date().getFullYear();
const noYearOnServer = () => null;

export function YearTimeline({ start, end, years, birthYear, starMin, addSlot, onView, onEdit, onFulfill }: Props) {
  const { lang } = useLang();
  const cardsHidden = useCardsHidden(); // sakelar "Hide papers" (masthead / Settings → Display)
  const all = useMemo(() => Array.from({ length: end - start + 1 }, (_, i) => start + i), [start, end]);
  const n = all.length;
  const byYear = useMemo(() => new Map(years.map((y) => [y.year, y])), [years]);
  // titik & bintang di garis hanya menghitung catatan yang SUDAH dijalani; rencana punya penanda sendiri (cincin kosong)
  const count = (y: number) => byYear.get(y)?.entries.filter((e) => !isPlanning(e)).length ?? 0;
  const has = (y: number) => count(y) > 0;
  const hasPlan = (y: number) => byYear.get(y)?.entries.some(isPlanning) ?? false;

  // Tahun sekarang dibaca di browser setelah halaman tampil (bukan saat build/prerender),
  // supaya bendera checkpoint selalu di tahun yang benar dan hydration tetap cocok.
  const thisYear = useSyncExternalStore(noSubscribe, currentYear, noYearOnServer);
  const flagOf = (y: number) => (y === birthYear ? "birth" : y === thisYear ? "now" : null);

  // Awalnya terpilih: tahun terakhir yang punya catatan (atau tahun pertama).
  const initial = [...all].reverse().find((y) => has(y)) ?? start;
  const [selected, setSelected] = useState(initial);
  const [hover, setHover] = useState<number | null>(null); // indeks titik terdekat dengan kursor
  const [keyboard, setKeyboard] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const [track, setTrack] = useState({ w: 0, h: 0 }); // ukuran area garis (px) → jarak antar titik & lengkung garis
  const trackW = track.w;

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTrack({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedIdx = all.indexOf(selected);
  const center = hover ?? (keyboard ? selectedIdx : null);
  const labelIdx = center;

  // Posisi tiap titik (0..1) dan diameternya (px).
  const pos = useMemo(() => layout(n, center, trackW), [n, center, trackW]);
  const sizes = all.map((_, i) => DOT * scaleAt(i, center));
  const lifts = all.map((_, i) => liftAt(i, center));
  // garis = bekas border-t-2 di top-1/2 → sumbunya 1px di bawah tengah titik
  const line = track.w > 0 ? linePath(pos.map((p) => p * track.w), lifts.map((l) => track.h / 2 + 1 - l)) : null;

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return; // di layar sentuh: geser untuk scroll, ketuk untuk memilih
    const rect = trackRef.current!.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHover(Math.round(t * (n - 1))); // pusat = titik terdekat (bilangan bulat → render hanya saat pusat berganti)
  }

  function select(i: number, focus = false) {
    const idx = Math.min(n - 1, Math.max(0, i));
    setSelected(all[idx]);
    if (focus) dotRefs.current[idx]?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    select(selectedIdx + step, true);
  }

  const record = byYear.get(selected);

  // ── Kalender navigasi (TimelineCalendar): tahun = state `selected` di atas (tanpa state tahun ganda). Bulan/tanggal terpilih disimpan
  // bersama tahunnya → ganti tahun otomatis mengosongkannya (turunan saat render, tanpa efek). Dua arah: klik bulan/tanggal → gulir catatan;
  // gulir catatan (IntersectionObserver pada judul bulan) → bulan aktif kalender.
  const notesRef = useRef<HTMLDivElement>(null);
  const lock = useRef(0); // sampai kapan pengamat gulir diabaikan (selama gulir otomatis akibat klik kalender)
  const [cal, setCal] = useState<{ year: number; month: number | null; day: string | null }>({ year: selected, month: null, day: null });
  const firstMonth = useMemo(() => {
    const ms = (record?.entries ?? []).filter((e) => e.date).map((e) => Number(e.date!.slice(5, 7)));
    return ms.length ? Math.min(...ms) : 1;
  }, [record]);
  const calMonth = (cal.year === selected ? cal.month : null) ?? firstMonth;
  const calDay = cal.year === selected ? cal.day : null;

  function flash(el: Element) {
    el.classList.remove("tl-flash");
    void (el as HTMLElement).offsetWidth; // mulai ulang animasi
    el.classList.add("tl-flash");
    window.setTimeout(() => el.classList.remove("tl-flash"), 1900);
  }
  // Ganti bulan di kalender = berpindah tab bulan (TIDAK menggulir — permintaan user, menggulir terasa mengganggu);
  // judul bulan itu di daftar catatan disorot (.tl-flash) supaya klik bulan & tanggal terasa sama arahnya.
  function jumpToMonth(m: number) {
    setCal({ year: selected, month: m, day: null });
    const el = notesRef.current?.querySelector(`[data-tl-month="${m}"]`);
    if (el) flash(el);
  }
  // Klik tanggal: menggulir ke catatannya HANYA bila tanggal itu bertanda (punya catatan); tanggal kosong cukup dipilih.
  function jumpToDay(iso: string) {
    setCal({ year: selected, month: Number(iso.slice(5, 7)), day: iso });
    const el = notesRef.current?.querySelector(`[data-tl-date="${iso}"]`);
    if (!el) return;
    lock.current = Date.now() + 1100;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    flash(el);
  }

  useEffect(() => {
    const root = notesRef.current;
    const heads = root?.querySelectorAll("[data-tl-month]");
    if (!root || !heads || heads.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lock.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!hit) return;
        const m = Number((hit.target as HTMLElement).dataset.tlMonth);
        setCal((c) => (c.year === selected && c.month === m ? c : { year: selected, month: m, day: null }));
      },
      { rootMargin: "-70px 0px -70% 0px" },
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [selected, record]);

  // Tahun kosong (tanpa catatan & tanpa rencana) → tampilan ringkas + lompatan ke tahun bercatatan terdekat.
  const filled = (y: number) => has(y) || hasPlan(y);
  const empty = !filled(selected);
  const prevFilled = [...all].reverse().find((y) => y < selected && filled(y)) ?? null;
  const nextFilled = all.find((y) => y > selected && filled(y)) ?? null;
  // Bagian yang tak relevan disembunyikan: "Lived" di tahun mendatang yang kosong, "Planning" di tahun lalu tanpa rencana.
  // thisYear = null saat prerender → keduanya tampil (hidrasi aman, lalu menyesuaikan di browser).
  const showLived = has(selected) || thisYear == null || selected <= thisYear;
  const showPlan = hasPlan(selected) || thisYear == null || selected >= thisYear;

  // TAHUN terpilih: besar di tengah, diapit ‹ ›. Penggeser tahun UTAMA ada di kepala kertas "Timeline Calendar" (permintaan user);
  // di kolom utama hanya tampil bila kertas itu tidak terbuka penuh: layar < 106rem (kertas = tab) atau saat "Hide papers" aktif.
  const yearHead = (
    <header className={`text-center ${cardsHidden ? "" : "min-[106rem]:hidden"}`}>
      <div className="flex items-center justify-center gap-5 sm:gap-10">
        <YearStep dir={-1} disabled={selectedIdx <= 0} onStep={(d) => select(selectedIdx + d)} />
        <h3 className="type-year min-w-[4.5ch] font-display tabular-nums">{selected}</h3>
        <YearStep dir={1} disabled={selectedIdx >= n - 1} onStep={(d) => select(selectedIdx + d)} />
      </div>
      <div className="rule-double mt-3 mx-auto max-w-xs" />
    </header>
  );

  return (
    <div>
      {/* judul bagian + subjudul (petunjuk) di atas legenda & garis tahun */}
      <h2 className="type-section text-center font-display"><T k="timeline.section" /></h2>
      <p className="text-center text-xs italic text-umber mt-1 mb-3"><T k="timeline.hint" /></p>

      {/* SATU legenda gabungan (garis tahun + kalender), terlipat: "Cara membaca ▾" */}
      <TimelineKey />

      <div className="overflow-x-auto overflow-y-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="min-w-[760px] px-6">
          <div
            ref={trackRef}
            role="listbox"
            aria-label="Timeline"
            aria-orientation="horizontal"
            className="relative h-36 select-none"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKeyDown}
          >
            {/* Garis horizontal: lurus saat diam, melengkung naik mengikuti titik yang melompat. Sebelum ukuran terbaca (prerender) = garis CSS. */}
            {line == null ? (
              <div aria-hidden className="absolute left-0 right-0 top-1/2 border-t-2 border-ink" />
            ) : (
              <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={track.w} height={track.h}>
                <path
                  d={line} // cadangan untuk browser tanpa properti CSS `d` (Safari): garis tetap tampil, hanya tanpa animasi
                  fill="none"
                  stroke="var(--color-ink)"
                  strokeWidth={2}
                  style={{ d: `path("${line}")`, transition: `d 150ms ${HOP_EASE}` } as CSSProperties}
                />
              </svg>
            )}

            {/* Bendera: tahun lahir & tahun sekarang (checkpoint). Tiangnya berdiri di titik. */}
            {all.map((year, i) => {
              const flag = flagOf(year);
              if (!flag) return null;
              return (
                <span
                  key={`flag-${year}`}
                  aria-hidden
                  className="pointer-events-none absolute bottom-1/2 transition-[left,transform] duration-150"
                  style={{ left: `${pos[i] * 100}%`, transform: `translate(-1px, ${-lifts[i]}px)`, transitionTimingFunction: HOP_EASE }}
                >
                  {flag === "birth" ? <BirthFlag height={FLAG_H} /> : <CheckpointFlag height={FLAG_H} />}
                </span>
              );
            })}

            {all.map((year, i) => {
              const size = sizes[i];
              const hop = { transform: `translateY(${-lifts[i]}px)`, transitionTimingFunction: HOP_EASE };
              const isSel = year === selected;
              const star = count(year) >= starMin;
              const color = has(year) ? "bg-brass border-ink" : hasPlan(year) ? "bg-paper border-brass" : "bg-fog border-umber/50";
              const flag = flagOf(year);
              const label = [
                String(year),
                flag === "birth" ? "birth" : flag === "now" ? "now" : null,
                star ? "★" : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <button
                  key={year}
                  ref={(el) => {
                    dotRefs.current[i] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  aria-label={label}
                  tabIndex={isSel ? 0 : -1}
                  onClick={() => select(i)}
                  onFocus={(e) => setKeyboard(e.currentTarget.matches(":focus-visible"))}
                  onBlur={() => setKeyboard(false)}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-3 flex items-center justify-center outline-none transition-[left] duration-150"
                  style={{ left: `${pos[i] * 100}%`, zIndex: Math.round(size), transitionTimingFunction: HOP_EASE }}
                >
                  {star ? (
                    // Tahun dengan banyak pencapaian: bintang kuning (sedikit lebih besar dari titik
                    // karena bentuk bintang terlihat lebih kecil daripada lingkaran berdiameter sama).
                    <span
                      aria-hidden
                      className={`block shrink-0 transition-[width,height,transform] duration-150 ${
                        isSel ? "drop-shadow-[0_0_1.5px_var(--color-ink)]" : ""
                      }`}
                      style={{ width: size * 1.35, height: size * 1.35, ...hop }}
                    >
                      <StarIcon size="100%" />
                    </span>
                  ) : (
                    <span
                      aria-hidden
                      className={`block shrink-0 rounded-full border transition-[width,height,transform] duration-150 ${color} ${
                        isSel ? "ring-1 ring-ink ring-offset-1 ring-offset-paper" : ""
                      }`}
                      style={{ width: size, height: size, ...hop }}
                    />
                  )}
                </button>
              );
            })}

            {/* Angka tahun di atas titik yang di-hover (atau yang difokus lewat keyboard) */}
            {labelIdx != null && (
              <span
                aria-hidden
                className="pointer-events-none absolute -translate-x-1/2 font-display font-black text-lg text-brass leading-none"
                style={{
                  left: `${pos[labelIdx] * 100}%`,
                  // Di atas titik yang melompat; di tahun yang berbendera, angka tahun naik di atas benderanya.
                  bottom: `calc(50% + ${Math.max(sizes[labelIdx] * 0.75 + lifts[labelIdx], (flagOf(all[labelIdx]) ? FLAG_H : 0) + lifts[labelIdx]) + 8}px)`,
                }}
              >
                {all[labelIdx]}
              </span>
            )}

            {/* Penanda dekade di bawah garis, untuk orientasi. Disembunyikan selama hover
                karena posisi titik sedang bergeser. */}
            {all.map((year, i) =>
              year % 10 === 0 || i === 0 || i === n - 1 ? (
                <span
                  key={`tick-${year}`}
                  aria-hidden
                  className={`pointer-events-none absolute top-[calc(50%+18px)] -translate-x-1/2 text-[0.65rem] tracking-[0.15em] transition-opacity duration-150 ${
                    year === selected ? "text-ink font-bold" : "text-umber"
                  } ${center == null ? "opacity-100" : "opacity-0"}`}
                  style={{ left: `${(i / (n - 1)) * 100}%` }}
                >
                  {year}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>

      {/* KALENDER = kertas melayang di margin kanan (seperti widget halaman depan); tidak untuk tahun kosong */}
      {/* tampil juga di tahun kosong, karena penggeser tahun ada di kepalanya */}
      {!cardsHidden && (
        <MarginPaper
          side="right"
          tab={<T k="tl.calTab" />}
          kicker={<T k="tl.cal" />}
          title={
            <span className="flex items-center justify-center gap-4">
              <YearStep small dir={-1} disabled={selectedIdx <= 0} onStep={(d) => select(selectedIdx + d)} />
              <span className="min-w-[4.5ch] tabular-nums">{selected}</span>
              <YearStep small dir={1} disabled={selectedIdx >= n - 1} onStep={(d) => select(selectedIdx + d)} />
            </span>
          }
        >
          <TimelineCalendar compact year={selected} entries={record?.entries ?? []} month={calMonth} day={calDay} onMonth={jumpToMonth} onDay={jumpToDay} />
        </MarginPaper>
      )}

      {/* Catatan tahun yang dipilih */}
      <div ref={notesRef} className="rule-thin mt-2 pt-8">
        {/* pojok kanan: "+ Tambah pencapaian" (mode admin saja, diisi TimelinePage) */}
        {addSlot && <div className="mb-4">{addSlot(selected)}</div>}

        {empty ? (
          // TAHUN KOSONG: cukup tahun + satu baris keterangan + lompatan ke tahun bercatatan terdekat (tanpa kalender kosong)
          <div className="text-center">
            {yearHead}
            <p className="mt-6 italic text-umber"><T k="timeline.noyear" /></p>
            <div className="mt-3 flex items-center justify-center gap-8">
              {prevFilled != null && (
                <button type="button" className="text-btn" title={DICT[lang]["tl.prevFilled"]} onClick={() => select(all.indexOf(prevFilled))}>
                  <span aria-hidden>↤</span> {prevFilled}
                </button>
              )}
              {nextFilled != null && (
                <button type="button" className="text-btn" title={DICT[lang]["tl.nextFilled"]} onClick={() => select(all.indexOf(nextFilled))}>
                  {nextFilled} <span aria-hidden>↦</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            {yearHead}
            {record && <PhaseBanner year={selected} entries={record.entries} />}
            {/* KALENDER: md+ = kertas melayang di margin kanan (MarginPaper, di bawah); di dalam kolom hanya di layar < md
                atau saat "Hide papers" aktif (fitur navigasi tidak boleh hilang) */}
            <div className={cardsHidden ? "" : "md:hidden"}>
              <TimelineCalendar year={selected} entries={record?.entries ?? []} month={calMonth} day={calDay} onMonth={jumpToMonth} onDay={jumpToDay} />
            </div>

            <div>
              <Divider className={`my-10 ${cardsHidden ? "" : "min-[106rem]:hidden"}`} />

              {/* ATAS: yang sudah dijalani (Canon Event · Volitional Event · Achievement) — disembunyikan di tahun mendatang yang belum berisi */}
              {showLived && (
                <>
                  <PartHead title="tl.lived" tagline="tl.past" kinds={["canon", "volitional", "achievement"]} />
                  {has(selected) && record ? (
                    <Timeline years={[record]} only="lived" showYear={false} onView={onView} onEdit={onEdit} />
                  ) : (
                    <p className="text-center italic text-umber"><T k="timeline.noyear" /></p>
                  )}
                </>
              )}

              {/* PEMBATAS masa kini: dari masa lalu menuju masa depan */}
              {showLived && showPlan && <Divider className="my-14" />}

              {/* BAWAH: yang akan datang (Planning) — disembunyikan di tahun yang sudah lewat bila tak ada rencana */}
              {showPlan && (
                <>
                  <PartHead title="tl.future" tagline="tl.futureLine" kinds={["planning"]} />
                  {hasPlan(selected) && record ? (
                    <Timeline years={[record]} only="planning" showYear={false} onView={onView} onEdit={onEdit} onFulfill={onFulfill} />
                  ) : (
                    <p className="text-center italic text-umber"><T k="tl.noplans" /></p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


/** Tombol ‹ / › di samping tahun: klik = 1 tahun; TAHAN = berjalan cepat (setelah jeda singkat, 1 tahun tiap ±90 ms). */
function YearStep({ dir, disabled, onStep, small = false }: { dir: 1 | -1; disabled: boolean; onStep: (d: 1 | -1) => void; small?: boolean }) {
  const { lang } = useLang();
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  // satu-satunya langkah berulang memakai ref terbaru supaya tidak terjebak state lama
  const step = useRef(onStep);
  useEffect(() => {
    step.current = onStep;
  });
  useEffect(() => stop, []);
  const loop = () => {
    step.current(dir);
    timer.current = window.setTimeout(loop, 90);
  };
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={DICT[lang][dir < 0 ? "tl.prevYear" : "tl.nextYear"]}
      title={DICT[lang][dir < 0 ? "tl.prevYear" : "tl.nextYear"]}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        step.current(dir);
        stop();
        timer.current = window.setTimeout(loop, 380); // jeda sebelum mode cepat
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={(e) => {
        if (e.detail === 0 && !disabled) step.current(dir); // Enter / Spasi (keyboard); klik mouse sudah ditangani pointerdown
      }}
      className={`text-btn shrink-0 !p-1 font-display ${small ? "!text-2xl" : "!text-3xl"} !tracking-normal leading-none touch-manipulation select-none hover:!no-underline`}
    >
      <span aria-hidden>{dir < 0 ? "‹" : "›"}</span>
    </button>
  );
}

/** Pembatas elegan: garis gradasi brass yang menguat ke tengah + ornamen ◆ ❦ ◆ (+ keterangan kecil bila ada). */
function Divider({ className = "", caption }: { className?: string; caption?: DictKey }) {
  return (
    <div role="separator" className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="flex w-full items-center gap-4">
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent via-brass/50 to-brass" />
        <span aria-hidden className="flex items-center gap-2 text-brass">
          <span className="text-[0.5rem]">◆</span>
          <span className="font-display text-xl leading-none">❦</span>
          <span className="text-[0.5rem]">◆</span>
        </span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent via-brass/50 to-brass" />
      </div>
      {caption && <p className="text-[0.65rem] uppercase tracking-[0.3em] text-umber"><T k={caption} /></p>}
    </div>
  );
}

/** Legenda gabungan, terlipat ("Cara membaca ▾"): simbol garis tahun + marker kalender. <details> → tanpa state, aman untuk prerender. */
function TimelineKey() {
  return (
    <details className="group mx-auto mb-1 max-w-3xl text-center">
      <summary className="text-btn text-btn-muted mx-auto cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <T k="tl.key" />
        <span aria-hidden className="inline-block transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-2 space-y-2 border-y border-ink/15 py-3 text-xs text-umber">
        <p className="text-[0.6rem] uppercase tracking-[0.25em]"><T k="tl.key.line" /></p>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2.5 rounded-full border bg-brass border-ink" />
            <T k="timeline.legend.entry" />
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2.5 rounded-full border bg-paper border-brass" />
            <T k="timeline.legend.plan" />
          </li>
          <li className="flex items-center gap-1.5">
            <StarIcon size={13} />
            <T k="timeline.legend.star" />
          </li>
          <li className="flex items-center gap-1.5">
            <BirthFlag height={14} />
            <T k="timeline.legend.birth" />
          </li>
          <li className="flex items-center gap-1.5">
            <CheckpointFlag height={14} />
            <T k="timeline.legend.now" />
          </li>
        </ul>
        <p className="pt-1 text-[0.6rem] uppercase tracking-[0.25em]"><T k="tl.key.cal" /></p>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[0.7rem]">
          <CalendarKey />
        </ul>
        <p className="pt-1 text-[0.6rem] uppercase tracking-[0.25em]"><T k="tl.key.kinds" /></p>
        <ul className="mx-auto max-w-2xl space-y-1 text-left text-[0.75rem] leading-snug">
          {KINDS.map((k) => (
            <li key={k.id} className="flex items-baseline gap-2">
              <span className={`kind-tag shrink-0 text-[0.55rem] uppercase tracking-[0.14em] ${k.tag}`}><L v={k.name} /></span>
              <span><L v={k.definition} /></span>
            </li>
          ))}
        </ul>
        <p className="pt-1 text-[0.6rem] uppercase tracking-[0.25em]"><T k="tl.key.phases" /></p>
        <ul className="mx-auto max-w-2xl space-y-1 text-left text-[0.75rem] leading-snug">
          {PHASES.map((p) => (
            <li key={p.n}>
              <span className="font-bold text-olive">{p.n} · <L v={p.name} /></span>{" "}
              <span className="tabular-nums">({p.years[0]}–{p.years[1]})</span>
              {p.focus && <> — <L v={p.focus} /></>}
            </li>
          ))}
        </ul>
        <p className="mx-auto max-w-2xl pt-1 text-[0.7rem] italic"><T k="tl.key.hijri" /></p>
      </div>
    </details>
  );
}

/** FASE HIDUP tahun terpilih (Life Plan pemilik) dalam satu panel bergaris tipis: tiap fase satu baris — nama fase rata kanan di kolom kiri,
 *  rentang tahun · usia + fokus rata kiri di kolom kanan (layar sempit: bertumpuk). Tahun peralihan (mis. 2026) memuat dua baris. */
function PhaseBanner({ year, entries }: { year: number; entries: TimelineYear["entries"] }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const phases = [...new Set(entries.map((e) => phaseFor(e, year)).filter((p) => p != null))].sort((a, b) => a.n - b.n);
  if (!phases.length) return null;
  return (
    <dl className="mx-auto mt-6 mb-12 grid max-w-2xl grid-cols-1 gap-y-3 border-y border-ink/15 px-2 py-3 sm:grid-cols-[auto_1fr] sm:gap-x-6">
      {phases.map((p) => (
        <Fragment key={p.n}>
          <dt className="kicker whitespace-nowrap sm:pt-[0.2rem] sm:text-right">
            {t["tl.phase"].replace("{n}", String(p.n))} · <L v={p.name} />
          </dt>
          <dd className="-mt-2 sm:mt-0">
            <span className="text-xs tabular-nums text-umber">
              {p.years[0]}–{p.years[1]} · {t["tl.phase.ages"].replace("{a}", String(p.ages[0])).replace("{b}", String(p.ages[1]))}
            </span>
            {p.focus && (
              <p className="mt-0.5 text-sm italic leading-snug text-olive" title={t["tl.phase.focus"]}>
                <L v={p.focus} />
              </p>
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** Kepala satu bagian: judul + baris waktu (Past / Future) + keterangan tiap jenis catatan di bagian itu. */
function PartHead({ title, tagline, kinds }: { title: DictKey; tagline: DictKey; kinds: KindId[] }) {
  return (
    <div className="mb-8 text-center">
      <p className="kicker tracking-[0.3em]"><T k={title} /></p>
      <p className="mt-1 text-xs italic text-umber"><T k={tagline} /></p>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-olive">
        {kinds.map((id) => {
          const k = KINDS.find((x) => x.id === id)!;
          return (
            <li key={id} className="flex items-center gap-2">
              <span className={`kind-tag text-[0.6rem] ${k.tag}`}>
                <L v={k.name} />
              </span>
              <em><L v={k.tagline} /></em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- Ikon ----------

/** Bintang kuning untuk tahun dengan banyak pencapaian. */
function StarIcon({ size }: { size: number | string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="block">
      <path
        d="M12 1.8l3 6.9 7.5.7-5.7 5 1.7 7.4L12 17.9l-6.5 3.9 1.7-7.4-5.7-5 7.5-.7z"
        fill="var(--color-gold)"
        stroke="var(--color-ink)"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Bendera tahun lahir: panji brass berkibar di tiang. Tiang di x=1 (rata kiri). */
function BirthFlag({ height }: { height: number }) {
  return (
    <svg aria-hidden viewBox="0 0 16 22" height={height} width={(height * 16) / 22} className="block">
      <line x1="1" y1="0.5" x2="1" y2="22" stroke="var(--color-ink)" strokeWidth="1.5" />
      <path d="M1.75 1.5h12.5l-3.2 4 3.2 4H1.75z" fill="var(--color-brass)" stroke="var(--color-ink)" strokeWidth="0.9" />
    </svg>
  );
}

/** Bendera checkpoint (kotak-kotak) untuk tahun sekarang. Tiang di x=1 (rata kiri). */
function CheckpointFlag({ height }: { height: number }) {
  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      if ((r + c) % 2 === 0) cells.push(<rect key={`${r}-${c}`} x={1.75 + c * 3} y={1.5 + r * 2.7} width="3" height="2.7" />);
  return (
    <svg aria-hidden viewBox="0 0 16 22" height={height} width={(height * 16) / 22} className="block">
      <line x1="1" y1="0.5" x2="1" y2="22" stroke="var(--color-ink)" strokeWidth="1.5" />
      <rect x="1.75" y="1.5" width="12" height="8.1" fill="var(--color-paper)" />
      <g fill="var(--color-ink)">{cells}</g>
      <rect x="1.75" y="1.5" width="12" height="8.1" fill="none" stroke="var(--color-ink)" strokeWidth="0.9" />
    </svg>
  );
}