import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyEnrollmentActivated } from "../server/services/access-email.service";
import { db } from "../server/db";
import { sendEmail } from "../server/email/send";

vi.mock("@/server/db", () => ({
  db: {
    enrollment: { findUnique: vi.fn() },
    account: { findFirst: vi.fn() },
    invitation: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  },
}));
vi.mock("@/server/email/send", () => ({ sendEmail: vi.fn() }));

type Any = never;
const org = {
  id: "org-1",
  name: "Instituto Contable del Norte",
  accentColor: "#0F766E",
  initials: "ICN",
  contactEmail: "contacto@icn.pe",
};
const enrollment = {
  id: "enr-1",
  user: { id: "u-1", name: "Rosa Quispe", email: "rosa@correo.pe", documentNumber: "45678912" },
  course: { id: "c-1", title: "NIIF para pymes", organization: org },
};

describe("Acceso del alumno tras confirmar el pago (access-email.service)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sendEmail).mockResolvedValue({ sent: true, id: "em-1" });
    vi.mocked(db.enrollment.findUnique).mockResolvedValue(enrollment as Any);
  });

  it("sin contraseña: crea una invitación al curso y envía el enlace para crearla", async () => {
    vi.mocked(db.account.findFirst).mockResolvedValue(null);
    vi.mocked(db.invitation.findFirst).mockResolvedValue(null);
    vi.mocked(db.invitation.create).mockResolvedValue({ id: "inv-1" } as Any);
    vi.mocked(db.invitation.findUnique).mockResolvedValue({
      id: "inv-1",
      token: "tok123",
      email: "rosa@correo.pe",
      name: "Rosa Quispe",
      acceptedAt: null,
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
      organization: org,
      course: { title: "NIIF para pymes" },
    } as Any);

    await expect(notifyEnrollmentActivated("enr-1")).resolves.toBe("invitation");

    expect(db.invitation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "rosa@correo.pe",
        role: "STUDENT",
        organizationId: "org-1",
        courseId: "c-1",
      }),
    });
    const msg = vi.mocked(sendEmail).mock.calls[0]![0];
    expect(msg.to).toBe("rosa@correo.pe");
    expect(msg.text).toContain("/invitacion/tok123");
    expect(msg.fromName).toBe("Instituto Contable del Norte vía Avala");
    expect(msg.replyTo).toBe("contacto@icn.pe");
  });

  it("con una invitación pendiente del mismo curso: la renueva en vez de duplicarla", async () => {
    vi.mocked(db.account.findFirst).mockResolvedValue(null);
    vi.mocked(db.invitation.findFirst).mockResolvedValue({ id: "inv-old" } as Any);
    vi.mocked(db.invitation.update).mockResolvedValue({ id: "inv-old" } as Any);
    vi.mocked(db.invitation.findUnique).mockResolvedValue(null);

    await notifyEnrollmentActivated("enr-1");

    expect(db.invitation.create).not.toHaveBeenCalled();
    expect(db.invitation.update).toHaveBeenCalledWith({
      where: { id: "inv-old" },
      data: expect.objectContaining({ token: expect.any(String), expiresAt: expect.any(Date) }),
    });
  });

  it("con contraseña: avisa que el curso está habilitado, sin invitación", async () => {
    vi.mocked(db.account.findFirst).mockResolvedValue({ id: "acc-1" } as Any);

    await expect(notifyEnrollmentActivated("enr-1")).resolves.toBe("access");

    expect(db.invitation.create).not.toHaveBeenCalled();
    expect(vi.mocked(sendEmail).mock.calls[0]![0].text).toContain("/aula");
  });

  it("si el correo falla, informa «failed» sin lanzar", async () => {
    vi.mocked(db.account.findFirst).mockResolvedValue({ id: "acc-1" } as Any);
    vi.mocked(sendEmail).mockResolvedValue({ sent: false, reason: "network" });

    await expect(notifyEnrollmentActivated("enr-1")).resolves.toBe("failed");
  });

  it("si la base falla, informa «failed» sin lanzar (el pago ya quedó confirmado)", async () => {
    vi.mocked(db.enrollment.findUnique).mockRejectedValue(new Error("db caída"));

    await expect(notifyEnrollmentActivated("enr-1")).resolves.toBe("failed");
  });
});
