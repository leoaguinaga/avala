import type { Metadata } from "next";
import "./_styles/landing.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { LandingSections } from "@/features/landing/components/landing-sections";
import { LandingCatalog } from "@/features/landing/components/landing-catalog";
import { LandingEffects } from "@/features/landing/components/landing-effects";
import { listPublicCourseCards } from "@/server/services/public-catalog.service";
import { exampleCertificate } from "@/server/example-certificate";

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: "Avala · Certificados que se defienden solos" },
  description:
    "Avala ordena tu curso —clases, cobros y notas— y lo cierra con un certificado que cualquiera verifica en segundos.",
  alternates: { canonical: "/" },
};

export default async function LandingPage() {
  const [cert, courses] = await Promise.all([exampleCertificate(), listPublicCourseCards()]);
  const featured = [...courses]
    .sort((a, b) => ((a.nextStart ?? "9") < (b.nextStart ?? "9") ? -1 : 1))
    .slice(0, 8);
  return (
    <PublicPage page="landing">
      <LandingSections
        cert={cert}
        catalog={<LandingCatalog courses={featured} total={courses.length} qr={cert.qrSvg} />}
      />
      <LandingEffects />
    </PublicPage>
  );
}
