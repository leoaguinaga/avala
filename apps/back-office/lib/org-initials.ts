/** Iniciales del cuadrado de marca: las que eligió la organización o las de su nombre. */
export function orgInitials(name: string, initials?: string | null): string {
  if (initials?.trim()) return initials.trim();
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "AV"
  );
}
