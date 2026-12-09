"use client";

import { useState } from "react";
import { HelpCircle, MessageSquare, Send, Clock, Plus, LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import { TICKET_CATEGORY_LABELS, type TicketCategory, type TicketDto } from "../types";
import { createTicketServerAction } from "../actions";

interface HelpDeskViewProps {
  initialTickets: TicketDto[];
}

export function HelpDeskView({ initialTickets }: HelpDeskViewProps) {
  const [tickets, setTickets] = useState<TicketDto[]>(initialTickets);
  const [showModal, setShowModal] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("CONTENT");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categories = Object.entries(TICKET_CATEGORY_LABELS) as [TicketCategory, string][];

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error("Por favor completa todos los campos del ticket.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createTicketServerAction({
        subject,
        category,
        message,
      });

      if (!res.success || !res.ticket) {
        toast.error(res.error || "No se pudo registrar el ticket.");
        return;
      }

      setTickets([res.ticket, ...tickets]);
      toast.success("Ticket de soporte registrado correctamente.");
      setShowModal(false);
      setSubject("");
      setMessage("");
    } catch {
      toast.error("Error inesperado al crear el ticket.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const studentFaqs = [
    {
      q: "¿Cuánto tiempo demora la confirmación de mi comprobante de pago?",
      a: "El docente o administrador valida los comprobantes en un plazo promedio de 2 a 12 horas hábiles. Una vez confirmado en el campus, el acceso a las lecciones se activa de inmediato.",
    },
    {
      q: "¿Cómo descargo mi certificado oficial una vez aprobado el curso?",
      a: "Al completar el 100% de las lecciones y aprobar la tarea evaluada con nota mínima de 14/20, el instructor emitirá tu certificado con código único inmutable y código QR escaneable directo a la verificación pública.",
    },
    {
      q: "¿Dónde consulto los datos oficiales que figurarán en mi diploma?",
      a: "En la sección 'Mi Perfil' puedes revisar tus nombres completos registrados y verificar que tu documento de identidad esté correctamente consignado.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200/80 pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-[#FD761A]" />
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0D1C2F] sm:text-3xl">
              Mesa de Ayuda y Tutoría
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#45474C] sm:text-sm">
            Canal directo de asistencia técnica, consultas académicas y soporte de plataforma.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="shadow-xs inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#FD761A] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#E05E09] sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo Ticket de Ayuda</span>
        </button>
      </div>

      {/* Ticket History */}
      <div className="shadow-xs space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#FD761A]" />
            <h3 className="text-sm font-bold text-[#0D1C2F] sm:text-base">
              Historial de Tickets Registrados ({tickets.length})
            </h3>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="space-y-3 rounded-xl border border-dashed border-stone-200 px-4 py-10 text-center">
            <LifeBuoy className="mx-auto h-10 w-10 text-stone-300" />
            <p className="text-xs font-semibold text-stone-600">
              No tienes ningún ticket de ayuda abierto actualmente.
            </p>
            <p className="mx-auto max-w-sm text-[11px] text-stone-400">
              Si tienes problemas con la reproducción de videos, confirmación de pagos o
              certificados, crea un nuevo ticket.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="space-y-2 rounded-xl border border-stone-200/80 bg-[#F8F9FF] p-4"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#FD761A]">
                      {ticket.id.slice(-8).toUpperCase()}
                    </span>
                    <span className="rounded-md bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                      {TICKET_CATEGORY_LABELS[ticket.category]}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        ticket.status === "OPEN"
                          ? "border border-amber-200 bg-amber-50 text-amber-800"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {ticket.status === "OPEN" ? "Abierto • En atención" : "Cerrado / Resuelto"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#45474C]">
                    <Clock className="h-3.5 w-3.5 text-stone-400" />
                    <span>{new Date(ticket.createdAt).toLocaleDateString("es-PE")}</span>
                  </div>
                </div>

                <h4 className="text-xs font-bold text-[#0D1C2F] sm:text-sm">{ticket.subject}</h4>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#45474C]">
                  {ticket.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Frequently Asked Questions */}
      <div className="shadow-xs space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6">
        <h3 className="text-sm font-bold text-[#0D1C2F] sm:text-base">
          Preguntas Frecuentes de la Plataforma
        </h3>
        <div className="space-y-3">
          {studentFaqs.map((faq, idx) => (
            <div
              key={idx}
              className="space-y-1 rounded-xl border border-stone-100 bg-[#FFFDF9] p-4"
            >
              <h4 className="text-xs font-bold text-[#0D1C2F] sm:text-sm">{faq.q}</h4>
              <p className="text-xs leading-relaxed text-[#45474C]">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showModal && (
        <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="animate-in fade-in zoom-in-95 w-full max-w-lg space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl duration-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-extrabold text-[#0D1C2F]">
                Registrar Nuevo Ticket de Ayuda
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-sm font-bold text-stone-400 hover:text-stone-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">Categoría de la Consulta</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TicketCategory)}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                >
                  {categories.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">Asunto Breve</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  placeholder="Ej. Problema al reproducir video del Módulo 2"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">
                  Detalle o Descripción del Problema
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  rows={4}
                  placeholder="Describe detalladamente lo que ocurre para que el equipo pueda asistirte..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FD761A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#E05E09] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? "Enviando..." : "Enviar Ticket"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
