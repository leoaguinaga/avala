"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import type { ProfileCard, ProfilePageData } from "@/server/services/profile-page.service";
import { togglePublicVisibilityAction, toggleCertificateVisibilityAction } from "@/features/public-profile/actions";

const arrow = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

function MiniCert({ c, name }: { c: ProfileCard; name: string }) {
  return (
    <div className="mc" style={{ ["--c" as string]: c.org.color }}>
      <span className="mc-cust">Custodiado por Avala</span>
      <div className="mc-in">
        <div className="mc-head">
          <span className="mc-logo">{c.org.initials}</span>
          <div>
            <b>{c.org.name}</b>
            <small>{c.org.sub}</small>
          </div>
        </div>
        <div className="mc-kind">Certificado de aprobación</div>
        <div className="mc-name">{name}</div>
        <div className="mc-course">
          {c.courseTitle} · {c.hours} horas{c.grade ? ` · Nota ${c.grade}` : ""}
        </div>
        <div className="mc-foot">
          <div className="mc-sign">
            <span style={{ display: "block", height: 18 }} />
            <span>{c.signLine}</span>
          </div>
          <div className="mc-qr">
            <small>{c.code}</small>
            <span className="q" dangerouslySetInnerHTML={{ __html: c.qrSvg }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileView({ data, url }: { data: ProfilePageData; url: string }) {
  const [shown, setShown] = useState<Record<string, boolean>>(() => Object.fromEntries(data.cards.map((c) => [c.id, c.shown])));
  const [pub, setPub] = useState(data.publicEnabled);
  const [toastText, setToastText] = useState("");
  const [toastOn, setToastOn] = useState(false);
  const [open, setOpen] = useState<ProfileCard | null>(null);
  const [, start] = useTransition();
  const tT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const firstName = data.name.split(/\s+/)[0];

  const toast = (t: string) => {
    setToastText(t);
    setToastOn(true);
    if (tT.current) clearTimeout(tT.current);
    tT.current = setTimeout(() => setToastOn(false), 2200);
  };

  const vis = data.cards.filter((c) => !data.isOwner || shown[c.id]);
  const figs = {
    cert: vis.length,
    hrs: vis.reduce((a, c) => a + c.hours, 0),
    org: new Set(vis.map((c) => c.org.key)).size,
  };

  const openDlg = (c: ProfileCard, el: HTMLElement) => {
    opener.current = el;
    setOpen(c);
    const d = dlg.current!;
    d.classList.remove("closing");
    d.showModal();
    d.querySelector<HTMLButtonElement>("#dlg-x")?.focus();
  };
  const closeDlg = () => {
    const d = dlg.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      d.close();
      return;
    }
    d.classList.add("closing");
    d.querySelector(".dv-in")?.addEventListener(
      "animationend",
      () => {
        d.classList.remove("closing");
        d.close();
      },
      { once: true }
    );
  };

  const prettyUrl = url.replace(/^https?:\/\//, "");

  return (
    <main>
      <div className="pub">
        {data.isOwner && (
          <div className="own wrap" role="region" aria-label="Tu perfil">
            <div className="own-in">
              <p>
                <b>Así ven tu perfil los demás.</b> Tú decides qué certificados se muestran.
              </p>
              <div className="own-act">
                <button
                  className="tg"
                  type="button"
                  role="switch"
                  aria-checked={pub}
                  onClick={() => {
                    const on = !pub;
                    setPub(on);
                    toast(on ? "Tu perfil es público" : "Tu perfil ya no es público. Tus certificados se siguen verificando.");
                    start(async () => {
                      const r = await togglePublicVisibilityAction("publicEnabled", on);
                      if (!r.success) {
                        setPub(!on);
                        toast(r.error ?? "No se pudo guardar");
                      }
                    });
                  }}
                >
                  <span className="t" aria-hidden="true" />
                  <span>{pub ? "Perfil público" : "Perfil privado"}</span>
                </button>
                <Link className="btn btn-ghost" href="/cuenta/perfil-publico">
                  Editar titular
                </Link>
              </div>
            </div>
          </div>
        )}
        <header className="head wrap">
          <div className="av" aria-hidden="true">
            {data.initials}
          </div>
          <div>
            <h1>{data.name}</h1>
            {(data.headline || data.city) && <p className="tagline">{[data.headline, data.city].filter(Boolean).join(" · ")}</p>}
            {data.dniVerified && (
              <span className="idv">
                <i aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                </i>
                Identidad validada con RENIEC <span className="tip">· El DNI no se muestra</span>
              </span>
            )}
          </div>
          <div className="head-act">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(url).catch(() => {});
                toast(`Enlace copiado: ${prettyUrl}`);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
                <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
              </svg>
              Copiar enlace
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                if (navigator.share) navigator.share({ title: `${data.name} · Certificados`, url }).catch(() => {});
                else {
                  navigator.clipboard?.writeText(url).catch(() => {});
                  toast("Enlace copiado para compartir");
                }
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 15V3M7 8l5-5 5 5" />
                <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
              </svg>
              Compartir
            </button>
          </div>
        </header>
        <div className="wrap">
          <dl className="figs">
            <div>
              <dt>certificados vigentes</dt>
              <dd className="num">{figs.cert}</dd>
            </div>
            <div>
              <dt>horas de formación</dt>
              <dd className="num">{figs.hrs}</dd>
            </div>
            <div>
              <dt>organizaciones</dt>
              <dd className="num">{figs.org}</dd>
            </div>
          </dl>
        </div>
        <section className="sec wrap" aria-labelledby="h-c">
          <h2 id="h-c">Certificados</h2>
          <p className="sub">Cada uno lo emitió la organización que dictó el curso y se comprueba con su código.</p>
          <div className="grid">
            {data.cards.length === 0 && <p className="sub">Todavía no hay certificados vigentes en este perfil.</p>}
            {data.cards.map((c, i) => {
              const on = shown[c.id];
              return (
                <article
                  className={data.isOwner && !on ? "cc off" : "cc"}
                  key={c.id}
                  style={{ ["--c" as string]: c.org.color, animationDelay: `${80 * i}ms` }}
                >
                  <button className="cc-cover" type="button" aria-label={`Ver certificado de ${c.courseTitle}`} onClick={(e) => openDlg(c, e.currentTarget)}>
                    <MiniCert c={c} name={data.name} />
                  </button>
                  <div className="cc-body">
                    <div className="cc-top">
                      <h3>{c.courseTitle}</h3>
                      <span className="badge b-ok">Vigente</span>
                    </div>
                    <span className="org">
                      <i aria-hidden="true">{c.org.initials}</i>
                      {c.org.name}
                    </span>
                    <div className="meta">
                      <span>
                        <b className="num">{c.hours} h</b>
                      </span>
                      {c.grade && (
                        <span>
                          Nota <b className="num">{c.grade}</b>
                        </span>
                      )}
                      <span className="num">Emitido el {c.issued}</span>
                      <span className="num">{c.until ? `Vigente hasta el ${c.until}` : "Sin vencimiento"}</span>
                    </div>
                    <div className="cc-foot">
                      <span className="code">{c.code}</span>
                      <Link className="v-link" href={`/v/${c.code}`}>
                        Verificar {arrow}
                      </Link>
                    </div>
                  </div>
                  {data.isOwner && (
                    <div className="vis">
                      <span>Mostrar en mi perfil</span>
                      <button
                        className="tg"
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={`Mostrar ${c.courseTitle} en mi perfil`}
                        onClick={() => {
                          const next = !on;
                          setShown((s) => ({ ...s, [c.id]: next }));
                          toast(next ? "Se muestra en tu perfil" : "Oculto de tu perfil");
                          start(async () => {
                            const r = await toggleCertificateVisibilityAction(c.id, next, data.slug);
                            if (!r.success) {
                              setShown((s) => ({ ...s, [c.id]: !next }));
                              toast(r.error ?? "No se pudo guardar");
                            }
                          });
                        }}
                      >
                        <span className="t" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {data.past.length > 0 && (
            <div className="past">
              <h2 style={{ marginTop: 48, fontSize: 20 }}>Vencidos</h2>
              <p className="sub" style={{ fontSize: 15 }}>
                Fueron válidos en su momento. Su verificación lo muestra con la fecha.
              </p>
              <div style={{ marginTop: 12 }}>
                {data.past.map((c) => (
                  <div className="past-row" key={c.id} style={{ ["--c" as string]: c.org.color }}>
                    <i aria-hidden="true">{c.org.initials}</i>
                    <span>
                      <b>{c.courseTitle}</b>
                      <small className="num">
                        {c.org.name} · {c.hours} h · venció el {c.until}
                      </small>
                    </span>
                    <Link className="code" href={`/v/${c.code}`} style={{ textDecoration: "none" }}>
                      {c.code}
                    </Link>
                    <span className="badge b-warn">Vencido</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        <section className="sec wrap" aria-labelledby="h-t" style={{ paddingTop: 0 }}>
          <h2 id="h-t">Cómo comprobar estos certificados</h2>
          <div className="trust">
            <div className="tc">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="3" />
                <path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3" />
              </svg>
              <b>Escanea el QR o usa el código</b>
              <p>En avala.pe/v ves quién lo emitió, a quién y si sigue vigente.</p>
            </div>
            <div className="tc">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <b>Emitido por la organización</b>
              <p>Avala solo custodia el código. Si la organización lo revoca, se ve al instante.</p>
            </div>
            <div className="tc">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
              </svg>
              <b>Publicado por {firstName}</b>
              <p>Decide qué se muestra. Nunca publicamos su DNI, correo ni celular.</p>
            </div>
          </div>
          {!data.isOwner && (
            <div className="cta-own">
              <div>
                <b>¿Tienes certificados en Avala?</b>
                <span>Tu perfil se activa cuando quieras, desde tu aula.</span>
              </div>
              <Link className="btn btn-ghost" href="/ingresar">
                Ingresar a mi aula
              </Link>
            </div>
          )}
        </section>
      </div>

      <dialog
        className="view"
        id="dlg"
        ref={dlg}
        aria-labelledby="dv-t"
        onCancel={(e) => {
          e.preventDefault();
          closeDlg();
        }}
        onClose={() => opener.current?.focus()}
      >
        <button className="x" type="button" id="dlg-x" aria-label="Cerrar" onClick={closeDlg}>
          <svg viewBox="0 0 24 24">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div
          className="dv"
          id="dv"
          onClick={(e) => {
            if ((e.target as HTMLElement).id === "dv") closeDlg();
          }}
        >
          <div className="dv-in">
            <h2 className="sr" id="dv-t">
              {open ? `Certificado de ${open.courseTitle}` : "Certificado"}
            </h2>
            {open && <MiniCert c={open} name={data.name} />}
            <div className="dv-bar">
              <span className="st">
                <i aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                </i>
                <span>
                  Vigente
                  <br />
                  <small>{open?.code}</small>
                </span>
              </span>
              <span className="acts">
                {open && (
                  <a
                    className="btn btn-ghost btn-sm"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={`https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(open.courseTitle)}&organizationName=${encodeURIComponent(open.org.name)}&certId=${open.code}&certUrl=${encodeURIComponent(`${url.replace(/\/p\/.*$/, "")}/v/${open.code}`)}`}
                  >
                    Agregar a LinkedIn
                  </a>
                )}
                {open && (
                  <Link className="btn btn-primary btn-sm" href={`/v/${open.code}`}>
                    Verificar
                  </Link>
                )}
              </span>
            </div>
          </div>
        </div>
      </dialog>
      <div className={toastOn ? "toast on" : "toast"} role="status" aria-live="polite">
        {toastText}
      </div>
    </main>
  );
}
