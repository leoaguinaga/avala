import { notFound } from "next/navigation";
import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { CertificateSettings } from "@/features/teacher-panel/components/certificate-settings";
import { isOrgAdmin } from "@/server/policies";
import { getCertificateSettings } from "@/server/services/course-admin.service";

export const metadata = { title: "Certificado · Panel" };

/** P3c · Certificado del curso: solo la organización (emite y firma los certificados). */
export default async function CertificadoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { access } = await requirePanelAccess();
  if (!isOrgAdmin(access)) notFound();
  const course = await requirePanelCourse(slug);
  const data = await getCertificateSettings(access, course);
  return (
    <CertificateSettings
      data={data}
      previewName={access.user.name || "Nombre del alumno"}
      courseTitle={course.title}
    />
  );
}
