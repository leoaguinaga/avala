import type { ReactNode } from "react";
import type { RichDoc, RichInline, RichNode } from "@/lib/rich-doc";
import { cn } from "@/lib/utils";

/** Pinta un documento enriquecido (ya limpio) con la tipografía del aula. Sirve en servidor y cliente. */
export function RichView({ doc, className }: { doc: RichDoc; className?: string }) {
  return (
    <div className={cn("rich-doc", className)}>
      {doc.content.map((n, i) => (
        <Block key={i} n={n} />
      ))}
    </div>
  );
}

function Inline({ n }: { n: RichInline }) {
  if (n.type === "hardBreak") return <br />;
  let out: ReactNode = n.text;
  for (const m of n.marks ?? []) {
    if (m.type === "bold") out = <strong>{out}</strong>;
    else if (m.type === "italic") out = <em>{out}</em>;
    else if (m.type === "underline") out = <u>{out}</u>;
    else if (m.type === "strike") out = <s>{out}</s>;
    else if (m.type === "code") out = <code>{out}</code>;
    else if (m.type === "link")
      out = (
        <a href={m.attrs.href} target="_blank" rel="noopener noreferrer nofollow">
          {out}
        </a>
      );
  }
  return <>{out}</>;
}

const inlines = (c?: RichInline[]) => (c ?? []).map((x, i) => <Inline key={i} n={x} />);
const blocks = (c: RichNode[]) => c.map((x, i) => <Block key={i} n={x} />);

function Block({ n }: { n: RichNode }) {
  switch (n.type) {
    case "paragraph":
      return <p>{n.content ? inlines(n.content) : <br />}</p>;
    case "heading": {
      // El título del recurso ya es el h1/h2 de la página: el documento empieza en h3.
      const H = `h${n.attrs.level + 2}` as "h3" | "h4" | "h5";
      return <H>{inlines(n.content)}</H>;
    }
    case "bulletList":
      return <ul>{blocks(n.content)}</ul>;
    case "orderedList":
      return <ol start={n.attrs?.start}>{blocks(n.content)}</ol>;
    case "listItem":
      return <li>{blocks(n.content)}</li>;
    case "blockquote":
      return <blockquote>{blocks(n.content)}</blockquote>;
    case "horizontalRule":
      return <hr />;
  }
}
