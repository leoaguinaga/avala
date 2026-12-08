import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getUserOrganizationsForSelector } from "@/server/services/access.service";
import { AuthShell } from "@/features/access/components/auth-shell";
import { ChooseSpacePage } from "@/features/access/components/spaces";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Elegir espacio",
  robots: { index: false, follow: false },
};

/** Misma vista «Elegir espacio» del login, para quien llega con la sesión ya abierta. */
export default async function ElegirOrganizacionPage() {
  const session = await getSession();
  if (!session?.user) redirect("/ingresar?from=/elegir-organizacion");

  const data = await getUserOrganizationsForSelector(session);
  if (data.organizations.length <= 1) redirect("/campus");

  return (
    <AuthShell>
      <ChooseSpacePage firstName={data.firstName} organizations={data.organizations} />
    </AuthShell>
  );
}
