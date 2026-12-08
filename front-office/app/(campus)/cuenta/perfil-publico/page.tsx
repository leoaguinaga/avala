import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getMyPublicProfileSettings } from "@/server/services/public-profile.service";
import { PublicProfileSettingsClient } from "@/features/public-profile/components/public-profile-settings-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tu perfil público",
  description:
    "Configura la visibilidad de tu perfil público de certificaciones en Avala.",
  robots: { index: false, follow: false },
};

export default async function PublicProfileSettingsPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/ingresar?from=/cuenta/perfil-publico");
  }

  const settings = await getMyPublicProfileSettings(session);

  return <PublicProfileSettingsClient initialSettings={settings} />;
}
