# DRAFT — The Editor's Study sebagai desktop Windows

> Status: **rencana, belum dikerjakan.** Ditunda atas permintaan user (9 Des 2026).
> Baca juga catatan "The Editor's Study" dan "Aplikasi desktop" di CLAUDE.md sebelum mulai.

## Gagasan
Ruangan 3D `/study` **menggantikan tampilan desktop Windows** itu sendiri, jadi bukan sekadar wallpaper.
Setelah booting dan login, yang tampil hanyalah ruangan 3D. Setiap interaksi dengan benda di ruangan
memunculkan fitur Windows: aplikasi, folder, Pengaturan, daya, dan lainnya.

## Pilihan yang dipertimbangkan
| Pilihan | Ringkas | Status |
|---|---|---|
| **A. Ganti shell** | explorer.exe tidak dijalankan; aplikasi L'Incorruptible menjadi shell akun user | **Dipilih user** (arah yang diinginkan) |
| B. Lapisan desktop | Lively Wallpaper + ikon disembunyikan + taskbar auto-hide; Windows tetap utuh | Alternatif lebih aman |
| C. Startup biasa | shortcut .exe di `shell:startup`, buka /study layar penuh | Paling sederhana, tetap berupa jendela |

Catatan: layar kunci dan layar login Windows **tidak bisa** diganti tampilan 3D, apa pun pilihannya.

## Rencana teknis (pilihan A)
1. **Shell per akun.** Registry `HKCU\Software\Microsoft\Windows NT\CurrentVersion\Winlogon` → nilai `Shell`
   = path `L'Incorruptible.exe --shell`. Berlaku hanya untuk akun user, Windows 11 Pro mendukung.
   Batal = hapus nilai itu. Shell Launcher resmi hanya ada di Enterprise/Education, jadi tidak dipakai.
2. **Mode `--shell` di `electron/main.cjs`:**
   - jendela tanpa bingkai, layar penuh, langsung `/study`;
   - jalankan server dev seperti biasa, dengan splash.
3. **Jembatan aksi Windows.** IPC dari halaman ke proses utama Electron (preload, `contextIsolation` tetap aktif).
   - Proses utama memakai `shell.openPath`/`openExternal`/`spawn` untuk:
     - membuka aplikasi dan folder;
     - membuka URI `ms-settings:*` dan `ms-clock:`;
     - menjalankan `shutdown /s /r /h`, sign out, dan Task Manager.
   - **Daftar aksi DIKUNCI di proses utama.** Halaman hanya mengirim ID aksi, tidak pernah perintah mentah.
4. **Pengganti taskbar.** Satu benda membuka daftar jendela yang sedang terbuka.
   - Daftarnya diambil lewat PowerShell/Win32; klik = fokuskan jendela itu.
5. **Halaman situs dipindah.** Halaman yang kini dibuka benda-benda dipindah ke satu tempat (menu atau benda baru).
   - Yang dipindah: Writing, Reading, Hall of Fame, Certificates, Portfolio, Calendar, Timeline.
   - Tempatnya belum diputuskan, lihat pertanyaan terbuka.

## Usulan benda → fitur Windows (belum dikonfirmasi)
| Benda | Fitur |
|---|---|
| Rak buku | File Explorer (Dokumen) |
| Mesin tik / meja tulis | Aplikasi kerja (VS Code, Word, …) |
| Jendela | Browser |
| Jam dinding | Jam, alarm, kalender Windows (`ms-clock:`) |
| Bingkai-bingkai | Pengaturan Windows (Wi-Fi, Bluetooth, tampilan) |
| Gramofon | Musik situs + volume (`ms-settings:sound`) |
| Lampu meja | Sleep · Restart · Shut down · Sign out |
| Papan kolase | Situs L'Incorruptible (halaman utama, layar penuh) |
| Benda baru (mis. lemari arsip) | Daftar jendela terbuka, pengganti taskbar |

## Pengaman (WAJIB sebelum shell dipasang)
- **Tombol pintas** (mis. `Ctrl+Alt+E`, `globalShortcut`) menjalankan `explorer.exe`, sehingga desktop biasa muncul.
- **Watchdog.** Bila ruangan gagal dimuat dalam ±60 detik, atau Electron/server gagal, `explorer.exe` dijalankan otomatis.
  Tujuannya agar laptop tidak tertahan di layar hitam.
- `Ctrl+Alt+Del` → Task Manager tetap ada sebagai jalan keluar terakhir.
- **Skrip pasang/lepas** (`tools/shell/install.ps1`, `uninstall.ps1`). Pasang dilakukan PALING AKHIR,
  setelah semua aksi berfungsi dalam mode jendela biasa.

## Keterbatasan yang sudah diketahui
- **Fitur explorer hilang:** Start Menu, taskbar asli, system tray, dan pusat notifikasi.
  Alt+Tab tetap berfungsi, tombol Win tidak.
- **Risiko folder:** membuka folder lewat `explorer.exe <path>` saat explorer bukan shell mungkin ikut menyalakan desktop penuh.
  Harus diuji dulu; alternatifnya file manager lain atau dialog pemilih berkas.
- **Waktu tampil:** ruangan muncul ±5–15 detik setelah login, karena server Vite perlu menyala.
  Opsi percepatan: build statis khusus untuk shell.
- **Kartu grafis:** WebGL + bloom digambar terus. Pertimbangkan menjeda render saat jendela lain menutupi ruangan.
- **Pembaruan Windows:** sebagian aplikasi dan pembaruan menganggap explorer.exe selalu ada. Pantau setelah dipasang.

## Pertanyaan terbuka untuk user
1. Konfirmasi pilihan A beserta pengamannya.
2. Aplikasi dan folder apa saja yang ingin dibuka dari benda-benda di ruangan.
3. Halaman situs dipindah ke mana: menu di papan kolase, atau benda baru (mis. buku besar di meja)?

## Perkiraan
±100–200 ribu token: jembatan aksi, benda baru, mode shell, pengaman, dan uji pasang/lepas.
