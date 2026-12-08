import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { getSession } from "@/server/auth";
import { getOrganizationCourseBySlug } from "@/server/services/organization.service";
import { EnrollmentRequestForm } from "@/features/enrollment/components/enrollment-request-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; curso: string }>;
}): Promise<Metadata> {
  const { slug, curso } = await params;
  const detail = await getOrganizationCourseBySlug(slug, curso);
  if (!detail) {
    return { title: "Solicitar matrícula | Avala" };
  }
  return {
    title: `Matrícula · ${detail.course.title} | ${detail.organization.name}`,
    description: `Registra tus datos para matricularte en ${detail.course.title} con ${detail.organization.name}.`,
  };
}

export default async function MatricularCursoPage({
  params,
}: {
  params: Promise<{ slug: string; curso: string }>;
}) {
  const { slug, curso } = await params;
  const detail = await getOrganizationCourseBySlug(slug, curso);

  if (!detail) {
    notFound();
  }

  let defaultValues:
    | { fullName?: string; email?: string; documentNumber?: string }
    | undefined;

  try {
    const session = await getSession();
    if (session?.user?.id) {
      const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { name: true, email: true, documentNumber: true },
      });
      if (user) {
        defaultValues = {
          fullName: user.name,
          email: user.email,
          documentNumber: user.documentNumber ?? undefined,
        };
      }
    }
  } catch {
    defaultValues = undefined;
  }

  return (
    <EnrollmentRequestForm
      organization={{
        slug: detail.organization.slug,
        name: detail.organization.name,
        accentColor: detail.organization.accentColor,
        initials: detail.organization.initials,
        logoUrl: detail.organization.logoUrl,
      }}
      course={{
        id: detail.course.id,
        slug: detail.course.slug,
        title: detail.course.title,
        hours: detail.course.hours,
        level: detail.course.level,
        pricePen: detail.course.pricePen,
      }}
      defaultValues={defaultValues}
    />
  );
}
