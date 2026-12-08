import type { CSSProperties } from "react";
import { BrandMark } from "@/components/avala/site/brand-mark";
import type { CertificatePart, CertificateView } from "./types";

/**
 * El certificado como objeto (A4 horizontal, medido en cqw).
 * Los estilos viven en la hoja de cada página (`.cert-wrap`, `.cert`, `.c-*`).
 */
export function Certificate({
  cert,
  focus,
  decorative = false,
  className,
  style,
  overlay,
  dataTarget,
}: {
  overlay?: React.ReactNode;
  /** Parte que se enciende cuando el recorte entra en pantalla (landing, móvil). */
  dataTarget?: CertificatePart;
  cert: CertificateView;
  focus?: CertificatePart | "off";
  decorative?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const micro = Array(8).fill(`${cert.holderName} · ${cert.code}`).join(" · ");
  return (
    <div
      className={`cert-wrap${className ? ` ${className}` : ""}`}
      style={{ ...style, ["--org" as string]: cert.org.color }}
    >
      <article
        className="cert"
        data-focus={focus}
        data-target={dataTarget}
        aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : `Certificado ${cert.code} emitido por ${cert.org.name}`}
      >
        <div className="c-micro" aria-hidden="true">
          {micro}
        </div>
        <div className="c-body">
          <header className="c-head" data-part="emisor">
            <div className="c-logo">
              {cert.org.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cert.org.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} />
              ) : (
                cert.org.initials
              )}
            </div>
            <div className="c-org">
              {cert.org.name}
              {cert.org.subtitle && <small>{cert.org.subtitle}</small>}
            </div>
            <div className="c-no">
              {cert.number && <>Nº {cert.number}</>}
              {cert.number && cert.org.city && <br />}
              {cert.org.city}
            </div>
          </header>
          <div className="c-main">
            <div className="c-kind" data-part="curso">{cert.kind}</div>
            <div className="c-to" data-part="curso">Se otorga a</div>
            <div className="c-name" data-part="curso">{cert.holderName}</div>
            <div className="c-course" data-part="curso">
              por haber aprobado el curso <b>{cert.courseTitle}</b>
              {cert.courseDetail ? `, ${cert.courseDetail}` : "."}
            </div>
            <div className="c-strip">
              {cert.hours != null && cert.hours > 0 && (
                <div data-part="curso">
                  Horas<b>{cert.hours}</b>
                </div>
              )}
              {cert.grade && (
                <div data-part="nota">
                  Nota<b>{cert.grade}</b>
                </div>
              )}
              <div data-part="curso">
                Emitido<b>{cert.issued}</b>
              </div>
              {cert.place && (
                <div data-part="emisor">
                  Lugar<b>{cert.place}</b>
                </div>
              )}
            </div>
          </div>
          <div className="c-signs" data-part="emisor">
            {cert.signers.slice(0, 2).map((s) => (
              <div className="c-sign" key={`${s.name}-${s.role}`}>
                {s.signatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.signatureUrl} alt="" style={{ width: "12cqw", height: "4.2cqw", objectFit: "contain", objectPosition: "left bottom", marginBottom: "-.6cqw" }} />
                ) : (
                  <span style={{ display: "block", height: "3.6cqw" }} />
                )}
                <div>
                  {s.name}
                  <small>{s.role}</small>
                </div>
              </div>
            ))}
          </div>
          <aside className="c-side" data-part="codigo">
            <div className="c-qr" dangerouslySetInnerHTML={{ __html: cert.qrSvg }} />
            <div className="c-code">{cert.code}</div>
            <div className="c-verify">Verifica este certificado en {cert.verifyUrl}</div>
            <div className="c-custody">
              <BrandMark className="" />
              Emitido y custodiado por Avala
            </div>
          </aside>
        </div>
      </article>
      {overlay}
    </div>
  );
}
