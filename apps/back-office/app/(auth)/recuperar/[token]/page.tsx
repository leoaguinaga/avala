import type { Metadata } from "next";
import { getPasswordResetTokenStatus } from "@/server/services/access.service";
import { AuthShell } from "@/features/access/components/auth-shell";
import { ResetFlow } from "@/features/access/components/recover-flow";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crear nueva contraseña",
  robots: { index: false, follow: false },
};

/** Prototipo: docs/propuestas/ingresar.html (vistas Nueva contraseña, Listo y Enlace vencido). */
export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const token = decodeURIComponent((await params).token);
  const status = await getPasswordResetTokenStatus(token);
  return (
    <AuthShell>
      <ResetFlow token={token} valid={status.valid} email={status.email} dni={status.dni} />
    </AuthShell>
  );
}
