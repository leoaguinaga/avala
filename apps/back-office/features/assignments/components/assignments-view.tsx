"use client";

import { useState, useTransition } from "react";
import {
  FileCheck,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Send,
  Award,
  Loader2,
  X,
} from "lucide-react";
import { StudentAssignmentItem, InstructorSubmissionItem } from "../types";
import { submitAssignmentAction, gradeAssignmentAction } from "@/features/assignments/actions";
import { toast } from "sonner";

interface AssignmentsViewProps {
  role: "STUDENT" | "INSTRUCTOR";
  studentAssignments: StudentAssignmentItem[];
  instructorSubmissions: InstructorSubmissionItem[];
}

export function AssignmentsView({
  role,
  studentAssignments: initialStudentAssignments,
  instructorSubmissions: initialInstructorSubmissions,
}: AssignmentsViewProps) {
  const [studentAssignments, setStudentAssignments] = useState(initialStudentAssignments);
  const [instructorSubmissions, setInstructorSubmissions] = useState(initialInstructorSubmissions);
  const [isPending, startTransition] = useTransition();

  // Student submission modal state
  const [selectedAssignment, setSelectedAssignment] = useState<StudentAssignmentItem | null>(null);
  const [submissionContent, setSubmissionContent] = useState("");

  // Instructor grading modal state
  const [selectedSubmission, setSelectedSubmission] = useState<InstructorSubmissionItem | null>(
    null,
  );
  const [gradeScore, setGradeScore] = useState<number>(16);
  const [gradeFeedback, setGradeFeedback] = useState("");

  const handleOpenStudentModal = (item: StudentAssignmentItem) => {
    setSelectedAssignment(item);
    setSubmissionContent(item.submission?.contentUrlOrText || "");
  };

  const handleOpenInstructorModal = (sub: InstructorSubmissionItem) => {
    setSelectedSubmission(sub);
    setGradeScore(sub.score ?? sub.passingScore);
    setGradeFeedback(sub.feedback || "");
  };

  // Submit action by student
  const handleSubmitAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;

    if (submissionContent.trim().length < 5) {
      toast.error("El contenido debe tener al menos 5 caracteres");
      return;
    }

    startTransition(async () => {
      const res = await submitAssignmentAction({
        enrollmentId: selectedAssignment.enrollmentId,
        assessmentId: selectedAssignment.id,
        contentUrlOrText: submissionContent.trim(),
      });

      if (!res.success) {
        toast.error(res.error || "Error al enviar la entrega");
      } else {
        toast.success("¡Tarea enviada con éxito para revisión!");
        setStudentAssignments((prev) =>
          prev.map((a) =>
            a.id === selectedAssignment.id
              ? {
                  ...a,
                  submission: {
                    id: res.data?.submissionId || "temp",
                    contentUrlOrText: submissionContent.trim(),
                    score: null,
                    status: "PENDING",
                    feedback: null,
                    submittedAt: new Date().toISOString(),
                    gradedAt: null,
                  },
                }
              : a,
          ),
        );
        setSelectedAssignment(null);
      }
    });
  };

  // Grade action by instructor (AC-14)
  const handleGradeSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;

    if (gradeScore < 0 || gradeScore > 20 || isNaN(gradeScore)) {
      toast.error("La nota debe estar en la escala de 0 a 20");
      return;
    }

    startTransition(async () => {
      const res = await gradeAssignmentAction({
        submissionId: selectedSubmission.id,
        score: Number(gradeScore),
        feedback: gradeFeedback,
      });

      if (!res.success) {
        toast.error(res.error || "Error al registrar la calificación");
      } else {
        toast.success(
          `Entrega calificada con nota ${gradeScore}/20 (${
            gradeScore >= selectedSubmission.passingScore ? "Aprobada" : "Desaprobada"
          })`,
        );
        if (res.data?.courseJustCompleted) {
          toast.success("🎯 ¡El estudiante ha completado el 100% de los requisitos del curso!");
        }

        setInstructorSubmissions((prev) =>
          prev.map((sub) =>
            sub.id === selectedSubmission.id
              ? {
                  ...sub,
                  score: Number(gradeScore),
                  feedback: gradeFeedback,
                  status: gradeScore >= selectedSubmission.passingScore ? "APPROVED" : "REJECTED",
                  gradedAt: new Date().toISOString(),
                }
              : sub,
          ),
        );
        setSelectedSubmission(null);
      }
    });
  };

  const isUrl = (text: string) => {
    return text.startsWith("http://") || text.startsWith("https://");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-white">
            {role === "STUDENT" ? "Tareas & Rúbricas Prácticas" : "Bandeja de Calificación Docente"}
          </h1>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm dark:text-stone-400">
            {role === "STUDENT"
              ? "Entrega de informes técnicos, checklists operativos y proyectos de fin de módulo."
              : "Revisión de informes técnicos, asignación de notas (0-20) y retroalimentación pedagógica."}
          </p>
        </div>
      </div>

      {/* 1. Vista de Estudiante */}
      {role === "STUDENT" && (
        <div className="space-y-4">
          {studentAssignments.length === 0 ? (
            <div className="shadow-2xs space-y-3 rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
              <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-orange-100 text-[#FD761A] dark:bg-orange-950/60">
                <FileCheck className="size-6" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                No tienes evaluaciones prácticas pendientes
              </h3>
              <p className="mx-auto max-w-sm text-xs text-stone-500">
                Asegúrate de estar matriculado en cursos activos para ver las rúbricas y proyectos
                requeridos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {studentAssignments.map((item) => {
                const sub = item.submission;
                const isPendingReview = sub && sub.status === "PENDING";
                const isApproved = sub && sub.status === "APPROVED";
                const isRejected = sub && sub.status === "REJECTED";

                return (
                  <article
                    key={item.id}
                    className="shadow-2xs flex flex-col justify-between space-y-4 rounded-2xl border border-stone-200 bg-white p-5 transition-shadow hover:shadow-md dark:border-stone-800 dark:bg-stone-900"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FD761A] dark:bg-orange-950/60">
                          {item.courseTitle}
                        </span>

                        {/* Status Badge */}
                        {!sub && (
                          <span className="inline-flex items-center gap-1 rounded bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                            <Clock className="h-3 w-3 text-stone-400" />
                            <span>Sin entregar</span>
                          </span>
                        )}
                        {isPendingReview && (
                          <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            <Clock className="h-3 w-3" />
                            <span>En revisión</span>
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Aprobado • {sub.score}/20</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                            <XCircle className="h-3 w-3" />
                            <span>Observado • {sub.score}/20</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold leading-snug text-stone-900 sm:text-base dark:text-white">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="line-clamp-3 text-xs text-stone-500">{item.description}</p>
                      )}

                      {/* Submitted preview */}
                      {sub && (
                        <div className="space-y-1 rounded-xl border border-stone-200/80 bg-stone-50 p-3 text-xs dark:border-stone-700 dark:bg-stone-800/50">
                          <span className="block text-[10px] font-bold uppercase text-stone-400">
                            Tu entrega enviada:
                          </span>
                          {isUrl(sub.contentUrlOrText) ? (
                            <a
                              href={sub.contentUrlOrText}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 break-all font-mono text-[#FD761A] hover:underline"
                            >
                              <span>{sub.contentUrlOrText}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <p className="line-clamp-2 break-all font-mono text-[11px] text-stone-700 dark:text-stone-300">
                              {sub.contentUrlOrText}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Instructor feedback */}
                      {sub?.feedback && (
                        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs dark:border-amber-900/60 dark:bg-amber-950/40">
                          <span className="block text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                            Comentarios del Docente:
                          </span>
                          <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                            {sub.feedback}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-stone-100 pt-3 dark:border-stone-800">
                      <span className="text-[11px] text-stone-400">
                        Nota mínima: <strong>{item.passingScore}/20</strong>
                      </span>

                      {!isApproved ? (
                        <button
                          type="button"
                          onClick={() => handleOpenStudentModal(item)}
                          className="shadow-2xs inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FD761A] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#e05d04]"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{sub ? "Editar entrega" : "Entregar tarea"}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                          <Award className="h-4 w-4" />
                          <span>Acreditación válida</span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Vista de Docente (Calificación) */}
      {role === "INSTRUCTOR" && (
        <div className="space-y-4">
          <div className="shadow-2xs overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="h-10 border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-800/50">
                    <th className="px-4 py-2">Estudiante</th>
                    <th className="px-4 py-2">Curso / Tarea</th>
                    <th className="px-4 py-2">Entrega</th>
                    <th className="px-4 py-2">Fecha</th>
                    <th className="px-4 py-2">Nota / Estado</th>
                    <th className="px-4 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs dark:divide-stone-800">
                  {instructorSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-stone-400">
                        No hay entregas registradas por los alumnos en tus cursos.
                      </td>
                    </tr>
                  ) : (
                    instructorSubmissions.map((sub) => (
                      <tr
                        key={sub.id}
                        className="h-14 transition-colors hover:bg-stone-50/60 dark:hover:bg-stone-800/40"
                      >
                        <td className="px-4 py-2">
                          <div className="font-bold text-stone-900 dark:text-white">
                            {sub.studentName}
                          </div>
                          <div className="font-mono text-[11px] text-stone-500">
                            {sub.studentDocumentMasked} • {sub.studentEmail}
                          </div>
                        </td>

                        <td className="max-w-xs px-4 py-2">
                          <div className="truncate font-bold text-stone-800 dark:text-stone-200">
                            {sub.courseTitle}
                          </div>
                          <div className="truncate text-[11px] text-stone-500">
                            {sub.assessmentTitle}
                          </div>
                        </td>

                        <td className="max-w-xs px-4 py-2">
                          {isUrl(sub.contentUrlOrText) ? (
                            <a
                              href={sub.contentUrlOrText}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 truncate font-mono text-[11px] text-[#FD761A] hover:underline"
                            >
                              <span>{sub.contentUrlOrText}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <p className="line-clamp-1 font-mono text-[11px] text-stone-700 dark:text-stone-300">
                              {sub.contentUrlOrText}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-2 text-[11px] text-stone-500">
                          {new Date(sub.submittedAt).toLocaleDateString("es-PE")}
                        </td>

                        <td className="px-4 py-2">
                          {sub.status === "PENDING" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                              <Clock className="h-3 w-3" />
                              <span>Pendiente</span>
                            </span>
                          )}
                          {sub.status === "APPROVED" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Aprobado • {sub.score}/20</span>
                            </span>
                          )}
                          {sub.status === "REJECTED" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                              <XCircle className="h-3 w-3" />
                              <span>Observado • {sub.score}/20</span>
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenInstructorModal(sub)}
                            className="shadow-2xs inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FD761A] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#e05d04]"
                          >
                            <span>{sub.status === "PENDING" ? "Calificar" : "Editar nota"}</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Entrega del Estudiante */}
      {selectedAssignment && (
        <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Entregar Tarea Práctica
                </h3>
                <p className="text-xs text-stone-500">{selectedAssignment.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssignment(null)}
                className="cursor-pointer rounded-lg p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAssignment} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Enlace público o respuesta escrita (GitHub, Drive, Notion, o descripción técnica)
                </label>
                <textarea
                  required
                  rows={4}
                  value={submissionContent}
                  onChange={(e) => setSubmissionContent(e.target.value)}
                  placeholder="Pega aquí el enlace a tu informe en Google Drive/GitHub o describe detalladamente tu solución técnica..."
                  className="shadow-2xs w-full rounded-xl border border-stone-300 bg-white p-3 text-xs text-stone-900 outline-none focus:border-transparent focus:ring-2 focus:ring-[#FD761A] sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                />
                <span className="mt-1 block text-[11px] text-stone-400">
                  Nota mínima aprobatoria: <strong>{selectedAssignment.passingScore}/20</strong>.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAssignment(null)}
                  className="cursor-pointer rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="shadow-2xs inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FD761A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#e05d04] disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Enviar entrega</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Calificación del Instructor */}
      {selectedSubmission && (
        <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Calificar Entrega Técnica
                </h3>
                <p className="text-xs text-stone-500">
                  Estudiante: {selectedSubmission.studentName} (
                  {selectedSubmission.studentDocumentMasked})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="cursor-pointer rounded-lg p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Contenido entregado por el alumno */}
            <div className="space-y-1 rounded-xl border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-700 dark:bg-stone-800/60">
              <span className="block text-[10px] font-bold uppercase text-stone-400">
                Contenido entregado por el estudiante:
              </span>
              {isUrl(selectedSubmission.contentUrlOrText) ? (
                <a
                  href={selectedSubmission.contentUrlOrText}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all font-mono text-xs text-[#FD761A] hover:underline"
                >
                  <span>{selectedSubmission.contentUrlOrText}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ) : (
                <p className="max-h-32 overflow-y-auto break-all font-mono text-xs text-stone-800 dark:text-stone-200">
                  {selectedSubmission.contentUrlOrText}
                </p>
              )}
            </div>

            <form onSubmit={handleGradeSubmission} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Calificación (Escala vigesimal 0 - 20)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    required
                    value={gradeScore}
                    onChange={(e) => setGradeScore(Number(e.target.value))}
                    className="w-28 rounded-xl border border-stone-300 bg-white p-2.5 text-sm font-bold text-stone-900 outline-none focus:ring-2 focus:ring-[#FD761A] dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                  />
                  <span className="text-xs text-stone-500">
                    Nota mínima de aprobación: <strong>{selectedSubmission.passingScore}/20</strong>
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Retroalimentación / Comentarios pedagógicos
                </label>
                <textarea
                  rows={3}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="Detalla los puntos fuertes o aspectos por corregir observados en la entrega técnica..."
                  className="shadow-2xs w-full rounded-xl border border-stone-300 bg-white p-3 text-xs text-stone-900 outline-none focus:ring-2 focus:ring-[#FD761A] dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                />
              </div>

              <div className="rounded-xl border border-orange-200/60 bg-orange-50/70 p-3 text-[11px] text-stone-600 dark:bg-orange-950/40 dark:text-stone-300">
                <strong>Criterio AC-14:</strong> Si la nota asignada es ≥{" "}
                {selectedSubmission.passingScore} y el estudiante completó todas las lecciones del
                curso, su matrícula se marcará automáticamente como <strong>COMPLETADA</strong>,
                habilitando su certificado.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="cursor-pointer rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="shadow-2xs inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FD761A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#e05d04] disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar calificación</span>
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
