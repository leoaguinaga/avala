import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, Check, Circle } from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Cell,
  DataTable,
  ListCard,
  PanelGroup,
  Row,
} from "@/features/teacher-panel/components/panel-ui";
import { isStudentView, loadCourseAula } from "@/features/aula/load";
import { ASSESSMENT_KIND_LABEL, ASSESSMENT_STATE_BADGE } from "@/features/aula/labels";
import { missingSentence } from "@/lib/aula-rules";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notas" };

/** Notas sobre 20 y lo que falta para el certificado («te falta: Tarea 2»). */
export default async function NotasPage({ params }: { params: Promise<{ cursoSlug: string }> }) {
  const { cursoSlug } = await params;
  if (!(await isStudentView())) redirect(`/aula/cursos/${cursoSlug}`);
  const access = await loadCourseAula(cursoSlug);
  if (access?.kind !== "granted") return null;
  const c = access.course;
  const cert = c.certificate;
  const graded = c.assessments.filter((a) => a.submission?.score != null);
  const average =
    graded.length > 0
      ? graded.reduce((s, a) => s + (a.submission!.score ?? 0), 0) / graded.length
      : null;

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PanelGroup
          title="Notas"
          aside={average != null ? `Promedio ${average.toFixed(1)}/20` : undefined}
        >
          <DataTable
            minWidth="min-w-[560px]"
            head={
              <>
                <Cell head className="flex-1">
                  Evaluación
                </Cell>
                <Cell head className="w-[90px]">
                  Mínima
                </Cell>
                <Cell head className="w-[90px]">
                  Nota
                </Cell>
                <Cell head className="w-[140px]">
                  Estado
                </Cell>
              </>
            }
          >
            {c.assessments.length === 0 ? (
              <p className="text-muted-foreground px-4 py-8 text-center text-[14px]">
                Este curso aún no tiene evaluaciones.
              </p>
            ) : (
              c.assessments.map((a) => {
                const badge = ASSESSMENT_STATE_BADGE[a.state];
                return (
                  <Row key={a.id} href={`/aula/cursos/${c.slug}/evaluaciones#${a.id}`}>
                    <Cell className="flex-1">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-foreground truncate text-[14px] font-medium">
                          {a.title}
                        </span>
                        <span className="text-muted-foreground text-[12px]">
                          {ASSESSMENT_KIND_LABEL[a.kind]}
                          {a.kind === "TASK" && !a.required ? " · opcional" : ""}
                        </span>
                      </span>
                    </Cell>
                    <Cell className="text-muted-foreground w-[90px] font-mono text-[13px]">
                      {a.passingScore}
                    </Cell>
                    <Cell
                      className={cn(
                        "w-[90px] font-mono text-[14px]",
                        a.state === "approved"
                          ? "text-success-foreground"
                          : a.submission?.score != null
                            ? "text-danger-foreground"
                            : "text-muted-foreground",
                      )}
                    >
                      {a.submission?.score ?? "—"}
                    </Cell>
                    <Cell className="w-[140px]">
                      <StatusBadge label={badge.label} tone={badge.tone} />
                    </Cell>
                  </Row>
                );
              })
            )}
          </DataTable>
        </PanelGroup>
      </div>

      <div className="flex flex-col gap-3 xl:w-[340px] xl:shrink-0">
        <PanelGroup title="Tu certificado">
          <ListCard>
            {c.issuedCertificate ? (
              <div className="flex flex-col gap-3 p-4">
                <span className="text-success-foreground inline-flex items-center gap-2 text-[14px] font-medium">
                  <Award aria-hidden className="size-5" /> Certificado emitido
                </span>
                <span className="text-muted-foreground font-mono text-[13px]">
                  {c.issuedCertificate.code}
                </span>
                <Link href="/aula/certificados" className={buttonVariants({ size: "sm" })}>
                  Ver mis certificados
                </Link>
              </div>
            ) : (
              <>
                {cert.items.length === 0 ? (
                  <p className="text-muted-foreground p-4 text-[14px]">
                    La organización aún no define los requisitos del certificado.
                  </p>
                ) : (
                  <ul className="divide-border divide-y">
                    {cert.items.map((i) => (
                      <li key={i.key} className="flex items-start gap-3 px-4 py-3">
                        {i.done ? (
                          <span className="bg-success mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white">
                            <Check aria-hidden className="size-3" strokeWidth={3} />
                          </span>
                        ) : (
                          <Circle
                            aria-hidden
                            className="text-muted-foreground mt-0.5 size-5 shrink-0"
                          />
                        )}
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-foreground text-[14px] leading-[1.35]">
                            {i.label}
                          </span>
                          <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                            {i.detail}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p
                  className={cn(
                    "border-border border-t px-4 py-3 text-[13px] leading-[1.45]",
                    cert.met ? "text-success-foreground" : "text-muted-foreground",
                  )}
                >
                  {cert.met
                    ? `Cumpliste todo. ${c.org.name} emitirá tu certificado y te llegará por correo.`
                    : cert.missing.length > 0
                      ? `Te falta: ${missingSentence(cert.missing)}.`
                      : ""}
                </p>
              </>
            )}
          </ListCard>
        </PanelGroup>
        <p className="text-muted-foreground px-2 text-[12px] leading-[1.4] tracking-[0.01em]">
          Las notas son sobre 20. Marcar un recurso como revisado solo cuenta si la organización lo
          pide para certificar.
        </p>
      </div>
    </div>
  );
}
