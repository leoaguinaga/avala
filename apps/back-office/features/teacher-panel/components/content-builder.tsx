"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  FileText,
  Info,
  Link as LinkIcon,
  Menu as GripIcon,
  PlayCircle,
  Radio,
  Plus,
  Upload,
  Video,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { Button } from "@/components/ui/button";
import { BLOCK_NOUN, type BlockLabel } from "@/lib/block-schedule";
import {
  detectProvider,
  displayHost,
  openHint,
  providerLabel,
  suggestKind,
  suggestTitle,
  type ResourceKind,
} from "@/lib/resource-links";
import { cn } from "@/lib/utils";
import type {
  BuilderAssessment,
  BuilderBlock,
  BuilderResource,
  ReadinessItem,
} from "@/server/services/teacher-panel.service";
import {
  addBlockAction,
  addResourceAction,
  deleteBlockAction,
  deleteResourceAction,
  moveResourceAction,
  renameBlockAction,
  renameResourceAction,
  setBlockLabelAction,
  type ActionResult,
} from "../actions";
import {
  addSessionAction,
  deleteSessionAction,
  moveToSessionAction,
  renameSessionAction,
} from "../actions";
import { chipClass } from "./panel-ui";
import { Readiness } from "./readiness";
import { RowMenu } from "./row-menu";

const LABELS: BlockLabel[] = ["WEEK", "UNIT", "MODULE"];

/** Tipos que el docente elige al pegar un enlace. Las clases en vivo van en Grupos. */
const COMPOSER_KINDS: { kind: ResourceKind; label: string }[] = [
  { kind: "DOCUMENT", label: "Material" },
  { kind: "VIDEO", label: "Video" },
  { kind: "LINK", label: "Enlace" },
  { kind: "RECORDING", label: "Grabación" },
];

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

const KIND_ICON: Record<ResourceKind, LucideIcon> = {
  RECORDING: PlayCircle,
  LIVE: Radio,
  VIDEO: Video,
  DOCUMENT: FileText,
  LINK: LinkIcon,
};

function KindIcon({ kind, className }: { kind: ResourceKind; className?: string }) {
  const Icon = KIND_ICON[kind] ?? LinkIcon;
  return <Icon aria-hidden className={className} />;
}

function resourceSub(r: BuilderResource) {
  const provider = providerLabel(r.url);
  const kind =
    r.kind === "VIDEO"
      ? "video"
      : r.kind === "DOCUMENT"
        ? "material"
        : r.kind === "RECORDING"
          ? "grabación"
          : r.kind === "LIVE"
            ? "clase en vivo"
            : null;
  if (provider && provider !== "Enlace web") return [provider, kind].filter(Boolean).join(" · ");
  return displayHost(r.url) ?? "Sin enlace";
}

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, ok?: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (ok) toast.success(ok);
      after?.();
      router.refresh();
    });
  return { pending, run };
}

/**
 * P3 · Constructor de contenido: bloques (semanas, unidades o módulos) con recursos por enlace.
 * Se pega el enlace, Avala reconoce el proveedor y sugiere tipo y título.
 */
export function ContentBuilder({
  courseId,
  slug,
  blockLabel,
  blocks,
  resourceCount,
  assessmentCount,
  readiness,
  canEdit,
}: {
  courseId: string;
  slug: string;
  blockLabel: BlockLabel;
  blocks: BuilderBlock[];
  resourceCount: number;
  assessmentCount: number;
  readiness: ReadinessItem[];
  canEdit: boolean;
}) {
  const { pending, run } = useAction();
  const noun = BLOCK_NOUN[blockLabel];
  const [open, setOpen] = useState<Set<string>>(() => new Set(blocks.slice(0, 2).map((b) => b.id)));
  const [composerFor, setComposerFor] = useState<string | null>(null);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openComposer = (id: string) => {
    setOpen((prev) => new Set(prev).add(id));
    setComposerFor(id);
  };

  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Organizar por */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-[14px]">Organizar por</span>
          {LABELS.map((l) => (
            <button
              key={l}
              type="button"
              disabled={!canEdit || pending}
              aria-pressed={l === blockLabel}
              onClick={() => l !== blockLabel && run(() => setBlockLabelAction(courseId, l))}
              className={chipClass(l === blockLabel)}
            >
              {l === blockLabel && <Check aria-hidden className="size-3" strokeWidth={2.5} />}
              {BLOCK_NOUN[l].many}
            </button>
          ))}
          <span className="flex-1" />
          <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
            {plural(blocks.length, noun.one.toLowerCase(), noun.many.toLowerCase())} ·{" "}
            {plural(resourceCount, "recurso", "recursos")} ·{" "}
            {plural(assessmentCount, "evaluación", "evaluaciones")}
          </span>
        </div>

        {blocks.map((b, i) => (
          <BlockCard
            key={b.id}
            block={b}
            index={i}
            noun={noun.one}
            open={open.has(b.id)}
            onToggle={() => toggle(b.id)}
            composing={composerFor === b.id}
            onCompose={() => openComposer(b.id)}
            onCloseComposer={() => setComposerFor(null)}
            canEdit={canEdit}
            slug={slug}
          />
        ))}

        {blocks.length === 0 && (
          <p className="text-muted-foreground bg-muted border-border rounded-[var(--radius-lg)] border px-4 py-8 text-center text-[14px]">
            El curso aún no tiene {noun.many.toLowerCase()}. Agrega la primera para empezar a pegar
            enlaces.
          </p>
        )}

        <div className="bg-info-subtle text-info-foreground flex items-start gap-3 rounded-[var(--radius-md)] px-4 py-3 text-[14px] leading-[1.45]">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 flex-1">
            Las clases en vivo no van en la plantilla: cada grupo tiene su horario y su enlace de
            Zoom o Meet.{" "}
            <Link href={`/panel/cursos/${slug}/grupos`} className="font-medium underline">
              Ir a Grupos
            </Link>
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => addBlockAction(courseId, `${noun.one} ${blocks.length + 1}`),
                `${noun.one} ${blocks.length + 1} agregada`,
              )
            }
            className="border-input text-foreground hover:bg-muted flex h-14 w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed text-[14px] font-medium transition-colors disabled:opacity-50"
          >
            <Plus aria-hidden className="size-4" />
            Agregar {noun.one.toLowerCase()} {blocks.length + 1}
          </button>
        )}
      </div>

      <Readiness items={readiness} />
    </div>
  );
}

function BlockCard({
  block,
  index,
  noun,
  open,
  onToggle,
  composing,
  onCompose,
  onCloseComposer,
  canEdit,
  slug,
}: {
  slug: string;
  block: BuilderBlock;
  index: number;
  noun: string;
  open: boolean;
  onToggle: () => void;
  composing: boolean;
  onCompose: () => void;
  onCloseComposer: () => void;
  canEdit: boolean;
}) {
  const { pending, run } = useAction();
  const [renaming, setRenaming] = useState(false);
  const [addingSession, setAddingSession] = useState(false);
  const prefix = `${noun} ${index + 1}`;
  const sessions = block.sessions;
  // Sin sesión asignada (recién agregado) = la última sesión del bloque.
  const lastSession = sessions.at(-1)?.id ?? null;
  const sessionOf = (id: string | null) =>
    id && sessions.some((x) => x.id === id) ? id : lastSession;
  const name = block.title.startsWith(prefix) ? block.title : `${prefix} · ${block.title}`;
  const quizzes = block.assessments.filter((a) => a.kind === "QUIZ").length;
  const tasks = block.assessments.filter((a) => a.kind === "TASK").length;
  const summary = [
    plural(block.resources.length, "recurso", "recursos"),
    quizzes ? plural(quizzes, "quiz", "quizzes") : null,
    tasks ? plural(tasks, "tarea", "tareas") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const Chevron = open ? ChevronDown : ChevronRight;
  const hasItems = block.resources.length + block.assessments.length > 0;

  return (
    <section
      className={cn(
        "bg-muted border-border flex w-full flex-col rounded-[var(--radius-lg)] border px-[5px]",
        open && (hasItems || composing) && "pb-[5px]",
      )}
    >
      <header className="flex min-h-[44px] items-center gap-2.5 py-1 pl-2.5 pr-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <Chevron aria-hidden className="text-foreground size-4 shrink-0" />
          {renaming ? null : (
            <span className="text-foreground truncate text-[14px] font-medium leading-[1.3]">
              {name}
            </span>
          )}
          {!renaming && (
            <span className="text-muted-foreground hidden shrink-0 text-[12px] tracking-[0.01em] sm:inline">
              {summary}
            </span>
          )}
        </button>
        {renaming && (
          <form
            className="flex min-w-0 flex-1 items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
              if (!title) return;
              run(
                () => renameBlockAction(block.id, title),
                undefined,
                () => setRenaming(false),
              );
            }}
          >
            <label htmlFor={`bloque-${block.id}`} className="sr-only">
              Nombre del bloque
            </label>
            <input
              id={`bloque-${block.id}`}
              name="title"
              defaultValue={block.title}
              autoFocus
              className="bg-popover border-input focus-visible:ring-ring h-9 min-w-0 flex-1 rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2"
            />
            <Button type="submit" size="sm" disabled={pending}>
              Guardar
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(false)}>
              Cancelar
            </Button>
          </form>
        )}
        {canEdit && !renaming && (
          <>
            <Button variant="ghost" onClick={onCompose}>
              <Plus aria-hidden className="size-5" />
              Recurso
            </Button>
            <RowMenu
              size="sm"
              label={`Acciones de ${name}`}
              items={[
                { label: "Renombrar", onSelect: () => setRenaming(true) },
                {
                  label: sessions.length === 0 ? "Dividir en sesiones" : "Agregar sesión",
                  onSelect: () => {
                    setAddingSession(true);
                    if (!open) onToggle();
                  },
                },
                {
                  label: `Eliminar ${noun.toLowerCase()}`,
                  danger: true,
                  disabled: hasItems,
                  onSelect: () => {
                    if (confirm(`¿Eliminar «${name}»?`)) {
                      run(() => deleteBlockAction(block.id), `${noun} eliminada`);
                    }
                  },
                },
              ]}
            />
          </>
        )}
      </header>

      {open && (hasItems || composing || addingSession || sessions.length > 0) && (
        <div className="bg-popover border-border divide-border flex w-full flex-col divide-y overflow-hidden rounded-[var(--radius-md)] border">
          {(sessions.length === 0 ? [null] : sessions).map((sess, si) => {
            const resources = block.resources.filter(
              (r) => !sess || sessionOf(r.sessionId) === sess.id,
            );
            const assessments = block.assessments.filter(
              (a) => !sess || sessionOf(a.sessionId) === sess.id,
            );
            const others = sessions.filter((x) => x.id !== sess?.id);
            const moveItems = (kind: "lesson" | "assessment", id: string) =>
              canEdit
                ? others.map((o) => ({
                    label: `Mover a ${sessionLabel(sessions, o.id)}`,
                    onSelect: () => run(() => moveToSessionAction({ kind, id }, o.id)),
                  }))
                : [];
            return (
              <div key={sess?.id ?? "unica"} className="divide-border flex flex-col divide-y">
                {sess && (
                  <SessionHeader
                    session={sess}
                    label={`Sesión ${si + 1}`}
                    canEdit={canEdit}
                    count={resources.length + assessments.length}
                  />
                )}
                {resources.map((r, i) => (
                  <ResourceRow
                    key={r.id}
                    resource={r}
                    first={i === 0}
                    last={i === resources.length - 1}
                    canEdit={canEdit}
                    slug={slug}
                    extraMenu={moveItems("lesson", r.id)}
                  />
                ))}
                {assessments.map((a) => (
                  <AssessmentRow key={a.id} assessment={a} menu={moveItems("assessment", a.id)} />
                ))}
                {sess && resources.length + assessments.length === 0 && (
                  <p className="text-muted-foreground px-4 py-3 text-[13px]">
                    Sin recursos todavía. Usa «Mover a…» en el menú de un recurso o agrega uno nuevo
                    (entra en la última sesión).
                  </p>
                )}
              </div>
            );
          })}
          {addingSession && (
            <form
              className="flex flex-wrap items-center gap-2 px-3 py-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
                if (!title) return;
                run(
                  () => addSessionAction(block.id, title),
                  sessions.length === 0
                    ? "Creaste la primera sesión con los recursos del bloque"
                    : "Sesión agregada",
                  () => setAddingSession(false),
                );
              }}
            >
              <label
                htmlFor={`sesion-nueva-${block.id}`}
                className="text-foreground text-[13px] font-medium"
              >
                Sesión {sessions.length + 1}
              </label>
              <input
                id={`sesion-nueva-${block.id}`}
                name="title"
                autoFocus
                placeholder={sessions.length === 0 ? block.title : "Nombre de la sesión"}
                defaultValue={sessions.length === 0 ? block.title.replace(/^\S+ \d+ · /, "") : ""}
                className="bg-popover border-input focus-visible:ring-ring h-9 min-w-[160px] flex-1 rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2"
              />
              <Button type="submit" size="sm" disabled={pending}>
                Agregar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setAddingSession(false)}
              >
                Cancelar
              </Button>
              {sessions.length === 0 && (
                <p className="text-muted-foreground w-full text-[12px] tracking-[0.01em]">
                  Los recursos actuales pasan a esta primera sesión. Luego agrega la segunda y mueve
                  lo que corresponda.
                </p>
              )}
            </form>
          )}
          {composing && <Composer moduleId={block.id} target={prefix} onClose={onCloseComposer} />}
        </div>
      )}
    </section>
  );
}

function ResourceRow({
  resource: r,
  first,
  last,
  canEdit,
  slug,
  extraMenu = [],
}: {
  slug: string;
  resource: BuilderResource;
  first: boolean;
  last: boolean;
  canEdit: boolean;
  extraMenu?: { label: string; onSelect: () => void }[];
}) {
  const { pending, run } = useAction();
  const [renaming, setRenaming] = useState(false);

  return (
    <div className={cn("flex items-center gap-3 py-2.5 pl-3 pr-2", pending && "opacity-60")}>
      <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
      <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-[8px]">
        <KindIcon kind={r.kind} className="text-foreground size-4" />
      </span>
      {renaming ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
            if (title) {
              run(
                () => renameResourceAction(r.id, title),
                undefined,
                () => setRenaming(false),
              );
            }
          }}
        >
          <label htmlFor={`recurso-${r.id}`} className="sr-only">
            Título del recurso
          </label>
          <input
            id={`recurso-${r.id}`}
            name="title"
            defaultValue={r.title}
            autoFocus
            className="bg-popover border-input focus-visible:ring-ring h-9 min-w-0 flex-1 rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2"
          />
          <Button type="submit" size="sm" disabled={pending}>
            Guardar
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <Link
          href={`/panel/cursos/${slug}/recursos/${r.id}`}
          className="group/recurso flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]"
        >
          <span className="text-foreground truncate text-[14px] underline-offset-4 group-hover/recurso:underline">
            {r.title}
          </span>
          <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
            {resourceSub(r)}
          </span>
        </Link>
      )}
      {!renaming && (
        <span className="text-muted-foreground hidden shrink-0 text-[12px] tracking-[0.01em] md:inline">
          {openHint(r.url)}
        </span>
      )}
      <RowMenu
        size="sm"
        label={`Acciones de ${r.title}`}
        items={[
          ...(r.url
            ? [{ label: "Abrir enlace", onSelect: () => window.open(r.url!, "_blank") }]
            : []),
          ...(canEdit
            ? [
                { label: "Editar", href: `/panel/cursos/${slug}/recursos/${r.id}` },
                { label: "Renombrar", onSelect: () => setRenaming(true) },
                {
                  label: "Subir",
                  disabled: first,
                  onSelect: () => run(() => moveResourceAction(r.id, "up")),
                },
                {
                  label: "Bajar",
                  disabled: last,
                  onSelect: () => run(() => moveResourceAction(r.id, "down")),
                },
                ...extraMenu,
                {
                  label: "Eliminar",
                  danger: true,
                  onSelect: () => {
                    if (confirm(`¿Eliminar «${r.title}»?`)) {
                      run(() => deleteResourceAction(r.id), "Recurso eliminado");
                    }
                  },
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

function AssessmentRow({
  assessment: a,
  menu = [],
}: {
  assessment: BuilderAssessment;
  menu?: { label: string; onSelect: () => void }[];
}) {
  const isTask = a.kind === "TASK";
  return (
    <div className="flex items-center gap-3 py-2.5 pl-3 pr-2">
      <span className="size-4 shrink-0" />
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-[8px]",
          isTask ? "bg-warning-subtle" : "bg-muted",
        )}
      >
        {isTask ? (
          <Upload aria-hidden className="text-warning-foreground size-4" />
        ) : (
          <CircleCheck aria-hidden className="text-foreground size-4" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
        <span className="text-foreground truncate text-[14px]">{a.title}</span>
        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
          {isTask
            ? `Entrega en Avala${a.required ? " · obligatoria para certificar" : ""}`
            : `Quiz · nota mínima ${a.passingScore}/20`}
        </span>
      </div>
      {isTask && a.required && <StatusBadge label="Obligatoria" tone="warning" />}
      <span className="text-muted-foreground hidden shrink-0 text-[12px] tracking-[0.01em] md:inline">
        {isTask ? "Tarea" : "Quiz"}
      </span>
      {menu.length > 0 ? (
        <RowMenu size="sm" label={`Acciones de ${a.title}`} items={menu} />
      ) : (
        <span className="size-7 shrink-0" />
      )}
    </div>
  );
}

function sessionLabel(sessions: { id: string; title: string }[], id: string) {
  const i = sessions.findIndex((x) => x.id === id);
  return `sesión ${i + 1} · ${sessions[i]?.title ?? ""}`;
}

/** Cabecera de una sesión dentro del bloque (plan 006): nombre, renombrar y eliminar. */
function SessionHeader({
  session,
  label,
  canEdit,
  count,
}: {
  session: { id: string; title: string };
  label: string;
  canEdit: boolean;
  count: number;
}) {
  const { pending, run } = useAction();
  const [renaming, setRenaming] = useState(false);
  return (
    <div className="bg-muted/50 flex min-h-10 items-center gap-2 py-1 pl-4 pr-2">
      {renaming ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const title = String(new FormData(e.currentTarget).get("title") ?? "").trim();
            if (title) {
              run(
                () => renameSessionAction(session.id, title),
                undefined,
                () => setRenaming(false),
              );
            }
          }}
        >
          <label htmlFor={`sesion-${session.id}`} className="sr-only">
            Nombre de la sesión
          </label>
          <input
            id={`sesion-${session.id}`}
            name="title"
            defaultValue={session.title}
            autoFocus
            className="bg-popover border-input focus-visible:ring-ring h-8 min-w-0 flex-1 rounded-[8px] border px-2.5 text-[13px] outline-none focus-visible:ring-2"
          />
          <Button type="submit" size="sm" disabled={pending}>
            Guardar
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[13px] leading-[1.3]">
          <span className="text-muted-foreground font-mono text-[12px]">{label}</span>{" "}
          <span className="text-foreground font-medium">{session.title}</span>
          <span className="text-muted-foreground text-[12px]"> · {count}</span>
        </span>
      )}
      {canEdit && !renaming && (
        <RowMenu
          size="sm"
          label={`Acciones de ${label}`}
          items={[
            { label: "Renombrar", onSelect: () => setRenaming(true) },
            {
              label: "Eliminar sesión",
              danger: true,
              onSelect: () => {
                if (
                  confirm(
                    `¿Eliminar «${session.title}»? Sus recursos pasan a la sesión de al lado; no se borra nada.`,
                  )
                ) {
                  run(() => deleteSessionAction(session.id), "Sesión eliminada");
                }
              },
            },
          ]}
        />
      )}
    </div>
  );
}

function Composer({
  moduleId,
  target,
  onClose,
}: {
  moduleId: string;
  target: string;
  onClose: () => void;
}) {
  const { pending, run } = useAction();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [kind, setKind] = useState<ResourceKind | null>(null);

  const provider = detectProvider(url);
  const valid = provider !== null;
  const suggested = valid ? suggestKind(url) : "LINK";
  const effectiveKind: ResourceKind = kind ?? (suggested === "LIVE" ? "LINK" : suggested);
  const effectiveTitle = titleTouched ? title : valid ? suggestTitle(url) : "";

  return (
    <form
      className="bg-card flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !effectiveTitle.trim()) return;
        run(
          () =>
            addResourceAction(moduleId, {
              title: effectiveTitle.trim(),
              kind: effectiveKind,
              url: url.trim(),
            }),
          `Agregado a ${target}`,
          onClose,
        );
      }}
    >
      <div className="bg-popover border-input focus-within:border-ring flex h-11 items-center gap-2.5 rounded-[10px] border-2 px-3">
        <LinkIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
        <label htmlFor={`enlace-${moduleId}`} className="sr-only">
          Enlace del recurso
        </label>
        <input
          id={`enlace-${moduleId}`}
          type="url"
          inputMode="url"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Pega un enlace de Drive, YouTube, Vimeo o cualquier web"
          className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent font-mono text-[14px] font-medium outline-none placeholder:font-sans placeholder:font-normal"
        />
        {valid && (
          <StatusBadge
            label={provider === "web" ? "Enlace web" : `${providerLabel(url)} detectado`}
            tone="success"
          />
        )}
      </div>

      {valid && (
        <>
          <div className="flex items-center gap-3">
            <span className="bg-muted flex h-[54px] w-24 shrink-0 items-center justify-center rounded-[8px]">
              <KindIcon kind={effectiveKind} className="text-foreground size-[18px]" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <label htmlFor={`titulo-${moduleId}`} className="sr-only">
                Título del recurso
              </label>
              <input
                id={`titulo-${moduleId}`}
                value={effectiveTitle}
                onChange={(e) => {
                  setTitleTouched(true);
                  setTitle(e.target.value);
                }}
                placeholder="Título del recurso"
                className="bg-popover border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-ring h-9 w-full rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2"
              />
              <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                {effectiveTitle
                  ? "Título tomado del enlace · puedes editarlo"
                  : "Escribe cómo verá el alumno este recurso"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground text-[12px] tracking-[0.01em]">Tipo</span>
            {COMPOSER_KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                aria-pressed={effectiveKind === k.kind}
                onClick={() => setKind(k.kind)}
                className={chipClass(effectiveKind === k.kind)}
              >
                {effectiveKind === k.kind && (
                  <Check aria-hidden className="size-3" strokeWidth={2.5} />
                )}
                {k.label}
              </button>
            ))}
            <span className="flex-1" />
            <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
              {openHint(url)}
            </span>
          </div>
        </>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || !effectiveTitle.trim() || pending}>
          {pending ? "Agregando…" : `Agregar a ${target}`}
        </Button>
      </div>
    </form>
  );
}
