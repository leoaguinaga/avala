import { CheckCircle2, QrCode } from "lucide-react";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";

export function HeroVerificationMock() {
  return (
    <div
      aria-label="Vista previa de certificado y verificación desde celular"
      className="relative mx-auto w-full max-w-[520px] min-h-[480px] sm:min-h-[560px]"
    >
      {/* Certificado de fondo */}
      <div className="hidden sm:flex flex-col w-[430px] h-[300px] rounded-[var(--radius-sm)] border border-border bg-popover p-2.5 shadow-[0_2px_4px_rgba(11,18,32,0.06),0_4px_12px_rgba(11,18,32,0.08)] mt-10">
        <div
          style={{ borderColor: "#e8590c" }}
          className="flex flex-1 flex-col items-center gap-2 border px-6 pt-6 text-center"
        >
          <div className="flex items-center gap-2">
            <OrgMark
              name="Altura Segura SAC"
              accentColor="#e8590c"
              size="xs"
              className="size-[18px]"
            />
            <span className="text-[14px] font-medium text-foreground">
              Altura Segura SAC
            </span>
          </div>
          <span className="type-overline text-muted-foreground">
            CERTIFICADO DE APROBACIÓN
          </span>
          <p className="type-h1 text-foreground">Rosa Quispe Huamán</p>
          <p className="text-[12px] text-muted-foreground tracking-[0.01em]">
            Trabajo seguro en altura · Nivel 1
          </p>
          <div className="mt-1 flex size-[52px] items-center justify-center rounded-[4px] border border-foreground/80 bg-card text-foreground">
            <QrCode className="size-8" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Celular verificando */}
      <div className="sm:absolute sm:right-0 sm:top-[10px] mx-auto w-full max-w-[280px] sm:w-[270px] min-h-[510px] rounded-[38px] border-[6px] border-input bg-card px-[14px] pt-[24px] pb-6 shadow-[0_4px_8px_rgba(11,18,32,0.08),0_16px_32px_rgba(11,18,32,0.18)] flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <AvalaLogo showWordmark={false} size={18} />
          <span className="font-mono text-[11px] text-muted-foreground truncate">
            avala.pe/v/AVL-7Q4K-2M9X
          </span>
        </div>

        <div className="flex size-11 items-center justify-center rounded-full bg-success-subtle text-success">
          <CheckCircle2 className="size-[22px]" aria-hidden="true" />
        </div>

        <StatusBadge label="Válido" tone="success" className="w-fit" />

        <p className="type-h2 text-foreground">Este certificado es auténtico</p>

        <GroupCard className="rounded-[var(--radius-lg)]">
          <GroupHeader>
            <div className="flex items-center gap-2 min-w-0">
              <OrgMark
                name="Altura Segura SAC"
                accentColor="#e8590c"
                size="xs"
              />
              <span className="text-[14px] font-medium text-foreground truncate">
                Altura Segura SAC
              </span>
            </div>
          </GroupHeader>
          <GroupList className="text-[12px]">
            <GroupRow className="py-2 px-3">
              <span className="text-muted-foreground">A nombre de</span>
              <span className="font-medium text-foreground">Rosa Quispe</span>
            </GroupRow>
            <GroupRow className="py-2 px-3">
              <span className="text-muted-foreground">Curso</span>
              <span className="font-medium text-foreground">
                Trabajo seguro N1
              </span>
            </GroupRow>
            <GroupRow className="py-2 px-3">
              <span className="text-muted-foreground">Nota</span>
              <span className="font-medium text-foreground">16/20</span>
            </GroupRow>
            <GroupRow className="py-2 px-3">
              <span className="text-muted-foreground">Emitido</span>
              <span className="font-medium text-foreground">22 nov 2026</span>
            </GroupRow>
          </GroupList>
        </GroupCard>
      </div>
    </div>
  );
}
