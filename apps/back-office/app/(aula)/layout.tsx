import { getSession } from "@/server/auth";
import { getActivePanelKind } from "@/server/org-access";
import { redirect } from "next/navigation";
import { CampusRoleProvider } from "@/features/campus/context/campus-role-context";
import { CampusSidebar } from "@/features/campus/components/campus-sidebar";
import { CampusMobileDrawer } from "@/features/campus/components/campus-mobile-drawer";
import { CampusHeader } from "@/features/campus/components/campus-header";
import { AulaSidebar } from "@/features/aula/components/aula-sidebar";
import { AulaFrame } from "@/features/aula/components/aula-frame";
import { KnownCoursesProvider } from "@/components/known-courses";
import { AccountDialogProvider } from "@/features/aula/components/account-dialog";
import { getAccount, getAulaShell } from "@/server/services/student-aula.service";
import { THEME_SCRIPT } from "@/lib/theme";


// Regla RNF y Caché: El campus autenticado es dinámico y nunca se pre-renderiza estático ni se cachea
export const dynamic = "force-dynamic";

export default async function CampusLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let session = null;
  try {
    session = await getSession();
  } catch (err) {
    console.error("Error al obtener sesión en CampusLayout:", err);
  }

  // AC-09: Sin sesión, /aula* redirige a /ingresar
  if (!session) {
    redirect("/ingresar");
  }

  // Alumno: aula nueva (plan 005, Figma 11). El equipo sigue con el menú legacy hasta el plan 004 §3.
  const role = (await getActivePanelKind(session)) === "student" ? "student" : "teacher";
  if (role === "student") {
    const [shell, account] = await Promise.all([getAulaShell(session), getAccount(session)]);
    return (
      <AccountDialogProvider account={account}>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <KnownCoursesProvider courses={shell.courses}>
          <AulaFrame sidebar={<AulaSidebar shell={shell} />}>{children}</AulaFrame>
        </KnownCoursesProvider>
      </AccountDialogProvider>
    );
  }
  const user = {
    name: session.user.name || "Usuario",
    email: session.user.email,
    avatar: session.user.image || undefined,
  };

  return (
    <CampusRoleProvider initialRole={role} initialUser={user}>
      <div className="flex min-h-screen bg-white font-sans text-stone-900 antialiased dark:bg-stone-950 dark:text-stone-100">
        {/* Desktop Fixed Left Sidebar */}
        <CampusSidebar />

        {/* Mobile Responsive Drawer */}
        <CampusMobileDrawer />

        {/* Main Content Area (Offset by sidebar on lg) */}
        <div className="lg:pl-55 flex min-h-screen w-full flex-1 flex-col rounded-xl transition-all">
          {/* Top Bar */}
          <CampusHeader />

          {/* Page Content with natural scroll */}
          <div className="h-full w-full rounded-tl-xl bg-[#F8F9FC]">
            <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
              {children}
            </main>
          </div>
        </div>
      </div>
    </CampusRoleProvider>
  );
}
