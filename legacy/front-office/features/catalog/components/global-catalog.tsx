"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCourseCard } from "@/features/catalog/public-types";
import { Chips } from "./chips";
import { fmtStart, fold, formatPen, Highlight } from "./text-utils";
import { Sheet, type SheetHandle } from "@/components/avala/site/sheet";

type Mod = "live" | "self" | "site";
const MOD_LABEL: Record<Mod, string> = { live: "Virtual en vivo", self: "A tu ritmo", site: "Presencial" };
export function modOf(modality: string): Mod {
  if (/presencial/i.test(modality)) return "site";
  if (/as[ií]ncron|a tu ritmo|grabad|video/i.test(modality)) return "self";
  return "live";
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

type FilterKey = "mod" | "when" | "price" | "dur";
interface Filter {
  label: string;
  opts: [string, string][];
  test: (c: PublicCourseCard, v: string) => boolean;
}

function buildFilters(): Record<FilterKey, Filter> {
  const now = new Date();
  const months = [0, 1, 2].map((i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  return {
    mod: {
      label: "Modalidad",
      opts: (Object.keys(MOD_LABEL) as Mod[]).map((k) => [k, MOD_LABEL[k]]),
      test: (c, v) => modOf(c.modality) === v,
    },
    when: {
      label: "Empieza",
      opts: [
        ...months.map((m, i) => [monthKey(m), i === 0 ? "Este mes" : `En ${MESES[m.getMonth()]}`] as [string, string]),
        ["now", "Cuando quieras"],
      ],
      test: (c, v) => (v === "now" ? !c.nextStart : !!c.nextStart && c.nextStart.slice(0, 7) === v),
    },
    price: {
      label: "Precio",
      opts: [
        ["lo", "Hasta S/ 100"],
        ["mid", "S/ 100 a 200"],
        ["hi", "Más de S/ 200"],
      ],
      test: (c, v) => {
        const p = c.pricePen ?? 0;
        return v === "lo" ? p <= 100 : v === "mid" ? p > 100 && p <= 200 : p > 200;
      },
    },
    dur: {
      label: "Duración",
      opts: [
        ["s", "Hasta 12 h"],
        ["m", "13 a 24 h"],
        ["l", "Más de 24 h"],
      ],
      test: (c, v) => (v === "s" ? c.hours <= 12 : v === "m" ? c.hours > 12 && c.hours <= 24 : c.hours > 24),
    },
  };
}

type Sort = "start" | "price-asc" | "price-desc" | "hours";
const KEYS: FilterKey[] = ["mod", "when", "price", "dur"];
const emptyF = (): Record<FilterKey, Set<string>> => ({ mod: new Set(), when: new Set(), price: new Set(), dur: new Set() });
const PAGE = 12;

export function GlobalCatalog({ courses, qr }: { courses: PublicCourseCard[]; qr: string }) {
  const FILTERS = useMemo(buildFilters, []);
  const orgs = useMemo(() => {
    const m = new Map<string, PublicCourseCard["org"] & { n: number }>();
    for (const c of courses) {
      const o = m.get(c.org.slug);
      if (o) o.n++;
      else m.set(c.org.slug, { ...c.org, n: 1 });
    }
    return [...m.values()];
  }, [courses]);
  const cats = useMemo(() => ["Todos", ...Array.from(new Set(courses.map((c) => c.category))).sort()], [courses]);

  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Todos");
  const [org, setOrg] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("start");
  const [f, setF] = useState(emptyF);
  const [shown, setShown] = useState(PAGE);
  const [ready, setReady] = useState(false);
  const tq = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qRef = useRef<HTMLInputElement>(null);
  const sheet = useRef<SheetHandle>(null);
  const tools = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const P = new URLSearchParams(location.search);
    const qq = P.get("q") ?? "";
    setQ(qq);
    setQuery(qq);
    const t = P.get("tema");
    if (t && cats.includes(t)) setCat(t);
    const o = P.get("org");
    if (o && orgs.some((x) => x.slug === o)) setOrg(o);
    const nf = emptyF();
    for (const k of KEYS) (P.get(k) ?? "").split(",").filter(Boolean).forEach((v) => nf[k].add(v));
    setF(nf);
    setReady(true);
  }, [cats, orgs]);

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (cat !== "Todos") p.set("tema", cat);
    if (org) p.set("org", org);
    for (const k of KEYS) if (f[k].size) p.set(k, [...f[k]].join(","));
    history.replaceState(null, "", location.pathname + (p.toString() ? `?${p}` : ""));
  }, [ready, query, cat, org, f]);

  const filtered = (ignore?: FilterKey) => {
    const qq = query.trim();
    return courses.filter((c) => {
      if (cat !== "Todos" && c.category !== cat) return false;
      if (org && c.org.slug !== org) return false;
      if (qq && !fold(`${c.title} ${c.category} ${c.org.name}`).includes(fold(qq))) return false;
      for (const k of KEYS) {
        if (k === ignore) continue;
        const s = f[k];
        if (s.size && ![...s].some((v) => FILTERS[k].test(c, v))) return false;
      }
      return true;
    });
  };

  const list = useMemo(() => {
    const by: Record<Sort, (a: PublicCourseCard, b: PublicCourseCard) => number> = {
      start: (a, b) => ((a.nextStart ?? "9") < (b.nextStart ?? "9") ? -1 : 1),
      "price-asc": (a, b) => (a.pricePen ?? 0) - (b.pricePen ?? 0),
      "price-desc": (a, b) => (b.pricePen ?? 0) - (a.pricePen ?? 0),
      hours: (a, b) => a.hours - b.hours,
    };
    return filtered().sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, query, cat, org, f, sort]);

  useEffect(() => setShown(PAGE), [query, cat, org, f, sort]);

  const pills = KEYS.flatMap((k) => [...f[k]].map((v) => ({ k, v, l: FILTERS[k].opts.find((o) => o[0] === v)?.[1] ?? v })));
  const toggle = (k: FilterKey, v: string, on: boolean) =>
    setF((prev) => {
      const n = { ...prev, [k]: new Set(prev[k]) };
      if (on) n[k].add(v);
      else n[k].delete(v);
      return n;
    });
  const resetAll = () => {
    setQ("");
    setQuery("");
    setCat("Todos");
    setOrg(null);
    setF(emptyF());
  };
  const reduce = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const orgSel = orgs.find((o) => o.slug === org);
  const n = list.length;
  const qq = query.trim();

  return (
    <>
      <h2 className="orgs-t">Explora por organización</h2>
      <div className="orgs" id="orgs" role="group" aria-label="Filtrar por organización">
        {orgs.map((o) => (
          <button
            key={o.slug}
            className="org"
            type="button"
            aria-pressed={org === o.slug}
            style={{ ["--c" as string]: o.color }}
            onClick={() => {
              const next = org === o.slug ? null : o.slug;
              setOrg(next);
              if (next) tools.current?.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "start" });
            }}
          >
            <span className="lg" aria-hidden="true">
              {o.initials}
            </span>
            <span>
              <b>{o.name}</b>
              <small className="num">
                {o.n} {o.n === 1 ? "curso" : "cursos"}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="tools" id="tools" ref={tools}>
        <label className={q ? "search has" : "search"} id="search">
          <span className="sr">Buscar cursos</span>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={qRef}
            id="q"
            type="search"
            placeholder="Buscar cursos"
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
              qRef.current?.focus();
            }}
          >
            <svg className="ico" viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </label>
        <Chips options={cats} value={cat} onChange={setCat} label="Filtrar por tema" />
        <button className={pills.length ? "btn btn-ghost fbtn on" : "btn btn-ghost fbtn"} type="button" aria-haspopup="dialog" onClick={() => sheet.current?.open()}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filtros<span className="n num">{pills.length || ""}</span>
        </button>
        <label className="sort">
          <span className="sr">Ordenar por</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="start">Próximo inicio</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
            <option value="hours">Más cortos</option>
          </select>
        </label>
      </div>
      <div className="active" aria-live="polite">
        {pills.map((p) => (
          <span className="pill" key={`${p.k}:${p.v}`}>
            {p.l}
            <button type="button" aria-label={`Quitar ${p.l}`} onClick={() => toggle(p.k, p.v, false)}>
              <svg className="ico" viewBox="0 0 24 24">
                <path d="M7 7l10 10M17 7 7 17" />
              </svg>
            </button>
          </span>
        ))}
        {pills.length > 1 && (
          <button className="clear-all" type="button" onClick={() => setF(emptyF())}>
            Quitar filtros
          </button>
        )}
      </div>
      {orgSel && (
        <div className="org-note" style={{ ["--c" as string]: orgSel.color }}>
          <span className="who">
            <span className="lg" aria-hidden="true">
              {orgSel.initials}
            </span>
            <span>
              Cursos de <b>{orgSel.name}</b>
            </span>
          </span>
          <span style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Link href={`/o/${orgSel.slug}`}>Ver su página →</Link>
            <button className="clear-all" type="button" onClick={() => setOrg(null)}>
              Ver todas
            </button>
          </span>
        </div>
      )}
      <div className="grid" aria-live="polite">
        {n === 0 ? (
          <div className="empty">
            <div className="ic">
              <svg className="ico" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </div>
            <b>{courses.length === 0 ? "Aún no hay cursos publicados." : `Ningún curso coincide${qq ? ` con «${qq}»` : ""}.`}</b>
            {courses.length > 0 && (
              <>
                Quita algún filtro o prueba con otra palabra.
                <br />
                <button className="btn btn-ghost btn-sm" type="button" onClick={resetAll}>
                  Ver todos los cursos
                </button>
              </>
            )}
          </div>
        ) : (
          list.slice(0, shown).map((c, i) => (
            <Link key={c.id} className="course" href={`/o/${c.org.slug}/cursos/${c.slug}`} style={{ animationDelay: `${Math.min(i % PAGE, 8) * 40}ms` }}>
              <div className="cover" style={{ ["--c" as string]: c.org.color }}>
                <span className="on">
                  <span className="sq" aria-hidden="true">
                    {c.org.initials}
                  </span>
                  {c.org.name}
                </span>
                <h3>
                  <Highlight text={c.title} q={qq} />
                </h3>
                <span className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
              </div>
              <div className="info">
                {c.tag && (
                  <div className="tags">
                    {c.tag === "new" ? <span className="tag t-new">Nuevo</span> : <span className="tag t-few">Últimos {c.seatsLeft} cupos</span>}
                  </div>
                )}
                <span className="m num">
                  {c.hours} h · {c.modality}
                </span>
                <span className="m">{fmtStart(c.nextStart)}</span>
                <div className="bottom">
                  <span className="price num">{formatPen(c.pricePen)}</span>
                  <span className="vf">
                    <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3z" />
                      <path d="m8.8 12 2.2 2.2 4.2-4.4" />
                    </svg>
                    Certificado verificable
                  </span>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
      <div className="more" hidden={n - shown <= 0}>
        <button className="btn btn-ghost" type="button" onClick={() => setShown((s) => s + PAGE)}>
          Mostrar {Math.min(n - shown, PAGE)} más
        </button>
        <span className="num">
          Viendo {Math.min(shown, n)} de {n}
        </span>
      </div>
      <div className="foot-note">
        <span>Precios en soles.</span>
        <span className="num">
          {n} de {courses.length} cursos
        </span>
      </div>

      <Sheet ref={sheet} labelledBy="sh-title">
        <div className="sh-top">
          <h2 id="sh-title">Filtros</h2>
          <button className="x" type="button" aria-label="Cerrar" onClick={() => sheet.current?.close()}>
            <svg className="ico" viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </div>
        <form className="sh-body" onSubmit={(e) => e.preventDefault()}>
          {KEYS.map((k) => {
            const base = filtered(k);
            return (
              <fieldset className="fs" key={k}>
                <legend>{FILTERS[k].label}</legend>
                <div className="opts">
                  {FILTERS[k].opts.map(([v, l]) => {
                    const count = base.filter((c) => FILTERS[k].test(c, v)).length;
                    const checked = f[k].has(v);
                    return (
                      <label className="opt" key={v}>
                        <input type="checkbox" name={k} value={v} checked={checked} disabled={!count && !checked} onChange={(e) => toggle(k, v, e.target.checked)} />
                        <span>
                          {l} <small className="num">{count}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </form>
        <div className="sh-foot">
          <button className="btn btn-ghost" type="button" onClick={() => setF(emptyF())}>
            Limpiar
          </button>
          <button className="btn btn-primary" type="button" disabled={!n} onClick={() => sheet.current?.close()}>
            {n ? `Ver ${n} ${n === 1 ? "curso" : "cursos"}` : "Sin resultados"}
          </button>
        </div>
      </Sheet>
    </>
  );
}
