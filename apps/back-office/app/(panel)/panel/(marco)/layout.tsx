import { PanelSidebar } from "@/features/teacher-panel/components/panel-sidebar";
import { PanelFrame } from "@/features/teacher-panel/components/panel-frame";
import { PanelAccountProvider } from "@/features/teacher-panel/components/account-dialog";
import { KnownCoursesProvider } from "@/components/known-courses";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { getPanelShell, listPreviewGroups } from "@/server/services/teacher-panel.service";
import { getPanelAccount } from "@/server/services/panel-account.service";
import { ThemeSync } from "@/components/theme-sync";
import { PanelHintsProvider } from "@/features/teacher-panel/components/panel-role";

// El panel es dinámico: depende de la sesión y de la organización activa.
export const dynamic = "force-dynamic";

/** Panel de docente y organización (Figma 07; el menú cambia por rol): barra lateral de 248 px y la página en una tarjeta. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { access } = await requirePanelAccess();
  const [shell, previewGroups, account] = await Promise.all([
    getPanelShell(access),
    listPreviewGroups(access),
    getPanelAccount(access),
  ]);

  return (
    <PanelAccountProvider account={account}>
      <ThemeSync />
      <PanelHintsProvider
        hints={{
          role: shell.isOrgAdmin ? "org" : "teacher",
          payments: shell.paymentsCount,
          toGrade: shell.toGradeCount,
          reservations: shell.reservationsCount,
          certificates: shell.certificates,
          isOwner: shell.isOwner,
          signers: shell.signersCount,
          accentColor: shell.org.accentColor,
          team: shell.team,
          orgName: shell.org.name,
          userName: shell.userName,
          tickets: shell.tickets,
          students: shell.studentsTotal,
          courseCounts: shell.courseCounts,
        }}
      >
        <KnownCoursesProvider courses={shell.courses}>
          <PanelFrame
            sidebar={
              <PanelSidebar
                data={{
                  org: shell.org,
                  userName: shell.userName,
                  roleLabel: shell.roleLabel,
                  pendingCount: shell.pendingCount,
                  paymentsCount: shell.paymentsCount,
                  courses: shell.courses,
                  previewGroups,
                  userEmail: account.email,
                  orgs: account.orgs.map((o) => ({
                    id: o.id,
                    name: o.name,
                    accentColor: o.accentColor,
                    roleLabel: o.roleLabel,
                    role: o.role,
                    active: o.active,
                  })),
                  isOrgAdmin: shell.isOrgAdmin,
                }}
              />
            }
          >
            {children}
          </PanelFrame>
        </KnownCoursesProvider>
      </PanelHintsProvider>
    </PanelAccountProvider>
  );
}
