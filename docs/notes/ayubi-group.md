# Arsip catatan fitur — AYUBI Group

## Halaman AYUBI Group (`/ayubi-group`)
- Dibuka dari "AYUBI Group ›" di judul Commercial Projects (`section.orgTo` di profile.json → Link di Dispatch.tsx).
- Data `content/ayubi-group.json` (struktur Hobby), halaman `GroupPage` di HobbyPage.tsx (kerangka TopicPage, kicker "The Business Desk").
  Bagian dengan `fromProfile: "AYUBI Group"` diisi otomatis dari proyek komersial grup di profile.json (`getGroupPage()`, content.ts)
  → usaha baru cukup ditambah di Commercial Projects. "About the Group" = ringkasan; profil lengkap grup belum ditulis user
  (JANGAN mengarang sejarah/visi grup).
