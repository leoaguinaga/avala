import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, ChevronRight, Download, ShieldCheck } from "lucide-react";
import { PublicNav } from "@/components/avala/public-nav";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import {
  GroupCard,
  GroupHeader,
  GroupList,
} from "@/components/avala/group-card";
import { EmptyState } from "@/components/avala/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getPublicProfileBySlug } from "@/server/services/public-profile.service";
import { ShareProfileButton } from "@/features/public-profile/components/share-profile-button";
import { cn } from "@/lib/utils";

export const revalidate = 60;

interface PageProps {
  params: Promise<{ usuario: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { usuario } = await params;
  const profile = await getPublicProfileBySlug(decodeURIComponent(usuario));

  if (!profile) {
    return {
      title: "Perfil no disponible",
      robots: { index: false, follow: false },
    };
  }

  const description = [
    profile.headline,
    `${profile.stats.validCertificatesCount} certificados verificados con Avala.`,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title: `${profile.name} — Certificados verificados`,
    description,
    robots: profile.publicIndexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { usuario } = await params;
  const profile = await getPublicProfileBySlug(decodeURIComponent(usuario));

  if (!profile) {
    notFound();
  }

  const subtitleParts = [profile.headline, profile.city].filter(Boolean);

  return (
    <div className="flex flex-1 flex-col bg-card text-foreground">
      {/* Nav desktop (P1) */}
      <div className="hidden md:block">
        <PublicNav
          brand={{ type: "avala", href: "/" }}
          links={[
            { label: "Qué es Avala", href: "/" },
            { label: "Verificar certificado", href: "/v" },
          ]}
          actions={[
            { label: "Pedir una demo", href: "/#demo", variant: "secondary" },
          ]}
        />
      </div>

      {/* Barra mobile con URL en Mono (P1m) */}
      <header className="sticky top-0 z-50 flex md:hidden h-[64px] items-center justify-between gap-3 border-b border-border px-4 public-nav-translucent">
        <div className="flex items-center gap-2.5 min-w-0">
          <AvalaLogo showWordmark={false} size={26} href="/" />
          <span className="font-mono text-[13px] text-muted-foreground truncate">
            avala.pe/p/{profile.slug}
          </span>
        </div>
        <ShareProfileButton
          slug={profile.slug}
          name={profile.name}
          variant="icon"
        />
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 md:gap-8 px-5 md:px-16 lg:px-[280px] pt-6 md:pt-16 pb-20 md:pb-24">
        {/* Identidad */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 min-w-0">
            <div className="flex size-20 sm:size-24 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
              <span className="type-h1 text-foreground">{profile.initials}</span>
            </div>

            <div className="flex flex-col items-start gap-2 min-w-0">
              <h1 className="type-display-l md:type-display-xl text-foreground">
                {profile.name}
              </h1>
              {subtitleParts.length > 0 && (
                <p className="text-[16px] md:text-[18px] leading-[1.5] text-muted-foreground">
                  {subtitleParts.join(" · ")}
                </p>
              )}
              {profile.dniVerified && (
                <div className="inline-flex h-7 items-center gap-2 rounded-full bg-success-subtle pl-2.5 pr-3 text-[12px] font-medium text-success-foreground tracking-[0.01em]">
                  <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Identidad verificada con DNI</span>
                </div>
              )}
            </div>
          </div>

          {/* Acciones desktop */}
          <div className="hidden md:flex w-[240px] shrink-0 flex-col gap-2">
            <ShareProfileButton
              slug={profile.slug}
              name={profile.name}
              className="w-full"
            />
            {profile.visibleCodes.length > 0 && (
              <a
                href={`/p/${encodeURIComponent(profile.slug)}/descargar`}
                className={buttonVariants({
                  variant: "secondary",
                  className: "w-full",
                })}
              >
                <Download className="size-5" aria-hidden="true" />
                <span>Descargar certificados</span>
              </a>
            )}
          </div>
        </section>

        {/* 3 cifras */}
        <section
          aria-label="Resumen de certificaciones"
          className="grid grid-cols-3 gap-2.5 md:gap-4"
        >
          <div className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-muted px-3.5 md:px-5 py-3 md:py-4">
            <span className="text-[28px] md:text-[38px] font-light leading-[1.08] tracking-[-0.025em] text-foreground">
              {profile.stats.validCertificatesCount}
            </span>
            <span className="text-[12px] tracking-[0.01em] text-muted-foreground">
              <span className="hidden sm:inline">certificados vigentes</span>
              <span className="sm:hidden">vigentes</span>
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-muted px-3.5 md:px-5 py-3 md:py-4">
            <span className="text-[28px] md:text-[38px] font-light leading-[1.08] tracking-[-0.025em] text-foreground">
              {profile.stats.institutionsCount}
            </span>
            <span className="text-[12px] tracking-[0.01em] text-muted-foreground">
              instituciones
            </span>
          </div>

          <div className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-muted px-3.5 md:px-5 py-3 md:py-4">
            <span className="text-[28px] md:text-[38px] font-light leading-[1.08] tracking-[-0.025em] text-foreground">
              {profile.stats.certifiedHours} h
            </span>
            <span className="text-[12px] tracking-[0.01em] text-muted-foreground">
              <span className="hidden sm:inline">de formación certificada</span>
              <span className="sm:hidden">certificadas</span>
            </span>
          </div>
        </section>

        {/* Certificados agrupados por organización */}
        {profile.groups.length === 0 ? (
          <EmptyState
            icon={<Award className="size-5" aria-hidden="true" />}
            title="Aún no hay certificados visibles"
            description="El titular todavía no ha habilitado certificados en este perfil público."
          />
        ) : (
          <div className="flex flex-col gap-6">
            {profile.groups.map((group) => (
              <GroupCard key={group.organizationId}>
                <GroupHeader>
                  <div className="flex items-center gap-2 min-w-0">
                    <OrgMark
                      name={group.name}
                      accentColor={group.accentColor}
                      initials={group.initials}
                      logoUrl={group.logoUrl}
                      size="xs"
                    />
                    <span className="text-[14px] font-medium text-foreground truncate">
                      {group.name}
                    </span>
                  </div>
                  <span className="text-[12px] text-muted-foreground tracking-[0.01em] shrink-0">
                    {group.certificates.length === 1
                      ? "1 certificado"
                      : `${group.certificates.length} certificados`}
                  </span>
                </GroupHeader>

                <GroupList>
                  {group.certificates.map((cert) => {
                    const isExpired = cert.state === "EXPIRED";
                    const metaText = isExpired
                      ? cert.expiresAtFormatted
                        ? `${cert.issuedAtFormatted} · venció ${cert.expiresAtFormatted}`
                        : `${cert.issuedAtFormatted} · vencido`
                      : [
                          cert.issuedAtFormatted,
                          `${cert.hours} h`,
                          cert.grade !== null ? `${cert.grade}/20` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ");

                    return (
                      <Link
                        key={cert.id}
                        href={`/v/${encodeURIComponent(cert.code)}`}
                        className={cn(
                          "group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          isExpired && "opacity-75"
                        )}
                      >
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-muted text-foreground">
                          <Award
                            className={cn(
                              "size-[18px]",
                              isExpired
                                ? "text-muted-foreground"
                                : "text-foreground"
                            )}
                            aria-hidden="true"
                          />
                        </div>

                        <div className="flex flex-1 flex-col gap-0.5 min-w-0">
                          <span
                            className={cn(
                              "text-[14px] font-medium leading-[1.3] group-hover:underline",
                              isExpired
                                ? "text-muted-foreground"
                                : "text-foreground"
                            )}
                          >
                            {cert.courseTitle}
                          </span>
                          <span className="text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
                            {metaText}
                          </span>
                        </div>

                        <StatusBadge
                          label={isExpired ? "Vencido" : "Válido"}
                          tone={isExpired ? "neutral" : "success"}
                        />

                        <ChevronRight
                          className="hidden sm:block size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}
                </GroupList>
              </GroupCard>
            ))}
          </div>
        )}

        {/* Acciones mobile al final (P1m) */}
        <div className="flex md:hidden flex-col gap-2 pt-2">
          <ShareProfileButton
            slug={profile.slug}
            name={profile.name}
            className="w-full"
          />
          {profile.visibleCodes.length > 0 && (
            <a
              href={`/p/${encodeURIComponent(profile.slug)}/descargar`}
              className={buttonVariants({
                variant: "secondary",
                className: "w-full",
              })}
            >
              <Download className="size-5" aria-hidden="true" />
              <span>Descargar certificados (ZIP)</span>
            </a>
          )}
        </div>

        {/* Pie legal de verificación */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-center text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
          <AvalaLogo showWordmark={false} size={16} href="/" />
          <span>
            Este perfil solo muestra certificados emitidos y verificados con Avala ·{" "}
            <span className="font-mono">avala.pe/p/{profile.slug}</span>
          </span>
        </div>
      </main>
    </div>
  );
}
