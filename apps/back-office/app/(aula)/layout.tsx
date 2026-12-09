import { getSession } from "@/server/auth";
import { getActivePanelKind } from "@/server/org-access";
import { redirect } from "next/navigation";
import { CampusRoleProvider } from "@/features/campus/context/campus-role-context";
import { CampusSidebar } from "@/features/campus/components/campus-sidebar";
import { CampusMobileDrawer } from "@/features/campus/components/campus-mobile-drawer";
import { CampusHeader } from "@/features/campus/components/campus-header";
import { AulaSidebar } from "@/features/aula/components/aula-sidebar";
import { AccountDialogProvider } from "@/features/aula/components/account-dialog";
import { getAccount, getAulaShell } from "@/server/services/student-aula.service";

/** Aplica el tema elegido en Cuenta · Apariencia antes de pintar (sin parpadeo). */
const THEME_SCRIPT = `try{var t=localStorage.getItem("avala-theme");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}`;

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
        <div className="bg-background text-foreground min-h-dvh font-sans antialiased lg:flex lg:gap-4 lg:p-4">
          <AulaSidebar shell={shell} />
          <main className="bg-card border-border mx-2 mb-2 flex min-w-0 flex-1 flex-col gap-5 rounded-[var(--radius-lg)] border px-4 py-6 sm:px-8 lg:m-0 lg:px-10 lg:py-8">
            {children}
          </main>
        </div>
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
