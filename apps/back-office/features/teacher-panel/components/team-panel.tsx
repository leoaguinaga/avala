"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/avala/status-badge";
import { BadgeBone, Bone, InlineBone, TextBone, widthAt } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  cancelInvitationAction,
  changeMemberRoleAction,
  inviteMemberAction,
  removeMemberAction,
  resendInvitationAction,
} from "../settings-actions";
import { Field, INPUT, SmallDialog } from "./org-settings";
import {
  Cell,
  DataTable,
  EmptyRow,
  Eyebrow,
  LinkTabs,
  ListCard,
  PageTitle,
  PanelGroup,
  PersonCell,
  Row,
} from "./panel-ui";
import { Checkbox } from "./payments-to-confirm";
import { RowMenu, type RowMenuItem } from "./row-menu";
import type {
  TeamData,
  TeamInviteRow,
  TeamMemberRow,
  TeamRole,
  TeamTab,
} from "@/server/services/team.service";

/**
 * Equipo de la organización (Figma 07 · P15 Equipo, P15i Invitar miembro).
 * Con `data = null` es su propio skeleton: el mismo árbol, con huesos donde va el dato.
 */

const ROLE_LABEL: Record<TeamRole, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  INSTRUCTOR: "Docente",
};

const ROLES_HELP: [string, string][] = [
  [
    "Propietario",
    "Todo lo de administración, más transferir o eliminar la organización y gestionar administradores.",
  ],
  [
    "Administrador",
    "Cursos y asignación de docentes, alumnos y matrículas, pagos, certificados y configuración.",
  ],
  [
    "Docente",
    "Solo sus cursos y grupos: contenido, sesiones en vivo y calificaciones. No ve pagos ni certificados.",
  ],
];

/** Lo que el skeleton sabe por el marco (sin la BD). */
export interface TeamHints {
  members: number;
  invites: number;
}

const TYPICAL_ROWS = 4;

export function TeamView({
  tab,
  data,
  hints,
}: {
  tab: TeamTab;
  data: TeamData | null;
  hints?: TeamHints;
}) {
  const [inviting, setInviting] = useState(false);
  const membersCount = data ? data.members.length : hints ? hints.members + hints.invites : null;
  const invitesCount = data ? data.invites.length : (hints?.invites ?? null);
  const count = (n: number | null) => (n === null ? <InlineBone w="1ch" /> : n);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Eyebrow>Organización</Eyebrow>
        <PageTitle
          actions={
            <Button disabled={!data} onClick={() => setInviting(true)}>
              Invitar miembro
            </Button>
          }
        >
          Equipo
        </PageTitle>
      </div>
      <LinkTabs
        label="Secciones del equipo"
        items={[
          {
            href: "/panel/equipo",
            label: "Miembros",
            icon: CircleCheck,
            count: count(membersCount),
            active: tab === "miembros",
          },
          {
            href: "/panel/equipo?vista=invitaciones",
            label: "Invitaciones",
            icon: TriangleAlert,
            count: count(invitesCount),
            active: tab === "invitaciones",
          },
        ]}
      />

      {tab === "miembros" ? (
        <MembersGroup data={data} rows={membersCount ?? TYPICAL_ROWS} />
      ) : (
        <InvitesGroup data={data} rows={invitesCount ?? 1} />
      )}

      <PanelGroup title="Qué puede hacer cada rol">
        <ListCard className="flex flex-col py-2">
          {ROLES_HELP.map(([role, text]) => (
            <div
              key={role}
              className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <span className="text-foreground w-[132px] shrink-0 text-[14px] font-medium leading-[1.45]">
                {role}
              </span>
              <span className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
                {text}
              </span>
            </div>
          ))}
        </ListCard>
      </PanelGroup>

      {data && (
        <InviteDialog
          open={inviting}
          onClose={() => setInviting(false)}
          isOwner={data.isOwner}
          courses={data.courses}
        />
      )}
    </>
  );
}

/* --------------------------------- Formatos --------------------------------- */

const DAY = 86_400_000;
const limaDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Lima" });

function lastSeenLabel(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  const days = Math.round(
    (new Date(limaDay(new Date())).getTime() - new Date(limaDay(d)).getTime()) / DAY,
  );
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  return d.toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
    timeZone: "America/Lima",
  });
}

const coursesLabel = (n: number) => (n === 0 ? "—" : n === 1 ? "1 curso" : `${n} cursos`);
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
    timeZone: "America/Lima",
  });

/* --------------------------------- P15 · Miembros --------------------------------- */

const MEMBER_COLS = {
  member: "w-[240px]",
  role: "flex-1",
  courses: "w-[110px]",
  seen: "w-[180px]",
  state: "w-[170px]",
  action: "w-10 justify-end",
} as const;
const MEMBER_MIN_WIDTH = "min-w-[900px]";

function MembersHead() {
  return (
    <>
      <Cell head className={MEMBER_COLS.member}>
        Miembro
      </Cell>
      <Cell head className={MEMBER_COLS.role}>
        Rol
      </Cell>
      <Cell head className={MEMBER_COLS.courses}>
        Cursos
      </Cell>
      <Cell head className={MEMBER_COLS.seen}>
        Último acceso
      </Cell>
      <Cell head className={MEMBER_COLS.state}>
        Estado
      </Cell>
      <Cell head className={MEMBER_COLS.action} />
    </>
  );
}

function PersonBone({ i }: { i: number }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.3]">
      <TextBone className="text-[14px] font-medium" w={widthAt(i)} />
      <TextBone className="font-mono text-[12px]" w={widthAt(i, 3)} />
    </div>
  );
}

function MembersGroup({ data, rows }: { data: TeamData | null; rows: number }) {
  const actions = useTeamActions();
  const [removing, setRemoving] = useState<TeamMemberRow | null>(null);
  const summary = data ? (
    `${data.summary.managers} ${data.summary.managers === 1 ? "gestiona" : "gestionan"} la organización · ${data.summary.teachers} ${data.summary.teachers === 1 ? "docente" : "docentes"}`
  ) : (
    <InlineBone w="16em" />
  );

  return (
    <PanelGroup title="Miembros del equipo" aside={summary}>
      <DataTable head={<MembersHead />} minWidth={MEMBER_MIN_WIDTH}>
        {!data ? (
          Array.from({ length: rows }, (_, i) => (
            <Row key={i}>
              <Cell className={MEMBER_COLS.member}>
                <PersonBone i={i} />
              </Cell>
              <Cell className={cn(MEMBER_COLS.role, "text-[14px]")}>
                <TextBone w="7em" />
              </Cell>
              <Cell className={cn(MEMBER_COLS.courses, "text-[14px]")}>
                <TextBone w="4em" />
              </Cell>
              <Cell className={cn(MEMBER_COLS.seen, "text-[14px]")}>
                <TextBone w="3em" />
              </Cell>
              <Cell className={MEMBER_COLS.state}>
                <BadgeBone w="w-[64px]" />
              </Cell>
              <Cell className={MEMBER_COLS.action}>
                <Bone className="size-10 rounded-[var(--radius-sm)] opacity-0" />
              </Cell>
            </Row>
          ))
        ) : data.members.length === 0 ? (
          <EmptyRow>Aún no hay nadie más en el equipo.</EmptyRow>
        ) : (
          data.members.map((m) => (
            <Row key={`${m.kind}-${m.id}`}>
              <Cell className={MEMBER_COLS.member}>
                <PersonCell
                  name={m.kind === "member" && m.isSelf ? `${m.name} (tú)` : m.name}
                  sub={m.email}
                />
              </Cell>
              <Cell className={cn(MEMBER_COLS.role, "text-[14px]")}>{ROLE_LABEL[m.role]}</Cell>
              <Cell className={cn(MEMBER_COLS.courses, "text-[14px]")}>
                {coursesLabel(m.courses)}
              </Cell>
              <Cell className={cn(MEMBER_COLS.seen, "text-[14px]")}>
                {m.kind === "member" ? lastSeenLabel(m.lastSeen) : "—"}
              </Cell>
              <Cell className={MEMBER_COLS.state}>
                {m.kind === "member" ? (
                  <StatusBadge tone="success" label="Activo" />
                ) : m.expired ? (
                  <StatusBadge tone="danger" label="Invitación vencida" />
                ) : (
                  <StatusBadge tone="warning" label="Invitación enviada" />
                )}
              </Cell>
              <Cell className={MEMBER_COLS.action}>
                <MenuOrSpace
                  label={`Acciones de ${m.name}`}
                  items={
                    m.kind === "member"
                      ? memberItems(m, data.isOwner, actions, () => setRemoving(m))
                      : inviteItems(m, data.isOwner, actions)
                  }
                />
              </Cell>
            </Row>
          ))
        )}
      </DataTable>
      <RemoveDialog member={removing} onClose={() => setRemoving(null)} actions={actions} />
    </PanelGroup>
  );
}

function MenuOrSpace({ label, items }: { label: string; items: RowMenuItem[] }) {
  return items.length ? <RowMenu label={label} items={items} /> : <span className="size-10" />;
}

/** Docente ↔ administrador y quitar: los administradores solo los toca el propietario. */
function memberItems(
  m: TeamMemberRow,
  isOwner: boolean,
  actions: TeamActions,
  onRemove: () => void,
): RowMenuItem[] {
  if (m.isSelf || m.role === "OWNER") return [];
  if (m.role === "ADMIN" && !isOwner) return [];
  return [
    ...(isOwner
      ? [
          m.role === "ADMIN"
            ? {
                label: "Cambiar a docente",
                onSelect: () => actions.role(m.id, "INSTRUCTOR", `${m.name} ahora es docente.`),
              }
            : {
                label: "Cambiar a administrador",
                onSelect: () => actions.role(m.id, "ADMIN", `${m.name} ahora es administrador.`),
              },
        ]
      : []),
    { label: "Quitar del equipo…", danger: true, onSelect: onRemove },
  ];
}

function inviteItems(i: TeamInviteRow, isOwner: boolean, actions: TeamActions): RowMenuItem[] {
  if (i.role === "ADMIN" && !isOwner) return [];
  return [
    { label: "Reenviar invitación", onSelect: () => actions.resend(i) },
    { label: "Cancelar invitación", danger: true, onSelect: () => actions.cancel(i) },
  ];
}

/* --------------------------------- Acciones --------------------------------- */

function useTeamActions() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (
    fn: () => Promise<{ success: boolean; error?: string; sent?: boolean }>,
    ok: string,
    after?: () => void,
  ) =>
    start(async () => {
      const res = await fn();
      if (!res.success) {
        toast.error(res.error ?? "No se pudo guardar");
        return;
      }
      if (res.sent === false)
        toast.warning(`${ok} No se pudo enviar el correo; reenvíalo más tarde.`);
      else toast.success(ok);
      after?.();
      router.refresh();
    });
  return {
    pending,
    role: (id: string, role: "ADMIN" | "INSTRUCTOR", ok: string) =>
      run(() => changeMemberRoleAction(id, role), ok),
    remove: (m: TeamMemberRow, after: () => void) =>
      run(() => removeMemberAction(m.id), `${m.name} ya no es parte del equipo.`, after),
    resend: (i: TeamInviteRow) =>
      run(() => resendInvitationAction(i.id), `Invitación reenviada a ${i.email}.`),
    cancel: (i: TeamInviteRow) =>
      run(() => cancelInvitationAction(i.id), `Invitación a ${i.email} cancelada.`),
    invite: (input: Record<string, string>, after: () => void) =>
      run(() => inviteMemberAction(input), `Invitación enviada a ${input.email}.`, after),
  };
}
type TeamActions = ReturnType<typeof useTeamActions>;

function RemoveDialog({
  member,
  onClose,
  actions,
}: {
  member: TeamMemberRow | null;
  onClose: () => void;
  actions: TeamActions;
}) {
  const [last, setLast] = useState(member);
  if (member && member !== last) setLast(member);
  const m = member ?? last;
  return (
    <SmallDialog
      open={member !== null}
      onClose={onClose}
      title="Quitar del equipo"
      description={
        m
          ? `${m.name} deja de entrar al panel. Si es alumno de algún curso, conserva sus matrículas y certificados.`
          : ""
      }
    >
      <div className="flex justify-end gap-3">
        <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
        <Button
          variant="destructive"
          disabled={actions.pending}
          onClick={() => m && actions.remove(m, onClose)}
        >
          Quitar del equipo
        </Button>
      </div>
    </SmallDialog>
  );
}

/* --------------------------------- Invitaciones --------------------------------- */

const INVITE_COLS = {
  person: "w-[240px]",
  role: "w-[130px]",
  course: "flex-1",
  sent: "w-[100px]",
  state: "w-[170px]",
  action: "w-[150px] justify-end gap-2",
} as const;
const INVITE_MIN_WIDTH = "min-w-[940px]";

function InvitesHead() {
  return (
    <>
      <Cell head className={INVITE_COLS.person}>
        Persona
      </Cell>
      <Cell head className={INVITE_COLS.role}>
        Rol
      </Cell>
      <Cell head className={INVITE_COLS.course}>
        Curso
      </Cell>
      <Cell head className={INVITE_COLS.sent}>
        Enviada
      </Cell>
      <Cell head className={INVITE_COLS.state}>
        Estado
      </Cell>
      <Cell head className={INVITE_COLS.action} />
    </>
  );
}

function InvitesGroup({ data, rows }: { data: TeamData | null; rows: number }) {
  const actions = useTeamActions();
  return (
    <PanelGroup
      title="Invitaciones pendientes"
      aside="El enlace vence a los 7 días; al reenviarla se renueva."
    >
      <DataTable head={<InvitesHead />} minWidth={INVITE_MIN_WIDTH}>
        {!data ? (
          rows === 0 ? (
            <EmptyRow>&nbsp;</EmptyRow>
          ) : (
            Array.from({ length: rows }, (_, i) => (
              <Row key={i}>
                <Cell className={INVITE_COLS.person}>
                  <PersonBone i={i} />
                </Cell>
                <Cell className={cn(INVITE_COLS.role, "text-[14px]")}>
                  <TextBone w="5em" />
                </Cell>
                <Cell className={cn(INVITE_COLS.course, "text-[14px]")}>
                  <TextBone w={widthAt(i, 1)} />
                </Cell>
                <Cell className={cn(INVITE_COLS.sent, "text-[14px]")}>
                  <TextBone w="4em" />
                </Cell>
                <Cell className={INVITE_COLS.state}>
                  <BadgeBone w="w-[136px]" />
                </Cell>
                <Cell className={INVITE_COLS.action}>
                  <Bone className="h-11 w-[96px] rounded-[var(--radius-sm)]" />
                  <Bone className="size-10 rounded-[var(--radius-sm)] opacity-0" />
                </Cell>
              </Row>
            ))
          )
        ) : data.invites.length === 0 ? (
          <EmptyRow>No hay invitaciones pendientes.</EmptyRow>
        ) : (
          data.invites.map((i) => {
            const canManage = i.role !== "ADMIN" || data.isOwner;
            return (
              <Row key={i.id}>
                <Cell className={INVITE_COLS.person}>
                  <PersonCell name={i.name} sub={i.email} />
                </Cell>
                <Cell className={cn(INVITE_COLS.role, "text-[14px]")}>{ROLE_LABEL[i.role]}</Cell>
                <Cell className={cn(INVITE_COLS.course, "truncate text-[14px]")}>
                  <span className="truncate">{i.courseTitle ?? "—"}</span>
                </Cell>
                <Cell className={cn(INVITE_COLS.sent, "text-[14px]")}>{shortDate(i.sentAt)}</Cell>
                <Cell className={INVITE_COLS.state}>
                  {i.expired ? (
                    <StatusBadge tone="danger" label="Vencida" />
                  ) : (
                    <StatusBadge tone="warning" label={`Vence el ${shortDate(i.expiresAt)}`} />
                  )}
                </Cell>
                <Cell className={INVITE_COLS.action}>
                  <Button
                    variant="secondary"
                    disabled={!canManage || actions.pending}
                    onClick={() => actions.resend(i)}
                  >
                    Reenviar
                  </Button>
                  <MenuOrSpace
                    label={`Acciones de la invitación a ${i.name}`}
                    items={
                      canManage
                        ? [
                            {
                              label: "Cancelar invitación",
                              danger: true,
                              onSelect: () => actions.cancel(i),
                            },
                          ]
                        : []
                    }
                  />
                </Cell>
              </Row>
            );
          })
        )}
      </DataTable>
    </PanelGroup>
  );
}

/* --------------------------------- P15i · Invitar --------------------------------- */

function InviteDialog({
  open,
  onClose,
  isOwner,
  courses,
}: {
  open: boolean;
  onClose: () => void;
  isOwner: boolean;
  courses: { id: string; title: string }[];
}) {
  const actions = useTeamActions();
  const empty = { name: "", email: "", role: "INSTRUCTOR", courseId: "" };
  const [v, setV] = useState(empty);
  const set = (k: keyof typeof empty, val: string) => setV((p) => ({ ...p, [k]: val }));
  const valid = v.name.trim().length >= 3 && /^\S+@\S+\.\S+$/.test(v.email.trim());
  const close = () => {
    setV(empty);
    onClose();
  };

  return (
    <SmallDialog open={open} onClose={close} title="Invitar miembro" wide>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre completo" htmlFor="inv-name">
          <input
            id="inv-name"
            value={v.name}
            onChange={(e) => set("name", e.target.value)}
            autoComplete="off"
            className={INPUT}
          />
        </Field>
        <Field label="Correo" htmlFor="inv-email">
          <input
            id="inv-email"
            type="email"
            value={v.email}
            onChange={(e) => set("email", e.target.value)}
            autoComplete="off"
            className={INPUT}
          />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-foreground mb-3 text-[14px] font-medium">Rol</legend>
        <RoleOption
          label="Docente"
          text="Ve y gestiona solo los cursos y grupos que le asignes."
          checked={v.role === "INSTRUCTOR"}
          onChange={() => set("role", "INSTRUCTOR")}
        />
        <RoleOption
          label="Administrador"
          text="Gestiona toda la organización: cursos, alumnos, pagos, certificados y configuración. Solo el propietario puede invitarlo."
          checked={v.role === "ADMIN"}
          disabled={!isOwner}
          onChange={() => set("role", "ADMIN")}
        />
      </fieldset>

      {v.role === "INSTRUCTOR" && (
        <Field
          label="Asignar a un curso (opcional)"
          hint="Queda como docente del curso al aceptar. Puedes asignarle cursos después desde Cursos."
          htmlFor="inv-course"
        >
          <select
            id="inv-course"
            value={v.courseId}
            onChange={(e) => set("courseId", e.target.value)}
            className={INPUT}
          >
            <option value="">Sin curso por ahora</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <p className="text-muted-foreground min-w-[200px] flex-1 text-[12px] leading-[1.45] tracking-[0.01em]">
          Le llega un correo para crear su contraseña. La invitación vence en 7 días.
        </p>
        <Dialog.Close render={<Button variant="secondary" />}>Cancelar</Dialog.Close>
        <Button
          disabled={!valid || actions.pending}
          onClick={() =>
            actions.invite({ ...v, courseId: v.role === "INSTRUCTOR" ? v.courseId : "" }, close)
          }
        >
          Enviar invitación
        </Button>
      </div>
    </SmallDialog>
  );
}

function RoleOption({
  label,
  text,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  text: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
}) {
  return (
    <label className={cn("flex gap-3", disabled ? "opacity-60" : "cursor-pointer")}>
      <span className="pt-0.5">
        <Checkbox label={label} checked={checked} disabled={disabled} onChange={() => onChange()} />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-foreground text-[14px] font-medium leading-[1.45]">{label}</span>
        <span className="text-muted-foreground text-[12px] leading-[1.45] tracking-[0.01em]">
          {text}
        </span>
      </span>
    </label>
  );
}
