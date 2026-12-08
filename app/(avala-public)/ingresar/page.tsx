import * as React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { AvalaLoginForm } from "@/features/access/components/avala-login-form";

export const metadata: Metadata = {
  title: "Inicia sesión",
  description: "Ingresa a Avala con el correo de tu matrícula o de tu organización.",
  robots: { index: false, follow: false },
};

export default function IngresarPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background p-2 sm:p-4">
      <div className="flex flex-1 flex-col justify-between rounded-[var(--radius-lg)] border border-border bg-card">
        <header className="px-5 sm:px-10 pt-6 sm:pt-7">
          <AvalaLogo href="/" />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
          <React.Suspense
            fallback={
              <div className="h-[340px] w-full max-w-[400px] rounded-[var(--radius-lg)] bg-muted animate-pulse" />
            }
          >
            <AvalaLoginForm />
          </React.Suspense>
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-6 pb-7 px-5 text-[12px] tracking-[0.01em] text-muted-foreground">
          <Link href="/terminos" className="hover:text-foreground transition-colors">
            Términos
          </Link>
          <Link href="/privacidad" className="hover:text-foreground transition-colors">
            Privacidad
          </Link>
          <a href="mailto:hola@avala.pe" className="hover:text-foreground transition-colors">
            Ayuda
          </a>
        </footer>
      </div>
    </div>
  );
}
