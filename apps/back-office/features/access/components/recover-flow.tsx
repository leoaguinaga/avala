"use client";

import * as React from "react";
import Link from "next/link";
import { maskEmail, validatePasswordRules } from "@/lib/password-rules";
import { requestPasswordResetAction, resetPasswordAction } from "@/features/access/actions";
import { cn } from "@/lib/utils";
import { InlineBone, LoadingStatus } from "@/components/ui/skeleton";
import {
  AuthAlert,
  AuthAlt,
  AuthForm,
  AuthView,
  BackLink,
  BadgeIcon,
  Field,
  PasswordInput,
  SubmitButton,
  TextButton,
  TextInput,
  isValidEmail,
} from "./auth-ui";

const RESEND_SECONDS = 45;

/** /recuperar: pedir el enlace → «Revisa tu correo». Nunca revela si el correo tiene cuenta. */
export function RecoverFlow({ initialEmail = "" }: { initialEmail?: string }) {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [email, setEmail] = React.useState(initialEmail);

  if (sentTo) {
    return (
      <CheckMailView
        email={sentTo}
        onOtherEmail={() => {
          setSentTo(null);
          setEmail("");
        }}
      />
    );
  }
  return <RequestLinkView email={email} setEmail={setEmail} onSent={setSentTo} />;
}

function RequestLinkView({
  email,
  setEmail,
  onSent,
}: {
  email: string;
  setEmail: (v: string) => void;
  onSent: (email: string) => void;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [bad, setBad] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setBad(true);
      return ref.current?.focus();
    }
    setLoading(true);
    const value = email.trim().toLowerCase();
    await requestPasswordResetAction(value);
    setLoading(false);
    onSent(value);
  };

  return (
    <AuthView
      top={<BackLink href="/ingresar">Volver a ingresar</BackLink>}
      title="Recupera tu contraseña"
      lead="Escribe el correo de tu cuenta y te enviamos un enlace para crear una nueva."
    >
      <AuthForm onSubmit={onSubmit}>
        <Field id="rc-mail" label="Correo" error={bad ? "Escribe un correo válido." : null}>
          <TextInput
            ref={ref}
            id="rc-mail"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="tu@correo.com"
            value={email}
            invalid={bad}
            onChange={(e) => {
              setEmail(e.target.value);
              setBad(false);
            }}
          />
        </Field>
        <SubmitButton loading={loading}>{loading ? "Enviando" : "Enviar enlace"}</SubmitButton>
      </AuthForm>
      <AuthAlt>
        <span>¿Ya no usas ese correo? Pídele a tu organización que lo actualice.</span>
      </AuthAlt>
    </AuthView>
  );
}

function CheckMailView({ email, onOtherEmail }: { email: string; onOtherEmail: () => void }) {
  const [left, setLeft] = React.useState(RESEND_SECONDS);
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left]);

  const resend = async () => {
    setSending(true);
    await requestPasswordResetAction(email);
    setSending(false);
    setLeft(RESEND_SECONDS);
  };

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <AuthView
      top={<BadgeIcon kind="mail" />}
      title="Revisa tu correo"
      lead={
        <>
          Si hay una cuenta con <b>{maskEmail(email)}</b>, te llegará un enlace para crear una nueva
          contraseña.
        </>
      }
    >
      <ol className="text-foreground/80 m-0 mt-7 grid list-none gap-3 p-0 text-[15px]">
        {[
          "Abre el correo de Avala. Si no está, revisa spam.",
          "Toca «Crear nueva contraseña». El enlace vence en 30 minutos.",
        ].map((text, i) => (
          <li key={i} className="grid grid-cols-[24px_minmax(0,1fr)] gap-2.5">
            <span className="border-input text-muted-foreground grid size-[22px] place-items-center rounded-full border font-mono text-[12px] font-medium">
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground mt-6 text-[14px]">
        ¿No llegó?{" "}
        <TextButton onClick={resend} disabled={left > 0 || sending}>
          {left > 0 ? (
            <>
              Reenviar en{" "}
              <span className="tabular-nums">
                {mm}:{ss}
              </span>
            </>
          ) : sending ? (
            "Reenviando…"
          ) : (
            "Reenviar"
          )}
        </TextButton>{" "}
        · <TextButton onClick={onOtherEmail}>Usar otro correo</TextButton>
      </p>
    </AuthView>
  );
}

/** /recuperar/[token]: nueva contraseña → listo. Si el enlace no sirve: «Este enlace ya venció». */
export function ResetFlow({
  token,
  valid,
  email,
  dni,
}: {
  token: string;
  valid: boolean;
  email?: string;
  dni?: string | null;
}) {
  const [state, setState] = React.useState<"form" | "done" | "expired">(valid ? "form" : "expired");

  if (state === "expired") {
    return (
      <AuthView
        top={<BadgeIcon kind="expired" />}
        title="Este enlace ya venció"
        lead="Los enlaces para crear contraseña duran 30 minutos y sirven una sola vez. Pide uno nuevo y usa el más reciente."
      >
        <Link
          href="/recuperar"
          className="bg-primary text-primary-foreground hover:bg-primary-hover mt-8 inline-flex h-[50px] w-full items-center justify-center rounded-full text-[16px] font-medium no-underline transition-colors"
        >
          Pedir otro enlace
        </Link>
        <AuthAlt>
          <Link href="/ingresar">Volver a ingresar</Link>
        </AuthAlt>
      </AuthView>
    );
  }

  if (state === "done") {
    return (
      <AuthView
        top={<BadgeIcon kind="ok" />}
        title="Contraseña actualizada"
        lead="Ya puedes ingresar con tu nueva contraseña. Cerramos tu sesión en los demás dispositivos."
      >
        <Link
          href={email ? `/ingresar?correo=${encodeURIComponent(email)}` : "/ingresar"}
          className="bg-primary text-primary-foreground hover:bg-primary-hover mt-8 inline-flex h-[50px] w-full items-center justify-center rounded-full text-[16px] font-medium no-underline transition-colors"
        >
          Ingresar
        </Link>
      </AuthView>
    );
  }

  return (
    <NewPasswordForm
      token={token}
      email={email}
      dni={dni}
      onDone={() => setState("done")}
      onExpired={() => setState("expired")}
    />
  );
}

/** Skeleton 1:1 de /recuperar/[token]: el mismo formulario, inerte, con el correo en hueso. */
export function ResetFlowSkeleton() {
  return (
    <div inert aria-busy>
      <LoadingStatus />
      <NewPasswordForm token="" skeleton onDone={() => {}} onExpired={() => {}} />
    </div>
  );
}

const STRENGTH = ["", "Débil", "Aceptable", "Buena", "Muy buena"];
const METER_COLOR = ["", "bg-danger", "bg-warning", "bg-success", "bg-success"];

function NewPasswordForm({
  token,
  email,
  dni,
  skeleton = false,
  onDone,
  onExpired,
}: {
  token: string;
  email?: string;
  dni?: string | null;
  /** Skeleton 1:1: el correo del encabezado va en hueso. */
  skeleton?: boolean;
  onDone: () => void;
  onExpired: () => void;
}) {
  const [p1, setP1] = React.useState("");
  const [p2, setP2] = React.useState("");
  const [bad1, setBad1] = React.useState(false);
  const [bad2, setBad2] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  // Mismas reglas que valida el servidor (lib/password-rules.ts).
  const rules = validatePasswordRules(p1, { email, dni });
  let strength = 0;
  if (p1) strength = 1;
  if (rules.minLength && rules.hasNumber && /[a-záéíóúñ]/i.test(p1)) strength = 2;
  if (strength === 2 && p1.length >= 10) strength = 3;
  if (strength === 3 && /[^a-z0-9]/i.test(p1)) strength = 4;
  if (!rules.notDniOrEmail && p1) strength = Math.min(strength, 1);

  const reqs = [
    { ok: rules.minLength, label: "Al menos 8 caracteres" },
    { ok: rules.hasNumber, label: "Incluye al menos un número" },
    { ok: rules.notDniOrEmail, label: "No contiene tu correo ni tu DNI" },
  ];

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok1 = rules.allValid;
    const ok2 = p1 === p2 && p2.length > 0;
    setBad1(!ok1);
    setBad2(ok1 && !ok2);
    setError(null);
    if (!ok1) return document.getElementById("nw-p1")?.focus();
    if (!ok2) return document.getElementById("nw-p2")?.focus();

    setLoading(true);
    const res = await resetPasswordAction({ token, password: p1 });
    setLoading(false);
    if (res.success) return onDone();
    if (res.error && /venció|ya fue usado/i.test(res.error)) return onExpired();
    setError(res.error ?? "No se pudo guardar la contraseña. Inténtalo otra vez.");
  };

  return (
    <AuthView
      title="Crea una nueva contraseña"
      lead={
        skeleton ? (
          <>
            Para <InlineBone w="12em" />.
          </>
        ) : email ? (
          <>
            Para <b>{email}</b>.
          </>
        ) : undefined
      }
    >
      <AuthForm onSubmit={onSubmit}>
        {error && <AuthAlert>{error}</AuthAlert>}
        <Field
          id="nw-p1"
          label="Nueva contraseña"
          error={bad1 ? "La contraseña aún no cumple los requisitos." : null}
        >
          <PasswordInput
            id="nw-p1"
            autoComplete="new-password"
            value={p1}
            invalid={bad1}
            describedBy="nw-reqs"
            onChange={(v) => {
              setP1(v);
              setBad1(false);
            }}
          />
          <div className="mt-0.5 grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <i
                key={i}
                className={cn(
                  "h-1 rounded-sm transition-colors duration-300",
                  strength >= i ? METER_COLOR[strength] : "bg-border",
                )}
              />
            ))}
          </div>
          <span className="text-muted-foreground min-h-[1.2em] text-[13px]" aria-live="polite">
            {STRENGTH[strength]}
          </span>
          <ul
            id="nw-reqs"
            className="text-muted-foreground m-0 grid list-none gap-1.5 p-0 text-[13px]"
          >
            {reqs.map((r) => (
              <li
                key={r.label}
                className={cn(
                  "flex items-center gap-2 transition-colors",
                  r.ok && "text-foreground/80",
                )}
              >
                <i
                  className={cn(
                    "grid size-4 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-[250ms]",
                    r.ok ? "border-success bg-success" : "border-input",
                  )}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={cn(
                      "size-[9px] transition-opacity",
                      r.ok ? "opacity-100" : "opacity-0",
                    )}
                    fill="none"
                    stroke="#fff"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                </i>
                {r.label}
                <span className="sr-only">{r.ok ? "(cumple)" : "(pendiente)"}</span>
              </li>
            ))}
          </ul>
        </Field>
        <Field
          id="nw-p2"
          label="Repite la contraseña"
          error={bad2 ? "Las contraseñas no coinciden." : null}
        >
          <TextInput
            id="nw-p2"
            type="password"
            autoComplete="new-password"
            value={p2}
            invalid={bad2}
            onChange={(e) => {
              setP2(e.target.value);
              setBad2(false);
            }}
          />
        </Field>
        <p className="text-muted-foreground m-0 text-[13px]">
          Al guardar, cerramos tu sesión en los demás dispositivos.
        </p>
        <SubmitButton loading={loading}>
          {loading ? "Guardando" : "Guardar contraseña"}
        </SubmitButton>
      </AuthForm>
    </AuthView>
  );
}
