import type { Metadata } from "next";
import "../_styles/cursos.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { GlobalCatalog } from "@/features/catalog/components/global-catalog";
import { listPublicCourseCards } from "@/server/services/public-catalog.service";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Cursos con certificado verificable",
  description:
    "Cursos de instituciones y docentes que enseñan con Avala. Cada certificado se comprueba con su código, desde cualquier celular.",
  alternates: { canonical: "/cursos" },
};

export default async function CursosPage() {
  const [courses, qr] = await Promise.all([listPublicCourseCards(), certificateQrSvg(`${publicBaseUrl()}/v`)]);
  return (
    <PublicPage page="cursos">
      <main className="wrap">
        <header className="top">
          <h1>Cursos con certificado verificable.</h1>
          <p className="lede">
            De instituciones y docentes que enseñan con Avala. <b>Cada certificado se comprueba con su código</b>, desde
            cualquier celular.
          </p>
        </header>
        <GlobalCatalog courses={courses} qr={qr} />
      </main>
    </PublicPage>
  );
}
