import { redirect } from "next/navigation";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { OrgSettingsView } from "@/features/teacher-panel/components/org-settings";
import { settingsTab } from "@/features/teacher-panel/settings-tabs";
import { isOrgAdmin } from "@/server/policies";
import { getOrgSettings } from "@/server/services/org-settings.service";

export const metadata = { title: "Configuración · Panel" };

/** P9g, P9, P9p y P9c · Configuración de la organización (solo OWNER/ADMIN). */
export default async function ConfiguracionPage({
  searchParams,
}: {
  searchParams: Promise<{ seccion?: string }>;
}) {
  const { access } = await requirePanelAccess();
  if (!isOrgAdmin(access)) redirect("/panel");
  const tab = settingsTab((await searchParams).seccion);
  const settings = await getOrgSettings(access);
  return <OrgSettingsView key={tab} tab={tab} settings={settings} />;
}
