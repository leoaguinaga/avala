import { Metadata } from "next";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { RecoverPasswordClient } from "@/features/access/components/recover-password-client";

export const metadata: Metadata = {
  title: "Recuperar contraseña",
  description: "Solicita un enlace seguro para restablecer tu contraseña en Avala.",
  robots: { index: false, follow: false },
};

export default function RecuperarPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background p-2 sm:p-4">
      <div className="flex flex-1 flex-col rounded-[var(--radius-lg)] border border-border bg-card">
        <header className="px-5 sm:px-10 pt-6 sm:pt-7">
          <AvalaLogo href="/" />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
          <RecoverPasswordClient />
        </main>
      </div>
    </div>
  );
}
