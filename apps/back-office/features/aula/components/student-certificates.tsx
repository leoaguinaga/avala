"use client";

import Link from "next/link";
import { ArrowUpRight, Award, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge, type StatusTone } from "@/components/avala/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { ListCard, PageTitle, PanelGroup } from "@/features/teacher-panel/components/panel-ui";
import { shortDate } from "@/lib/dates-es";
import { missingSentence } from "@/lib/aula-rules";
import { cn } from "@/lib/utils";
import { EmptyState, OrgLine } from "./aula-ui";
import type { CertificatesData, StudentCertificate } from "../types";

const STATUS: Record<StudentCertificate["status"], { label: string; tone: StatusTone }> = {
  VALID: { label: "Válido", tone: "success" },
  EXPIRED: { label: "Vencido", tone: "warning" },
  REVOKED: { label: "Revocado", tone: "danger" },
  OBSERVED: { label: "Observado", tone: "warning" },
};

/** Certificados del alumno: emitidos (PDF, verificar, copiar enlace), en emisión y lo que falta. */
export function StudentCertificates({ data }: { data: CertificatesData }) {
  const empty =
    data.issued.length === 0 && data.waiting.length === 0 && data.inProgress.length === 0;
  return (
    <>
      <PageTitle>Certificados</PageTitle>
      {empty && (
        <EmptyState title="Aún no tienes certificados">
          Cuando completes un curso y la organización emita tu certificado, aparecerá aquí con su
          código de verificación.
        </EmptyState>
      )}

      {data.issued.length > 0 && (
        <PanelGroup title="Emitidos" aside={`${data.issued.length}`}>
          <div className="grid gap-[5px] md:grid-cols-2">
            {data.issued.map((c) => (
              <CertificateCard key={c.code} c={c} />
            ))}
          </div>
        </PanelGroup>
      )}

      {data.waiting.length > 0 && (
        <PanelGroup title="En emisión">
          <ListCard className="divide-border divide-y">
            {data.waiting.map((w) => (
              <div key={w.slug} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-foreground text-[14px] font-medium">{w.title}</span>
                  <OrgLine org={w.org} />
                </div>
                <StatusBadge label="La organización lo está emitiendo" tone="info" />
              </div>
            ))}
          </ListCard>
        </PanelGroup>
      )}

      {data.inProgress.length > 0 && (
        <PanelGroup title="Para certificarte">
          <ListCard className="divide-border divide-y">
            {data.inProgress.map((p) => (
              <Link
                key={p.slug}
                href={`/aula/cursos/${p.slug}/notas`}
                className="hover:bg-muted/60 flex flex-wrap items-center gap-3 px-4 py-3 transition-colors"
              >
                <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1">
                  <span className="text-foreground text-[14px] font-medium">{p.title}</span>
                  <span className="text-muted-foreground text-[13px]">
                    {p.missing.length > 0
                      ? `Te falta: ${missingSentence(p.missing)}`
                      : "Sin requisitos definidos"}
                  </span>
                </div>
                <span className="text-foreground text-[13px] font-medium">Ver notas</span>
              </Link>
            ))}
          </ListCard>
        </PanelGroup>
      )}
    </>
  );
}

function CertificateCard({ c }: { c: StudentCertificate }) {
  const status = STATUS[c.status];
  const valid = c.status === "VALID";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.verifyUrl);
      toast.success("Enlace de verificación copiado");
    } catch {
      toast.error("No se pudo copiar. Copia el código: " + c.code);
    }
  };
  return (
    <article
      className={cn(
        "bg-popover border-border flex flex-col gap-3 rounded-[var(--radius-md)] border p-4",
        !valid && "opacity-90",
      )}
      style={{ boxShadow: `inset 3px 0 0 ${c.org.accentColor}` }}
    >
      <div className="flex items-start gap-2">
        <OrgLine org={c.org} />
        <span className="flex-1" />
        <StatusBadge label={status.label} tone={status.tone} />
      </div>
      <div className="flex items-start gap-3">
        <Award aria-hidden className="text-muted-foreground mt-0.5 size-5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-foreground text-[16px] font-medium leading-[1.3]">{c.courseTitle}</h3>
          <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
            {[
              `Emitido el ${shortDate(new Date(c.issuedAt))}`,
              c.hours > 0 ? `${c.hours} h` : null,
              c.grade != null ? `nota ${c.grade}/20` : null,
              c.expiresAt ? `vence el ${shortDate(new Date(c.expiresAt))}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-foreground font-mono text-[13px]">{c.code}</p>
          {c.status === "REVOKED" && c.revocationReason && (
            <p className="text-danger-foreground text-[13px]">Motivo: {c.revocationReason}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {valid && (
          <a href={c.pdfUrl} className={buttonVariants({ size: "sm" })}>
            <Download aria-hidden className="size-4" /> Descargar PDF
          </a>
        )}
        <a
          href={c.verifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Verificar <ArrowUpRight aria-hidden className="size-4" />
        </a>
        {valid && (
          <button
            type="button"
            onClick={copy}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <Copy aria-hidden className="size-4" /> Copiar enlace
          </button>
        )}
      </div>
    </article>
  );
}
