import { LifeBuoy, MessageSquare } from "lucide-react";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { HelpQuestions } from "@/features/teacher-panel/components/help-questions";
import {
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
} from "@/features/teacher-panel/components/panel-ui";
import { listHelpQuestions } from "@/server/services/teacher-panel.service";

export const metadata = { title: "Ayuda · Panel docente" };

/** P17d · Ayuda: consultas de contenido de sus alumnos y soporte de Avala. */
export default async function AyudaPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const { access } = await requirePanelAccess();
  const { vista } = await searchParams;
  const support = vista === "soporte";
  const questions = support ? [] : await listHelpQuestions(access);
  const open = questions.filter((q) => q.status === "open").length;

  return (
    <>
      <PageTitle>Ayuda</PageTitle>
      <LinkTabs
        label="Ayuda"
        items={[
          {
            href: "/docente/ayuda",
            label: "Consultas de alumnos",
            icon: MessageSquare,
            count: support ? undefined : open,
            active: !support,
          },
          {
            href: "/docente/ayuda?vista=soporte",
            label: "Soporte de Avala",
            icon: LifeBuoy,
            active: support,
          },
        ]}
      />
      {support ? (
        <PanelGroup title="Soporte de Avala">
          <ListCard className="flex flex-col gap-2 p-4 text-[14px] leading-[1.55]">
            <p className="text-foreground">
              ¿Algo no funciona en la plataforma? Escríbenos y te respondemos en horario laboral.
            </p>
            <p className="text-muted-foreground">
              Los pagos, matrículas y certificados los gestiona tu organización: consúltalos con
              ella.
            </p>
            <a href="mailto:soporte@avala.pe" className="text-foreground font-medium underline">
              soporte@avala.pe
            </a>
          </ListCard>
        </PanelGroup>
      ) : (
        <HelpQuestions questions={questions} now={new Date().toISOString()} />
      )}
    </>
  );
}
