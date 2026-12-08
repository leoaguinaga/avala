import { cn } from "@/lib/utils";

/**
 * Logo de Avala: wordmark con la A de travesaño (ruta 03, versión final de Antigravity, 8 dic 2026).
 * Fuente: docs/brand/avala-final/. Los paths se copian tal cual de esos SVG.
 * Ambos heredan el color del texto (currentColor), así que funcionan en claro y oscuro.
 */
const A_PATH =
  "M 20 122 L 60 22 L 76 22 L 116 122 L 98.77 122 L 68 45.08 L 37.23 122 Z M 63.97 83.15 L 111.67 73.88 L 114.26 87.23 L 57.96 98.18 Z";

const VALA_PATH =
  "M 119.84 50 L 133.31 50 L 149.68 99.93 L 150 99.93 L 166.37 50 L 179.84 50 L 156.24 122 L 143.44 122 Z M 233.45 122 L 233.45 113.6 C 228.41 119.8, 220.48 123.1, 209.83 123.1 C 195.12 123.1, 185.64 114.4, 185.64 101.8 C 185.64 88.6, 195.7 81.4, 212.93 79.8 L 233.25 77.9 L 233.25 72.4 C 233.25 63.8, 227.25 59.6, 216.99 59.6 C 207.51 59.6, 201.9 63.4, 200.54 69.6 L 188.16 72.1 C 189.9 57.2, 201.32 48.9, 217.57 48.9 C 235.38 48.9, 245.64 58.2, 245.64 73.4 L 245.64 122 Z M 233.25 87.2 L 215.45 88.8 C 204.22 89.8, 198.41 94, 198.41 101.4 C 198.41 108.6, 204.41 113, 213.7 113 C 225.12 113, 233.25 106.6, 233.25 96.4 Z M 254.24 22 L 267.04 22 L 267.04 122 L 254.24 122 Z M 322.65 122 L 322.65 113.6 C 317.61 119.8, 309.68 123.1, 299.03 123.1 C 284.32 123.1, 274.84 114.4, 274.84 101.8 C 274.84 88.6, 284.9 81.4, 302.13 79.8 L 322.45 77.9 L 322.45 72.4 C 322.45 63.8, 316.45 59.6, 306.19 59.6 C 296.71 59.6, 291.1 63.4, 289.74 69.6 L 277.36 72.1 C 279.1 57.2, 290.52 48.9, 306.77 48.9 C 324.58 48.9, 334.84 58.2, 334.84 73.4 L 334.84 122 Z M 322.45 87.2 L 304.65 88.8 C 293.42 89.8, 287.61 94, 287.61 101.4 C 287.61 108.6, 293.61 113, 302.9 113 C 314.32 113, 322.45 106.6, 322.45 96.4 Z";

interface MarkProps {
  className?: string;
  /** Alto en px. El ancho sale de la proporción. */
  height?: number;
  /** Texto accesible. Sin él, el logo se marca como decorativo. */
  title?: string;
}

/** Wordmark completo «Avala». Proporción 3,11 : 1 (ancho : alto). */
export function AvalaWordmark({ className, height = 20, title }: MarkProps) {
  return (
    <svg
      viewBox="20 22 314.84 101.1"
      height={height}
      width={(height * 314.84) / 101.1}
      className={cn("shrink-0", className)}
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={A_PATH} />
      <path d={VALA_PATH} />
    </svg>
  );
}

/** La A sola: ícono, favicon y marca pequeña (por debajo de ~64 px de ancho de wordmark). */
export function AvalaA({ className, height = 20, title }: MarkProps) {
  return (
    <svg
      viewBox="20 22 96 100"
      height={height}
      width={(height * 96) / 100}
      className={cn("shrink-0", className)}
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={A_PATH} />
    </svg>
  );
}
