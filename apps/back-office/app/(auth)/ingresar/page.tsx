import type { Metadata } from "next";
import { env } from "@/lib/env";
import { AuthShell } from "@/features/access/components/auth-shell";
import { LoginFlow } from "@/features/access/components/login-flow";
import { Suspense } from "react";
import { isCourseReturn, ReturnBannerSlot } from "@/features/access/return-context";
import { ReturnBannerSkeleton } from "@/features/access/skeletons";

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
  const from = first(sp.from) || null;
  return (
    <AuthShell>
      {/* Skeleton 1:1: el formulario sale al instante; solo el aviso del curso espera a la BD. */}
      {isCourseReturn(from) && (
        <Suspense fallback={<ReturnBannerSkeleton />}>
          <ReturnBannerSlot
            from={from}
            note={(group) => `Ingresa y sigues directo al pago${group ? ` del ${group}` : ""}.`}
          />
        </Suspense>
      )}
      <LoginFlow
        from={from}
        initialEmail={first(sp.correo)}
        devHint={process.env.NODE_ENV !== "production" && !env.RESEND_API_KEY}
      />
    </AuthShell>
  );
}
