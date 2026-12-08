/**
 * Matrícula en la página de curso: caja de compra, barra fija en móvil y hoja de 4 pasos
 * (datos con RENIEC → pago → comprobante → listo). Prototipo: docs/propuestas/curso.html.
 * Habla con el Back-Office solo a través de Astro Actions (src/actions).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { actions } from "astro:actions";
import { cx } from "class-variance-authority";
import type { CoursePageResponse } from "@avala/contracts";
import { formatPrice } from "../../lib/catalog";
import { holdLabel } from "../../lib/dates";
import { button } from "../../lib/ui";
import { Sheet, type SheetHandle } from "../catalog/Sheet";
import {
  field,
  fieldErr as err,
  fieldLabel as label,
  hint,
  Ico,
  methodsOf,
  PayMethods,
  ReceiptFields,
  useReceipt,
  type Method,
  type Payment,
} from "./payment";

type Group = CoursePageResponse["groups"][number];
export interface GroupLabels {
  name: string;
  /** «15 al 30 dic» */
  when: string;
  /** «Grupo diciembre · desde el 15 dic» */
  short: string;
  /** «mar 15 dic» */
  start: string;
}
type Step = 1 | 2 | 3 | 4 | "already";
type Look = "idle" | "loading" | "found" | "not_found" | "unavailable" | "limited";

const NOTE: Partial<Record<Look, string>> = {
  not_found:
    "No encontramos ese DNI en RENIEC. Revisa el número o escribe tu nombre tal como figura en tu documento.",
  unavailable:
    "No pudimos consultar RENIEC en este momento. Escribe tu nombre tal como figura en tu DNI.",
  limited: "Hiciste muchas consultas seguidas. Escribe tu nombre tal como figura en tu DNI.",
};

/** Texto que depende del grupo elegido; destella al cambiar. */
function Flash({ k, children }: { k: number; children: ReactNode }) {
  return (
    <span key={k} className={k ? "animate-flash inline-block" : undefined}>
      {children}
    </span>
  );
}

const lnk = "cursor-pointer border-0 bg-transparent p-0 text-link [font:inherit] hover:underline";
const h3 = "m-0 text-[26px] leading-[1.15] font-medium tracking-[-.03em]";

export default function CourseEnroll(props: {
  course: { id: string; title: string; price: number | null };
  org: { name: string; shortName: string; payment: Payment };
  groups: Group[];
  labels: Record<string, GroupLabels>;
  included: string[];
  payMethods: string[];
  askHref: string | null;
  /** Muestra los DNI de prueba (solo en desarrollo, con RENIEC simulada). */
  demoHint: boolean;
}) {
  const { course, org, groups, labels, included, payMethods, askHref } = props;
  const [selectedId, setSelectedId] = useState<string | null>(
    () => groups.find((g) => g.open)?.id ?? null,
  );
  const [flashKey, setFlashKey] = useState(0);
  const sheet = useRef<SheetHandle>(null);
  const selected = groups.find((g) => g.id === selectedId) ?? null;
  const price = selected ? selected.pricePen : course.price;
  const closed = groups.length > 0 && !groups.some((g) => g.open);
  const groupText = (k: keyof GroupLabels, fallback = "") => (
    <Flash k={flashKey}>{selected ? (labels[selected.id]?.[k] ?? fallback) : fallback}</Flash>
  );
  const select = (id: string) => {
    setSelectedId(id);
    setFlashKey((k) => k + 1);
  };

  return (
    <>
      <BuyBox
        {...{ groups, labels, selected, select, price, closed, included, payMethods, askHref }}
        orgShortName={org.shortName}
        onEnroll={() => sheet.current?.open()}
      />
      {!closed && (
        <MobileBar
          price={price}
          label={groupText("short")}
          onEnroll={() => sheet.current?.open()}
        />
      )}
      <EnrollSheet
        sheet={sheet}
        course={course}
        org={org}
        selected={selected}
        price={price}
        groupText={groupText}
        demoHint={props.demoHint}
      />
    </>
  );
}

/* ------------------------------------------------------------------ Caja de compra */

function BuyBox(p: {
  groups: Group[];
  labels: Record<string, GroupLabels>;
  selected: Group | null;
  select: (id: string) => void;
  price: number | null;
  closed: boolean;
  included: string[];
  payMethods: string[];
  askHref: string | null;
  orgShortName: string;
  onEnroll: () => void;
}) {
  const sub = "mt-[22px] mb-2.5 text-sm font-medium text-muted";
  return (
    <aside
      id="buy"
      aria-labelledby="h-buy"
      className="animate-up border-line-2 sticky top-[88px] col-start-2 row-span-2 row-start-1 mt-6 self-start rounded-[28px] border bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04),0_30px_60px_-36px_rgba(16,24,40,.35)] [animation-delay:200ms] max-[980px]:static max-[980px]:col-start-1 max-[980px]:row-auto max-[980px]:mt-9 max-[980px]:max-w-[560px]"
    >
      <h2 id="h-buy" className="sr-only">
        Matrícula
      </h2>
      <div className="flex flex-wrap items-baseline gap-2.5">
        <b className="whitespace-nowrap font-mono text-4xl font-medium tabular-nums leading-none tracking-[-.02em]">
          {formatPrice(p.price)}
        </b>
        {p.price !== null && p.price > 0 && (
          <span className="text-muted text-sm leading-normal">pago único</span>
        )}
      </div>

      {p.groups.length > 0 ? (
        <>
          <h2 className={sub}>Elige tu grupo</h2>
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="sr-only">Grupo</legend>
            {p.groups.map((g) => {
              const l = p.labels[g.id]!;
              const few = g.seatsLeft !== null && g.seatsLeft <= 5;
              return (
                <label
                  key={g.id}
                  aria-disabled={!g.open || undefined}
                  className="group/g border-line has-checked:border-ink has-checked:shadow-[0_0_0_1px_var(--color-ink)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-link relative grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] gap-3 rounded-2xl border p-3.5 transition-[border-color,box-shadow,background-color] duration-200 ease-out hover:border-[#a1a1a6] aria-disabled:cursor-not-allowed aria-disabled:opacity-55"
                >
                  <input
                    type="radio"
                    name="grupo"
                    value={g.id}
                    checked={p.selected?.id === g.id}
                    disabled={!g.open}
                    onChange={() => p.select(g.id)}
                    className="pointer-events-none absolute opacity-0"
                  />
                  <span
                    aria-hidden="true"
                    className="border-line group-has-checked/g:border-ink group-has-checked/g:bg-ink group-has-checked/g:after:scale-100 mt-px grid size-5 place-items-center rounded-full border-[1.5px] transition-colors duration-200 after:size-2 after:scale-0 after:rounded-full after:bg-white after:transition-transform after:duration-300 after:ease-out after:content-['']"
                  />
                  <span>
                    <b className="block text-[15px] font-medium">{g.name}</b>
                    <span className="text-ink-2 text-sm">{l.when}</span>
                    {(g.scheduleLabel || g.location) && (
                      <span className="text-muted block text-[13px]">
                        {[g.scheduleLabel, g.location].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                  <span
                    className={cx(
                      "absolute right-3.5 top-3.5 text-xs font-medium",
                      few && g.open ? "text-warn" : "text-muted",
                    )}
                  >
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
        <p className="text-muted mb-0 mt-[18px] text-[15px] leading-[1.45]">
          Empiezas cuando quieras: tu aula se abre apenas {p.orgShortName} confirma tu pago.
        </p>
      )}

      {p.included.length > 0 && (
        <ul className="border-line-2 text-ink-2 mb-0 mt-5 grid list-none gap-2.5 border-t px-0 pb-0 pt-4 text-sm leading-normal">
          {p.included.map((t) => (
            <li key={t} className="flex items-start gap-2.5">
              <Ico name="check" className="text-ok mt-0.5 size-4 flex-none" />
              {t}
            </li>
          ))}
        </ul>
      )}

      <button
        className={button({ size: "xl", className: "mt-5 w-full" })}
        type="button"
        onClick={p.onEnroll}
        disabled={p.closed}
      >
        {p.closed ? "Sin grupos abiertos" : "Matricularme"}
      </button>
      {p.closed && (
        <p className="text-muted mb-0 mt-3 text-center text-[13px]">
          Escribe a {p.orgShortName} para saber cuándo abre el próximo grupo.
        </p>
      )}
      {!p.closed && p.payMethods.length > 0 && p.price !== null && p.price > 0 && (
        <div className="text-muted mt-3 flex flex-wrap items-center justify-center gap-1.5 text-center text-[13px]">
          Pagas con{" "}
          {p.payMethods.map((m) => (
            <span
              key={m}
              className="bg-bg-2 text-ink-2 inline-flex h-[22px] items-center rounded-full px-2 text-xs font-medium"
            >
              {m}
            </span>
          ))}
        </div>
      )}
      {p.askHref && (
        <a
          className="mt-3.5 block text-center text-sm leading-normal no-underline"
          href={p.askHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Ico name="chat" className="mr-1 inline size-[15px] align-[-2px]" />
          ¿Dudas? Escribe a {p.orgShortName}
        </a>
      )}
    </aside>
  );
}

/** Barra fija en móvil: aparece al dejar atrás la caja de compra. */
function MobileBar({
  price,
  label,
  onEnroll,
}: {
  price: number | null;
  label: ReactNode;
  onEnroll: () => void;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const buy = document.getElementById("buy");
    if (!buy) return;
    const io = new IntersectionObserver(([e]) =>
      setShow(!e!.isIntersecting && e!.boundingClientRect.top < 0),
    );
    io.observe(buy);
    return () => io.disconnect();
  }, []);
  return (
    <div
      aria-hidden={!show}
      data-show={show || undefined}
      className="border-black/8 data-show:translate-y-0 fixed bottom-3 left-3 right-3 z-40 hidden translate-y-[120%] items-center gap-3 rounded-full border bg-white/90 py-2.5 pl-5 pr-2.5 shadow-[0_18px_40px_-18px_rgba(16,24,40,.45)] backdrop-blur-[20px] backdrop-saturate-[180%] transition-transform duration-[450ms] ease-out max-[980px]:flex"
    >
      <div className="min-w-0 flex-1">
        <b className="block font-mono text-[17px] font-medium leading-[normal]">
          {formatPrice(price)}
        </b>
        <small className="text-muted block truncate text-xs">{label}</small>
      </div>
      <button className={button()} type="button" onClick={onEnroll} tabIndex={show ? 0 : -1}>
        Matricularme
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Hoja de matrícula */

function EnrollSheet({
  sheet,
  course,
  org,
  selected,
  price,
  groupText,
  demoHint,
}: {
  sheet: React.RefObject<SheetHandle | null>;
  course: { id: string; title: string };
  org: { name: string; shortName: string; payment: Payment };
  selected: Group | null;
  price: number | null;
  groupText: (k: keyof GroupLabels, fallback?: string) => ReactNode;
  demoHint: boolean;
}) {
  const free = price === null || price <= 0;
  const reduce = useRef(false);
  const [step, setStep] = useState<Step>(1);
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const [docCE, setDocCE] = useState(false);
  const [dni, setDni] = useState("");
  const [look, setLook] = useState<Look>("idle");
  const [nom, setNom] = useState("");
  const [ape, setApe] = useState("");
  const [cel, setCel] = useState("");
  const [mail, setMail] = useState("");
  const [okData, setOkData] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [mark, setMark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [holdUntil, setHoldUntil] = useState<string | null>(null);

  const methods = methodsOf(org.payment);
  const [method, setMethod] = useState<Method>(methods[0]?.id ?? "TRANSFER");
  const rc = useReceipt(token, setError);

  const seq = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dniRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  /* Paso 1: validación */
  const celDigits = cel.replace(/\s/g, "");
  const manual = docCE || look === "not_found" || look === "unavailable" || look === "limited";
  const valid = {
    dni: docCE ? /^\d{9,12}$/.test(dni) : /^\d{8}$/.test(dni) && look !== "loading",
    nom: !manual || nom.trim().length > 1,
    ape: !manual || ape.trim().length > 1,
    cel: /^9\d{8}$/.test(celDigits),
    mail: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.trim()),
  };
  const ok1 = Object.values(valid).every(Boolean) && okData;
  const bad = (k: keyof typeof valid, v: string) =>
    !valid[k] && (mark || (touched.has(k) && v !== ""));
  const touch = (k: string) => setTouched((t) => (t.has(k) ? t : new Set(t).add(k)));

  const runLook = useCallback(async (v: string) => {
    const my = ++seq.current;
    setLook("loading");
    setNom("");
    setApe("");
    const { data } = await actions.lookupDni({ dni: v });
    if (my !== seq.current) return;
    if (data?.status === "found") {
      setNom(data.firstName);
      setApe(data.lastNames);
      setLook("found");
    } else {
      const s = data?.status ?? "unavailable";
      setLook(s === "invalid" ? "not_found" : s);
    }
  }, []);

  const resetLook = () => {
    seq.current++;
    setLook("idle");
    setNom("");
    setApe("");
  };

  const onDni = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, docCE ? 12 : 8);
    setDni(v);
    if (docCE) return;
    if (v.length === 8 && v !== dni) void runLook(v);
    else if (v.length < 8 && look !== "idle") resetLook();
  };

  const switchDoc = () => {
    setDocCE((c) => !c);
    setDni("");
    resetLook();
    setTouched((t) => {
      const n = new Set(t);
      n.delete("dni");
      return n;
    });
    requestAnimationFrame(() => dniRef.current?.focus());
  };

  /* Pasos */
  const go = (n: Step, d: 1 | -1) => {
    setDir(d);
    setStep(n);
    setError(null);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!dir) return;
    const t = setTimeout(
      () => {
        const el =
          step === 4 || step === "already"
            ? bodyRef.current?.querySelector<HTMLElement>("[data-done] h3")
            : bodyRef.current?.querySelector<HTMLElement>(
                `[data-step="${step}"] input:not([type=hidden])`,
              );
        el?.focus({ preventScroll: true });
      },
      reduce.current ? 0 : 80,
    );
    return () => clearTimeout(t);
  }, [step, dir]);

  const submit1 = async () => {
    if (!ok1) {
      setMark(true);
      requestAnimationFrame(() => {
        const el =
          [...(bodyRef.current?.querySelectorAll<HTMLInputElement>("[data-bad] input") ?? [])].find(
            (i) => i.offsetParent,
          ) ?? bodyRef.current?.querySelector<HTMLInputElement>("#ok-data");
        el?.focus();
      });
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: err } = await actions.createEnrollment({
      courseId: course.id,
      fullName: `${nom.trim()} ${ape.trim()}`.trim(),
      documentNumber: dni,
      documentType: docCE ? "CE" : "DNI",
      email: mail.trim(),
      phone: celDigits,
      acceptedTerms: true,
      groupId: selected?.id ?? null,
    });
    setBusy(false);
    if (err || !data) {
      setError(err?.message ?? "No pudimos reservar tu cupo. Intenta otra vez.");
      return;
    }
    setToken(data.accessToken);
    setHoldUntil(holdLabel(data.reservedUntilIso));
    if (data.status === "ACTIVE" || data.status === "COMPLETED") go("already", 1);
    else go(free ? 4 : 2, 1);
  };

  const submit3 = async () => {
    setBusy(true);
    const ok = await rc.submit(method, () =>
      bodyRef.current?.querySelector<HTMLInputElement>("#op")?.focus(),
    );
    setBusy(false);
    if (ok) go(4, 1);
  };

  const onNext = () => {
    if (busy) return;
    if (step === 1) void submit1();
    else if (step === 2) go(3, 1);
    else if (step === 3) void submit3();
  };

  const onOpen = () => {
    const finished = step === 4 || step === "already";
    if (finished) {
      setStep(1);
      setDir(0);
      setDni("");
      setDocCE(false);
      resetLook();
      setCel("");
      setMail("");
      setOkData(false);
      setTouched(new Set());
      setMark(false);
      rc.reset();
      setToken(null);
    }
    setError(null);
    setTimeout(
      () =>
        bodyRef.current
          ?.querySelector<HTMLInputElement>(`[data-step="${finished ? 1 : step}"] input`)
          ?.focus(),
      reduce.current ? 0 : 300,
    );
  };

  const n = typeof step === "number" ? step : 4;
  const stepCls = (s: Step) =>
    cx("px-6 pt-7 pb-6", step === s && dir ? (dir > 0 ? "animate-step-f" : "animate-step-b") : "");
  const progLabels = free ? ["Tus datos", "Listo"] : ["Tus datos", "Pago", "Comprobante"];
  const nextLabel = busy
    ? step === 3
      ? "Enviando…"
      : "Reservando tu cupo…"
    : step === 1
      ? free
        ? "Matricularme"
        : "Continuar al pago"
      : step === 2
        ? "Ya pagué"
        : "Enviar comprobante";
  const amount = formatPrice(price, true);
  const cols = free ? "grid-cols-2" : "grid-cols-3";

  return (
    <Sheet ref={sheet} labelledBy="sh-title" variant="enroll" onOpen={onOpen}>
      <div className="flex items-center gap-3 px-5 pb-3.5 pt-[18px]">
        <div className="min-w-0 flex-1">
          <b id="sh-title" className="block truncate text-[15px] font-medium">
            {course.title}
          </b>
          <small className="text-muted block text-[13px]">
            {groupText("short", org.shortName)}
          </small>
        </div>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => sheet.current?.close()}
          className="bg-bg-2 text-ink hover:bg-line-2 grid size-[34px] flex-none cursor-pointer place-items-center rounded-full border-0"
        >
          <Ico name="x" className="size-4" />
        </button>
      </div>
      <div aria-hidden="true" className={cx("grid gap-1.5 px-5", cols)}>
        {(free ? [1, 2] : [1, 2, 3]).map((i) => (
          <i
            key={i}
            data-on={i <= Math.min(n, 3) || n === 4 || undefined}
            className="bg-line-2 after:bg-ink data-on:after:scale-x-100 relative h-[3px] overflow-hidden rounded-[3px] after:absolute after:inset-0 after:origin-left after:scale-x-0 after:transition-transform after:duration-[520ms] after:ease-out after:content-['']"
          />
        ))}
      </div>
      <div aria-hidden="true" className={cx("text-muted grid gap-1.5 px-5 pt-2 text-xs", cols)}>
        {progLabels.map((l, i) => (
          <span
            key={l}
            className={i === Math.min(n, 3) - 1 && n < 4 ? "text-ink font-medium" : undefined}
          >
            {l}
          </span>
        ))}
      </div>

      <div ref={bodyRef} className="relative flex-1 overflow-y-auto overflow-x-hidden">
        {/* 1 · Datos */}
        <form
          className={stepCls(1)}
          data-step="1"
          hidden={step !== 1}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onNext();
          }}
        >
          <h3 className={h3}>Tus datos</h3>
          <p className={hint}>
            {docCE
              ? "Escribe tu nombre tal como figura en tu carné. Así aparecerá en tu certificado."
              : "Con tu DNI traemos tu nombre tal como figura en RENIEC. Así aparecerá en tu certificado."}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3.5 max-[560px]:grid-cols-1">
            <F bad={bad("dni", dni)} full>
              <label className={label} htmlFor="dni">
                {docCE ? "Carné de extranjería" : "DNI"}
              </label>
              <div className="relative">
                <input
                  id="dni"
                  ref={dniRef}
                  className={cx(field, "pr-11 font-mono tracking-[.04em]")}
                  inputMode="numeric"
                  maxLength={docCE ? 12 : 8}
                  autoComplete="off"
                  aria-describedby="dni-help"
                  required
                  value={dni}
                  onChange={(e) => onDni(e.target.value)}
                  onBlur={() => dni && touch("dni")}
                />
                <span
                  aria-hidden="true"
                  data-on={look === "loading" || look === "found" || undefined}
                  className="scale-60 data-on:scale-100 data-on:opacity-100 pointer-events-none absolute right-3.5 top-1/2 -mt-[9px] grid size-[18px] place-items-center opacity-0 transition-[opacity,scale] duration-200 ease-out"
                >
                  {look === "loading" && (
                    <span className="border-line border-t-ink size-4 animate-[spin_.7s_linear_infinite] rounded-full border-2" />
                  )}
                  {look === "found" && (
                    <span className="bg-ok grid size-[18px] place-items-center rounded-full">
                      <svg
                        viewBox="0 0 24 24"
                        className="stroke-3 size-[11px] fill-none stroke-white [stroke-linecap:round] [stroke-linejoin:round]"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    </span>
                  )}
                </span>
              </div>
              <span className={err}>
                {docCE ? "Revisa el número de tu carné." : "El DNI tiene 8 números."}
              </span>
              <span className="text-muted group-data-bad/f:hidden text-[13px]" id="dni-help">
                {docCE ? "Entre 9 y 12 números. " : "Escribe tus 8 números. "}
                <button className={lnk} type="button" onClick={switchDoc}>
                  {docCE ? "Usar DNI" : "No tengo DNI"}
                </button>
              </span>
            </F>

            {look === "found" && (
              <div
                aria-live="polite"
                className="animate-up bg-ok-bg col-span-full grid gap-1 rounded-2xl border border-[#cfe8d5] px-[18px] py-4"
              >
                <span className="text-ok text-xs font-medium tracking-[.01em]">
                  Nombre en tu certificado
                </span>
                <b className="text-ink text-[22px] font-medium leading-[1.2] tracking-[-.025em]">{`${nom} ${ape}`}</b>
                <span className="text-ink-2 flex flex-wrap items-center gap-1.5 text-[13px]">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="stroke-ok size-3.5 fill-none stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                  Según RENIEC ·{" "}
                  <button
                    className={lnk}
                    type="button"
                    onClick={() => {
                      resetLook();
                      setDni("");
                      dniRef.current?.focus();
                    }}
                  >
                    No soy yo
                  </button>
                </span>
              </div>
            )}
            {NOTE[look] && !docCE && (
              <div
                role="status"
                className="animate-up bg-warn-bg text-warn col-span-full grid grid-cols-[18px_minmax(0,1fr)] gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-[1.4]"
              >
                <Ico name="info" className="mt-px size-[18px] stroke-2" />
                <span>{NOTE[look]}</span>
              </div>
            )}

            {manual && (
              <>
                <F bad={bad("nom", nom)}>
                  <label className={label} htmlFor="nom">
                    Nombres
                  </label>
                  <input
                    id="nom"
                    className={field}
                    autoComplete="given-name"
                    required
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    onBlur={() => nom && touch("nom")}
                  />
                  <span className={err}>Escribe tus nombres.</span>
                </F>
                <F bad={bad("ape", ape)}>
                  <label className={label} htmlFor="ape">
                    Apellidos
                  </label>
                  <input
                    id="ape"
                    className={field}
                    autoComplete="family-name"
                    required
                    value={ape}
                    onChange={(e) => setApe(e.target.value)}
                    onBlur={() => ape && touch("ape")}
                  />
                  <span className={err}>Escribe tus apellidos.</span>
                </F>
              </>
            )}

            <F bad={bad("cel", cel)}>
              <label className={label} htmlFor="cel">
                Celular (WhatsApp)
              </label>
              <input
                id="cel"
                className={cx(field, "font-mono tracking-[.04em]")}
                inputMode="tel"
                maxLength={11}
                autoComplete="tel-national"
                placeholder="9XX XXX XXX"
                required
                value={cel}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, "").slice(0, 9);
                  setCel(
                    d.replace(/(\d{3})(\d{0,3})(\d{0,3})/, (_m, a, b, c) =>
                      [a, b, c].filter(Boolean).join(" "),
                    ),
                  );
                }}
                onBlur={() => cel && touch("cel")}
              />
              <span className={err}>9 números, empieza con 9.</span>
            </F>
            <F bad={bad("mail", mail)}>
              <label className={label} htmlFor="mail">
                Correo
              </label>
              <input
                id="mail"
                type="email"
                className={field}
                autoComplete="email"
                required
                value={mail}
                onChange={(e) => setMail(e.target.value)}
                onBlur={() => mail && touch("mail")}
              />
              <span className={err}>Revisa tu correo.</span>
            </F>
            {demoHint && !docCE && (
              <p className="col-span-full m-0 text-xs leading-normal text-[#8e8e93]">
                Consulta a RENIEC simulada en este entorno · prueba{" "}
                <span className="text-ink-2 font-mono">45874521</span> (responde),{" "}
                <span className="text-ink-2 font-mono">11111111</span> (no responde) u otro número
                (no encontrado).
              </p>
            )}
          </div>
          <label className="text-ink-2 mt-[18px] grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              id="ok-data"
              checked={okData}
              onChange={(e) => setOkData(e.target.checked)}
              className="accent-ink mt-px size-[18px]"
            />
            <span>
              Acepto que {org.name} y Avala usen mis datos para mi matrícula y mi certificado.{" "}
              <a href="/privacidad" target="_blank" rel="noopener">
                Política de privacidad
              </a>
            </span>
          </label>
          {mark && !okData && (
            <p className="text-risk mb-0 mt-2.5 text-sm">Marca la casilla para continuar.</p>
          )}
          <div
            aria-live="polite"
            className="bg-bg-2 [&_span]:text-muted mt-6 grid gap-1.5 rounded-2xl p-4 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_b]:text-right [&_b]:font-medium"
          >
            {selected && (
              <>
                <div>
                  <span>Grupo</span>
                  <b>{groupText("name")}</b>
                </div>
                <div>
                  <span>Fechas</span>
                  <b>{groupText("when")}</b>
                </div>
              </>
            )}
            <div>
              <span>Total</span>
              <b className="font-mono tabular-nums">{amount}</b>
            </div>
          </div>
          <button type="submit" hidden />
        </form>

        {/* 2 · Pago */}
        {!free && (
          <div className={stepCls(2)} data-step="2" hidden={step !== 2}>
            <h3 className={h3}>Paga y guarda tu comprobante</h3>
            {holdUntil && (
              <div className="bg-warn-bg text-warn mt-5 flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm">
                <Ico name="clock" className="size-5 flex-none" />
                <span>
                  Tu cupo está reservado hasta el <b className="font-medium">{holdUntil}</b>.
                </span>
              </div>
            )}
            <div className="border-line-2 mt-[22px] flex items-baseline justify-between border-b pb-[18px]">
              <span className="text-muted text-sm">Monto exacto</span>
              <b className="font-mono text-[30px] font-medium tabular-nums leading-[normal]">
                {amount}
              </b>
            </div>
            <PayMethods
              pay={org.payment}
              method={method}
              onMethod={setMethod}
              orgShortName={org.shortName}
              active={step === 2}
            />
          </div>
        )}

        {/* 3 · Comprobante */}
        {!free && (
          <form
            className={stepCls(3)}
            data-step="3"
            hidden={step !== 3}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onNext();
            }}
          >
            <h3 className={h3}>Envía tu comprobante</h3>
            <p className={hint}>
              Con el número de operación o una captura basta. {org.shortName} lo compara con su
              cuenta.
            </p>
            <ReceiptFields r={rc} />
            <button type="submit" hidden />
          </form>
        )}

        {/* 4 · Listo */}
        {(step === 4 || step === "already") && (
          <div data-done className="px-6 pb-6 pt-12 text-center">
            <div
              aria-hidden="true"
              className="animate-seal bg-ok mx-auto grid size-[72px] place-items-center rounded-full"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[34px] fill-none stroke-white stroke-[2.6] [stroke-linecap:round] [stroke-linejoin:round]"
              >
                <path
                  pathLength={40}
                  d="m5 12.5 4.5 4.5L19 7.5"
                  className="animate-stroke [stroke-dasharray:40]"
                />
              </svg>
            </div>
            <h3 tabIndex={-1} className={cx(h3, "animate-up mt-[22px] [animation-delay:150ms]")}>
              {step === "already"
                ? "Ya estás matriculado en este curso."
                : free
                  ? "Recibimos tu matrícula."
                  : "Recibimos tu comprobante."}
            </h3>
            <p className={cx(hint, "animate-up mx-auto max-w-[34ch] [animation-delay:210ms]")}>
              {step === "already"
                ? "Entra a tu aula con el correo con el que te matriculaste."
                : free
                  ? `${org.shortName} confirma tu matrícula y te avisamos por correo apenas se habilite tu aula.`
                  : `${org.shortName} lo revisa y confirma tu pago. Te avisamos por correo apenas se habilite tu aula.`}
            </p>
            {step === "already" ? (
              <p className="mt-6">
                <a className={button()} href={`${import.meta.env.PUBLIC_APP_URL}/ingresar`}>
                  Ingresar al aula
                </a>
              </p>
            ) : (
              <>
                <ol className="mb-0 mt-8 grid list-none p-0 text-left">
                  <Track i={0} state="ok" title="Cupo reservado">
                    {groupText("name", course.title)}
                  </Track>
                  {!free && (
                    <Track i={1} state="ok" title="Comprobante enviado">
                      Hoy
                    </Track>
                  )}
                  <Track
                    i={free ? 1 : 2}
                    state="now"
                    n={free ? 2 : 3}
                    title={free ? "Confirmación de tu matrícula" : "Confirmación del pago"}
                  >
                    {free
                      ? `${org.shortName} revisa tu solicitud.`
                      : "Si algo no cuadra, te pedimos otro comprobante sin perder tu cupo."}
                  </Track>
                  <Track i={free ? 2 : 3} n={free ? 3 : 4} title="Acceso a tu aula" last>
                    {selected ? (
                      <>
                        Empiezas el{" "}
                        <b className="text-ink inline font-medium">{groupText("start")}</b>
                      </>
                    ) : (
                      "Apenas se confirme, a tu ritmo."
                    )}
                  </Track>
                </ol>
                {token && (
                  <p className={cx(hint, "mt-2")}>
                    <a href={`/m/${token}`}>Ver el estado de mi matrícula</a>
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-risk mx-6 mb-6 mt-0 text-sm">
            {error}
          </p>
        )}
      </div>

      {(step === 1 || step === 2 || step === 3) && (
        <div className="border-line-2 flex gap-2.5 border-t bg-white px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
          {step !== 1 && (
            <button
              className={button({ variant: "ghost" })}
              type="button"
              onClick={() => go((step - 1) as Step, -1)}
              disabled={busy}
            >
              Atrás
            </button>
          )}
          <button
            className={button({ className: "flex-1 aria-disabled:opacity-40" })}
            type="button"
            onClick={onNext}
            aria-disabled={
              (step === 1 && !ok1) || busy || (step === 3 && !!rc.file && !rc.file.url) || undefined
            }
          >
            {nextLabel}
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Campo del formulario: `bad` pinta el borde rojo y muestra el mensaje de error. */
function F({ bad, full, children }: { bad: boolean; full?: boolean; children: ReactNode }) {
  return (
    <div
      data-bad={bad || undefined}
      className={cx("group/f grid min-w-0 gap-1.5", full && "col-span-full")}
    >
      {children}
    </div>
  );
}

function Track({
  i,
  state,
  n,
  title,
  last,
  children,
}: {
  i: number;
  state?: "ok" | "now";
  n?: number;
  title: string;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      style={{ "--d": `${300 + i * 60}ms` }}
      className={cx(
        "animate-up relative grid grid-cols-[28px_minmax(0,1fr)] gap-3.5 pb-5 [animation-delay:var(--d)]",
        !last &&
          "before:bg-line before:absolute before:bottom-0 before:left-[13.5px] before:top-7 before:w-px before:content-['']",
      )}
    >
      <span
        className={cx(
          "grid size-7 place-items-center rounded-full font-mono text-xs font-medium",
          state === "ok" && "bg-ok text-white",
          state === "now" && "border-warn text-warn border-2 bg-white",
          !state && "bg-bg-2 text-muted",
        )}
      >
        {state === "ok" ? <Ico name="check" className="size-3.5 stroke-[2.6]" /> : n}
      </span>
      <div>
        <b className="block text-[15px] font-medium">{title}</b>
        <span className="text-muted text-sm">{children}</span>
      </div>
    </li>
  );
}
