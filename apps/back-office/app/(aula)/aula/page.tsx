import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/server/auth";
import { getActivePanelKind } from "@/server/org-access";
import { getStudentHome } from "@/server/services/student-aula.service";
import { TeacherDashboardView } from "@/features/campus/components/teacher-dashboard-view";
import {
  Eyebrow,
  ListCard,
  PageTitle,
  PanelGroup,
  ProgressMini,
} from "@/features/teacher-panel/components/panel-ui";
import {
  AgendaRowView,
  CourseCardView,
  EmptyState,
  OrgLine,
  TaskRowView,
  capitalize,
} from "@/features/aula/components/aula-ui";
import { buttonVariants } from "@/components/ui/button";
import { longDayTitle } from "@/lib/panel-format";
import { siteHref } from "@/lib/site-url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inicio · Mi aula" };

export default async function CampusPage() {
  const session = await getSession();
  if (!session) redirect("/ingresar?from=/aula");

  const panel = await getActivePanelKind(session);
  // El docente tiene su propio panel (plan 004 §4, Figma 07).
  if (panel === "teacher") redirect("/docente");
  if (panel === "organization") return <TeacherDashboardView />;

  const now = new Date();
  const home = await getStudentHome(session, now);
  const c = home.continue;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>{longDayTitle(now)}</Eyebrow>
        <PageTitle>Hola, {home.firstName}</PageTitle>
      </div>

      {home.courseCount === 0 && (
        <EmptyState
          title="Aún no tienes cursos"
          action={
            <a href={siteHref("/cursos")} className={buttonVariants({ size: "sm" })}>
              Ver cursos disponibles
            </a>
          }
        >
          Cuando te matricules en un curso y la organización confirme tu pago, tu aula aparecerá
          aquí.
        </EmptyState>
      )}

      {home.pending.length > 0 && (
        <PanelGroup title="Matrículas en proceso" aside={`${home.pending.length}`}>
          <div className="grid gap-[5px] md:grid-cols-2">
            {home.pending.map((p) => (
              <CourseCardView key={p.slug} card={p} />
            ))}
          </div>
        </PanelGroup>
      )}

      {c && (
        <PanelGroup title="Continúa donde te quedaste">
          <Link
            href={`/aula/cursos/${c.slug}`}
            className="bg-popover border-border hover:border-foreground/30 group flex flex-col gap-4 rounded-[var(--radius-md)] border p-5 transition-colors sm:flex-row sm:items-end"
            style={{ boxShadow: `inset 3px 0 0 ${c.org.accentColor}` }}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <OrgLine org={c.org} extra={c.groupName} />
              <h2 className="text-foreground text-[26px] font-light leading-[1.15] tracking-[-0.02em]">
                {c.title}
              </h2>
              <p className="text-muted-foreground text-[13px]">
                {capitalize(c.where)}
                {c.next ? (
                  <>
                    {" · "}Sigue: <span className="text-foreground">{c.next.title}</span>
                  </>
                ) : c.progress.total > 0 ? (
                  " · Revisaste todo lo publicado"
                ) : null}
              </p>
              {c.progress.total > 0 && <ProgressMini value={c.progress.percent} />}
            </div>
            <span className={buttonVariants({ size: "sm" })}>
              Entrar al aula
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        </PanelGroup>
      )}

      {home.courseCount > 0 && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <PanelGroup
            title="Por entregar"
            aside={home.due.length > 0 ? `${home.due.length}` : undefined}
            action={
              <Link
                href="/aula/tareas"
                className="text-foreground text-[12px] font-medium tracking-[0.01em] hover:underline"
              >
                Ver tareas
              </Link>
            }
          >
            <ListCard className="divide-border divide-y">
              {home.due.length === 0 ? (
                <p className="text-muted-foreground px-4 py-6 text-[14px]">
                  No tienes tareas pendientes.
                </p>
              ) : (
                home.due.map((t) => <TaskRowView key={t.id} task={t} now={now} />)
              )}
            </ListCard>
          </PanelGroup>

          <PanelGroup
            title="Próximas clases en vivo"
            action={
              <Link
                href="/aula/calendario"
                className="text-foreground text-[12px] font-medium tracking-[0.01em] hover:underline"
              >
                Ver calendario
              </Link>
            }
          >
            <ListCard className="divide-border divide-y">
              {home.lives.length === 0 ? (
                <p className="text-muted-foreground px-4 py-6 text-[14px]">
                  No hay clases en vivo programadas.
                </p>
              ) : (
                home.lives.map((i) => <AgendaRowView key={i.id} item={i} now={now} />)
              )}
            </ListCard>
          </PanelGroup>
        </div>
      )}
    </>
  );
}
