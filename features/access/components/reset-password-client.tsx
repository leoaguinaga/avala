"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { validatePasswordRules } from "@/lib/password-rules";
import { resetPasswordAction } from "@/features/access/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ResetPasswordClientProps {
  token: string;
  valid: boolean;
  email?: string;
  dni?: string | null;
}

export function ResetPasswordClient({
  token,
  valid,
  email,
  dni,
}: ResetPasswordClientProps) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const rules = validatePasswordRules(password, { email, dni });

  if (!valid) {
    return (
      <div className="flex w-full max-w-[400px] flex-col items-center text-center gap-5">
        <h1 className="type-h1 text-foreground">Este enlace venció</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Los enlaces de recuperación duran 1 hora y solo se usan una vez. Solicita uno nuevo.
        </p>
        <Link href="/recuperar" className={buttonVariants({ className: "w-full" })}>
          Solicitar nuevo enlace
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rules.allValid) return;

    setIsLoading(true);
    try {
      const res = await resetPasswordAction({ token, password });
      if (!res.success) {
        toast.error(res.error || "No se pudo cambiar la contraseña.");
        return;
      }
      toast.success("Contraseña actualizada. Ya puedes entrar.");
      router.push("/ingresar");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="type-display-l text-foreground">Nueva contraseña</h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Define una clave segura para tu cuenta en Avala.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="new-password"
            className="text-[14px] font-medium leading-[1.3] text-foreground"
          >
            Contraseña
          </label>
          <div className="flex h-[46px] w-full items-center rounded-[var(--radius-sm)] border border-input bg-popover px-3 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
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

        <Button
          type="submit"
          disabled={!rules.allValid || isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Procesando…</span>
            </>
          ) : (
            <span>Guardar contraseña</span>
          )}
        </Button>
      </form>
    </div>
  );
}
