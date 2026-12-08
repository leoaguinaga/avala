/**
 * Formulario «Pedir una demo» de /para-organizaciones. Valida en el navegador y envía con la
 * Astro Action requestDemo; el campo «website» es una trampa para bots.
 */
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { actions } from "astro:actions";
import { cx } from "class-variance-authority";
import type { DemoRequestBody } from "@avala/contracts";
import { button } from "../../lib/ui";

type Field = "name" | "org" | "kind" | "cel" | "mail";
type Kind = DemoRequestBody["kind"];
type Size = DemoRequestBody["size"];
type Interest = DemoRequestBody["interests"][number];

const KINDS: [Kind, string][] = [
  ["ins", "Instructor independiente"],
  ["cer", "Certificadora"],
  ["ist", "Instituto o academia"],
];
const SIZES: Size[] = ["De 1 a 3", "De 4 a 10", "Más de 10"];
const INTERESTS: [Interest, string][] = [
  ["pagos", "Pagos"],
  ["aula", "Aula"],
  ["notas", "Notas"],
  ["cert", "Certificados"],
];
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236e6e73' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;

const fmtCel = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 9)
    .replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (_m, a: string, b: string, c: string) =>
      [a, b, c].filter(Boolean).join(" "),
    );

const inp =
  "h-12 w-full rounded-xl border border-line bg-white px-3.5 text-base text-ink transition-[border-color,box-shadow] duration-200 outline-none focus:border-ink focus:shadow-[0_0_0_4px_rgba(29,29,31,.08)] group-data-bad/f:border-risk";
const lbl = "p-0 text-sm font-medium text-ink";
const err = "hidden text-[13px] text-risk group-data-bad/f:block";
const pickSpan =
  "inline-flex h-[38px] items-center rounded-full border border-line px-[15px] text-sm text-ink-2 transition-colors duration-200 group-hover/p:border-ink-2 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link";

function F({
  bad,
  full,
  name,
  as = "div",
  children,
}: {
  bad?: boolean;
  full?: boolean;
  name?: Field;
  as?: "div" | "fieldset";
  children: ReactNode;
}) {
  const Tag = as;
  return (
    <Tag
      data-f={name}
      data-bad={bad || undefined}
      className={cx(
        "group/f m-0 flex min-w-0 flex-col gap-[7px] border-0 p-0",
        full && "col-span-full",
      )}
    >
      {children}
    </Tag>
  );
}

function Pick({
  type,
  name,
  checked,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="group/p relative cursor-pointer">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer pointer-events-none absolute opacity-0"
      />
      <span className={pickSpan}>{children}</span>
    </label>
  );
}

export default function DemoForm() {
  const [v, setV] = useState({ name: "", org: "", cel: "", mail: "", website: "" });
  const [kind, setKind] = useState<Kind | "">("");
  const [size, setSize] = useState<Size>("De 1 a 3");
  const [interests, setInterests] = useState<Interest[]>([]);
  const [bad, setBad] = useState<Set<Field>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);

  const rules: Record<Field, () => boolean> = {
    name: () => v.name.trim().length > 1,
    org: () => v.org.trim().length > 1,
    kind: () => !!kind,
    cel: () => /^9\d{8}$/.test(v.cel.replace(/\D/g, "")),
    mail: () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.mail.trim()),
  };
  const ok = (k: Field) =>
    setBad((b) => {
      if (!b.has(k)) return b;
      const n = new Set(b);
      n.delete(k);
      return n;
    });
  const set = (k: keyof typeof v, f?: Field) => (e: ChangeEvent<HTMLInputElement>) => {
    const val = k === "cel" ? fmtCel(e.target.value) : e.target.value;
    setV((s) => ({ ...s, [k]: val }));
    if (f && bad.has(f)) {
      const next = { ...v, [k]: val };
      const pass =
        f === "cel"
          ? /^9\d{8}$/.test(next.cel.replace(/\D/g, ""))
          : f === "mail"
            ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next.mail.trim())
            : next[k].trim().length > 1;
      if (pass) ok(f);
    }
  };

  const submit = async () => {
    setError(null);
    const failed = (Object.keys(rules) as Field[]).filter((k) => !rules[k]());
    setBad(new Set(failed));
    if (failed.length) {
      formRef.current?.querySelector<HTMLInputElement>(`[data-f="${failed[0]}"] input`)?.focus();
      return;
    }
    setBusy(true);
    const { error: e } = await actions.requestDemo({
      name: v.name,
      organization: v.org,
      kind: kind as Kind,
      phone: v.cel,
      email: v.mail,
      size,
      interests,
      website: v.website || undefined,
    });
    setBusy(false);
    if (e) return setError(e.message || "No pudimos enviar tu solicitud. Intenta otra vez.");
    setSent(v.name.trim().split(/\s+/)[0] ?? "");
    requestAnimationFrame(() => againRef.current?.focus({ preventScroll: true }));
  };

  return (
    <div className="border-line-2 relative rounded-[28px] border bg-white p-[clamp(24px,3.4vw,40px)] shadow-[0_1px_2px_rgba(16,24,40,.04),0_30px_60px_-40px_rgba(16,24,40,.35)]">
      {sent === null ? (
        <form
          ref={formRef}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-[18px] leading-normal max-[620px]:grid-cols-1">
            <F name="name" bad={bad.has("name")}>
              <label className={lbl} htmlFor="d-name">
                Tu nombre
              </label>
              <input
                className={inp}
                id="d-name"
                autoComplete="name"
                placeholder="Nombre y apellido"
                value={v.name}
                onChange={set("name", "name")}
              />
              <span className={err}>Escribe tu nombre.</span>
            </F>
            <F name="org" bad={bad.has("org")}>
              <label className={lbl} htmlFor="d-org">
                Organización
              </label>
              <input
                className={inp}
                id="d-org"
                autoComplete="organization"
                placeholder="Nombre de tu organización"
                value={v.org}
                onChange={set("org", "org")}
              />
              <span className={err}>Escribe el nombre de tu organización.</span>
            </F>
            <F as="fieldset" name="kind" full bad={bad.has("kind")}>
              <legend className={cx(lbl, "float-left mb-[7px] w-full")}>
                ¿Qué describe mejor tu caso?
              </legend>
              <div className="clear-both flex flex-wrap gap-2">
                {KINDS.map(([val, label]) => (
                  <Pick
                    key={val}
                    type="radio"
                    name="kind"
                    checked={kind === val}
                    onChange={() => {
                      setKind(val);
                      ok("kind");
                    }}
                  >
                    {label}
                  </Pick>
                ))}
              </div>
              <span className={err}>Elige una opción.</span>
            </F>
            <F name="cel" bad={bad.has("cel")}>
              <label className={lbl} htmlFor="d-cel">
                Celular (WhatsApp)
              </label>
              <input
                className={cx(inp, "tabular-nums")}
                id="d-cel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="9XX XXX XXX"
                value={v.cel}
                onChange={set("cel", "cel")}
              />
              <span className={err}>Son 9 dígitos y empieza con 9.</span>
            </F>
            <F name="mail" bad={bad.has("mail")}>
              <label className={lbl} htmlFor="d-mail">
                Correo
              </label>
              <input
                className={inp}
                id="d-mail"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={v.mail}
                onChange={set("mail", "mail")}
              />
              <span className={err}>Revisa tu correo.</span>
            </F>
            <F full>
              <label className={lbl} htmlFor="d-size">
                ¿Cuántos cursos dictas?
              </label>
              <select
                id="d-size"
                value={size}
                onChange={(e) => setSize(e.target.value as Size)}
                style={{ "--chev": CHEVRON }}
                className={cx(
                  inp,
                  "bg-(image:--chev) appearance-none bg-[position:right_14px_center] bg-no-repeat pr-9",
                )}
              >
                {SIZES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </F>
            <F as="fieldset" full>
              <legend className={cx(lbl, "float-left mb-[7px] w-full")}>
                ¿Qué quieres ordenar primero?{" "}
                <span className="text-muted text-[13px] font-normal">Opcional</span>
              </legend>
              <div className="clear-both flex flex-wrap gap-2">
                {INTERESTS.map(([val, label]) => (
                  <Pick
                    key={val}
                    type="checkbox"
                    name="interests"
                    checked={interests.includes(val)}
                    onChange={(on) =>
                      setInterests((s) => (on ? [...s, val] : s.filter((x) => x !== val)))
                    }
                  >
                    {label}
                  </Pick>
                ))}
              </div>
            </F>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={v.website}
              onChange={set("website")}
              className="absolute -left-[9999px] size-px"
            />
          </div>
          <div className="mt-[26px] flex flex-wrap items-center justify-between gap-4">
            <small
              role={error ? "alert" : undefined}
              className={cx(
                "max-w-[34ch] text-[13px] leading-normal",
                error ? "text-risk" : "text-muted",
              )}
            >
              {error ?? (
                <>
                  Te escribimos por WhatsApp para coordinar el horario. Usamos tus datos solo para
                  esta demo (<a href="/privacidad">privacidad</a>).
                </>
              )}
            </small>
            <button
              className={cx(button(), "min-w-[180px] max-[620px]:w-full")}
              type="submit"
              disabled={busy}
            >
              {busy && (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                />
              )}
              {busy ? "Enviando" : "Pedir una demo"}
            </button>
          </div>
        </form>
      ) : (
        <div role="status" aria-live="polite" className="animate-up px-2 py-10 text-center">
          <div
            aria-hidden="true"
            className="animate-seal bg-ok mx-auto grid size-16 place-items-center rounded-full"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-[30px] fill-none stroke-white stroke-[2.6] [stroke-linecap:round] [stroke-linejoin:round]"
            >
              <path
                pathLength={40}
                d="m5 12 5 5 9-10"
                className="animate-stroke [stroke-dasharray:40]"
              />
            </svg>
          </div>
          <h3 className="mb-0 mt-[22px] text-[26px] font-medium tracking-[-.025em]">
            {sent ? `Listo, ${sent}.` : "Listo."}
          </h3>
          <p className="text-muted mx-auto mb-0 mt-2.5 max-w-[36ch] leading-normal">
            Te escribimos por WhatsApp para coordinar la demo. Ten a la mano los enlaces de uno de
            tus cursos.
          </p>
          <button
            ref={againRef}
            className={cx(button({ variant: "ghost" }), "mt-6")}
            type="button"
            onClick={() => {
              setSent(null);
              requestAnimationFrame(() => document.getElementById("d-name")?.focus());
            }}
          >
            Volver al formulario
          </button>
        </div>
      )}
    </div>
  );
}
