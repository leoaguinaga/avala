import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import "../../../../_styles/curso.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { Certificate } from "@/components/avala/certificate/certificate";
import type { CertificateView } from "@/components/avala/certificate/types";
import { CourseEnrollProvider, type GroupLabels } from "@/features/course-page/components/course-enroll-context";
import { CourseBuy, CourseMobileBar } from "@/features/course-page/components/course-buy";
import { CourseEffects } from "@/features/course-page/components/course-effects";
import { EnrollSheet } from "@/features/course-page/components/enroll-sheet";
import { getCoursePageData, type CoursePageLessonKind } from "@/server/services/course-page.service";
import { certificateQrSvg, publicBaseUrl } from "@/server/certificate-qr";
import { dayMonth, shortRange, weekdayDayMonth } from "@/lib/dates-es";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string; curso: string }>;
}

const load = cache((slug: string, curso: string) => getCoursePageData(slug, curso));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, curso } = await params;
  const data = await load(slug, curso);
  if (!data) return { title: "Curso no encontrado" };
  return {
    title: `${data.course.title} · ${data.org.name}`,
    description: data.course.summary,
    alternates: { canonical: `/o/${slug}/cursos/${curso}` },
  };
}

const KIND: Record<CoursePageLessonKind, { icon: string; cls: string; prefix: string }> = {
  LIVE: { icon: "i-live", cls: "live", prefix: "Clase en vivo: " },
  VIDEO: { icon: "i-play", cls: "", prefix: "" },
  DOCUMENT: { icon: "i-doc", cls: "", prefix: "" },
  LINK: { icon: "i-link", cls: "", prefix: "" },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function CoursePage({ params }: PageProps) {
  const { slug, curso } = await params;
  const data = await load(slug, curso);
  if (!data) notFound();
  const { org, course, groups, signers } = data;

  const shortName = org.name.replace(/\s+(SAC|S\.A\.C\.|EIRL|SRL|S\.A\.)$/i, "");
  const virtual = !/presencial/i.test(course.modality);
  const free = course.pricePen === null || course.pricePen <= 0;
  const wa = org.phone ? `https://wa.me/${org.phone.replace(/\D/g, "").replace(/^(?!51)(9\d{8})$/, "51$1")}` : null;
  const askHref = wa ?? (org.email ? `mailto:${org.email}` : null);

  const labels: Record<string, GroupLabels> = Object.fromEntries(
    groups.map((g) => {
      const s = new Date(g.startsAt);
      const e = g.endsAt ? new Date(g.endsAt) : null;
      return [
        g.id,
        {
          name: g.name,
          when: e ? shortRange(s, e) : `desde el ${dayMonth(s)}`,
          short: `${g.name} · desde el ${dayMonth(s)}`,
          start: weekdayDayMonth(s),
        },
      ];
    })
  );

  const payMethods = [org.payment.yape && "Yape", org.payment.plin && "Plin", org.payment.bank && "Transferencia"].filter(
    Boolean
  ) as string[];

  const included = [
    course.liveCount > 0 ? `${plural(course.liveCount, "clase en vivo", "clases en vivo")}` : null,
    course.lessonsCount > 0 ? "Materiales y clases en tu aula virtual" : null,
    "Certificado verificable con código y QR",
  ].filter(Boolean) as string[];

  const qr = await certificateQrSvg(`${publicBaseUrl()}/v`);
  const sample: CertificateView = {
    code: "AVL-XXXX-XXXX",
    number: "000000",
    kind: course.passingScore !== null ? "Certificado de aprobación" : "Certificado de participación",
    holderName: "Tu nombre aquí",
    courseTitle: course.title,
    courseDetail: `en modalidad ${course.modality.toLowerCase()}.`,
    hours: course.hours || null,
    grade: course.passingScore !== null ? "— / 20" : null,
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

  const facts = [
    course.hours > 0 && { icon: "i-clock", text: plural(course.hours, "hora", "horas") },
    course.liveCount > 0
      ? { icon: "i-live", text: plural(course.liveCount, "clase en vivo", "clases en vivo") }
      : course.lessonsCount > 0 && { icon: "i-doc", text: plural(course.lessonsCount, "lección", "lecciones") },
    { icon: virtual ? "i-laptop" : "i-cal", text: course.modality },
  ].filter(Boolean) as { icon: string; text: string }[];

  const faqs = [
    !free && {
      q: "¿Cuánto tarda la confirmación de mi pago?",
      a: `${shortName} revisa los comprobantes y te avisa por correo apenas confirma tu pago. Tu cupo queda reservado 48 horas mientras tanto.`,
    },
    {
      q: "¿Con qué nombre sale mi certificado?",
      a: "Con el que figura en RENIEC para tu DNI. Si te matriculas con carné de extranjería, con el que escribas, tal como figura en tu documento.",
    },
    {
      q: "¿Cómo verifica una empresa mi certificado?",
      a: `Entrando a ${sample.verifyUrl} con el código impreso o escaneando el QR. Ve quién lo emitió, a nombre de quién y si sigue vigente.`,
    },
    askHref &&
      !free && {
        q: "¿Mi empresa puede pagar el curso?",
        a: `Escríbele a ${shortName} antes de pagar para coordinar el comprobante a nombre de tu empresa.`,
      },
  ].filter(Boolean) as { q: string; a: string }[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary,
    provider: { "@type": "Organization", name: org.name, url: `${publicBaseUrl()}/o/${org.slug}` },
    ...(course.pricePen
      ? { offers: { "@type": "Offer", price: course.pricePen, priceCurrency: "PEN", category: "Paid" } }
      : {}),
  };

  return (
    <PublicPage page="curso">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Sprite />
      <CourseEnrollProvider groups={groups} labels={labels} coursePrice={course.pricePen}>
        <main className="wrap" style={{ ["--org" as string]: org.color }}>
          <nav className="crumbs" aria-label="Ruta">
            <a href={`/o/${org.slug}`}>{org.name}</a>
            <svg className="ico" viewBox="0 0 24 24">
              <use href="#i-right" />
            </svg>
            <a href={`/o/${org.slug}#cursos`}>Cursos</a>
            <svg className="ico" viewBox="0 0 24 24">
              <use href="#i-right" />
            </svg>
            <span aria-current="page">{course.title}</span>
          </nav>

          <div className="layout">
            <header className="head">
              <h1 id="course-title">{course.title}</h1>
              <p className="promise">{course.summary}</p>
              <div className="facts">
                {facts.map((f) => (
                  <span className="fact" key={f.text}>
                    <svg className="ico">
                      <use href={`#${f.icon}`} />
                    </svg>
                    {f.text}
                  </span>
                ))}
                <span className="fact ok">
                  <svg className="ico">
                    <use href="#i-shield" />
                  </svg>
                  Certificado verificable
                </span>
              </div>
              <div className="by">
                <span className="av" style={{ ["--c" as string]: org.color }}>
                  {course.instructor.initials}
                </span>
                <div>
                  <b>{course.instructor.name}</b>
                  <small>Docente del curso · {org.name}</small>
                </div>
              </div>
            </header>

            <CourseBuy included={included} payMethods={payMethods} askHref={askHref} orgShortName={shortName} />

            <div className="rest">
              {course.modules.length > 0 && (
                <section className="sec" aria-labelledby="h-syl">
                  <div className="syl-head">
                    <div>
                      <h2 id="h-syl">Temario</h2>
                      <p className="lead">Cada módulo se abre en tu aula con sus clases, materiales y evaluaciones.</p>
                    </div>
                  </div>
                  <div className="blocks" id="blocks">
                    {course.modules.map((m, i) => {
                      const last = i === course.modules.length - 1;
                      return (
                        <details className="blk" key={m.id} open={i === 0}>
                          <summary>
                            <span className="wk">Módulo {i + 1}</span>
                            <h3>{m.title}</h3>
                            <span className="dates">{plural(m.lessons.length, "recurso", "recursos")}</span>
                            <svg className="chev ico">
                              <use href="#i-chev" />
                            </svg>
                          </summary>
                          <div className="body">
                            <ul>
                              {m.lessons.map((l) => {
                                const k = KIND[l.kind];
                                return (
                                  <li key={l.id}>
                                    <span className={`k ${k.cls}`}>
                                      <svg className="ico">
                                        <use href={`#${k.icon}`} />
                                      </svg>
                                    </span>
                                    {k.prefix}
                                    {l.title}
                                  </li>
                                );
                              })}
                              {last && course.passingScore !== null && (
                                <li>
                                  <span className="k">
                                    <svg className="ico">
                                      <use href="#i-exam" />
                                    </svg>
                                  </span>
                                  Evaluación final · nota mínima {course.passingScore}
                                </li>
                              )}
                            </ul>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="sec" aria-labelledby="h-pass">
                <h2 id="h-pass">Cómo obtienes el certificado</h2>
                <p className="lead">
                  Lo emite {org.name} {course.passingScore !== null ? "cuando apruebas el curso" : "cuando completas el curso"}, con tu
                  nombre y un código único.
                </p>
                <div className="pass">
                  <div className="rules">
                    {course.passingScore !== null && (
                      <div className="rule">
                        <span className="big num">
                          {course.passingScore}
                          <small> /20</small>
                        </span>
                        <div>
                          <b>Nota mínima para aprobar</b>
                          <span>En la evaluación final del curso.</span>
                        </div>
                      </div>
                    )}
                    {course.hours > 0 && (
                      <div className="rule">
                        <span className="big num">
                          {course.hours}
                          <small> h</small>
                        </span>
                        <div>
                          <b>Horas en tu certificado</b>
                          <span>Las que dura el curso completo.</span>
                        </div>
                      </div>
                    )}
                    <div className="rule">
                      <span className="big num">
                        24<small>/7</small>
                      </span>
                      <div>
                        <b>Verificable en línea</b>
                        <span>Cualquier empresa lo comprueba con su código o su QR.</span>
                      </div>
                    </div>
                  </div>
                  <div className="mini-cert" aria-hidden="true">
                    <Certificate cert={sample} className="yours" decorative />
                  </div>
                </div>
              </section>

              <section className="sec" aria-labelledby="h-teach">
                <h2 id="h-teach">Tu docente</h2>
                <div className="teacher">
                  <span className="av" style={{ ["--c" as string]: org.color }}>
                    {course.instructor.initials}
                  </span>
                  <div>
                    <h3>{course.instructor.name}</h3>
                    <span className="role">{course.instructor.about ?? `Docente del curso · ${org.name}`}</span>
                  </div>
                </div>
              </section>

              <section className="sec" aria-labelledby="h-req">
                <h2 id="h-req">Qué necesitas</h2>
                <ul className="reqs">
                  <li>
                    <svg className="ico">
                      <use href="#i-id" />
                    </svg>
                    <b>DNI o carné de extranjería</b>Tu certificado sale a tu nombre y con tu documento.
                  </li>
                  {virtual && (
                    <li>
                      <svg className="ico">
                        <use href="#i-laptop" />
                      </svg>
                      <b>Celular o laptop</b>Con internet, para entrar a tu aula{course.liveCount > 0 ? " y a las clases en vivo" : ""}.
                    </li>
                  )}
                  <li>
                    <svg className="ico">
                      <use href="#i-chat" />
                    </svg>
                    <b>Correo y WhatsApp</b>Ahí te avisamos cuando se confirme tu matrícula y se abra tu aula.
                  </li>
                </ul>
              </section>

              <section className="sec" aria-labelledby="h-faq">
                <h2 id="h-faq">Preguntas</h2>
                <div className="faq">
                  {faqs.map((f) => (
                    <details key={f.q}>
                      <summary>
                        {f.q}
                        <svg className="ico">
                          <use href="#i-plus" />
                        </svg>
                      </summary>
                      <p>{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </main>
        <CourseMobileBar />
        <EnrollSheet
          course={{ id: course.id, title: course.title }}
          org={{ name: org.name, payment: org.payment }}
          orgShortName={shortName}
          identitySimulated={!process.env.DECOLECTA_TOKEN}
        />
      </CourseEnrollProvider>
      <CourseEffects />
    </PublicPage>
  );
}

/** Íconos del prototipo (se usan con <use href="#i-…">). */
function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></symbol>
      <symbol id="i-clock" viewBox="0 0 24 24"><path d="M12 7v5l3 2" /><path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18" /></symbol>
      <symbol id="i-cal" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /></symbol>
      <symbol id="i-live" viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 10.5 5-3v9l-5-3" /></symbol>
      <symbol id="i-play" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18" /><path d="m10 8.5 5.5 3.5-5.5 3.5z" /></symbol>
      <symbol id="i-doc" viewBox="0 0 24 24"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v5h5" /></symbol>
      <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></symbol>
      <symbol id="i-exam" viewBox="0 0 24 24"><path d="M12 3 3 8l9 5 9-5-9-5z" /><path d="M7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5" /></symbol>
      <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3z" /><path d="m8.8 12 2.2 2.2 4.2-4.4" /></symbol>
      <symbol id="i-chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
      <symbol id="i-right" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></symbol>
      <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
      <symbol id="i-x" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17" /></symbol>
      <symbol id="i-laptop" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="11" rx="2" /><path d="M2 19h20" /></symbol>
      <symbol id="i-id" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M15 10h3M15 13h3" /></symbol>
      <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 16V4m-4.5 4.5L12 4l4.5 4.5M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" /></symbol>
      <symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></symbol>
    </svg>
  );
}
