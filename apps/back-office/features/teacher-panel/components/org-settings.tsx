"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { AlertTriangle, Award, FileText, Plus, ShieldCheck, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { BadgeBone, Bone, InlineBone, TextBone } from "@/components/ui/skeleton";
import { uploadFileToR2 } from "@/lib/upload";
import { cn } from "@/lib/utils";
import {
  deleteSignerAction,
  saveBrandAction,
  saveGeneralAction,
  savePaymentsSettingsAction,
  saveSignerAction,
  slugAvailableAction,
  transferOrganizationAction,
} from "../settings-actions";
import { Eyebrow, LinkTabs, ListCard, PageTitle, PanelGroup, type TabItem } from "./panel-ui";
import { Checkbox } from "./payments-to-confirm";
import type { OrgSettings, OrgSigner, SettingsTab } from "@/server/services/org-settings.service";

/**
 * Configuración de la organización (Figma 07 · P9g General, P9 Marca, P9p Pagos, P9c Certificados).
 * Con `settings = null` es su propio skeleton: el mismo árbol, con huesos donde va el dato.
 */

const TABS: { key: SettingsTab; label: string; icon: TabItem["icon"] }[] = [
  { key: "general", label: "General", icon: FileText },
  { key: "marca", label: "Marca", icon: Award },
  { key: "pagos", label: "Pagos", icon: FileText },
  { key: "certificados", label: "Certificados", icon: ShieldCheck },
];

/** Lo que el skeleton sabe por el marco (sin la BD). */
export interface SettingsHints {
  isOwner: boolean;
  signers: number;
  /** Color de la organización: decide si sale el aviso de contraste (Marca). */
  accentColor: string;
}

/** Colores de la paleta (P9 Marca); se puede escribir cualquier otro. */
const PALETTE = ["#E8590C", "#0F5F5C", "#1D4ED8", "#7C3AED", "#B91C1C", "#15803D"];
const RESERVATION = "48 horas";
const CODE_FORMAT = "AVL-XXXX-XXXX";

export function OrgSettingsView({
  tab,
  settings,
  hints,
}: {
  tab: SettingsTab;
  settings: OrgSettings | null;
  hints?: SettingsHints;
}) {
  const s = settings;
  const form = useSettingsForm(tab, s);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle
          actions={
            <Button
              disabled={!s || !form.dirty || form.pending || tab === "certificados"}
              onClick={form.save}
            >
              Guardar cambios
            </Button>
          }
        >
          Configuración
        </PageTitle>
      </div>
      <LinkTabs
        label="Secciones de la configuración"
        items={TABS.map((t) => ({
          href:
            t.key === "general" ? "/panel/configuracion" : `/panel/configuracion?seccion=${t.key}`,
          label: t.label,
          icon: t.icon,
          active: t.key === tab,
        }))}
      />
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
          {tab === "general" && (
            <GeneralForm
              s={s}
              form={form}
              isOwner={s?.isOwner ?? hints?.isOwner ?? false}
              transferTo={s?.transferTo}
            />
          )}
          {tab === "marca" && <BrandForm s={s} form={form} hintColor={hints?.accentColor} />}
          {tab === "pagos" && <PaymentsForm s={s} form={form} />}
          {tab === "certificados" && <CertificatesForm s={s} signers={hints?.signers ?? 2} />}
        </div>
        <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[340px]">
          {tab === "general" && <GeneralPreview v={s ? form.values : null} />}
          {tab === "marca" && <BrandPreview v={s ? form.values : null} name={s?.general.name} />}
          {tab === "pagos" && <PaymentsPreview v={s ? form.values : null} />}
          {tab === "certificados" && <CertificatePreview s={s} />}
        </aside>
      </div>
    </>
  );
}

/* --------------------------------- Formulario --------------------------------- */

type Values = Record<string, string>;

function initialValues(tab: SettingsTab, s: OrgSettings | null): Values {
  if (!s) return {};
  if (tab === "general") return { ...s.general };
  if (tab === "marca")
    return {
      logoUrl: s.brand.logoUrl ?? "",
      accentColor: s.brand.accentColor.toUpperCase(),
      slug: s.brand.slug,
    };
  if (tab === "pagos") {
    const { nextReceipt: _n, ...rest } = s.payments;
    void _n;
    return rest;
  }
  return {};
}

function useSettingsForm(tab: SettingsTab, s: OrgSettings | null) {
  const router = useRouter();
  const initial = initialValues(tab, s);
  const key = JSON.stringify(initial);
  const [base, setBase] = useState(key);
  const [values, setValues] = useState<Values>(initial);
  if (key !== base) {
    setBase(key);
    setValues(initial);
  }
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(values) !== key;

  const save = () =>
    start(async () => {
      const action =
        tab === "general"
          ? saveGeneralAction
          : tab === "marca"
            ? saveBrandAction
            : savePaymentsSettingsAction;
      const res = await action(values);
      if (res.success) {
        toast.success("Cambios guardados.");
        router.refresh();
      } else toast.error(res.error);
    });

  return {
    values,
    dirty,
    pending,
    save,
    set: (k: string, v: string) => setValues((prev) => ({ ...prev, [k]: v })),
  };
}

type Form = ReturnType<typeof useSettingsForm>;

/* --------------------------------- Piezas --------------------------------- */

export const INPUT =
  "bg-popover border-input text-foreground placeholder:text-muted-foreground focus-visible:ring-ring flex h-11 w-full min-w-0 items-center rounded-[var(--radius-sm)] border px-3 text-[15px] outline-none focus-visible:ring-2";
const READONLY = "bg-muted text-muted-foreground cursor-default";

export function Field({
  label,
  hint,
  className,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className="text-foreground text-[14px] font-medium leading-[1.45]">
        {label}
      </label>
      {children}
      {hint && (
        <p className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">{hint}</p>
      )}
    </div>
  );
}

/** Campo de texto; sin datos (skeleton) es la misma caja con un hueso. */
function TextField({
  id,
  label,
  hint,
  form,
  loaded,
  className,
  readOnly,
  value,
  mono,
  placeholder,
  w = "55%",
  inputMode,
  disabled,
}: {
  id: string;
  label: string;
  hint?: string;
  form?: Form;
  loaded: boolean;
  className?: string;
  /** Valor fijo (solo lectura). */
  readOnly?: boolean;
  value?: string;
  mono?: boolean;
  placeholder?: string;
  w?: string;
  inputMode?: "numeric" | "tel" | "email";
  /** Medio de pago apagado: el campo se ve pero no se edita. */
  disabled?: boolean;
}) {
  const fieldId = `cfg-${id}`;
  return (
    <Field label={label} hint={hint} className={className} htmlFor={fieldId}>
      {!loaded ? (
        <div className={cn(INPUT, readOnly && READONLY)}>
          <TextBone className="text-[15px] leading-[1.45]" w={w} />
        </div>
      ) : (
        <input
          id={fieldId}
          readOnly={readOnly}
          disabled={disabled}
          value={readOnly ? (value ?? "") : (form?.values[id] ?? "")}
          onChange={(e) => form?.set(id, e.target.value)}
          placeholder={placeholder}
          inputMode={inputMode}
          className={cn(INPUT, (readOnly || disabled) && READONLY, mono && "font-mono text-[14px]")}
        />
      )}
    </Field>
  );
}

function FormCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <ListCard className={cn("grid grid-cols-1 gap-x-4 gap-y-5 p-4 sm:grid-cols-2", className)}>
      {children}
    </ListCard>
  );
}

function PreviewList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <ListCard className="flex flex-col gap-4 px-8 py-6">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5">
          <span className="text-muted-foreground text-[14px] leading-[1.45]">{k}</span>
          <span className="text-foreground truncate text-[14px] font-medium leading-[1.45]">
            {v}
          </span>
        </div>
      ))}
    </ListCard>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground px-2 text-[12px] leading-[1.45] tracking-[0.01em]">
    {children}
  </p>
);

const orDash = (v: string | undefined) => (v ? v : "—");

/* --------------------------------- P9g · General --------------------------------- */

function GeneralForm({
  s,
  form,
  isOwner,
  transferTo,
}: {
  s: OrgSettings | null;
  form: Form;
  isOwner: boolean;
  transferTo?: OrgSettings["transferTo"];
}) {
  const loaded = !!s;
  const [dialog, setDialog] = useState<"transfer" | "delete" | null>(null);
  return (
    <>
      <PanelGroup title="Datos de la organización">
        <FormCard>
          <TextField
            id="name"
            label="Nombre comercial"
            hint="Aparece en la página pública, el aula y los certificados."
            form={form}
            loaded={loaded}
          />
          <TextField id="legalName" label="Razón social" form={form} loaded={loaded} />
          <TextField id="ruc" label="RUC" form={form} loaded={loaded} inputMode="numeric" w="40%" />
          <TextField
            id="foundedYear"
            label="Año de fundación"
            form={form}
            loaded={loaded}
            inputMode="numeric"
            w="15%"
          />
          <TextField
            id="tagline"
            label="Lema"
            hint="Máximo 90 caracteres. Se muestra bajo el nombre en tu página."
            form={form}
            loaded={loaded}
            className="sm:col-span-2"
            w="45%"
          />
          <TextField id="city" label="Ciudad" form={form} loaded={loaded} w="20%" />
          <TextField id="address" label="Sede" form={form} loaded={loaded} />
        </FormCard>
      </PanelGroup>

      <PanelGroup title="Contacto">
        <FormCard>
          <TextField
            id="contactEmail"
            label="Correo de contacto"
            form={form}
            loaded={loaded}
            inputMode="email"
          />
          <TextField
            id="contactPhone"
            label="Teléfono o WhatsApp"
            hint="Los alumnos lo ven en la página pública y en la mesa de ayuda."
            form={form}
            loaded={loaded}
            inputMode="tel"
            w="35%"
          />
        </FormCard>
      </PanelGroup>

      {isOwner && (
        <PanelGroup
          title="Solo el propietario"
          aside={<StatusBadge tone="warning" label="Propietario" />}
        >
          <ListCard className="divide-border divide-y">
            <OwnerRow
              title="Transferir la organización"
              text="Otra persona del equipo pasa a ser la propietaria. Tú quedas como administrador."
              action={
                <Button
                  variant="secondary"
                  disabled={!loaded}
                  onClick={() => setDialog("transfer")}
                >
                  Transferir
                </Button>
              }
            />
            <OwnerRow
              title="Eliminar la organización"
              text="Se cierra el aula y la página pública. Los certificados emitidos siguen verificables."
              action={
                <Button variant="secondary" disabled={!loaded} onClick={() => setDialog("delete")}>
                  Eliminar…
                </Button>
              }
            />
          </ListCard>
        </PanelGroup>
      )}

      <TransferDialog
        open={dialog === "transfer"}
        members={transferTo ?? []}
        onClose={() => setDialog(null)}
      />
      <DeleteOrgDialog open={dialog === "delete"} onClose={() => setDialog(null)} />
    </>
  );
}

function OwnerRow({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-foreground text-[14px] font-medium">{title}</span>
        <span className="text-muted-foreground text-[12px] tracking-[0.01em]">{text}</span>
      </div>
      {action}
    </div>
  );
}

function GeneralPreview({ v }: { v: Values | null }) {
  const bone = (w: string) => <InlineBone w={w} />;
  return (
    <>
      <PanelGroup title="Así se ve en tu página pública">
        <PreviewList
          rows={[
            ["Nombre", v ? orDash(v.name) : bone("9em")],
            ["Lema", v ? orDash(v.tagline) : bone("14em")],
            [
              "Ciudad",
              v
                ? [v.city, v.foundedYear && `desde ${v.foundedYear}`].filter(Boolean).join(" · ") ||
                  "—"
                : bone("7em"),
            ],
            [
              "Contacto",
              v
                ? [v.contactEmail, v.contactPhone].filter(Boolean).join(" · ") || "—"
                : bone("15em"),
            ],
          ]}
        />
      </PanelGroup>
      <Note>Los datos fiscales también aparecen en los recibos de pago.</Note>
    </>
  );
}

function TransferDialog({
  open,
  members,
  onClose,
}: {
  open: boolean;
  members: OrgSettings["transferTo"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [pending, start] = useTransition();
  const target = members.find((m) => m.memberId === choice);
  const submit = () =>
    start(async () => {
      const res = await transferOrganizationAction(choice);
      if (res.success) {
        toast.success(`${target?.name} ahora es propietario.`);
        onClose();
        router.refresh();
      } else toast.error(res.error);
    });
  return (
    <SmallDialog
      open={open}
      onClose={onClose}
      title="Transferir la organización"
      description="Elige quién del equipo pasa a ser propietario. Tú quedarás como administrador."
    >
      {members.length === 0 ? (
        <p className="text-muted-foreground text-[14px] leading-[1.45]">
          Primero invita a alguien desde{" "}
          <Link href="/panel/equipo" className="text-link hover:underline">
            Equipo
          </Link>
          .
        </p>
      ) : (
        <Field label="Nuevo propietario" htmlFor="cfg-transfer">
          <select
            id="cfg-transfer"
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            className={INPUT}
          >
            <option value="">Elige a alguien</option>
            {members.map((m) => (
              <option key={m.memberId} value={m.memberId}>
                {m.name} · {m.roleLabel}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex justify-end gap-3">
        <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
        <Button disabled={!choice || pending} onClick={submit}>
          Transferir
        </Button>
      </div>
    </SmallDialog>
  );
}

/** Eliminar no se hace solo: cerrar la org conserva la verificación de los certificados emitidos. */
function DeleteOrgDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <SmallDialog
      open={open}
      onClose={onClose}
      title="Eliminar la organización"
      description="La cerramos contigo para no perder nada que deba quedar: los certificados emitidos siguen verificables."
    >
      <p className="text-muted-foreground text-[14px] leading-[1.45]">
        Escríbenos desde Ayuda › Soporte de Avala y te confirmamos los pasos.
      </p>
      <div className="flex justify-end gap-3">
        <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
        <Link
          href="/panel/ayuda?vista=soporte"
          onClick={onClose}
          className={buttonVariants({ variant: "destructive" })}
        >
          Escribir a soporte
        </Link>
      </div>
    </SmallDialog>
  );
}

/* --------------------------------- P9 · Marca --------------------------------- */

function luminance(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
/** Contraste del blanco sobre el color (WCAG). */
const whiteContrast = (hex: string) => 1.05 / (luminance(hex) + 0.05);
const validHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

function fileName(url: string) {
  try {
    const u = new URL(url, "http://x");
    return decodeURIComponent(
      u.searchParams.get("key")?.split("/").pop() ?? u.pathname.split("/").pop() ?? url,
    );
  } catch {
    return url;
  }
}

function BrandForm({
  s,
  form,
  hintColor,
}: {
  s: OrgSettings | null;
  form: Form;
  hintColor?: string;
}) {
  const loaded = !!s;
  const v = form.values;
  const known = loaded || !!hintColor;
  const color =
    loaded && validHex(v.accentColor ?? "")
      ? v.accentColor!
      : (s?.brand.accentColor ?? hintColor ?? "#2A2A28");
  const contrast = whiteContrast(color);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // Última dirección revisada en el servidor; el estado se deriva de ella.
  const [checked, setChecked] = useState<{ slug: string; free: boolean } | null>(null);
  const slugState: "ok" | "taken" | "checking" =
    !loaded || !v.slug || v.slug === s?.brand.slug
      ? "ok"
      : checked?.slug !== v.slug
        ? "checking"
        : checked.free
          ? "ok"
          : "taken";

  useEffect(() => {
    if (!loaded || !v.slug || v.slug === s?.brand.slug) return;
    const slug = v.slug;
    const t = setTimeout(
      async () => setChecked({ slug, free: await slugAvailableAction(slug) }),
      400,
    );
    return () => clearTimeout(t);
  }, [loaded, v.slug, s?.brand.slug]);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const { publicUrl } = await uploadFileToR2({ type: "logo", file });
      form.set("logoUrl", publicUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el logo");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <PanelGroup title="Logo">
        <ListCard className="flex flex-wrap items-center gap-4 p-4">
          {loaded ? (
            <span
              className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-md)] text-[22px] font-medium text-white"
              style={{ background: v.logoUrl ? undefined : color }}
            >
              {v.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- logo subido por la organización
                <img src={v.logoUrl} alt="Logo actual" className="size-full object-contain" />
              ) : (
                s.brand.initials || s.general.name.slice(0, 2).toUpperCase()
              )}
            </span>
          ) : (
            <Bone className="size-16 rounded-[var(--radius-md)]" />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-foreground truncate text-[14px] font-medium leading-[1.45]">
              {!loaded ? (
                <TextBone w="10em" />
              ) : v.logoUrl ? (
                fileName(v.logoUrl)
              ) : (
                "Sin logo: se usan tus iniciales"
              )}
            </span>
            <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
              PNG o WEBP con fondo transparente, mínimo 256 px.
            </span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            hidden
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <Button
            variant="secondary"
            disabled={!loaded || uploading}
            onClick={() => fileRef.current?.click()}
          >
            <Upload aria-hidden className="size-4" />
            {uploading ? "Subiendo…" : "Cambiar"}
          </Button>
        </ListCard>
      </PanelGroup>

      <PanelGroup title="Color de la organización">
        <ListCard className="flex flex-col gap-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Usar el color ${c}`}
                aria-pressed={loaded && color === c}
                disabled={!loaded}
                onClick={() => form.set("accentColor", c)}
                className={cn(
                  "size-8 rounded-[8px] border-2 transition-transform hover:scale-105",
                  loaded && color === c ? "border-foreground" : "border-transparent",
                )}
                style={{ background: c }}
              />
            ))}
            <label className={cn(INPUT, "ml-auto h-9 w-[140px] gap-2 font-mono text-[14px]")}>
              <span className="text-muted-foreground">#</span>
              {loaded ? (
                <input
                  aria-label="Color en hexadecimal"
                  value={(v.accentColor ?? "").replace("#", "")}
                  maxLength={6}
                  onChange={(e) =>
                    form.set(
                      "accentColor",
                      `#${e.target.value.replace(/[^0-9a-fA-F]/g, "").toUpperCase()}`,
                    )
                  }
                  className="min-w-0 flex-1 bg-transparent outline-none"
                />
              ) : (
                <TextBone w="6ch" />
              )}
            </label>
          </div>
          {known && contrast < 4.5 && (
            <p className="bg-warning-subtle text-warning-foreground flex gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-[14px] leading-[1.45]">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              El blanco sobre este color da {contrast.toFixed(1).replace(".", ",")}:1. Lo usamos
              solo en la marca (logo, cuadrado de color y membrete del certificado); los botones
              siguen en carbón.
            </p>
          )}
        </ListCard>
      </PanelGroup>

      <PanelGroup title="Dirección para tus alumnos">
        <ListCard className="flex items-center gap-3 p-4">
          <label className={cn(INPUT, "flex-1 gap-0 font-mono text-[14px]")}>
            {loaded ? (
              <input
                aria-label="Dirección"
                value={v.slug ?? ""}
                onChange={(e) =>
                  form.set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                }
                className="w-0 min-w-0 flex-1 bg-transparent outline-none"
              />
            ) : (
              <span className="flex-1">
                <TextBone w="10ch" />
              </span>
            )}
            <span className="text-muted-foreground">.avala.pe</span>
          </label>
          {!loaded ? (
            <BadgeBone w="w-[88px]" />
          ) : slugState === "taken" ? (
            <StatusBadge tone="danger" label="En uso" />
          ) : slugState === "checking" ? (
            <StatusBadge tone="neutral" label="Revisando" />
          ) : (
            <StatusBadge tone="success" label="Disponible" />
          )}
        </ListCard>
      </PanelGroup>
    </>
  );
}

function OrgChip({ name, color }: { name: React.ReactNode; color: string | null }) {
  return (
    <span className="border-border flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-[14px] font-medium">
      {color ? (
        <span aria-hidden className="size-3.5 rounded-[4px]" style={{ background: color }} />
      ) : (
        <Bone className="size-3.5" />
      )}
      <span className="leading-[1.45]">{name}</span>
    </span>
  );
}

function CertCard({
  color,
  student,
  course,
}: {
  color: string | null;
  student: string;
  course: string;
}) {
  return (
    <div className="bg-muted border-border rounded-[var(--radius-md)] border px-[5px] pb-[5px]">
      <p className="flex items-center gap-2 px-2.5 py-2.5 text-[14px] font-medium">
        {color ? (
          <span aria-hidden className="size-3.5 rounded-[4px]" style={{ background: color }} />
        ) : (
          <Bone className="size-3.5" />
        )}
        Certificado de aprobación
      </p>
      <div className="bg-card border-border rounded-[var(--radius-sm)] border px-4 py-3">
        <p className="text-[22px] font-light leading-[1.2] tracking-[-0.01em]">{student}</p>
        <p className="text-muted-foreground text-[12px] tracking-[0.01em]">{course}</p>
      </div>
    </div>
  );
}

function BrandPreview({ v, name }: { v: Values | null; name?: string }) {
  const color = v && validHex(v.accentColor ?? "") ? v.accentColor! : null;
  return (
    <>
      <PanelGroup title="Así lo verán tus alumnos">
        <ListCard className="flex flex-col gap-4 p-4">
          <OrgChip name={name ?? <InlineBone w="8em" />} color={color} />
          <p className="text-[30px] font-light leading-[1.1] tracking-[-0.02em]">Mi aprendizaje</p>
          <CertCard color={color} student="Nombre del alumno" course="Nombre del curso" />
        </ListCard>
      </PanelGroup>
      <Note>
        Los cambios de marca quedan en el historial y se aplican a los certificados nuevos; los
        emitidos conservan su diseño.
      </Note>
    </>
  );
}

/* --------------------------------- P9p · Pagos --------------------------------- */

function MethodToggle({
  label,
  on,
  loaded,
  onChange,
}: {
  label: string;
  on: boolean;
  loaded: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 sm:col-span-2">
      <Checkbox label={label} checked={loaded && on} disabled={!loaded} onChange={onChange} />
      <span className="text-foreground text-[14px] font-medium">{label}</span>
    </label>
  );
}

function PaymentsForm({ s, form }: { s: OrgSettings | null; form: Form }) {
  const loaded = !!s;
  const v = form.values;
  // Un medio está activo mientras tenga su dato principal; desmarcarlo lo vacía.
  const [open, setOpen] = useState(() => ({
    yape: !s || !!s.payments.yapeNumber,
    plin: !s || !!s.payments.plinNumber,
    bank: !s || !!(s.payments.bankAccount || s.payments.bankCci),
  }));
  const toggle = (k: keyof typeof open, fields: string[]) => (on: boolean) => {
    setOpen((p) => ({ ...p, [k]: on }));
    if (!on) for (const f of fields) form.set(f, "");
  };

  return (
    <>
      <PanelGroup title="Medios de pago">
        <FormCard>
          <MethodToggle
            label="Yape"
            on={open.yape}
            loaded={loaded}
            onChange={toggle("yape", ["yapeNumber", "yapeHolder"])}
          />
          <TextField
            id="yapeNumber"
            label="Número de Yape"
            form={form}
            loaded={loaded}
            inputMode="tel"
            w="35%"
            disabled={!open.yape}
          />
          <TextField
            id="yapeHolder"
            label="Titular"
            form={form}
            loaded={loaded}
            disabled={!open.yape}
          />
          <MethodToggle
            label="Plin"
            on={open.plin}
            loaded={loaded}
            onChange={toggle("plin", ["plinNumber", "plinHolder"])}
          />
          <TextField
            id="plinNumber"
            label="Número de Plin"
            form={form}
            loaded={loaded}
            inputMode="tel"
            w="35%"
            disabled={!open.plin}
          />
          <TextField
            id="plinHolder"
            label="Titular"
            form={form}
            loaded={loaded}
            disabled={!open.plin}
          />
          <MethodToggle
            label="Transferencia bancaria"
            on={open.bank}
            loaded={loaded}
            onChange={toggle("bank", ["bankName", "bankAccount", "bankCci"])}
          />
          <TextField
            id="bankName"
            label="Banco"
            form={form}
            loaded={loaded}
            w="15%"
            disabled={!open.bank}
          />
          <TextField
            id="bankAccount"
            label="Cuenta corriente"
            form={form}
            loaded={loaded}
            w="45%"
            disabled={!open.bank}
          />
          <TextField
            id="bankCci"
            label="CCI"
            hint="El alumno lo usa si transfiere desde otro banco."
            form={form}
            loaded={loaded}
            className="sm:col-span-2"
            w="30%"
            disabled={!open.bank}
          />
        </FormCard>
      </PanelGroup>

      <PanelGroup title="Reserva y recibos">
        <FormCard>
          <TextField
            id="reserva"
            label="Reserva de cupo"
            hint="Desde Pagos puedes extenderla 48 h más a un alumno."
            loaded
            readOnly
            value={RESERVATION}
          />
          <TextField
            id="paymentsWhatsapp"
            label="WhatsApp para pagos"
            hint="Para dudas del alumno sobre su pago."
            form={form}
            loaded={loaded}
            inputMode="tel"
            w="35%"
            placeholder={v.contactPhone}
          />
          <TextField id="serie" label="Serie del recibo" loaded readOnly value="R" />
          <TextField
            id="next"
            label="Próximo número"
            hint="Correlativo: no se puede repetir ni retroceder."
            loaded={loaded}
            readOnly
            value={s?.payments.nextReceipt.replace(/^R-/, "")}
            w="20%"
          />
          <p className="text-muted-foreground text-[12px] tracking-[0.01em] sm:col-span-2">
            La razón social y el RUC del recibo se toman de Configuración › General.
          </p>
        </FormCard>
      </PanelGroup>
    </>
  );
}

function PaymentsPreview({ v }: { v: Values | null }) {
  const show = (x: string | undefined, w = "9em") => (v ? orDash(x) : <InlineBone w={w} />);
  // Siempre las mismas filas: el skeleton mide lo mismo que la vista con datos.
  const rows: [string, React.ReactNode][] = [
    ["Yapea al número", show(v?.yapeNumber)],
    ["Plinea al número", show(v?.plinNumber)],
    ["Titular", show(v?.yapeHolder || v?.plinHolder, "10em")],
    [v?.bankName ? `Transferencia ${v.bankName}` : "Transferencia", show(v?.bankAccount, "11em")],
    ["CCI", show(v?.bankCci, "13em")],
    ["Tu cupo queda reservado", RESERVATION],
  ];
  return (
    <>
      <PanelGroup title="Así lo ve el alumno al pagar">
        <PreviewList
          rows={[
            ...(rows.length ? rows : [["Medios de pago", "Ninguno activo"] as [string, string]]),
            ["Tu cupo queda reservado", RESERVATION],
          ]}
        />
      </PanelGroup>
      <Note>
        Los cambios valen para las matrículas nuevas. Las que ya tienen instrucciones de pago
        conservan las anteriores.
      </Note>
    </>
  );
}

/* --------------------------------- P9c · Certificados --------------------------------- */

const SIDE = ["firma a la izquierda", "firma a la derecha", "firma al centro"];

function CertificatesForm({ s, signers }: { s: OrgSettings | null; signers: number }) {
  const [editing, setEditing] = useState<OrgSigner | "new" | null>(null);
  const loaded = !!s;
  const list = s?.signers ?? [];
  const count = loaded ? list.length : signers;

  return (
    <>
      <PanelGroup title="Firmantes de la organización">
        <ListCard className="flex flex-col gap-1 p-4">
          {Array.from({ length: count }, (_, i) => {
            const sg = list[i];
            return (
              <div
                key={sg?.id ?? i}
                className="flex min-h-[68px] flex-col gap-3 py-2 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-foreground truncate text-[14px] font-medium leading-[1.45]">
                    {sg ? sg.name : <TextBone w="9em" />}
                  </span>
                  <span className="text-muted-foreground truncate text-[14px] leading-[1.45]">
                    {sg ? `${sg.role} · ${SIDE[i] ?? ""}` : <TextBone w="14em" />}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {!sg ? (
                    <BadgeBone w="w-[96px]" />
                  ) : sg.signatureKey ? (
                    <StatusBadge tone="success" label="Firma subida" />
                  ) : (
                    <StatusBadge tone="warning" label="Falta firma" />
                  )}
                  <Button variant="secondary" disabled={!sg} onClick={() => sg && setEditing(sg)}>
                    {sg && !sg.signatureKey && <Upload aria-hidden className="size-4" />}
                    {sg && !sg.signatureKey ? "Subir firma" : "Editar"}
                  </Button>
                </div>
              </div>
            );
          })}
          {count < 3 && (
            <Button
              variant="secondary"
              className="mt-2 w-fit"
              disabled={!loaded}
              onClick={() => setEditing("new")}
            >
              <Plus aria-hidden className="size-4" />
              Agregar firmante
            </Button>
          )}
          <p className="text-muted-foreground mt-3 text-[12px] tracking-[0.01em]">
            Hasta 3 firmantes por certificado. Salen en el orden de esta lista.
          </p>
        </ListCard>
      </PanelGroup>

      <PanelGroup title="Diseño">
        <FormCard>
          <TextField id="plantilla" label="Plantilla" loaded readOnly value="Clásica con marca" />
          <TextField
            id="acento"
            label="Color de acento"
            hint="Se toma de Configuración › Marca."
            loaded={loaded}
            readOnly
            value={
              s
                ? `Color de la organización (${s.brand.accentColor.replace("#", "").toUpperCase()})`
                : ""
            }
          />
        </FormCard>
      </PanelGroup>

      <PanelGroup title="Reglas por defecto">
        <FormCard>
          <TextField
            id="vigencia"
            label="Vigencia"
            hint="Se cuenta desde la emisión."
            loaded
            readOnly
            value="2 años desde la emisión"
          />
          <TextField
            id="formato"
            label="Formato del código"
            hint="Prefijo y 8 caracteres al azar, difíciles de adivinar."
            loaded
            readOnly
            mono
            value={CODE_FORMAT}
          />
          <TextField
            id="verificacion"
            label="Página de verificación"
            hint="El QR del certificado lleva aquí. Muestra si es válido, vencido o revocado."
            loaded
            readOnly
            className="sm:col-span-2"
            value={`avala.pe/v/${CODE_FORMAT}`}
          />
        </FormCard>
      </PanelGroup>

      <SignerDialog signer={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function CertificatePreview({ s }: { s: OrgSettings | null }) {
  return (
    <>
      <PanelGroup title="Vista previa del certificado">
        <ListCard className="flex flex-col gap-4 p-4">
          <OrgChip
            name={s?.general.name ?? <InlineBone w="8em" />}
            color={s?.brand.accentColor ?? null}
          />
          <CertCard
            color={s?.brand.accentColor ?? null}
            student="Nombre del alumno"
            course="Nombre del curso"
          />
          <p className="text-muted-foreground text-[12px] tracking-[0.01em]">
            Código {CODE_FORMAT} y QR a la página pública de verificación.
          </p>
        </ListCard>
      </PanelGroup>
      <Note>
        Los cambios valen para los certificados que se emitan desde ahora. Los emitidos no cambian.
      </Note>
    </>
  );
}

function SignerDialog({
  signer,
  onClose,
}: {
  signer: OrgSigner | "new" | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [last, setLast] = useState(signer);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [sig, setSig] = useState<{ key: string; url: string } | null>(null);
  if (signer && signer !== last) {
    setLast(signer);
    setName(signer === "new" ? "" : signer.name);
    setRole(signer === "new" ? "" : signer.role);
    setSig(
      signer !== "new" && signer.signatureKey && signer.signatureUrl
        ? { key: signer.signatureKey, url: signer.signatureUrl }
        : null,
    );
  }
  const current = signer ?? last;
  const isNew = current === "new";
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();

  const upload = async (file: File) => {
    setUploading(true);
    try {
      // La firma va al bucket privado (sin URL pública): la vista previa sale del archivo local.
      const { fileKey } = await uploadFileToR2({ type: "signature", file });
      setSig({ key: fileKey, url: URL.createObjectURL(file) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la firma");
    } finally {
      setUploading(false);
    }
  };

  const done = (msg: string) => {
    toast.success(msg);
    onClose();
    router.refresh();
  };

  const save = () =>
    start(async () => {
      const res = await saveSignerAction(isNew || !current ? null : current.id, {
        name,
        role,
        signatureKey: sig?.key ?? "",
      });
      if (res.success) done(isNew ? "Firmante agregado." : "Firmante guardado.");
      else toast.error(res.error);
    });

  const remove = () =>
    start(async () => {
      if (!current || current === "new") return;
      const res = await deleteSignerAction(current.id);
      if (res.success) done("Firmante quitado.");
      else toast.error(res.error);
    });

  return (
    <SmallDialog
      open={signer !== null}
      onClose={onClose}
      title={isNew ? "Agregar firmante" : "Editar firmante"}
      description="Su nombre, cargo y firma salen en los certificados nuevos."
    >
      <Field label="Nombre" htmlFor="sg-name">
        <input
          id="sg-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej.: Ing. Marco Salas"
          className={INPUT}
        />
      </Field>
      <Field label="Cargo" htmlFor="sg-role">
        <input
          id="sg-role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Ej.: Gerente general"
          className={INPUT}
        />
      </Field>
      <Field label="Firma" hint="PNG con fondo transparente. Máximo 2 MB.">
        <div className="border-input flex min-h-[72px] items-center gap-3 rounded-[var(--radius-sm)] border border-dashed p-3">
          {sig ? (
            // eslint-disable-next-line @next/next/no-img-element -- firma subida por la organización
            <img src={sig.url} alt="Firma" className="h-12 max-w-[180px] object-contain" />
          ) : (
            <span className="text-muted-foreground text-[14px]">Sin firma</span>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            hidden
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <Button
            variant="secondary"
            className="ml-auto"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <Upload aria-hidden className="size-4" />
            {uploading ? "Subiendo…" : sig ? "Cambiar" : "Subir firma"}
          </Button>
        </div>
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        {!isNew && (
          <Button
            variant="ghost"
            className="text-danger mr-auto"
            disabled={pending}
            onClick={remove}
          >
            Quitar firmante
          </Button>
        )}
        <Dialog.Close
          render={<Button variant="secondary" className={isNew ? "ml-auto" : undefined} />}
        >
          Cancelar
        </Dialog.Close>
        <Button
          disabled={pending || uploading || name.trim().length < 3 || role.trim().length < 2}
          onClick={save}
        >
          Guardar
        </Button>
      </div>
    </SmallDialog>
  );
}

/* --------------------------------- Diálogo --------------------------------- */

export function SmallDialog({
  open,
  onClose,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** P15i: dos columnas de campos. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[rgba(28,28,26,0.32)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          className={`bg-card fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? "max-w-[600px]" : "max-w-[480px]"} -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-[var(--radius-lg)] p-6 shadow-[0_24px_64px_rgba(28,28,26,0.24)] transition-[transform,opacity] duration-200 data-[ending-style]:scale-[0.98] data-[starting-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0`}
        >
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Dialog.Title className="text-foreground text-[22px] font-light leading-[1.15] tracking-[-0.02em]">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="text-muted-foreground text-[14px] leading-[1.45]">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Cerrar"
              className="text-foreground hover:bg-accent flex size-10 items-center justify-center rounded-[var(--radius-sm)]"
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
