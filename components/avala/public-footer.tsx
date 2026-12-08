import Link from "next/link";
import { AvalaLogo } from "./avala-logo";
import { cn } from "@/lib/utils";

interface PublicFooterProps {
  className?: string;
}

export function PublicFooter({ className }: PublicFooterProps) {
  return (
    <footer
      className={cn(
        "w-full border-t border-border bg-card mt-auto",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 md:px-[96px] py-8 text-[14px] leading-[1.45] text-muted-foreground">
        <div className="flex items-center gap-2">
          <AvalaLogo showWordmark={false} size={24} href="/" />
          <span>Avala · Chiclayo, Perú</span>
        </div>

        <nav
          aria-label="Enlaces del pie de página"
          className="flex flex-wrap items-center gap-5"
        >
          <Link href="/v" className="hover:text-foreground transition-colors">
            Verificar certificado
          </Link>
          <Link
            href="/terminos"
            className="hover:text-foreground transition-colors"
          >
            Términos
          </Link>
          <Link
            href="/privacidad"
            className="hover:text-foreground transition-colors"
          >
            Privacidad
          </Link>
          <a
            href="mailto:hola@avala.pe"
            className="hover:text-foreground transition-colors"
          >
            Contacto
          </a>
        </nav>
      </div>
    </footer>
  );
}
