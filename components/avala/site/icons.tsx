/** Iconos de trazo de los prototipos (24×24, color heredado; el trazo lo define la hoja de cada página). */
const P: Record<string, string[]> = {
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  x: ["M7 7l10 10M17 7 7 17"],
  clock: ["M12 7v5l3 2", "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18"],
  search: ["M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14M16.5 16.5 20 20"],
  back: ["M15 6l-6 6 6 6"],
  dl: ["M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"],
  share: ["M12 15V4m-4 4 4-4 4 4M6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6"],
  info: ["M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 11v5M12 8h.01"],
  alert: ["M12 4 2.5 20h19L12 4zM12 10v4M12 17h.01"],
};

export type IconName = keyof typeof P;

export function Icon({ name, pathLength }: { name: IconName; pathLength?: number }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {P[name].map((d) => (
        <path key={d} d={d} pathLength={pathLength} />
      ))}
    </svg>
  );
}
