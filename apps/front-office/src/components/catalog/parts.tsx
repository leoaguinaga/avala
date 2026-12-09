/**
 * Piezas compartidas por los catálogos (/cursos y /o/[slug]): buscador, chips con pulgar
 * deslizante, orden, etiquetas y estado vacío. Todo con Tailwind; sin CSS propio.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "class-variance-authority";
import type { PublicCourseCard } from "@avala/contracts";
import { splitMatch } from "../../lib/catalog";
import { InlineBone } from "../skeleton/bones";

const svg = "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round]";

export const IconSearch = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cx(svg, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
export const IconX = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cx(svg, className)}>
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
);
export const IconShield = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cx(svg, className)}>
    <path d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3z" />
    <path d="m8.8 12 2.2 2.2 4.2-4.4" />
  </svg>
);
export const IconChevron = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cx(svg, className)}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);
export const IconFilter = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cx(svg, className)}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);

export function Highlight({ text, q }: { text: string; q: string }) {
  const m = splitMatch(text, q);
  if (!m) return <>{text}</>;
  return (
    <>
      {m[0]}
      <mark className="bg-link/12 rounded-[3px] px-px text-inherit">{m[1]}</mark>
      {m[2]}
    </>
  );
}

/** Buscador con espera de 120 ms: `value` es lo escrito y `onQuery` recibe la consulta asentada. */
export function SearchBox({
  value,
  onChange,
  onQuery,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onQuery: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (
    <label className={cx("relative", className)}>
      <span className="sr-only">{placeholder}</span>
      <IconSearch className="text-muted absolute left-[15px] top-1/2 size-[17px] -translate-y-1/2 stroke-[1.8]" />
      <input
        ref={input}
        type="search"
        placeholder={placeholder}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v);
          if (t.current) clearTimeout(t.current);
          t.current = setTimeout(() => onQuery(v), 120);
        }}
        className="border-line text-ink focus:border-link h-[42px] w-full rounded-full border bg-white pl-[42px] pr-9 text-[15px] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#8e8e93] focus:shadow-[0_0_0_4px_rgba(0,102,204,.14)] [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Borrar búsqueda"
          onClick={() => {
            onChange("");
            onQuery("");
            input.current?.focus();
          }}
          className="bg-bg-2 text-muted absolute right-2 top-1/2 grid size-[26px] -translate-y-1/2 cursor-pointer place-items-center rounded-full"
        >
          <IconX className="size-3 stroke-[2.2]" />
        </button>
      )}
    </label>
  );
}

/** Fila de chips con «pulgar» que se desliza hasta el elegido. */
export function Chips({
  options,
  value,
  onChange,
  label,
  className,
  pending,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  className?: string;
  /** Skeleton: chips en hueso tras las opciones conocidas; el elegido se pinta sin JS. */
  pending?: string[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  const place = useCallback(() => {
    const el = ref.current;
    if (!el || !thumb.current) return;
    el.toggleAttribute("data-over", el.scrollWidth > el.clientWidth + 2);
    const b = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!b) return;
    thumb.current.style.setProperty("--w", `${b.offsetWidth}px`);
    thumb.current.style.setProperty("--x", `${b.offsetLeft}px`);
  }, []);

  useLayoutEffect(place, [place, value]);
  useEffect(() => {
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener("resize", place);
  }, [place]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      onScroll={(e) => {
        const el = e.currentTarget;
        el.toggleAttribute("data-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
      }}
      className={cx(
        "border-line-2 data-over:not-data-end:[mask-image:linear-gradient(90deg,#000_85%,transparent)] relative flex min-w-0 gap-1 overflow-x-auto rounded-full border bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      <span
        aria-hidden="true"
        ref={thumb}
        className="w-(--w) translate-x-(--x) bg-ink absolute left-0 top-1 h-[34px] rounded-full transition-[translate,width] duration-[420ms] ease-out"
      />
      {options.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={c === value}
          onClick={(e) => {
            onChange(c);
            const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
            e.currentTarget.scrollIntoView({
              block: "nearest",
              inline: "nearest",
              behavior: reduce ? "auto" : "smooth",
            });
          }}
          className={cx(
            "text-ink-2 hover:text-ink relative z-[1] h-[34px] cursor-pointer whitespace-nowrap rounded-full bg-transparent px-3.5 text-sm font-medium transition-colors duration-[250ms] ease-out aria-pressed:text-white",
            pending && "aria-pressed:bg-ink",
          )}
        >
          {c}
        </button>
      ))}
      {pending?.map((w) => (
        <span
          key={w}
          aria-hidden="true"
          className="relative z-[1] inline-flex h-[34px] flex-none items-center rounded-full px-3.5 text-sm"
        >
          <InlineBone w={w} />
        </span>
      ))}
    </div>
  );
}

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236e6e73' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E")`;

export function SortSelect<T extends string>({
  value,
  onChange,
  options,
  className,
  selectClass,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
  className?: string;
  selectClass?: string;
}) {
  return (
    <label
      className={cx("text-muted flex items-center gap-2 whitespace-nowrap text-sm", className)}
    >
      <span className="sr-only">Ordenar por</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        style={{ "--chev": CHEVRON }}
        className={cx(
          "border-line bg-(image:--chev) bg-size-[14px] text-ink cursor-pointer appearance-none rounded-full border bg-white bg-no-repeat text-sm font-medium",
          selectClass,
        )}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CourseTag({ c, className }: { c: PublicCourseCard; className?: string }) {
  if (!c.tag) return null;
  const base = cx(
    "inline-flex h-[22px] items-center rounded-full px-[9px] font-medium whitespace-nowrap",
    className,
  );
  return c.tag === "new" ? (
    <span className={cx(base, "bg-[#eaf2fc] text-[#0058b0]")}>Nuevo</span>
  ) : (
    <span className={cx(base, "bg-warn-bg text-warn")}>Últimos {c.seatsLeft} cupos</span>
  );
}

export function Empty({
  title,
  children,
  className,
}: {
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("animate-up text-muted px-6 text-center", className)}>
      <div className="bg-bg-2 text-ink mx-auto mb-4 grid size-12 place-items-center rounded-full">
        <IconSearch className="size-[22px] stroke-[1.8]" />
      </div>
      <b className="text-ink mb-1.5 block text-[19px] font-medium">{title}</b>
      {children}
    </div>
  );
}

/** Mantiene ?q=&tema=… en la URL sin crear historial. */
export function replaceQuery(params: URLSearchParams, keepHash = false) {
  const qs = params.toString();
  history.replaceState(
    null,
    "",
    location.pathname + (qs ? `?${qs}` : "") + (keepHash ? location.hash : ""),
  );
}
