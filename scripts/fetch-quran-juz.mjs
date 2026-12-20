// Ambil batas 30 juz (surat:ayat awal) dari api.alquran.cloud → content/quran-juz.json  (jalankan: node scripts/fetch-quran-juz.mjs)
import { writeFileSync } from "node:fs";
const out = [];
for (let j = 1; j <= 30; j++) {
  const r = await fetch(`https://api.alquran.cloud/v1/juz/${j}/quran-uthmani`);
  const a = (await r.json()).data.ayahs[0];
  out.push({ j, s: a.surah.number, a: a.numberInSurah });
}
writeFileSync(new URL("../content/quran-juz.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(out.map((x) => `${x.j}=${x.s}:${x.a}`).join(" "));
