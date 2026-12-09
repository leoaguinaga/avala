"use client";

import { createContext, useContext } from "react";
import type { OrgBrand } from "@/features/aula/types";

/**
 * Cursos que el marco (barra lateral) ya conoce. Los skeletons de la cabecera de un curso los usan
 * para pintar el título y la marca reales en vez de un hueso: así el título envuelve igual que en la
 * página y no hay salto (skeleton 1:1, CLAUDE.md). En la carga completa no hay marco todavía y el
 * skeleton cae al hueso.
 */
export interface KnownCourse {
  slug: string;
  title: string;
  org?: OrgBrand;
  /** Panel docente: si puede editar la ficha (editor o solo lectura). */
  canEdit?: boolean;
}

const Ctx = createContext<KnownCourse[]>([]);

export function KnownCoursesProvider({
  courses,
  children,
}: {
  courses: KnownCourse[];
  children: React.ReactNode;
}) {
  return <Ctx value={courses}>{children}</Ctx>;
}

export function useKnownCourse(slug: string): KnownCourse | null {
  return useContext(Ctx).find((c) => c.slug === slug) ?? null;
}
