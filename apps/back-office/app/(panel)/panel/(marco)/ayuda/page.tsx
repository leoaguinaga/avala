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
import { OrgHelpView } from "@/features/teacher-panel/components/org-help";
import { ago } from "@/lib/panel-format";
import { isOrgAdmin } from "@/server/policies";
import { getOrgName, listHelpTickets } from "@/server/services/org-help.service";
import { AVALA_SUPPORT } from "@/lib/avala-support";

export const metadata = { title: "Ayuda · Panel" };

/**
 * P17 (organización): todas las consultas con la hoja de respuesta y «Soporte de Avala» (P17s).
 * P17d (docente): consultas de contenido de sus alumnos.
 */
export default async function AyudaPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const { access } = await requirePanelAccess();
  const { vista } = await searchParams;
  const support = vista === "soporte";
  if (isOrgAdmin(access)) {
    const now = new Date();
    const [tickets, orgName] = await Promise.all([
      support ? Promise.resolve([]) : listHelpTickets(access, now),
      getOrgName(access.organizationId),
    ]);
    return (
      <OrgHelpView
        support={support}
        orgName={orgName}
        tickets={tickets.map((t) => ({
          id: t.id,
          studentName: t.studentName,
          courseTitle: t.courseTitle,
          subject: t.subject,
          message: t.message,
          owner: t.owner,
          received: ago(t.createdAt, now),
          status: t.status,
          answer: t.answer,
          categoryLabel: t.categoryLabel,
          enrollmentText: t.enrollmentText,
          groupText: t.groupText,
          tip: t.tip,
          canAnswer: t.canAnswer,
        }))}
      />
    );
  }
  const questions = support ? [] : await listHelpQuestions(access);
  const open = questions.filter((q) => q.status === "open").length;

  return (
    <>
      <PageTitle>Ayuda</PageTitle>
      <LinkTabs
        label="Ayuda"
        items={[
          {
            href: "/panel/ayuda",
            label: "Consultas de alumnos",
            icon: MessageSquare,
            count: support ? undefined : open,
            active: !support,
          },
          {
            href: "/panel/ayuda?vista=soporte",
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
            <a
              href={`mailto:${AVALA_SUPPORT.email}`}
              className="text-foreground font-medium underline"
            >
              {AVALA_SUPPORT.email}
            </a>
          </ListCard>
        </PanelGroup>
      ) : (
        <HelpQuestions questions={questions} now={new Date().toISOString()} />
      )}
    </>
  );
}
