import { beforeEach, describe, expect, it, vi } from "vitest";
import { membershipLookup } from "./mocks/memberships";
import { roomProvider } from "../lib/edition-schedule";
import type { OrgAccess } from "../server/policies";
import type { VisibleCourse } from "../server/services/teacher-panel.service";

vi.mock("server-only", () => ({}));

const txMock = {
  courseGroup: { create: vi.fn(), update: vi.fn() },
  groupLiveClass: { deleteMany: vi.fn(), createMany: vi.fn() },
};

const dbMock = {
  course: { findUnique: vi.fn() },
  courseGroup: { findFirst: vi.fn(), findMany: vi.fn() },
  module: { count: vi.fn() },
  organizationMember: { findUnique: vi.fn() },
  $transaction: vi.fn(async (fn: (tx: typeof txMock) => unknown) => fn(txMock)),
};

const auditMock = vi.fn();

vi.mock("@/server/db", () => ({ db: dbMock }));
vi.mock("@/server/audit", () => ({ recordAudit: auditMock }));

const { listEditions, saveEdition } = await import("../server/services/course-editions.service");

const ADMIN_SESSION = {
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe", role: "ADMIN" },
} as never;
const OWNER_TEACHER_SESSION = {
  user: { id: "u-doc", name: "Carlos Docente", email: "docente@avala.pe", role: "INSTRUCTOR" },
} as never;

const ADMIN_ACCESS: OrgAccess = {
  organizationId: "org-1",
  role: "OWNER",
  user: { id: "u-owner", name: "Profe Admin", email: "profe@avala.pe" },
};

const COURSE = {
  id: "c-1",
  slug: "rescate-en-altura-2026",
  title: "Rescate en Altura",
  summary: "Curso",
  category: "Seguridad",
  hours: 24,
  level: "Intermedio",
  pricePen: 450 as unknown as VisibleCourse["pricePen"],
  published: true,
  archivedAt: null,
  blockLabel: "WEEK",
  organizationId: "org-1",
  instructorId: "u-doc",
  instructor: { name: "Carlos Docente" },
  canEdit: true,
} as VisibleCourse;

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.organizationMember.findUnique.mockImplementation(
    membershipLookup({
      "org-1:u-owner": "OWNER",
      "org-1:u-doc": "INSTRUCTOR",
    }),
  );
  dbMock.course.findUnique.mockResolvedValue({
    id: "c-1",
    slug: "rescate-en-altura-2026",
    organizationId: "org-1",
    instructorId: "u-doc",
    blockLabel: "WEEK",
    pricePen: 450,
    modules: [{ id: "m-1" }, { id: "m-2" }],
  });
});

describe("course-editions.service · saveEdition", () => {
  it("crea una nueva edición como borrador o publicada (abre matrícula) y guarda clases con proveedor Zoom/Meet/Teams", async () => {
    txMock.courseGroup.create.mockResolvedValueOnce({ id: "g-new" });

    const classes = [
      {
        date: "2026-03-05",
        time: "19:00",
        durationMin: 90,
        url: "https://meet.google.com/abc-defg-hij",
        blockIndex: 0,
      },
      {
        date: "2026-03-12",
        time: "19:00",
        durationMin: 90,
        url: "https://us02web.zoom.us/j/123456",
        blockIndex: 1,
      },
      {
        date: "2026-03-19",
        time: "19:00",
        durationMin: 90,
        url: "https://teams.microsoft.com/l/meetup-join/xyz",
        blockIndex: 1,
      },
    ];

    expect(classes.map((c) => roomProvider(c.url))).toEqual(["Meet", "Zoom", "Teams"]);

    await saveEdition(ADMIN_SESSION, "c-1", null, {
      name: "Grupo Marzo",
      startDate: "2026-03-02",
      seats: 30,
      pricePen: 490,
      publish: true,
      classes,
    });

    const createdFields = txMock.courseGroup.create.mock.calls[0]![0].data;
    expect(createdFields).toMatchObject({
      courseId: "c-1",
      name: "Grupo Marzo",
      seats: 30,
      pricePen: 490,
      published: true,
      scheduleLabel: "jue 7:00 p. m.",
    });
    expect(txMock.groupLiveClass.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          groupId: "g-new",
          url: "https://meet.google.com/abc-defg-hij",
          moduleId: "m-1",
        }),
        expect.objectContaining({
          groupId: "g-new",
          url: "https://us02web.zoom.us/j/123456",
          moduleId: "m-2",
        }),
      ]),
    });
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "CREATE_GROUP" }),
      txMock,
    );
  });

  it("actualiza una edición existente, conserva published y el docente dueño no altera el precio comercial", async () => {
    dbMock.courseGroup.findFirst.mockResolvedValueOnce({
      id: "g-1",
      courseId: "c-1",
      published: true,
      pricePen: 500,
    });
    txMock.courseGroup.update.mockResolvedValueOnce({ id: "g-1" });

    await saveEdition(OWNER_TEACHER_SESSION, "c-1", "g-1", {
      name: "Grupo Enero Editado",
      startDate: "2026-01-05",
      seats: 25,
      pricePen: 1, // docente intenta cambiar el precio -> debe ignorarse
      publish: false, // ya estaba publicado -> sigue publicado
      classes: [],
    });

    expect(txMock.courseGroup.update).toHaveBeenCalledWith({
      where: { id: "g-1" },
      data: expect.objectContaining({
        name: "Grupo Enero Editado",
        pricePen: 500,
        published: true,
      }),
    });
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "UPDATE_GROUP" }),
      txMock,
    );
  });
});

describe("course-editions.service · listEditions", () => {
  it("calcula estados draft, upcoming, running y closed con sus textos y conteos", async () => {
    const now = new Date("2026-02-10T15:00:00-05:00");
    dbMock.module.count.mockResolvedValueOnce(4);
    dbMock.courseGroup.findMany.mockResolvedValueOnce([
      {
        id: "g-draft",
        name: "Grupo Borrador",
        startsAt: new Date("2026-04-06T05:00:00Z"),
        endsAt: null,
        scheduleLabel: null,
        seats: 20,
        published: false,
        instructor: null,
        enrollments: [],
      },
      {
        id: "g-upcoming",
        name: "Grupo Marzo",
        startsAt: new Date("2026-03-02T05:00:00Z"),
        endsAt: null,
        scheduleLabel: "jue 7:00 p. m.",
        seats: 30,
        published: true,
        instructor: { name: "Carlos Docente" },
        enrollments: [{ status: "ACTIVE", certificate: null }],
      },
      {
        id: "g-running",
        name: "Grupo Febrero",
        startsAt: new Date("2026-02-02T05:00:00Z"), // semana 2 el 10 feb
        endsAt: null,
        scheduleLabel: "lun 8:00 p. m.",
        seats: 25,
        published: true,
        instructor: { name: "Carlos Docente" },
        enrollments: [
          { status: "ACTIVE", certificate: null },
          { status: "PENDING", certificate: null }, // no cuenta como matriculado activo
        ],
      },
      {
        id: "g-closed",
        name: "Grupo Enero",
        startsAt: new Date("2026-01-01T05:00:00Z"),
        endsAt: new Date("2026-01-28T05:00:00Z"),
        scheduleLabel: "vie 6:00 p. m.",
        seats: 20,
        published: true,
        instructor: { name: "Carlos Docente" },
        enrollments: [
          { status: "COMPLETED", certificate: { status: "VALID" } },
          { status: "COMPLETED", certificate: { status: "REVOKED" } },
        ],
      },
    ]);

    const rows = await listEditions(ADMIN_ACCESS, COURSE, now);
    expect(
      rows.map((r) => ({ id: r.id, state: r.state, stateLabel: r.stateLabel, count: r.count })),
    ).toEqual([
      { id: "g-draft", state: "draft", stateLabel: "Borrador", count: "0 / 20 alumnos" },
      {
        id: "g-upcoming",
        state: "upcoming",
        stateLabel: "Empieza el 2 mar",
        count: "1 / 30 alumnos",
      },
      {
        id: "g-running",
        state: "running",
        stateLabel: "En curso · semana 2",
        count: "1 / 25 alumnos",
      },
      { id: "g-closed", state: "closed", stateLabel: "Cerrado", count: "1 certificado" },
    ]);
  });
});
