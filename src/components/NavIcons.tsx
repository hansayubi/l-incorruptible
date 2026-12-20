import { QuickSettingsMenu } from "@/components/QuickSettings";

// Satu ikon di ujung kanan bilah atas (TopBar): roda gigi → popover "Quick Settings"
// (Hide UI, Mute every sound, More Settings → /settings), lihat QuickSettings.tsx. Tombol mata "hide UI" di navbar sudah DIHAPUS
// (permintaan user): Hide UI kini ada di popover itu dan tombol Escape. Cetak & Publish ada di baris kecil di atas masthead.
export function NavIcons() {
  return (
    <div className="flex items-center gap-1">
      <QuickSettingsMenu triggerClass="text-ink/80 hover:text-ink hover:bg-ink/10" openClass="bg-ink/15 text-ink" />
    </div>
  );
}
