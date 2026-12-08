import type { Metadata } from "next";
import { AuthShell } from "@/features/access/components/auth-shell";
import { LoginFlow } from "@/features/access/components/login-flow";

export const metadata: Metadata = {
  title: "Ingresar",
  description: "Ingresa a tu aula o al panel de tu organización en Avala. Es la misma cuenta.",
  robots: { index: false, follow: false },
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Prototipo: docs/propuestas/ingresar.html (vistas Ingresar, Elegir espacio y Entrando). */
export default async function IngresarPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  return (
    <AuthShell>
      <LoginFlow from={first(sp.from) || null} initialEmail={first(sp.correo)} />
    </AuthShell>
  );
}
