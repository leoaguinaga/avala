import { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PublicNav } from "@/components/avala/public-nav";
import { PublicFooter } from "@/components/avala/public-footer";
import { VerificationSearchForm } from "@/features/verification/components/verification-search-form";

export const metadata: Metadata = {
  title: "Verificar certificado",
  description:
    "Consulta la autenticidad y vigencia de un certificado emitido con Avala usando su código único.",
  robots: { index: false, follow: false },
};

export default function VerifyIndexPage() {
  return (
    <>
      <PublicNav
        brand={{ type: "avala", href: "/" }}
        links={[
          { label: "Producto", href: "/#producto" },
          { label: "Para quién", href: "/#para-quien" },
        ]}
        actions={[{ label: "Iniciar sesión", href: "/ingresar", variant: "secondary" }]}
      />

      <main className="mx-auto flex w-full max-w-[600px] flex-1 flex-col justify-center px-5 py-16 md:py-24">
        <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-muted text-foreground">
          <ShieldCheck className="size-7" aria-hidden="true" />
        </div>

        <h1 className="type-display-l text-foreground mb-3">
          Verifica un certificado
        </h1>
        <p className="text-[16px] leading-[1.5] text-muted-foreground mb-8">
          Ingresa el código impreso en el documento (con o sin guiones) para comprobar en segundos quién lo emitió y si sigue vigente.
        </p>

        <VerificationSearchForm
          placeholder="Ej. AVL-7Q4K-2M9X"
          buttonLabel="Verificar certificado"
          inline
        />

        <p className="mt-4 text-[12px] text-muted-foreground">
          Ejemplo para probar:{" "}
          <Link
            href="/v/AVL-7Q4K-2M9X"
            className="font-mono text-link hover:underline"
          >
            AVL-7Q4K-2M9X
          </Link>
        </p>
      </main>

      <PublicFooter />
    </>
  );
}
