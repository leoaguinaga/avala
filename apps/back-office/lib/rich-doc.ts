/**
 * Documento enriquecido (estilo Notion) para la descripción de un recurso. Es el JSON de Tiptap
 * (ProseMirror) recortado a los nodos y marcas que sabemos pintar en el aula. Todo lo que llega
 * del navegador pasa por `cleanRichDoc`: un nodo desconocido se descarta, nunca rompe la página.
 *
 * Portado de contralio (lib/rich-doc.ts), sin tablas ni alineación. Sin dependencias de servidor:
 * lo usan el editor, la vista y los servicios.
 */

export type RichMark =
  | { type: "bold" | "italic" | "underline" | "strike" | "code" }
  | { type: "link"; attrs: { href: string } };
export type RichText = { type: "text"; text: string; marks?: RichMark[] };
export type RichInline = RichText | { type: "hardBreak" };
export type RichNode =
  | { type: "paragraph"; content?: RichInline[] }
  | { type: "heading"; attrs: { level: 1 | 2 | 3 }; content?: RichInline[] }
  | { type: "bulletList"; content: RichNode[] }
  | { type: "orderedList"; attrs?: { start?: number }; content: RichNode[] }
  | { type: "listItem"; content: RichNode[] }
  | { type: "blockquote"; content: RichNode[] }
  | { type: "horizontalRule" };
export type RichDoc = { type: "doc"; content: RichNode[] };

const MAX_NODES = 3000;
const MAX_TEXT = 40_000;
const BLOCKS = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "horizontalRule",
]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link"]);

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

/** Deja solo lo que se sabe pintar. Devuelve null si el documento queda vacío. */
export function cleanRichDoc(raw: unknown): RichDoc | null {
  let input = raw;
  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch {
      return null;
    }
  }
  if (!isObj(input) || input.type !== "doc" || !Array.isArray(input.content)) return null;
  const budget = { nodes: MAX_NODES, text: MAX_TEXT };

  const inline = (n: unknown): RichInline | null => {
    if (!isObj(n) || budget.nodes-- <= 0) return null;
    if (n.type === "hardBreak") return { type: "hardBreak" };
    if (n.type !== "text" || typeof n.text !== "string" || !n.text) return null;
    const text = n.text.slice(0, Math.max(0, budget.text));
    budget.text -= text.length;
    if (!text) return null;
    const marks: RichMark[] = [];
    for (const m of Array.isArray(n.marks) ? n.marks : []) {
      if (!isObj(m) || !MARKS.has(String(m.type))) continue;
      if (m.type === "link") {
        const href = isObj(m.attrs) && typeof m.attrs.href === "string" ? m.attrs.href.trim() : "";
        if (/^(https?:|mailto:|tel:)/i.test(href))
          marks.push({ type: "link", attrs: { href: href.slice(0, 500) } });
      } else marks.push({ type: m.type as "bold" });
    }
    return marks.length ? { type: "text", text, marks } : { type: "text", text };
  };

  const block = (n: unknown): RichNode | null => {
    if (!isObj(n) || !BLOCKS.has(String(n.type)) || budget.nodes-- <= 0) return null;
    const kids = Array.isArray(n.content) ? n.content : [];
    const attrs = isObj(n.attrs) ? n.attrs : {};
    const blocks = () => kids.map(block).filter((x): x is RichNode => !!x);
    const inlines = () => kids.map(inline).filter((x): x is RichInline => !!x);
    switch (n.type) {
      case "paragraph": {
        const content = inlines();
        return { type: "paragraph", ...(content.length ? { content } : {}) };
      }
      case "heading": {
        const level = [1, 2, 3].includes(Number(attrs.level))
          ? (Number(attrs.level) as 1 | 2 | 3)
          : 2;
        const content = inlines();
        return { type: "heading", attrs: { level }, ...(content.length ? { content } : {}) };
      }
      case "horizontalRule":
        return { type: "horizontalRule" };
      case "orderedList": {
        const start = Number(attrs.start);
        const content = blocks().filter((c) => c.type === "listItem");
        if (!content.length) return null;
        return {
          type: "orderedList",
          ...(Number.isInteger(start) && start > 1 ? { attrs: { start } } : {}),
          content,
        };
      }
      case "bulletList": {
        const content = blocks().filter((c) => c.type === "listItem");
        return content.length ? { type: "bulletList", content } : null;
      }
      default: {
        const content = blocks();
        return {
          type: n.type as "listItem" | "blockquote",
          content: content.length ? content : [{ type: "paragraph" }],
        };
      }
    }
  };

  const content = input.content.map(block).filter((x): x is RichNode => !!x);
  const doc: RichDoc = { type: "doc", content };
  return richDocIsEmpty(doc) ? null : doc;
}

/** Texto plano del documento: para buscar y para las vistas que no pintan formato. */
export function richDocText(doc: RichDoc | null | undefined): string {
  if (!doc) return "";
  const out: string[] = [];
  const walk = (n: RichNode | RichInline) => {
    if (n.type === "text") return void out.push(n.text);
    if (n.type === "hardBreak" || n.type === "horizontalRule") return void out.push("\n");
    for (const c of ("content" in n && n.content ? n.content : []) as (RichNode | RichInline)[])
      walk(c);
    if (n.type === "paragraph" || n.type === "heading") out.push("\n");
  };
  doc.content.forEach(walk);
  return out
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function richDocIsEmpty(doc: RichDoc | null | undefined) {
  return !doc || (!richDocText(doc) && !doc.content.some((n) => n.type === "horizontalRule"));
}

/** Un texto plano viejo como documento: un párrafo por línea. */
export function richDocFromText(text: string | null | undefined): RichDoc | null {
  const t = (text ?? "").trim();
  if (!t) return null;
  return {
    type: "doc",
    content: t
      .split(/\n/)
      .map((line) =>
        line.trim()
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
  };
}
