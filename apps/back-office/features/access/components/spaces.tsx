"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { selectOrganizationAction } from "@/features/access/actions";
import type { OrgSelectorItem } from "@/features/access/types";
import { AuthAlert, AuthView, BackLink, Checkbox, STROKE } from "./auth-ui";

/** «Hola, Milagros.» — elige entre el panel de una organización y su aula. */
export function ChooseSpaceView({
  firstName,
  organizations,
  onBack,
  onEnter,
}: {
  firstName: string;
  organizations: OrgSelectorItem[];
  /** «Cambiar de cuenta»: cierra la sesión y vuelve al formulario. */
  onBack: () => void;
  onEnter: (org: OrgSelectorItem) => void;
}) {
  const [remember, setRemember] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<string | null>(null);

  const count = organizations.length;
  const enter = async (org: OrgSelectorItem) => {
    if (pending) return;
    setPending(org.organizationId);
    setError(null);
    if (org.href) return onEnter(org);
    const res = await selectOrganizationAction(org.organizationId, remember);
    if (!res.success) {
      setPending(null);
      setError(res.error ?? "No se pudo abrir ese espacio. Inténtalo otra vez.");
      return;
    }
    onEnter(org);
  };

  return (
    <AuthView
      top={<BackLink onClick={onBack}>Cambiar de cuenta</BackLink>}
      title={firstName ? `Hola, ${firstName}.` : "Hola."}
      lead={`Tienes ${count === 2 ? "dos" : count} espacios en Avala. ¿A cuál quieres entrar?`}
    >
      {error && (
        <div className="mt-6">
          <AuthAlert>{error}</AuthAlert>
        </div>
      )}
      <div className="mt-8 grid gap-2.5">
        {organizations.map((org) => (
          <button
            key={org.organizationId}
            type="button"
            onClick={() => enter(org)}
            aria-busy={pending === org.organizationId || undefined}
            className="border-border bg-popover text-foreground hover:border-input group grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_16px] items-center gap-3.5 rounded-[var(--radius-lg)] border p-4 text-left transition-[border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:shadow-[0_10px_24px_-16px_rgba(16,24,40,0.35)] active:scale-[0.99] disabled:opacity-60"
            disabled={pending !== null && pending !== org.organizationId}
          >
            {org.href ? (
              <span
                aria-hidden="true"
                className="bg-muted text-foreground grid size-11 place-items-center rounded-full"
              >
                <svg viewBox="0 0 24 24" className="size-5" {...STROKE} strokeWidth={1.7}>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
                </svg>
              </span>
            ) : (
              <span
                aria-hidden="true"
                className={`bg-org grid size-11 place-items-center text-[14px] font-semibold text-white ${org.isStaff ? "rounded-[var(--radius-md)]" : "rounded-full"}`}
                style={{ "--org": org.accentColor }}
              >
                {org.initials}
              </span>
            )}
            <span className="min-w-0">
              <b className="block truncate text-[16px] font-medium tracking-[-0.01em]">
                {org.href ? org.name : org.isStaff ? org.name : `Mi aula · ${org.name}`}
              </b>
              <small className="text-muted-foreground mt-px block truncate text-[14px]">
                {org.href
                  ? org.summaryLine
                  : org.isStaff
                    ? `Panel · ${org.roleLabel}`
                    : org.summaryLine.replace(/^Estudiante( · )?/, "") || "Aula"}
              </small>
            </span>
            {pending === org.organizationId ? (
              <span
                aria-hidden="true"
                className="border-muted-foreground/30 border-t-foreground size-4 animate-spin rounded-full border-2"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="text-muted-foreground group-hover:text-foreground size-4 transition-transform duration-[250ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-[3px]"
                {...STROKE}
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            )}
          </button>
        ))}
      </div>
      <div className="mt-[18px]">
        <Checkbox checked={remember} onChange={setRemember}>
          Recordar mi elección en este dispositivo
        </Checkbox>
      </div>
    </AuthView>
  );
}

/** «Hola, Rosa. Entrando a tu aula…» con la barra que se llena y luego navega. */
export function EnteringView({
  firstName,
  lead,
  note,
  to,
}: {
  firstName: string;
  lead: string;
  note: string | null;
  to: string;
}) {
  const router = useRouter();
  const barRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    const external = /^https?:\/\//.test(to);
    if (!external) router.prefetch(to);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bar = barRef.current;
    const go = () => {
      // El sitio público es otra app: navegación completa, no del enrutador de Next.
      if (external) return window.location.assign(to);
      router.push(to);
      router.refresh();
    };
    if (!bar || reduce || typeof bar.animate !== "function") {
      go();
      return;
    }
    const anim = bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 1600,
      easing: "cubic-bezier(0.77,0,0.175,1)",
      fill: "forwards",
    });
    anim.onfinish = go;
    return () => anim.cancel();
  }, [router, to]);

  return (
    <AuthView title={firstName ? `Hola, ${firstName}.` : "Hola."} lead={lead}>
      <div className="mt-8">
        <div
          className="bg-border h-1 overflow-hidden rounded-sm"
          role="progressbar"
          aria-label={lead}
        >
          <i ref={barRef} className="bg-foreground block h-full w-full origin-left scale-x-0" />
        </div>
        {note && <p className="text-muted-foreground mt-3.5 text-[14px]">{note}</p>}
      </div>
    </AuthView>
  );
}

/** Página /elegir-espacio: misma vista, para quien llega directo con sesión abierta. */
export function ChooseSpacePage({
  firstName,
  organizations,
}: {
  firstName: string;
  organizations: OrgSelectorItem[];
}) {
  const router = useRouter();
  const [entering, setEntering] = React.useState<OrgSelectorItem | null>(null);
  const changeAccount = async () => {
    await signOut();
    router.push("/ingresar");
    router.refresh();
  };
  if (entering) {
    return (
      <EnteringView
        firstName={firstName}
        to={entering.href ?? "/aula"}
        lead={enteringLead(entering)}
        note={entering.summaryLine || null}
      />
    );
  }
  return (
    <ChooseSpaceView
      firstName={firstName}
      organizations={organizations}
      onBack={changeAccount}
      onEnter={setEntering}
    />
  );
}

/** «Entrando al panel de …», «Entrando a tu aula…» o «Entrando a tu perfil…». */
export function enteringLead(org: OrgSelectorItem): string {
  if (org.href) return "Entrando a tu perfil…";
  return org.isStaff ? `Entrando al panel de ${org.name}…` : "Entrando a tu aula…";
}
