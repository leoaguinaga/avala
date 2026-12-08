import { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronRight, Search, Shield, User } from "lucide-react";
import { PublicNav } from "@/components/avala/public-nav";
import { PublicFooter } from "@/components/avala/public-footer";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";
import { buttonVariants } from "@/components/ui/button";
import { VerificationSearchForm } from "@/features/verification/components/verification-search-form";
import { HeroVerificationMock } from "@/features/landing/components/hero-verification-mock";
import { LandingFaq } from "@/features/landing/components/landing-faq";
import { LANDING_FAQS } from "@/features/landing/data/faqs";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Avala — Certificados que se verifican en 5 segundos",
  description:
    "Avala es el aula virtual y el certificado verificable de tu institución. Cursos grabados, evaluaciones con nota sobre 20, cobros por Yape y QR verificable.",
};

export default function LandingPage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: LANDING_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Avala",
    url: "https://avala.pe",
    description:
      "Plataforma de aulas virtuales y certificados verificables para instructores, certificadoras e institutos del Perú.",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <PublicNav
        brand={{ type: "avala", href: "/" }}
        links={[
          { label: "Producto", href: "#producto" },
          { label: "Para quién", href: "#para-quien" },
          { label: "Precios", href: "#demo" },
          { label: "Verificar certificado", href: "/v" },
        ]}
        actions={[
          { label: "Iniciar sesión", href: "/ingresar", variant: "secondary" },
          { label: "Pedir una demo", href: "#demo", variant: "primary" },
        ]}
      />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-20 md:gap-[120px] px-5 md:px-12 lg:px-[96px] pt-10 md:pt-[88px] pb-20 md:pb-24">
        {/* Hero */}
        <section
          id="para-quien"
          className="flex flex-col lg:flex-row items-center gap-10 lg:gap-16"
        >
          <div className="flex flex-1 flex-col items-start gap-6 min-w-0">
            <div className="inline-flex h-[30px] items-center gap-2 rounded-full border border-border bg-popover pl-2.5 pr-3">
              <Shield className="size-[14px] text-muted-foreground" aria-hidden="true" />
              <span className="text-[12px] font-medium tracking-[0.01em] text-muted-foreground">
                Para instructores, certificadoras e institutos del Perú
              </span>
            </div>

            <h1 className="text-[44px] sm:text-[60px] lg:text-[76px] font-light leading-[0.98] tracking-[-0.04em] text-foreground">
              Certificados que se verifican en 5 segundos.
            </h1>

            <p className="text-[18px] leading-[1.55] text-muted-foreground">
              Avala es el aula y el certificado de tu institución, con tu marca. Cursos grabados, examen con nota sobre 20, pagos por Yape confirmados en un clic y un QR que cualquiera puede comprobar.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#demo"
                className={buttonVariants({ variant: "default" })}
              >
                <span>Pedir una demo</span>
                <ChevronRight className="size-5" aria-hidden="true" />
              </a>
              <Link
                href="/v/AVL-7Q4K-2M9X"
                className={buttonVariants({ variant: "secondary" })}
              >
                <Search className="size-5" aria-hidden="true" />
                <span>Ver un certificado real</span>
              </Link>
            </div>

            <p className="text-[12px] tracking-[0.01em] text-muted-foreground">
              Demo de 30 minutos con tus propios cursos. Sin tarjeta.
            </p>
          </div>

          <div className="w-full lg:w-[520px] shrink-0">
            <HeroVerificationMock />
          </div>
        </section>

        {/* Fila de confianza (sin logos de terceros sin permiso: solo nombre en texto + cuadrado de marca) */}
        <section
          aria-label="Organizaciones de ejemplo"
          className="flex flex-wrap items-center gap-x-10 gap-y-4 text-[14px]"
        >
          <span className="text-muted-foreground">Ya certifican con Avala</span>

          <Link
            href="/o/altura-segura"
            className="inline-flex items-center gap-2 font-medium text-foreground hover:underline"
          >
            <OrgMark
              name="Altura Segura SAC"
              accentColor="#e8590c"
              size="sm"
            />
            <span>Altura Segura SAC</span>
          </Link>

          <Link
            href="/o/instituto-contable-del-norte"
            className="inline-flex items-center gap-2 font-medium text-foreground hover:underline"
          >
            <OrgMark
              name="Instituto Contable del Norte"
              accentColor="#0f5f5c"
              size="sm"
            />
            <span>Instituto Contable del Norte</span>
          </Link>

          <Link
            href="/o/avala"
            className="inline-flex items-center gap-2 font-medium text-foreground hover:underline"
          >
            <OrgMark
              name="Clínica Escuela Lambayeque"
              accentColor="#1f4fd8"
              size="sm"
            />
            <span>Clínica Escuela Lambayeque</span>
          </Link>

          <span className="text-[12px] text-disabled-foreground">
            (organizaciones de ejemplo)
          </span>
        </section>

        {/* Bento 2x2: Producto */}
        <section id="producto" className="flex flex-col gap-8">
          <div className="max-w-[720px] flex flex-col gap-3">
            <h2 className="type-display-l text-foreground">
              Todo lo que pasa entre la matrícula y el certificado
            </h2>
            <p className="text-[18px] leading-[1.55] text-muted-foreground">
              Lo que hoy haces con Drive, WhatsApp y Excel, en un solo lugar y con tu marca.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Tarjeta 1: Cobros */}
            <div className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-muted px-1.5 pb-1.5">
              <div className="flex flex-col gap-1 px-4 pt-[18px] pb-3.5">
                <h3 className="type-h2 text-foreground">
                  Cobros que no se pierden
                </h3>
                <p className="text-[14px] leading-[1.45] text-muted-foreground">
                  Tus alumnos pagan por Yape, Plin o transferencia y tú confirmas varios a la vez. Cada confirmación queda en el historial.
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-border bg-popover overflow-hidden divide-y divide-border">
                {[
                  { name: "Rosa Quispe Huamán", amount: "S/ 180.00", checked: true },
                  { name: "Jorge Sánchez Paredes", amount: "S/ 180.00", checked: true },
                  { name: "Lucía Ramos Vega", amount: "S/ 150.00", checked: false },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className={
                        row.checked
                          ? "flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-primary text-primary-foreground"
                          : "flex size-5 shrink-0 rounded-[var(--radius-xs)] border-[1.5px] border-input bg-card"
                      }
                    >
                      {row.checked && <Check className="size-3.5" />}
                    </span>
                    <span className="flex-1 text-[14px] font-medium text-foreground truncate">
                      {row.name}
                    </span>
                    <span className="font-mono text-[12px] text-muted-foreground whitespace-nowrap">
                      {row.amount}
                    </span>
                    <StatusBadge label="Por confirmar" tone="warning" />
                  </div>
                ))}
              </div>
            </div>

            {/* Tarjeta 2: Evaluación */}
            <div className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-muted px-1.5 pb-1.5">
              <div className="flex flex-col gap-1 px-4 pt-[18px] pb-3.5">
                <h3 className="type-h2 text-foreground">
                  Evaluación que vale algo
                </h3>
                <p className="text-[14px] leading-[1.45] text-muted-foreground">
                  Quiz por módulo, examen final con nota mínima, intentos y espera entre intentos. Escala vigesimal, como en el aula.
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-border bg-popover overflow-hidden divide-y divide-border text-[14px]">
                {[
                  { label: "Nota mínima", value: "14 / 20" },
                  { label: "Intentos", value: "3" },
                  { label: "Espera entre intentos", value: "24 h" },
                  { label: "Banco de preguntas", value: "45" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="font-mono font-medium text-foreground">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tarjeta 3: Video */}
            <div className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-muted px-1.5 pb-1.5">
              <div className="flex flex-col gap-1 px-4 pt-[18px] pb-3.5">
                <h3 className="type-h2 text-foreground">
                  Video que carga con datos móviles
                </h3>
                <p className="text-[14px] leading-[1.45] text-muted-foreground">
                  Subes el video una vez; se convierte a 360, 720 y 1080 y el alumno retoma donde se quedó.
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-border bg-popover overflow-hidden">
                <div className="flex h-[180px] flex-col justify-end gap-2 bg-inverse px-4 pb-3.5 text-inverse-foreground">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                    <div className="h-1 w-2/5 rounded-full bg-white" />
                  </div>
                  <span className="font-mono text-[12px]">
                    04:30 / 12:00 · 720p
                  </span>
                </div>
              </div>
            </div>

            {/* Tarjeta 4: Marca */}
            <div className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-border bg-muted px-1.5 pb-1.5">
              <div className="flex flex-col gap-1 px-4 pt-[18px] pb-3.5">
                <h3 className="type-h2 text-foreground">
                  Tu marca, no la nuestra
                </h3>
                <p className="text-[14px] leading-[1.45] text-muted-foreground">
                  Tu logo y tu color en el aula, en los correos y en cada certificado. Avala solo firma abajo, en pequeño.
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-border bg-popover p-5 flex flex-col gap-3">
                <div className="inline-flex h-9 w-fit items-center gap-2 rounded-full border border-border bg-card pl-2.5 pr-3.5">
                  <OrgMark
                    name="Altura Segura SAC"
                    accentColor="#e8590c"
                    size="sm"
                    className="size-[18px]"
                  />
                  <span className="text-[14px] font-medium text-foreground">
                    Altura Segura SAC
                  </span>
                </div>

                <div className="inline-flex h-9 w-fit items-center gap-2 rounded-full border border-border bg-card pl-2.5 pr-3.5">
                  <OrgMark
                    name="Instituto Contable del Norte"
                    accentColor="#0f5f5c"
                    size="sm"
                    className="size-[18px]"
                  />
                  <span className="text-[14px] font-medium text-foreground">
                    Instituto Contable del Norte
                  </span>
                </div>

                <p className="text-[12px] tracking-[0.01em] text-muted-foreground">
                  Mismo producto, dos instituciones distintas.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Banda Verifica un certificado */}
        <section
          aria-labelledby="verifica-banda-title"
          className="flex flex-col lg:flex-row items-start lg:items-center gap-8 lg:gap-12 rounded-[var(--radius-xl)] border border-border bg-muted p-6 sm:p-10 lg:p-14"
        >
          <div className="flex flex-1 flex-col gap-3">
            <h2 id="verifica-banda-title" className="type-display-l text-foreground">
              Cualquiera lo puede verificar.
            </h2>
            <p className="text-[18px] leading-[1.55] text-muted-foreground">
              Un empleador escanea el QR o escribe el código y ve, en segundos, si es válido, quién lo emitió y a nombre de quién. Si revocas un certificado, la verificación lo dice al instante.
            </p>
          </div>

          <div className="w-full lg:w-[460px] shrink-0">
            <VerificationSearchForm
              label=""
              placeholder="AVL-7Q4K-2M9X"
              buttonLabel="Verificar ahora"
            />
          </div>
        </section>

        {/* Adelanto del perfil público */}
        <section className="flex flex-col-reverse lg:flex-row items-center gap-8 lg:gap-12">
          <div className="w-full lg:w-[460px] shrink-0">
            <GroupCard>
              <GroupHeader>
                <div className="flex items-center gap-2 min-w-0">
                  <User className="size-4 text-foreground shrink-0" aria-hidden="true" />
                  <span className="text-[14px] font-medium text-foreground truncate">
                    Rosa Quispe Huamán
                  </span>
                </div>
                <Link
                  href="/p/rosa-quispe"
                  className="font-mono text-[12px] text-muted-foreground hover:text-foreground whitespace-nowrap"
                >
                  avala.pe/p/rosa-quispe
                </Link>
              </GroupHeader>
              <GroupList>
                {[
                  {
                    title: "Trabajo seguro en altura · N1",
                    org: "Altura Segura SAC",
                    color: "#e8590c",
                  },
                  {
                    title: "NIIF para pymes · 2026",
                    org: "Instituto Contable del Norte",
                    color: "#0f5f5c",
                  },
                  {
                    title: "Inducción SSOMA 2026",
                    org: "Altura Segura SAC",
                    color: "#e8590c",
                  },
                ].map((item) => (
                  <GroupRow key={item.title}>
                    <div className="flex items-center gap-3 min-w-0">
                      <OrgMark
                        name={item.org}
                        accentColor={item.color}
                        size="xs"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-medium text-foreground truncate">
                          {item.title}
                        </span>
                        <span className="text-[12px] text-muted-foreground truncate">
                          {item.org}
                        </span>
                      </div>
                    </div>
                    <StatusBadge label="Válido" tone="success" />
                  </GroupRow>
                ))}
              </GroupList>
            </GroupCard>
          </div>

          <div className="flex flex-1 flex-col gap-3">
            <h2 className="type-display-l text-foreground">
              Un perfil con todo lo que tus alumnos aprobaron.
            </h2>
            <p className="text-[18px] leading-[1.55] text-muted-foreground">
              Cada alumno tiene un enlace con sus certificados verificados, de todas las instituciones. Lo comparte en su CV o por WhatsApp. Sin publicaciones, sin seguidores: solo pruebas.
            </p>
          </div>
        </section>

        {/* Cierre sin precio + FAQ */}
        <section
          id="demo"
          className="flex flex-col lg:flex-row items-start gap-10 lg:gap-12"
        >
          <div className="flex flex-1 flex-col items-start gap-4">
            <h2 className="type-display-l text-foreground">
              Empieza con tus próximos alumnos.
            </h2>
            <p className="text-[18px] leading-[1.55] text-muted-foreground">
              Te mostramos Avala con tus propios cursos. El precio depende de cuántos alumnos certificas al mes; lo vemos juntos en la demo.
            </p>
            <a
              href="mailto:hola@avala.pe?subject=Demo%20de%20Avala"
              className={buttonVariants({ variant: "default" })}
            >
              <span>Pedir una demo</span>
              <ChevronRight className="size-5" aria-hidden="true" />
            </a>
          </div>

          <div className="w-full lg:w-[560px] shrink-0">
            <LandingFaq />
          </div>
        </section>
      </main>

      <PublicFooter />
    </>
  );
}
