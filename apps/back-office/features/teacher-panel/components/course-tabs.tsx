"use client";

import { usePathname } from "next/navigation";
import { ClipboardCheck, Info, Layers, Users } from "lucide-react";
import { LinkTabs } from "./panel-ui";

/** Pestañas de la ficha de curso: Información, Contenido, Evaluaciones, Grupos. */
export function CourseTabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  const base = `/docente/cursos/${slug}`;
  const tabs = [
    { href: `${base}/informacion`, label: "Información", icon: Info },
    { href: `${base}/contenido`, label: "Contenido", icon: Layers },
    { href: `${base}/evaluaciones`, label: "Evaluaciones", icon: ClipboardCheck },
    { href: `${base}/grupos`, label: "Grupos", icon: Users },
  ];
  return (
    <LinkTabs
      label="Secciones del curso"
      items={tabs.map((t) => ({ ...t, active: pathname.startsWith(t.href) }))}
    />
  );
}
