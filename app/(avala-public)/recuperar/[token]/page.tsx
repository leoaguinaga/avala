import { Metadata } from "next";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { getPasswordResetTokenStatus } from "@/server/services/access.service";
import { ResetPasswordClient } from "@/features/access/components/reset-password-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crear nueva contraseña",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const status = await getPasswordResetTokenStatus(decodeURIComponent(token));

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background p-2 sm:p-4">
      <div className="flex flex-1 flex-col rounded-[var(--radius-lg)] border border-border bg-card">
        <header className="px-5 sm:px-10 pt-6 sm:pt-7">
          <AvalaLogo href="/" />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
          <ResetPasswordClient
            token={decodeURIComponent(token)}
            valid={status.valid}
            email={status.email}
            dni={status.dni}
          />
        </main>
      </div>
    </div>
  );
}
