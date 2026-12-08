import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import "../../_styles/verificar.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { Certificate } from "@/components/avala/certificate/certificate";
import { Icon, type IconName } from "@/components/avala/site/icons";
import { CodeField } from "@/features/verification/components/code-field";
import { CopyCode, ShareVerification } from "@/features/verification/components/result-actions";
import { checkRateLimit } from "@/server/rate-limit";
import {
  getVerificationByCode,
  recordCertificateVerification,
  type PublicVerificationDto,
} from "@/server/services/verification.service";
import { normalizeCertificateCode } from "@/lib/certificate-code";
import { publicBaseUrl } from "@/server/certificate-qr";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ codigo: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  const decoded = decodeURIComponent(codigo);
  return {
    title: `Verificación ${normalizeCertificateCode(decoded) || decoded}`,
    description: "Consulta de autenticidad y vigencia de un certificado emitido con Avala.",
    robots: { index: false, follow: false, nocache: true },
  };
}

function clientIp(h: Headers): string {
  return (
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

type State = "ok" | "risk" | "warn";
const STATE: Record<PublicVerificationDto["state"], State> = { VALID: "ok", REVOKED: "risk", EXPIRED: "warn" };
const SEAL: Record<State, { cls: string; icon: IconName; h: string; badge: React.ReactNode }> = {
  ok: { cls: "s-ok", icon: "check", h: "Certificado válido.", badge: <span className="badge b-ok">Vigente</span> },
  risk: { cls: "s-risk", icon: "x", h: "Certificado revocado.", badge: <span className="badge b-risk">Revocado</span> },
  warn: { cls: "s-warn", icon: "clock", h: "Certificado vencido.", badge: <span className="badge b-warn">Vencido</span> },
};

export default async function VerificationPage({ params }: PageProps) {
  const { codigo } = await params;
  const rawCode = decodeURIComponent(codigo);
  const reqHeaders = await headers();
  const rate = checkRateLimit(`verify:${clientIp(reqHeaders)}`, 30, 60_000);

  if (!rate.allowed) {
    return (
      <PublicPage page="verificar">
        <main id="app" tabIndex={-1}>
          <section className="result wrap nf" aria-labelledby="h">
            <Link className="crumb" href="/v">
              <Icon name="back" />
              Volver
            </Link>
            <header className="r-head" role="status">
              <div className="seal s-warn" aria-hidden="true">
                <Icon name="clock" pathLength={40} />
              </div>
              <div>
                <h1 id="h">Demasiadas consultas seguidas.</h1>
                <p className="meta">
                  Por seguridad aceptamos hasta 30 consultas por minuto desde una misma conexión. Espera unos segundos e
                  intenta de nuevo.
                </p>
              </div>
            </header>
          </section>
        </main>
      </PublicPage>
    );
  }

  const cert = await getVerificationByCode(rawCode);
  if (cert) await recordCertificateVerification(cert.id, reqHeaders);

  if (!cert) {
    const typed = normalizeCertificateCode(rawCode) || rawCode.toUpperCase().slice(0, 20);
    return (
      <PublicPage page="verificar">
        <main id="app" tabIndex={-1}>
          <section className="result wrap nf" aria-labelledby="h">
            <Link className="crumb" href="/v">
              <Icon name="back" />
              Volver
            </Link>
            <header className="r-head" role="status">
              <div className="seal s-none" aria-hidden="true">
                <Icon name="search" pathLength={40} />
              </div>
              <div>
                <h1 id="h">No encontramos ese código.</h1>
                <p className="meta">
                  Buscamos <span className="typed">{typed}</span> y no aparece en el registro de Avala. Antes de
                  desconfiar del certificado, revisa estas tres cosas:
                </p>
              </div>
            </header>
            <ul className="nf-list">
              <li style={{ animationDelay: "200ms" }}>
                <span className="k">0·O</span>
                <div>
                  <b>Letras que se parecen</b>El cero y la O, el uno y la I, el cinco y la S. Escríbelo mirando el papel
                  de cerca.
                </div>
              </li>
              <li style={{ animationDelay: "260ms" }}>
                <span className="k">8</span>
                <div>
                  <b>Todos los caracteres</b>Después de AVL van 8 letras y números. Los guiones los ponemos nosotros.
                </div>
              </li>
              <li style={{ animationDelay: "320ms" }}>
                <span className="k">QR</span>
                <div>
                  <b>El QR del certificado</b>Si puedes, escanéalo: abre esta página con el código exacto.
                </div>
              </li>
            </ul>
            <CodeField id="code3" label="Buscar de nuevo" />
            <p className="meta" style={{ marginTop: 28, fontSize: 15, color: "var(--muted)" }}>
              Si el código está bien y aun así no aparece, ese certificado no fue emitido con Avala. Consulta con la
              institución que figura en el papel.
            </p>
          </section>
        </main>
      </PublicPage>
    );
  }

  const st = STATE[cert.state];
  const seal = SEAL[st];
  const org = cert.organization;
  const until = cert.expiresAtFormatted;
  const verifyUrl = `${publicBaseUrl()}/v/${cert.code}`;

  const meta: Record<State, React.ReactNode> = {
    ok: (
      <>
        Emitido por <b>{org.name}</b> y {until ? `vigente hasta el ${until}` : "sin fecha de vencimiento"}. Consultado el{" "}
        {cert.verifiedAtFormatted}, hora de Lima.
      </>
    ),
    risk: (
      <>
        <b>{org.name}</b> lo anuló el {cert.revokedAtFormatted}. Ya no acredita el curso, aunque el papel siga
        circulando. Consultado el {cert.verifiedAtFormatted}.
      </>
    ),
    warn: (
      <>
        Fue auténtico y estuvo vigente hasta el <b>{until}</b>. Para trabajos que exigen este curso, el titular necesita
        renovarlo. Consultado el {cert.verifiedAtFormatted}.
      </>
    ),
  };

  const callout: Record<State, React.ReactNode> = {
    ok: (
      <div className="callout co-info anim">
        <Icon name="info" />
        <div>
          <b>¿Lo revisas para una empresa?</b>
          <p>Guarda este enlace en vez de una copia. Siempre muestra el estado actual, incluso si el certificado se revoca después.</p>
        </div>
      </div>
    ),
    risk: (
      <div className="callout co-risk anim">
        <Icon name="alert" />
        <div>
          <b>No lo aceptes como válido.</b>
          <p>{cert.revokeReason ?? `Si alguien te lo presentó para un trabajo, pide el certificado vigente o consulta directamente con ${org.name}.`}</p>
        </div>
      </div>
    ),
    warn: (
      <div className="callout co-warn anim">
        <Icon name="clock" />
        <div>
          <b>Auténtico, pero fuera de vigencia.</b>
          <p>El historial del titular sigue registrado. Para renovarlo, consulta con {org.name}.</p>
        </div>
      </div>
    ),
  };

  const rows = (items: [string, React.ReactNode, React.ReactNode?][]) =>
    items.map(([k, v, act]) => (
      <div className={act ? "row has-act" : "row"} key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
        {act}
      </div>
    ));

  const groups: React.ReactNode[] = [
    <div className="anim" key="emisor">
      <h2 className="grp-t">Emisor</h2>
      <div className="grp">
        <div className="org">
          <span className="org-logo" style={{ background: org.accentColor }}>
            {cert.certificate.org.initials}
          </span>
          <div>
            <b>{org.name}</b>
            <small>{[org.ruc ? `RUC ${org.ruc}` : null, org.city].filter(Boolean).join(" · ") || org.legalName}</small>
          </div>
          {org.slug && <Link href={`/o/${org.slug}`}>Ver sus cursos →</Link>}
        </div>
      </div>
    </div>,
    <div className="anim" key="titular">
      <h2 className="grp-t">Titular</h2>
      <dl className="grp" style={{ margin: 0 }}>
        {rows([
          ["Nombre", cert.holderName],
          ["Documento", <span className="mono num" key="d">{cert.documentType} {cert.documentMasked}</span>],
          ...(cert.profileSlug && st !== "risk"
            ? ([
                [
                  "Perfil",
                  <>
                    <Link href={`/p/${cert.profileSlug}`}>Ver perfil de {cert.holderFirstName}</Link>
                    <small>Todos sus certificados verificados</small>
                  </>,
                ],
              ] as [string, React.ReactNode][])
            : []),
        ])}
      </dl>
    </div>,
    <div className="anim" key="curso">
      <h2 className="grp-t">Curso y certificado</h2>
      <dl className={st === "risk" ? "grp dim" : "grp"} style={{ margin: 0 }}>
        {rows([
          ["Curso", cert.courseTitle],
          ...(cert.hours > 0 ? ([["Horas", <span className="num" key="h">{cert.hours} horas</span>]] as [string, React.ReactNode][]) : []),
          ...(cert.certificate.grade ? ([["Nota", <span className="num" key="n">{cert.certificate.grade}</span>]] as [string, React.ReactNode][]) : []),
          ["Emitido", cert.issuedAtFormatted],
          ["Vigencia", st === "risk" ? `Revocado el ${cert.revokedAtFormatted}` : until ? `Hasta el ${until}` : "Sin vencimiento"],
          ["Estado", seal.badge],
        ])}
      </dl>
    </div>,
    <div className="anim" key="codigo">
      <h2 className="grp-t">Código</h2>
      <dl className="grp" style={{ margin: 0 }}>
        {rows([["Código", <span className="mono" key="c">{cert.code}</span>, <CopyCode code={cert.code} key="cp" />]])}
      </dl>
    </div>,
  ];

  return (
    <PublicPage page="verificar">
      <main id="app" tabIndex={-1}>
        <section className="result wrap" aria-labelledby="h">
          <Link className="crumb" href="/v">
            <Icon name="back" />
            Verificar otro código
          </Link>
          <header className="r-head" role="status">
            <div className={`seal ${seal.cls}`} aria-hidden="true">
              <Icon name={seal.icon} pathLength={40} />
            </div>
            <div>
              <h1 id="h">{seal.h}</h1>
              <p className="meta">{meta[st]}</p>
            </div>
          </header>
          <div className="r-grid">
            <div className={st === "risk" ? "c-col is-void" : "c-col"}>
              <Certificate
                cert={cert.certificate}
                overlay={
                  st === "risk" ? (
                    <div className="void">
                      <span>REVOCADO</span>
                    </div>
                  ) : undefined
                }
              />
              <div className="c-actions">
                {st !== "risk" && (
                  <a className="btn btn-ghost btn-sm" href={`/v/${cert.code}/pdf`}>
                    <Icon name="dl" />
                    Descargar PDF
                  </a>
                )}
                <ShareVerification url={verifyUrl} />
              </div>
              <p className="c-note">
                {st === "risk"
                  ? "El PDF de un certificado revocado no se puede descargar."
                  : "Si el papel que tienes en la mano no coincide con esta imagen, el papel no es válido."}
              </p>
            </div>
            <div className="sheet">
              {[callout[st], ...groups].map((g, i) => (
                <div key={i} className="anim-slot" style={{ display: "contents", ["--d" as string]: `${320 + i * 70}ms` }}>
                  {g}
                </div>
              ))}
            </div>
          </div>
          <div className="again">
            <div>
              <h2>Verificar otro código</h2>
              <p>Comprueba todos los certificados que necesites. No hace falta cuenta.</p>
            </div>
            <div>
              <CodeField id="code2" />
            </div>
          </div>
        </section>
      </main>
    </PublicPage>
  );
}
