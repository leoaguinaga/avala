import { LayoutDashboard, BookOpen, Award, FileCheck, Users } from "lucide-react";
import { CampusNavItem } from "./types";

/**
 * Menú legacy del aula, que hoy solo usa la organización (el alumno tiene su barra propia,
 * plan 005; el docente, /docente). Se reemplaza en el plan 004 §3.
 */
export const CAMPUS_NAV_ITEMS: CampusNavItem[] = [
  { label: "Inicio / Panel", href: "/aula", icon: LayoutDashboard, roles: ["teacher"] },
  { label: "Cursos", href: "/aula/cursos", icon: BookOpen, roles: ["teacher"] },
  { label: "Certificados", href: "/aula/certificados", icon: Award, roles: ["teacher"] },
  { label: "Calificaciones", href: "/aula/tareas", icon: FileCheck, roles: ["teacher"] },
  { label: "Alumnos", href: "/aula/estudiantes", icon: Users, roles: ["teacher"] },
];
