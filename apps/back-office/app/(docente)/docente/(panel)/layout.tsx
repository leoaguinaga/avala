import { PanelSidebar } from "@/features/teacher-panel/components/panel-sidebar";
import { PanelFrame } from "@/features/teacher-panel/components/panel-frame";
import { PanelAccountProvider } from "@/features/teacher-panel/components/account-dialog";
import { KnownCoursesProvider } from "@/components/known-courses";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { getPanelShell, listPreviewGroups } from "@/server/services/teacher-panel.service";
import { getPanelAccount } from "@/server/services/panel-account.service";
import { THEME_SCRIPT } from "@/lib/theme";

// El panel es dinámico: depende de la sesión y de la organización activa.
export const dynamic = "force-dynamic";

/** Panel docente (Figma 07): barra lateral de 248 px y la página en una tarjeta. */
export default async function DocenteLayout({ children }: { children: React.ReactNode }) {
  const { access } = await requirePanelAccess();
  const [shell, previewGroups, account] = await Promise.all([
    getPanelShell(access),
    listPreviewGroups(access),
    getPanelAccount(access),
  ]);

  return (
    <PanelAccountProvider account={account}>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <KnownCoursesProvider courses={shell.courses}>
        <PanelFrame
          sidebar={
            <PanelSidebar
              data={{
                org: shell.org,
                userName: shell.userName,
                roleLabel: shell.roleLabel,
                pendingCount: shell.pendingCount,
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
    </PanelAccountProvider>
  );
}
