"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Award,
  ShieldCheck,
  Download,
  AlertTriangle,
  Lock,
  Loader2,
  X,
  FileCheck,
  ShieldAlert,
  Search,
} from "lucide-react";
import { StudentCertificateItem, EligibleEnrollmentItem } from "../types";
import { issueCertificateAction, revokeCertificateAction } from "../actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { siteHref } from "@/lib/site-url";

interface CertificatesManagementViewProps {
  role: "STUDENT" | "INSTRUCTOR";
  studentCertificates: StudentCertificateItem[];
  eligibleEnrollments: EligibleEnrollmentItem[];
}

export function CertificatesManagementView({
  role,
  studentCertificates: initialCertificates,
  eligibleEnrollments: initialEnrollments,
}: CertificatesManagementViewProps) {
  const [studentCertificates] = useState(initialCertificates);
  const [eligibleEnrollments, setEligibleEnrollments] = useState(initialEnrollments);
  const [isPending, startTransition] = useTransition();

  // Instructor modals
  const [revokeModalItem, setRevokeModalItem] = useState<{
    code: string;
    studentName: string;
  } | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [instructorTab, setInstructorTab] = useState<"pending" | "issued">("pending");
  const [searchFilter, setSearchFilter] = useState("");

  const handleIssueCertificate = (enrollmentId: string, studentName: string) => {
    startTransition(async () => {
      const res = await issueCertificateAction(enrollmentId);
      if (!res.success) {
        toast.error(res.error || "Error al emitir certificado");
      } else {
        toast.success(`¡Certificado ${res.data?.code} emitido con éxito para ${studentName}!`);
        setEligibleEnrollments((prev) =>
          prev.map((e) =>
            e.enrollmentId === enrollmentId
              ? {
                  ...e,
                  certificateCode: res.data?.code || null,
                  certificateStatus: "VALID",
                }
              : e,
          ),
        );
      }
    });
  };

  const handleConfirmRevocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeModalItem) return;

    if (revokeReason.trim().length < 8) {
      toast.error("El motivo de revocación debe tener al menos 8 caracteres");
      return;
    }

    startTransition(async () => {
      const res = await revokeCertificateAction({
        code: revokeModalItem.code,
        reason: revokeReason.trim(),
      });

      if (!res.success) {
        toast.error(res.error || "Error al revocar certificado");
      } else {
        toast.success(`Certificado ${revokeModalItem.code} revocado oficialmente`);
        setEligibleEnrollments((prev) =>
          prev.map((e) =>
            e.certificateCode === revokeModalItem.code ? { ...e, certificateStatus: "REVOKED" } : e,
          ),
        );
        setRevokeModalItem(null);
        setRevokeReason("");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-4 sm:flex-row sm:items-center dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-6 w-6 text-[#FD761A]" />
            <h1 className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-white">
              {role === "STUDENT"
                ? "Mis Certificados y Credenciales Oficiales"
                : "Emisión y Auditoría de Certificados"}
            </h1>
          </div>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm dark:text-stone-400">
            {role === "STUDENT"
              ? "Documentos con firma criptográfica SHA-256 y código QR auditables conforme a la Ley 27269."
              : "Generación de diplomas oficiales en PDF con alta entropía y gestión de revocaciones en AuditLog."}
          </p>
        </div>
      </div>

      {/* 1. Vista de Estudiante */}
      {role === "STUDENT" && (
        <div className="space-y-6">
          {studentCertificates.length === 0 ? (
            <div className="shadow-2xs space-y-3 rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
              <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-orange-100 text-[#FD761A] dark:bg-orange-950/60">
                <Award className="size-6" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Aún no tienes certificados emitidos
              </h3>
              <p className="mx-auto max-w-sm text-xs text-stone-500">
                Completa el 100% de las lecciones de tus cursos y aprueba las tareas prácticas para
                que el docente emita tu diploma.
              </p>
              <div className="pt-2">
                <Link
                  href="/aula/cursos"
                  className="shadow-2xs inline-flex items-center gap-1.5 rounded-xl bg-[#FD761A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#e05d04]"
                >
                  <span>Ir a Mis Cursos</span>
                </Link>
              </div>
            </div>
          ) : (
            studentCertificates.map((cert) => (
              <div
                key={cert.code}
                className="shadow-2xs space-y-6 rounded-2xl border border-stone-200 bg-white p-6 transition-shadow hover:shadow-md sm:p-8 dark:border-stone-800 dark:bg-stone-900"
              >
                {/* Status bar */}
                <div className="flex flex-col justify-between gap-4 border-b border-stone-100 pb-4 sm:flex-row sm:items-center dark:border-stone-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
                        cert.status === "VALID"
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "border border-red-200 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300",
                      )}
                    >
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          cert.status === "VALID" ? "bg-emerald-600" : "bg-red-600",
                        )}
                      />
                      <span>{cert.status === "VALID" ? "Oficial Vigente" : "Revocado"}</span>
                    </span>

                    <span className="rounded-full border border-[#D5E3FD] bg-[#EFF4FF] px-3 py-1 font-mono text-xs font-bold text-[#0D1C2F] dark:border-stone-700 dark:bg-stone-800 dark:text-white">
                      {cert.code}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-stone-500">
                    <Lock className="h-3.5 w-3.5 text-[#FD761A]" />
                    <span className="max-w-xs truncate font-mono text-[11px]">
                      SHA: {cert.sha256.slice(0, 16)}...
                    </span>
                  </div>
                </div>

                {/* Course & Student Details */}
                <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-8">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#FD761A]">
                      {cert.institution || "Certifox Academy"}
                    </span>
                    <h2 className="text-lg font-bold text-stone-900 sm:text-xl dark:text-white">
                      {cert.courseTitle}
                    </h2>
                    <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                      Emitido para{" "}
                      <strong className="text-stone-900 dark:text-white">{cert.studentName}</strong>{" "}
                      • Doc. {cert.studentDocumentMasked} • Instructor: {cert.instructorName}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-stone-500">
                      <span>
                        Horas lectivas: <strong>{cert.hours} hrs</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Fecha de expedición:{" "}
                        <strong>{new Date(cert.issuedAt).toLocaleDateString("es-PE")}</strong>
                      </span>
                    </div>

                    {cert.status === "REVOKED" && (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        <strong>Motivo de revocación oficial:</strong> {cert.revocationReason}
                      </div>
                    )}
                  </div>

                  {/* Actions (AC-16: Ver y Descargar PDF) */}
                  <div className="flex flex-col gap-2.5 lg:col-span-4">
                    <a
                      href={`/api/v1/public/certificates/${cert.code}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shadow-2xs inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FD761A] px-4 text-xs font-bold text-white transition-colors hover:bg-[#e05d04] sm:text-sm"
                    >
                      <Download className="h-4 w-4" />
                      <span>Descargar PDF Oficial</span>
                    </a>

                    <Link
                      href={siteHref(`/v/${cert.code}`)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#FD761A]" />
                      <span>Auditar en Verificador Público</span>
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Vista de Docente (Emisión y Revocación) */}
      {role === "INSTRUCTOR" && (
        <div className="space-y-4">
          {/* Tabs */}
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200 pb-3 sm:flex-row sm:items-center dark:border-stone-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInstructorTab("pending")}
                className={cn(
                  "cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors",
                  instructorTab === "pending"
                    ? "bg-[#151B2A] text-white"
                    : "text-stone-500 hover:text-stone-900 dark:hover:text-white",
                )}
              >
                <span>
                  Por emitir ({eligibleEnrollments.filter((e) => !e.certificateCode).length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setInstructorTab("issued")}
                className={cn(
                  "cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-colors",
                  instructorTab === "issued"
                    ? "bg-[#151B2A] text-white"
                    : "text-stone-500 hover:text-stone-900 dark:hover:text-white",
                )}
              >
                <span>
                  Emitidos & Revocaciones (
                  {eligibleEnrollments.filter((e) => e.certificateCode).length})
                </span>
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                placeholder="Buscar por alumno o curso..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-60 rounded-lg border border-stone-200 bg-white py-1.5 pl-9 pr-3 text-xs text-stone-900 outline-none focus:ring-1 focus:ring-[#FD761A] dark:border-stone-700 dark:bg-stone-900 dark:text-white"
              />
            </div>
          </div>

          {/* Table */}
          <div className="shadow-2xs overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="h-10 border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-800/50">
                    <th className="px-4 py-2">Estudiante</th>
                    <th className="px-4 py-2">Curso Aprobado</th>
                    <th className="px-4 py-2">Fecha Finalización</th>
                    <th className="px-4 py-2">Certificado</th>
                    <th className="px-4 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs dark:divide-stone-800">
                  {eligibleEnrollments
                    .filter((item) =>
                      instructorTab === "pending"
                        ? !item.certificateCode
                        : Boolean(item.certificateCode),
                    )
                    .filter(
                      (item) =>
                        item.studentName.toLowerCase().includes(searchFilter.toLowerCase()) ||
                        item.courseTitle.toLowerCase().includes(searchFilter.toLowerCase()) ||
                        (item.certificateCode &&
                          item.certificateCode.toLowerCase().includes(searchFilter.toLowerCase())),
                    )
                    .map((item) => (
                      <tr
                        key={item.enrollmentId}
                        className="h-14 transition-colors hover:bg-stone-50/60 dark:hover:bg-stone-800/40"
                      >
                        <td className="px-4 py-2">
                          <div className="font-bold text-stone-900 dark:text-white">
                            {item.studentName}
                          </div>
                          <div className="font-mono text-[11px] text-stone-500">
                            {item.studentDocumentMasked} • {item.studentEmail}
                          </div>
                        </td>

                        <td className="max-w-xs truncate px-4 py-2 font-medium text-stone-800 dark:text-stone-200">
                          {item.courseTitle}
                        </td>

                        <td className="px-4 py-2 text-[11px] text-stone-500">
                          {item.completedAt
                            ? new Date(item.completedAt).toLocaleDateString("es-PE")
                            : "Completado"}
                        </td>

                        <td className="px-4 py-2">
                          {item.certificateCode ? (
                            <div className="space-y-1">
                              <span className="block font-mono font-bold text-[#FD761A]">
                                {item.certificateCode}
                              </span>
                              <span
                                className={cn(
                                  "inline-block rounded-full px-2 py-0.5 text-[10px] font-bold",
                                  item.certificateStatus === "VALID"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-red-50 text-red-700",
                                )}
                              >
                                {item.certificateStatus === "VALID" ? "Válido" : "Revocado"}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                              <FileCheck className="h-3.5 w-3.5" />
                              <span>Listo para emisión</span>
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-2 text-right">
                          {!item.certificateCode ? (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleIssueCertificate(item.enrollmentId, item.studentName)
                              }
                              className="shadow-2xs inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FD761A] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#e05d04] disabled:opacity-50"
                            >
                              <Award className="h-3.5 w-3.5" />
                              <span>Emitir certificado</span>
                            </button>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <a
                                href={`/api/v1/public/certificates/${item.certificateCode}/pdf`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 dark:text-stone-300"
                                title="Ver PDF con QR"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>PDF</span>
                              </a>

                              {item.certificateStatus === "VALID" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevokeModalItem({
                                      code: item.certificateCode!,
                                      studentName: item.studentName,
                                    })
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition-colors hover:bg-red-100"
                                  title="Revocar por auditoría"
                                >
                                  <ShieldAlert className="h-3.5 w-3.5" />
                                  <span>Revocar</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Reforzada de Revocación (AC-17) */}
      {revokeModalItem && (
        <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 dark:border-stone-800">
              <div className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Revocar Certificado Oficial
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRevokeModalItem(null)}
                className="cursor-pointer rounded-lg p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              <p>
                Estás a punto de revocar el certificado <strong>{revokeModalItem.code}</strong> de{" "}
                <strong>{revokeModalItem.studentName}</strong>.
              </p>
              <p className="text-[11px] text-red-600 dark:text-red-400">
                Esta acción impactará inmediatamente la verificación pública con QR y quedará
                registrada en AuditLog.
              </p>
            </div>

            <form onSubmit={handleConfirmRevocation} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Motivo de Revocación Obligatorio (AC-17)
                </label>
                <textarea
                  required
                  rows={3}
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="Ej. Recertificación anual vencida, falta técnica grave o documento anulado por auditoría..."
                  className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs text-stone-900 outline-none focus:ring-2 focus:ring-red-500 dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRevokeModalItem(null)}
                  className="cursor-pointer rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Revocando...</span>
                    </>
                  ) : (
                    <span>Confirmar Revocación</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
