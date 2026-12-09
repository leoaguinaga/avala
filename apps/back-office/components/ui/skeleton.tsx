import { cn } from "@/lib/utils";

/**
 * Primitivas de skeleton (norma de CLAUDE.md: skeleton 1:1).
 *
 * Un skeleton se arma con los MISMOS componentes de layout que la página real (PanelGroup, ListCard,
 * DataTable, Row…) y solo reemplaza por huesos lo que viene de la base de datos. Así cada bloque mide
 * lo mismo y no hay saltos al llegar los datos.
 */

const BONE = "bg-foreground/[0.07] motion-safe:animate-pulse";

/** Bloque de tamaño fijo (avatar, ícono, badge, barra de avance…). Las medidas van en className. */
export function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn(BONE, "block shrink-0 rounded-[4px]", className)} />;
}

/**
 * Una línea de texto: `className` lleva la tipografía real (tamaño y line-height), así la línea mide
 * exactamente lo mismo que el texto que reemplaza. `w` es el ancho aproximado del contenido.
 */
export function TextBone({
  className,
  w = "60%",
  as: Tag = "span",
}: {
  className?: string;
  w?: string;
  as?: "span" | "p" | "h1" | "h2" | "h3";
}) {
  return (
    <Tag aria-hidden className={cn("block min-w-0 max-w-full", className)}>
      <span
        className={cn(BONE, "inline-block h-[0.7em] max-w-full rounded-[3px] align-middle")}
        style={{ width: w }}
      />
    </Tag>
  );
}

/** Badge de estado (StatusBadge): 24 px de alto, píldora. */
export function BadgeBone({ w = "w-[84px]", className }: { w?: string; className?: string }) {
  return <Bone className={cn("h-6 rounded-full", w, className)} />;
}

/** Aviso para lectores de pantalla mientras carga. Va una vez por skeleton raíz. */
export function LoadingStatus() {
  return (
    <span role="status" className="sr-only">
      Cargando…
    </span>
  );
}

/** Anchos deterministas para filas de una lista (parecen texto real sin cambiar entre renders). */
const WIDTHS = ["62%", "48%", "71%", "55%", "66%", "44%", "58%", "69%"];
export const widthAt = (i: number, offset = 0) => WIDTHS[(i + offset) % WIDTHS.length]!;

/** Hueso dentro de una línea de texto ya existente (p. ej. «Hola, ▭» o el contador de un grupo). */
export function InlineBone({ w = "3em", className }: { w?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(BONE, "inline-block h-[0.7em] rounded-[3px] align-middle", className)}
      style={{ width: w }}
    />
  );
}
