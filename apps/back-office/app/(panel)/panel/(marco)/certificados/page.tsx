import { redirect } from "next/navigation";
import { requirePanelAccess } from "@/features/teacher-panel/access";
import { Eyebrow, LinkTabs, PageTitle } from "@/features/teacher-panel/components/panel-ui";
import {
  IssuedGroup,
  NotYetGroup,
  ReadyToIssue,
} from "@/features/teacher-panel/components/certificates-panel";
import { ExportButton } from "@/features/teacher-panel/components/export-button";
import {
  certificatesTab,
  certificatesTabItems,
  issuedTitle,
} from "@/features/teacher-panel/certificates-tabs";
import { isOrgAdmin } from "@/server/policies";
import {
  getCertificatesCounts,
  getPorEmitir,
  listIssuedCertificates,
} from "@/server/services/org-certificates.service";

export const metadata = { title: "Certificados · Panel" };

/** P8–P8i · Certificados de la organización: por emitir, emitidos y revocados. */
export default async function CertificadosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { access } = await requirePanelAccess();
  // Solo la organización emite y revoca (plan 004 §1).
  if (!isOrgAdmin(access)) redirect("/panel");

  const tab = certificatesTab((await searchParams).estado);
  const now = new Date();
  const counts = await getCertificatesCounts(access);

  const header = (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle actions={<ExportButton href={`/panel/certificados/exportar?estado=${tab}`} />}>
          Certificados
        </PageTitle>
      </div>
      <LinkTabs
        label="Estado de los certificados"
        items={certificatesTabItems(tab, (k) => counts[k])}
      />
    </>
  );

  if (tab !== "por-emitir") {
    const revoked = tab === "revocados";
    const rows = await listIssuedCertificates(access, revoked, now);
    return (
      <>
        {header}
        <IssuedGroup
          title={issuedTitle(revoked ? counts.revocados : counts.emitidos, revoked)}
          rows={rows}
          empty={
            revoked ? "No hay certificados revocados." : "Aún no se emitió ningún certificado."
          }
        />
      </>
    );
  }

  const data = await getPorEmitir(access, now);
  return (
    <>
      {header}
      <ReadyToIssue rows={data.ready} issuer={access.user.name ?? access.user.email} />
      <IssuedGroup
        title="Emitidos recientes"
        rows={data.recent}
        empty="Aún no se emitió ningún certificado."
      />
      {/* Al final: el skeleton no sabe cuántos hay, así no mueve nada al llegar. */}
      {data.notYet.length > 0 && <NotYetGroup rows={data.notYet} />}
    </>
  );
}
