import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = {
  organizationMember: { findFirst: vi.fn(), update: vi.fn() },
  invitation: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  course: { count: vi.fn() },
  courseGroup: { updateMany: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
};
vi.mock("@/server/db", () => ({ db }));
const sendTeamInvitationEmail = vi.fn(async () => true);
vi.mock("@/server/services/access-email.service", () => ({
  INVITATION_DAYS: 7,
  generateSecureToken: () => "tok",
  sendTeamInvitationEmail,
}));

const { inviteTeamMember, removeTeamMember, changeTeamRole } =
  await import("../server/services/team.service");

const access = (role: "OWNER" | "ADMIN") =>
  ({ user: { id: "me", email: "me@x.pe", name: "Yo" }, organizationId: "org", role }) as never;
const invite = {
  name: "Miguel Torres",
  email: "Miguel@Gmail.com",
  role: "INSTRUCTOR",
  courseId: "",
};

beforeEach(() => vi.clearAllMocks());

describe("P15 · Equipo", () => {
  it("el administrador invita docentes; el correo se guarda en minúsculas", async () => {
    db.organizationMember.findFirst.mockResolvedValue(null);
    db.invitation.findFirst.mockResolvedValue(null);
    db.invitation.create.mockResolvedValue({ id: "inv1" });
    await expect(inviteTeamMember(access("ADMIN"), invite)).resolves.toEqual({ sent: true });
    expect(db.invitation.create.mock.calls[0]![0].data).toMatchObject({
      email: "miguel@gmail.com",
      role: "INSTRUCTOR",
      organizationId: "org",
    });
    expect(sendTeamInvitationEmail).toHaveBeenCalledWith("inv1");
  });

  it("solo el propietario invita administradores", async () => {
    await expect(
      inviteTeamMember(access("ADMIN"), { ...invite, role: "ADMIN" }),
    ).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(db.invitation.create).not.toHaveBeenCalled();
  });

  it("no invita a quien ya es parte del equipo", async () => {
    db.organizationMember.findFirst.mockResolvedValue({ id: "m1" });
    await expect(inviteTeamMember(access("OWNER"), invite)).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it("no quita a un docente que aún es responsable de un curso", async () => {
    db.organizationMember.findFirst.mockResolvedValue({
      id: "m2",
      role: "INSTRUCTOR",
      userId: "u2",
    });
    db.course.count.mockResolvedValue(2);
    await expect(removeTeamMember(access("ADMIN"), "m2")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("el administrador no puede quitar a otro administrador ni cambiar roles", async () => {
    db.organizationMember.findFirst.mockResolvedValue({ id: "m3", role: "ADMIN", userId: "u3" });
    await expect(removeTeamMember(access("ADMIN"), "m3")).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(changeTeamRole(access("ADMIN"), "m3", "INSTRUCTOR")).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("nadie se cambia su propio acceso", async () => {
    db.organizationMember.findFirst.mockResolvedValue({ id: "m0", role: "ADMIN", userId: "me" });
    await expect(removeTeamMember(access("OWNER"), "m0")).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});
