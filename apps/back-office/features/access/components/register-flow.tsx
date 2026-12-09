"use client";

import * as React from "react";
import Link from "next/link";
import { signIn } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { siteHref } from "@/lib/site-url";
import { safeReturnTo } from "@/lib/safe-return";
import {
  confirmSignupAction,
  lookupDniAction,
  resendSignupCodeAction,
  startSignupAction,
  type DniLookupState,
} from "@/features/access/register-actions";
import {
  AuthAlert,
  AuthAlt,
  AuthForm,
  AuthView,
  BackLink,
  BadgeIcon,
  Checkbox,
  Field,
  PasswordInput,
  STROKE,
  SubmitButton,
  TextButton,
  TextInput,
  isValidEmail,
} from "./auth-ui";
import { EnteringView } from "./spaces";

/**
 * Flujo de /registrate: datos con RENIEC → código al correo → entra (a su perfil o de vuelta al curso).
 * Prototipo: docs/propuestas/cuenta.html, vistas «Crear cuenta» y «Revisa tu correo».
 */

type Look = "idle" | "loading" | DniLookupState["status"];
export type Sent = { email: string; password: string; resendIn: number };

const NOTE: Partial<Record<Look, string>> = {
  not_found:
    "No encontramos ese DNI en RENIEC. Revisa el número o escribe tu nombre tal como figura en tu documento.",
  unavailable:
    "No pudimos consultar RENIEC en este momento. Escribe tu nombre tal como figura en tu DNI.",
  limited: "Hiciste muchas consultas seguidas. Escribe tu nombre tal como figura en tu DNI.",
};

export function RegisterFlow({
  from,
  devHint,
  dniHint,
}: {
  from?: string | null;
  /** Desarrollo sin correo real: avisa que el código sale en la consola del servidor. */
  devHint: boolean;
  /** RENIEC simulada: muestra los DNI de prueba. */
  dniHint: boolean;
}) {
  const [sent, setSent] = React.useState<Sent | null>(null);
  const [entering, setEntering] = React.useState<{ firstName: string } | null>(null);
  const back = safeReturnTo(from);

  if (entering) {
    const course = back && /\/cursos\//.test(back);
    return (
      <EnteringView
        firstName={entering.firstName}
        to={back ?? siteHref("/mi-perfil?bienvenida=1")}
        lead={course ? "Volviendo a tu matrícula…" : "Entrando a tu perfil…"}
        note="Tu cuenta está lista."
      />
    );
  }
  if (sent) {
    return (
      <CodeView
        sent={sent}
        devHint={devHint}
        onBack={() => setSent(null)}
        onDone={(firstName) => setEntering({ firstName })}
      />
    );
  }
  return <SignupForm from={from} dniHint={dniHint} onSent={setSent} />;
}

/* ------------------------------------------------------------------ Paso 1 · Datos */

function SignupForm({
  from,
  dniHint,
  onSent,
}: {
  from?: string | null;
  dniHint: boolean;
  onSent: (s: Sent) => void;
}) {
  const [docCE, setDocCE] = React.useState(false);
  const [doc, setDoc] = React.useState("");
  const [look, setLook] = React.useState<Look>("idle");
  const [who, setWho] = React.useState("");
  const [nom, setNom] = React.useState("");
  const [ape, setApe] = React.useState("");
  const [mail, setMail] = React.useState("");
  const [cel, setCel] = React.useState("");
  const [pass, setPass] = React.useState("");
  const [terms, setTerms] = React.useState(false);
  const [mark, setMark] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const seq = React.useRef(0);
  const docRef = React.useRef<HTMLInputElement>(null);

  const manual = docCE || look === "not_found" || look === "unavailable" || look === "limited";
  const celDigits = cel.replace(/\D/g, "");
  const reqLen = pass.length >= 8;
  const reqMix = /\p{L}/u.test(pass) && /\d/.test(pass);
  const valid = {
    doc: docCE ? /^\d{9,12}$/.test(doc) : /^\d{8}$/.test(doc) && look !== "loading",
    nom: !manual || nom.trim().length > 1,
    ape: !manual || ape.trim().length > 1,
    mail: isValidEmail(mail),
    cel: /^9\d{8}$/.test(celDigits),
    pass: reqLen && reqMix,
  };
  const bad = (k: keyof typeof valid) => mark && !valid[k];

  const runLook = async (v: string) => {
    const my = ++seq.current;
    setLook("loading");
    setWho("");
    const r = await lookupDniAction(v).catch(() => ({ status: "unavailable" as const }));
    if (my !== seq.current) return;
    if (r.status === "found") setWho(r.fullName);
    setLook(r.status);
  };
  const resetLook = () => {
    seq.current++;
    setLook("idle");
    setWho("");
  };
  const onDoc = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, docCE ? 12 : 8);
    setDoc(v);
    if (docCE) return;
    if (v.length === 8 && v !== doc) void runLook(v);
    else if (v.length < 8 && look !== "idle") resetLook();
  };
  const switchDoc = () => {
    setDocCE((c) => !c);
    setDoc("");
    resetLook();
    requestAnimationFrame(() => docRef.current?.focus());
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!Object.values(valid).every(Boolean) || !terms) {
      setMark(true);
      requestAnimationFrame(() =>
        document.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus(),
      );
      return;
    }
    setBusy(true);
    const r = await startSignupAction({
      documentType: docCE ? "CE" : "DNI",
      documentNumber: doc,
      firstNames: manual ? nom : undefined,
      lastNames: manual ? ape : undefined,
      email: mail,
      phone: celDigits,
      password: pass,
      acceptedTerms: terms,
    }).catch(() => ({ ok: false as const, error: "No pudimos conectar. Inténtalo de nuevo." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSent({ email: r.email, password: pass, resendIn: r.resendInSeconds });
  };

  const loginHref = from ? `/ingresar?from=${encodeURIComponent(from)}` : "/ingresar";

  return (
    <AuthView
      title="Crea tu cuenta"
      lead="Una sola cuenta para matricularte en cualquier curso, entrar a tu aula y guardar tus certificados."
    >
      <AuthForm onSubmit={onSubmit}>
        {error && <AuthAlert>{error}</AuthAlert>}

        <Field
          id="cr-doc"
          label={docCE ? "Carné de extranjería" : "DNI"}
          error={
            bad("doc")
              ? docCE
                ? "Revisa el número de tu carné."
                : "El DNI tiene 8 números."
              : null
          }
        >
          <div className="relative">
            <TextInput
              ref={docRef}
              id="cr-doc"
              inputMode="numeric"
              autoComplete="off"
              maxLength={docCE ? 12 : 8}
              className="pr-11 font-mono tracking-[0.04em]"
              value={doc}
              invalid={bad("doc")}
              aria-describedby="cr-doc-h"
              onChange={(e) => onDoc(e.target.value)}
            />
            {(look === "loading" || look === "found") && !docCE && (
              <span
                aria-hidden="true"
                className="absolute right-3.5 top-1/2 grid size-[18px] -translate-y-1/2 place-items-center"
              >
                {look === "loading" ? (
                  <span className="border-border border-t-foreground size-4 animate-spin rounded-full border-2" />
                ) : (
                  <span className="bg-success grid size-[18px] place-items-center rounded-full text-white">
                    <svg viewBox="0 0 24 24" className="size-[11px]" {...STROKE} strokeWidth={3}>
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                  </span>
                )}
              </span>
            )}
          </div>
          <span id="cr-doc-h" className="text-muted-foreground text-[13px]">
            {docCE
              ? "Escribe tu nombre tal como figura en tu carné. "
              : "Traemos tu nombre de RENIEC. Así saldrá en tus certificados. "}
            <TextButton onClick={switchDoc}>{docCE ? "Usar DNI" : "No tengo DNI"}</TextButton>
          </span>
        </Field>

        {look === "found" && !docCE && (
          <div
            aria-live="polite"
            className="animate-auth-up bg-success-subtle grid gap-1 rounded-[var(--radius-lg)] border border-[#cfe8d5] px-4 py-3.5"
          >
            <span className="text-success text-[12px] font-medium">Tu nombre</span>
            <b className="text-foreground text-[21px] font-medium leading-[1.2] tracking-[-0.025em]">
              {who}
            </b>
            <span className="text-foreground/80 flex flex-wrap items-center gap-1.5 text-[13px]">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="text-success size-3.5"
                {...STROKE}
                strokeWidth={2.4}
              >
                <path d="m5 12 5 5 9-10" />
              </svg>
              Según RENIEC ·{" "}
              <TextButton
                onClick={() => {
                  resetLook();
                  setDoc("");
                  docRef.current?.focus();
                }}
              >
                No soy yo
              </TextButton>
            </span>
          </div>
        )}
        {NOTE[look] && !docCE && <AuthAlert tone="warning">{NOTE[look]}</AuthAlert>}

        {manual && (
          <div className="grid gap-[18px] min-[481px]:grid-cols-2">
            <Field id="cr-nom" label="Nombres" error={bad("nom") ? "Escribe tus nombres." : null}>
              <TextInput
                id="cr-nom"
                autoComplete="given-name"
                value={nom}
                invalid={bad("nom")}
                onChange={(e) => setNom(e.target.value)}
              />
            </Field>
            <Field
              id="cr-ape"
              label="Apellidos"
              error={bad("ape") ? "Escribe tus apellidos." : null}
            >
              <TextInput
                id="cr-ape"
                autoComplete="family-name"
                value={ape}
                invalid={bad("ape")}
                onChange={(e) => setApe(e.target.value)}
              />
            </Field>
          </div>
        )}

        <div className="grid gap-[18px] min-[481px]:grid-cols-2">
          <Field id="cr-mail" label="Correo" error={bad("mail") ? "Revisa tu correo." : null}>
            <TextInput
              id="cr-mail"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="tu@correo.com"
              value={mail}
              invalid={bad("mail")}
              onChange={(e) => setMail(e.target.value)}
            />
          </Field>
          <Field
            id="cr-cel"
            label="Celular (WhatsApp)"
            error={bad("cel") ? "9 números, empieza con 9." : null}
          >
            <TextInput
              id="cr-cel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="9XX XXX XXX"
              maxLength={11}
              className="font-mono tracking-[0.04em]"
              value={cel}
              invalid={bad("cel")}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "").slice(0, 9);
                setCel(
                  d.replace(/(\d{3})(\d{0,3})(\d{0,3})/, (_m, a, b, c) =>
                    [a, b, c].filter(Boolean).join(" "),
                  ),
                );
              }}
            />
          </Field>
        </div>

        <Field
          id="cr-pass"
          label="Contraseña"
          error={bad("pass") ? "La contraseña aún no cumple los requisitos." : null}
        >
          <PasswordInput
            id="cr-pass"
            autoComplete="new-password"
            value={pass}
            invalid={bad("pass")}
            describedBy="cr-reqs"
            showCaps
            onChange={setPass}
          />
          <ul
            id="cr-reqs"
            className="text-muted-foreground m-0 flex list-none flex-wrap gap-x-3.5 gap-y-1.5 p-0 text-[13px]"
          >
            <Req ok={reqLen}>8 caracteres</Req>
            <Req ok={reqMix}>Letras y un número</Req>
          </ul>
        </Field>

        <div>
          <Checkbox checked={terms} onChange={setTerms}>
            <span>
              Acepto los{" "}
              <a
                href={siteHref("/terminos")}
                target="_blank"
                rel="noopener"
                className="text-link no-underline hover:underline"
              >
                Términos
              </a>{" "}
              y que Avala use mis datos para mis matrículas y certificados.{" "}
              <a
                href={siteHref("/privacidad")}
                target="_blank"
                rel="noopener"
                className="text-link no-underline hover:underline"
              >
                Privacidad
              </a>
            </span>
          </Checkbox>
          {mark && !terms && (
            <p className="text-danger-foreground mb-0 mt-2 text-[13px]">
              Marca la casilla para continuar.
            </p>
          )}
        </div>

        <SubmitButton loading={busy}>{busy ? "Creando tu cuenta" : "Crear cuenta"}</SubmitButton>

        {dniHint && !docCE && (
          <p className="text-muted-foreground m-0 text-[12px] leading-normal">
            RENIEC simulada en este entorno · prueba <span className="font-mono">45874521</span>{" "}
            (responde), <span className="font-mono">11111111</span> (no responde) u otro número (no
            encontrado).
          </p>
        )}
      </AuthForm>
      <AuthAlt>
        <span>
          ¿Ya tienes cuenta? <Link href={loginHref}>Ingresa</Link>
        </span>
      </AuthAlt>
    </AuthView>
  );
}

function Req({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1.5 transition-colors", ok && "text-foreground/80")}>
      <i
        aria-hidden="true"
        className={cn(
          "grid size-3.5 place-items-center rounded-full border-[1.5px] transition-colors duration-200",
          ok ? "bg-success border-success" : "border-input",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className={cn("size-2 text-white", !ok && "opacity-0")}
          {...STROKE}
          strokeWidth={3.4}
        >
          <path d="m5 12 5 5 9-10" />
        </svg>
      </i>
      {children}
      <span className="sr-only">{ok ? "(cumple)" : "(falta)"}</span>
    </li>
  );
}

/* ------------------------------------------------------------------ Paso 2 · Código */

export function CodeView({
  sent,
  devHint,
  onBack,
  onDone,
  backLabel = "Cambiar mis datos",
  intro,
}: {
  sent: Sent;
  devHint: boolean;
  onBack: () => void;
  onDone: (firstName: string) => void;
  backLabel?: string;
  /** Texto bajo el título; por defecto, el del registro. */
  intro?: React.ReactNode;
}) {
  const [digits, setDigits] = React.useState<string[]>(Array(6).fill(""));
  const [error, setError] = React.useState<string | null>(null);
  const [errKey, setErrKey] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [left, setLeft] = React.useState(sent.resendIn);
  const [info, setInfo] = React.useState<string | null>(null);
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);

  React.useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);
  React.useEffect(() => refs.current[0]?.focus(), []);

  /** Pone los números desde la casilla `from`; al completar los seis, confirma solo. */
  const put = (from: number, raw: string) => {
    const nums = raw.replace(/\D/g, "").split("");
    const next = [...digits];
    if (!nums.length) next[from] = "";
    nums.slice(0, 6 - from).forEach((v, i) => (next[from + i] = v));
    setDigits(next);
    setError(null);
    if (nums.length) refs.current[Math.min(from + nums.length, 5)]?.focus();
    const full = next.join("");
    if (full.length === 6 && nums.length) void submit(undefined, full);
  };

  const submit = async (e?: React.FormEvent, typed?: string) => {
    e?.preventDefault();
    if (busy) return;
    const code = typed ?? digits.join("");
    if (code.length !== 6) {
      setError("Escribe los 6 números del código.");
      setErrKey((k) => k + 1);
      return;
    }
    setBusy(true);
    setInfo(null);
    const r = await confirmSignupAction(sent.email, code).catch(() => ({
      ok: false as const,
      error: "No pudimos conectar. Inténtalo de nuevo.",
    }));
    if (!r.ok) {
      setBusy(false);
      setError(r.error);
      setErrKey((k) => k + 1);
      setDigits(Array(6).fill(""));
      refs.current[0]?.focus();
      return;
    }
    const s = await signIn.email({ email: sent.email, password: sent.password, rememberMe: true });
    if (s.error) {
      setBusy(false);
      setError(
        "Tu cuenta está lista, pero no pudimos abrir tu sesión. Ingresa con tu correo y contraseña.",
      );
      setErrKey((k) => k + 1);
      return;
    }
    onDone(r.firstName);
  };

  const resend = async () => {
    setInfo(null);
    const r = await resendSignupCodeAction(sent.email);
    if (!r.ok) {
      setError(r.error);
      setErrKey((k) => k + 1);
      return;
    }
    setError(null);
    setInfo("Te enviamos un código nuevo.");
    setLeft(r.resendInSeconds);
  };

  return (
    <AuthView
      top={
        <>
          <BackLink onClick={onBack}>{backLabel}</BackLink>
          <BadgeIcon kind="mail" />
        </>
      }
      title="Revisa tu correo"
      lead={
        intro ?? (
          <>
            Te enviamos un código de 6 números a <b>{sent.email}</b>. Ahí te avisaremos de tus pagos
            y certificados.
          </>
        )
      }
    >
      <form noValidate onSubmit={submit} className="mt-7">
        <div role="group" aria-label="Código de 6 números" className="grid grid-cols-6 gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              aria-label={`Número ${i + 1}`}
              aria-invalid={!!error || undefined}
              maxLength={i === 0 ? 6 : 1}
              onChange={(e) => put(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
                if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
                if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
              }}
              onPaste={(e) => {
                e.preventDefault();
                put(i, e.clipboardData.getData("text"));
              }}
              className={cn(
                "bg-popover text-foreground focus:border-foreground h-[60px] w-full min-w-0 rounded-[var(--radius-md)] border text-center font-mono text-[24px] font-medium transition-[border-color,box-shadow] duration-200 focus:shadow-[0_0_0_4px_rgba(28,28,26,0.08)] focus:outline-none",
                error ? "border-danger" : "border-input",
              )}
            />
          ))}
        </div>
        {error && (
          <div className="mt-4" key={errKey}>
            <AuthAlert>{error}</AuthAlert>
          </div>
        )}
        <SubmitButton loading={busy} className="mt-5">
          {busy ? "Confirmando" : "Confirmar"}
        </SubmitButton>
      </form>
      <p className="text-muted-foreground mt-5 text-[14px]" aria-live="polite">
        {info ? `${info} ` : "¿No llegó? Revisa spam · "}
        <TextButton onClick={resend} disabled={left > 0}>
          {left > 0 ? (
            <>
              Reenviar en{" "}
              <span className="tabular-nums">
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </span>
            </>
          ) : (
            "Reenviar código"
          )}
        </TextButton>
      </p>
      {devHint && (
        <p className="text-muted-foreground mt-3 text-[12px]">
          Entorno de desarrollo sin correo real: el código aparece en la consola del servidor.
        </p>
      )}
    </AuthView>
  );
}

/* ------------------------------------------------------------------ Columna derecha */

const STEPS = [
  { t: "Creas tu cuenta", s: "Una vez, con tu DNI. Sin pagar nada." },
  { t: "Eliges un curso y te matriculas", s: "Tus datos ya están: solo eliges grupo y pagas." },
  { t: "Estudias en tu aula", s: "Clases en vivo, materiales, tareas y notas." },
  { t: "Tu certificado llega a tu perfil", s: "Verificable con QR. Tú decides si lo muestras." },
];

/** «Así funciona»: los cuatro pasos de la cuenta a tu certificado. Decorativa. */
export function RegisterArt() {
  return (
    <aside
      aria-hidden="true"
      className="animate-auth-up bg-muted relative hidden min-h-[620px] flex-col justify-center overflow-hidden rounded-[32px] p-12 [animation-delay:.1s] min-[981px]:flex"
    >
      <h2 className="m-0 text-[22px] font-medium tracking-[-0.02em]">Así funciona</h2>
      <ol className="m-0 mt-7 list-none p-0">
        {STEPS.map((st, i) => (
          <li
            key={st.t}
            className={cn(
              "relative grid grid-cols-[36px_minmax(0,1fr)] gap-4 pb-7",
              i < STEPS.length - 1 &&
                "before:bg-border before:absolute before:bottom-1 before:left-[17px] before:top-[38px] before:w-0.5 before:content-['']",
            )}
          >
            <span
              className={cn(
                "grid size-9 place-items-center rounded-full border font-mono text-[14px] font-medium",
                i === 0
                  ? "bg-foreground border-foreground text-background"
                  : "border-border text-muted-foreground bg-white",
              )}
            >
              {i + 1}
            </span>
            <div>
              <b className="block pt-1.5 text-[16px] font-medium">{st.t}</b>
              <span className="text-muted-foreground mt-0.5 block text-[14px]">{st.s}</span>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
