// Pertanyaan pemantik jurnal. Muncul HANYA kalau diminta (tombol + → Pertanyaan). Spesifik, tidak menggurui.
export const JOURNAL_PROMPTS: string[] = [
  "Hal kecil apa yang bikin hari ini terasa lebih ringan dari yang lo kira?",
  "Percakapan mana hari ini yang masih kepikiran, dan kenapa?",
  "Apa yang lo hindari beberapa hari terakhir? Apa yang sebenarnya bikin males?",
  "Kalau hari ini difoto satu frame, bakal kelihatan apa?",
  "Keputusan apa yang lagi lo tunda, dan apa yang lo tunggu?",
  "Apa yang lo pelajari minggu ini yang belum sempat dicatat?",
  "Siapa yang pengin lo kabarin tapi belum sempat? Apa yang mau lo bilang?",
  "Apa yang lagi bikin lo capek, selain kerjaan?",
  "Momen mana hari ini yang lo jalani setengah sadar?",
  "Kalau lo bisa ngubah satu hal dari pagi tadi, apa itu?",
  "Apa yang lo syukuri hari ini yang biasanya luput dari perhatian?",
  "Sesuatu yang lo percaya setahun lalu tapi sekarang udah beda?",
  "Apa yang lagi lo tunggu-tunggu?",
  "Ada hal yang pengin lo maafkan, dari diri sendiri atau orang lain?",
  "Apa yang bikin lo bangga baru-baru ini, sekecil apa pun?",
  "Kalau besok bebas tanpa jadwal, apa yang bakal lo lakukan pertama kali?",
  "Apa yang lagi lo pelajari tentang diri sendiri belakangan ini?",
  "Tempat mana yang paling bikin lo tenang minggu ini?",
  "Kebiasaan apa yang diam-diam menolong lo, dan yang mana yang diam-diam merugikan?",
  "Apa yang ingin lo ingat dari masa sekarang sepuluh tahun lagi?",
  "Siapa yang baru-baru ini baik ke lo, dan gimana rasanya?",
  "Apa yang masih belum lo pahami dari situasi yang lagi lo hadapi?",
  "Lagu, buku, atau kalimat apa yang nempel di kepala hari ini?",
  "Apa yang lo butuhkan sekarang tapi belum lo minta ke siapa pun?",
];

/** Pilih satu pertanyaan, hindari yang sama dengan `last`. */
export function randomPrompt(last?: string): string {
  const pool = JOURNAL_PROMPTS.filter((p) => p !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}
