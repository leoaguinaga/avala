import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getUserProfile } from "@/server/services/profile.service";
import { isStudentView } from "@/features/aula/load";
import { ProfileManagementView } from "@/features/profile/components/profile-management-view";

export const metadata: Metadata = {
  title: "Mi perfil",
  description: "Datos de matrícula, identificación oficial y preferencias de seguridad.",
};

export default async function CampusPerfilPage() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/ingresar");
  }

  // El alumno edita su cuenta en el modal «Cuenta» del aula (Figma AC1–AC3).
  if (await isStudentView()) redirect("/aula?cuenta=general");

  const profile = await getUserProfile(session);

  return <ProfileManagementView initialProfile={profile} />;
}
