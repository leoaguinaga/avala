/** Tarjeta de curso del catálogo público (global y por organización). */
export interface PublicCourseCard {
  id: string;
  slug: string;
  title: string;
  category: string;
  hours: number;
  modality: string;
  pricePen: number | null;
  /** "new" = Nuevo · "few" = últimos cupos del próximo grupo. */
  tag: "new" | "few" | null;
  seatsLeft: number | null;
  /** ISO del próximo inicio, o null si es a tu ritmo / sin grupo abierto. */
  nextStart: string | null;
  org: { slug: string; name: string; initials: string; color: string };
}
