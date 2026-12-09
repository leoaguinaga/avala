"use client";

import { useState } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  Filter,
  Check,
  UserCheck,
  Loader2,
  X,
  AlertTriangle,
} from "lucide-react";
import { confirmPaymentAction } from "@/features/catalog/actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export interface EnrollmentItem {
  id: string;
  studentName: string;
  studentEmail: string;
  documentMasked: string;
  courseId: string;
  courseTitle: string;
  status: "PENDING" | "OBSERVED" | "ACTIVE" | "COMPLETED";
  createdAt: string;
  activatedAt: string | null;
  completedAt: string | null;
  hasCertificate: boolean;
  certificateCode: string | null;
}

interface InstructorStudentsViewProps {
  initialEnrollments: EnrollmentItem[];
  instructorName: string;
}

export function InstructorStudentsView({
  initialEnrollments,
  instructorName,
}: InstructorStudentsViewProps) {
  const [enrollments, setEnrollments] = useState(initialEnrollments);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedEnrollment, setSelectedEnrollment] = useState<EnrollmentItem | null>(null);
  const [confirmNote, setConfirmNote] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);

  // Filtros
  const filteredEnrollments = enrollments.filter((enr) => {
    const matchesSearch =
      enr.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enr.studentEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enr.courseTitle.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "ALL" || enr.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Métricas
  const totalStudents = enrollments.length;
  const pendingCount = enrollments.filter((e) => e.status === "PENDING").length;
  const activeCount = enrollments.filter((e) => e.status === "ACTIVE").length;
  const completedCount = enrollments.filter((e) => e.status === "COMPLETED").length;

  const handleOpenConfirmModal = (enrollment: EnrollmentItem) => {
    setSelectedEnrollment(enrollment);
    setConfirmNote("Abono verificado vía Yape / Transferencia bancaria");
  };

  const handleConfirmPayment = async () => {
    if (!selectedEnrollment) return;
    setIsConfirming(true);

    try {
      const result = await confirmPaymentAction({
        enrollmentId: selectedEnrollment.id,
        note: confirmNote,
      });

      if (!result.success) {
        toast.error(result.error || "No se pudo confirmar el pago");
        setIsConfirming(false);
        return;
      }

      const mail = "accessEmail" in result ? result.accessEmail : null;
      if (mail === "failed") {
        toast.warning(
          "Pago confirmado, pero no pudimos enviarle el correo de acceso al alumno. Inténtalo más tarde.",
        );
      } else {
        toast.success(
          mail === "invitation"
            ? "Pago confirmado. Le enviamos al alumno un correo para crear su contraseña."
            : mail === "access"
              ? "Pago confirmado. Le avisamos al alumno que su curso está habilitado."
              : "Pago confirmado y matrícula activada.",
        );
      }

      // Actualizar estado local
      setEnrollments((prev) =>
        prev.map((item) =>
          item.id === selectedEnrollment.id
            ? { ...item, status: "ACTIVE", activatedAt: new Date().toISOString() }
            : item,
        ),
      );

      setSelectedEnrollment(null);
    } catch {
      toast.error("Error al procesar la confirmación");
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-white">
            Gestión de Alumnos y Matrículas
          </h1>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm dark:text-stone-400">
            Revisa solicitudes pendientes, confirma pagos manuales y supervisa las cohortes
            asignadas.
          </p>
        </div>
      </div>

      {/* Tarjetas de Métricas */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="shadow-2xs rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500">Total Solicitudes</p>
          <p className="mt-1 text-2xl font-bold text-stone-900 dark:text-white">{totalStudents}</p>
        </div>

        <div className="shadow-2xs rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/50 dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Por Confirmar
            </p>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400">
            {pendingCount}
          </p>
        </div>

        <div className="shadow-2xs rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500">En Curso (Activos)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {activeCount}
          </p>
        </div>

        <div className="shadow-2xs rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-semibold text-stone-500">Completados</p>
          <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
            {completedCount}
          </p>
        </div>
      </div>

      {/* Filtros y Búsqueda */}
      <div className="shadow-2xs flex flex-col items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row dark:border-stone-800 dark:bg-stone-900">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Buscar por alumno, correo o curso..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 pl-9 pr-3 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#FD761A] dark:border-stone-700 dark:bg-stone-800 dark:text-white"
          />
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Filter className="h-4 w-4 text-stone-400" />
          <div className="flex items-center rounded-lg bg-stone-100 p-1 text-xs dark:bg-stone-800">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                statusFilter === "ALL"
                  ? "shadow-2xs bg-white text-stone-900 dark:bg-stone-900 dark:text-white"
                  : "text-stone-500 hover:text-stone-900",
              )}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("PENDING")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                statusFilter === "PENDING"
                  ? "shadow-2xs bg-white text-amber-700 dark:bg-stone-900 dark:text-amber-400"
                  : "text-stone-500 hover:text-stone-900",
              )}
            >
              Pendientes ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("ACTIVE")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                statusFilter === "ACTIVE"
                  ? "shadow-2xs bg-white text-emerald-700 dark:bg-stone-900 dark:text-emerald-400"
                  : "text-stone-500 hover:text-stone-900",
              )}
            >
              Activos
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("COMPLETED")}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                statusFilter === "COMPLETED"
                  ? "shadow-2xs bg-white text-blue-700 dark:bg-stone-900 dark:text-blue-400"
                  : "text-stone-500 hover:text-stone-900",
              )}
            >
              Completados
            </button>
          </div>
        </div>
      </div>

      {/* Tabla de Matrículas */}
      <div className="shadow-2xs overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="h-10 border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-800/50">
                <th className="px-4 py-2">Estudiante</th>
                <th className="px-4 py-2">Documento</th>
                <th className="px-4 py-2">Curso</th>
                <th className="px-4 py-2">Fecha Registro</th>
                <th className="px-4 py-2">Estado</th>
                <th className="px-4 py-2 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs dark:divide-stone-800">
              {filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    No se encontraron matrículas con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((enr) => (
                  <tr
                    key={enr.id}
                    className="h-12 transition-colors hover:bg-stone-50/60 dark:hover:bg-stone-800/40"
                  >
                    <td className="px-4 py-2 font-medium text-stone-900 dark:text-white">
                      <div>
                        <p className="font-bold">{enr.studentName}</p>
                        <p className="text-[11px] font-normal text-stone-500">{enr.studentEmail}</p>
                      </div>
                    </td>
                    <td className="px-4 py-2 font-mono text-[11px] text-stone-600 dark:text-stone-400">
                      {enr.documentMasked}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2 text-stone-800 dark:text-stone-200">
                      {enr.courseTitle}
                    </td>
                    <td className="px-4 py-2 text-[11px] text-stone-500">
                      {new Date(enr.createdAt).toLocaleDateString("es-PE")}
                    </td>
                    <td className="px-4 py-2">
                      {enr.status === "PENDING" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          <span>Pendiente</span>
                        </span>
                      )}
                      {enr.status === "OBSERVED" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          <AlertTriangle className="h-3 w-3" />
                          <span>Observado</span>
                        </span>
                      )}
                      {enr.status === "ACTIVE" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <Check className="h-3 w-3" />
                          <span>Pago confirmado</span>
                        </span>
                      )}
                      {enr.status === "COMPLETED" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Completado</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {enr.status === "PENDING" || enr.status === "OBSERVED" ? (
                        <button
                          type="button"
                          onClick={() => handleOpenConfirmModal(enr)}
                          className="shadow-2xs inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FD761A] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#e05d04]"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Confirmar pago</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-stone-400">Habilitado</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Confirmación de Pago (AC-12 / R6 / RF-06) */}
      {selectedEnrollment && (
        <div
          role="dialog"
          aria-modal="true"
          className="backdrop-blur-xs animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 duration-150"
          onClick={() => !isConfirming && setSelectedEnrollment(null)}
        >
          <div
            className="relative w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-[#FD761A]">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight text-stone-900">
                    Confirmación de Pago y Matrícula
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Activará el aula virtual para el alumno
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setSelectedEnrollment(null)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Alumno:</span>
                <span className="font-bold text-stone-900">{selectedEnrollment.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Correo:</span>
                <span className="font-mono text-stone-700">{selectedEnrollment.studentEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Curso:</span>
                <span className="max-w-[200px] truncate text-right font-semibold text-stone-900">
                  {selectedEnrollment.courseTitle}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Responsable:</span>
                <span className="font-medium text-stone-900">{instructorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Fecha de confirmación:</span>
                <span className="font-mono text-stone-900">
                  {new Date().toLocaleDateString("es-PE")}{" "}
                  {new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="confirmNote" className="text-xs font-semibold text-stone-700">
                Nota de auditoría (opcional)
              </label>
              <input
                id="confirmNote"
                type="text"
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
                placeholder="Ej. Transferencia BCP verificada en banca móvil"
                className="h-9 w-full rounded-lg border border-stone-200 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#FD761A]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setSelectedEnrollment(null)}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={handleConfirmPayment}
                className="shadow-xs inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FD761A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#e05d04] disabled:opacity-60"
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Activando...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Habilitar Acceso al Aula</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
