import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { safeReturnTo } from "@/lib/safe-return";
import { getSession } from "@/server/auth";
import { isSimulatedIdentity } from "@/server/services/identity.service";
import { AuthShell } from "@/features/access/components/auth-shell";
import { RegisterArt, RegisterFlow } from "@/features/access/components/register-flow";
import { getReturnCourse, ReturnBanner } from "@/features/access/return-context";

export const metadata: Metadata = {
  title: "Crea tu cuenta",
  description:
    "Una sola cuenta para matricularte en cualquier curso, entrar a tu aula y guardar tus certificados.",
  robots: { index: false, follow: false },
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Prototipo: docs/propuestas/cuenta.html (vistas Crear cuenta y Revisa tu correo). */
export default async function RegistratePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const from = first(sp.from) || null;
  // Con sesión abierta no hay nada que crear: sigue a donde iba.
  const session = await getSession();
  if (session?.user) redirect(safeReturnTo(from) ?? "/elegir-espacio");

  const course = await getReturnCourse(from);
  return (
    <AuthShell art={<RegisterArt />}>
      {course && (
        <ReturnBanner course={course} note="Después de crear tu cuenta sigues con tu matrícula." />
      )}
      <RegisterFlow
        from={from}
        devHint={process.env.NODE_ENV !== "production" && !env.RESEND_API_KEY}
        dniHint={isSimulatedIdentity()}
      />
    </AuthShell>
  );
}
