import { Link } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";

// Footer = satu baris hak cipta saja; diklik → halaman Kredit (/credits).
// Yang dulu ada di sini kini pindah: Sertifikat (menu navbar), Cetak & Administrator (ikon navbar, NavIcons.tsx),
// Timeline (halaman depan), Catatan Edisi (masthead), desain/palet/huruf/perangkat lunak (halaman Kredit).

type Props = { name: string; since: number };

export function Footer({ name, since }: Props) {
  return (
    <footer className="w-full bg-moss border-t-[3px] border-double border-paper/50 px-4 py-5 text-center text-xs text-paper/85 sm:px-6">
      <Link to="/credits" title="Credits" className="hover:text-gold">
        © {since} <span className="font-bold text-paper">{name}</span>. <T k="footer.rights" />.
      </Link>
    </footer>
  );
}
