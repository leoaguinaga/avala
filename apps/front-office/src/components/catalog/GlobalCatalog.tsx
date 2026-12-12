/**
 * Catálogo general (/cursos): organizaciones, buscador, temas, filtros en hoja lateral y
 * rejilla de tarjetas con «Mostrar más». Prototipo: docs/propuestas/cursos.html.
 * Con `courses={null}` dibuja su skeleton 1:1 (fallback de la server island).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCourseCard } from "@avala/contracts";
import { byStart, fmtStart, fold, formatPen, MOD_LABEL, modOf, type Mod } from "../../lib/catalog";
import { button } from "../../lib/ui";
import {
  Chips,
  CourseTag,
  Empty,
  Highlight,
  IconFilter,
  IconX,
  replaceQuery,
  SearchBox,
  SortSelect,
} from "./parts";
import { bone, Bone, InlineBone, LoadingStatus, TitleLines } from "../skeleton/bones";
import { Sheet, type SheetHandle } from "./Sheet";

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "setiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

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
        ...months.map(
          (m, i) =>
            [monthKey(m), i === 0 ? "Este mes" : `En ${MESES[m.getMonth()]}`] as [string, string],
        ),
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
      test: (c, v) =>
        v === "s" ? c.hours <= 12 : v === "m" ? c.hours > 12 && c.hours <= 24 : c.hours > 24,
    },
  };
}

type Sort = "start" | "price-asc" | "price-desc" | "hours";
const SORTS: [Sort, string][] = [
  ["start", "Próximo inicio"],
  ["price-asc", "Menor precio"],
  ["price-desc", "Mayor precio"],
  ["hours", "Más cortos"],
];
const BY: Record<Sort, (a: PublicCourseCard, b: PublicCourseCard) => number> = {
  start: byStart,
  "price-asc": (a, b) => (a.pricePen ?? 0) - (b.pricePen ?? 0),
  "price-desc": (a, b) => (b.pricePen ?? 0) - (a.pricePen ?? 0),
  hours: (a, b) => a.hours - b.hours,
};
const KEYS: FilterKey[] = ["mod", "when", "price", "dur"];
const emptyF = (): Record<FilterKey, Set<string>> => ({
  mod: new Set(),
  when: new Set(),
  price: new Set(),
  dur: new Set(),
});
const PAGE = 12;
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const linkBtn = "cursor-pointer border-0 bg-transparent px-1 text-[13px] font-medium text-link";

export default function GlobalCatalog({
  courses,
  qr,
}: {
  courses: PublicCourseCard[] | null;
  qr: string;
}) {
  const loading = courses === null;
  return loading ? (
    <GlobalCatalogView courses={[]} qr={qr} loading />
  ) : (
    <GlobalCatalogView courses={courses} qr={qr} />
  );
}

function GlobalCatalogView({
  courses,
  qr,
  loading = false,
}: {
  courses: PublicCourseCard[];
  qr: string;
  loading?: boolean;
}) {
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
  const cats = useMemo(
    () => ["Todos", ...Array.from(new Set(courses.map((c) => c.category))).sort()],
    [courses],
  );

  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Todos");
  const [org, setOrg] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("start");
  const [f, setF] = useState(emptyF);
  const [shown, setShown] = useState(PAGE);
  const [ready, setReady] = useState(false);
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
    for (const k of KEYS)
      (P.get(k) ?? "")
        .split(",")
        .filter(Boolean)
        .forEach((v) => nf[k].add(v));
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
    replaceQuery(p);
  }, [ready, query, cat, org, f]);

  const qq = query.trim();
  const filtered = (ignore?: FilterKey) =>
    courses.filter((c) => {
      if (cat !== "Todos" && c.category !== cat) return false;
      if (org && c.org.slug !== org) return false;
      if (qq && !fold(`${c.title} ${c.category} ${c.org.name}`).includes(fold(qq))) return false;
      return KEYS.every(
        (k) => k === ignore || !f[k].size || [...f[k]].some((v) => FILTERS[k].test(c, v)),
      );
    });

  const list = useMemo(() => filtered().sort(BY[sort]), [courses, qq, cat, org, f, sort]);
  useEffect(() => setShown(PAGE), [qq, cat, org, f, sort]);

  const pills = KEYS.flatMap((k) =>
    [...f[k]].map((v) => ({ k, v, l: FILTERS[k].opts.find((o) => o[0] === v)?.[1] ?? v })),
  );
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
  const orgSel = orgs.find((o) => o.slug === org);
  const n = list.length;

  return (
    <>
      <h2 className="animate-rise text-muted mb-3 mt-[clamp(40px,5vw,56px)] text-sm font-medium [animation-delay:180ms]">
        Explora por organización
      </h2>
      <div
        role="group"
        aria-label="Filtrar por organización"
        className="animate-rise max-[1060px]:-mx-gutter max-[1060px]:scroll-px-gutter max-[1060px]:px-gutter grid grid-cols-5 gap-2.5 [animation-delay:220ms] max-[1060px]:flex max-[1060px]:overflow-x-auto max-[1060px]:pb-1 max-[1060px]:pt-0.5 max-[1060px]:[scrollbar-width:none] max-[1060px]:[&::-webkit-scrollbar]:hidden"
      >
        {loading &&
          range(5).map((i) => (
            <div
              key={i}
              aria-hidden="true"
              className="border-line-2 grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-[18px] border bg-white py-3 pl-3 pr-3.5 max-[1060px]:flex-[0_0_230px]"
            >
              <Bone className="size-10 rounded-[11px]" />
              <span>
                <b className="line-clamp-2 text-sm font-medium leading-[1.25]">
                  <InlineBone w={i % 2 ? "70%" : "85%"} />
                </b>
                <small className="text-[13px]">
                  <InlineBone w="4.5em" />
                </small>
              </span>
            </div>
          ))}
        {orgs.map((o) => (
          <button
            key={o.slug}
            type="button"
            aria-pressed={org === o.slug}
            style={{ "--org": o.color }}
            onClick={() => {
              const next = org === o.slug ? null : o.slug;
              setOrg(next);
              if (next)
                tools.current?.scrollIntoView({
                  behavior: reduceMotion() ? "auto" : "smooth",
                  block: "start",
                });
            }}
            className="border-line-2 aria-pressed:border-ink grid cursor-pointer grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-[18px] border bg-white py-3 pl-3 pr-3.5 text-left text-inherit transition-[border-color,box-shadow,translate] duration-[250ms] ease-out hover:-translate-y-0.5 hover:border-[#a1a1a6] aria-pressed:shadow-[0_0_0_1px_var(--color-ink)] max-[1060px]:flex-[0_0_230px]"
          >
            <span
              aria-hidden="true"
              className="bg-org grid size-10 place-items-center rounded-[11px] text-[13px] font-semibold text-white"
            >
              {o.initials}
            </span>
            <span>
              <b className="line-clamp-2 text-sm font-medium leading-[1.25]">{o.name}</b>
              <small className="text-muted text-[13px] tabular-nums">
                {o.n} {o.n === 1 ? "curso" : "cursos"}
              </small>
            </span>
          </button>
        ))}
      </div>

      <div
        ref={tools}
        className="sticky top-[76px] z-20 mt-[clamp(36px,5vw,56px)] flex scroll-mt-[76px] items-center gap-2.5 bg-[linear-gradient(var(--color-bg)_80%,rgba(251,251,253,0))] py-2.5 max-[980px]:flex-wrap max-[620px]:top-[68px]"
      >
        <SearchBox
          value={q}
          onChange={setQ}
          onQuery={setQuery}
          placeholder="Buscar cursos"
          className="max-w-[300px] flex-[1_1_220px] max-[980px]:max-w-none max-[980px]:basis-[calc(100%-130px)]"
        />
        <Chips
          options={cats}
          value={cat}
          onChange={setCat}
          label="Filtrar por tema"
          pending={loading ? ["6em", "7.5em", "5em", "8em"] : undefined}
          className="max-[980px]:order-3 max-[980px]:basis-full"
        />
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => sheet.current?.open()}
          className={button({ variant: "ghost", size: "field", className: "relative flex-none" })}
        >
          <IconFilter />
          Filtros
          {pills.length > 0 && (
            <span className="animate-pop bg-ink grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-medium tabular-nums text-white">
              {pills.length}
            </span>
          )}
        </button>
        <SortSelect
          value={sort}
          onChange={setSort}
          options={SORTS}
          className="ml-auto flex-none max-[980px]:hidden"
          selectClass="h-[42px] bg-[position:right_12px_center] pr-[34px] pl-4"
        />
      </div>

      {pills.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2" aria-live="polite">
          {pills.map((p) => (
            <span
              key={`${p.k}:${p.v}`}
              className="animate-up border-line text-ink inline-flex h-[30px] items-center gap-1.5 rounded-full border bg-white pl-3 pr-1.5 text-[13px]"
            >
              {p.l}
              <button
                type="button"
                aria-label={`Quitar ${p.l}`}
                onClick={() => toggle(p.k, p.v, false)}
                className="bg-bg-2 text-muted hover:text-ink grid size-5 cursor-pointer place-items-center rounded-full border-0"
              >
                <IconX className="size-[11px] stroke-2" />
              </button>
            </span>
          ))}
          {pills.length > 1 && (
            <button className={linkBtn} type="button" onClick={() => setF(emptyF())}>
              Quitar filtros
            </button>
          )}
        </div>
      )}

      {orgSel && (
        <div
          style={{ "--org": orgSel.color }}
          className="animate-up border-line-2 mt-3 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border bg-white px-[18px] py-3.5 text-[15px]"
        >
          <span className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="bg-org grid size-8 place-items-center rounded-[9px] text-[11px] font-semibold text-white"
            >
              {orgSel.initials}
            </span>
            <span>
              Cursos de <b className="font-medium">{orgSel.name}</b>
            </span>
          </span>
          <span className="flex items-center gap-4">
            <a
              className="text-sm font-medium no-underline hover:underline"
              href={`/o/${orgSel.slug}`}
            >
              Ver su página →
            </a>
            <button className={linkBtn} type="button" onClick={() => setOrg(null)}>
              Ver todas
            </button>
          </span>
        </div>
      )}

      <div
        className="mt-5 grid grid-cols-3 gap-5 max-[1060px]:grid-cols-2 max-[620px]:grid-cols-1"
        aria-live="polite"
      >
        {loading ? (
          range(PAGE).map((i) => <CardBone key={i} i={i} qr={qr} />)
        ) : n === 0 ? (
          <Empty
            className="border-line-2 col-span-full rounded-3xl border bg-white py-[72px]"
            title={
              courses.length === 0
                ? "Aún no hay cursos publicados."
                : `Ningún curso coincide${qq ? ` con «${qq}»` : ""}.`
            }
          >
            {courses.length > 0 && (
              <>
                Quita algún filtro o prueba con otra palabra.
                <br />
                <button
                  className={button({ variant: "ghost", size: "sm", className: "mt-5" })}
                  type="button"
                  onClick={resetAll}
                >
                  Ver todos los cursos
                </button>
              </>
            )}
          </Empty>
        ) : (
          list.slice(0, shown).map((c, i) => (
            <a
              key={c.id}
              href={`/o/${c.org.slug}/cursos/${c.slug}`}
              style={{ "--d": `${Math.min(i % PAGE, 8) * 40}ms`, "--org": c.org.color }}
              className="group/card animate-up outline-line-2 ease-smooth flex flex-col overflow-hidden rounded-[22px] bg-white text-inherit no-underline outline-1 transition-[translate,outline-color,box-shadow] duration-[350ms] [animation-delay:var(--d)] hover:-translate-y-1 hover:shadow-[0_24px_40px_-28px_rgba(16,24,40,.35)] hover:outline-[#a1a1a6]"
            >
              <div className="border-line-2 bg-paper relative flex min-h-[178px] flex-col gap-4 overflow-hidden border-b px-5 pb-6 pt-5 after:pointer-events-none after:absolute after:inset-0 after:-translate-x-[70%] after:bg-[linear-gradient(115deg,transparent_35%,rgba(0,0,0,.025)_50%,transparent_65%)] after:transition-transform after:duration-[900ms] after:ease-out after:content-[''] group-hover/card:after:translate-x-[70%]">
                <span className="text-ink-2 flex items-center gap-2 text-xs font-medium">
                  <span
                    aria-hidden="true"
                    className="bg-org grid size-[18px] flex-none place-items-center rounded-[5px] text-[9px] font-semibold leading-none text-white"
                  >
                    {c.org.initials}
                  </span>
                  {c.org.name}
                </span>
                <h3 className="mb-0 mt-auto max-w-[16ch] text-balance pr-12 text-2xl font-normal leading-[1.08] tracking-[-.03em]">
                  <Highlight text={c.title} q={qq} />
                </h3>
                <span
                  className="absolute bottom-6 right-5 size-9 opacity-85 [&_svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-5 pb-[18px] pt-4">
                {c.tag && (
                  <div className="flex flex-wrap gap-1.5">
                    <CourseTag c={c} className="text-[11.5px]" />
                  </div>
                )}
                <span className="text-muted text-[13.5px] tabular-nums">
                  {c.hours} h · {c.modality}
                </span>
                <span className="text-muted text-[13.5px]">{fmtStart(c.nextStart)}</span>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="font-mono text-base font-medium tabular-nums leading-[normal]">
                    {formatPen(c.pricePen)}
                  </span>
                  {c.enrollmentOpen ? (
                    <span className="bg-ink inline-flex h-8 flex-none items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-medium leading-none text-white transition-colors duration-200 group-hover/card:bg-black">
                      Matricularme
                    </span>
                  ) : (
                    <span
                      title="Matrícula cerrada"
                      className="border-line-2 bg-bg-2 text-muted inline-flex h-8 flex-none items-center justify-center whitespace-nowrap rounded-full border px-3 text-xs font-medium leading-none"
                    >
                      {c.seatsLeft === 0 ? "Sin cupos" : "Cerrado"}
                    </span>
                  )}
                </div>
              </div>
            </a>
          ))
        )}
      </div>

      {n - shown > 0 && (
        <div className="text-muted mt-10 flex flex-col items-center gap-2.5 text-[13px]">
          <button
            className={button({ variant: "ghost" })}
            type="button"
            onClick={() => setShown((s) => s + PAGE)}
          >
            Mostrar {Math.min(n - shown, PAGE)} más
          </button>
          <span className="tabular-nums">
            Viendo {Math.min(shown, n)} de {n}
          </span>
        </div>
      )}
      <div className="text-muted mt-7 flex flex-wrap justify-between gap-3 pb-[clamp(64px,8vw,104px)] text-[13px]">
        <span>Precios en soles.</span>
        <span className="tabular-nums">
          {loading ? <InlineBone w="7em" /> : `${n} de ${courses.length} cursos`}
        </span>
        {loading && <LoadingStatus />}
      </div>

      <Sheet ref={sheet} labelledBy="sh-title">
        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <h2 id="sh-title" className="m-0 text-[22px] font-medium tracking-[-.02em]">
            Filtros
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => sheet.current?.close()}
            className="bg-bg-2 text-ink grid size-[34px] cursor-pointer place-items-center rounded-full border-0"
          >
            <IconX className="size-4 stroke-2" />
          </button>
        </div>
        <form
          className="flex-1 overflow-y-auto px-5 pb-5 pt-2"
          onSubmit={(e) => e.preventDefault()}
        >
          {KEYS.map((k) => {
            const base = filtered(k);
            return (
              <fieldset
                key={k}
                className="border-line-2 m-0 border-0 border-t px-0 py-5 first:border-t-0"
              >
                <legend className="float-left mb-3 w-full p-0 text-sm font-medium">
                  {FILTERS[k].label}
                </legend>
                <div className="clear-both flex flex-wrap gap-2">
                  {FILTERS[k].opts.map(([v, l]) => {
                    const count = base.filter((c) => FILTERS[k].test(c, v)).length;
                    const checked = f[k].has(v);
                    return (
                      <label key={v} className="relative">
                        <input
                          type="checkbox"
                          name={k}
                          value={v}
                          checked={checked}
                          disabled={!count && !checked}
                          onChange={(e) => toggle(k, v, e.target.checked)}
                          className="peer pointer-events-none absolute opacity-0"
                        />
                        <span className="border-line text-ink-2 peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-link peer-disabled:border-line-2 hover:border-ink inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-all duration-200 ease-out peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:cursor-default peer-disabled:opacity-40">
                          {l} <small className="text-xs tabular-nums opacity-70">{count}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </form>
        <div className="border-line-2 flex gap-2.5 border-t px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
          <button
            className={button({ variant: "ghost" })}
            type="button"
            onClick={() => setF(emptyF())}
          >
            Limpiar
          </button>
          <button
            className={button({ className: "flex-1" })}
            type="button"
            disabled={!n}
            onClick={() => sheet.current?.close()}
          >
            {n ? `Ver ${n} ${n === 1 ? "curso" : "cursos"}` : "Sin resultados"}
          </button>
        </div>
      </Sheet>
    </>
  );
}

/** Tarjeta en hueso: mismo árbol y medidas que la tarjeta real (título en 2 líneas, sin etiqueta). */
function CardBone({ i, qr }: { i: number; qr: string }) {
  return (
    <div
      aria-hidden="true"
      className="outline-line-2 flex flex-col overflow-hidden rounded-[22px] bg-white outline-1"
    >
      <div className="border-line-2 bg-paper relative flex min-h-[178px] flex-col gap-4 overflow-hidden border-b px-5 pb-6 pt-5">
        <span className="flex items-center gap-2 text-xs font-medium">
          <Bone className="size-[18px] flex-none rounded-[5px]" />
          <InlineBone w={i % 2 ? "9em" : "12em"} />
        </span>
        <h3 className="mb-0 mt-auto max-w-[16ch] pr-12 text-2xl font-normal leading-[1.08] tracking-[-.03em]">
          <TitleLines n={i % 3 ? 2 : 3} last={i % 3 ? "55%" : "70%"} />
        </h3>
        <span
          className="absolute bottom-6 right-5 size-9 opacity-85 [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-5 pb-[18px] pt-4">
        {/* Casi todos los cursos llevan etiqueta («Nuevo» o «Últimos cupos»). */}
        <div className="flex flex-wrap gap-1.5">
          <span
            className={`${bone} inline-flex h-[22px] items-center rounded-full px-[9px] text-[11.5px] font-medium text-transparent`}
          >
            Nuevo
          </span>
        </div>
        <span className="text-[13.5px]">
          <InlineBone w="7em" />
        </span>
        <span className="text-[13.5px]">
          <InlineBone w="9em" />
        </span>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="font-mono text-base font-medium leading-[normal]">
            <InlineBone w="4em" />
          </span>
          <span
            className={`${bone} inline-flex h-8 flex-none items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-medium leading-none text-transparent`}
          >
            Matricularme
          </span>
        </div>
      </div>
    </div>
  );
}
