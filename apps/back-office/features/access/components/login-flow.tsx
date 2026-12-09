"use client";

import * as React from "react";
import Link from "next/link";
import { signIn, signOut } from "@/lib/auth-client";
import { siteHref } from "@/lib/site-url";
import { getPostLoginStateAction, type PostLoginState } from "@/features/access/actions";
import { resumeSignupAction } from "@/features/access/register-actions";
import type { OrgSelectorItem } from "@/features/access/types";
import {
  AuthAlert,
  AuthForm,
  AuthView,
  Checkbox,
  Field,
  PasswordInput,
  STROKE,
  SubmitButton,
  TextInput,
  isValidEmail,
} from "./auth-ui";
import { CodeView, type Sent } from "./register-flow";
import { ChooseSpaceView, EnteringView, enteringLead } from "./spaces";

const MAX_FAILS = 3;
const LOCK_SECONDS = 30;

type View =
  | { name: "ingresar" }
  | { name: "codigo"; sent: Sent }
  | { name: "elegir"; firstName: string; organizations: OrgSelectorItem[] }
  | { name: "entrando"; firstName: string; to: string; lead: string; note: string | null };

/** Flujo de /ingresar: formulario → (elegir espacio) → entrando. */
export function LoginFlow({
  from,
  initialEmail = "",
  devHint = false,
}: {
  from?: string | null;
  initialEmail?: string;
  /** Desarrollo sin correo real: el código sale en la consola del servidor. */
  devHint?: boolean;
}) {
  const [view, setView] = React.useState<View>({ name: "ingresar" });

  const afterLogin = (state: PostLoginState) => {
    if (state.kind === "choose") {
      setView({ name: "elegir", firstName: state.firstName, organizations: state.organizations });
    } else {
      setView({
        name: "entrando",
        firstName: state.firstName,
        to: state.to,
        lead: state.lead,
        note: state.note,
      });
    }
  };

  if (view.name === "elegir") {
    return (
      <ChooseSpaceView
        firstName={view.firstName}
        organizations={view.organizations}
        onBack={async () => {
          await signOut();
          setView({ name: "ingresar" });
        }}
        onEnter={(org) =>
          setView({
            name: "entrando",
            firstName: view.firstName,
            to: org.href ?? "/aula",
            lead: enteringLead(org),
            note: org.summaryLine || null,
          })
        }
      />
    );
  }
  if (view.name === "codigo") {
    return (
      <CodeView
        sent={view.sent}
        devHint={devHint}
        backLabel="Volver a ingresar"
        intro={
          <>
            Te falta confirmar tu correo para terminar de crear tu cuenta. Te enviamos un código de
            6 números a <b>{view.sent.email}</b>.
          </>
        }
        onBack={() => setView({ name: "ingresar" })}
        onDone={async () => afterLogin(await getPostLoginStateAction(from))}
      />
    );
  }
  if (view.name === "entrando") {
    return (
      <EnteringView firstName={view.firstName} to={view.to} lead={view.lead} note={view.note} />
    );
  }
  return (
    <LoginForm
      from={from}
      initialEmail={initialEmail}
      onSuccess={afterLogin}
      onPendingSignup={(sent) => setView({ name: "codigo", sent })}
    />
  );
}

function LoginForm({
  from,
  initialEmail,
  onSuccess,
  onPendingSignup,
}: {
  from?: string | null;
  initialEmail: string;
  onSuccess: (state: PostLoginState) => void;
  /** El correo tiene un registro sin confirmar con esta misma contraseña. */
  onPendingSignup: (sent: Sent) => void;
}) {
  const mailRef = React.useRef<HTMLInputElement>(null);
  const [email, setEmail] = React.useState(initialEmail);
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(true);
  const [mailErr, setMailErr] = React.useState(false);
  const [passErr, setPassErr] = React.useState(false);
  const [failed, setFailed] = React.useState(0);
  /** Contador que cambia en cada error para volver a montar el aviso y repetir su temblor. */
  const [errKey, setErrKey] = React.useState(0);
  const [lockLeft, setLockLeft] = React.useState(0);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (lockLeft <= 0) return;
    const t = window.setTimeout(() => {
      setLockLeft((s) => {
        if (s <= 1) setFailed(0);
        return s - 1;
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [lockLeft]);

  const lock = (seconds = LOCK_SECONDS) => {
    setErrKey(0);
    setLockLeft(seconds);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lockLeft > 0 || loading) return;
    const mOk = isValidEmail(email);
    const pOk = password.length > 0;
    setMailErr(!mOk);
    setPassErr(!pOk);
    setErrKey(0);
    if (!mOk) return mailRef.current?.focus();
    if (!pOk) return document.getElementById("in-pass")?.focus();

    setLoading(true);
    try {
      const res = await signIn.email({ email: email.trim(), password, rememberMe: remember });
      if (res.error) {
        if (res.error.status === 429) {
          lock();
          return;
        }
        // ¿Llenó el registro y no escribió el código? Con la misma contraseña, retoma ahí.
        const pending = await resumeSignupAction(email.trim(), password).catch(() => null);
        if (pending?.pending) {
          onPendingSignup({ email: pending.email, password, resendIn: pending.resendInSeconds });
          return;
        }
        const fails = failed + 1;
        setFailed(fails);
        setPassword("");
        if (fails >= MAX_FAILS) {
          lock();
        } else {
          setErrKey((k) => k + 1);
          document.getElementById("in-pass")?.focus();
        }
        return;
      }
      onSuccess(await getPostLoginStateAction(from));
    } catch {
      setErrKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const recoverHref =
    email && isValidEmail(email)
      ? `/recuperar?correo=${encodeURIComponent(email.trim())}`
      : "/recuperar";

  return (
    <AuthView title="Ingresar" lead="A tu aula o al panel de tu organización. Es la misma cuenta.">
      <AuthForm onSubmit={onSubmit}>
        {errKey > 0 && lockLeft === 0 && (
          <AuthAlert key={errKey}>
            El correo o la contraseña no coinciden. Revísalos o{" "}
            <Link href={recoverHref} className="text-link no-underline hover:underline">
              recupera tu contraseña
            </Link>
            .
          </AuthAlert>
        )}
        {lockLeft > 0 && (
          <AuthAlert tone="warning">
            <b>Demasiados intentos.</b> Espera <span className="tabular-nums">{lockLeft}</span> s o{" "}
            <Link href={recoverHref} className="text-link no-underline hover:underline">
              recupera tu contraseña
            </Link>
            .
          </AuthAlert>
        )}

        <Field id="in-mail" label="Correo" error={mailErr ? "Escribe un correo válido." : null}>
          <TextInput
            ref={mailRef}
            id="in-mail"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="tu@correo.com"
            value={email}
            invalid={mailErr}
            onChange={(e) => {
              setEmail(e.target.value);
              setMailErr(false);
            }}
          />
        </Field>

        <Field
          id="in-pass"
          label="Contraseña"
          error={passErr ? "Escribe tu contraseña." : null}
          aside={
            <Link href={recoverHref} className="text-link text-[14px] no-underline hover:underline">
              ¿La olvidaste?
            </Link>
          }
        >
          <PasswordInput
            id="in-pass"
            autoComplete="current-password"
            value={password}
            invalid={passErr}
            showCaps
            onChange={(v) => {
              setPassword(v);
              setPassErr(false);
            }}
          />
        </Field>

        <Checkbox checked={remember} onChange={setRemember}>
          Mantener la sesión en este dispositivo
        </Checkbox>

        <SubmitButton loading={loading || lockLeft > 0}>
          {loading ? "Ingresando" : "Ingresar"}
        </SubmitButton>
      </AuthForm>

      <div className="border-border mt-8 border-t">
        <PathLink
          href={from ? `/registrate?from=${encodeURIComponent(from)}` : "/registrate"}
          title="¿Primera vez en Avala?"
          note="Crear una cuenta es rápido, gratis y seguro."
          cta="Regístrate"
          icon={
            <>
              <path d="m12 3 9 5-9 5-9-5 9-5z" />
              <path d="m3 13 9 5 9-5" />
            </>
          }
        />
        <PathLink
          href={siteHref("/para-organizaciones#demo")}
          title="¿Enseñas o certificas?"
          note="Lleva tus cursos y certificados a Avala."
          cta="Pide una demo"
          icon={
            <>
              <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
              <path d="m9 12 2 2 4-4" />
            </>
          }
        />
      </div>
    </AuthView>
  );
}

function PathLink({
  href,
  title,
  note,
  cta,
  icon,
}: {
  href: string;
  title: string;
  note: string;
  cta: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="border-border group grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3.5 border-b py-[18px] text-inherit no-underline focus-visible:rounded-[var(--radius-md)] min-[481px]:grid-cols-[40px_minmax(0,1fr)_auto]"
    >
      <span
        aria-hidden="true"
        className="bg-muted text-foreground group-hover:bg-border grid size-10 place-items-center rounded-[var(--radius-md)] transition-colors duration-200"
      >
        <svg viewBox="0 0 24 24" className="size-[18px]" {...STROKE} strokeWidth={1.7}>
          {icon}
        </svg>
      </span>
      <span>
        <b className="text-foreground block text-[16px] font-medium tracking-[-0.01em]">{title}</b>
        <small className="text-muted-foreground mt-0.5 block text-[14px] leading-[1.4]">
          {note}
        </small>
      </span>
      <span className="text-link col-start-2 inline-flex items-center gap-0.5 whitespace-nowrap text-[14px] font-medium min-[481px]:col-start-auto">
        {cta}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-3.5 transition-transform duration-[250ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-[3px]"
          {...STROKE}
          strokeWidth={2.2}
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}
