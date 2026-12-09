import { requirePanelAccess } from "@/features/teacher-panel/access";
import { Eyebrow, PageTitle, StatCard } from "@/features/teacher-panel/components/panel-ui";
import { PreviewButton } from "@/features/teacher-panel/components/preview-button";
import { PaymentsToConfirm } from "@/features/teacher-panel/components/payments-to-confirm";
import { ToGradeGroup } from "@/features/teacher-panel/components/to-grade-group";
import { ago, clock12, joinSpanish, longDayTitle, soles, weekdayName } from "@/lib/panel-format";
import { isOrgAdmin } from "@/server/policies";
import { getOrgPendientes } from "@/server/services/org-panel.service";
import { peekNextReceiptNumber } from "@/server/services/payments.service";
import { getPendientes, listPreviewGroups } from "@/server/services/teacher-panel.service";

export const metadata = { title: "Pendientes · Panel" };

/** Pendientes: P1 para la organización (pagos, tareas, certificados) y P1d para el docente. */
export default async function PendientesPage() {
  const { access } = await requirePanelAccess();
  const now = new Date();
  const previewGroups = listPreviewGroups(access, now);

  const header = (
    <div className="flex flex-col gap-1">
      <Eyebrow>{longDayTitle(now)}</Eyebrow>
      <PageTitle actions={<PreviewButton groups={await previewGroups} />}>Pendientes</PageTitle>
    </div>
  );

  if (isOrgAdmin(access)) {
    const [data, nextReceipt] = await Promise.all([
      getOrgPendientes(access),
      peekNextReceiptNumber(access),
    ]);
    return (
      <>
        {header}
        <div className="flex flex-col gap-3 md:flex-row">
          <StatCard
            title="Pagos por confirmar"
            value={data.payments.count}
            foot={
              data.payments.count > 0
                ? `${soles(data.payments.total)}${
                    data.payments.methods.length > 0
                      ? ` en ${joinSpanish(data.payments.methods)}`
                      : ""
                  }`
                : "Nada por confirmar"
            }
            href="/panel/pagos"
          />
          <StatCard
            title="Tareas por calificar"
            value={data.toGradeCount}
            foot={
              data.oldestSubmittedAt
                ? `La más antigua llegó ${ago(data.oldestSubmittedAt, now)}`
                : "Nada pendiente"
            }
            href="/panel/calificar"
          />
          <StatCard
            title="Certificados por emitir"
            value={data.certificatesCount}
            foot={data.certificatesCount > 0 ? "Cumplieron la regla del curso" : "Nadie por ahora"}
            href="/panel/certificados"
          />
        </div>

        <PaymentsToConfirm
          rows={data.payments.rows}
          total={data.payments.count}
          nextReceipt={nextReceipt}
          now={now}
        />
        <ToGradeGroup rows={data.toGrade} count={data.toGradeCount} now={now} />
      </>
    );
  }

  const data = await getPendientes(access, now);
  return (
    <>
      {header}
      <div className="flex flex-col gap-3 md:flex-row">
        <StatCard
          title="Tareas por calificar"
          value={data.toGradeCount}
          foot={
            data.oldestSubmittedAt
              ? `La más antigua: ${ago(data.oldestSubmittedAt, now)}`
              : "Nada pendiente"
          }
          href="/panel/calificar"
        />
        <StatCard
          title="Sesiones en vivo esta semana"
          value={data.liveThisWeek}
          foot={
            data.nextLive
              ? `Próxima: ${weekdayName(data.nextLive)} ${clock12(data.nextLive)}`
              : "No hay más esta semana"
          }
        />
        <StatCard
          title="Alumnos sin avance"
          value={data.noProgressCount}
          foot="Más de 7 días sin entrar"
          href="/panel/alumnos?vista=sin-avance"
        />
      </div>

      <ToGradeGroup rows={data.toGrade} count={data.toGradeCount} now={now} />
    </>
  );
}
