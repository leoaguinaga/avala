import * as React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicNav } from "@/components/avala/public-nav";
import { OrgMark } from "@/components/avala/org-mark";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { getPublicOrganizationBySlug } from "@/server/services/organization.service";
import { OrgCatalogClient } from "@/features/organizations/components/org-catalog-client";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganizationBySlug(slug);

  if (!org) {
    return {
      title: "Organización no encontrada",
    };
  }

  return {
    title: `${org.name} — Cursos y certificados`,
    description:
      org.tagline ||
      `Catálogo de cursos con certificados verificables emitidos por ${org.name}.`,
  };
}

export default async function OrganizationCatalogPage({ params }: PageProps) {
  const { slug } = await params;
  const org = await getPublicOrganizationBySlug(slug);

  if (!org) {
    notFound();
  }

  const orgStyle = {
    "--org-accent": org.accentColor,
  } as React.CSSProperties;

  // Regla F2: si una cifra es menor que 10, no se muestra.
  const visibleStats = [
    org.stats.certificatesIssuedCount >= 10
      ? {
          value: org.stats.certificatesIssuedCount.toLocaleString("es-PE"),
          label: "certificados emitidos",
        }
      : null,
    org.stats.activeCoursesCount >= 10
      ? {
          value: org.stats.activeCoursesCount.toLocaleString("es-PE"),
          label: "cursos activos",
        }
      : null,
    org.stats.yearsIssuing >= 10
      ? {
          value: `Desde ${org.foundedYear}`,
          label: `${org.stats.yearsIssuing} años emitiendo`,
        }
      : null,
  ].filter(Boolean) as { value: string; label: string }[];

  const contactHref = org.contactEmail
    ? `mailto:${org.contactEmail}`
    : "/v";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.legalName || org.name,
    url: `https://avala.pe/o/${org.slug}`,
    description: org.tagline || undefined,
    ...(org.city ? { address: org.city } : {}),
  };

  return (
    <div style={orgStyle} className="flex flex-1 flex-col bg-card text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PublicNav
        brand={{
          type: "org",
          name: org.name,
          accentColor: org.accentColor,
          initials: org.initials,
          logoUrl: org.logoUrl,
          href: `/o/${org.slug}`,
        }}
        links={[
          { label: "Cursos", href: "#cursos" },
          { label: "Verificar un certificado", href: "/v" },
          { label: "Contacto", href: contactHref },
        ]}
        actions={[
          { label: "Iniciar sesión", href: "/ingresar", variant: "secondary" },
        ]}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-8 md:gap-10 px-5 md:px-12 lg:px-[200px] pt-8 md:pt-16 pb-24">
        {/* Identidad */}
        <section className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
          <OrgMark
            name={org.name}
            accentColor={org.accentColor}
            initials={org.initials}
            logoUrl={org.logoUrl}
            size="xl"
          />
          <div className="flex flex-col gap-2 min-w-0">
            <h1 className="type-display-l md:type-display-xl text-foreground">
              {org.name}
            </h1>
            {org.tagline && (
              <p className="text-[18px] leading-[1.55] text-muted-foreground">
                {org.tagline}
              </p>
            )}
          </div>
        </section>

        {/* Cifras reales (solo se muestran las >= 10) */}
        {visibleStats.length > 0 && (
          <section
            aria-label="Indicadores de la institución"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            {visibleStats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-muted px-5 py-4"
              >
                <span className="type-display-l text-foreground">
                  {stat.value}
                </span>
                <span className="text-[12px] tracking-[0.01em] text-muted-foreground">
                  {stat.label}
                </span>
              </div>
            ))}
          </section>
        )}

        {/* Catálogo filtrable */}
        <React.Suspense
          fallback={
            <div className="h-48 w-full rounded-[var(--radius-xl)] border border-border bg-muted animate-pulse" />
          }
        >
          <OrgCatalogClient orgSlug={org.slug} courses={org.courses} />
        </React.Suspense>

        {/* Pie de página discreto con Avala */}
        <div className="flex items-center justify-center gap-2 pt-4 text-[12px] text-muted-foreground">
          <AvalaLogo showWordmark={false} size={16} href="/" />
          <span>Cursos y certificados con Avala</span>
        </div>
      </main>
    </div>
  );
}
