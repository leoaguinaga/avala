import { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Search,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { PublicNav } from "@/components/avala/public-nav";
import { PublicFooter } from "@/components/avala/public-footer";
import { StatusBadge } from "@/components/avala/status-badge";
import { OrgMark } from "@/components/avala/org-mark";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";
import { buttonVariants } from "@/components/ui/button";
import { checkRateLimit } from "@/server/rate-limit";
import {
  getVerificationByCode,
  recordCertificateVerification,
} from "@/server/services/verification.service";
import { normalizeCertificateCode } from "@/lib/certificate-code";
import { VerificationSearchForm } from "@/features/verification/components/verification-search-form";
import { CopyCodeButton } from "@/features/verification/components/copy-code-button";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ codigo: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  const decoded = decodeURIComponent(codigo);

  return {
    title: `Verificación ${normalizeCertificateCode(decoded) || decoded}`,
    description:
      "Consulta oficial de autenticidad y vigencia de certificado emitido con Avala.",
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}

function getClientIp(hdrs: Headers): string {
  const cfIp = hdrs.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return hdrs.get("x-real-ip") || "unknown";
}

export default async function VerificationPage({ params }: PageProps) {
  const { codigo } = await params;
  const rawCode = decodeURIComponent(codigo);
  const reqHeaders = await headers();
  const ip = getClientIp(reqHeaders);

  const rate = checkRateLimit(`verify:${ip}`, 30, 60_000);

  if (!rate.allowed) {
    return (
      <>
        <PublicNav
          brand={{ type: "avala", href: "/" }}
          links={[
            { label: "Producto", href: "/#producto" },
            { label: "Para quién", href: "/#para-quien" },
          ]}
          actions={[
            { label: "Verificar otro código", href: "/v", variant: "secondary" },
          ]}
        />
        <main className="mx-auto flex w-full max-w-[600px] flex-1 flex-col justify-center px-5 py-16">
          <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-warning-subtle text-warning">
            <ShieldAlert className="size-7" aria-hidden="true" />
          </div>
          <StatusBadge label="Límite temporal" tone="warning" className="w-fit mb-3" />
          <h1 className="type-display-l text-foreground mb-3">
            Demasiadas consultas en poco tiempo
          </h1>
          <p className="text-[16px] leading-[1.5] text-muted-foreground mb-6">
            Por seguridad aceptamos hasta 30 consultas por minuto desde una misma conexión. Espera unos segundos e intenta nuevamente.
          </p>
          <Link href="/v" className={buttonVariants({ variant: "secondary" })}>
            Volver al buscador
          </Link>
        </main>
        <PublicFooter />
      </>
    );
  }

  const cert = await getVerificationByCode(rawCode);

  if (cert) {
    await recordCertificateVerification(cert.id, reqHeaders);
  }

  // Estado V3: No encontrado
  if (!cert) {
    return (
      <>
        <PublicNav
          brand={{ type: "avala", href: "/" }}
          links={[
            { label: "Producto", href: "/#producto" },
            { label: "Para quién", href: "/#para-quien" },
          ]}
          actions={[
            { label: "Verificar otro código", href: "/v", variant: "secondary" },
          ]}
        />

        <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center px-5 py-14 md:py-20">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Search className="size-[26px]" aria-hidden="true" />
          </div>

          <StatusBadge
            label="No encontrado"
            tone="neutral"
            className="w-fit mb-3"
          />

          <h1 className="type-display-l text-foreground mb-3">
            No encontramos ese código
          </h1>
          <p className="text-[16px] leading-[1.5] text-muted-foreground mb-7">
            Revisa que esté completo (por ejemplo{" "}
            <span className="font-mono text-foreground">AVL-7Q4K-2M9X</span>) o
            escanea el QR del certificado.
          </p>

          <VerificationSearchForm
            initialValue={rawCode}
            label="Código del certificado"
            buttonLabel="Verificar"
          />
        </main>

        <PublicFooter />
      </>
    );
  }

  // Estado V2: Revocado
  if (cert.state === "REVOKED") {
    const contactHref = cert.organization.contactEmail
      ? `mailto:${cert.organization.contactEmail}?subject=${encodeURIComponent(`Consulta certificado ${cert.code}`)}`
      : cert.organization.slug
        ? `/o/${cert.organization.slug}`
        : "/v";

    return (
      <>
        <PublicNav
          brand={{ type: "avala", href: "/" }}
          links={[
            { label: "Producto", href: "/#producto" },
            { label: "Para quién", href: "/#para-quien" },
          ]}
          actions={[
            { label: "Verificar otro código", href: "/v", variant: "secondary" },
          ]}
        />

        <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col px-5 py-12 md:py-16 gap-6">
          <div className="flex flex-col items-start gap-3">
            <div className="flex size-14 items-center justify-center rounded-full bg-danger-subtle text-danger">
              <X className="size-[26px]" aria-hidden="true" />
            </div>
            <StatusBadge label="Revocado" tone="danger" />
            <h1 className="type-display-l text-foreground">
              Este certificado ya no es válido
            </h1>
            <p className="text-[16px] leading-[1.5] text-muted-foreground">
              {cert.organization.name} lo revocó
              {cert.revokedAtFormatted ? ` el ${cert.revokedAtFormatted}` : ""}.{" "}
              Si te lo presentaron como vigente, consulta directamente con la organización.
            </p>
          </div>

          <GroupCard>
            <GroupHeader>
              <div className="flex items-center gap-2 min-w-0">
                <OrgMark
                  name={cert.organization.name}
                  accentColor={cert.organization.accentColor}
                  initials={cert.organization.initials}
                  logoUrl={cert.organization.logoUrl}
                  size="xs"
                />
                <span className="text-[14px] font-medium text-foreground truncate">
                  {cert.organization.name}
                </span>
              </div>
              <span className="text-[12px] text-muted-foreground shrink-0">
                emisor
              </span>
            </GroupHeader>
            <GroupList>
              <GroupRow>
                <span className="text-[14px] text-muted-foreground">
                  A nombre de
                </span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.holderName}
                </span>
              </GroupRow>
              <GroupRow>
                <span className="text-[14px] text-muted-foreground">Curso</span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.courseTitle}
                </span>
              </GroupRow>
              {cert.revokeReason && (
                <GroupRow className="items-start">
                  <span className="text-[14px] text-muted-foreground shrink-0">
                    Motivo
                  </span>
                  <span className="text-[14px] text-foreground text-right">
                    {cert.revokeReason}
                  </span>
                </GroupRow>
              )}
              <GroupRow>
                <span className="text-[14px] text-muted-foreground">Código</span>
                <CopyCodeButton code={cert.code} className="text-[12px]" />
              </GroupRow>
            </GroupList>
          </GroupCard>

          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={contactHref}
              className={buttonVariants({
                variant: "secondary",
                className: "w-full sm:w-auto",
              })}
            >
              <FileText className="size-4" aria-hidden="true" />
              <span>Contactar a {cert.organization.name}</span>
            </a>
            <Link
              href={`/v/${encodeURIComponent(cert.code)}/pdf`}
              target="_blank"
              className={buttonVariants({
                variant: "ghost",
                className: "w-full sm:w-auto",
              })}
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Ver PDF con sello de revocado</span>
            </Link>
          </div>
        </main>

        <PublicFooter />
      </>
    );
  }

  // Estado V5: Válido o Vencido
  const isExpired = cert.state === "EXPIRED";

  return (
    <>
      <PublicNav
        brand={{ type: "avala", href: "/" }}
        links={[
          { label: "Producto", href: "/#producto" },
          { label: "Para quién", href: "/#para-quien" },
        ]}
        actions={[
          { label: "Verificar otro código", href: "/v", variant: "secondary" },
        ]}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row items-start gap-10 px-5 md:px-12 lg:px-[160px] pt-10 lg:pt-16 pb-24">
        {/* Columna principal: resultado + grupo del emisor */}
        <div className="flex flex-1 flex-col items-start gap-6 w-full min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full">
            <div
              className={
                isExpired
                  ? "flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  : "flex size-16 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success"
              }
            >
              {isExpired ? (
                <Clock className="size-[30px]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-[30px]" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col items-start gap-1 min-w-0">
              <StatusBadge
                label={isExpired ? "Vencido" : "Válido"}
                tone={isExpired ? "neutral" : "success"}
              />
              <h1 className="type-display-l md:type-display-xl text-foreground">
                {isExpired
                  ? "Este certificado ha vencido"
                  : "Este certificado es auténtico"}
              </h1>
            </div>
          </div>

          <p className="text-[18px] leading-[1.55] text-muted-foreground">
            {isExpired
              ? `Lo emitió ${cert.organization.name} el ${cert.issuedAtFormatted}, pero venció el ${cert.expiresAtFormatted}. Consultado el ${cert.verifiedAtFormatted}.`
              : `Lo emitió ${cert.organization.name} y sigue vigente. Verificado el ${cert.verifiedAtFormatted}.`}
          </p>

          <GroupCard>
            <GroupHeader className="flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <OrgMark
                  name={cert.organization.name}
                  accentColor={cert.organization.accentColor}
                  initials={cert.organization.initials}
                  logoUrl={cert.organization.logoUrl}
                  size="xs"
                />
                <span className="text-[14px] font-medium text-foreground truncate">
                  {cert.organization.legalName}
                </span>
              </div>
              <span className="text-[12px] text-muted-foreground tracking-[0.01em] whitespace-nowrap">
                {cert.organization.ruc
                  ? `emisor · RUC ${cert.organization.ruc}`
                  : "emisor"}
              </span>
            </GroupHeader>

            <GroupList>
              <GroupRow>
                <span className="text-[14px] text-muted-foreground">
                  A nombre de
                </span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.holderName}
                </span>
              </GroupRow>

              <GroupRow>
                <span className="text-[14px] text-muted-foreground">DNI</span>
                <span className="font-mono text-[14px] font-medium text-foreground">
                  {cert.documentMasked}
                </span>
              </GroupRow>

              <GroupRow>
                <span className="text-[14px] text-muted-foreground">Curso</span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.courseTitle}
                </span>
              </GroupRow>

              <GroupRow>
                <span className="text-[14px] text-muted-foreground">
                  {cert.grade !== null ? "Horas y nota" : "Horas"}
                </span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.grade !== null
                    ? `${cert.hours} h · ${cert.grade}/20`
                    : `${cert.hours} h`}
                </span>
              </GroupRow>

              <GroupRow>
                <span className="text-[14px] text-muted-foreground">
                  Emitido
                </span>
                <span className="text-[14px] font-medium text-foreground text-right">
                  {cert.issuedAtFormatted}
                </span>
              </GroupRow>

              {cert.expiresAtFormatted && (
                <GroupRow>
                  <span className="text-[14px] text-muted-foreground">
                    Vigencia
                  </span>
                  <span className="text-[14px] font-medium text-foreground text-right">
                    {isExpired
                      ? `Venció el ${cert.expiresAtFormatted}`
                      : `Hasta el ${cert.expiresAtFormatted}`}
                  </span>
                </GroupRow>
              )}

              <GroupRow className="py-2">
                <span className="text-[14px] text-muted-foreground">
                  Código
                </span>
                <CopyCodeButton code={cert.code} />
              </GroupRow>
            </GroupList>
          </GroupCard>

          <p className="text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
            ¿Algo no coincide? Escríbenos a{" "}
            <a
              href="mailto:verificacion@avala.pe"
              className="text-link hover:underline"
            >
              verificacion@avala.pe
            </a>{" "}
            con el código.
          </p>
        </div>

        {/* Columna lateral: miniatura + descarga PDF + ver perfil */}
        <aside className="flex w-full lg:w-[380px] shrink-0 flex-col gap-4">
          <div className="relative flex h-[268px] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[var(--radius-sm)] border border-border bg-popover p-5 text-center shadow-[0_4px_12px_-2px_rgba(11,18,32,0.08),0_2px_4px_rgba(11,18,32,0.05)]">
            <div
              aria-hidden="true"
              style={{ backgroundColor: cert.organization.accentColor }}
              className="absolute inset-x-0 top-0 h-1.5"
            />
            <div className="flex items-center gap-2">
              <OrgMark
                name={cert.organization.name}
                accentColor={cert.organization.accentColor}
                initials={cert.organization.initials}
                logoUrl={cert.organization.logoUrl}
                size="xs"
              />
              <span className="text-[12px] font-medium tracking-[0.01em] text-foreground">
                {cert.organization.name}
              </span>
            </div>
            <p className="type-h2 text-foreground line-clamp-2">
              {cert.holderName}
            </p>
            <p className="text-[12px] tracking-[0.01em] text-muted-foreground line-clamp-2">
              {cert.courseTitle}
            </p>
            <span className="mt-2 font-mono text-[11px] text-muted-foreground">
              {cert.code}
            </span>
          </div>

          <a
            href={`/v/${encodeURIComponent(cert.code)}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({
              variant: "default",
              className: "w-full",
            })}
          >
            <Download className="size-5" aria-hidden="true" />
            <span>Descargar PDF</span>
          </a>

          {cert.profileSlug && (
            <Link
              href={`/p/${cert.profileSlug}`}
              className={buttonVariants({
                variant: "secondary",
                className: "w-full",
              })}
            >
              <User className="size-5" aria-hidden="true" />
              <span>Ver perfil de {cert.holderFirstName}</span>
            </Link>
          )}
        </aside>
      </main>

      <PublicFooter />
    </>
  );
}
