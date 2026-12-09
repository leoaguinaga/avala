"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ExternalLink,
  CircleHelp,
  FileText,
  Inbox,
  Menu as MenuIcon,
  Play,
  Search,
  ShieldCheck,
  User,
  type LucideIcon,
} from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import { OrgMark } from "@/components/avala/org-mark";
import { cn } from "@/lib/utils";
import { Bone, TextBone } from "@/components/ui/skeleton";
import { ViewAsStudentDialog } from "./view-as-student-dialog";
import { usePanelAccount } from "./account-dialog";
import { selectOrganizationAction } from "@/features/access/actions";
import type { PreviewGroupOption } from "@/server/services/teacher-panel.service";

export interface PanelSidebarProps {
  org: { name: string; initials: string; accentColor: string; logoUrl: string | null };
  userName: string;
  roleLabel: string;
  pendingCount: number;
  /** Solo la organización: pagos por confirmar (contador de «Pagos»). */
  paymentsCount?: number;
  /** teaches: la organización solo lista en «Mis cursos · también enseña» los que dicta. */
  courses: { slug: string; title: string; teaches?: boolean }[];
  previewGroups: PreviewGroupOption[];
  userEmail: string;
  /** Organizaciones del menú del perfil (PC0) para cambiar de una a otra. */
  orgs: {
    id: string;
    name: string;
    accentColor: string;
    roleLabel: string;
    role: string;
    active: boolean;
  }[];
  /** Dueño o admin: menú «Propietario/Admin» (Pagos, Certificados) en vez del de docente. */
  isOrgAdmin?: boolean;
}

/** Mientras el layout consulta la sesión, la barra se pinta igual con huesos en los datos. */
const LOADING: PanelSidebarProps = {
  org: { name: "", initials: "", accentColor: "", logoUrl: null },
  userName: "",
  roleLabel: "",
  pendingCount: 0,
  courses: [],
  previewGroups: [],
  userEmail: "",
  orgs: [],
};
/** Cursos que se dibujan en «Mis cursos» mientras carga (no se sabe cuántos hay). */
const LOADING_COURSES = 3;

/**
 * Barra lateral del docente (Figma «Barra lateral del panel/Docente», 116:1416): organización,
 * buscador, Trabajo (Pendientes, Cursos, Alumnos), Mis cursos, y abajo Ver como alumno y Ayuda.
 * En móvil se abre como cajón.
 */
export function PanelSidebar({ data }: { data: PanelSidebarProps | null }) {
  const [open, setOpen] = useState(false);
  const loading = data === null;
  const props = data ?? LOADING;
  return (
    <>
      {/* Barra superior móvil */}
      <div className="bg-background sticky top-0 z-30 flex items-center gap-3 px-4 py-3 lg:hidden">
        <button
          type="button"
          aria-label="Abrir menú"
          onClick={() => setOpen(true)}
          className="bg-popover border-border flex size-10 items-center justify-center rounded-[var(--radius-sm)] border"
        >
          <MenuIcon aria-hidden className="size-5" />
        </button>
        {loading ? (
          <>
            <Bone className="size-8 rounded-[9px]" />
            <TextBone className="text-[14px] font-medium" w="120px" />
          </>
        ) : (
          <>
            <OrgMark
              name={props.org.name}
              initials={props.org.initials}
              accentColor={props.org.accentColor}
              logoUrl={props.org.logoUrl}
              size="md"
            />
            <span className="text-foreground truncate text-[14px] font-medium">
              {props.org.name}
            </span>
          </>
        )}
      </div>

      {/* Escritorio */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-[248px] shrink-0 lg:flex">
        <SidebarBody {...props} loading={loading} />
      </aside>

      {/* Cajón móvil */}
      <div
        className={cn(
          "fixed inset-0 z-40 lg:hidden",
          open ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!open}
      >
        <div
          onClick={() => setOpen(false)}
          className={cn(
            "absolute inset-0 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200",
            open ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          className={cn(
            "bg-background absolute inset-y-0 left-0 flex w-[288px] p-4 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
            open ? "translate-x-0" : "-translate-x-full",
          )}
          inert={!open}
        >
          <SidebarBody {...props} loading={loading} onNavigate={() => setOpen(false)} />
        </div>
      </div>
    </>
  );
}

function SidebarBody({
  org,
  userName,
  roleLabel,
  pendingCount,
  courses,
  previewGroups,
  userEmail,
  orgs,
  isOrgAdmin,
  paymentsCount,
  loading,
  onNavigate,
}: PanelSidebarProps & { loading: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const myCourses = isOrgAdmin ? courses.filter((c) => c.teaches) : courses;
  const router = useRouter();
  const [previewOpen, setPreviewOpen] = useState(false);
  const { openAccount } = usePanelAccount();
  const [switching, startSwitch] = useTransition();
  const switchOrg = (id: string, role: string) =>
    startSwitch(async () => {
      const res = await selectOrganizationAction(id, false);
      if (!res.success) return void toast.error(res.error ?? "No se pudo cambiar de organización");
      onNavigate?.();
      router.push(role === "STUDENT" ? "/aula" : "/panel");
      router.refresh();
    });
  const is = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full w-full flex-col gap-3">
      {/* Organización + menú de la cuenta */}
      <Menu.Root>
        <Menu.Trigger className="bg-popover border-border hover:bg-accent/40 data-[popup-open]:bg-accent/40 flex w-full items-center gap-3 rounded-[var(--radius-md)] border px-3 py-[9px] text-left transition-colors">
          {loading ? (
            <Bone className="size-8 rounded-[9px]" />
          ) : (
            <OrgMark
              name={org.name}
              initials={org.initials}
              accentColor={org.accentColor}
              logoUrl={org.logoUrl}
              size="md"
            />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {loading ? (
              <>
                <TextBone className="text-[14px] font-medium leading-[1.3]" w="70%" />
                <TextBone className="text-[12px] leading-[1.4] tracking-[0.01em]" w="85%" />
              </>
            ) : (
              <>
                <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
                  {org.name}
                </span>
                <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
                  {userName} · {roleLabel}
                </span>
              </>
            )}
          </span>
          <ChevronDown aria-hidden className="text-muted-foreground size-3.5" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start" className="z-50">
            <Menu.Popup className="bg-popover border-border flex w-[280px] flex-col rounded-[12px] border p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.14)] outline-none">
              <div className="flex flex-col gap-0.5 p-2.5">
                <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
                  {userName}
                </span>
                <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
                  {userEmail}
                </span>
              </div>
              {orgs.length > 1 && (
                <>
                  <Menu.Separator className="bg-border h-px" />
                  <Menu.Group>
                    <Menu.GroupLabel className="text-muted-foreground px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase leading-[1.3] tracking-[0.08em]">
                      Organizaciones
                    </Menu.GroupLabel>
                    {orgs.map((o) => (
                      <Menu.Item
                        key={o.id}
                        disabled={switching}
                        onClick={() => !o.active && switchOrg(o.id, o.role)}
                        className={cn(
                          "data-[highlighted]:bg-muted flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 outline-none",
                          o.active && "bg-muted",
                        )}
                      >
                        <OrgMark
                          name={o.name}
                          accentColor={o.accentColor}
                          size="sm"
                          className="rounded-[5px]"
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-px">
                          <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
                            {o.name}
                          </span>
                          <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
                            {o.roleLabel}
                          </span>
                        </span>
                        {o.active && (
                          <Check
                            aria-label="Abierta ahora"
                            className="text-foreground size-4 shrink-0"
                          />
                        )}
                      </Menu.Item>
                    ))}
                  </Menu.Group>
                </>
              )}
              <Menu.Separator className="bg-border h-px" />
              <Menu.Item
                onClick={() => {
                  onNavigate?.();
                  openAccount("general");
                }}
                className="data-[highlighted]:bg-muted text-foreground flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-[9px] text-[14px] leading-[1.45] outline-none"
              >
                <User aria-hidden className="size-4" /> Mi cuenta
              </Menu.Item>
              <Menu.Item
                onClick={async () => {
                  await signOut();
                  router.push("/ingresar");
                }}
                className="data-[highlighted]:bg-muted text-danger-foreground flex cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-[9px] text-[14px] leading-[1.45] outline-none"
              >
                <ExternalLink aria-hidden className="size-4" /> Cerrar sesión
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {/* Buscar */}
      <form
        action="/panel/alumnos"
        className="bg-muted flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3"
      >
        <Search aria-hidden className="text-muted-foreground size-[15px] shrink-0" />
        <label htmlFor="panel-buscar" className="sr-only">
          Buscar alumno o DNI
        </label>
        <input
          id="panel-buscar"
          name="q"
          type="search"
          placeholder="Buscar alumno o DNI"
          className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] leading-[1.45] outline-none"
        />
        <kbd className="text-muted-foreground font-sans text-[12px] tracking-[0.01em]">⌘K</kbd>
      </form>

      <nav aria-label="Panel" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <Section title="Trabajo">
          <NavItem
            href="/panel"
            icon={Inbox}
            label="Pendientes"
            active={is("/panel", true) || is("/panel/calificar")}
            count={pendingCount}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/panel/cursos"
            icon={BookOpen}
            label="Cursos"
            active={is("/panel/cursos", true)}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/panel/alumnos"
            icon={User}
            label="Alumnos"
            active={is("/panel/alumnos")}
            onNavigate={onNavigate}
          />
          {isOrgAdmin && (
            <>
              <NavItem
                href="/panel/pagos"
                icon={FileText}
                label="Pagos"
                active={is("/panel/pagos")}
                count={paymentsCount}
                onNavigate={onNavigate}
              />
              <NavItem
                href="/panel/certificados"
                icon={Award}
                label="Certificados"
                active={is("/panel/certificados")}
                onNavigate={onNavigate}
              />
            </>
          )}
        </Section>

        {isOrgAdmin && (
          <>
            <div className="bg-border h-px w-full shrink-0" />
            <Section title="Organización">
              <NavItem
                href="/panel/configuracion"
                icon={ShieldCheck}
                label="Configuración"
                active={is("/panel/configuracion")}
                onNavigate={onNavigate}
              />
              <NavItem
                href="/panel/equipo"
                icon={User}
                label="Equipo"
                active={is("/panel/equipo")}
                onNavigate={onNavigate}
              />
            </Section>
          </>
        )}

        {loading && (
          <>
            <div className="bg-border h-px w-full shrink-0" />
            <Section title="Mis cursos">
              {Array.from({ length: LOADING_COURSES }, (_, i) => (
                <div
                  key={i}
                  className="flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border border-transparent px-2 text-[14px] leading-[1.45]"
                >
                  <Bone className="size-4 rounded-[6px]" />
                  <TextBone className="flex-1" w={["72%", "58%", "66%"][i]} />
                </div>
              ))}
            </Section>
          </>
        )}

        {myCourses.length > 0 && (
          <>
            <div className="bg-border h-px w-full shrink-0" />
            <Section title={isOrgAdmin ? "Mis cursos · también enseña" : "Mis cursos"}>
              {myCourses.map((c) => (
                <Link
                  key={c.slug}
                  href={`/panel/cursos/${c.slug}/contenido`}
                  onClick={onNavigate}
                  aria-current={is(`/panel/cursos/${c.slug}`) ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border px-2 text-[14px] leading-[1.45] transition-colors",
                    is(`/panel/cursos/${c.slug}`)
                      ? "bg-popover border-border text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-popover/60 border-transparent",
                  )}
                >
                  <OrgMark name={org.name} accentColor={org.accentColor} size="xs" />
                  <span className="truncate">{c.title}</span>
                </Link>
              ))}
            </Section>
          </>
        )}

        <div className="flex-1" />

        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className={cn(
              "flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border px-2 text-left text-[14px] leading-[1.45] transition-colors",
              is("/panel/vista-alumno") || previewOpen
                ? "bg-popover border-border text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            <Play aria-hidden className="size-4" />
            Ver como alumno
          </button>
          <NavItem
            href="/panel/ayuda"
            icon={CircleHelp}
            label="Ayuda"
            active={is("/panel/ayuda")}
            onNavigate={onNavigate}
          />
        </div>
      </nav>

      <ViewAsStudentDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        groups={previewGroups}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-muted-foreground px-1 pb-1 text-[12px] leading-[1.4] tracking-[0.01em]">
        {title}
      </p>
      {children}
    </div>
  );
}

function NavItem({
  href,
  icon: Icon,
  label,
  active,
  count,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  count?: number;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border px-2 text-[14px] transition-colors",
        active
          ? "bg-popover border-border text-foreground font-medium leading-[1.3]"
          : "text-muted-foreground hover:text-foreground hover:bg-popover/60 border-transparent leading-[1.45]",
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count != null && count > 0 && (
        <span
          className={cn(
            "flex h-5 min-w-5 items-center justify-center rounded-full px-[7px] text-[12px] font-medium leading-[1.3]",
            // Figma: negro en la sección abierta; blanco con borde en las demás.
            active
              ? "bg-primary text-primary-foreground"
              : "bg-popover border-border text-muted-foreground border",
          )}
        >
          {count}
        </span>
      )}
    </Link>
  );
}
