// Generado desde docs/propuestas/para-organizaciones.html (sección <main>). Contenido de ejemplo marcado como tal.
import type { CSSProperties, ReactNode } from "react";

const S = (o: Record<string, string>) => o as CSSProperties;

export function ForOrgsSections({ qrSvg, demoForm }: { qrSvg: string; demoForm: ReactNode }) {
  return (
<main>
  <section className="hero wrap" aria-labelledby="h-hero">
    <p className="eyebrow">Para instructores, certificadoras e institutos</p>
    <h1 id="h-hero">Saca tu curso del WhatsApp.</h1>
    <p className="lede">Matrículas, pagos, aula, notas y certificados en <strong>un solo panel con tu marca</strong>. Sin alojar videos y sin cambiar cómo cobras.</p>
    <div className="ctas">
      <a className="btn btn-primary" href="/para-organizaciones#demo">Pedir una demo</a>
      <a className="btn btn-ghost" href="/cursos">Ver cursos publicados</a>
    </div>
  </section>
  <section className="shift wrap" aria-label="Del chat al panel">
    <div className="sh-grid" id="shift">
      <div>
        <div className="sh-label"><b>Hoy</b><span>El grupo del curso</span></div>
        <div className="chat" aria-hidden="true">
          <div className="chat-h"><span className="g"><svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.2" /><path d="M3.5 18.5c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" /><circle cx="16.5" cy="8" r="2.6" /><path d="M15.5 13.2c2.4 0 4.2 1.4 5 4" /></svg></span><div><b>Altura · Grupo diciembre</b><small>23 participantes</small></div></div>
          <div className="msgs">
            <div className="msg" data-i="0" style={S({ "--c": "#0f5f5c" })}><i>Rosa Q.</i>Profe, ya le yapeé los 180<span className="att"><svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>voucher_yape.jpg</span><time>7:42 a. m.</time><span className="to">→ Pagos</span></div>
            <div className="msg" data-i="1" style={S({ "--c": "#9f1239" })}><i>Jorge S.</i>¿A qué hora es la clase del jueves? ¿Mismo link de Zoom?<time>8:15 a. m.</time><span className="to">→ Aula</span></div>
            <div className="msg" data-i="2" style={S({ "--c": "#1f4fd8" })}><i>Lucía R.</i>¿Me reenvía el examen? No lo encuentro arriba 😅<time>9:03 a. m.</time><span className="to">→ Evaluaciones</span></div>
            <div className="msg" data-i="3" style={S({ "--c": "#9a5b00" })}><i>Pedro L.</i>¿Cuándo sale el certificado? Me lo piden en la obra<time>9:20 a. m.</time><span className="to">→ Certificados</span></div>
          </div>
        </div>
      </div>
      <div className="arrow" aria-hidden="true"><svg viewBox="0 0 56 24"><path className="dash" d="M2 12h44" /><path d="m44 6 8 6-8 6" /></svg></div>
      <div>
        <div className="sh-label"><b>Con Avala</b><span>Tu panel</span></div>
        <div className="panel" role="group" aria-label="Panel de ejemplo con lo pendiente de hoy">
          <div className="p-h"><b>Pendiente hoy</b><small className="num">lun 7 dic</small></div>
          <div className="p-row" data-i="0"><span className="sk" aria-hidden="true"><i></i><span><i></i><i></i></span><i></i></span><span className="ic"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M7 15h3" /></svg></span><div><b>3 pagos por confirmar</b><small>Rosa Q. · Yape S/ 180 con comprobante</small></div><span className="act"><span className="badge b-warn">Revisar</span></span></div>
          <div className="p-row" data-i="1"><span className="sk" aria-hidden="true"><i></i><span><i></i><i></i></span><i></i></span><span className="ic"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 10 5-3v10l-5-3" /></svg></span><div><b>Clase en vivo, jueves 10</b><small className="num">8:00 p. m. · El enlace ya está en el aula</small></div><span className="act"><span className="badge b-mute">Programada</span></span></div>
          <div className="p-row" data-i="2"><span className="sk" aria-hidden="true"><i></i><span><i></i><i></i></span><i></i></span><span className="ic"><svg viewBox="0 0 24 24"><path d="M9 11l2 2 4-4" /><rect x="4" y="3" width="16" height="18" rx="3" /></svg></span><div><b>Examen final, semana 4</b><small className="num">Abre el 4 ene · 19 de 23 ya lo vieron</small></div><span className="act"><span className="badge b-ok">Publicado</span></span></div>
          <div className="p-row" data-i="3"><span className="sk" aria-hidden="true"><i></i><span><i></i><i></i></span><i></i></span><span className="ic"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg></span><div><b>12 certificados listos</b><small>Cumplen nota mínima y tareas</small></div><span className="act"><span className="badge b-ok">Emitir</span></span></div>
        </div>
      </div>
    </div>
    <p className="sh-cap">Mensajes y panel de ejemplo. <button className="replay" type="button" id="replay" hidden>Ver de nuevo</button></p>
  </section>
  <section className="uses" aria-label="Funciona con lo que ya usas">
    <div className="wrap">
      <p>Sigues cobrando y enseñando con lo que ya usas. Avala lo ordena.</p>
      <ul><li>Yape</li><li>Plin</li><li>Transferencia</li><li>YouTube</li><li>Google Drive</li><li>Zoom</li><li>Meet</li><li>PDF</li></ul>
    </div>
  </section>
  <section className="sec sec-alt" id="como-funciona" aria-labelledby="h-tour">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-tour">De la matrícula al certificado, en un panel.</h2>
      <p className="sub reveal">Cada curso abre grupos con sus fechas. Lo que antes perseguías por chat ahora tiene un lugar y un estado.</p>
      <div className="tour reveal">
        <div className="t-list" role="tablist" aria-label="Partes del panel" aria-orientation="vertical">
          <span className="t-prog" aria-hidden="true"></span>
          <button className="t-tab" role="tab" id="tb-0" aria-controls="tp-0" aria-selected="true"><span className="n">01</span><b>Publica</b><span className="d"><span>Tu página con tus cursos, y cada curso con sus grupos, horarios y cupos.</span></span></button>
          <button className="t-tab" role="tab" id="tb-1" aria-controls="tp-1" aria-selected="false" tabIndex={-1}><span className="n">02</span><b>Matricula</b><span className="d"><span>El alumno reserva su cupo y sube su comprobante. Tú confirmas varios pagos a la vez.</span></span></button>
          <button className="t-tab" role="tab" id="tb-2" aria-controls="tp-2" aria-selected="false" tabIndex={-1}><span className="n">03</span><b>Enseña</b><span className="d"><span>Pegas tus enlaces y el aula los ordena en bloques con fechas y clases en vivo.</span></span></button>
          <button className="t-tab" role="tab" id="tb-3" aria-controls="tp-3" aria-selected="false" tabIndex={-1}><span className="n">04</span><b>Califica</b><span className="d"><span>Quiz, tareas y examen sobre 20. Ves al instante quién cumple y a quién le falta algo.</span></span></button>
          <button className="t-tab" role="tab" id="tb-4" aria-controls="tp-4" aria-selected="false" tabIndex={-1}><span className="n">05</span><b>Certifica</b><span className="d"><span>Emites en lote al cerrar el grupo y ves cada vez que alguien verifica un certificado.</span></span></button>
        </div>
        <div className="t-win">
          <div className="t-bar"><span className="lg" aria-hidden="true">AS</span><b>Altura Segura SAC</b><span className="url" id="t-url">avala.pe/panel/cursos</span></div>
          <div className="t-body">
            <div className="t-pane cur" role="tabpanel" id="tp-0" aria-labelledby="tb-0" data-url="avala.pe/panel/cursos/trabajo-seguro-en-altura">
              <p className="t-cap">Tu página con tus cursos, y cada curso con sus grupos, horarios y cupos.</p>
              <div className="pub-card"><span className="th" aria-hidden="true"></span><div className="ell"><b className="ell">Trabajo seguro en altura</b><small className="mono ell">avala.pe/o/altura-segura</small></div><span className="price num">S/ 180</span></div>
              <div className="pt"><div><h3>Grupos</h3><small>Cada grupo tiene sus fechas, su horario y sus alumnos.</small></div><span className="badge b-ok">Publicado</span></div>
              <div className="tbl">
                <div className="tr th g-pub"><span>Grupo</span><span className="hide-s">Horario</span><span>Cupos</span></div>
                <div className="tr g-pub"><span><b>Diciembre</b><br /><span className="m num">15 dic – 7 ene</span></span><span className="m hide-s">Mar y jue · 7:00 p. m.</span><span className="cap"><span className="bar"><i style={S({ "--w": "87%" })}></i></span><span className="num">26/30</span></span></div>
                <div className="tr g-pub"><span><b>Enero</b><br /><span className="m num">12 ene – 4 feb</span></span><span className="m hide-s">Lun y mié · 7:00 p. m.</span><span className="cap"><span className="bar"><i style={S({ "--w": "40%" })}></i></span><span className="num">12/30</span></span></div>
                <div className="tr g-pub"><span><b>Sábados</b><br /><span className="m num">16 ene – 6 feb</span></span><span className="m hide-s">Sábados · 9:00 a. m.</span><span className="cap"><span className="bar"><i style={S({ "--w": "27%" })}></i></span><span className="num">8/30</span></span></div>
              </div>
              <div className="addg"><span>3 grupos abiertos</span><span className="btn btn-ghost btn-sm" aria-hidden="true">+ Nuevo grupo</span></div>
            </div>
            <div className="t-pane" role="tabpanel" id="tp-1" aria-labelledby="tb-1" data-url="avala.pe/panel/matriculas" inert>
              <p className="t-cap">El alumno reserva su cupo y sube su comprobante. Tú confirmas varios pagos a la vez.</p>
              <div className="fchips" aria-hidden="true"><span className="fchip on">Por confirmar <em className="num" id="m-pend">3</em></span><span className="fchip">Observados <em>1</em></span><span className="fchip">Activos <em className="num" id="m-act">23</em></span></div>
              <div className="tbl" id="mat">
                <div className="tr th g-mat"><span></span><span>Alumno</span><span className="hide-s">Medio</span><span className="hide-s" style={S({ textAlign: "right" })}>Monto</span><span>Estado</span></div>
                <div className="tr g-mat"><span className="ck on"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><span className="ell"><b>Rosa Quispe Huamán</b><br /><span className="m mono">Op. 0412 8876</span></span><span className="m hide-s">Yape</span><span className="mono num hide-s">S/ 180.00</span><span className="sw"><span className="badge b-warn a">Por confirmar</span><span className="badge b-ok b">Confirmado</span></span></div>
                <div className="tr g-mat"><span className="ck on"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><span className="ell"><b>Jorge Sánchez Paredes</b><br /><span className="m mono">Op. 7731 0290</span></span><span className="m hide-s">Plin</span><span className="mono num hide-s">S/ 180.00</span><span className="sw"><span className="badge b-warn a">Por confirmar</span><span className="badge b-ok b">Confirmado</span></span></div>
                <div className="tr g-mat"><span className="ck on"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><span className="ell"><b>Ana Torres Vílchez</b><br /><span className="m mono">Op. 5520 1184</span></span><span className="m hide-s">Transf.</span><span className="mono num hide-s">S/ 180.00</span><span className="sw"><span className="badge b-warn a">Por confirmar</span><span className="badge b-ok b">Confirmado</span></span></div>
                <div className="tr g-mat"><span className="ck"></span><span className="ell"><b>Lucía Ramos Vega</b><br /><span className="m mono">Op. 3307 6621</span></span><span className="m hide-s">Yape</span><span className="mono num hide-s">S/ 150.00</span><span className="badge b-risk">Observado</span><span className="obs">El monto no cuadra: faltan S/ 30. Le avisamos para que complete.</span></div>
              </div>
              <div className="mat-foot"><small>Cada confirmación queda registrada con fecha y responsable.</small><button className="btn btn-primary btn-sm" id="m-btn" type="button"><span className="sw" id="m-sw"><span className="a">Confirmar 3 pagos</span><span className="b">3 pagos confirmados</span></span></button></div>
            </div>
            <div className="t-pane" role="tabpanel" id="tp-2" aria-labelledby="tb-2" data-url="avala.pe/panel/grupos/diciembre/aula" inert>
              <p className="t-cap">Pegas tus enlaces y el aula los ordena en bloques con fechas y clases en vivo.</p>
              <div className="pt"><div><h3>Aula · Grupo diciembre</h3><small>4 semanas · 23 alumnos</small></div></div>
              <div className="blk"><div className="blk-h"><span className="dot ok"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><b className="ell">Semana 1 · Marco normativo</b><span className="m num">15 – 21 dic</span></div></div>
              <div className="blk"><div className="blk-h"><span className="dot ok"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg></span><b className="ell">Semana 2 · Equipos de protección</b><span className="m num">22 – 28 dic</span></div></div>
              <div className="blk open">
                <div className="blk-h"><span className="dot now"></span><b className="ell">Semana 3 · Detención de caídas</b><span className="m num">29 dic – 4 ene</span></div>
                <div className="res"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="4" /><path d="m10 9.5 5 2.5-5 2.5z" /></svg><span className="ell">Anclajes y líneas de vida</span><span className="m">YouTube</span></div>
                <div className="res"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg><span className="ell">Norma G.050, resumen</span><span className="m">Drive</span></div>
                <div className="res"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 10 5-3v10l-5-3" /></svg><span className="ell">Clase en vivo</span><span className="m num">Jue 31 · 7:00 p. m.</span></div>
                <div className="paste"><span>https://youtu.be/…</span><span className="btn btn-ghost btn-sm" aria-hidden="true">Agregar</span></div>
              </div>
              <div className="blk"><div className="blk-h"><span className="dot"></span><b className="ell">Semana 4 · Rescate y examen final</b><span className="m num">5 – 11 ene</span></div></div>
            </div>
            <div className="t-pane" role="tabpanel" id="tp-3" aria-labelledby="tb-3" data-url="avala.pe/panel/grupos/diciembre/notas" inert>
              <p className="t-cap">Quiz, tareas y examen sobre 20. Ves al instante quién cumple y a quién le falta algo.</p>
              <div className="pt"><div><h3>Notas · Grupo diciembre</h3><small>Nota mínima 14 · 2 tareas obligatorias</small></div></div>
              <div className="tbl">
                <div className="tr th g-not"><span>Alumno</span><span className="c hide-s">Quiz</span><span className="c hide-s">T1</span><span className="c">T2</span><span className="c">Final</span><span className="st">Estado</span></div>
                <div className="tr g-not"><span className="ell"><b>Rosa Quispe</b></span><span className="c hide-s">17.5</span><span className="c hide-s">18</span><span className="c">17</span><span className="fin">18</span><span className="st"><span className="badge b-ok">Cumple</span></span></div>
                <div className="tr g-not"><span className="ell"><b>Jorge Sánchez</b></span><span className="c hide-s">15</span><span className="c hide-s">16</span><span className="c">15</span><span className="fin">16</span><span className="st"><span className="badge b-ok">Cumple</span></span></div>
                <div className="tr g-not"><span className="ell"><b>Ana Torres</b></span><span className="c hide-s">16</span><span className="c hide-s">17</span><span className="c na">—</span><span className="fin">17</span><span className="st"><span className="badge b-warn">Falta T2</span></span></div>
                <div className="tr g-not"><span className="ell"><b>Pedro Llontop</b></span><span className="c hide-s lo">12</span><span className="c hide-s">14</span><span className="c">13</span><span className="fin" style={S({ color: "var(--risk)" })}>12</span><span className="st"><span className="badge b-risk">Bajo 14</span></span></div>
                <div className="tr g-not"><span className="ell"><b>Lucía Ramos</b></span><span className="c hide-s">19</span><span className="c hide-s">18</span><span className="c">19</span><span className="fin">19</span><span className="st"><span className="badge b-ok">Cumple</span></span></div>
              </div>
            </div>
            <div className="t-pane" role="tabpanel" id="tp-4" aria-labelledby="tb-4" data-url="avala.pe/panel/grupos/diciembre/certificados" inert>
              <p className="t-cap">Emites en lote al cerrar el grupo y ves cada vez que alguien verifica un certificado.</p>
              <div className="pt"><div><h3>Certificados · Grupo diciembre</h3><small className="num">Cierre del grupo: 11 ene</small></div></div>
              <div className="cert-grid">
                <div className="cbox">
                  <h4>Listos para emitir</h4>
                  <p className="big"><b className="num" id="c-n">12</b><span>de 14 alumnos cumplen</span></p>
                  <ul className="miss"><li><span>Ana Torres</span><span>Falta tarea 2</span></li><li><span>Pedro Llontop</span><span>Nota 12 de 14</span></li></ul>
                  <button className="btn btn-primary emit" id="c-btn" type="button"><span className="sw" id="c-sw"><span className="a">Emitir 12 certificados</span><span className="b">12 certificados emitidos</span></span></button>
                  <div className="emit-prog" aria-hidden="true"><i id="c-prog"></i></div>
                </div>
                <div className="cbox">
                  <h4>Verificaciones recientes</h4>
                  <ul className="vlog">
                    <li><div><b>Rosa Quispe Huamán</b><small>Desde Lima · hace 12 min</small></div></li>
                    <li><div><b>Lucía Ramos Vega</b><small>Desde Arequipa · ayer</small></div></li>
                    <li className="risk"><div><b>Pedro Llontop Chero</b><small>Revocado · consultado desde Chiclayo</small></div></li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="sh-cap" style={S({ textAlign: "left" })}>Panel, alumnos y cifras de ejemplo.</p>
    </div>
  </section>
  <section className="sec" aria-labelledby="h-cert">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-cert">Un certificado que sigue trabajando cuando el curso termina.</h2>
      <p className="sub reveal">Lleva tu nombre y tu RUC, se comprueba sin llamarte y tú decides si sigue vigente.</p>
      <div className="bento">
        <article className="bc bc-brand reveal">
          <h3>Con tu marca, no con la nuestra.</h3>
          <p>Tu logo, tu razón social, tus firmas y tu color. Avala solo aparece como custodio del código.</p>
          <div className="swatches" role="radiogroup" aria-label="Color de la organización" id="sw">
            <button type="button" role="radio" aria-checked="true" aria-label="Naranja quemado" style={S({ "--c": "#c2410c" })}></button>
            <button type="button" role="radio" aria-checked="false" aria-label="Verde petróleo" style={S({ "--c": "#0f5f5c" })} tabIndex={-1}></button>
            <button type="button" role="radio" aria-checked="false" aria-label="Azul" style={S({ "--c": "#1f4fd8" })} tabIndex={-1}></button>
            <button type="button" role="radio" aria-checked="false" aria-label="Granate" style={S({ "--c": "#9f1239" })} tabIndex={-1}></button>
            <button type="button" role="radio" aria-checked="false" aria-label="Morado" style={S({ "--c": "#5b3fa8" })} tabIndex={-1}></button>
            <button type="button" role="radio" aria-checked="false" aria-label="Grafito" style={S({ "--c": "#1d1d1f" })} tabIndex={-1}></button>
          </div>
          <div className="mini-stage">
            <div className="mc" id="mc" aria-label="Certificado de ejemplo de Altura Segura SAC para Rosa Quispe Huamán" role="img">
              <span className="mc-cust">Custodiado por Avala</span>
              <div className="mc-in">
                <div className="mc-head"><span className="mc-logo">AS</span><div><b>Altura Segura SAC</b><small>RUC 20601234567</small></div></div>
                <div className="mc-kind">Certificado de aprobación</div>
                <div className="mc-name">Rosa Quispe Huamán</div>
                <div className="mc-course">Trabajo seguro en altura · 24 horas · Nota 18/20</div>
                <div className="mc-foot">
                  <div className="mc-sign"><svg viewBox="0 0 100 30"><path d="M4 22c8-14 14-16 16-8s-4 12 2 6 10-16 14-10-2 12 6 8 10-10 16-8 4 8 12 4 12-6 26-6" /></svg><span>Ing. Milagros Puicón · Docente</span></div>
                  <div className="mc-qr"><small>AVL-7Q4K-2M9X</small><span className="q" dangerouslySetInnerHTML={{ __html: qrSvg }} /></div>
                </div>
              </div>
            </div>
          </div>
        </article>
        <article className="bc reveal">
          <h3>Revocas en un clic.</h3>
          <p>Si un certificado ya no vale, la verificación lo muestra al instante.</p>
          <div className="rv"><div><b>Pedro Llontop Chero</b><small>AVL-3P8D-5R2W</small></div><span className="sw" id="rv-sw"><span className="badge b-ok a">Válido</span><span className="badge b-risk b">Revocado</span></span></div>
          <button className="tgl" type="button" role="switch" aria-checked="false" id="rv"><span className="tr-sw" aria-hidden="true"></span>Revocar certificado</button>
        </article>
        <article className="bc reveal">
          <div className="bc-head"><h3>Sabes quién lo verifica.</h3></div>
          <p>Cada consulta queda registrada, sin mostrar el DNI completo de nadie.</p>
          <ul className="vlog" id="vlog">
            <li className="now"><div><b>Rosa Quispe Huamán</b><small>Desde Lima · hace 12 min</small></div></li>
            <li><div><b>Lucía Ramos Vega</b><small>Desde Arequipa · ayer</small></div></li>
            <li><div><b>Jorge Sánchez Paredes</b><small>Desde Piura · 3 dic</small></div></li>
          </ul>
        </article>
      </div>
      <p className="sh-cap" style={S({ textAlign: "left" })}>Certificado y registros de ejemplo. <a href="/v">Ver cómo se ve la verificación</a></p>
    </div>
  </section>
  <section className="sec sec-alt" aria-labelledby="h-kinds">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-kinds">El mismo panel, a tu escala.</h2>
      <p className="sub reveal">Desde un docente con cuatro cursos hasta un instituto con varios docentes y grupos a la vez.</p>
      <div className="kinds">
        <article className="kind reveal">
          <span className="who">Instructores independientes</span>
          <h3>Tus cursos y tus alumnos, fuera del chat.</h3>
          <ul>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Tu página en avala.pe con tus cursos y precios</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Pagos por Yape o Plin que confirmas en lote</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Tus clases de YouTube y Zoom, ordenadas por semana</span></li>
          </ul>
          <p className="ex"><span>Si hoy tienes unos 4 cursos y 20 alumnos por grupo.</span></p>
        </article>
        <article className="kind reveal">
          <span className="who">Certificadoras</span>
          <h3>Certificados que nadie puede falsificar.</h3>
          <ul>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Numeración correlativa, tu RUC y tus firmas</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Emisión en lote y revocación inmediata</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Registro de cada verificación</span></li>
          </ul>
          <p className="ex"><a href="/cursos">Ver las organizaciones que ya enseñan →</a></p>
        </article>
        <article className="kind reveal">
          <span className="who">Institutos y academias</span>
          <h3>Varios docentes, una sola marca.</h3>
          <ul>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Cada docente con su acceso y sus grupos</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Calendario de grupos y clases en vivo</span></li>
            <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg><span>Pagos, notas y certificados de toda la institución</span></li>
          </ul>
          <p className="ex"><span>Si manejas varios grupos al mismo tiempo.</span></p>
        </article>
      </div>
    </div>
  </section>
  <section className="sec" aria-labelledby="h-onb">
    <div className="wrap">
      <h2 className="h2 reveal" id="h-onb">Empezar no te quita un fin de semana.</h2>
      <p className="sub reveal">Lo armamos contigo a partir de lo que ya tienes en Drive, YouTube y tus chats.</p>
      <ol className="onb" id="onb">
        <li><h3>Demo con tu curso</h3><p>30 minutos. Traes uno de tus cursos y lo ordenamos en vivo.</p></li>
        <li><h3>Cargamos tus cursos</h3><p>Nos pasas tus enlaces y fechas. Armamos bloques, grupos y precios.</p></li>
        <li><h3>Abres matrículas</h3><p>Compartes tu página por WhatsApp y los pagos llegan al panel.</p></li>
        <li><h3>Emites tus certificados</h3><p>Al cerrar el grupo, salen con tu marca y su código de verificación.</p></li>
      </ol>
    </div>
  </section>
  <section className="sec sec-alt" aria-labelledby="h-faq">
    <div className="wrap faq">
      <div>
        <h2 className="h2 reveal" id="h-faq">Lo que suelen preguntarnos.</h2>
        <p className="sub reveal">¿Te queda alguna otra? La vemos en la demo.</p>
      </div>
      <div>
        <details open>
          <summary>¿Cuánto cuesta?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Todavía no publicamos precios. En la demo vemos cuántos cursos y alumnos manejas y te proponemos un plan.</p>
        </details>
        <details>
          <summary>¿Avala cobra a mis alumnos o toca mi dinero?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>No. Tus alumnos te pagan directo a tu Yape, Plin o cuenta. Avala solo registra el comprobante y tu confirmación.</p>
        </details>
        <details>
          <summary>¿Puedo traer a los alumnos que ya tengo?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Sí. Los matriculas en su grupo y reciben un correo para entrar al aula. No tienen que volver a pagar.</p>
        </details>
        <details>
          <summary>¿Mis docentes tienen su propio acceso?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>Sí. Cada docente entra con su cuenta, ve solo sus grupos y califica a sus alumnos. Tú ves toda la operación.</p>
        </details>
        <details>
          <summary>¿Tengo que subir mis videos?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>No. Avala no aloja video. Pegas el enlace de YouTube, Drive, un PDF o tu sala de Zoom o Meet.</p>
        </details>
      </div>
    </div>
  </section>
  <section className="sec" id="demo" aria-labelledby="h-demo">
    <div className="wrap demo">
      <div>
        <h2 className="h2 reveal" id="h-demo">Trae uno de tus cursos. Lo armamos contigo.</h2>
        <ul className="dlist reveal">
          <li><span className="ic"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg></span><div><b>30 minutos por videollamada</b><span>En el horario que elijas, con quien dicta el curso.</span></div></li>
          <li><span className="ic"><svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5z" /><path d="m3 13 9 5 9-5" /></svg></span><div><b>Con tu propio material</b><span>Ordenamos tus enlaces en bloques con fechas.</span></div></li>
          <li><span className="ic"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg></span><div><b>Un certificado de prueba</b><span>Con tu marca, y lo verificas tú mismo.</span></div></li>
        </ul>
      </div>
      {demoForm}
    </div>
  </section>
</main>
  );
}
