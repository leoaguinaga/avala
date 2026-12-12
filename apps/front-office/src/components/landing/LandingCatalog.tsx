/**
 * Catálogo corto de la landing: buscador, chips por categoría y hasta 8 cursos destacados.
 * En celulares los cursos pasan a un carrusel horizontal con snap.
 * Con `courses={null}` dibuja su skeleton 1:1 (fallback de la server island).
 */

/** Cursos que muestra la landing (y que dibuja el skeleton). */
export const FEATURED = 8;
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCourseCard } from "@avala/contracts";
import { fmtStart, fold, formatPen } from "../../lib/catalog";
import { IconSearch } from "../catalog/parts";
import { bone, Bone, InlineBone, LoadingStatus, TitleLines } from "../skeleton/bones";

export default function LandingCatalog({
  courses,
  total,
  qr,
}: {
  courses: PublicCourseCard[] | null;
  total: number;
  qr: string;
}) {
  const loading = courses === null;
  const cats = useMemo(
    () => ["Todos", ...new Set((courses ?? []).map((c) => c.category))],
    [courses],
  );
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chips.current;
    if (!el) return;
    const fit = () => el.toggleAttribute("data-over", el.scrollWidth > el.clientWidth + 1);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const qq = fold(q.trim());
  const list = (courses ?? []).filter(
    (c) =>
      (cat === "Todos" || c.category === cat) &&
      (!qq || fold(`${c.title} ${c.org.name}`).includes(qq)),
  );

  return (
    <>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <label className="relative max-w-[420px] flex-[1_1_300px]">
          <span className="sr-only">Buscar cursos</span>
          <IconSearch className="text-muted absolute left-4 top-1/2 size-[17px] -translate-y-1/2 stroke-[1.8]" />
          <input
            id="q"
            type="search"
            placeholder="Busca un curso o una institución"
            autoComplete="off"
            value={q}
            disabled={loading}
            onChange={(e) => setQ(e.target.value)}
            className="border-line text-ink focus:border-link h-11 w-full rounded-full border bg-white pl-11 pr-[18px] text-base outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#8e8e93] focus:shadow-[0_0_0_4px_rgba(0,102,204,.14)]"
          />
        </label>
        <div
          ref={chips}
          role="group"
          aria-label="Filtrar por categoría"
          className="data-over:[mask-image:linear-gradient(90deg,#000_88%,transparent)] flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === cat}
              onClick={() => setCat(c)}
              className="border-line text-ink-2 hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink h-9 cursor-pointer whitespace-nowrap rounded-full border bg-white px-4 text-sm font-medium transition-all duration-200 ease-[cubic-bezier(.16,1,.3,1)] aria-pressed:text-white"
            >
              {c}
            </button>
          ))}
          {loading &&
            ["7em", "8.5em", "6em", "9em", "7.5em", "8em"].map((w) => (
              <span
                key={w}
                aria-hidden="true"
                className="border-line inline-flex h-9 flex-none items-center rounded-full border bg-white px-4 text-sm"
              >
                <InlineBone w={w} />
              </span>
            ))}
        </div>
      </div>
      <div
        aria-live="polite"
        className="max-[560px]:-mx-gutter max-[560px]:px-gutter max-[560px]:scroll-px-gutter mt-8 grid grid-cols-4 gap-5 max-[1060px]:grid-cols-2 max-[560px]:flex max-[560px]:snap-x max-[560px]:snap-mandatory max-[560px]:gap-3.5 max-[560px]:overflow-x-auto max-[560px]:pb-3 max-[560px]:pt-1 max-[560px]:[scrollbar-width:none] max-[560px]:[&::-webkit-scrollbar]:hidden"
      >
        {loading ? (
          Array.from({ length: FEATURED }, (_, i) => <CardBone key={i} qr={qr} i={i} />)
        ) : list.length ? (
          list.map((c) => (
            <a
              key={c.id}
              href={`/o/${c.org.slug}/cursos/${c.slug}`}
              className="group/card outline-line-2 flex flex-col overflow-hidden rounded-[20px] bg-white text-inherit no-underline outline-1 transition-[transform,outline-color] duration-[350ms] ease-[cubic-bezier(.16,1,.3,1)] hover:-translate-y-[3px] hover:outline-[#a1a1a6] max-[560px]:flex-[0_0_78%] max-[560px]:snap-start max-[560px]:hover:translate-y-0"
            >
              <div
                style={{ "--c": c.org.color }}
                className="border-line-2 bg-paper text-ink relative flex flex-1 flex-col gap-3.5 overflow-hidden border-b px-[18px] pb-[22px] pt-[18px]"
              >
                <span className="text-ink-2 relative z-[1] flex items-center gap-2 text-xs font-medium leading-normal">
                  <span
                    aria-hidden="true"
                    className="bg-(--c) grid size-[18px] flex-none place-items-center rounded-[5px] text-[9px] font-semibold leading-none text-white"
                  >
                    {c.org.initials}
                  </span>
                  {c.org.name}
                </span>
                <h3 className="relative z-[1] m-0 mt-auto max-w-[13ch] text-balance pr-11 text-[23px] font-normal leading-[1.08] tracking-[-.03em]">
                  {c.title}
                </h3>
                <span
                  className="absolute bottom-[22px] right-[18px] size-[34px] opacity-85 [&_svg]:block [&_svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
              </div>
              <div className="flex flex-col gap-1.5 px-[18px] pb-[18px] pt-4 leading-normal">
                {c.tag && (
                  <span className="bg-bg-2 text-ink mb-0.5 self-start rounded-full px-[9px] py-1 text-[11px] font-medium leading-normal">
                    {c.tag === "new" ? "Nuevo" : `Últimos ${c.seatsLeft} cupos`}
                  </span>
                )}
                <span className="text-muted text-[13px] tabular-nums">
                  {c.hours} h · {c.modality}
                </span>
                <span className="text-muted text-[13px]">
                  {c.nextStart
                    ? `Próximo grupo: ${fmtStart(c.nextStart).replace("Inicia el ", "")}`
                    : "Empiezas cuando quieras"}
                </span>
                <div className="flex items-center justify-between gap-2 pt-3">
                  <span className="font-mono text-lg font-semibold tabular-nums leading-[normal]">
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
        ) : (
          <div className="border-line text-muted col-span-full rounded-[20px] border border-dashed px-6 py-14 text-center max-[560px]:flex-[1_0_100%]">
            <b className="text-ink mb-1.5 block font-medium">
              {courses?.length
                ? "No encontramos cursos con esa búsqueda."
                : "Pronto verás aquí los primeros cursos."}
            </b>
            {!!courses?.length && "Prueba con otra palabra o elige «Todos»."}
          </div>
        )}
      </div>
      <div className="text-muted mt-7 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <span>Precios en soles.</span>
        <span className="tabular-nums">
          {loading ? <InlineBone w="7em" /> : `${list.length} de ${total} cursos`}
        </span>
        {loading && <LoadingStatus />}
      </div>
    </>
  );
}

/** Tarjeta de curso en hueso: mismo árbol, alineación inferior y píldora CTA que la tarjeta real. */
function CardBone({ qr, i }: { qr: string; i: number }) {
  return (
    <div
      aria-hidden="true"
      className="outline-line-2 flex flex-col overflow-hidden rounded-[20px] bg-white outline-1 max-[560px]:flex-[0_0_78%] max-[560px]:snap-start"
    >
      <div className="border-line-2 bg-paper relative flex flex-1 flex-col gap-3.5 overflow-hidden border-b px-[18px] pb-[22px] pt-[18px]">
        <span className="relative z-[1] flex items-center gap-2 text-xs font-medium leading-normal">
          <Bone className="size-[18px] flex-none rounded-[5px]" />
          <InlineBone w={i % 2 ? "9em" : "11em"} />
        </span>
        <h3 className="relative z-[1] m-0 mt-auto max-w-[13ch] pr-11 text-[23px] font-normal leading-[1.08] tracking-[-.03em]">
          <TitleLines n={[3, 4, 2, 3][i % 4]} last={i % 3 ? "60%" : "75%"} />
        </h3>
        <span
          className="absolute bottom-[22px] right-[18px] size-[34px] opacity-85 [&_svg]:block [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      </div>
      <div className="flex flex-col gap-1.5 px-[18px] pb-[18px] pt-4 leading-normal">
        {/* Casi todos los cursos llevan etiqueta («Nuevo» o «Últimos cupos»). */}
        <span
          className={`${bone} mb-0.5 self-start rounded-full px-[9px] py-1 text-[11px] font-medium leading-normal text-transparent`}
        >
          Nuevo
        </span>
        <span className="text-[13px]">
          <InlineBone w="7em" />
        </span>
        <span className="text-[13px]">
          <InlineBone w="12em" />
        </span>
        <div className="flex items-center justify-between gap-2 pt-3">
          <span className="font-mono text-lg font-semibold tabular-nums leading-[normal]">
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
