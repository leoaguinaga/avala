/**
 * Catálogo de una organización (/o/[slug]): lista de filas con buscador, temas y orden.
 * Prototipo: docs/propuestas/organizacion.html (.tools, .list, .row).
 * Con `courses={null}` dibuja su skeleton 1:1 (fallback de la server island).
 */
import { useEffect, useMemo, useState } from "react";
import type { PublicCourseCard } from "@avala/contracts";
import { byStart, fmtStart, fold, formatPen } from "../../lib/catalog";
import { button } from "../../lib/ui";
import {
  Chips,
  CourseTag,
  Empty,
  Highlight,
  IconChevron,
  IconShield,
  replaceQuery,
  SearchBox,
  SortSelect,
} from "./parts";
import { Bone, InlineBone, LoadingStatus } from "../skeleton/bones";

/** Filas que dibuja el skeleton (cantidad típica de cursos de una organización). */
const LOADING_ROWS = 4;

type Sort = "start" | "price" | "hours";
const SORTS: [Sort, string][] = [
  ["start", "Próximo inicio"],
  ["price", "Precio"],
  ["hours", "Duración"],
];

export default function OrgCatalog({
  courses,
  miniQr,
}: {
  courses: PublicCourseCard[] | null;
  miniQr: string;
}) {
  return courses === null ? (
    <OrgCatalogView courses={[]} miniQr={miniQr} loading />
  ) : (
    <OrgCatalogView courses={courses} miniQr={miniQr} />
  );
}

function OrgCatalogView({
  courses,
  miniQr,
  loading = false,
}: {
  courses: PublicCourseCard[];
  miniQr: string;
  loading?: boolean;
}) {
  const cats = useMemo(
    () => ["Todos", ...Array.from(new Set(courses.map((c) => c.category))).sort()],
    [courses],
  );
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("start");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const t = p.get("tema");
    if (t && cats.includes(t)) setCat(t);
    const qq = p.get("q") ?? "";
    setQ(qq);
    setQuery(qq);
    setReady(true);
  }, [cats]);

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (cat !== "Todos") p.set("tema", cat);
    replaceQuery(p, true);
  }, [ready, query, cat]);

  const qq = query.trim();
  const items = useMemo(() => {
    const list = courses.filter(
      (c) =>
        (cat === "Todos" || c.category === cat) &&
        (!qq || fold(`${c.title} ${c.category}`).includes(fold(qq))),
    );
    return list.sort(
      sort === "price"
        ? (a, b) => (a.pricePen ?? 0) - (b.pricePen ?? 0)
        : sort === "hours"
          ? (a, b) => a.hours - b.hours
          : byStart,
    );
  }, [courses, cat, qq, sort]);

  return (
    <>
      <div className="sticky top-[76px] z-10 mt-9 flex items-center gap-3 bg-[linear-gradient(var(--color-bg-2)_82%,transparent)] py-2.5 max-[980px]:flex-wrap max-[620px]:top-[68px]">
        <SearchBox
          value={q}
          onChange={setQ}
          onQuery={setQuery}
          placeholder="Buscar un curso"
          className="max-w-[300px] flex-[1_1_220px] max-[980px]:max-w-none max-[980px]:basis-full"
        />
        <Chips
          options={cats}
          value={cat}
          onChange={setCat}
          label="Filtrar por tema"
          pending={loading ? ["6em", "7.5em", "5em"] : undefined}
          className="max-[620px]:basis-full"
        />
        <SortSelect
          value={sort}
          onChange={setSort}
          options={SORTS}
          className="ml-auto max-[980px]:ml-0 max-[620px]:hidden"
          selectClass="h-[34px] bg-[position:right_10px_center] pr-[30px] pl-3"
        />
      </div>

      <div
        className="border-line-2 mt-4 overflow-hidden rounded-3xl border bg-white"
        aria-live="polite"
      >
        {loading ? (
          Array.from({ length: LOADING_ROWS }, (_, i) => <RowBone key={i} i={i} miniQr={miniQr} />)
        ) : items.length === 0 ? (
          <Empty
            className="py-16"
            title={
              courses.length === 0
                ? "Aún no hay cursos publicados."
                : `Ningún curso coincide${qq ? ` con «${qq}»` : ""}.`
            }
          >
            {courses.length > 0 && (
              <>
                Prueba con otra palabra o mira todos los temas.
                <br />
                <button
                  className={button({ variant: "ghost", size: "sm", className: "mt-5" })}
                  type="button"
                  onClick={() => {
                    setQ("");
                    setQuery("");
                    setCat("Todos");
                  }}
                >
                  Ver todos los cursos
                </button>
              </>
            )}
          </Empty>
        ) : (
          items.map((c, i) => (
            <a
              key={c.id}
              href={`/o/${c.org.slug}/cursos/${c.slug}`}
              style={{ "--d": `${Math.min(i, 8) * 35}ms` }}
              className="group/row animate-up border-line-2 grid grid-cols-[132px_minmax(0,1fr)_auto_auto_20px] items-center gap-6 border-t py-4 pl-4 pr-6 text-inherit no-underline transition-colors duration-[250ms] ease-out [animation-delay:var(--d)] first:border-t-0 hover:bg-[#fafafc] max-[980px]:grid-cols-[110px_minmax(0,1fr)_auto_20px] max-[620px]:grid-cols-[76px_minmax(0,1fr)_16px] max-[620px]:gap-3.5 max-[620px]:py-3.5 max-[620px]:pl-3 max-[620px]:pr-3.5"
            >
              <div
                aria-hidden="true"
                className="bg-paper outline-black/7 duration-400 relative flex aspect-[297/210] flex-col overflow-hidden rounded-lg px-2.5 py-[9px] shadow-[0_8px_18px_-12px_rgba(16,24,40,.35)] outline-1 transition-transform ease-out group-hover/row:-rotate-2 group-hover/row:scale-[1.03] max-[620px]:p-1.5"
              >
                <span className="bg-org size-3 rounded-[3px] max-[620px]:size-[9px]" />
                <b className="mt-auto line-clamp-2 max-w-[70%] text-[10.5px] font-normal leading-[1.1] tracking-[-.02em] max-[620px]:hidden">
                  {c.title}
                </b>
                <span
                  className="absolute bottom-2 right-2 size-[18px] max-[620px]:bottom-[5px] max-[620px]:right-[5px] max-[620px]:size-[13px] [&_svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: miniQr }}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="m-0 text-lg font-medium leading-tight tracking-[-.015em] max-[620px]:text-base">
                    <Highlight text={c.title} q={qq} />
                  </h3>
                  <CourseTag c={c} className="text-xs" />
                </div>
                <div className="text-muted mt-1 text-sm leading-normal max-[620px]:text-[13px] [&>span+span]:before:mx-[7px] [&>span+span]:before:text-[#b0b0b6] [&>span+span]:before:content-['·']">
                  <span className="tabular-nums">{c.hours} h</span>
                  <span>{c.modality}</span>
                  <span>{fmtStart(c.nextStart)}</span>
                </div>
              </div>
              <span className="text-ok flex items-center gap-1.5 whitespace-nowrap text-[13px] max-[980px]:hidden">
                <IconShield className="size-3.5 stroke-[2.2]" />
                Certificado verificable
              </span>
              <div className="whitespace-nowrap text-right font-mono text-[17px] font-medium tabular-nums leading-[normal] max-[620px]:col-start-2 max-[620px]:-mt-1.5 max-[620px]:text-left max-[620px]:text-[15px]">
                {formatPen(c.pricePen)}
                <small className="text-muted mt-0.5 block font-sans text-xs font-normal leading-[normal] max-[620px]:ml-1.5 max-[620px]:inline">
                  pago único
                </small>
              </div>
              <IconChevron className="group-hover/row:text-ink size-5 stroke-2 text-[#b0b0b6] transition-[translate,color] duration-300 ease-out group-hover/row:translate-x-[3px] max-[620px]:col-start-3 max-[620px]:row-start-1" />
            </a>
          ))
        )}
      </div>
      <div className="text-muted mt-4 flex flex-wrap justify-between gap-3 text-[13px]">
        <span>Precios en soles.</span>
        <span className="tabular-nums">
          {loading ? <InlineBone w="7em" /> : `${items.length} de ${courses.length} cursos`}
        </span>
        {loading && <LoadingStatus />}
      </div>
    </>
  );
}

/** Fila en hueso: mismo grid y medidas que la fila real (con etiqueta, como casi todos los cursos). */
function RowBone({ i, miniQr }: { i: number; miniQr: string }) {
  return (
    <div
      aria-hidden="true"
      className="border-line-2 grid grid-cols-[132px_minmax(0,1fr)_auto_auto_20px] items-center gap-6 border-t py-4 pl-4 pr-6 first:border-t-0 max-[980px]:grid-cols-[110px_minmax(0,1fr)_auto_20px] max-[620px]:grid-cols-[76px_minmax(0,1fr)_16px] max-[620px]:gap-3.5 max-[620px]:py-3.5 max-[620px]:pl-3 max-[620px]:pr-3.5"
    >
      <div className="bg-paper outline-black/7 relative flex aspect-[297/210] flex-col overflow-hidden rounded-lg px-2.5 py-[9px] shadow-[0_8px_18px_-12px_rgba(16,24,40,.35)] outline-1 max-[620px]:p-1.5">
        <Bone className="size-3 rounded-[3px] max-[620px]:size-[9px]" />
        <b className="mt-auto line-clamp-2 max-w-[70%] text-[10.5px] font-normal leading-[1.1] max-[620px]:hidden">
          <InlineBone w="100%" />
          <br />
          <InlineBone w="60%" />
        </b>
        <span
          className="absolute bottom-2 right-2 size-[18px] max-[620px]:bottom-[5px] max-[620px]:right-[5px] max-[620px]:size-[13px] [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: miniQr }}
        />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="m-0 text-lg font-medium leading-tight tracking-[-.015em] max-[620px]:text-base">
            <InlineBone w={["14em", "11em", "16em", "12em"][i % 4]} />
          </h3>
        </div>
        <div className="mt-1 text-sm leading-normal max-[620px]:text-[13px]">
          <InlineBone w="18em" className="max-w-full" />
        </div>
      </div>
      <span className="text-ok flex items-center gap-1.5 whitespace-nowrap text-[13px] max-[980px]:hidden">
        <IconShield className="size-3.5 stroke-[2.2]" />
        Certificado verificable
      </span>
      <div className="whitespace-nowrap text-right font-mono text-[17px] font-medium leading-[normal] max-[620px]:col-start-2 max-[620px]:-mt-1.5 max-[620px]:text-left max-[620px]:text-[15px]">
        <InlineBone w="3.6em" />
        <small className="text-muted mt-0.5 block font-sans text-xs font-normal leading-[normal] max-[620px]:ml-1.5 max-[620px]:inline">
          pago único
        </small>
      </div>
      <IconChevron className="size-5 stroke-2 text-[#b0b0b6] max-[620px]:col-start-3 max-[620px]:row-start-1" />
    </div>
  );
}
