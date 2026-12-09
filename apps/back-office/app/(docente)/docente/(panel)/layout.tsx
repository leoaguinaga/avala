import { db } from "@/server/db";
import { PanelSidebar } from "@/features/teacher-panel/components/panel-sidebar";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { getPanelShell, listPreviewGroups } from "@/server/services/teacher-panel.service";

// El panel es dinámico: depende de la sesión y de la organización activa.
export const dynamic = "force-dynamic";

/** Panel docente (Figma 07): barra lateral de 248 px y la página en una tarjeta. */
export default async function DocenteLayout({ children }: { children: React.ReactNode }) {
  const { access } = await requirePanelAccess();
  const [shell, previewGroups, memberships] = await Promise.all([
    getPanelShell(access),
    listPreviewGroups(access),
    db.organizationMember.count({ where: { userId: access.user.id } }),
  ]);

  return (
    <div className="bg-background text-foreground min-h-dvh font-sans antialiased lg:flex lg:gap-4 lg:p-4">
      <PanelSidebar
        org={shell.org}
        userName={shell.userName}
        roleLabel={shell.roleLabel}
        pendingCount={shell.pendingCount}
        courses={shell.courses}
        previewGroups={previewGroups}
        canSwitchSpace={memberships > 1}
        isOrgAdmin={shell.isOrgAdmin}
      />
      <main className="bg-card border-border mx-2 mb-2 flex min-w-0 flex-1 flex-col gap-5 rounded-[var(--radius-lg)] border px-5 py-6 sm:px-8 lg:m-0 lg:px-10 lg:py-8">
        {children}
      </main>
    </div>
  );
}
