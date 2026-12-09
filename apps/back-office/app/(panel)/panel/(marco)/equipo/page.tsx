import { redirect } from "next/navigation";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { TeamView } from "@/features/teacher-panel/components/team-panel";
import { teamTab } from "@/features/teacher-panel/team-tabs";
import { isOrgAdmin } from "@/server/policies";
import { getTeam } from "@/server/services/team.service";

export const metadata = { title: "Equipo · Panel" };

/** P15 y P15i · Equipo de la organización (solo OWNER/ADMIN). */
export default async function EquipoPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const { access } = await requirePanelAccess();
  if (!isOrgAdmin(access)) redirect("/panel");
  const tab = teamTab((await searchParams).vista);
  const data = await getTeam(access);
  return <TeamView key={tab} tab={tab} data={data} />;
}
