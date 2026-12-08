import { getSession } from "@/server/auth";
import { redirect } from "next/navigation";
import { CampusRoleProvider } from "@/features/campus/context/campus-role-context";
import { CampusSidebar } from "@/features/campus/components/campus-sidebar";
import { CampusMobileDrawer } from "@/features/campus/components/campus-mobile-drawer";
import { CampusHeader } from "@/features/campus/components/campus-header";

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

  const role = session.user.role === "INSTRUCTOR" ? "teacher" : "student";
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
