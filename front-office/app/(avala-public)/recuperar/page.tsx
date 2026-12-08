import type { Metadata } from "next";
import { AuthShell } from "@/features/access/components/auth-shell";
import { RecoverFlow } from "@/features/access/components/recover-flow";

export const metadata: Metadata = {
  title: "Recuperar contraseña",
  description: "Pide un enlace para crear una nueva contraseña en Avala.",
  robots: { index: false, follow: false },
};

/** Prototipo: docs/propuestas/ingresar.html (vistas Recuperar y Revisa tu correo). */
export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { correo } = await searchParams;
  return (
    <AuthShell>
      <RecoverFlow initialEmail={(Array.isArray(correo) ? correo[0] : correo) ?? ""} />
    </AuthShell>
  );
}
