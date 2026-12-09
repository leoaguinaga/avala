"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  CircleCheck,
  FileText,
  Info,
  Link as LinkIcon,
  Menu as GripIcon,
  Paperclip,
  Play,
  PlayCircle,
  Plus,
  Radio,
  Trash2,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/avala/status-badge";
import { useKnownCourse } from "@/components/known-courses";
import { RichEditor } from "@/components/rich/rich-editor";
import { Button } from "@/components/ui/button";
import { Bone, InlineBone, LoadingStatus, TextBone } from "@/components/ui/skeleton";
import {
  RESOURCE_KIND_LABEL,
  detectProvider,
  displayHost,
  embedUrl,
  openHint,
  providerLabel,
  suggestTitle,
  type ResourceKind,
} from "@/lib/resource-links";
import type { RichDoc } from "@/lib/rich-doc";
import { cn } from "@/lib/utils";
import type {
  PreviewGroupOption,
  ResourceEditorData,
} from "@/server/services/teacher-panel.service";
import { deleteResourceAction, saveResourceAction } from "../actions";
import { Breadcrumb, chipClass, Eyebrow, ListCard, PageTitle, PanelGroup } from "./panel-ui";
import { PreviewButton } from "./preview-button";
import { RowMenu } from "./row-menu";

const KINDS: { kind: ResourceKind; label: string }[] = [
  { kind: "DOCUMENT", label: "Material" },
  { kind: "VIDEO", label: "Video" },
  { kind: "LINK", label: "Enlace" },
  { kind: "RECORDING", label: "Grabación" },
];

const KIND_ICON: Record<ResourceKind, LucideIcon> = {
  RECORDING: PlayCircle,
  LIVE: Radio,
  VIDEO: Video,
  DOCUMENT: FileText,
  LINK: LinkIcon,
};

const TRUE_FALSE = ["Verdadero", "Falso"];
const MAX_OPTIONS = 6;
const SHORTCUTS = [
  "«/» bloques",
  "«#» título",
  "«##» subtítulo",
  "«-» lista",
  "«1.» numerada",
  "«>» nota",
];

const FIELD =
  "bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring h-9 w-full min-w-0 rounded-[8px] border px-2.5 text-[14px] outline-none focus-visible:ring-2 disabled:opacity-70";
const LABEL = "text-muted-foreground text-[12px] font-medium tracking-[0.01em]";
const ROW = "flex items-center gap-3 py-2.5 pl-3 pr-2";

type QuestionKind = "SINGLE" | "TRUE_FALSE";
interface DraftAttachment {
  key: string;
  title: string;
  url: string;
}
interface DraftQuestion {
  key: string;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
}

let seq = 0;
const newKey = () => `n${++seq}`;

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function youtubeThumb(url: string | null) {
  const embed = detectProvider(url) === "youtube" ? embedUrl(url) : null;
  const id = embed?.match(/\/embed\/([\w-]{6,})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

function attachmentSub(url: string) {
  const kind = detectProvider(url);
  const source = kind === "pdf" || kind === "web" ? displayHost(url) : providerLabel(url);
  const type = /\.pdf($|\?)/i.test(url)
    ? "PDF"
    : /presentation|slides|\.pptx?/i.test(url)
      ? "Presentación"
      : /spreadsheets|\.xlsx?/i.test(url)
        ? "Hoja de cálculo"
        : /document|\.docx?/i.test(url)
          ? "Documento"
          : null;
  return [source, type].filter(Boolean).join(" · ");
}

function attachmentOpenHint(url: string) {
  switch (detectProvider(url)) {
    case "drive":
    case "docs":
      return "Abre en Drive";
    case "onedrive":
      return "Abre en OneDrive";
    case "youtube":
      return "Abre en YouTube";
    case "vimeo":
      return "Abre en Vimeo";
    case "zoom":
      return "Abre en Zoom";
    case "meet":
      return "Abre en Meet";
    case "teams":
      return "Abre en Teams";
    default:
      return "Abre en pestaña nueva";
  }
}

/**
 * P3r · Editar recurso (Figma 07). Página propia del recurso: enlace y tipo, descripción con el
 * editor tipo Notion, material adjunto y preguntas de repaso (no cuentan para la nota).
 * Con `data = null` es su propio skeleton (norma 1:1 de CLAUDE.md): mismo árbol, huesos donde va
 * el dato.
 */
export function ResourceEditor({
  slug,
  data,
  groups = [],
}: {
  slug: string;
  data: ResourceEditorData | null;
  groups?: PreviewGroupOption[];
}) {
  const known = useKnownCourse(slug);
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [deleting, startDelete] = useTransition();
  const canEdit = data?.canEdit ?? known?.canEdit ?? true;
  const editable = Boolean(data?.canEdit);

  const [title, setTitle] = useState(data?.title ?? "");
  const [kind, setKind] = useState<ResourceKind>(data?.kind ?? "VIDEO");
  const [url, setUrl] = useState(data?.url ?? "");
  const [body, setBody] = useState<RichDoc | null>(data?.body ?? null);
  const [attachments, setAttachments] = useState<DraftAttachment[]>(
    () => data?.attachments.map((a) => ({ key: a.id, title: a.title, url: a.url })) ?? [],
  );
  const [questions, setQuestions] = useState<DraftQuestion[]>(
    () =>
      data?.questions.map((q) => ({
        key: q.id,
        kind: q.kind,
        prompt: q.prompt,
        options: q.options,
        correct: q.correct,
        explanation: q.explanation ?? "",
      })) ?? [],
  );
  const [openQ, setOpenQ] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);

  const snapshot = (v: unknown) => JSON.stringify(v);
  const current = useMemo(
    () => snapshot({ title, kind, url, body, attachments, questions }),
    [title, kind, url, body, attachments, questions],
  );
  // Lo último guardado (o lo que llegó de la BD): «Guardar cambios» se activa al apartarse de esto.
  const [saved, setSaved] = useState(current);
  const dirty = Boolean(data) && current !== saved;

  // Aviso del navegador si se sale con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = () => {
    if (!data) return;
    startSave(async () => {
      const res = await saveResourceAction(data.lessonId, {
        title,
        kind,
        url,
        body,
        attachments: attachments.map(({ title: t, url: u }) => ({ title: t, url: u })),
        questions: questions.map(({ kind: k, prompt, options, correct, explanation }) => ({
          kind: k,
          prompt,
          options,
          correct,
          explanation,
        })),
      });
      if (!res.success) return void toast.error(res.error);
      setSaved(current);
      toast.success("Recurso guardado");
      router.refresh();
    });
  };

  const remove = () => {
    if (!data || !confirm(`¿Eliminar «${data.title}»? Se borran su material y sus preguntas.`))
      return;
    startDelete(async () => {
      const res = await deleteResourceAction(data.lessonId);
      if (!res.success) return void toast.error(res.error);
      setSaved(current);
      toast.success("Recurso eliminado");
      router.push(`/panel/cursos/${slug}/contenido`);
    });
  };

  const courseTitle = data?.courseTitle ?? known?.title;
  const provider = detectProvider(url);
  const KindIcon = KIND_ICON[kind];
  const thumb = youtubeThumb(url);
  const isLive = data?.kind === "LIVE";

  /* ----------------------------- Preguntas ----------------------------- */
  const patchQ = (key: string, patch: Partial<DraftQuestion>) =>
    setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const addQuestion = (k: QuestionKind) => {
    const q: DraftQuestion = {
      key: newKey(),
      kind: k,
      prompt: "",
      options: k === "TRUE_FALSE" ? TRUE_FALSE : ["", ""],
      correct: 0,
      explanation: "",
    };
    setQuestions((qs) => [...qs, q]);
    setOpenQ(q.key);
  };
  const moveItem = <T,>(list: T[], i: number, d: -1 | 1) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    return next;
  };

  return (
    <>
      {!data && <LoadingStatus />}
      <div className="flex flex-col gap-3">
        <Breadcrumb
          items={[
            { label: "Cursos", href: "/panel/cursos" },
            {
              label: courseTitle ?? <InlineBone w="8em" />,
              href: `/panel/cursos/${slug}/contenido`,
            },
            { label: "Contenido", href: `/panel/cursos/${slug}/contenido` },
            { label: data ? data.title : <InlineBone w="9em" /> },
          ]}
        />
        <div className="flex flex-col gap-1.5">
          {data ? (
            <Eyebrow>
              {data.blockTitle} · recurso {data.position} de {data.total} ·{" "}
              {RESOURCE_KIND_LABEL[data.kind]}
            </Eyebrow>
          ) : (
            <TextBone className="text-[14px] leading-[1.45]" w="16em" />
          )}
          <PageTitle
            size="l"
            actions={
              <>
                {data ? (
                  <PreviewButton groups={groups} label="Ver en el aula" />
                ) : (
                  <Button variant="secondary" disabled>
                    <Play aria-hidden className="size-4" />
                    Ver en el aula
                  </Button>
                )}
                {canEdit && (
                  <Button onClick={save} disabled={!dirty || saving}>
                    {saving ? "Guardando…" : "Guardar cambios"}
                  </Button>
                )}
              </>
            }
          >
            {data ? data.title : <InlineBone w="10em" className="max-w-full" />}
          </PageTitle>
        </div>
      </div>

      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {/* Enlace */}
          <PanelGroup
            title="Enlace"
            aside={
              <span className="hidden sm:inline">
                {data ? openHint(url) : <InlineBone w="7em" />}
              </span>
            }
          >
            <ListCard>
              <div className="flex flex-col gap-4 p-4 sm:flex-row">
                <span className="bg-muted relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-[8px] sm:h-[99px] sm:w-[176px]">
                  {data && thumb ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa de YouTube */}
                      <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" />
                      <span className="relative flex size-9 items-center justify-center rounded-[8px] bg-black/70 text-white">
                        <Play aria-hidden className="size-4 fill-current" />
                      </span>
                    </>
                  ) : data ? (
                    <KindIcon aria-hidden className="text-foreground size-[18px]" />
                  ) : (
                    <Bone className="size-[18px]" />
                  )}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <label htmlFor="recurso-titulo" className={LABEL}>
                    Título
                  </label>
                  {data ? (
                    <input
                      id="recurso-titulo"
                      value={title}
                      disabled={!editable}
                      onChange={(e) => setTitle(e.target.value)}
                      className={FIELD}
                    />
                  ) : (
                    <span className={cn(FIELD, "flex items-center")}>
                      <TextBone className="flex-1 text-[14px] leading-[1.3]" w="60%" />
                    </span>
                  )}
                  <label htmlFor="recurso-enlace" className={LABEL}>
                    Enlace
                  </label>
                  <div className={cn(FIELD, "flex items-center gap-2 focus-within:ring-2")}>
                    <LinkIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                    {data ? (
                      <input
                        id="recurso-enlace"
                        type="url"
                        inputMode="url"
                        value={url}
                        disabled={!editable}
                        onChange={(e) => setUrl(e.target.value)}
                        className="min-w-0 flex-1 bg-transparent font-mono text-[14px] font-medium outline-none"
                      />
                    ) : (
                      <TextBone className="flex-1 font-mono text-[14px]" w="70%" />
                    )}
                    {data && provider && provider !== "web" && (
                      <span className="hidden sm:inline-flex">
                        <StatusBadge label={`${providerLabel(url)} detectado`} tone="success" />
                      </span>
                    )}
                  </div>
                  {!isLive && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
                        Tipo
                      </span>
                      {KINDS.map((k) => {
                        const on = Boolean(data) && kind === k.kind;
                        return (
                          <button
                            key={k.kind}
                            type="button"
                            disabled={!editable}
                            aria-pressed={on}
                            onClick={() => setKind(k.kind)}
                            className={chipClass(on)}
                          >
                            {on && <Check aria-hidden className="size-3" strokeWidth={2.5} />}
                            {k.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </ListCard>
          </PanelGroup>

          {/* Descripción */}
          <PanelGroup
            title="Descripción"
            aside={
              editable || !data ? (
                <span className="hidden sm:inline">
                  Escribe, o pulsa «/» para insertar un bloque
                </span>
              ) : null
            }
          >
            <ListCard className="overflow-visible">
              <div className="px-5 pb-6 pt-5 sm:px-6">
                {data ? (
                  <RichEditor
                    initial={data.body}
                    onChange={setBody}
                    editable={editable}
                    label="Descripción del recurso"
                    placeholder="Indicaciones para el alumno. Pulsa «/» para insertar un título, una lista o una nota."
                  />
                ) : (
                  <div className="rich-doc flex min-h-36 flex-col">
                    {["38%", "96%", "72%", "88%", "64%"].map((w, i) => (
                      <TextBone
                        key={i}
                        as="p"
                        w={w}
                        className={
                          i === 0 ? "text-[1.3em] font-semibold leading-[1.25]" : undefined
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
              {(editable || !data) && (
                <div className="border-border bg-card text-muted-foreground hidden flex-wrap gap-x-4 gap-y-1 rounded-b-[var(--radius-md)] border-t px-6 py-2.5 text-[12px] sm:flex">
                  {SHORTCUTS.map((s) => (
                    <span key={s}>{s}</span>
                  ))}
                  <span>Selecciona texto para negrita o enlace</span>
                </div>
              )}
            </ListCard>
          </PanelGroup>

          {/* Material adjunto */}
          <PanelGroup
            title="Material adjunto"
            aside={
              data ? (
                attachments.length ? (
                  plural(attachments.length, "enlace", "enlaces")
                ) : (
                  "PDF, diapositivas u hojas de cálculo"
                )
              ) : (
                <InlineBone w="4em" />
              )
            }
          >
            <ListCard className="divide-border divide-y">
              {data
                ? attachments.map((a, i) => (
                    <div key={a.key} className={ROW}>
                      <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                      <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-[8px]">
                        <Paperclip aria-hidden className="text-foreground size-4" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                        <span className="text-foreground truncate text-[14px]">{a.title}</span>
                        <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                          {attachmentSub(a.url)}
                        </span>
                      </div>
                      <span className="text-muted-foreground hidden shrink-0 text-[12px] tracking-[0.01em] md:inline">
                        {attachmentOpenHint(a.url)}
                      </span>
                      <RowMenu
                        size="sm"
                        label={`Acciones de ${a.title}`}
                        items={[
                          { label: "Abrir enlace", onSelect: () => window.open(a.url, "_blank") },
                          ...(editable
                            ? [
                                {
                                  label: "Subir",
                                  disabled: i === 0,
                                  onSelect: () => setAttachments((l) => moveItem(l, i, -1)),
                                },
                                {
                                  label: "Bajar",
                                  disabled: i === attachments.length - 1,
                                  onSelect: () => setAttachments((l) => moveItem(l, i, 1)),
                                },
                                {
                                  label: "Quitar",
                                  danger: true,
                                  onSelect: () =>
                                    setAttachments((l) => l.filter((x) => x.key !== a.key)),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </div>
                  ))
                : [0, 1].map((i) => (
                    <div key={i} className={ROW}>
                      <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                      <Bone className="size-8 rounded-[8px]" />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                        <TextBone className="text-[14px]" w={i ? "42%" : "56%"} />
                        <TextBone className="text-[12px] tracking-[0.01em]" w="24%" />
                      </div>
                      <TextBone className="hidden text-[12px] tracking-[0.01em] md:block" w="6em" />
                      <Bone className="size-7 rounded-[8px]" />
                    </div>
                  ))}
              {canEdit &&
                (attaching && editable ? (
                  <AttachComposer
                    onAdd={(a) => {
                      setAttachments((l) => [...l, { ...a, key: newKey() }]);
                      setAttaching(false);
                    }}
                    onClose={() => setAttaching(false)}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => setAttaching(true)}
                    className="hover:bg-muted/60 flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors disabled:pointer-events-none"
                  >
                    <Plus aria-hidden className="text-foreground size-4 shrink-0" />
                    <span className="text-foreground text-[14px] font-medium">Adjuntar enlace</span>
                    <span className="flex-1" />
                    <span className="text-muted-foreground hidden text-[12px] md:inline">
                      Drive, OneDrive o cualquier web
                    </span>
                  </button>
                ))}
            </ListCard>
          </PanelGroup>

          {/* Preguntas de repaso */}
          <PanelGroup
            title="Preguntas de repaso"
            aside={
              data ? (
                `${plural(questions.length, "pregunta", "preguntas")} · no cuentan para la nota`
              ) : (
                <InlineBone w="14em" />
              )
            }
          >
            <ListCard className="divide-border divide-y">
              {data
                ? questions.map((q, i) =>
                    openQ === q.key && editable ? (
                      <QuestionForm
                        key={q.key}
                        q={q}
                        n={i + 1}
                        onChange={(patch) => patchQ(q.key, patch)}
                        menu={[
                          { label: "Listo", onSelect: () => setOpenQ(null) },
                          {
                            label: "Subir",
                            disabled: i === 0,
                            onSelect: () => setQuestions((l) => moveItem(l, i, -1)),
                          },
                          {
                            label: "Bajar",
                            disabled: i === questions.length - 1,
                            onSelect: () => setQuestions((l) => moveItem(l, i, 1)),
                          },
                          {
                            label: "Eliminar",
                            danger: true,
                            onSelect: () => setQuestions((l) => l.filter((x) => x.key !== q.key)),
                          },
                        ]}
                      />
                    ) : (
                      <button
                        key={q.key}
                        type="button"
                        onClick={() => setOpenQ(q.key)}
                        disabled={!editable}
                        className={cn(
                          ROW,
                          "hover:bg-muted/60 w-full text-left transition-colors disabled:pointer-events-none",
                        )}
                      >
                        <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                          <span className="text-foreground truncate text-[14px]">
                            {i + 1}. {q.prompt || "Pregunta sin enunciado"}
                          </span>
                          <span className="text-muted-foreground truncate text-[12px] tracking-[0.01em]">
                            {q.kind === "TRUE_FALSE" ? "Verdadero o falso" : "Opción única"} ·
                            respuesta: {q.options[q.correct] || "sin marcar"}
                            {q.explanation.trim() ? " · con explicación" : ""}
                          </span>
                        </span>
                        <span className="text-muted-foreground hidden shrink-0 pr-1 text-[12px] md:inline">
                          {editable ? "Editar" : ""}
                        </span>
                      </button>
                    ),
                  )
                : [0, 1].map((i) => (
                    <div key={i} className={ROW}>
                      <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
                        <TextBone className="text-[14px]" w={i ? "58%" : "66%"} />
                        <TextBone className="text-[12px] tracking-[0.01em]" w="38%" />
                      </span>
                      <TextBone className="hidden pr-1 text-[12px] md:block" w="2.6em" />
                    </div>
                  ))}
              {canEdit && (
                <div className="flex flex-wrap items-center gap-2 px-3.5 py-3">
                  <Plus aria-hidden className="text-foreground size-4 shrink-0" />
                  <span className="text-foreground text-[14px] font-medium">Pregunta</span>
                  <span className="flex-1" />
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => addQuestion("SINGLE")}
                    className={chipClass(false)}
                  >
                    Opción única
                  </button>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => addQuestion("TRUE_FALSE")}
                    className={chipClass(false)}
                  >
                    Verdadero o falso
                  </button>
                </div>
              )}
            </ListCard>
          </PanelGroup>
        </div>

        {/* Lateral */}
        <aside className="flex w-full shrink-0 flex-col gap-4 xl:w-[296px]">
          <PanelGroup title="Este recurso">
            <ListCard className="divide-border divide-y">
              {(
                [
                  ["Bloque", data?.blockTitle],
                  ["Posición", data && `${data.position} de ${data.total}`],
                  ["En el aula", data && openHint(url)],
                  ["Material adjunto", data && plural(attachments.length, "enlace", "enlaces")],
                  ["Repaso", data && plural(questions.length, "pregunta", "preguntas")],
                ] as const
              ).map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center gap-3 px-4 py-2.5 text-[14px] leading-[1.45]"
                >
                  <span className="text-muted-foreground shrink-0">{label}</span>
                  <span className="text-foreground min-w-0 flex-1 truncate text-right">
                    {value ?? <InlineBone w="5em" />}
                  </span>
                </div>
              ))}
            </ListCard>
          </PanelGroup>
          <div className="bg-muted text-muted-foreground flex items-start gap-2.5 rounded-[var(--radius-md)] px-3.5 py-3 text-[12px] leading-[1.45]">
            <Info aria-hidden className="mt-px size-4 shrink-0" />
            <p>
              Las preguntas de repaso no cuentan para la nota ni para el certificado. El alumno
              responde debajo del recurso y ve al instante si acertó, con tu explicación.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={remove}
              disabled={!editable || deleting}
              className="text-danger hover:bg-danger-subtle flex items-center gap-2 self-start rounded-[var(--radius-sm)] px-3.5 py-2.5 text-[14px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-60"
            >
              <Trash2 aria-hidden className="size-4" />
              {deleting ? "Eliminando…" : "Eliminar recurso"}
            </button>
          )}
        </aside>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */

function AttachComposer({
  onAdd,
  onClose,
}: {
  onAdd: (a: { title: string; url: string }) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [touched, setTouched] = useState(false);
  const valid = detectProvider(url) !== null;
  const effectiveTitle = touched ? title : valid ? suggestTitle(url) : "";
  return (
    <form
      className="flex flex-col gap-2.5 p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && effectiveTitle.trim())
          onAdd({ url: url.trim(), title: effectiveTitle.trim() });
      }}
    >
      <label htmlFor="adjunto-enlace" className="sr-only">
        Enlace del adjunto
      </label>
      <div className="bg-popover border-input focus-within:border-ring flex h-10 items-center gap-2.5 rounded-[10px] border-2 px-3">
        <LinkIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
        <input
          id="adjunto-enlace"
          type="url"
          inputMode="url"
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Pega el enlace del PDF, las diapositivas o la hoja de cálculo"
          className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent font-mono text-[14px] font-medium outline-none placeholder:font-sans placeholder:font-normal"
        />
      </div>
      {valid && (
        <>
          <label htmlFor="adjunto-titulo" className="sr-only">
            Nombre del adjunto
          </label>
          <input
            id="adjunto-titulo"
            value={effectiveTitle}
            onChange={(e) => {
              setTouched(true);
              setTitle(e.target.value);
            }}
            placeholder="Cómo lo verá el alumno"
            className={FIELD}
          />
        </>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={!valid || !effectiveTitle.trim()}>
          Adjuntar
        </Button>
      </div>
    </form>
  );
}

function QuestionForm({
  q,
  n,
  onChange,
  menu,
}: {
  q: DraftQuestion;
  n: number;
  onChange: (patch: Partial<DraftQuestion>) => void;
  menu: { label: string; onSelect: () => void; disabled?: boolean; danger?: boolean }[];
}) {
  const setKind = (k: QuestionKind) => {
    if (k === q.kind) return;
    onChange(
      k === "TRUE_FALSE"
        ? { kind: k, options: TRUE_FALSE, correct: 0 }
        : { kind: k, options: ["", ""], correct: 0 },
    );
  };
  const id = `pregunta-${q.key}`;
  return (
    <div className="flex flex-col gap-3 py-3.5 pl-3 pr-2">
      <div className="flex items-center gap-2.5">
        <GripIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
        <span className="text-foreground text-[14px] font-medium">Pregunta {n}</span>
        <button
          type="button"
          aria-pressed={q.kind === "SINGLE"}
          onClick={() => setKind("SINGLE")}
          className={chipClass(q.kind === "SINGLE")}
        >
          Opción única
        </button>
        <button
          type="button"
          aria-pressed={q.kind === "TRUE_FALSE"}
          onClick={() => setKind("TRUE_FALSE")}
          className={chipClass(q.kind === "TRUE_FALSE")}
        >
          Verdadero o falso
        </button>
        <span className="flex-1" />
        <RowMenu size="sm" label={`Acciones de la pregunta ${n}`} items={menu} />
      </div>
      <div className="flex flex-col gap-3 pl-[26px] pr-1.5">
        <label htmlFor={id} className="sr-only">
          Enunciado de la pregunta {n}
        </label>
        <input
          id={id}
          autoFocus={!q.prompt}
          value={q.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
          placeholder={q.kind === "TRUE_FALSE" ? "Escribe una afirmación" : "Escribe la pregunta"}
          className={cn(FIELD, "font-medium")}
        />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="sr-only">Opciones; marca la correcta</legend>
          {q.options.map((o, j) => {
            const ok = q.correct === j;
            return (
              <div
                key={j}
                className={cn(
                  "flex min-h-[38px] items-center gap-2.5 rounded-[8px] border px-2.5",
                  ok ? "border-success bg-success-subtle" : "border-border",
                )}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={ok}
                  aria-label={`Marcar la opción ${j + 1} como correcta`}
                  onClick={() => onChange({ correct: j })}
                  className="flex size-5 shrink-0 items-center justify-center"
                >
                  {ok ? (
                    <CircleCheck aria-hidden className="text-success size-[18px]" />
                  ) : (
                    <span className="border-input size-4 rounded-full border-[1.5px]" />
                  )}
                </button>
                {q.kind === "TRUE_FALSE" ? (
                  <span className="text-foreground flex-1 text-[14px]">{o}</span>
                ) : (
                  <input
                    value={o}
                    aria-label={`Opción ${j + 1}`}
                    onChange={(e) =>
                      onChange({ options: q.options.map((x, k) => (k === j ? e.target.value : x)) })
                    }
                    placeholder={`Opción ${j + 1}`}
                    className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[14px] outline-none"
                  />
                )}
                {ok && (
                  <span className="text-success-foreground shrink-0 text-[12px] font-medium">
                    Correcta
                  </span>
                )}
                {q.kind === "SINGLE" && q.options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Quitar la opción ${j + 1}`}
                    onClick={() =>
                      onChange({
                        options: q.options.filter((_, k) => k !== j),
                        correct: q.correct === j ? 0 : q.correct > j ? q.correct - 1 : q.correct,
                      })
                    }
                    className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {q.kind === "SINGLE" && q.options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={() => onChange({ options: [...q.options, ""] })}
              className="text-muted-foreground hover:text-foreground flex items-center gap-2 self-start px-2.5 py-1 text-[12px]"
            >
              <Plus aria-hidden className="size-3.5" />
              Agregar opción · marca el círculo de la correcta
            </button>
          )}
        </fieldset>
        <label htmlFor={`${id}-explicacion`} className={LABEL}>
          Explicación · el alumno la ve al responder
        </label>
        <textarea
          id={`${id}-explicacion`}
          rows={2}
          value={q.explanation}
          onChange={(e) => onChange({ explanation: e.target.value })}
          placeholder="Por qué esta es la respuesta (opcional)"
          className={cn(FIELD, "h-auto resize-y py-2 leading-[1.45]")}
        />
      </div>
    </div>
  );
}
