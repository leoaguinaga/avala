import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getUserOrganizationsForSelector } from "@/server/services/access.service";
import { AvalaLogo } from "@/components/avala/avala-logo";
import { OrgSelectorClient } from "@/features/access/components/org-selector-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Elegir organización",
  robots: { index: false, follow: false },
};

export default async function ElegirOrganizacionPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/ingresar?from=/elegir-organizacion");
  }

  const data = await getUserOrganizationsForSelector(session);
  if (data.organizations.length <= 1) {
    redirect("/campus");
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background p-2 sm:p-4">
      <div className="flex flex-1 flex-col rounded-[var(--radius-lg)] border border-border bg-card">
        <header className="px-5 sm:px-10 pt-6 sm:pt-7">
          <AvalaLogo href="/" />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-5 py-10">
          <OrgSelectorClient
            firstName={data.firstName}
            organizations={data.organizations}
          />
        </main>
      </div>
    </div>
  );
}
