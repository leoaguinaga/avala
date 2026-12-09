"use client";

import { useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Strikethrough,
  Underline as UnderlineIcon,
  type LucideIcon,
} from "lucide-react";
import { cleanRichDoc, type RichDoc } from "@/lib/rich-doc";
import { RichView } from "./rich-view";
import { cn } from "@/lib/utils";

type Command = {
  key: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  run: (e: Editor) => void;
};

const COMMANDS: Command[] = [
  {
    key: "texto",
    label: "Texto",
    hint: "Párrafo normal",
    icon: Pilcrow,
    run: (e) => e.chain().focus().setParagraph().run(),
  },
  {
    key: "titulo",
    label: "Título",
    hint: "Título grande · «#»",
    icon: Heading1,
    run: (e) => e.chain().focus().setHeading({ level: 1 }).run(),
  },
  {
    key: "subtitulo",
    label: "Subtítulo",
    hint: "Título de sección · «##»",
    icon: Heading2,
    run: (e) => e.chain().focus().setHeading({ level: 2 }).run(),
  },
  {
    key: "apartado",
    label: "Apartado",
    hint: "Título pequeño · «###»",
    icon: Heading3,
    run: (e) => e.chain().focus().setHeading({ level: 3 }).run(),
  },
  {
    key: "lista",
    label: "Lista",
    hint: "Con viñetas · «-»",
    icon: List,
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    key: "numerada",
    label: "Lista numerada",
    hint: "1, 2, 3… · «1.»",
    icon: ListOrdered,
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    key: "nota",
    label: "Nota destacada",
    hint: "Texto resaltado · «>»",
    icon: Quote,
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    key: "separador",
    label: "Separador",
    hint: "Línea horizontal · «---»",
    icon: Minus,
    run: (e) => e.chain().focus().setHorizontalRule().run(),
  },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const BTN =
  "text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground grid size-8 place-items-center rounded-[6px] transition-colors";

/**
 * Editor tipo Notion (portado de contralio): escribe libre, selecciona para dar formato, usa «/»
 * para insertar bloques y los atajos de markdown («#», «##», «-», «1.», «>») mientras escribes.
 * Entrega el documento ya limpio (lib/rich-doc.ts) en `onChange`, o null si quedó vacío.
 */
export function RichEditor({
  initial,
  onChange,
  label,
  placeholder = "Escribe, o pulsa «/» para insertar un bloque",
  className,
  editable = true,
}: {
  initial: RichDoc | null;
  onChange: (doc: RichDoc | null) => void;
  editable?: boolean;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  const [slash, setSlash] = useState<{
    query: string;
    from: number;
    top: number;
    left: number;
  } | null>(null);
  const [active, setActive] = useState(0);

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ["mailto", "tel"] },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => (node.type.name === "heading" ? "Título" : placeholder),
      }),
    ],
    content: initial ?? "",
    editorProps: {
      attributes: { "aria-label": label, role: "textbox", "aria-multiline": "true" },
    },
    onUpdate: ({ editor: e }) => {
      onChange(cleanRichDoc(e.getJSON()));
      // «/» al inicio de un bloque o tras un espacio abre el menú de bloques.
      const { $from, empty } = e.state.selection;
      const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "￼");
      const m = empty ? /(?:^|\s)\/([\p{L}\d ]{0,20})$/u.exec(before) : null;
      if (m) {
        const coords = e.view.coordsAtPos($from.pos);
        const box = e.view.dom.getBoundingClientRect();
        setSlash({
          query: m[1]!,
          from: $from.pos - m[1]!.length - 1,
          top: coords.bottom - box.top + 6,
          left: Math.min(coords.left - box.left, box.width - 248),
        });
        setActive(0);
      } else setSlash(null);
    },
  });

  const matches = useMemo(() => {
    if (!slash) return [];
    const q = norm(slash.query);
    return COMMANDS.filter((c) => norm(c.label).includes(q) || c.key.includes(q));
  }, [slash]);

  const pick = (c: Command) => {
    if (!editor || !slash) return;
    editor.chain().focus().deleteRange({ from: slash.from, to: editor.state.selection.from }).run();
    c.run(editor);
    setSlash(null);
  };

  // Flechas, Intro y Escape mientras el menú «/» está abierto.
  useEffect(() => {
    if (!editor || !slash) return;
    const onKey = (ev: KeyboardEvent) => {
      if (!matches.length) {
        if (ev.key === "Escape") setSlash(null);
        return;
      }
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        setActive((a) => (a + 1) % matches.length);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        setActive((a) => (a - 1 + matches.length) % matches.length);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        ev.stopPropagation();
        pick(matches[Math.min(active, matches.length - 1)]!);
      } else if (ev.key === "Escape") setSlash(null);
    };
    const dom = editor.view.dom;
    dom.addEventListener("keydown", onKey, true);
    return () => dom.removeEventListener("keydown", onKey, true);
  });

  const setLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enlace (https://…)", prev ?? "https://");
    if (url === null) return;
    const href = url.trim();
    if (!href || href === "https://")
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  return (
    <div className={cn("rich-editor relative", className)}>
      {editor && (
        <BubbleMenu
          editor={editor}
          shouldShow={({ state }) => !state.selection.empty}
          className="bg-popover border-border z-30 flex items-center gap-0.5 rounded-[10px] border p-1 shadow-lg"
        >
          <button
            type="button"
            className={BTN}
            aria-label="Negrita"
            aria-pressed={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="size-4" />
          </button>
          <button
            type="button"
            className={BTN}
            aria-label="Cursiva"
            aria-pressed={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="size-4" />
          </button>
          <button
            type="button"
            className={BTN}
            aria-label="Subrayado"
            aria-pressed={editor.isActive("underline")}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="size-4" />
          </button>
          <button
            type="button"
            className={BTN}
            aria-label="Tachado"
            aria-pressed={editor.isActive("strike")}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="size-4" />
          </button>
          <span className="bg-border mx-0.5 h-5 w-px" />
          <button
            type="button"
            className={BTN}
            aria-label="Enlace"
            aria-pressed={editor.isActive("link")}
            onClick={setLink}
          >
            <Link2 className="size-4" />
          </button>
        </BubbleMenu>
      )}
      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        // Hasta que Tiptap monta (después de hidratar), el mismo documento estático: sin saltos.
        <div className="ProseMirror">
          {initial ? (
            <RichView doc={initial} />
          ) : (
            <p className="is-empty" data-placeholder={placeholder} />
          )}
        </div>
      )}
      {slash && matches.length > 0 && (
        <div
          role="listbox"
          aria-label="Insertar bloque"
          className="bg-popover border-border top-(--slash-top) left-(--slash-left) w-62 absolute z-40 overflow-hidden rounded-[12px] border p-1 shadow-xl"
          style={{
            "--slash-top": `${slash.top}px`,
            "--slash-left": `${Math.max(0, slash.left)}px`,
          }}
        >
          {matches.map((c, i) => (
            <button
              key={c.key}
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(ev) => {
                ev.preventDefault();
                pick(c);
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[8px] px-2 py-1.5 text-left transition-colors",
                i === active && "bg-muted",
              )}
            >
              <span className="bg-card border-border text-muted-foreground grid size-8 flex-none place-items-center rounded-[6px] border">
                <c.icon className="size-4" />
              </span>
              <span className="min-w-0">
                <b className="text-foreground block text-[13px] font-medium">{c.label}</b>
                <span className="text-muted-foreground block text-[11.5px]">{c.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
