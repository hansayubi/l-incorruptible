import { useId } from "react";

// Jam pasir SVG ringan untuk kertas Countdown (/timeline). `fraction` = sisa pasir di bulb atas (0–1); sisanya sudah mengalir ke bawah.
// Kaca = satu kontur; pasir dipotong clipPath kaca. Aliran + butir menetes = animasi CSS (.hg-grain, globals.css; mati saat reduced-motion).
// `fraction` null (prerender / sebelum jam terbaca) → pasir setengah tanpa aliran, supaya hidrasi sama persis.

const W = 120;
const H = 168;
const TOP = 20; // tepi atas kaca
const BOT = 148; // tepi bawah kaca
const NECK = 84; // y leher
// Kontur kaca (kiri → bawah → kanan → atas), setengah lebar di leher 4, di perut 38.
const GLASS = `M30 ${TOP} H90 C90 52 66 66 64 ${NECK} C66 ${NECK + 18} 90 ${BOT - 32} 90 ${BOT} H30 C30 ${BOT - 32} 54 ${NECK + 18} 56 ${NECK} C54 66 30 52 30 ${TOP} Z`;

export function HourglassGlyph({ fraction, label, className = "w-[min(8.2rem,58cqw)]" }: { fraction: number | null; label: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const f = fraction ?? 0.5;
  const live = fraction != null && fraction > 0.002 && fraction < 0.998;
  // bulb atas: tinggi isi ∝ f (±36 px dari leher ke atas); bulb bawah: ∝ 1 − f
  const topH = 58 * f;
  const topY = NECK - 4 - topH;
  const botH = 52 * (1 - f);
  const botY = BOT - botH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={`mx-auto block h-auto shrink-0 ${className}`}>
      <defs>
        <clipPath id={`${uid}-glass`}>
          <path d={GLASS} />
        </clipPath>
        <linearGradient id={`${uid}-sand`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c99a2e" />
          <stop offset="0.5" stopColor="#e2bd5a" />
          <stop offset="1" stopColor="#b98a24" />
        </linearGradient>
      </defs>

      {/* bingkai: tutup atas & bawah + dua tiang tipis */}
      <g fill="#775735" stroke="#1f1e18" strokeWidth="1">
        <rect x="22" y="9" width="76" height="9" rx="1.5" />
        <rect x="22" y="150" width="76" height="9" rx="1.5" />
      </g>
      <g stroke="#775735" strokeWidth="2" strokeLinecap="round">
        <path d={`M26 18 V150`} />
        <path d={`M94 18 V150`} />
      </g>

      {/* kaca */}
      <path d={GLASS} fill="#f5eedc" fillOpacity="0.55" />
      <g clipPath={`url(#${uid}-glass)`}>
        {/* pasir atas: permukaan melekuk ke tengah */}
        <path
          d={`M20 ${topY + 3} Q60 ${topY - 3} 100 ${topY + 3} V${NECK} H20 Z`}
          fill={`url(#${uid}-sand)`}
          style={{ transition: "d 1s linear" }}
        />
        {/* pasir bawah: menumpuk membukit di tengah */}
        <path
          d={`M20 ${botY + 6} Q60 ${botY - 7} 100 ${botY + 6} V${BOT} H20 Z`}
          fill={`url(#${uid}-sand)`}
          style={{ transition: "d 1s linear" }}
        />
        {/* aliran & butir menetes */}
        {live && (
          <g>
            <rect x="59.2" y={NECK - 6} width="1.6" height={Math.max(2, botY - NECK + 8)} fill="#d9b04a" />
            <circle className="hg-grain" cx="60" cy={NECK + 2} r="1" fill="#e2bd5a" />
            <circle className="hg-grain" cx="60" cy={NECK + 2} r="0.9" fill="#c99a2e" style={{ animationDelay: "0.45s" }} />
          </g>
        )}
      </g>
      <path d={GLASS} fill="none" stroke="#1f1e18" strokeWidth="1.4" strokeLinejoin="round" />
      {/* kilau kaca */}
      <path d={`M37 ${TOP + 6} C38 40 52 58 55 ${NECK - 10}`} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
