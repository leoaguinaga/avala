import type { Metadata } from "next";
import { env } from "@/lib/env";
import { AuthShell } from "@/features/access/components/auth-shell";
import { LoginFlow } from "@/features/access/components/login-flow";
import { getReturnCourse, ReturnBanner } from "@/features/access/return-context";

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
  const course = await getReturnCourse(first(sp.from));
  return (
    <AuthShell>
      {course && (
        <ReturnBanner
          course={course}
          note={`Ingresa y sigues directo al pago${course.groupName ? ` del ${course.groupName}` : ""}.`}
        />
      )}
      <LoginFlow
        from={first(sp.from) || null}
        initialEmail={first(sp.correo)}
        devHint={process.env.NODE_ENV !== "production" && !env.RESEND_API_KEY}
      />
    </AuthShell>
  );
}
