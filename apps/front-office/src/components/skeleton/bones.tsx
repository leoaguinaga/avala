/**
 * Huesos del skeleton 1:1 (CLAUDE.md). Sirven en componentes React y, vía `bone`, en `.astro`.
 * Un texto variable se dibuja con la tipografía real (mismo line-height) y una barra interna de
 * 0.7em: el bloque mide lo mismo que la línea que reemplaza.
 */
import type { CSSProperties, ElementType } from "react";

export const bone = "bg-ink/[0.07] motion-safe:animate-pulse";

export function Bone({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`block ${bone} ${className}`} style={style} />;
}

/** Barra dentro de una línea de texto: hereda font-size y line-height del padre. */
export function InlineBone({ w = "6em", className = "" }: { w?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[0.7em] rounded-[4px] align-middle ${bone} ${className}`}
      style={{ width: w }}
    />
  );
}

/** Título de `n` líneas (las primeras llenas, la última de ancho `last`) dentro del elemento real. */
export function TitleLines({ n, last = "60%" }: { n: number; last?: string }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <span key={i}>
          {i > 0 && <br />}
          <InlineBone w={i === n - 1 ? last : "100%"} />
        </span>
      ))}
    </>
  );
}

/** Línea de texto completa con su tipografía real. */
export function TextBone({
  as: Tag = "span",
  className = "",
  w = "60%",
}: {
  as?: ElementType;
  className?: string;
  w?: string;
}) {
  return (
    <Tag className={`block ${className}`}>
      <InlineBone w={w} />
    </Tag>
  );
}

/** Aviso para lectores de pantalla mientras llega el contenido. */
export function LoadingStatus() {
  return (
    <span role="status" className="sr-only">
      Cargando…
    </span>
  );
}
