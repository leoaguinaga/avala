"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Info, Loader2 } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { resolvePostLoginRedirectAction } from "@/features/access/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AvalaLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [failedAttempts, setFailedAttempts] = React.useState(0);
  const [hasError, setHasError] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setHasError(false);

    try {
      const result = await signIn.email({
        email: email.trim(),
        password,
      });

      if (result.error) {
        setHasError(true);
        setFailedAttempts((n) => n + 1);
        return;
      }

      const target = await resolvePostLoginRedirectAction(fromParam);
      router.push(target);
      router.refresh();
    } catch {
      setHasError(true);
      setFailedAttempts((n) => n + 1);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="type-display-l text-foreground">Inicia sesión</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Entra con el correo de tu matrícula o de tu organización.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="login-email"
            className="text-[14px] font-medium leading-[1.3] text-foreground"
          >
            Correo
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rosa.quispe@gmail.com"
            className={cn(
              "h-[46px] w-full rounded-[var(--radius-sm)] border bg-popover px-3 text-[16px] text-foreground placeholder:text-disabled-foreground focus:outline-none focus:ring-2",
              hasError
                ? "border-destructive focus:border-destructive focus:ring-destructive/20"
                : "border-input focus:border-ring focus:ring-ring/25"
            )}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="text-[14px] font-medium leading-[1.3] text-foreground"
            >
              Contraseña
            </label>
            <Link
              href="/recuperar"
              className="text-[12px] font-medium tracking-[0.01em] text-link hover:underline"
            >
              ¿La olvidaste?
            </Link>
          </div>

          <div
            className={cn(
              "flex h-[46px] w-full items-center rounded-[var(--radius-sm)] border bg-popover px-3 focus-within:ring-2",
              hasError
                ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/20"
                : "border-input focus-within:border-ring focus-within:ring-ring/25"
            )}
          >
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="flex-1 bg-transparent text-[16px] text-foreground placeholder:text-disabled-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="ml-2 text-[12px] font-medium tracking-[0.01em] text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>

          {hasError && (
            <div
              role="alert"
              className="flex items-start gap-2 pt-1 text-[13px] leading-[1.4] text-danger-foreground"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                El correo o la contraseña no coinciden. Revisa e inténtalo otra vez.
              </span>
            </div>
          )}
        </div>

        {failedAttempts >= 2 && (
          <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] bg-muted px-3.5 py-3 text-[12px] leading-[1.45] text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Tras 5 intentos fallidos esperamos 15 minutos para proteger tu cuenta. Llevas{" "}
              {failedAttempts}.
            </span>
          </div>
        )}

        <Button type="submit" disabled={isLoading} className="w-full mt-1">
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Procesando…</span>
            </>
          ) : (
            <span>Entrar</span>
          )}
        </Button>
      </form>

      <p className="text-center text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
        ¿Te invitó tu institución? Busca su correo de invitación para crear tu contraseña.
      </p>
    </div>
  );
}
