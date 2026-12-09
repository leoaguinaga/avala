/**
 * Matrícula en la página de curso: caja de compra, barra fija en móvil y hoja de matrícula.
 * Fase 6 · cuenta primero (docs/propuestas/cuenta.html): sin sesión, «Matricularme» lleva a Ingresar
 * y vuelve aquí; con sesión, la hoja abre directo en el pago (Pago → Comprobante → Listo) a nombre
 * de la cuenta. Habla con el Back-Office solo a través de Astro Actions y /api/me.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { actions } from "astro:actions";
import { cx } from "class-variance-authority";
import type { CoursePageResponse, MeUser } from "@avala/contracts";
import { appHref } from "../../lib/links";
import { formatPrice } from "../../lib/catalog";
import { holdLabel } from "../../lib/dates";
import { button } from "../../lib/ui";
import { Sheet, type SheetHandle } from "../catalog/Sheet";
import { InlineBone } from "../skeleton/bones";
import {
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
/** «loading»: reservando el cupo; 1 Pago (o confirmar si es gratis); 2 Comprobante; 4 Listo. */
type Step = "loading" | "error" | 1 | 2 | 4 | "already";
type Me = MeUser | null | undefined;

/** Parámetro con el que volvemos de Ingresar: `?matricula=<grupo>` (o `1` sin grupos). */
const RETURN_PARAM = "matricula";

async function fetchMe(): Promise<MeUser | null> {
  try {
    const r = await fetch("/api/me", { credentials: "same-origin" });
    return r.ok ? ((await r.json()) as { user: MeUser | null }).user : null;
  } catch {
    return null;
  }
}

/** Ingresar en el Back-Office, con la vuelta a este curso y al grupo elegido. */
function loginHref(groupId: string | null) {
  const back = new URL(location.pathname, location.origin);
  back.searchParams.set(RETURN_PARAM, groupId ?? "1");
  return appHref(`/ingresar?from=${encodeURIComponent(back.toString())}`);
}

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

  const [me, setMe] = useState<Me>(undefined);
  const [going, setGoing] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchMe().then((u) => {
      if (!alive) return;
      setMe(u);
      // De vuelta de Ingresar / Regístrate: reabre la hoja en el pago del grupo elegido.
      const url = new URL(location.href);
      const back = url.searchParams.get(RETURN_PARAM);
      if (back === null) return;
      url.searchParams.delete(RETURN_PARAM);
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      if (!u) return;
      const g = groups.find((x) => x.id === back && x.open);
      if (g) setSelectedId(g.id);
      if (!closed) requestAnimationFrame(() => sheet.current?.open());
    });
    return () => {
      alive = false;
    };
  }, []);

  /** Con sesión, abre la hoja; sin sesión, a Ingresar (y de vuelta aquí). */
  const onEnroll = async () => {
    const who = me === undefined ? await fetchMe() : me;
    if (me === undefined) setMe(who);
    if (who) return sheet.current?.open();
    setGoing(true);
    location.assign(loginHref(selectedId));
  };

  return (
    <>
      <BuyBox
        {...{ groups, labels, selected, select, price, closed, included, payMethods, askHref }}
        orgShortName={org.shortName}
        onEnroll={onEnroll}
        going={going}
        me={me}
      />
      {!closed && <MobileBar price={price} label={groupText("short")} onEnroll={onEnroll} />}
      <EnrollSheet
        sheet={sheet}
        course={course}
        org={org}
        selected={selected}
        price={price}
        groupText={groupText}
        me={me ?? null}
        onNotMe={async () => {
          await fetch("/api/salir", { method: "POST", redirect: "manual" }).catch(() => {});
          location.assign(loginHref(selectedId));
        }}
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
  going: boolean;
  me: Me;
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
        disabled={p.closed || p.going}
        aria-busy={p.going || undefined}
      >
        {p.closed ? "Sin grupos abiertos" : "Matricularme"}
      </button>
      {!p.closed && p.me !== undefined && (
        <p className="text-muted mb-0 mt-3 text-center text-[13px] leading-normal">
          {p.me ? (
            <>
              Te matriculas como <b className="text-ink-2 font-medium">{p.me.fullName}</b>
            </>
          ) : (
            "Ingresa o crea tu cuenta para matricularte. Es gratis."
          )}
        </p>
      )}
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

/**
 * Caja de compra en hueso (fallback de la server island del curso): mismo árbol que BuyBox con
 * un grupo abierto, tres «incluye» y tres medios de pago, que es lo típico.
 */
export function BuyBoxSkeleton() {
  const sub = "mt-[22px] mb-2.5 text-sm font-medium text-muted";
  return (
    <aside
      aria-hidden="true"
      className="border-line-2 sticky top-[88px] col-start-2 row-span-2 row-start-1 mt-6 self-start rounded-[28px] border bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04),0_30px_60px_-36px_rgba(16,24,40,.35)] max-[980px]:static max-[980px]:col-start-1 max-[980px]:row-auto max-[980px]:mt-9 max-[980px]:max-w-[560px]"
    >
      <div className="flex flex-wrap items-baseline gap-2.5">
        <b className="whitespace-nowrap font-mono text-4xl font-medium leading-none tracking-[-.02em]">
          <InlineBone w="3.4em" />
        </b>
        <span className="text-muted text-sm leading-normal">pago único</span>
      </div>
      <h2 className={sub}>Elige tu grupo</h2>
      <div className="grid gap-2">
        {[0].map((i) => (
          <div
            key={i}
            className={cx(
              "border-line relative grid grid-cols-[20px_minmax(0,1fr)] gap-3 rounded-2xl border p-3.5",
              i === 0 && "border-ink shadow-[0_0_0_1px_var(--color-ink)]",
            )}
          >
            <span className="border-line mt-px grid size-5 rounded-full border-[1.5px]" />
            <span>
              <b className="block text-[15px] font-medium">
                <InlineBone w="7em" />
              </b>
              <span className="text-sm">
                <InlineBone w="8em" />
              </span>
              <span className="block text-[13px]">
                <InlineBone w="11em" />
              </span>
            </span>
            <span className="absolute right-3.5 top-3.5 text-xs font-medium">
              <InlineBone w="4.5em" />
            </span>
          </div>
        ))}
      </div>
      <ul className="border-line-2 mb-0 mt-5 grid list-none gap-2.5 border-t px-0 pb-0 pt-4 text-sm leading-normal">
        {["9em", "16em", "15em"].map((w) => (
          <li key={w} className="flex items-start gap-2.5">
            <Ico name="check" className="text-ok mt-0.5 size-4 flex-none" />
            <span>
              <InlineBone w={w} />
            </span>
          </li>
        ))}
      </ul>
      <button className={button({ size: "xl", className: "mt-5 w-full" })} type="button" disabled>
        Matricularme
      </button>
      <div className="text-muted mt-3 flex flex-wrap items-center justify-center gap-1.5 text-center text-[13px]">
        Pagas con{" "}
        {["2.6em", "2.4em", "6.6em"].map((w) => (
          <span
            key={w}
            className="bg-bg-2 inline-flex h-[22px] items-center rounded-full px-2 text-xs font-medium"
          >
            <InlineBone w={w} />
          </span>
        ))}
      </div>
      <span className="mt-3.5 block text-center text-sm leading-normal">
        <InlineBone w="14em" />
      </span>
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
  me,
  onNotMe,
}: {
  sheet: React.RefObject<SheetHandle | null>;
  course: { id: string; title: string };
  org: { name: string; shortName: string; payment: Payment };
  selected: Group | null;
  price: number | null;
  groupText: (k: keyof GroupLabels, fallback?: string) => ReactNode;
  me: MeUser | null;
  onNotMe: () => void;
}) {
  const free = price === null || price <= 0;
  const reduce = useRef(false);
  const [step, setStep] = useState<Step>("loading");
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [holdUntil, setHoldUntil] = useState<string | null>(null);
  /** Grupo con el que se reservó: si cambia, se vuelve a reservar. */
  const reservedFor = useRef<string | null | undefined>(undefined);

  const methods = methodsOf(org.payment);
  const [method, setMethod] = useState<Method>(methods[0]?.id ?? "TRANSFER");
  const rc = useReceipt(token, setError);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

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
            : bodyRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] input`);
        el?.focus({ preventScroll: true });
      },
      reduce.current ? 0 : 80,
    );
    return () => clearTimeout(t);
  }, [step, dir]);

  /** Reserva el cupo a nombre de la cuenta. En un curso gratis, eso ya es la matrícula. */
  const reserve = async () => {
    setStep("loading");
    setError(null);
    const groupId = selected?.id ?? null;
    const { data, error: err } = await actions.enroll({ courseId: course.id, groupId });
    if (err || !data) {
      setError(err?.message ?? "No pudimos reservar tu cupo. Intenta otra vez.");
      setStep("error");
      return;
    }
    reservedFor.current = groupId;
    setToken(data.accessToken);
    setHoldUntil(holdLabel(data.reservedUntilIso));
    if (data.status === "ACTIVE" || data.status === "COMPLETED") go("already", 1);
    else if (free) go(4, 1);
    else go(1, 1);
  };

  const onOpen = () => {
    const finished = step === 4 || step === "already";
    const sameGroup = reservedFor.current === (selected?.id ?? null);
    if (finished || !sameGroup || step === "error" || !token) {
      rc.reset();
      setDir(0);
      void reserve();
    }
  };

  const submitReceipt = async () => {
    setBusy(true);
    const ok = await rc.submit(method, () =>
      bodyRef.current?.querySelector<HTMLInputElement>("#op")?.focus(),
    );
    setBusy(false);
    if (ok) go(4, 1);
  };

  const onNext = () => {
    if (busy) return;
    if (step === 1) go(2, 1);
    else if (step === 2) void submitReceipt();
    else if (step === "error") void reserve();
  };

  const stepCls = (s: Step) =>
    cx("px-6 pt-7 pb-6", step === s && dir ? (dir > 0 ? "animate-step-f" : "animate-step-b") : "");
  const amount = formatPrice(price, true);
  const showProgress = !free && (step === 1 || step === 2 || step === 4);
  const n = step === 4 ? 3 : step === 2 ? 2 : 1;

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
      {showProgress && (
        <>
          <div aria-hidden="true" className="grid grid-cols-2 gap-1.5 px-5">
            {[1, 2].map((i) => (
              <i
                key={i}
                data-on={i <= n || undefined}
                className="bg-line-2 after:bg-ink data-on:after:scale-x-100 relative h-[3px] overflow-hidden rounded-[3px] after:absolute after:inset-0 after:origin-left after:scale-x-0 after:transition-transform after:duration-[520ms] after:ease-out after:content-['']"
              />
            ))}
          </div>
          <div aria-hidden="true" className="text-muted grid grid-cols-2 gap-1.5 px-5 pt-2 text-xs">
            {["Pago", "Comprobante"].map((l, i) => (
              <span key={l} className={i === n - 1 && n < 3 ? "text-ink font-medium" : undefined}>
                {l}
              </span>
            ))}
          </div>
        </>
      )}

      <div ref={bodyRef} className="relative flex-1 overflow-y-auto overflow-x-hidden">
        {step === "loading" && (
          <div role="status" className="grid place-items-center gap-3 px-6 py-16 text-center">
            <span className="border-line border-t-ink size-6 animate-[spin_.7s_linear_infinite] rounded-full border-2" />
            <span className="text-muted text-sm">
              {free ? "Registrando tu matrícula…" : "Reservando tu cupo…"}
            </span>
          </div>
        )}

        {/* 1 · Pago */}
        {!free && (
          <div className={stepCls(1)} data-step="1" hidden={step !== 1}>
            {me && <WhoBar me={me} onNotMe={onNotMe} />}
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
              active={step === 1}
            />
            <p className="text-muted mb-0 mt-5 text-[13px] leading-normal">
              {org.name} recibe tu nombre, documento y correo para tu matrícula y tu certificado.{" "}
              <a href="/privacidad" target="_blank" rel="noopener">
                Privacidad
              </a>
            </p>
          </div>
        )}

        {/* 2 · Comprobante */}
        {!free && (
          <form
            className={stepCls(2)}
            data-step="2"
            hidden={step !== 2}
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

        {/* Listo */}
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
                ? "Lo encuentras en tu aula y en Mi perfil."
                : free
                  ? `${org.shortName} confirma tu matrícula y te avisamos por correo apenas se habilite tu aula.`
                  : `${org.shortName} lo revisa y confirma tu pago. Lo sigues en Mi perfil → Mis cursos.`}
            </p>
            {step === "already" ? (
              <p className="mt-6">
                <a className={button()} href={appHref("/aula")}>
                  Ir a mi aula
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
                <p className="mt-2">
                  <a className={button({ className: "w-full" })} href="/mi-perfil">
                    Ir a Mi perfil
                  </a>
                </p>
              </>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-risk mx-6 my-6 text-sm">
            {error}
          </p>
        )}
      </div>

      {(step === 1 || step === 2 || step === "error") && (
        <div className="border-line-2 flex gap-2.5 border-t bg-white px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
          {step === 2 && (
            <button
              className={button({ variant: "ghost" })}
              type="button"
              onClick={() => go(1, -1)}
              disabled={busy}
            >
              Atrás
            </button>
          )}
          <button
            className={button({ className: "flex-1 aria-disabled:opacity-40" })}
            type="button"
            onClick={onNext}
            aria-disabled={busy || (step === 2 && !!rc.file && !rc.file.key) || undefined}
          >
            {step === "error"
              ? "Intentar otra vez"
              : step === 1
                ? "Ya pagué"
                : busy
                  ? "Enviando…"
                  : "Enviar comprobante"}
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** «Te matriculas como Rosa Quispe Huamán · DNI •••• 4521 · No soy yo». */
function WhoBar({ me, onNotMe }: { me: MeUser; onNotMe: () => void }) {
  return (
    <div className="bg-bg-2 mb-6 grid grid-cols-[36px_minmax(0,1fr)] items-center gap-3 rounded-2xl px-3.5 py-3 text-sm">
      <span
        aria-hidden="true"
        className="bg-ink grid size-9 place-items-center rounded-full text-xs font-semibold text-white"
      >
        {me.initials}
      </span>
      <span className="min-w-0">
        <span className="text-muted block text-xs">Te matriculas como</span>
        <b className="block truncate font-medium">{me.fullName}</b>
        <span className="text-muted text-[13px]">
          {me.documentMasked ? `${me.documentMasked} · ` : ""}
          <button className={lnk} type="button" onClick={onNotMe}>
            No soy yo
          </button>
        </span>
      </span>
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
