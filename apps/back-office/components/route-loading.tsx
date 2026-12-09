import { env } from "@/lib/env";
import { isSimulatedIdentity } from "@/server/services/identity.service";
import { RouteSkeleton, type SkeletonLevel } from "./route-skeleton";

/**
 * Lo que devuelve cada `loading.tsx`: el skeleton 1:1 de la ruta (ver RouteSkeleton). Corre en el
 * servidor solo para pasar los avisos de desarrollo que también muestran las páginas de acceso.
 */
export function RouteLoading({ level }: { level: SkeletonLevel }) {
  return (
    <RouteSkeleton
      level={level}
      hints={{
        devHint: process.env.NODE_ENV !== "production" && !env.RESEND_API_KEY,
        dniHint: isSimulatedIdentity(),
      }}
    />
  );
}
