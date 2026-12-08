// Generado desde docs/propuestas/landing.html (sección <main>). Contenido de ejemplo marcado como tal.
import type { CSSProperties, ReactNode } from "react";
import { Certificate } from "@/components/avala/certificate/certificate";
import type { CertificatePart, CertificateView } from "@/components/avala/certificate/types";

const S = (o: Record<string, string>) => o as CSSProperties;
const ORIGIN: Record<CertificatePart, string> = { emisor: "0% 0%", curso: "0% 55%", nota: "0% 72%", codigo: "100% 100%" };

export function LandingSections({ cert, catalog }: { cert: CertificateView; catalog: ReactNode }) {
  const hero = <Certificate cert={cert} />;
  const pinned = <Certificate cert={cert} focus="emisor" decorative />;
  const crop = (p: CertificatePart) => (
    <Certificate cert={cert} focus="off" decorative style={S({ "--o": ORIGIN[p] })} dataTarget={p} />
  );
  return (
<main id="top">
  <section className="hero" aria-labelledby="h-hero">
    <div className="flow" aria-hidden="true">
      <div className="tp" style={S({ left: "7%", top: "clamp(300px,30vw,350px)", "--d": "700ms" })}><span className="chip-msg" style={S({ "--t": "9s", "--b": "-2s" })}><i className="ok"><svg viewBox="0 0 24 24"><path d="M9 11l2 2 4-4" /><rect x="4" y="3" width="16" height="18" rx="3" /></svg></i>Examen final <b className="num">18 / 20</b></span></div>
      <div className="tp" style={S({ left: "12%", top: "clamp(380px,36vw,440px)", "--d": "850ms" })}><span className="chip-msg" style={S({ "--t": "10s", "--b": "-5s" })}><i className=""><svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5z" /><path d="m3 13 9 5 9-5" /></svg></i>Faltan <b>2 módulos</b> para terminar</span></div>
      <div className="tp" style={S({ right: "8%", top: "clamp(290px,29vw,335px)", "--d": "775ms" })}><span className="chip-msg" style={S({ "--t": "8.5s", "--b": "-3.5s" })}><i className="ok"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M7 15h3" /></svg></i>Pago confirmado <b className="num">S/ 180</b></span></div>
      <div className="tp" style={S({ right: "11%", top: "clamp(375px,35vw,430px)", "--d": "925ms" })}><span className="chip-msg" style={S({ "--t": "9.5s", "--b": "-1s" })}><i className=""><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg></i><b>3 materiales</b> por revisar</span></div>
    </div>
    <div className="wrap">
      <h1 id="h-hero">Certificados que se defienden solos.</h1>
      <p className="lede">Avala ordena tu curso —<strong>clases, cobros y notas</strong>— y lo cierra con un certificado que cualquiera verifica en segundos.</p>
      <div className="ctas">
        <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
        <a className="btn btn-ghost" href="#cursos">Explorar cursos</a>
      </div>
      <p className="note">Para instructores, certificadoras e institutos del Perú.</p>
    </div>
    <div className="stage" id="stage">
      {hero}
      <p className="stage-caption">Certificado de ejemplo. Ni la organización ni la alumna son reales.</p>
    </div>
  </section>
  <section className="sec sec-alt" id="cursos" aria-labelledby="h-cursos">
    <div className="wrap">
      <div className="sec-head">
        <div>
          <h2 className="h2 reveal" id="h-cursos">Cursos con certificado verificable.</h2>
          <p className="sub reveal">De todas las organizaciones que enseñan con Avala. Cada curso tiene grupos con fecha de inicio y se paga por Yape, Plin o transferencia.</p>
        </div>
        <a className="link-arrow" href="/cursos">Ver todos los cursos <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
      </div>
      {catalog}
    </div>
  </section>
  <section className="sec testi" id="testimonios" aria-labelledby="h-testi">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-testi">Lo que cambia cuando el curso sale del chat.</h2>
      <p className="sub reveal">Instructores, certificadoras y alumnos, contado por ellos. <span className="ex-note">Testimonios de ejemplo.</span></p>
    </div>
    <div className="marquee" data-marquee>
      <div className="track" style={S({ "--dur": "70s" })}><figure className="t-card"><blockquote>Antes confirmaba los pagos uno por uno en WhatsApp. Ahora los veo en una lista y los confirmo en un minuto.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#c2410c" })} aria-hidden="true">MP</span><span><b>Milagros Puicón</b><small>Docente · Seguridad industrial</small></span></figcaption></figure><figure className="t-card"><blockquote>Mis alumnos dejaron de preguntarme qué tocaba cada semana. Lo ven en el aula, con fechas.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#9f1239" })} aria-hidden="true">AT</span><span><b>Ana Torres</b><small>Instructora de Excel</small></span></figcaption></figure><figure className="t-card"><blockquote>Una empresa nos llamó para comprobar un certificado. Les pasamos el código y en segundos lo vieron.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1d1d1f" })} aria-hidden="true">CD</span><span><b>Carlos Díaz</b><small>Gerente · Certificadora en Chiclayo</small></span></figcaption></figure><figure className="t-card"><blockquote>Pegué los enlaces de YouTube que ya tenía y el curso quedó armado en una tarde.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#0f5f5c" })} aria-hidden="true">JS</span><span><b>Jorge Sánchez</b><small>Docente · Instituto contable</small></span></figcaption></figure><figure className="t-card"><blockquote>Me gustó saber exactamente qué me faltaba para certificar. Sin preguntarle a nadie.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#6e6e73" })} aria-hidden="true">RQ</span><span><b>Rosa Quispe</b><small>Alumna · Trabajo seguro en altura</small></span></figcaption></figure><figure className="t-card"><blockquote>Compartí mi certificado en LinkedIn con su enlace de verificación. Me lo pidieron en una entrevista.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">LR</span><span><b>Lucía Ramos</b><small>Alumna · Enfermería en emergencias</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Antes confirmaba los pagos uno por uno en WhatsApp. Ahora los veo en una lista y los confirmo en un minuto.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#c2410c" })} aria-hidden="true">MP</span><span><b>Milagros Puicón</b><small>Docente · Seguridad industrial</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Mis alumnos dejaron de preguntarme qué tocaba cada semana. Lo ven en el aula, con fechas.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#9f1239" })} aria-hidden="true">AT</span><span><b>Ana Torres</b><small>Instructora de Excel</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Una empresa nos llamó para comprobar un certificado. Les pasamos el código y en segundos lo vieron.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1d1d1f" })} aria-hidden="true">CD</span><span><b>Carlos Díaz</b><small>Gerente · Certificadora en Chiclayo</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Pegué los enlaces de YouTube que ya tenía y el curso quedó armado en una tarde.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#0f5f5c" })} aria-hidden="true">JS</span><span><b>Jorge Sánchez</b><small>Docente · Instituto contable</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Me gustó saber exactamente qué me faltaba para certificar. Sin preguntarle a nadie.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#6e6e73" })} aria-hidden="true">RQ</span><span><b>Rosa Quispe</b><small>Alumna · Trabajo seguro en altura</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Compartí mi certificado en LinkedIn con su enlace de verificación. Me lo pidieron en una entrevista.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">LR</span><span><b>Lucía Ramos</b><small>Alumna · Enfermería en emergencias</small></span></figcaption></figure></div></div>
    <div className="marquee" data-marquee>
      <div className="track rev" style={S({ "--dur": "80s" })}><figure className="t-card"><blockquote>Me gustó saber exactamente qué me faltaba para certificar. Sin preguntarle a nadie.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#6e6e73" })} aria-hidden="true">RQ</span><span><b>Rosa Quispe</b><small>Alumna · Trabajo seguro en altura</small></span></figcaption></figure><figure className="t-card"><blockquote>Compartí mi certificado en LinkedIn con su enlace de verificación. Me lo pidieron en una entrevista.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">LR</span><span><b>Lucía Ramos</b><small>Alumna · Enfermería en emergencias</small></span></figcaption></figure><figure className="t-card"><blockquote>Ya no armamos los certificados en Word al final de cada grupo. Salen solos cuando el alumno aprueba.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">CE</span><span><b>Coordinación académica</b><small>Clínica Escuela Lambayeque</small></span></figcaption></figure><figure className="t-card"><blockquote>Califico sobre 20 como siempre, pero ahora la nota queda registrada y el alumno la ve al instante.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#0f5f5c" })} aria-hidden="true">RV</span><span><b>Ricardo Vela</b><small>Docente · Contabilidad para mypes</small></span></figcaption></figure><figure className="t-card"><blockquote>Antes confirmaba los pagos uno por uno en WhatsApp. Ahora los veo en una lista y los confirmo en un minuto.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#c2410c" })} aria-hidden="true">MP</span><span><b>Milagros Puicón</b><small>Docente · Seguridad industrial</small></span></figcaption></figure><figure className="t-card"><blockquote>Mis alumnos dejaron de preguntarme qué tocaba cada semana. Lo ven en el aula, con fechas.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#9f1239" })} aria-hidden="true">AT</span><span><b>Ana Torres</b><small>Instructora de Excel</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Me gustó saber exactamente qué me faltaba para certificar. Sin preguntarle a nadie.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#6e6e73" })} aria-hidden="true">RQ</span><span><b>Rosa Quispe</b><small>Alumna · Trabajo seguro en altura</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Compartí mi certificado en LinkedIn con su enlace de verificación. Me lo pidieron en una entrevista.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">LR</span><span><b>Lucía Ramos</b><small>Alumna · Enfermería en emergencias</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Ya no armamos los certificados en Word al final de cada grupo. Salen solos cuando el alumno aprueba.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#1f4fd8" })} aria-hidden="true">CE</span><span><b>Coordinación académica</b><small>Clínica Escuela Lambayeque</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Califico sobre 20 como siempre, pero ahora la nota queda registrada y el alumno la ve al instante.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#0f5f5c" })} aria-hidden="true">RV</span><span><b>Ricardo Vela</b><small>Docente · Contabilidad para mypes</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Antes confirmaba los pagos uno por uno en WhatsApp. Ahora los veo en una lista y los confirmo en un minuto.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#c2410c" })} aria-hidden="true">MP</span><span><b>Milagros Puicón</b><small>Docente · Seguridad industrial</small></span></figcaption></figure><figure className="t-card" aria-hidden="true"><blockquote>Mis alumnos dejaron de preguntarme qué tocaba cada semana. Lo ven en el aula, con fechas.</blockquote><figcaption><span className="t-av" style={S({ "--c": "#9f1239" })} aria-hidden="true">AT</span><span><b>Ana Torres</b><small>Instructora de Excel</small></span></figcaption></figure></div></div>
  </section>
  <section className="sec sec-alt" id="para-quien" aria-labelledby="h-who">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-who">Hecho para quien enseña y certifica.</h2>
      <p className="sub reveal">Si hoy tu curso vive en un grupo de WhatsApp, una carpeta de Drive y un Excel de pagos, Avala lo pone en orden sin cambiar cómo enseñas.</p>
      <div className="seg reveal" role="tablist" aria-label="Elige tu caso">
        <span className="seg-thumb" aria-hidden="true"></span>
        <button role="tab" id="t-ins" aria-controls="p-ins" aria-selected="true">Instructores independientes</button>
        <button role="tab" id="t-cer" aria-controls="p-cer" aria-selected="false" tabIndex={-1}>Certificadoras</button>
        <button role="tab" id="t-ist" aria-controls="p-ist" aria-selected="false" tabIndex={-1}>Institutos y academias</button>
      </div>
      <div className="roles">
        <article className="role" id="p-ins" role="tabpanel" aria-labelledby="t-ins">
          <div className="r-copy">
            <h3>Tus cursos y tus alumnos, fuera del chat.</h3>
            <p>Tienes cuatro cursos y veinte alumnos que te escriben a toda hora. Avala te da una página propia, matrículas que no se pierden y un aula donde cada alumno ve qué le toca.</p>
            <ul className="r-pts"><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Tu página en avala.pe con tus cursos y precios</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Pagos por Yape o Plin que confirmas en un clic</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Tus clases de YouTube y Zoom, ordenadas por semana</span></li></ul>
            <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
          </div>
          <div className="r-vis v-ins" aria-hidden="true">
            <div className="phone">
              <div className="ph-notch"></div>
              <div className="ph-url">avala.pe/o/ana-torres</div>
              <div className="ph-prof"><span className="t-av" style={S({ "--c": "#9f1239" })}>AT</span><b>Ana Torres</b><small>Instructora de Excel · Chiclayo</small></div>
              <div className="ph-course"><b>Excel intermedio para oficinas</b><small className="num">12 h · Inicio libre</small><span className="mono num">S/ 90</span></div>
              <div className="ph-course"><b>Tablas dinámicas desde cero</b><small className="num">8 h · 15 ene</small><span className="mono num">S/ 70</span></div>
              <div className="ph-course"><b>Power BI para reportes</b><small className="num">16 h · 2 feb</small><span className="mono num">S/ 150</span></div>
              <div className="ph-cta">Matricularme</div>
            </div>
            <div className="float-note fn-1"><span className="ti ok"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /></svg></span><div><b>Nueva matrícula</b><span>Jorge S. · Yape <em className="mono num">S/ 90</em></span></div><i className="fn-btn"><span>Confirmar</span><span>Confirmado</span></i></div>
            <div className="float-note fn-2"><span className="ti"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg></span><div><b>Sin mensajes nuevos</b><span>Tus alumnos ya saben qué toca</span></div></div>
          </div>
        </article>
        <article className="role" id="p-cer" role="tabpanel" aria-labelledby="t-cer" hidden>
          <div className="r-copy">
            <h3>Certificados que nadie puede falsificar.</h3>
            <p>Tu prestigio depende de que tus certificados valgan. Cada uno lleva tu RUC, tus firmas, un número correlativo y un código que cualquier empresa comprueba sin llamarte.</p>
            <ul className="r-pts"><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Emisión en lote al cerrar cada grupo</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Revocación inmediata, visible en la verificación</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Registro de cada vez que alguien verifica</span></li></ul>
            <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
          </div>
          <div className="r-vis v-cer" aria-hidden="true">
            <div className="papers">
              <div className="paper p3"><div className="pp-head"><span className="pp-logo">AS</span><span><b>Altura Segura SAC</b><small>RUC 20601234567</small></span><span className="badge b-ok pp-b">Válido</span></div><small className="pp-kind">Certificado de aprobación</small><b className="pp-name">Lucía Ramos Vega</b><small className="pp-course">Trabajo seguro en altura · 24 h</small><div className="pp-foot"><span className="pp-sign"></span><span className="qr-x" dangerouslySetInnerHTML={{ __html: cert.qrSvg }} /></div></div>
              <div className="paper p2"><div className="pp-head"><span className="pp-logo">AS</span><span><b>Altura Segura SAC</b><small>RUC 20601234567</small></span><span className="pp-swap"><span className="badge b-ok pp-b was">Válido</span><span className="badge b-risk pp-b now">Revocado</span></span></div><small className="pp-kind">Certificado de aprobación</small><b className="pp-name">Pedro Llontop Chero</b><small className="pp-course">Trabajo en espacios confinados · 16 h</small><div className="pp-foot"><span className="pp-sign"></span><span className="qr-x" dangerouslySetInnerHTML={{ __html: cert.qrSvg }} /></div></div>
              <div className="paper p1"><div className="pp-head"><span className="pp-logo">AS</span><span><b>Altura Segura SAC</b><small>RUC 20601234567</small></span><span className="badge b-ok pp-b">Válido</span></div><small className="pp-kind">Certificado de aprobación</small><b className="pp-name">Rosa Quispe Huamán</b><small className="pp-course">Trabajo seguro en altura · 24 h</small><div className="pp-foot"><span className="pp-sign"></span><span className="qr-x" dangerouslySetInnerHTML={{ __html: cert.qrSvg }} /></div></div>
            </div>
            <div className="verify-pill"><span className="ok"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><div><b>Certificado válido</b><span>Verificado desde Lima · hace 12 min</span></div></div>
          </div>
        </article>
        <article className="role" id="p-ist" role="tabpanel" aria-labelledby="t-ist" hidden>
          <div className="r-copy">
            <h3>Varios docentes, una sola marca.</h3>
            <p>Cada curso abre grupos con sus fechas, su docente, sus clases en vivo y sus notas. Tú ves toda la operación en un panel, sin pedir reportes por WhatsApp.</p>
            <ul className="r-pts"><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Docentes con su propio acceso y sus grupos</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Fechas por bloque y clases en vivo por grupo</span></li><li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Pagos, notas y certificados de toda la institución</span></li></ul>
            <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
          </div>
          <div className="r-vis v-ist" aria-hidden="true">
            <div className="timeline">
              <div className="tl-top"><b>Calendario de grupos</b><small>Instituto Contable del Norte · 2026</small></div>
              <div className="tl-months"><span></span><div><i>Ene</i><i>Feb</i><i>Mar</i><i>Abr</i></div></div>
                <div className="tl-row"><span className="tl-name">Contabilidad para mypes</span><div className="tl-lane"><div className="tl-bar" style={S({ left: "0%", width: "46%" })}><span className="t-av" style={S({ "--c": "#0f5f5c" })}>RV</span><i className="live"></i><small>R. Vela · 24</small></div></div></div>
                <div className="tl-row"><span className="tl-name">NIIF para pymes</span><div className="tl-lane"><div className="tl-bar" style={S({ left: "22%", width: "44%" })}><span className="t-av" style={S({ "--c": "#1f4fd8" })}>JS</span><small>J. Sánchez · 18</small></div></div></div>
                <div className="tl-row"><span className="tl-name">Tributación 2026</span><div className="tl-lane"><div className="tl-bar" style={S({ left: "8%", width: "62%" })}><span className="t-av" style={S({ "--c": "#9a5b00" })}>MC</span><i className="live"></i><small>M. Chávez · 31</small></div></div></div>
                <div className="tl-row"><span className="tl-name">Excel contable</span><div className="tl-lane"><div className="tl-bar" style={S({ left: "52%", width: "36%" })}><span className="t-av" style={S({ "--c": "#9f1239" })}>AT</span><small>A. Torres · 15</small></div></div></div>
              <div className="tl-today" style={S({ "--x": "31%" })}><em>Hoy</em></div>
            </div>
            <div className="tl-stats"><div><b className="num" data-n="4">4</b><small>docentes</small></div><div><b className="num" data-n="88">88</b><small>alumnos activos</small></div><div><b className="num" data-n="2">2</b><small><i className="live"></i> en vivo hoy</small></div></div>
          </div>
        </article>
      </div>
    </div>
  </section>
  <section className="sec" id="como-funciona" aria-labelledby="h-how">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-how">Cada parte del certificado cuenta una parte del curso.</h2>
      <p className="sub reveal">Un certificado de Avala no se diseña en Word al final. Se va armando desde el día de la matrícula.</p>
      <div className="explode">
        <div className="pin" aria-hidden="true">{pinned}</div>
        <div className="steps">
          <article className="step" data-step="emisor">
            <h3>Con tu marca, desde la matrícula.</h3>
            <p>Tus alumnos se matriculan en tu página, pagan por Yape, Plin o transferencia y te mandan el comprobante. Tú confirmas varios pagos a la vez y cada confirmación queda registrada.</p>
            <div className="crop" aria-hidden="true">{crop("emisor")}</div>
            <div className="panel" role="group" aria-label="Ejemplo de matrículas por confirmar">
              <div className="panel-h">Matrículas · Trabajo seguro en altura<small>Grupo oct 2026</small></div>
              <div className="row"><span className="grow">Rosa Quispe Huamán</span><span className="mono num meta">S/ 180.00</span><span className="badge b-ok">Confirmado</span></div>
              <div className="row"><span className="grow">Jorge Sánchez Paredes</span><span className="mono num meta">S/ 180.00</span><span className="badge b-warn">Por confirmar</span></div>
              <div className="row"><span className="grow">Lucía Ramos Vega</span><span className="mono num meta">S/ 150.00</span><span className="badge b-risk">Observado</span></div>
            </div>
          </article>
          <article className="step" data-step="curso">
            <h3>Un aula por semanas, con lo que ya usas.</h3>
            <p>No subes videos. Pegas el enlace de YouTube, Drive o Zoom y Avala lo ordena en bloques con fechas. Cada alumno ve qué le toca esta semana.</p>
            <div className="crop" aria-hidden="true">{crop("curso")}</div>
            <div className="panel" role="group" aria-label="Ejemplo de un bloque del aula">
              <div className="panel-h">Semana 3 · Sistemas de detención de caídas<small className="num">20 – 26 oct</small></div>
              <div className="row"><span className="ico"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="4" /><path d="m10 9.5 5 2.5-5 2.5z" /></svg></span><span className="grow">Anclajes y líneas de vida</span><span className="meta">YouTube</span></div>
              <div className="row"><span className="ico"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg></span><span className="grow">Norma G.050, resumen en PDF</span><span className="meta">Drive</span></div>
              <div className="row"><span className="ico"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 10 5-3v10l-5-3" /></svg></span><span className="grow">Clase en vivo</span><span className="meta num">Jue 23 · 8:00 p. m.</span><span className="badge b-mute">Próxima</span></div>
            </div>
          </article>
          <article className="step" data-step="nota">
            <h3>Una nota que se puede defender.</h3>
            <p>Quiz por bloque, tareas y examen final, todo sobre 20. El certificado solo se emite si el alumno llega a la nota mínima y entregó las tareas obligatorias.</p>
            <div className="crop" aria-hidden="true">{crop("nota")}</div>
            <div className="panel" role="group" aria-label="Ejemplo de notas de una alumna">
              <div className="panel-h">Rosa Quispe Huamán<small>Nota mínima 14</small></div>
              <div className="row"><span className="grow">Quiz · Semana 1 a 4</span><span className="mono num">17.5</span></div>
              <div className="row"><span className="grow">Tarea 2 · Plan de rescate</span><span className="badge b-ok">Entregada</span></div>
              <div className="row"><span className="grow">Examen final</span><span className="mono num">18</span></div>
              <div className="row" style={S({ justifyContent: "space-between", padding: "18px" })}><div className="grade"><b>18</b><span>/ 20</span></div><span className="req"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg>Cumple para certificar</span></div>
            </div>
          </article>
          <article className="step" data-step="codigo">
            <h3>Se verifica en cinco segundos.</h3>
            <p>Quien recibe el certificado escanea el QR o escribe el código. Ve quién lo emitió, a quién y si sigue vigente, sin que se muestre el DNI completo de nadie.</p>
            <div className="crop" aria-hidden="true">{crop("codigo")}</div>
            <div className="panel" role="group" aria-label="Ejemplo de resultado de verificación">
              <div className="v-res"><span className="ok"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><div><b>Certificado válido</b><small className="num">Consultado el 7 dic 2026, 10:42 a. m.</small></div></div>
              <dl className="kv">
                <dt>Titular</dt><dd>Rosa Quispe Huamán</dd>
                <dt>DNI</dt><dd className="mono num">•••• 4521</dd>
                <dt>Emisor</dt><dd>Altura Segura SAC</dd>
                <dt>Código</dt><dd className="mono">AVL-7Q4K-2M9X</dd>
              </dl>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
  <section className="sec sec-alt" id="preguntas" aria-labelledby="h-faq">
    <div className="wrap faq">
      <div>
        <h2 className="h2 reveal" id="h-faq">Preguntas frecuentes.</h2>
        <p className="sub reveal">¿Te queda alguna otra? Escríbenos y la vemos en la demo.</p>
      </div>
      <div>
        <details open>
          <summary>¿Tengo que subir mis videos?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>No. Avala no aloja video. Pegas el enlace de YouTube, Drive, un PDF o tu sala de Zoom o Meet, y el aula lo ordena por semanas con sus fechas.</p>
        </details>
        <details>
          <summary>¿Cómo me pagan mis alumnos?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Como hoy: por Yape, Plin o transferencia. El alumno envía su comprobante desde su matrícula, y tú lo confirmas o lo marcas como observado si el monto no cuadra.</p>
        </details>
        <details>
          <summary>¿El certificado lleva mi marca?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Sí. Lleva tu logo, tu razón social y RUC, tu color y las firmas que elijas. Avala aparece solo como custodio del código de verificación.</p>
        </details>
        <details>
          <summary>¿Qué pasa si tengo que anular un certificado?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Lo revocas desde tu panel. Desde ese momento la página de verificación lo muestra como revocado y el PDF lleva una marca de agua.</p>
        </details>
        <details>
          <summary>¿Mis alumnos necesitan instalar algo?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>No. El aula funciona en el navegador del celular o de la computadora, con su correo y una contraseña.</p>
        </details>
      </div>
    </div>
  </section>
  <section className="sec close" id="demo" aria-labelledby="h-close">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-close">Trae uno de tus cursos. Lo armamos contigo.</h2>
      <p className="sub reveal">Una demo de 30 minutos con tu propio material: lo ordenamos en Avala y emitimos un certificado de prueba.</p>
      <div className="ctas">
        <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
        <a className="btn btn-ghost" href="/v">Verificar un certificado</a>
      </div>
    </div>
  </section>
</main>
  );
}
