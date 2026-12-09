import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/** «Exportar» (P8): descarga el CSV de la pestaña. Es un enlace: sale igual en el skeleton. */
export function ExportButton({ href }: { href: string }) {
  return (
    <a href={href} download className={buttonVariants({ variant: "secondary" })}>
      <Download aria-hidden className="size-4" />
      Exportar
    </a>
  );
}
