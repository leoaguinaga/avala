import type { Metadata } from "next";
import "../_styles/verificar.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { Certificate } from "@/components/avala/certificate/certificate";
import { CodeField } from "@/features/verification/components/code-field";
import { exampleCertificate } from "@/server/example-certificate";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";

export const metadata: Metadata = {
  title: "Verificar un certificado",
  description: "Escribe el código AVL de un certificado y comprueba si es válido, está vencido o fue revocado.",
  alternates: { canonical: "/v" },
};

export default async function VerifySearchPage() {
  const [example, qr] = await Promise.all([exampleCertificate(), certificateQrSvg(`${publicBaseUrl()}/v`)]);
  return (
    <PublicPage page="verificar">
      <main id="app" tabIndex={-1}>
        <section className="search wrap" aria-labelledby="h">
          <div className="eyebrow">Verificación de certificados</div>
          <h1 id="h">Verifica un certificado.</h1>
          <p className="lede">
            Escribe el código que aparece debajo del QR. Te mostramos lo que el emisor registró, tal como está hoy.
          </p>
          <div>
            <CodeField id="code" />
          </div>
          <div className="helps">
            <article className="help">
              <div className="peek">
                <Certificate cert={example} decorative />
              </div>
              <div>
                <h2>Dónde está el código</h2>
                <p>En la esquina inferior derecha del certificado, debajo del QR. Empieza siempre con AVL.</p>
              </div>
            </article>
            <article className="help">
              <div className="scan" aria-hidden="true">
                <div className="frame">
                  <i />
                  <i />
                  <i />
                  <i />
                  <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
                  <span className="line" />
                </div>
              </div>
              <div>
                <h2>O escanea el QR</h2>
                <p>Apunta la cámara de tu celular al QR. Te trae directo a esta página, con el código ya puesto.</p>
              </div>
            </article>
          </div>
        </section>
      </main>
    </PublicPage>
  );
}
