import Link from "next/link";
import { SearchX, ArrowLeft } from "lucide-react";

export default function GlobalNotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FF] p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <SearchX className="size-7" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Error 404
          </span>
          <h1 className="mt-1 text-xl font-bold text-stone-900 dark:text-white">
            Página no encontrada
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-stone-500 sm:text-sm dark:text-stone-400">
            El recurso o página que estás buscando no existe o ha sido reubicado.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-white dark:text-stone-900 dark:hover:bg-stone-100"
          >
            <ArrowLeft className="size-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
