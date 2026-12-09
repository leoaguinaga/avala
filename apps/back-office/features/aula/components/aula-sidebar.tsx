"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Menu } from "@base-ui/react/menu";
import {
  Award,
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  House,
  LogOut,
  Menu as MenuIcon,
  Repeat,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { OrgMark } from "@/components/avala/org-mark";
import { AvalaA } from "@/components/avala/brand/avala-marks";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Bone, TextBone } from "@/components/ui/skeleton";
import { useAccountDialog } from "./account-dialog";
import type { AulaShell } from "../types";

/**
 * Barra lateral del alumno (Figma 11): cuenta, Aprendizaje (Inicio, Mis cursos, Calendario, Tareas,
 * Certificados), la lista de sus cursos con la marca de cada organización y, abajo, Ayuda. Sin
 * «Recursos». En móvil, barra superior y cajón.
 */
/** Cursos que se dibujan en «Mis cursos» mientras carga (no se sabe cuántos hay). */
const LOADING_COURSES = 3;

/** `shell` en null: la misma barra con huesos en los datos (skeleton del layout). */
export function AulaSidebar({ shell }: { shell: AulaShell | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="bg-background sticky top-0 z-30 flex items-center gap-3 px-4 py-3 lg:hidden">
        <button
          type="button"
          aria-label="Abrir menú"
          onClick={() => setOpen(true)}
          className="bg-popover border-border flex size-10 items-center justify-center rounded-[var(--radius-sm)] border"
        >
          <MenuIcon aria-hidden className="size-5" />
        </button>
        <AvalaA height={20} />
        <span className="text-foreground truncate text-[14px] font-medium">Mi aula</span>
      </div>

      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-[248px] shrink-0 lg:flex">
        <SidebarBody shell={shell} />
      </aside>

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
            "bg-background absolute inset-y-0 left-0 flex w-[288px] p-4 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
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
          <SidebarBody shell={shell} onNavigate={() => setOpen(false)} />
        </div>
      </div>
    </>
  );
}

function SidebarBody({ shell, onNavigate }: { shell: AulaShell | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { openAccount } = useAccountDialog();
  const is = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full w-full flex-col gap-3">
      <Menu.Root>
        <Menu.Trigger className="bg-popover border-border hover:bg-accent/40 data-[popup-open]:bg-accent/40 flex w-full items-center gap-3 rounded-[var(--radius-md)] border px-3 py-[9px] text-left transition-colors">
          {shell ? (
            <span
              aria-hidden
              className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-medium"
            >
              {shell.user.initials}
            </span>
          ) : (
            <Bone className="size-8 rounded-full" />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {shell ? (
              <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
                {shell.user.name}
              </span>
            ) : (
              <TextBone className="text-[14px] font-medium leading-[1.3]" w="70%" />
            )}
            <span className="text-muted-foreground truncate text-[12px] leading-[1.4] tracking-[0.01em]">
              Alumno
            </span>
          </span>
          <ChevronDown aria-hidden className="text-muted-foreground size-3.5" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="start" className="z-50">
            <Menu.Popup className="bg-popover border-border w-[248px] rounded-[var(--radius-md)] border p-1 shadow-[0_8px_24px_rgba(28,28,26,0.12)]">
              <Menu.Item
                onClick={() => {
                  onNavigate?.();
                  openAccount("general");
                }}
                className="data-[highlighted]:bg-muted flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
              >
                <User aria-hidden className="size-4" /> Mi cuenta
              </Menu.Item>
              {shell?.canSwitchSpace && (
                <Menu.LinkItem
                  render={<Link href="/elegir-espacio" />}
                  className="data-[highlighted]:bg-muted flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[14px] outline-none"
                >
                  <Repeat aria-hidden className="size-4" /> Cambiar de espacio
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

      <nav aria-label="Mi aula" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <Section title="Aprendizaje">
          <NavItem
            href="/aula"
            icon={House}
            label="Inicio"
            active={is("/aula", true)}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/aula/cursos"
            icon={BookOpen}
            label="Mis cursos"
            active={is("/aula/cursos", true)}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/aula/calendario"
            icon={CalendarDays}
            label="Calendario"
            active={is("/aula/calendario")}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/aula/tareas"
            icon={ClipboardList}
            label="Tareas"
            active={is("/aula/tareas")}
            count={shell?.tasksDue}
            onNavigate={onNavigate}
          />
          <NavItem
            href="/aula/certificados"
            icon={Award}
            label="Certificados"
            active={is("/aula/certificados")}
            onNavigate={onNavigate}
          />
        </Section>

        {!shell && (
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

        {shell && shell.courses.length > 0 && (
          <>
            <div className="bg-border h-px w-full shrink-0" />
            <Section title="Mis cursos">
              {shell.courses.map((c) => {
                const href = `/aula/cursos/${c.slug}`;
                const active = is(href);
                return (
                  <Link
                    key={c.slug}
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-3 rounded-[var(--radius-sm)] border px-2 text-[14px] leading-[1.45] transition-colors",
                      active
                        ? "bg-popover border-border text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-popover/60 border-transparent",
                    )}
                  >
                    <OrgMark
                      name={c.org.name}
                      initials={c.org.initials}
                      accentColor={c.org.accentColor}
                      logoUrl={c.org.logoUrl}
                      size="xs"
                    />
                    <span className="truncate">{c.title}</span>
                  </Link>
                );
              })}
            </Section>
          </>
        )}

        <div className="flex-1" />

        <NavItem
          href="/aula/ayuda"
          icon={CircleHelp}
          label="Ayuda"
          active={is("/aula/ayuda")}
          onNavigate={onNavigate}
        />
      </nav>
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
          aria-label={`${count} por entregar`}
          className="bg-primary text-primary-foreground flex h-5 min-w-5 items-center justify-center rounded-full px-[7px] text-[12px] font-medium leading-[1.3]"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
