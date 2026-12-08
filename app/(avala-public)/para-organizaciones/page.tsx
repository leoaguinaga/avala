import type { Metadata } from "next";
import "../_styles/para-organizaciones.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { ForOrgsSections } from "@/features/for-orgs/components/for-orgs-sections";
import { ForOrgsEffects } from "@/features/for-orgs/components/for-orgs-effects";
import { DemoForm } from "@/features/for-orgs/components/demo-form";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";

export const metadata: Metadata = {
  title: "Para organizaciones",
  description:
    "Saca tu curso del WhatsApp: matrícula y cobro, aula por semanas, notas sobre 20 y certificados verificables con tu marca. Pide una demo con tu propio material.",
  alternates: { canonical: "/para-organizaciones" },
};

export default async function ForOrganizationsPage() {
  const qr = await certificateQrSvg(`${publicBaseUrl()}/v`);
  return (
    <PublicPage page="para-organizaciones">
      <ForOrgsSections qrSvg={qr} demoForm={<DemoForm />} />
      <ForOrgsEffects />
    </PublicPage>
  );
}
