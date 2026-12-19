import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EditorContent, Extension, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu, FloatingMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { adminApi } from "@/lib/admin-api";
import { randomPrompt } from "./journal-prompts";

// Editor jurnal (TipTap / ProseMirror, lisensi MIT). Isi disimpan sebagai Markdown.
//  - Teks diblok → toolbar kecil di atasnya (BubbleMenu). Baris kosong → tombol + di margin kiri (FloatingMenu).
//  - Layar sentuh → bilah format di bawah layar yang naik mengikuti keyboard (visualViewport).
//  - Tempelan dibersihkan otomatis: ProseMirror hanya menerima node/mark yang ada di skema, jadi font, warna, style, dan skrip asal hilang.
//  - "TK" ditandai di teks dan di margin; paragraf aktif diberi kelas `jr-active` untuk mode fokus (CSS).

const SAFE_URL = /^(https?:\/\/|mailto:)/i;
function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const url = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  return SAFE_URL.test(url) ? url : null;
}

/** Dekorasi: penanda TK (teks + margin) dan paragraf aktif (mode fokus). */
const JournalMarks = Extension.create({
  name: "journalMarks",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decos: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isTextblock) return true;
              const re = /\bTK\b/g;
              let hit = false;
              node.forEach((child, offset) => {
                if (!child.isText || !child.text) return;
                re.lastIndex = 0;
                let m: RegExpExecArray | null;
                while ((m = re.exec(child.text))) {
                  hit = true;
                  const from = pos + 1 + offset + m.index;
                  decos.push(Decoration.inline(from, from + 2, { class: "jr-tk" }));
                }
              });
              if (hit) decos.push(Decoration.node(pos, pos + node.nodeSize, { class: "jr-has-tk" }));
              return false;
            });
            const $from = state.selection.$from;
            if ($from.depth >= 1) {
              const start = $from.before(1);
              decos.push(Decoration.node(start, start + $from.node(1).nodeSize, { class: "jr-active" }));
            }
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Teks antarmuka editor. Bawaan Indonesia (Jurnal); halaman lain (mis. /timeline/write) menimpa lewat prop `ui` sesuai bahasa situs. */
export type EditorUi = {
  bold: string; italic: string; link: string; linkShort: string; h2: string; h3: string; quote: string;
  selectFirst: string; linkBad: string; linkPh: string; linkAria: string; apply: string; remove: string;
  image: string; imageLabel: string; divider: string; dividerLabel: string; bullets: string; bulletsLabel: string; numberedLabel: string;
  add: string; insertLabel: string; insertBtn: string; close: string; fmtBar: string; fmtInsertBar: string; uploadFail: string;
};
const UI_ID: EditorUi = {
  bold: "Tebal (Ctrl+B)", italic: "Miring (Ctrl+I)", link: "Tautan (Ctrl+K)", linkShort: "Tautan", h2: "Judul besar", h3: "Judul kecil", quote: "Kutipan",
  selectFirst: "Blok dulu teks yang mau ditautkan.", linkBad: "Tautan harus diawali http://, https://, atau mailto:.", linkPh: "Tempel tautan lalu Enter",
  linkAria: "Alamat tautan", apply: "Pasang", remove: "Lepas", image: "Gambar", imageLabel: "Sisipkan gambar", divider: "Pemisah",
  dividerLabel: "Sisipkan pemisah (Ctrl+Enter)", bullets: "Daftar", bulletsLabel: "Daftar berpoin", numberedLabel: "Daftar bernomor", add: "Tambah isi",
  insertLabel: "Sisipkan", insertBtn: "+ Tambah", close: "Tutup", fmtBar: "Format teks", fmtInsertBar: "Format dan sisipkan", uploadFail: "Gambar gagal diunggah.",
};

async function uploadJournalImage(file: File): Promise<string> {
  const res = await adminApi.uploadJournalImage(file.type, await fileToBase64(file));
  if (!res.ok || !res.name) throw new Error(res.message || "Gambar gagal diunggah.");
  return adminApi.journalImageUrl(res.name);
}

const coarseQuery = "(pointer: coarse)";
function useCoarse(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(coarseQuery);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(coarseQuery).matches,
    () => false,
  );
}

/** Tinggi keyboard layar (px) — bilah bawah ikut naik supaya tidak tertutup. */
function useKeyboardInset(enabled: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!enabled || !vv) return;
    const upd = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    upd();
    vv.addEventListener("resize", upd);
    vv.addEventListener("scroll", upd);
    return () => {
      vv.removeEventListener("resize", upd);
      vv.removeEventListener("scroll", upd);
    };
  }, [enabled]);
  return inset;
}

const keep = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault(); // jangan curi fokus editor
function Btn({ on, label, children, onClick, wide }: { on?: boolean; label: string; children: React.ReactNode; onClick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      className={`jr-btn ${on ? "jr-btn-on" : ""} ${wide ? "jr-btn-wide" : ""}`}
      aria-label={label}
      aria-pressed={on}
      title={label}
      onMouseDown={keep}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

type Props = {
  /** Isi awal (Markdown). Ganti entri = pasang ulang komponen lewat `key`. */
  initialBody: string;
  onBody: (markdown: string) => void;
  onNotice: (message: string) => void;
  /** Unggah gambar → URL untuk disisipkan. Bawaan: gambar privat jurnal. */
  uploadImage?: (file: File) => Promise<string>;
  /** Tombol "Pertanyaan pemantik" (khusus jurnal). Bawaan nyala. */
  prompts?: boolean;
  placeholder?: string;
  label?: string;
  /** Teks antarmuka (bawaan Indonesia). */
  ui?: Partial<EditorUi>;
};

export default function JournalEditor({ initialBody, onBody, onNotice, uploadImage = uploadJournalImage, prompts = true, placeholder = "Hari ini gimana?", label = "Tulisan jurnal", ui: uiOverride }: Props) {
  const ui: EditorUi = { ...UI_ID, ...uiOverride };
  const coarse = useCoarse();
  const kbInset = useKeyboardInset(coarse);
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [plusOpen, setPlusOpen] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const openLinkRef = useRef<() => void>(() => {});
  const insertImagesRef = useRef<(files: File[]) => void>(() => {});

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder: ({ editor: e }) => (e.isEmpty ? placeholder : "") }),
      Markdown,
      JournalMarks,
      Extension.create({
        name: "journalShortcuts",
        addKeyboardShortcuts() {
          return {
            "Mod-k": () => {
              openLinkRef.current();
              return true;
            },
            "Mod-Enter": () => this.editor.chain().focus().setHorizontalRule().run(),
          };
        },
      }),
    ],
    content: initialBody,
    contentType: "markdown",
    autofocus: "end",
    editorProps: {
      attributes: { class: "jr-prose", "aria-label": label, spellcheck: "true" },
      handlePaste: (_v, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        insertImagesRef.current(files);
        return true;
      },
      handleDrop: (_v, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        insertImagesRef.current(files);
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onBody(e.getMarkdown()),
  });

  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: !!e?.isActive("bold"),
      italic: !!e?.isActive("italic"),
      link: !!e?.isActive("link"),
      h2: !!e?.isActive("heading", { level: 2 }),
      h3: !!e?.isActive("heading", { level: 3 }),
      quote: !!e?.isActive("blockquote"),
      hasSel: e ? !e.state.selection.empty : false,
    }),
  });

  // Kolom tautan selalu mengambil fokus saat dibuka. Menu melayang baru tampil ±250 ms setelah teks diblok,
  // dan elemen tersembunyi tidak bisa difokus → coba lagi sampai berhasil (maks ±1 detik).
  useEffect(() => {
    if (!linkOpen) return;
    let tries = 0;
    const t = setInterval(() => {
      const input = linkInputRef.current;
      input?.focus();
      if (document.activeElement === input || ++tries > 20) clearInterval(t);
    }, 50);
    return () => clearInterval(t);
  }, [linkOpen]);

  // Penyimpan fungsi terbaru untuk kunci pintas & tempel (ekstensi dibuat sekali).
  useEffect(() => {
    openLinkRef.current = () => {
      if (!editor) return;
      if (editor.state.selection.empty && !editor.isActive("link")) {
        onNotice(ui.selectFirst);
        return;
      }
      setLinkValue(String(editor.getAttributes("link").href ?? ""));
      setLinkOpen(true);
    };
    insertImagesRef.current = (files) => {
      if (!editor) return;
      void (async () => {
        for (const f of files) {
          try {
            const src = await uploadImage(f);
            editor.chain().focus().setImage({ src, alt: f.name.replace(/\.[^.]+$/, "") }).run();
          } catch (e) {
            onNotice(e instanceof Error ? e.message : ui.uploadFail);
          }
        }
      })();
    };
  }, [editor, onNotice, uploadImage, ui.selectFirst, ui.uploadFail]);

  if (!editor) return null;

  const closeLink = () => {
    setLinkOpen(false);
    editor.commands.focus();
  };
  const applyLink = () => {
    const raw = linkValue.trim();
    if (!raw) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    const url = normalizeUrl(raw);
    if (!url) {
      onNotice(ui.linkBad);
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    setLinkOpen(false);
  };

  const insertPrompt = () => {
    const q = randomPrompt();
    editor
      .chain()
      .focus()
      .insertContent([
        { type: "paragraph", content: [{ type: "text", text: q, marks: [{ type: "italic" }] }] },
        { type: "paragraph" },
      ])
      .run();
    setPlusOpen(false);
  };

  const formatButtons = (
    <>
      <Btn on={st?.bold} label={ui.bold} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></Btn>
      <Btn on={st?.italic} label={ui.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Btn>
      <Btn on={st?.link} label={ui.link} onClick={() => openLinkRef.current()}>{ui.linkShort}</Btn>
      <Btn on={st?.h2} label={ui.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>T</Btn>
      <Btn on={st?.h3} label={ui.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><span className="text-[0.8em]">T</span></Btn>
      <Btn on={st?.quote} label={ui.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>“</Btn>
    </>
  );

  const linkForm = (
    <form
      className="jr-linkform"
      onSubmit={(e) => {
        e.preventDefault();
        applyLink();
      }}
    >
      <input
        ref={linkInputRef}
        onFocus={(e) => e.target.select()}
        value={linkValue}
        onChange={(e) => setLinkValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            closeLink();
          }
        }}
        placeholder={ui.linkPh}
        aria-label={ui.linkAria}
        inputMode="url"
      />
      <button type="submit" className="jr-btn jr-btn-wide">{ui.apply}</button>
      {st?.link && (
        <button type="button" className="jr-btn jr-btn-wide" onClick={() => { setLinkValue(""); editor.chain().focus().extendMarkRange("link").unsetLink().run(); setLinkOpen(false); }}>
          {ui.remove}
        </button>
      )}
    </form>
  );

  const plusActions = (
    <>
      <Btn wide label={ui.imageLabel} onClick={() => { fileRef.current?.click(); setPlusOpen(false); }}>{ui.image}</Btn>
      <Btn wide label={ui.dividerLabel} onClick={() => { editor.chain().focus().setHorizontalRule().run(); setPlusOpen(false); }}>{ui.divider}</Btn>
      <Btn wide label={ui.bulletsLabel} onClick={() => { editor.chain().focus().toggleBulletList().run(); setPlusOpen(false); }}>{ui.bullets}</Btn>
      <Btn wide label={ui.numberedLabel} onClick={() => { editor.chain().focus().toggleOrderedList().run(); setPlusOpen(false); }}>1. 2. 3.</Btn>
      {prompts && <Btn wide label="Minta satu pertanyaan pemantik" onClick={insertPrompt}>Pertanyaan</Btn>}
    </>
  );

  return (
    <div className="jr-editor">
      <EditorContent editor={editor} />
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) insertImagesRef.current(files);
        }}
      />

      {!coarse && (
        <>
          <BubbleMenu
            editor={editor}
            options={{ placement: "top", offset: 8 }}
            shouldShow={({ editor: e, state }) => (linkOpen ? true : e.isEditable && !state.selection.empty && !e.isActive("image"))}
          >
            <div className="jr-bubble" role="toolbar" aria-label={ui.fmtBar}>{linkOpen ? linkForm : formatButtons}</div>
          </BubbleMenu>
          <FloatingMenu editor={editor} options={{ placement: "left-start", offset: 12, flip: false, shift: false }}>
            <div className="jr-plus" onMouseLeave={() => setPlusOpen(false)}>
              <button
                type="button"
                className="jr-plus-btn"
                aria-label={ui.add}
                aria-expanded={plusOpen}
                onMouseDown={keep}
                onClick={() => setPlusOpen((v) => !v)}
                data-open={plusOpen}
              >
                +
              </button>
              {plusOpen && <div className="jr-plus-row" role="toolbar" aria-label={ui.insertLabel}>{plusActions}</div>}
            </div>
          </FloatingMenu>
        </>
      )}

      {coarse && (
        <div className="jr-mobilebar" style={{ bottom: kbInset }} role="toolbar" aria-label={ui.fmtInsertBar}>
          {linkOpen ? (
            linkForm
          ) : plusOpen ? (
            <>
              {plusActions}
              <Btn label={ui.close} onClick={() => setPlusOpen(false)}>✕</Btn>
            </>
          ) : (
            <>
              {formatButtons}
              <Btn wide label={ui.insertLabel} onClick={() => setPlusOpen(true)}>{ui.insertBtn}</Btn>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export type { Editor };
