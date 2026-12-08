import Link from "next/link";
import { Headphones, Mail } from "lucide-react";

export function StudentSupportSection() {
  return (
    <section
      id="soporte"
      className="shadow-xs flex scroll-mt-20 flex-col items-center justify-between gap-6 rounded-2xl border border-stone-200/80 bg-white p-6 sm:p-8 md:flex-row"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#D5E3FD] bg-[#EFF4FF] text-[#FD761A]">
          <Headphones className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#0D1C2F] sm:text-lg">
            ¿Necesitas soporte técnico o validar tus credenciales?
          </h3>
          <p className="max-w-xl text-xs leading-relaxed text-[#45474C] sm:text-sm">
            Nuestro centro de soporte académico responde consultas de inscripciones, problemas de
            acceso a video-clases y verificación con firma criptográfica en menos de 2 horas.
          </p>
        </div>
      </div>

      <div className="flex w-full shrink-0 items-center gap-3 md:w-auto">
        <Link
          href="/aula/mesa-de-ayuda"
          className="shadow-xs inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#151B2A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-stone-800 sm:text-sm md:w-auto"
        >
          <Mail className="h-4 w-4 text-[#FD761A]" />
          <span>Abrir ticket de soporte</span>
        </Link>
      </div>
    </section>
  );
}
