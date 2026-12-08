import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import "../../_styles/organizacion.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { Certificate } from "@/components/avala/certificate/certificate";
import type { CertificateView } from "@/components/avala/certificate/types";
import { OrgCatalog } from "@/features/organizations/components/org-catalog";
import { OrgEffects } from "@/features/organizations/components/org-effects";
import { QuickVerify } from "@/features/verification/components/quick-verify";
import { getPublicOrganization } from "@/server/services/public-catalog.service";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";
import { db } from "@/server/db";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
}

const load = cache((slug: string) => getPublicOrganization(slug));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Organización no encontrada" };
  return {
    title: `${data.org.name} · Cursos y certificados`,
    description: data.org.tagline || `Cursos con certificado verificable de ${data.org.name}.`,
    alternates: { canonical: `/o/${slug}` },
  };
}

const fmtN = (n: number) => n.toLocaleString("es-PE").replace(/,/g, " ");

export default async function OrganizationPage({ params }: PageProps) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { org, courses, stats } = data;

  const signers = await db.orgSigner.findMany({
    where: { organization: { slug } },
    orderBy: { order: "asc" },
    take: 2,
  });
  const [qr, miniQr] = await Promise.all([
    certificateQrSvg(`${publicBaseUrl()}/v`),
    certificateQrSvg(`${publicBaseUrl()}/o/${org.slug}`),
  ]);
  const first = courses[0];
  const sample: CertificateView = {
    code: "AVL-XXXX-XXXX",
    number: "000000",
    kind: "Certificado de aprobación",
    holderName: "Tu nombre aquí",
    courseTitle: first?.title ?? "Tu curso",
    courseDetail: first ? `en modalidad ${first.modality.toLowerCase()}.` : null,
    hours: first?.hours ?? null,
    grade: "— / 20",
    issued: "Al aprobar",
    place: org.city,
    verifyUrl: `${publicBaseUrl().replace(/^https?:\/\//, "")}/v`,
    org: {
      name: org.name,
      subtitle: [org.tagline, org.ruc ? `RUC ${org.ruc}` : null].filter(Boolean).join(" · ") || null,
      initials: org.initials,
      color: org.color,
      logoUrl: org.logoUrl,
      city: org.city ? `${org.city}, Perú` : null,
    },
    signers: signers.map((s) => ({ name: s.name, role: s.role, signatureUrl: null })),
    qrSvg: qr,
  };
  const wa = org.phone ? `https://wa.me/${org.phone.replace(/\D/g, "").replace(/^(?!51)(9\d{8})$/, "51$1")}` : null;
  const shortName = org.name.replace(/\s+(SAC|S\.A\.C\.|EIRL|SRL|S\.A\.)$/i, "");

  return (
    <PublicPage page="organizacion">
      <main style={{ ["--org" as string]: org.color, ["--org-bg" as string]: `color-mix(in srgb, ${org.color} 9%, white)` }}>
        <section className="id wrap" aria-labelledby="org-name">
          <div className="id-copy">
            <div className="logo" aria-hidden="true" style={{ background: org.color }}>
              {org.initials}
            </div>
            <h1 id="org-name">{org.name}</h1>
            {org.tagline && <p className="tagline">{org.tagline}</p>}
            {org.ruc && (
              <div className="verified">
                <i aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </i>
                Organización verificada <span className="mono num">RUC {org.ruc}</span>
              </div>
            )}
            <dl className="figs">
              <div>
                <dt>cursos activos</dt>
                <dd className="num" data-count={stats.activeCourses}>
                  {fmtN(stats.activeCourses)}
                </dd>
              </div>
              <div>
                <dt>certificados emitidos</dt>
                <dd className="num" data-count={stats.certificatesIssued}>
                  {fmtN(stats.certificatesIssued)}
                </dd>
              </div>
              {stats.firstYear && (
                <div>
                  <dt>primer certificado</dt>
                  <dd className="num">{stats.firstYear}</dd>
                </div>
              )}
            </dl>
            <div className="id-ctas">
              <a className="btn btn-primary" href="#cursos">
                Ver los cursos
              </a>
              {wa && (
                <a className="btn btn-ghost" href={wa} target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24">
                    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
                  </svg>
                  Escribir por WhatsApp
                </a>
              )}
            </div>
          </div>
          <figure className="id-vis" id="vis" style={{ margin: 0 }}>
            <div className="tilt">
              <Certificate cert={sample} className="yours" />
            </div>
            <figcaption>
              <span>Así es el certificado que recibes al aprobar.</span>
              <span>Con QR y código único</span>
            </figcaption>
          </figure>
        </section>

        <section className="cat" id="cursos" aria-labelledby="h-cursos">
          <div className="wrap">
            <h2 className="h2" id="h-cursos">
              Cursos de {shortName}.
            </h2>
            <p className="sub">Todos terminan con un certificado que cualquier empresa verifica con su código.</p>
            <OrgCatalog courses={courses} miniQr={miniQr} />
          </div>
        </section>

        <section className="how wrap" aria-labelledby="h-how">
          <h2 className="h2" id="h-how">
            Así llevas un curso aquí.
          </h2>
          <p className="sub">Sin grupos de WhatsApp ni capturas perdidas. Todo queda en tu aula.</p>
          <ol className="steps" id="steps">
            <li>
              <span className="n">01</span>
              <h3>Te matriculas y pagas</h3>
              <p>
                Eliges el grupo, pagas y subes el comprobante. {shortName} lo confirma y te llega el acceso.
              </p>
              <div className="pay">
                <span>Yape</span>
                <span>Plin</span>
                <span>Transferencia</span>
              </div>
            </li>
            <li>
              <span className="n">02</span>
              <h3>Llevas el curso en tu aula</h3>
              <p>Clases en vivo, grabaciones, materiales y tareas, ordenados por semana. Ves tu avance y tus notas.</p>
            </li>
            <li>
              <span className="n">03</span>
              <h3>Recibes tu certificado</h3>
              <p>Al aprobar, se emite con tu nombre, tu nota y un código. Lo descargas y lo compartes con un enlace.</p>
            </li>
          </ol>
        </section>

        <section className="ver wrap" aria-labelledby="h-ver">
          <div className="ver-card">
            <div>
              <h2 id="h-ver">¿Te presentaron un certificado de {shortName}?</h2>
              <p>Escribe su código y comprueba al instante si es auténtico y sigue vigente.</p>
            </div>
            <QuickVerify />
          </div>
        </section>
      </main>
      <OrgEffects />
    </PublicPage>
  );
}
