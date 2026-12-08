"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import type { InvitationLookupState } from "@/features/access/types";
import { validatePasswordRules } from "@/lib/password-rules";
import { signIn } from "@/lib/auth-client";
import {
  acceptInvitationAction,
  resendInvitationAction,
} from "@/features/access/actions";
import { OrgMark } from "@/components/avala/org-mark";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AcceptInvitationClientProps {
  invitation: InvitationLookupState;
}

export function AcceptInvitationClient({
  invitation,
}: AcceptInvitationClientProps) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [resentEmail, setResentEmail] = React.useState<string | null>(null);

  if (invitation.status === "NOT_FOUND") {
    return (
      <div className="flex w-full max-w-[400px] flex-col items-center text-center gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Clock className="size-[26px]" aria-hidden="true" />
        </div>
        <h1 className="type-h1 text-foreground">Invitación no encontrada</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Revisa que el enlace esté completo o pide a tu organización que te envíe uno nuevo.
        </p>
        <Link href="/ingresar" className={buttonVariants({ variant: "secondary" })}>
          Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  if (invitation.status === "ACCEPTED") {
    return (
      <div className="flex w-full max-w-[400px] flex-col items-center text-center gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-success-subtle text-success">
          <CheckCircle2 className="size-[26px]" aria-hidden="true" />
        </div>
        <h1 className="type-h1 text-foreground">Ya creaste tu contraseña</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Tu acceso para {invitation.organizationName} ya está activo. Entra con tu correo y contraseña.
        </p>
        <Link href="/ingresar" className={buttonVariants({ className: "w-full" })}>
          Iniciar sesión
        </Link>
      </div>
    );
  }

  if (invitation.status === "EXPIRED") {
    const handleResend = async () => {
      setIsLoading(true);
      try {
        const res = await resendInvitationAction(invitation.token);
        if (!res.success) {
          toast.error(res.error || "No se pudo reenviar la invitación.");
          return;
        }
        setResentEmail(res.emailMasked || invitation.emailMasked);
        toast.success("Te enviamos una nueva invitación.");
      } finally {
        setIsLoading(false);
      }
    };

    return (
      <div className="flex w-full max-w-[400px] flex-col gap-6">
        <div className="inline-flex h-8 w-fit items-center gap-2 rounded-full border border-border bg-popover pl-2 pr-3">
          <OrgMark
            name={invitation.organization.name}
            accentColor={invitation.organization.accentColor}
            initials={invitation.organization.initials}
            size="xs"
          />
          <span className="text-[14px] font-medium text-foreground">
            {invitation.organization.name}
          </span>
        </div>

        <div className="flex flex-col items-center text-center gap-3 py-6">
          <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Clock className="size-[26px]" aria-hidden="true" />
          </div>
          <h1 className="type-h1 text-foreground">Este enlace venció</h1>
          <p className="text-[14px] leading-[1.45] text-muted-foreground">
            Las invitaciones duran 7 días.{" "}
            {resentEmail
              ? `Te enviamos una nueva a ${resentEmail}.`
              : `Te enviamos una nueva a ${invitation.emailMasked}, el mismo correo de antes.`}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            disabled={isLoading || Boolean(resentEmail)}
            onClick={handleResend}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Procesando…</span>
              </>
            ) : (
              <>
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>
                  {resentEmail
                    ? "Invitación reenviada"
                    : "Enviarme una invitación nueva"}
                </span>
              </>
            )}
          </Button>
          <p className="text-center text-[12px] tracking-[0.01em] text-muted-foreground">
            ¿Cambiaste de correo? Pídele a {invitation.organization.name} que lo actualice.
          </p>
        </div>
      </div>
    );
  }

  // Estado A2: Invitación válida
  const rules = validatePasswordRules(password, {
    email: invitation.email,
    dni: invitation.rawDniForValidation,
  });
  const canSubmit = rules.allValid && acceptedTerms && !isLoading;

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsLoading(true);
    try {
      const res = await acceptInvitationAction({
        token: invitation.token,
        password,
      });

      if (!res.success || !res.email) {
        toast.error(res.error || "No se pudo activar tu cuenta.");
        return;
      }

      // Iniciar sesión automáticamente con Better Auth
      const loginRes = await signIn.email({
        email: res.email,
        password,
      });

      if (loginRes.error) {
        toast.success("Contraseña creada. Inicia sesión para continuar.");
        router.push("/ingresar");
        return;
      }

      toast.success("¡Bienvenido a Avala!");
      router.push("/campus");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-5">
      <div className="inline-flex h-8 w-fit items-center gap-2 rounded-full border border-border bg-popover pl-2 pr-3">
        <OrgMark
          name={invitation.organization.name}
          accentColor={invitation.organization.accentColor}
          initials={invitation.organization.initials}
          size="xs"
        />
        <span className="text-[14px] font-medium text-foreground">
          {invitation.organization.name}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="type-display-l text-foreground">Crea tu contraseña</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Es lo único que falta para entrar a tu curso.
        </p>
      </div>

      <GroupCard>
        <GroupHeader>
          <span className="text-[14px] font-medium text-foreground">
            Tus datos
          </span>
          <span className="text-[12px] text-muted-foreground">
            los registró {invitation.organization.name}
          </span>
        </GroupHeader>
        <GroupList>
          <GroupRow>
            <span className="text-[14px] text-muted-foreground">Nombre</span>
            <span className="text-[14px] font-medium text-foreground text-right">
              {invitation.name}
            </span>
          </GroupRow>
          <GroupRow>
            <span className="text-[14px] text-muted-foreground">Correo</span>
            <span className="text-[14px] font-medium text-foreground text-right">
              {invitation.email}
            </span>
          </GroupRow>
          <GroupRow>
            <span className="text-[14px] text-muted-foreground">DNI</span>
            <span className="font-mono text-[12px] text-foreground">
              {invitation.dniMasked}
            </span>
          </GroupRow>
        </GroupList>
      </GroupCard>

      <form onSubmit={handleAccept} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="invite-password"
            className="text-[14px] font-medium leading-[1.3] text-foreground"
          >
            Contraseña
          </label>
          <div className="flex h-[46px] w-full items-center rounded-[var(--radius-sm)] border border-input bg-popover px-3 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
            <input
              id="invite-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Crea una contraseña"
              className="flex-1 bg-transparent text-[16px] text-foreground placeholder:text-disabled-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="ml-2 text-[12px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>

        <ul className="flex flex-col gap-2 text-[12px] tracking-[0.01em]">
          {[
            { ok: rules.minLength, label: "Al menos 8 caracteres" },
            { ok: rules.notDniOrEmail, label: "No es tu DNI ni tu correo" },
            { ok: rules.hasNumber, label: "Incluye un número" },
          ].map((item) => (
            <li
              key={item.label}
              className={cn(
                "flex items-center gap-2",
                item.ok ? "text-success-foreground" : "text-muted-foreground"
              )}
            >
              {item.ok ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>

        <label className="flex items-start gap-2.5 text-[14px] leading-[1.45] text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1 size-4 rounded-[var(--radius-xs)] accent-primary cursor-pointer"
          />
          <span>
            Acepto los{" "}
            <Link href="/terminos" target="_blank" className="text-link hover:underline">
              términos
            </Link>{" "}
            y la{" "}
            <Link href="/privacidad" target="_blank" className="text-link hover:underline">
              política de privacidad
            </Link>
          </span>
        </label>

        <Button type="submit" disabled={!canSubmit} className="w-full">
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Procesando…</span>
            </>
          ) : (
            <span>Crear contraseña y entrar</span>
          )}
        </Button>

        <p className="text-center text-[12px] tracking-[0.01em] text-muted-foreground">
          ¿No eres {invitation.firstName}? Avísale a {invitation.organization.name}.
        </p>
      </form>
    </div>
  );
}
