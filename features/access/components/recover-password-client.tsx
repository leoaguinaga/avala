"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, Inbox, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { requestPasswordResetAction } from "@/features/access/actions";
import { Button } from "@/components/ui/button";

export function RecoverPasswordClient() {
  const [email, setEmail] = React.useState("");
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendReset = async (targetEmail: string) => {
    setIsLoading(true);
    try {
      await requestPasswordResetAction(targetEmail);
      setSentTo(targetEmail.trim());
      setCooldown(45);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    await sendReset(email);
  };

  const handleResend = async () => {
    if (!sentTo || cooldown > 0) return;
    await sendReset(sentTo);
    toast.success("Si la cuenta existe, enviamos otro enlace.");
  };

  if (sentTo) {
    const mm = Math.floor(cooldown / 60);
    const ss = String(cooldown % 60).padStart(2, "0");

    return (
      <div className="flex w-full max-w-[400px] flex-col items-center text-center gap-6">
        <div className="flex size-14 items-center justify-center rounded-full bg-muted text-foreground">
          <Inbox className="size-[26px]" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="type-h1 text-foreground">Revisa tu correo</h1>
          <p className="text-[14px] leading-[1.45] text-muted-foreground">
            Si <span className="text-foreground">{sentTo}</span> tiene una cuenta en Avala, te llegará un enlace en unos minutos. Revisa también la carpeta de spam.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 pt-2">
          <Button
            type="button"
            variant={cooldown > 0 ? "secondary" : "default"}
            disabled={cooldown > 0 || isLoading}
            onClick={handleResend}
            className="w-full"
          >
            {cooldown > 0 ? `Reenviar en ${mm}:${ss}` : "Reenviar enlace"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSentTo(null);
              setCooldown(0);
            }}
            className="w-full"
          >
            Usar otro correo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <Link
        href="/ingresar"
        className="inline-flex w-fit items-center gap-1.5 text-[14px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span>Iniciar sesión</span>
      </Link>

      <div className="flex flex-col gap-1">
        <h1 className="type-display-l text-foreground">
          Recupera tu contraseña
        </h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Te enviaremos un enlace para crear una nueva. Vence en 1 hora.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="recover-email"
            className="text-[14px] font-medium leading-[1.3] text-foreground"
          >
            Correo
          </label>
          <input
            id="recover-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rosa.quispe@gmail.com"
            className="h-[46px] w-full rounded-[var(--radius-sm)] border border-input bg-popover px-3 text-[16px] text-foreground placeholder:text-disabled-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25"
          />
        </div>

        <Button type="submit" disabled={isLoading} className="w-full">
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Procesando…</span>
            </>
          ) : (
            <span>Enviarme el enlace</span>
          )}
        </Button>
      </form>
    </div>
  );
}
