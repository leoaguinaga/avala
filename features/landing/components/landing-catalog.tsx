"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCourseCard } from "@/features/catalog/public-types";
import { fmtStart, fold, formatPen } from "@/features/catalog/components/text-utils";

export function LandingCatalog({ courses, total, qr }: { courses: PublicCourseCard[]; total: number; qr: string }) {
  const cats = useMemo(() => ["Todos", ...new Set(courses.map((c) => c.category))], [courses]);
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chips.current;
    if (!el) return;
    const fit = () => el.classList.toggle("scrolls", el.scrollWidth > el.clientWidth + 1);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const qq = fold(q.trim());
  const list = courses.filter((c) => (cat === "Todos" || c.category === cat) && (!qq || fold(`${c.title} ${c.org.name}`).includes(qq)));

  return (
    <>
      <div className="cat-tools">
        <label className="search">
          <span className="sr">Buscar cursos</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input id="q" type="search" placeholder="Busca un curso o una institución" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Filtrar por categoría" id="chips" ref={chips}>
          {cats.map((c) => (
            <button key={c} className="chip" type="button" aria-pressed={c === cat} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="courses" id="courses" aria-live="polite">
        {list.length ? (
          list.map((c) => (
            <Link className="course" key={c.id} href={`/o/${c.org.slug}/cursos/${c.slug}`}>
              <div className="cover" style={{ ["--c" as string]: c.org.color }}>
                <span className="org">
                  <span aria-hidden="true" className="sq">
                    {c.org.initials}
                  </span>
                  {c.org.name}
                </span>
                <h3>{c.title}</h3>
                <span className="qr-mini" dangerouslySetInnerHTML={{ __html: qr }} />
              </div>
              <div className="c-info">
                {c.tag && <span className="tag">{c.tag === "new" ? "Nuevo" : `Últimos ${c.seatsLeft} cupos`}</span>}
                <span className="m num">
                  {c.hours} h · {c.modality}
                </span>
                <span className="m">{c.nextStart ? `Próximo grupo: ${fmtStart(c.nextStart).replace("Inicia el ", "")}` : "Empiezas cuando quieras"}</span>
                <div className="bottom">
                  <span className="price num">{formatPen(c.pricePen)}</span>
                  <span className="vf">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                    Certificado verificable
                  </span>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="empty">
            <b>{courses.length ? "No encontramos cursos con esa búsqueda." : "Pronto verás aquí los primeros cursos."}</b>
            {courses.length > 0 && "Prueba con otra palabra o elige «Todos»."}
          </div>
        )}
      </div>
      <div className="cat-foot">
        <span>Precios en soles.</span>
        <span id="count" className="num">
          {list.length} de {total} cursos
        </span>
      </div>
    </>
  );
}
