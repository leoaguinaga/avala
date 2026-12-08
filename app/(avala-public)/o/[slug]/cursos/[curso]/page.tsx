import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Clock,
  FileText,
  Link2,
  Play,
  Video,
  ShieldCheck,
} from "lucide-react";
import { PublicNav } from "@/components/avala/public-nav";
import { PublicFooter } from "@/components/avala/public-footer";
import { StatusBadge } from "@/components/avala/status-badge";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";
import { RESOURCE_KIND_LABEL } from "@/lib/resource-links";
import { getOrganizationCourseBySlug } from "@/server/services/organization.service";
import { CourseEnrollCta } from "@/features/organizations/components/course-enroll-cta";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string; curso: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, curso } = await params;
  const detail = await getOrganizationCourseBySlug(slug, curso);

  if (!detail) {
    return {
      title: "Curso no encontrado",
    };
  }

  return {
    title: `${detail.course.title} — ${detail.organization.name}`,
    description: detail.course.summary,
  };
}

export default async function OrganizationCourseDetailPage({
  params,
}: PageProps) {
  const { slug, curso } = await params;
  const detail = await getOrganizationCourseBySlug(slug, curso);

  if (!detail) {
    notFound();
  }

  const { organization: org, course } = detail;

  const priceDisplay =
    course.pricePen !== null && course.pricePen > 0
      ? `S/ ${course.pricePen.toFixed(2)}`
      : "Gratuito";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary,
    provider: {
      "@type": "Organization",
      name: org.legalName || org.name,
      url: `https://avala.pe/o/${org.slug}`,
    },
  };

  return (
    <>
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
          { label: "Cursos", href: `/o/${org.slug}#cursos` },
          { label: "Verificar un certificado", href: "/v" },
        ]}
        actions={[
          { label: "Iniciar sesión", href: "/ingresar", variant: "secondary" },
        ]}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-8 px-5 md:px-12 lg:px-[160px] pt-8 md:pt-14 pb-24">
        <Link
          href={`/o/${org.slug}`}
          className="inline-flex w-fit items-center gap-1.5 text-[14px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Todos los cursos de {org.name}</span>
        </Link>

        <div className="flex flex-col lg:flex-row items-start gap-10">
          {/* Columna izquierda: información y temario */}
          <div className="flex flex-1 flex-col gap-8 min-w-0 w-full">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={course.category} tone="neutral" />
                {course.badge && (
                  <StatusBadge label={course.badge} tone="info" />
                )}
              </div>

              <h1 className="type-display-l md:type-display-xl text-foreground">
                {course.title}
              </h1>

              <p className="text-[18px] leading-[1.55] text-muted-foreground">
                {course.summary}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-[14px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden="true" />
                  <span>{course.hours} horas certificadas</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4" aria-hidden="true" />
                  <span>{course.lessonsCount} lecciones</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-success-foreground">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  <span>Certificado verificable</span>
                </span>
              </div>
            </div>

            {/* Temario agrupado */}
            <div className="flex flex-col gap-4">
              <h2 className="type-h2 text-foreground">Temario del curso</h2>
              {course.modules.map((mod, modIndex) => (
                <GroupCard key={mod.id}>
                  <GroupHeader>
                    <span className="flex items-baseline gap-3 min-w-0">
                      <span className="font-mono text-[12px] text-muted-foreground shrink-0">
                        Semana {String(modIndex + 1).padStart(2, "0")}
                      </span>
                      <span className="text-[14px] font-medium text-foreground truncate">
                        {mod.title}
                      </span>
                    </span>
                    <span className="text-[12px] text-muted-foreground shrink-0">
                      {mod.lessons.length}{" "}
                      {mod.lessons.length === 1 ? "recurso" : "recursos"}
                    </span>
                  </GroupHeader>
                  <GroupList>
                    {mod.lessons.map((lesson) => (
                      <GroupRow key={lesson.id}>
                        <div className="flex items-center gap-3 min-w-0">
                          {(() => {
                            const Icon =
                              lesson.kind === "LIVE"
                                ? Video
                                : lesson.kind === "DOCUMENT"
                                  ? FileText
                                  : lesson.kind === "LINK"
                                    ? Link2
                                    : Play;
                            return (
                              <Icon
                                className="size-3.5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                            );
                          })()}
                          <span className="text-[14px] text-foreground truncate">
                            {lesson.title}
                          </span>
                        </div>
                        <span className="font-mono text-[12px] text-muted-foreground shrink-0">
                          {lesson.kind === "LIVE"
                            ? "En vivo"
                            : lesson.durationMin > 0
                              ? `${lesson.durationMin} min`
                              : RESOURCE_KIND_LABEL[lesson.kind]}
                        </span>
                      </GroupRow>
                    ))}
                  </GroupList>
                </GroupCard>
              ))}
            </div>

            {/* Regla de certificación */}
            <GroupCard>
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  Cómo obtienes el certificado
                </span>
              </GroupHeader>
              <GroupList>
                <GroupRow>
                  <span className="text-[14px] text-muted-foreground">
                    Docente
                  </span>
                  <span className="text-[14px] font-medium text-foreground">
                    {course.instructorName}
                  </span>
                </GroupRow>
                <GroupRow>
                  <span className="text-[14px] text-muted-foreground">
                    Modalidad
                  </span>
                  <span className="text-[14px] font-medium text-foreground">
                    {course.modality}
                  </span>
                </GroupRow>
                {course.passingScore !== null && (
                  <GroupRow>
                    <span className="text-[14px] text-muted-foreground">
                      Nota mínima aprobatoria
                    </span>
                    <span className="font-mono text-[14px] font-medium text-foreground">
                      {course.passingScore} / 20
                    </span>
                  </GroupRow>
                )}
              </GroupList>
            </GroupCard>
          </div>

          {/* Columna derecha: resumen y solicitud */}
          <aside className="w-full lg:w-[360px] shrink-0 lg:sticky lg:top-[104px]">
            <GroupCard>
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  Matrícula
                </span>
                <span className="text-[12px] text-muted-foreground">
                  {course.level}
                </span>
              </GroupHeader>
              <GroupList>
                <div className="p-5 flex flex-col gap-5">
                  <div className="flex flex-col gap-1">
                    <span className="type-overline text-muted-foreground">
                      Inversión
                    </span>
                    <span className="type-display-l font-mono text-foreground">
                      {priceDisplay}
                    </span>
                    <span className="text-[12px] text-muted-foreground">
                      Pago por Yape, Plin o transferencia, confirmado por {org.name}.
                    </span>
                  </div>

                  <CourseEnrollCta
                    orgSlug={org.slug}
                    courseSlug={course.slug}
                  />

                  <div className="flex items-start gap-2 pt-2 border-t border-border text-[12px] text-muted-foreground">
                    <Award className="size-4 shrink-0 text-success" aria-hidden="true" />
                    <span>
                      Al aprobar recibes PDF oficial con código QR y enlace verificable emitido por {org.name}.
                    </span>
                  </div>
                </div>
              </GroupList>
            </GroupCard>
          </aside>
        </div>
      </main>

      <PublicFooter />
    </>
  );
}
