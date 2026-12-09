import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getUserTickets } from "@/server/services/ticket.service";
import { isStudentView } from "@/features/aula/load";
import { HelpDeskView } from "@/features/help-desk/components/help-desk-view";

export const metadata: Metadata = {
  title: "Mesa de ayuda",
  description: "Consultas de los alumnos.",
};

export default async function CampusMesaDeAyudaPage() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/ingresar");
  }

  // El alumno pregunta desde Ayuda (plan 005).
  if (await isStudentView()) redirect("/aula/ayuda");

  const tickets = await getUserTickets(session);

  return <HelpDeskView initialTickets={tickets} />;
}
