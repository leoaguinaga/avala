"use client";

import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import {
  BadgeCheck,
  CircleHelp,
  Laptop,
  LifeBuoy,
  Lock,
  Mail,
  Monitor,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { validatePasswordRules } from "@/lib/password-rules";
import {
  changePasswordAction,
  listSessionsAction,
  requestDeletionAction,
  revokeOtherSessionsAction,
  updateAccountAction,
} from "../actions";
import type { AccountData, AccountSession } from "../types";

export type AccountTab = "general" | "seguridad" | "ayuda";
const TABS: { key: AccountTab; label: string; icon: LucideIcon }[] = [
  { key: "general", label: "General", icon: Settings },
  { key: "seguridad", label: "Seguridad", icon: ShieldCheck },
  { key: "ayuda", label: "Obtener ayuda", icon: LifeBuoy },
];

const Ctx = createContext<{ openAccount: (tab?: AccountTab) => void }>({ openAccount: () => {} });
export const useAccountDialog = () => useContext(Ctx);

/**
 * Modal «Cuenta» del aula (Figma AC1–AC3). No lleva al sitio público: se abre encima del aula desde
 * el menú de la cuenta o con `?cuenta=general|seguridad|ayuda` (así llega /aula/perfil).
 */
export function AccountDialogProvider({
  account,
  children,
}: {
  account: AccountData;
  children: React.ReactNode;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl = params.get("cuenta") as AccountTab | null;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<AccountTab>("general");

  // `?cuenta=…` abre el modal (p. ej. al llegar desde /aula/perfil). Ajuste en render, sin efecto.
  const [seenUrl, setSeenUrl] = useState<string | null>(null);
  if (fromUrl !== seenUrl) {
    setSeenUrl(fromUrl);
    if (fromUrl && TABS.some((t) => t.key === fromUrl)) {
      setTab(fromUrl);
      setOpen(true);
    }
  }

  const openAccount = useCallback((t: AccountTab = "general") => {
    setTab(t);
    setOpen(true);
  }, []);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next && fromUrl) {
      const p = new URLSearchParams(params.toString());
      p.delete("cuenta");
      const q = p.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    }
  };

  return (
    <Ctx.Provider value={{ openAccount }}>
      {children}
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
          <Dialog.Popup className="bg-card fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[var(--radius-lg)] shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-200 data-[ending-style]:translate-y-4 data-[starting-style]:translate-y-4 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:h-[600px] sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-[860px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:flex-row sm:rounded-[var(--radius-lg)] sm:data-[ending-style]:translate-y-[-48%] sm:data-[starting-style]:translate-y-[-48%]">
            {/* Pestañas: columna en escritorio, fila en móvil */}
            <div className="bg-muted border-border flex shrink-0 flex-col gap-1 border-b p-3 sm:w-[220px] sm:border-b-0 sm:border-r">
              <div className="flex items-center justify-between px-2 pb-2 pt-1 sm:pb-3">
                <Dialog.Title className="text-foreground text-[15px] font-medium">
                  Cuenta
                </Dialog.Title>
                <Dialog.Close
                  aria-label="Cerrar"
                  className="text-muted-foreground hover:text-foreground flex size-8 items-center justify-center rounded-[var(--radius-sm)] sm:hidden"
                >
                  <X aria-hidden className="size-5" />
                </Dialog.Close>
              </div>
              <div
                role="tablist"
                aria-label="Secciones de la cuenta"
                className="flex gap-1 overflow-x-auto sm:flex-col"
              >
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.key}
                    onClick={() => setTab(t.key)}
                    className={cn(
                      "flex h-9 shrink-0 items-center gap-2.5 rounded-[var(--radius-sm)] border px-2.5 text-left text-[14px] transition-colors",
                      tab === t.key
                        ? "bg-popover border-border text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground border-transparent",
                    )}
                  >
                    <t.icon aria-hidden className="size-4" />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-6 sm:px-8">
              <Dialog.Close
                aria-label="Cerrar"
                className="text-muted-foreground hover:text-foreground absolute right-3 top-3 hidden size-9 items-center justify-center rounded-[var(--radius-sm)] sm:flex"
              >
                <X aria-hidden className="size-5" />
              </Dialog.Close>
              {tab === "general" && <GeneralTab account={account} />}
              {tab === "seguridad" && <SecurityTab email={account.email} />}
              {tab === "ayuda" && <HelpTab onNavigate={() => onOpenChange(false)} />}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </Ctx.Provider>
  );
}

/* -------------------------------------------------------------------------- */

function TabTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="flex flex-col gap-1 pb-4">
      <h2 className="text-foreground text-[24px] font-light leading-[1.15] tracking-[-0.02em]">
        {title}
      </h2>
      {lead && <p className="text-muted-foreground text-[14px] leading-[1.45]">{lead}</p>}
    </div>
  );
}

function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-border flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-4 last:border-b-0">
      <div className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5">
        <span className="text-foreground text-[14px] font-medium leading-[1.3]">{label}</span>
        {hint && <span className="text-muted-foreground text-[13px] leading-[1.45]">{hint}</span>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground pt-5 text-[12px] font-medium uppercase tracking-[0.05em] first:pt-0">
      {children}
    </p>
  );
}

/* ---------------------------------- General --------------------------------- */

function GeneralTab({ account }: { account: AccountData }) {
  const [phone, setPhone] = useState(account.phone ?? "");
  const [editingPhone, setEditingPhone] = useState(false);
  const [prefs, setPrefs] = useState({
    email: account.notifyEmail,
    whatsapp: account.notifyWhatsapp,
  });
  const [pending, start] = useTransition();

  const savePhone = () =>
    start(async () => {
      const res = await updateAccountAction({ phone });
      if (!res.success) return void toast.error(res.error);
      setEditingPhone(false);
      toast.success("Celular actualizado");
    });

  const savePref = (key: "email" | "whatsapp", value: boolean) => {
    const prev = prefs;
    setPrefs({ ...prefs, [key]: value });
    start(async () => {
      const res = await updateAccountAction(
        key === "email" ? { notifyEmail: value } : { notifyWhatsapp: value },
      );
      if (!res.success) {
        setPrefs(prev);
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="flex flex-col">
      <TabTitle title="General" />

      <GroupTitle>Tus datos</GroupTitle>
      <SettingRow
        label="Nombre"
        hint={
          account.dniVerified ? (
            <span className="inline-flex items-center gap-1">
              <BadgeCheck aria-hidden className="text-success size-3.5" /> Tomado de RENIEC. Así
              sale en tus certificados.
            </span>
          ) : (
            "Así sale en tus certificados. Para corregirlo, escribe a Soporte de Avala."
          )
        }
      >
        <span className="text-foreground text-[14px]">{account.name}</span>
      </SettingRow>
      <SettingRow label="Documento" hint="No se puede cambiar desde aquí.">
        <span className="text-foreground font-mono text-[13px]">
          {account.documentMasked ?? "Sin documento"}
        </span>
      </SettingRow>
      <SettingRow
        label="Celular"
        hint={
          editingPhone
            ? "9 dígitos. Lo usamos para avisos por WhatsApp."
            : (account.phone ?? "Sin celular")
        }
      >
        {editingPhone ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePhone();
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="cuenta-celular" className="sr-only">
              Celular
            </label>
            <input
              id="cuenta-celular"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={9}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
              className="border-input bg-popover text-foreground focus-visible:ring-ring h-9 w-[132px] rounded-[var(--radius-sm)] border px-3 font-mono text-[14px] outline-none focus-visible:ring-2"
              autoFocus
            />
            <Button size="sm" type="submit" disabled={pending}>
              Guardar
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setEditingPhone(false)}>
              Cancelar
            </Button>
          </form>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setEditingPhone(true)}>
            Cambiar
          </Button>
        )}
      </SettingRow>
      <SettingRow label="Correo" hint="Con este correo ingresas y recibes tus certificados.">
        <span className="text-foreground inline-flex items-center gap-1.5 text-[14px]">
          <Mail aria-hidden className="text-muted-foreground size-4" />
          {account.email}
        </span>
      </SettingRow>
      <SettingRow label="Google" hint="Ingresar con tu cuenta de Google.">
        <span className="text-muted-foreground text-[13px]">Próximamente</span>
      </SettingRow>

      <GroupTitle>Avisos</GroupTitle>
      <SettingRow
        label="Por correo"
        hint="Plazos de tareas, clases en vivo y respuestas a tus preguntas."
      >
        <Switch
          aria-label="Avisos por correo"
          checked={prefs.email}
          onCheckedChange={(v) => savePref("email", v)}
          disabled={pending}
        />
      </SettingRow>
      <SettingRow
        label="Por WhatsApp"
        hint={account.phone ? `Al ${account.phone}.` : "Agrega tu celular para recibirlos."}
      >
        <Switch
          aria-label="Avisos por WhatsApp"
          checked={prefs.whatsapp && !!account.phone}
          onCheckedChange={(v) => savePref("whatsapp", v)}
          disabled={pending || !account.phone}
        />
      </SettingRow>

      <GroupTitle>Apariencia</GroupTitle>
      <ThemePicker />
    </div>
  );
}

type Theme = "light" | "dark" | "system";
const THEME_KEY = "avala-theme";

function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function ThemePicker() {
  // Solo se monta en el cliente (dentro del modal abierto), así que puede leer el almacenamiento.
  const [theme, setTheme] = useState<Theme>(readTheme);
  const choose = (t: Theme) => {
    setTheme(t);
    try {
      if (t === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, t);
    } catch {
      /* sin almacenamiento: solo esta pestaña */
    }
    applyTheme(t);
  };
  const options: { key: Theme; label: string; icon: LucideIcon }[] = [
    { key: "light", label: "Claro", icon: Sun },
    { key: "dark", label: "Oscuro", icon: Moon },
    { key: "system", label: "Como el sistema", icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label="Apariencia" className="grid grid-cols-3 gap-2 py-4">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={theme === o.key}
          onClick={() => choose(o.key)}
          className={cn(
            "flex flex-col items-center gap-2 rounded-[var(--radius-md)] border px-2 py-3 text-[13px] transition-colors",
            theme === o.key
              ? "border-foreground text-foreground font-medium"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          <o.icon aria-hidden className="size-5" />
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------- Seguridad -------------------------------- */

function SecurityTab({ email }: { email: string }) {
  const [sessions, setSessions] = useState<AccountSession[] | null>(null);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [pending, start] = useTransition();

  const loadSessions = useCallback(() => {
    start(async () => {
      const res = await listSessionsAction();
      if (res.success) setSessions(res.data ?? []);
      else setSessionsError(res.error);
    });
  }, []);
  useEffect(loadSessions, [loadSessions]);

  const others = sessions?.filter((s) => !s.current).length ?? 0;

  return (
    <div className="flex flex-col">
      <TabTitle title="Seguridad" />

      <GroupTitle>Acceso</GroupTitle>
      <SettingRow label="Contraseña" hint="Al cambiarla se cierran tus otras sesiones.">
        {!showPassword && (
          <Button size="sm" variant="secondary" onClick={() => setShowPassword(true)}>
            <Lock aria-hidden className="size-4" /> Cambiar
          </Button>
        )}
      </SettingRow>
      {showPassword && (
        <PasswordForm
          email={email}
          onDone={() => {
            setShowPassword(false);
            loadSessions();
          }}
        />
      )}
      <SettingRow
        label="Verificación en dos pasos"
        hint="Un código adicional al ingresar desde un equipo nuevo."
      >
        <span className="text-muted-foreground text-[13px]">Próximamente</span>
      </SettingRow>

      <GroupTitle>Sesiones abiertas</GroupTitle>
      <div className="flex flex-col py-2">
        {sessionsError && (
          <p className="text-danger-foreground py-2 text-[13px]">{sessionsError}</p>
        )}
        {!sessions && !sessionsError && (
          <p className="text-muted-foreground py-3 text-[13px]">Cargando…</p>
        )}
        {sessions?.map((s) => (
          <div
            key={s.id}
            className="border-border flex items-center gap-3 border-b py-3 last:border-b-0"
          >
            <Laptop aria-hidden className="text-muted-foreground size-5 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-foreground text-[14px] font-medium leading-[1.3]">
                {s.device}
                {s.current && (
                  <span className="text-success-foreground ml-2 text-[12px] font-normal">
                    Este equipo
                  </span>
                )}
              </span>
              <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                {[
                  s.ip,
                  `activa ${new Date(s.lastActive).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
          </div>
        ))}
        {others > 0 && (
          <div className="pt-3">
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await revokeOtherSessionsAction();
                  if (!res.success) return void toast.error(res.error);
                  toast.success("Cerramos tus otras sesiones");
                  loadSessions();
                })
              }
            >
              Cerrar las otras {others === 1 ? "sesión" : `${others} sesiones`}
            </Button>
          </div>
        )}
      </div>

      <GroupTitle>Zona sensible</GroupTitle>
      <SettingRow
        label="Eliminar mi cuenta"
        hint="Tus certificados emitidos seguirán verificándose. Soporte de Avala confirma la solicitud por correo."
      >
        {!showDelete && (
          <Button
            size="sm"
            variant="secondary"
            className="text-danger-foreground"
            onClick={() => setShowDelete(true)}
          >
            Solicitar
          </Button>
        )}
      </SettingRow>
      {showDelete && <DeleteForm onDone={() => setShowDelete(false)} />}
    </div>
  );
}

function PasswordForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pending, start] = useTransition();
  const v = validatePasswordRules(next, { email });
  const rules = [
    { label: "Al menos 8 caracteres", ok: v.minLength },
    { label: "Incluye al menos un número", ok: v.hasNumber },
    { label: "No es tu DNI ni tu correo", ok: v.notDniOrEmail },
  ];
  const ok = current.length > 0 && v.allValid;
  const input =
    "border-input bg-popover text-foreground focus-visible:ring-ring h-10 w-full rounded-[var(--radius-sm)] border px-3 text-[14px] outline-none focus-visible:ring-2";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        start(async () => {
          const res = await changePasswordAction(current, next);
          if (!res.success) return void toast.error(res.error);
          toast.success("Contraseña actualizada");
          onDone();
        });
      }}
      className="bg-muted flex flex-col gap-3 rounded-[var(--radius-md)] p-4"
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        Contraseña actual
        <input
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        Nueva contraseña
        <input
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={input}
        />
      </label>
      <ul className="flex flex-col gap-1">
        {rules.map((r) => (
          <li
            key={r.label}
            className={cn(
              "text-[12px]",
              r.ok ? "text-success-foreground" : "text-muted-foreground",
            )}
          >
            {r.ok ? "✓" : "·"} {r.label}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button size="sm" type="submit" disabled={!ok || pending}>
          Guardar contraseña
        </Button>
        <Button size="sm" variant="ghost" type="button" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function DeleteForm({ onDone }: { onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await requestDeletionAction(reason);
          if (!res.success) return void toast.error(res.error);
          toast.success("Recibimos tu solicitud. Te escribiremos por correo para confirmarla.");
          onDone();
        });
      }}
      className="border-danger/40 bg-danger-subtle/40 flex flex-col gap-3 rounded-[var(--radius-md)] border p-4"
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        ¿Por qué te vas? (opcional)
        <textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="border-input bg-popover text-foreground focus-visible:ring-ring rounded-[var(--radius-sm)] border px-3 py-2 text-[14px] outline-none focus-visible:ring-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        Escribe ELIMINAR para confirmar
        <input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="border-input bg-popover text-foreground focus-visible:ring-ring h-10 rounded-[var(--radius-sm)] border px-3 font-mono text-[14px] outline-none focus-visible:ring-2"
        />
      </label>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          type="submit"
          disabled={confirm.trim() !== "ELIMINAR" || pending}
        >
          Enviar solicitud
        </Button>
        <Button size="sm" variant="ghost" type="button" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------- Obtener ayuda ------------------------------ */

function HelpTab({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="flex flex-col">
      <TabTitle
        title="Obtener ayuda"
        lead="Soporte de Avala te ayuda con tu cuenta, el acceso y la plataforma."
      />
      <div className="bg-muted flex flex-col gap-1 rounded-[var(--radius-md)] p-4">
        <span className="text-foreground text-[14px] font-medium">¿Es sobre un curso?</span>
        <span className="text-muted-foreground text-[13px] leading-[1.45]">
          Las dudas del contenido, tus pagos o tu certificado las responde tu docente o la
          organización del curso.
        </span>
        <Link
          href="/aula/ayuda"
          onClick={onNavigate}
          className="text-foreground mt-2 inline-flex items-center gap-1.5 text-[14px] font-medium underline-offset-4 hover:underline"
        >
          <CircleHelp aria-hidden className="size-4" /> Ir a Ayuda del aula
        </Link>
      </div>

      <GroupTitle>Soporte de Avala</GroupTitle>
      <SettingRow
        label="Correo"
        hint="Respondemos en horario de oficina (lun a vie, 9:00 a 6:00 p. m.)."
      >
        <a
          href="mailto:soporte@avala.pe"
          className="text-foreground text-[14px] underline-offset-4 hover:underline"
        >
          soporte@avala.pe
        </a>
      </SettingRow>
      <SettingRow
        label="No puedo ingresar"
        hint="Desde la pantalla de ingreso puedes recuperar tu contraseña con tu correo."
      >
        <Link
          href="/recuperar"
          onClick={onNavigate}
          className="text-foreground text-[14px] underline-offset-4 hover:underline"
        >
          Recuperar acceso
        </Link>
      </SettingRow>
    </div>
  );
}
