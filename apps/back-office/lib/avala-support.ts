/**
 * Datos de contacto de Avala para «Soporte de Avala» (Figma 07 · P17s) y respaldo cuando una
 * organización no tiene los suyos. Un solo lugar: el resto del código lee de aquí.
 * El horario y el plan siguen siendo provisionales (plan 004).
 */
export const AVALA_SUPPORT = {
  whatsapp: "+51 960 606 442",
  whatsappDigits: "51960606442",
  whatsappHref: "https://wa.me/51960606442",
  hours: "lun a sáb, 9 a. m. a 7 p. m.",
  email: "leoaguinaga03@outlook.com",
  emailNote: "respondemos en el día",
  plan: "Piloto · hasta el 31 de marzo de 2027",
} as const;

/** Guías rápidas: llevan a la pantalla donde se hace cada cosa (aún no hay artículos). */
export const QUICK_GUIDES = [
  {
    title: "Crear un curso y su primer grupo",
    detail: "Bloques, enlaces y fechas · 4 min",
    href: "/panel/cursos",
  },
  {
    title: "Confirmar u observar un pago",
    detail: "Yape, Plin y transferencia · 2 min",
    href: "/panel/pagos",
  },
  {
    title: "Configurar y emitir certificados",
    detail: "Firmantes, condiciones y emisión · 3 min",
    href: "/panel/configuracion?seccion=certificados",
  },
  {
    title: "Invitar docentes y asignarles cursos",
    detail: "Roles y permisos · 2 min",
    href: "/panel/equipo",
  },
  {
    title: "Importar alumnos con un CSV",
    detail: "Plantilla y errores comunes · 3 min",
    href: "/panel/cursos",
  },
] as const;
