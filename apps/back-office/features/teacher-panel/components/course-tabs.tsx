"use client";

import { usePathname } from "next/navigation";
import { Award, ClipboardCheck, Info, Layers, Users } from "lucide-react";
import { LinkTabs } from "./panel-ui";

/**
 * Pestañas de la ficha de curso: Información, Contenido, Evaluaciones, Grupos y, para la
 * organización, Certificado (P3c).
 */
export function CourseTabs({ slug, org = false }: { slug: string; org?: boolean }) {
  const pathname = usePathname();
  const base = `/panel/cursos/${slug}`;
  const tabs = [
    { href: `${base}/informacion`, label: "Información", icon: Info },
    { href: `${base}/contenido`, label: "Contenido", icon: Layers },
    { href: `${base}/evaluaciones`, label: "Evaluaciones", icon: ClipboardCheck },
    { href: `${base}/grupos`, label: "Grupos", icon: Users },
    ...(org ? [{ href: `${base}/certificado`, label: "Certificado", icon: Award }] : []),
  ];
  return (
    <LinkTabs
      label="Secciones del curso"
      items={tabs.map((t) => ({ ...t, active: pathname.startsWith(t.href) }))}
    />
  );
}
