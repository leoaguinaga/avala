import { getSession } from "@/server/auth";
import { getActivePanelKind } from "@/server/org-access";
import { redirect } from "next/navigation";
import {
  getStudentCertificatesCollection,
  getOrgCertificatesDashboard,
} from "@/server/services/certificate-management.service";
import { isStudentView } from "@/features/aula/load";
import { StudentCertificates } from "@/features/aula/components/student-certificates";
import { getStudentCertificates } from "@/server/services/student-aula.service";
import { CertificatesManagementView } from "@/features/certificates-management/components/certificates-management-view";
import { maskDocumentNumber } from "@/server/services/certificate.service";
import {
  StudentCertificateItem,
  EligibleEnrollmentItem,
} from "@/features/certificates-management/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Certificados" };

export default async function CampusCertificadosPage() {
  const session = await getSession();

  if (!session) {
    redirect("/ingresar?from=/aula/certificados");
  }

  // Alumno (plan 005): sus certificados y lo que le falta en los cursos en curso.
  if (await isStudentView()) {
    const data = await getStudentCertificates(session);
    return <StudentCertificates data={data} />;
  }

  // Emitir y revocar es solo de la organización; el docente ve sus propios certificados como alumno.
  if ((await getActivePanelKind(session)) !== "organization") {
    const rawCerts = await getStudentCertificatesCollection(session);
    const studentCertificates: StudentCertificateItem[] = rawCerts.map((c) => ({
      id: c.id,
      code: c.code,
      sha256: c.sha256,
      status: c.status,
      issuedAt: c.issuedAt.toISOString(),
      expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
      revocationReason: c.revocationReason,
      courseTitle: c.enrollment.course.title,
      courseSlug: c.enrollment.course.slug,
      hours: c.enrollment.course.hours,
      instructorName: c.enrollment.course.instructor.name,
      institution: c.enrollment.course.instructor.institution,
      studentName: session.user.name || "Estudiante",
      studentDocumentMasked: "72****03",
    }));

    return (
      <CertificatesManagementView
        role="STUDENT"
        studentCertificates={studentCertificates}
        eligibleEnrollments={[]}
      />
    );
  }

  // Organización
  const rawEnrollments = await getOrgCertificatesDashboard(session);
  const eligibleEnrollments: EligibleEnrollmentItem[] = rawEnrollments.map((enr) => ({
    enrollmentId: enr.id,
    studentId: enr.user.id,
    studentName: enr.user.name,
    studentEmail: enr.user.email,
    studentDocumentMasked: enr.user.documentNumber
      ? maskDocumentNumber(enr.user.documentNumber)
      : "Sin DNI",
    courseId: enr.course.id,
    courseTitle: enr.course.title,
    completedAt: enr.completedAt ? enr.completedAt.toISOString() : "",
    certificateCode: enr.certificate?.code || null,
    certificateStatus: enr.certificate?.status || null,
  }));

  return (
    <CertificatesManagementView
      role="INSTRUCTOR"
      studentCertificates={[]}
      eligibleEnrollments={eligibleEnrollments}
    />
  );
}
