"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCourseCard } from "@/features/catalog/public-types";
import { Chips } from "@/features/catalog/components/chips";
import { fmtStart, fold, formatPen, Highlight } from "@/features/catalog/components/text-utils";

type Sort = "start" | "price" | "hours";

export function OrgCatalog({ courses, miniQr }: { courses: PublicCourseCard[]; miniQr: string }) {
  const cats = useMemo(() => ["Todos", ...Array.from(new Set(courses.map((c) => c.category))).sort()], [courses]);
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("start");
  const tq = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Estado inicial desde la URL (?q=&tema=)
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const t = p.get("tema");
    if (t && cats.includes(t)) setCat(t);
    const qq = p.get("q") ?? "";
    setQ(qq);
    setQuery(qq);
  }, [cats]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (cat !== "Todos") p.set("tema", cat);
    history.replaceState(null, "", location.pathname + (p.toString() ? `?${p}` : "") + location.hash);
  }, [query, cat]);

  const items = useMemo(() => {
    const qq = query.trim();
    const list = courses.filter(
      (c) => (cat === "Todos" || c.category === cat) && (!qq || fold(`${c.title} ${c.category}`).includes(fold(qq)))
    );
    const key = (c: PublicCourseCard) => c.nextStart ?? "9";
    list.sort(
      sort === "price"
        ? (a, b) => (a.pricePen ?? 0) - (b.pricePen ?? 0)
        : sort === "hours"
          ? (a, b) => a.hours - b.hours
          : (a, b) => (key(a) < key(b) ? -1 : 1)
    );
    return list;
  }, [courses, cat, query, sort]);

  const reset = () => {
    setQ("");
    setQuery("");
    setCat("Todos");
  };

  return (
    <>
      <div className="tools">
        <label className={q ? "search has" : "search"} id="search">
          <span className="sr">Buscar un curso</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            id="q"
            type="search"
            placeholder="Buscar un curso"
            autoComplete="off"
            value={q}
            onChange={(e) => {
              const v = e.target.value;
              setQ(v);
              if (tq.current) clearTimeout(tq.current);
              tq.current = setTimeout(() => setQuery(v), 120);
            }}
          />
          <button
            className="clear"
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => {
              setQ("");
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </label>
        <Chips options={cats} value={cat} onChange={setCat} label="Filtrar por tema" />
        <label className="sort">
          <span className="sr">Ordenar por</span>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="start">Próximo inicio</option>
            <option value="price">Precio</option>
            <option value="hours">Duración</option>
          </select>
        </label>
      </div>
      <div className="list" id="list" aria-live="polite">
        {items.length === 0 ? (
          <div className="empty">
            <div className="ic">
              <svg viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </div>
            <b>
              {courses.length === 0
                ? "Aún no hay cursos publicados."
                : `Ningún curso coincide${query ? ` con «${query}»` : ""}.`}
            </b>
            {courses.length > 0 && (
              <>
                Prueba con otra palabra o mira todos los temas.
                <br />
                <button className="btn btn-ghost btn-sm" type="button" onClick={reset}>
                  Ver todos los cursos
                </button>
              </>
            )}
          </div>
        ) : (
          items.map((c, i) => (
            <Link
              key={c.id}
              className="row"
              href={`/o/${c.org.slug}/cursos/${c.slug}`}
              style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
            >
              <div className="thumb" aria-hidden="true">
                <span className="sq" />
                <b>{c.title}</b>
                <span className="q" dangerouslySetInnerHTML={{ __html: miniQr }} />
              </div>
              <div className="r-main">
                <div className="r-title">
                  <h3>
                    <Highlight text={c.title} q={query.trim()} />
                  </h3>
                  {c.tag === "new" && <span className="tag t-new">Nuevo</span>}
                  {c.tag === "few" && <span className="tag t-few">Últimos {c.seatsLeft} cupos</span>}
                </div>
                <div className="r-meta">
                  <span className="num">{c.hours} h</span>
                  <span>{c.modality}</span>
                  <span>{fmtStart(c.nextStart)}</span>
                </div>
              </div>
              <span className="vf">
                <svg viewBox="0 0 24 24">
                  <path d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3z" />
                  <path d="m8.8 12 2.2 2.2 4.2-4.4" />
                </svg>
                Certificado verificable
              </span>
              <div className="price num">
                {formatPen(c.pricePen)}
                <small>pago único</small>
              </div>
              <svg className="chev" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          ))
        )}
      </div>
      <div className="cat-foot">
        <span>Precios en soles.</span>
        <span id="count" className="num">
          {items.length} de {courses.length} cursos
        </span>
      </div>
    </>
  );
}
