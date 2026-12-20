# Finance & Monetea

> Arsip catatan proyek, dipindah dari CLAUDE.md (9 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Finance (halaman depan) & aplikasi Monetea — halaman /finance SUDAH DIHAPUS (8 Des 2026, permintaan user)
- Halaman `/finance` & `/finance/guide`, seluruh kodenya (finance*.ts, components/finance, FinanceStats, server finance-clean/export,
  API `/api/admin/finance*`, kamus `fin.*`, `npm run test:finance`, devDependency exceljs) DAN datanya (`private/finance*.json`) sudah dihapus.
  Keuangan pribadi kini dicatat di aplikasi desktop **Monetea** (di luar proyek ini). JANGAN membuat ulang halaman keuangan tanpa diminta.
- Halaman depan: Section "Finance"/"Keuangan" (kicker "The Ledger", judul h2 `type-section` + rule-thick, selebar halaman, di bawah blok
  Work Experience) TETAP ada sebagai placeholder: semua pengunjung (termasuk mode admin) melihat `home.finance.soon` ("menyusul"), tanpa tautan.
- Kartu "The Ledger" di /gamma (private/gamma.json, `"launch": "monetea"`) = TOMBOL yang membuka Monetea: `GammaItemCard` (prop item `launch`)
  → `adminApi.launchApp(name)` → `POST /api/admin/launch` → `server/launch.ts` (`assertAdmin`; nama → shortcut di daftar `APPS`,
  Monetea = `C:\ProgramData\Microsoft\Windows\Start Menu\Programs\Monetea.lnk`, dibuka lewat `explorer.exe`). Klien hanya mengirim NAMA,
  jalur tidak pernah dari request. Aplikasi baru = entri `APPS` + `"launch"` di item Gamma. Hanya jalan di laptop (dev server).
- Dasbor Inkubasi AYUBI Group (`/ayubi-group`, admin) tidak mengelola keuangan usaha: ia hanya punya tombol "Buka Monetea" (`adminApi.launchApp("monetea")`, mekanisme di atas). Keuangan usaha tetap dicatat di Monetea.
