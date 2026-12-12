"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import {
  ChevronRight,
  Circle,
  CircleCheck,
  CircleHelp,
  ExternalLink,
  Inbox,
  Info,
  Link2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { ago } from "@/lib/panel-format";
import { uploadFileToR2 } from "@/lib/upload";
import { readTheme, saveTheme, type Theme } from "@/lib/theme";
import { Switch } from "@/components/ui/switch";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import { DeleteForm, PasswordForm } from "@/features/aula/components/account-dialog";
import { listSessionsAction, updateAccountAction } from "@/features/aula/actions";
import type { AccountSession } from "@/features/aula/types";
import {
  reportProblemAction,
  requestPanelDeletionAction,
  revokeSessionAction,
  updatePanelNotifyAction,
} from "../account-actions";
import type {
  PanelAccountData,
  PanelNotify,
  PanelNotifyChannel,
  PanelNotifyKey,
} from "@/server/services/panel-account.service";
import { AVALA_SUPPORT } from "@/lib/avala-support";

export type PanelAccountTab = "general" | "seguridad" | "ayuda";

const TABS: { key: PanelAccountTab; label: string; icon: LucideIcon }[] = [
  { key: "general", label: "General", icon: User },
  { key: "seguridad", label: "Seguridad", icon: ShieldCheck },
  { key: "ayuda", label: "Obtener ayuda", icon: CircleHelp },
];

const Ctx = createContext<{ openAccount: (tab?: PanelAccountTab) => void }>({
  openAccount: () => {},
});
export const usePanelAccount = () => useContext(Ctx);

/** Número de WhatsApp de Soporte de Avala (código de país incluido). Sin él, la tarjeta no enlaza. */
const SUPPORT_WHATSAPP =
  (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "").replace(/\D/g, "") ||
  AVALA_SUPPORT.whatsappDigits;
const SUPPORT_EMAIL = AVALA_SUPPORT.email;

/**
 * Ventana «Cuenta» del panel (Figma 07, PC1–PC3): General, Seguridad y Obtener ayuda. Se abre
 * desde «Mi cuenta» en el menú del perfil (PC0). En móvil sube como hoja desde abajo.
 */
export function PanelAccountProvider({
  account,
  children,
}: {
  account: PanelAccountData | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PanelAccountTab>("general");
  const openAccount = useCallback((t: PanelAccountTab = "general") => {
    setTab(t);
    setOpen(true);
  }, []);

  return (
    <Ctx.Provider value={{ openAccount }}>
      {children}
      {account && (
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(26,23,20,0.32)] backdrop-blur-[3px] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
            <Dialog.Popup className="bg-popover border-border fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[16px] border shadow-[0_24px_60px_rgba(0,0,0,0.18)] transition-[transform,opacity] duration-200 data-[ending-style]:translate-y-4 data-[starting-style]:translate-y-4 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:h-[740px] md:max-h-[calc(100dvh-2rem)] md:w-[calc(100%-2rem)] md:max-w-[960px] md:-translate-x-1/2 md:-translate-y-1/2 md:flex-row md:rounded-[16px] md:data-[ending-style]:translate-y-[-48%] md:data-[starting-style]:translate-y-[-48%]">
              <Nav account={account} tab={tab} onTab={setTab} />
              <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-8 pt-6 md:px-10 md:pt-[30px]">
                <Dialog.Close
                  aria-label="Cerrar"
                  className="text-muted-foreground hover:text-foreground absolute right-4 top-[22px] hidden size-7 items-center justify-center rounded-[var(--radius-xs)] md:flex"
                >
                  <X aria-hidden className="size-[18px]" />
                </Dialog.Close>
                {tab === "general" && <GeneralTab account={account} />}
                {tab === "seguridad" && <SecurityTab account={account} />}
                {tab === "ayuda" && <HelpTab onNavigate={() => setOpen(false)} />}
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </Ctx.Provider>
  );
}

/* ------------------------------- Navegación ------------------------------- */

function Nav({
  account,
  tab,
  onTab,
}: {
  account: PanelAccountData;
  tab: PanelAccountTab;
  onTab: (t: PanelAccountTab) => void;
}) {
  const router = useRouter();
  const staffOrgs = account.orgs.length;
  const subtitle =
    staffOrgs > 1
      ? `${account.roleLabel} · ${staffOrgs} organizaciones`
      : `${account.roleLabel} · ${account.activeOrgName}`;
  // El aviso se queda mientras la 2FA esté desactivada y se le recomiende.
  const securityDot = account.twoFactorRecommended;

  return (
    <div className="bg-muted border-border flex shrink-0 flex-col gap-1 border-b px-3 pb-3 md:w-[264px] md:border-b-0 md:border-r md:pb-5">
      <div className="border-border flex items-center gap-2.5 border-b px-2 py-[18px]">
        <Avatar initials={account.initials} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <Dialog.Title className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
            {account.name}
          </Dialog.Title>
          <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
            {subtitle}
          </span>
        </div>
        <Dialog.Close
          aria-label="Cerrar"
          className="text-muted-foreground hover:text-foreground flex size-8 items-center justify-center rounded-[var(--radius-xs)] md:hidden"
        >
          <X aria-hidden className="size-5" />
        </Dialog.Close>
      </div>
      <div className="hidden h-2 md:block" />
      <div
        role="tablist"
        aria-label="Secciones de la cuenta"
        aria-orientation="vertical"
        className="-mx-3 flex gap-1 overflow-x-auto px-3 pt-2 md:mx-0 md:flex-col md:overflow-visible md:px-0 md:pt-0"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTab(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-[10px] border px-3 py-[9px] text-left text-[14px] transition-colors md:w-full",
                active
                  ? "bg-popover border-border text-foreground font-medium leading-[1.3]"
                  : "text-muted-foreground hover:text-foreground border-transparent leading-[1.3]",
              )}
            >
              <t.icon aria-hidden className="size-4 shrink-0" />
              <span className="flex-1">{t.label}</span>
              {t.key === "seguridad" && securityDot && (
                <span className="bg-warning size-[7px] shrink-0 rounded-full">
                  <span className="sr-only">(hay una recomendación)</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="hidden flex-1 md:block" />
      <button
        type="button"
        onClick={async () => {
          await signOut();
          router.push("/ingresar");
        }}
        className="text-danger-foreground hidden items-center gap-2.5 px-3 py-[9px] text-left text-[14px] leading-[1.45] hover:underline md:flex"
      >
        <ExternalLink aria-hidden className="size-4" /> Cerrar sesión
      </button>
    </div>
  );
}

/* --------------------------------- Piezas --------------------------------- */

function Avatar({ initials, size }: { initials: string; size: "sm" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-inverse text-inverse-foreground flex shrink-0 items-center justify-center rounded-full font-medium leading-[1.3]",
        size === "sm"
          ? "size-8 text-[12px] tracking-[0.01em]"
          : "size-16 text-[17px] tracking-[-0.005em]",
      )}
    >
      {initials}
    </span>
  );
}

function Section({
  title,
  first,
  children,
}: {
  title: string;
  first?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-3.5", !first && "pt-7")}>
      <h2 className="border-border text-foreground border-b pb-3 text-[14px] font-medium leading-[1.3]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Caption({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn("text-muted-foreground text-[12px] leading-[1.4] tracking-[0.01em]", className)}
    >
      {children}
    </p>
  );
}

const fieldBox =
  "border-border flex min-h-[42px] items-center gap-2 rounded-[10px] border px-3 py-2.5 text-[14px] leading-[1.45]";

function LockedField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <Caption>{label}</Caption>
      <div className={cn(fieldBox, "bg-muted text-muted-foreground")}>
        <span
          className={cn("min-w-0 flex-1 truncate", mono && "font-mono font-medium leading-[1.3]")}
        >
          {value}
        </span>
        <Lock aria-label="No editable" className="size-3.5 shrink-0" />
      </div>
    </div>
  );
}

/** Botón chico de las filas (Vincular, Cerrar, Enviar…). */
function SmallButton({
  primary,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-3 py-[7px] text-[12px] font-medium leading-[1.3] tracking-[0.01em] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        primary
          ? "bg-primary text-primary-foreground hover:bg-primary-hover"
          : "border-border text-foreground hover:bg-muted border",
        className,
      )}
    />
  );
}

function IconTile({
  icon: Icon,
  tone = "muted",
}: {
  icon: LucideIcon;
  tone?: "muted" | "warning";
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-[9px]",
        tone === "warning"
          ? "bg-warning-subtle text-warning-foreground"
          : "bg-muted text-foreground",
      )}
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

/* --------------------------------- General -------------------------------- */

/** Las IP locales (desarrollo, proxy) no le dicen nada a nadie: no se muestran. */
const publicIp = (ip: string | null) =>
  ip && !/^[0:.]+$|^::1$|^127\.|^::ffff:127\./.test(ip) ? ip : null;

const formatPhone = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();

function GeneralTab({ account }: { account: PanelAccountData }) {
  return (
    <div className="flex flex-col">
      <Section title="Perfil" first>
        <div className="flex flex-col gap-[18px] sm:flex-row sm:items-start">
          <Avatar initials={account.initials} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <LockedField label="Nombre completo" value={account.name} />
              <Caption>
                {account.dniVerified
                  ? "Viene de RENIEC. Así aparece como docente en los cursos y en los certificados que firmas."
                  : "Así aparece como docente en los cursos y en los certificados que firmas. Para corregirlo, escribe a Soporte de Avala."}
              </Caption>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <LockedField
                label="Documento"
                value={account.documentMasked ?? "Sin documento"}
                mono
              />
              <PhoneField initial={account.phone} />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Cuenta">
        <div className="flex flex-col gap-1.5">
          <Caption>Tu correo</Caption>
          <div className={cn(fieldBox, "bg-popover text-foreground")}>
            <span className="min-w-0 flex-1 truncate">{account.email}</span>
            {account.emailVerified ? (
              <StatusBadge label="Verificado" tone="success" />
            ) : (
              <StatusBadge label="Sin verificar" tone="warning" />
            )}
          </div>
          <Caption>Con este correo entras al panel y, si también estudias, al aula.</Caption>
        </div>
        <div className="bg-popover border-border flex items-center gap-3.5 rounded-[12px] border px-4 py-3.5">
          <IconTile icon={Link2} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-foreground text-[14px] font-medium leading-[1.3]">Google</span>
            <Caption>Entra más rápido sin escribir tu contraseña.</Caption>
          </div>
          <StatusBadge label="Próximamente" />
        </div>
      </Section>

      <Section title="Tus organizaciones">
        <ul className="border-border divide-border flex flex-col divide-y overflow-hidden rounded-[12px] border">
          {account.orgs.map((o) => (
            <li key={o.id} className="flex items-center gap-3 px-4 py-3">
              <OrgMark
                name={o.name}
                accentColor={o.accentColor}
                logoUrl={o.logoUrl}
                size="nav"
                className="rounded-[6px]"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
                  {o.name}
                </span>
                <Caption className="truncate">{o.detail}</Caption>
              </div>
              {o.active && <StatusBadge label="Abierta ahora" />}
            </li>
          ))}
        </ul>
        <Caption>
          Cada organización decide tu rol. Para dejar una, pídeselo a su administrador.
        </Caption>
      </Section>

      <Section title="Avisos">
        <NotifyTable initial={account.notify} hasPhone={!!account.phone} />
      </Section>

      <Section title="Apariencia">
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-muted-foreground min-w-[180px] flex-1 text-[14px] leading-[1.45]">
            Cómo se ve el panel en este dispositivo.
          </p>
          <ThemeSegmented />
        </div>
      </Section>
    </div>
  );
}

function PhoneField({ initial }: { initial: string | null }) {
  const [saved, setSaved] = useState(initial ?? "");
  const [value, setValue] = useState(initial ?? "");
  const [pending, start] = useTransition();

  const save = () => {
    if (value === saved) return;
    if (value && !/^9\d{8}$/.test(value)) {
      toast.error("El celular debe tener 9 dígitos y empezar con 9.");
      return;
    }
    start(async () => {
      const res = await updateAccountAction({ phone: value || null });
      if (!res.success) return void toast.error(res.error);
      setSaved(value);
      toast.success(value ? "Celular actualizado" : "Quitamos tu celular");
    });
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor="panel-cuenta-celular">
        <Caption>Celular</Caption>
      </label>
      <input
        id="panel-cuenta-celular"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="9XX XXX XXX"
        value={formatPhone(value)}
        disabled={pending}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 9))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        className={cn(
          fieldBox,
          "bg-popover text-foreground placeholder:text-disabled-foreground focus-visible:ring-ring w-full outline-none focus-visible:ring-2",
        )}
      />
    </div>
  );
}

const NOTIFY_ROWS: { key: PanelNotifyKey; label: string; hint: string }[] = [
  { key: "grading", label: "Entregas por calificar", hint: "Cuando un alumno entrega una tarea" },
  { key: "questions", label: "Consultas de alumnos", hint: "Cuando te escriben sobre tus cursos" },
  { key: "live", label: "Tus clases en vivo", hint: "15 minutos antes, con el enlace" },
  { key: "digest", label: "Resumen del día", hint: "Pendientes de tus grupos, a las 8:00 a. m." },
];

function NotifyTable({ initial, hasPhone }: { initial: PanelNotify; hasPhone: boolean }) {
  const [prefs, setPrefs] = useState(initial);
  const [, start] = useTransition();

  const toggle = (key: PanelNotifyKey, channel: PanelNotifyChannel, value: boolean) => {
    const prev = prefs;
    setPrefs({ ...prefs, [key]: { ...prefs[key], [channel]: value } });
    start(async () => {
      const res = await updatePanelNotifyAction(key, channel, value);
      if (!res.success) {
        setPrefs(prev);
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="border-border overflow-hidden rounded-[12px] border">
        <div className="bg-muted border-border text-muted-foreground flex items-start gap-4 border-b px-4 py-2.5 text-[12px] leading-[1.4] tracking-[0.01em]">
          <span className="flex-1">Te avisamos de…</span>
          <span className="w-[52px] text-center">Correo</span>
          <span className="w-[60px] text-center">WhatsApp</span>
        </div>
        <ul className="divide-border divide-y">
          {NOTIFY_ROWS.map((r) => (
            <li key={r.key} className="flex items-center gap-4 px-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-foreground text-[14px] leading-[1.45]">{r.label}</span>
                <Caption>{r.hint}</Caption>
              </div>
              <span className="flex w-[52px] justify-center">
                <Switch
                  size="sm"
                  aria-label={`${r.label} por correo`}
                  checked={prefs[r.key].email}
                  onCheckedChange={(v) => toggle(r.key, "email", v)}
                />
              </span>
              <span className="flex w-[60px] justify-center">
                <Switch
                  size="sm"
                  aria-label={`${r.label} por WhatsApp`}
                  checked={hasPhone && prefs[r.key].whatsapp}
                  disabled={!hasPhone}
                  onCheckedChange={(v) => toggle(r.key, "whatsapp", v)}
                />
              </span>
            </li>
          ))}
        </ul>
      </div>
      {!hasPhone && <Caption>Agrega tu celular arriba para recibir avisos por WhatsApp.</Caption>}
    </div>
  );
}

function ThemeSegmented() {
  // Se monta solo con el modal abierto (cliente), así que puede leer el almacenamiento.
  const [theme, setTheme] = useState<Theme>(readTheme);
  const options: { key: Theme; label: string }[] = [
    { key: "light", label: "Claro" },
    { key: "dark", label: "Oscuro" },
    { key: "system", label: "Sistema" },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Apariencia"
      className="bg-muted flex gap-1 rounded-[10px] p-1"
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={theme === o.key}
          onClick={() => {
            setTheme(o.key);
            saveTheme(o.key);
          }}
          className={cn(
            "rounded-[7px] border px-3 py-1.5 text-[12px] font-medium leading-[1.3] tracking-[0.01em] transition-colors",
            theme === o.key
              ? "bg-popover border-border text-foreground"
              : "text-muted-foreground hover:text-foreground border-transparent",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Seguridad ------------------------------- */

function SecurityTab({ account }: { account: PanelAccountData }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [sessions, setSessions] = useState<AccountSession[] | null>(null);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [closing, setClosing] = useState<string | null>(null);
  const [, start] = useTransition();
  const ownerOf = account.ownedOrgNames;

  const loadSessions = useCallback(() => {
    start(async () => {
      const res = await listSessionsAction();
      if (res.success) setSessions(res.data ?? []);
      else setSessionsError(res.error);
    });
  }, []);
  useEffect(loadSessions, [loadSessions]);

  const closeSession = (id: string) => {
    setClosing(id);
    start(async () => {
      const res = await revokeSessionAction(id);
      setClosing(null);
      if (!res.success) return void toast.error(res.error);
      setSessions((s) => s?.filter((x) => x.id !== id) ?? null);
      toast.success("Cerramos esa sesión");
    });
  };

  const now = new Date();

  return (
    <div className="flex flex-col">
      <Section title="Verificación en 2 pasos" first>
        <p className="text-muted-foreground text-[14px] leading-[1.45]">
          Al entrar desde un dispositivo nuevo te pedimos un código que llega a tu correo, aunque
          alguien tenga tu contraseña.
        </p>
        <div
          className={cn(
            "bg-popover flex flex-wrap items-center gap-3.5 rounded-[12px] border px-4 py-3.5",
            account.twoFactorRecommended ? "border-warning" : "border-border",
          )}
        >
          <IconTile
            icon={account.twoFactorRecommended ? ShieldAlert : ShieldCheck}
            tone={account.twoFactorRecommended ? "warning" : "muted"}
          />
          <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
            <span className="text-foreground text-[14px] font-medium leading-[1.3]">
              {account.twoFactorRecommended ? "Desactivada · recomendada para ti" : "Desactivada"}
            </span>
            {account.twoFactorRecommended ? (
              <p className="text-warning-foreground text-[12px] leading-[1.4] tracking-[0.01em]">
                Confirmas pagos y emites certificados: actívala para proteger a tu organización.
              </p>
            ) : (
              <Caption>Actívala para que nadie entre al panel solo con tu contraseña.</Caption>
            )}
          </div>
          <StatusBadge label="Próximamente" />
        </div>
      </Section>

      <Section title="Contraseña">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            aria-expanded={showPassword}
            onClick={() => setShowPassword((v) => !v)}
            className="hover:bg-muted/60 flex items-center gap-2 rounded-[10px] px-4 py-[13px] text-left"
          >
            <span className="text-foreground flex-1 text-[14px] leading-[1.45]">
              Cambiar contraseña
            </span>
            <ChevronRight
              aria-hidden
              className={cn(
                "text-muted-foreground size-4 transition-transform",
                showPassword && "rotate-90",
              )}
            />
          </button>
          {showPassword && (
            <PasswordForm
              email={account.email}
              onDone={() => {
                setShowPassword(false);
                loadSessions();
              }}
            />
          )}
        </div>
      </Section>

      <Section title="Dónde has iniciado sesión">
        {sessionsError ? (
          <p className="text-danger-foreground text-[13px]">{sessionsError}</p>
        ) : (
          <ul className="border-border divide-border flex flex-col divide-y overflow-hidden rounded-[12px] border">
            {sessions === null ? (
              <li className="text-muted-foreground px-4 py-3 text-[14px] leading-[1.45]">
                Cargando…
              </li>
            ) : (
              sessions.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  {s.current ? (
                    <CircleCheck aria-hidden className="text-success size-4 shrink-0" />
                  ) : (
                    <Circle aria-hidden className="text-muted-foreground size-4 shrink-0" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-foreground truncate text-[14px] leading-[1.45]">
                      {s.device}
                    </span>
                    <Caption className="truncate">
                      {[
                        publicIp(s.ip),
                        s.current ? "esta sesión" : ago(new Date(s.lastActive), now),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Caption>
                  </div>
                  {s.current ? (
                    <StatusBadge label="Este dispositivo" />
                  ) : (
                    <SmallButton disabled={closing === s.id} onClick={() => closeSession(s.id)}>
                      Cerrar
                    </SmallButton>
                  )}
                </li>
              ))
            )}
          </ul>
        )}
      </Section>

      <Section title="Zona de riesgo">
        {ownerOf.length > 0 ? (
          <>
            <div className="flex items-center gap-2 px-4 py-[13px]" aria-disabled>
              <span className="text-disabled-foreground flex-1 text-[14px] leading-[1.45]">
                Eliminar cuenta
              </span>
              <StatusBadge label="Bloqueado" />
              <ChevronRight aria-hidden className="text-disabled-foreground size-4" />
            </div>
            <Caption>
              Eres la propietaria de {ownerOf.join(" y ")}. Antes de eliminar tu cuenta, transfiere
              la organización a otro administrador desde Configuración › General.
            </Caption>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={showDelete}
              onClick={() => setShowDelete((v) => !v)}
              className="hover:bg-muted/60 flex items-center gap-2 rounded-[10px] px-4 py-[13px] text-left"
            >
              <span className="text-danger-foreground flex-1 text-[14px] leading-[1.45]">
                Eliminar cuenta
              </span>
              <ChevronRight
                aria-hidden
                className={cn(
                  "text-muted-foreground size-4 transition-transform",
                  showDelete && "rotate-90",
                )}
              />
            </button>
            {showDelete && (
              <DeleteForm onDone={() => setShowDelete(false)} action={requestPanelDeletionAction} />
            )}
            <Caption>
              Tus certificados emitidos y los que firmaste siguen verificándose. Soporte de Avala
              confirma la solicitud por correo.
            </Caption>
          </>
        )}
      </Section>
    </div>
  );
}

/* ------------------------------ Obtener ayuda ----------------------------- */

const GUIDES: { title: string; body: string }[] = [
  {
    title: "Pegar un video de YouTube, Drive u OneDrive",
    body: "En Cursos › Contenido, abre el bloque y pega el enlace del video. Avala reconoce YouTube, Vimeo, Drive y OneDrive y lo muestra dentro del aula; los demás enlaces se abren en una pestaña nueva.",
  },
  {
    title: "Un alumno no puede abrir mi archivo de Drive",
    body: "En Drive, abre «Compartir» y en «Acceso general» elige «Cualquier persona con el enlace» como lector. No hace falta volver a pegar el enlace en Avala.",
  },
  {
    title: "Programar las clases en vivo de un grupo",
    body: "Las clases en vivo no van en el contenido del curso: cada grupo tiene su propio horario y su enlace de Zoom, Meet o Teams. Si cambia una fecha o el enlace, avísale a tu organización para que lo actualice en el grupo.",
  },
  {
    title: "Calificar tareas y publicar notas",
    body: "En Pendientes verás las entregas por calificar. Abre una, pon la nota y un comentario, y guarda: el alumno la ve al instante en su aula. Si algo falta, márcala como observada para que la vuelva a enviar.",
  },
];

function HelpTab({ onNavigate }: { onNavigate: () => void }) {
  const whatsappHref = SUPPORT_WHATSAPP ? `https://wa.me/${SUPPORT_WHATSAPP}` : null;
  return (
    <div className="flex flex-col">
      <div className="bg-info-subtle text-info-foreground flex flex-wrap items-center gap-2.5 rounded-[12px] px-3.5 py-3">
        <Info aria-hidden className="size-4 shrink-0" />
        <p className="min-w-[200px] flex-1 text-[12px] leading-[1.4] tracking-[0.01em]">
          Las preguntas de tus alumnos están en Ayuda › Consultas de alumnos. Aquí hablas con el
          equipo de Avala.
        </p>
        <Link
          href="/panel/ayuda"
          onClick={onNavigate}
          className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium leading-[1.3] tracking-[0.01em] hover:underline"
        >
          Ir a Ayuda <ChevronRight aria-hidden className="size-3.5" />
        </Link>
      </div>
      <div className="h-6" />

      <Section title="Habla con el equipo de Avala" first>
        <div className="grid gap-3 sm:grid-cols-2">
          <ChannelCard
            icon={CircleHelp}
            title="WhatsApp"
            body="La forma más rápida. Lunes a viernes, 9:00 a 18:00."
            href={whatsappHref}
          />
          <ChannelCard
            icon={Inbox}
            title="Correo"
            body={`${SUPPORT_EMAIL} · para temas largos o con capturas.`}
            href={`mailto:${SUPPORT_EMAIL}`}
          />
        </div>
      </Section>

      <Section title="Guías rápidas para docentes">
        <div className="border-border divide-border flex flex-col divide-y overflow-hidden rounded-[12px] border">
          {GUIDES.map((g) => (
            <details key={g.title} className="group">
              <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 px-4 py-[13px] [&::-webkit-details-marker]:hidden">
                <span className="text-foreground flex-1 text-[14px] leading-[1.45]">{g.title}</span>
                <ChevronRight
                  aria-hidden
                  className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90"
                />
              </summary>
              <p className="text-muted-foreground px-4 pb-4 text-[14px] leading-[1.45]">{g.body}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section title="Reportar un problema de la plataforma">
        <ReportForm />
      </Section>
    </div>
  );
}

function ChannelCard({
  icon,
  title,
  body,
  href,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  href: string | null;
}) {
  const inner = (
    <>
      <IconTile icon={icon} />
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="text-foreground text-[14px] font-medium leading-[1.3]">{title}</span>
        <Caption>{body}</Caption>
      </div>
    </>
  );
  const cls = "bg-popover border-border flex items-start gap-3 rounded-[12px] border p-4";
  if (!href) return <div className={cls}>{inner}</div>;
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
      className={cn(cls, "hover:border-input transition-colors")}
    >
      {inner}
    </a>
  );
}

function ReportForm() {
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = () =>
    start(async () => {
      let screenshotKey: string | null = null;
      if (file) {
        try {
          screenshotKey = (await uploadFileToR2({ type: "support", file })).fileKey;
        } catch (err) {
          return void toast.error(
            err instanceof Error ? err.message : "No se pudo subir la captura",
          );
        }
      }
      const res = await reportProblemAction(message, screenshotKey);
      if (!res.success) return void toast.error(res.error);
      setMessage("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      toast.success("Recibimos tu reporte. Te escribiremos por correo.");
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-3.5"
    >
      <label htmlFor="panel-reporte" className="sr-only">
        Describe el problema
      </label>
      <textarea
        id="panel-reporte"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="¿Qué pasó y qué esperabas que pasara?"
        className="bg-popover border-border text-foreground placeholder:text-disabled-foreground focus-visible:ring-ring h-24 resize-none rounded-[12px] border px-3.5 py-3 text-[14px] leading-[1.45] outline-none focus-visible:ring-2"
      />
      <div className="flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          id="panel-reporte-captura"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <SmallButton onClick={() => fileRef.current?.click()} disabled={pending}>
          <Upload aria-hidden className="size-3.5" />
          {file ? "Cambiar captura" : "Adjuntar captura"}
        </SmallButton>
        {file && (
          <span className="text-muted-foreground min-w-0 truncate text-[12px] tracking-[0.01em]">
            {file.name}
          </span>
        )}
        <span className="flex-1" />
        <SmallButton primary type="submit" disabled={pending || message.trim().length < 10}>
          {pending ? "Enviando…" : "Enviar"}
        </SmallButton>
      </div>
    </form>
  );
}
