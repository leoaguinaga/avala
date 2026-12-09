"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { useState } from "react";
import {
  BookOpen,
  Building2,
  ChevronDown,
  CircleHelp,
  Inbox,
  LogOut,
  Menu as MenuIcon,
  Play,
  Search,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import { OrgMark } from "@/components/avala/org-mark";
import { cn } from "@/lib/utils";
import { ViewAsStudentDialog } from "./view-as-student-dialog";
import type { PreviewGroupOption } from "@/server/services/teacher-panel.service";

export interface PanelSidebarProps {
  org: { name: string; initials: string; accentColor: string; logoUrl: string | null };
  userName: string;
  roleLabel: string;
  pendingCount: number;
  courses: { slug: string; title: string }[];
  previewGroups: PreviewGroupOption[];
  canSwitchSpace: boolean;
  /** La organización también entra aquí; le dejamos volver a su panel (pagos, certificados). */
  isOrgAdmin?: boolean;
}

/**
 * Barra lateral del docente (Figma «Barra lateral del panel/Docente», 116:1416): organización,
 * buscador, Trabajo (Pendientes, Cursos, Alumnos), Mis cursos, y abajo Ver como alumno y Ayuda.
 * En móvil se abre como cajón.
 */
export function PanelSidebar(props: PanelSidebarProps) {
  const [open, setOpen] = useState(false);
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
        <OrgMark
          name={props.org.name}
          initials={props.org.initials}
          accentColor={props.org.accentColor}
          logoUrl={props.org.logoUrl}
          size="md"
        />
        <span className="text-foreground truncate text-[14px] font-medium">{props.org.name}</span>
      </div>

      {/* Escritorio */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-[248px] shrink-0 lg:flex">
        <SidebarBody {...props} />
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
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
            className="text-muted-foreground absolute right-2 top-2 flex size-9 items-center justify-center"
          >
            <X aria-hidden className="size-5" />
          </button>
          <SidebarBody {...props} onNavigate={() => setOpen(false)} />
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
  canSwitchSpace,
  isOrgAdmin,
  onNavigate,
}: PanelSidebarProps & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [previewOpen, setPreviewOpen] = useState(false);
  const is = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full w-full flex-col gap-3">
      {/* Organización + menú de la cuenta */}
      <Menu.Root>
        <Menu.Trigger className="bg-popover border-border hover:bg-accent/40 data-[popup-open]:bg-accent/40 flex w-full items-center gap-3 rounded-[var(--radius-md)] border px-3 py-[9px] text-left transition-colors">
          <OrgMark
            name={org.name}
            initials={org.initials}
            accentColor={org.accentColor}
            logoUrl={org.logoUrl}
            size="md"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
              {org.name}
            </span>
            <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
              {userName} · {roleLabel}
            </span>
          </span>
          <ChevronDown aria-hidden className="text-muted-foreground size-3.5" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="z-50">
            <Menu.Popup className="bg-popover border-border w-[248px] rounded-[var(--radius-md)] border p-1 shadow-[0_8px_24px_rgba(28,28,26,0.12)]">
              <Menu.LinkItem
                render={<Link href="/aula/perfil" />}
                className="data-[highlighted]:bg-muted flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
              >
                <User aria-hidden className="size-4" /> Mi cuenta
              </Menu.LinkItem>
              {canSwitchSpace && (
                <Menu.LinkItem
                  render={<Link href="/elegir-espacio" />}
                  className="data-[highlighted]:bg-muted flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
                >
                  <OrgMark name={org.name} accentColor={org.accentColor} size="xs" />
                  Cambiar de organización
                </Menu.LinkItem>
              )}
              <Menu.Item
                onClick={async () => {
                  await signOut();
                  router.push("/ingresar");
                }}
                className="data-[highlighted]:bg-muted text-muted-foreground flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
              >
                <LogOut aria-hidden className="size-4" /> Cerrar sesión
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {/* Buscar */}
      <form
        action="/docente/alumnos"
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

      <nav
        aria-label="Panel docente"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
      >
        <Section title="Trabajo">
          <NavItem
            href="/docente"
            icon={Inbox}
            label="Pendientes"
            active={is("/docente", true) || is("/docente/calificar")}
            count={pendingCount}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/docente/cursos"
            icon={BookOpen}
            label="Cursos"
            active={is("/docente/cursos", true)}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/docente/alumnos"
            icon={User}
            label="Alumnos"
            active={is("/docente/alumnos")}
            onNavigate={onNavigate}
          />
          {isOrgAdmin && (
            <NavItem
              href="/aula"
              icon={Building2}
              label="Panel de la organización"
              active={false}
              onNavigate={onNavigate}
            />
          )}
        </Section>

        {courses.length > 0 && (
          <>
            <div className="bg-border h-px w-full shrink-0" />
            <Section title="Mis cursos">
              {courses.map((c) => (
                <Link
                  key={c.slug}
                  href={`/docente/cursos/${c.slug}`}
                  onClick={onNavigate}
                  aria-current={is(`/docente/cursos/${c.slug}`) ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border px-2 text-[14px] leading-[1.45] transition-colors",
                    is(`/docente/cursos/${c.slug}`)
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
              is("/docente/vista-alumno") || previewOpen
                ? "bg-popover border-border text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            <Play aria-hidden className="size-4" />
            Ver como alumno
          </button>
          <NavItem
            href="/docente/ayuda"
            icon={CircleHelp}
            label="Ayuda"
            active={is("/docente/ayuda")}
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
        <span className="bg-primary text-primary-foreground flex h-5 min-w-5 items-center justify-center rounded-full px-[7px] text-[12px] font-medium leading-[1.3]">
          {count}
        </span>
      )}
    </Link>
  );
}
