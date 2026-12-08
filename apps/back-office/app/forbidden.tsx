import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function Forbidden() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
          <ShieldAlert className="size-7" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-red-600 dark:text-red-400">
            Error 403
          </span>
          <h1 className="mt-1 text-xl font-bold text-stone-900 dark:text-white">
            Acceso no autorizado
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-stone-500 sm:text-sm dark:text-stone-400">
            No tienes los permisos necesarios para acceder a este recurso. Esta sección está
            reservada exclusivamente para instructores.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/aula"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-white dark:text-stone-900 dark:hover:bg-stone-100"
          >
            <ArrowLeft className="size-4" />
            <span>Volver a Mi Campus</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
