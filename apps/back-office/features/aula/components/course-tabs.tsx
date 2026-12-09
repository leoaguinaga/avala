"use client";

import { usePathname } from "next/navigation";
import { LinkTabs } from "@/features/teacher-panel/components/panel-ui";

/** Pestañas del aula de un curso: Contenido · En vivo · Evaluaciones · Notas (cada una es una URL). */
export function CourseTabs({
  slug,
  liveCount,
  dueCount,
}: {
  slug: string;
  liveCount: number;
  dueCount: number;
}) {
  const pathname = usePathname();
  const base = `/aula/cursos/${slug}`;
  const items = [
    { href: base, label: "Contenido" },
    { href: `${base}/en-vivo`, label: "En vivo", count: liveCount || undefined },
    { href: `${base}/evaluaciones`, label: "Evaluaciones", count: dueCount || undefined },
    { href: `${base}/notas`, label: "Notas" },
  ].map((t) => ({ ...t, active: pathname === t.href }));
  return <LinkTabs items={items} label="Secciones del curso" />;
}
