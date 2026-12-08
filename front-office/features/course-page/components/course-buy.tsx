"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice, GroupText, useCourseEnroll } from "./course-enroll-context";

/** Caja de compra: precio, grupos y botón de matrícula. */
export function CourseBuy({
  included,
  payMethods,
  askHref,
  orgShortName,
}: {
  included: string[];
  payMethods: string[];
  askHref: string | null;
  orgShortName: string;
}) {
  const { groups, labels, selected, select, price, openSheet } = useCourseEnroll();
  const anyOpen = groups.some((g) => g.open);
  const closed = groups.length > 0 && !anyOpen;

  return (
    <aside className="buy" id="buy" aria-labelledby="h-buy">
      <h2 className="sr" id="h-buy">
        Matrícula
      </h2>
      <div className="price">
        <b className="num">{formatPrice(price)}</b>
        {price !== null && price > 0 && <span>pago único</span>}
      </div>

      {groups.length > 0 ? (
        <>
          <h2>Elige tu grupo</h2>
          <fieldset className="groups" id="groups">
            <legend className="sr">Grupo</legend>
            {groups.map((g) => {
              const l = labels[g.id]!;
              const few = g.seatsLeft !== null && g.seatsLeft <= 5;
              return (
                <label className="grp" key={g.id} aria-disabled={!g.open || undefined} style={g.open ? undefined : { opacity: 0.55, cursor: "not-allowed" }}>
                  <input
                    type="radio"
                    name="grupo"
                    value={g.id}
                    checked={selected?.id === g.id}
                    disabled={!g.open}
                    onChange={() => select(g.id)}
                  />
                  <span className="dot" aria-hidden="true" />
                  <span>
                    <b>{g.name}</b>
                    <span className="when">{l.when}</span>
                    {(g.scheduleLabel || g.location) && (
                      <span className="sch" style={{ display: "block" }}>
                        {[g.scheduleLabel, g.location].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                  <span className={`seats${few && g.open ? " few" : ""}`}>
                    {!g.open
                      ? g.seatsLeft === 0
                        ? "Sin cupos"
                        : "Matrícula cerrada"
                      : g.seatsLeft === null
                        ? ""
                        : few
                          ? `Quedan ${g.seatsLeft}`
                          : `${g.seatsLeft} cupos`}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </>
      ) : (
        <p className="selfpaced">Empiezas cuando quieras: tu aula se abre apenas {orgShortName} confirma tu pago.</p>
      )}

      {included.length > 0 && (
        <ul className="incl">
          {included.map((t) => (
            <li key={t}>
              <svg className="ico">
                <use href="#i-check" />
              </svg>
              {t}
            </li>
          ))}
        </ul>
      )}

      <button className="btn btn-primary btn-lg btn-block" type="button" onClick={openSheet} disabled={closed}>
        {closed ? "Sin grupos abiertos" : "Matricularme"}
      </button>
      {closed && <p className="paynote">Escribe a {orgShortName} para saber cuándo abre el próximo grupo.</p>}
      {!closed && payMethods.length > 0 && price !== null && price > 0 && (
        <div className="paynote">
          Pagas con{" "}
          {payMethods.map((m) => (
            <span className="pm" key={m}>
              {m}
            </span>
          ))}
        </div>
      )}
      {askHref && (
        <a className="ask" href={askHref} target="_blank" rel="noopener noreferrer">
          <svg className="ico" style={{ display: "inline", width: 15, height: 15, verticalAlign: -2, marginRight: 4 }}>
            <use href="#i-chat" />
          </svg>
          ¿Dudas? Escribe a {orgShortName}
        </a>
      )}
    </aside>
  );
}

/** Barra fija en móvil: aparece al dejar atrás la caja de compra. */
export function CourseMobileBar() {
  const { price, openSheet, groups } = useCourseEnroll();
  const [show, setShow] = useState(false);
  const closed = groups.length > 0 && !groups.some((g) => g.open);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const buy = document.getElementById("buy");
    if (!buy) return;
    const io = new IntersectionObserver(([e]) => setShow(!e!.isIntersecting && e!.boundingClientRect.top < 0));
    io.observe(buy);
    return () => io.disconnect();
  }, []);

  if (closed) return null;
  return (
    <div className={`mbar${show ? " show" : ""}`} ref={ref} aria-hidden={!show}>
      <div>
        <b className="num">{formatPrice(price)}</b>
        <small>
          <GroupText k="short" />
        </small>
      </div>
      <button className="btn btn-primary" type="button" onClick={openSheet} tabIndex={show ? 0 : -1}>
        Matricularme
      </button>
    </div>
  );
}
