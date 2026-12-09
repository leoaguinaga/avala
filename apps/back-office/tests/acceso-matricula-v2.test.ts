import { beforeEach, describe, expect, it, vi } from "vitest";
import { validatePasswordRules, maskEmail } from "../lib/password-rules";
import { acceptInvitationToken } from "../server/services/access.service";
import {
  observeEnrollmentPayment,
  requestEnrollmentForUser,
  submitEnrollmentPaymentReceipt,
} from "../server/services/enrollment.service";
import { membershipLookup } from "./mocks/memberships";
import { AuthorizationError, assertOrgRole } from "../server/policies";
import { db } from "../server/db";

vi.mock("@/server/db", () => {
  return {
    db: {
      invitation: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      account: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      organizationMember: {
        upsert: vi.fn(),
        findUnique: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
      },
      courseGroup: {
        findMany: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        create: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    },
  };
});

describe("Avala Acceso & Matrícula v2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("validatePasswordRules y maskEmail", () => {
    it("valida longitud, inclusión de número y evita DNI o correo en la contraseña", () => {
      const tooShort = validatePasswordRules("Abc12", {
        email: "rosa.quispe@gmail.com",
        dni: "45895821",
      });
      expect(tooShort.minLength).toBe(false);
      expect(tooShort.allValid).toBe(false);

      const containsDni = validatePasswordRules("Segura45895821", {
        email: "rosa.quispe@gmail.com",
        dni: "45895821",
      });
      expect(containsDni.notDniOrEmail).toBe(false);
      expect(containsDni.allValid).toBe(false);

      const containsEmail = validatePasswordRules("rosa.quispe2026", {
        email: "rosa.quispe@gmail.com",
        dni: "45895821",
      });
      expect(containsEmail.notDniOrEmail).toBe(false);
      expect(containsEmail.allValid).toBe(false);

      const noNumber = validatePasswordRules("AvalaSeguraSinNumero", {
        email: "rosa.quispe@gmail.com",
        dni: "45895821",
      });
      expect(noNumber.hasNumber).toBe(false);
      expect(noNumber.allValid).toBe(false);

      const valid = validatePasswordRules("Certifox#2026", {
        email: "rosa.quispe@gmail.com",
        dni: "45895821",
      });
      expect(valid).toEqual({
        minLength: true,
        notDniOrEmail: true,
        hasNumber: true,
        allValid: true,
      });
    });

    it("enmascara correos preservando prefijo y dominio", () => {
      expect(maskEmail("rosa.quispe@gmail.com")).toBe("ro••••@gmail.com");
      expect(maskEmail("a@avala.pe")).toBe("a••••@avala.pe");
    });
  });

  describe("acceptInvitationToken", () => {
    it("activa usuario, credencial y membresía para una invitación vigente", async () => {
      const now = new Date("2026-11-22T12:00:00.000Z");
      vi.mocked(db.invitation.findUnique).mockResolvedValue({
        id: "inv-1",
        token: "inv-vigente-demo",
        email: "camila.torres@avala.pe",
        name: "Camila Torres Huamán",
        documentNumber: "74561289",
        role: "STUDENT",
        organizationId: "org-altura",
        courseId: "course-1",
        acceptedAt: null,
        expiresAt: new Date("2026-11-29T12:00:00.000Z"),
        createdAt: now,
      } as never);

      vi.mocked(db.user.findUnique).mockResolvedValue(null);
      vi.mocked(db.user.create).mockResolvedValue({
        id: "user-camila",
        email: "camila.torres@avala.pe",
        name: "Camila Torres Huamán",
      } as never);
      vi.mocked(db.account.findFirst).mockResolvedValue(null);
      vi.mocked(db.account.create).mockResolvedValue({ id: "acc-1" } as never);
      vi.mocked(db.organizationMember.upsert).mockResolvedValue({ id: "mem-1" } as never);
      vi.mocked(db.enrollment.upsert).mockResolvedValue({ id: "enr-1" } as never);
      vi.mocked(db.invitation.update).mockResolvedValue({ id: "inv-1" } as never);

      const res = await acceptInvitationToken(
        { token: "inv-vigente-demo", password: "MiClaveSegura2026" },
        now,
      );

      expect(res).toEqual({
        email: "camila.torres@avala.pe",
        organizationId: "org-altura",
      });
      expect(db.user.create).toHaveBeenCalledTimes(1);
      expect(db.account.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "user-camila",
            providerId: "credential",
          }),
        }),
      );
      expect(db.organizationMember.upsert).toHaveBeenCalledTimes(1);
      expect(db.enrollment.upsert).toHaveBeenCalledTimes(1);
      expect(db.invitation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "inv-1" },
          data: { acceptedAt: now },
        }),
      );
    });

    it("rechaza invitaciones vencidas", async () => {
      const now = new Date("2026-11-22T12:00:00.000Z");
      vi.mocked(db.invitation.findUnique).mockResolvedValue({
        id: "inv-exp",
        token: "inv-vencida-demo",
        email: "rosa.quispe@avala.pe",
        name: "Rosa Quispe",
        documentNumber: "45895821",
        role: "STUDENT",
        organizationId: "org-altura",
        courseId: null,
        acceptedAt: null,
        expiresAt: new Date("2026-11-21T12:00:00.000Z"),
        createdAt: now,
      } as never);

      await expect(
        acceptInvitationToken({ token: "inv-vencida-demo", password: "MiClaveSegura2026" }, now),
      ).rejects.toThrow("venció");
    });
  });

  describe("requestEnrollmentForUser (cuenta primero)", () => {
    const now = new Date("2026-12-01T15:00:00.000Z");
    const base = { userId: "u-rosa", courseId: "c1", now };
    const group = (over: Record<string, unknown> = {}) => ({
      id: "g-dic",
      seats: 20,
      startsAt: new Date("2026-12-15T00:00:00.000Z"),
      enrollmentClosesAt: null,
      _count: { enrollments: 3 },
      ...over,
    });

    beforeEach(() => {
      vi.mocked(db.user.findUnique).mockResolvedValue({
        id: "u-rosa",
        emailVerified: true,
      } as never);
      vi.mocked(db.course.findUnique).mockResolvedValue({
        id: "c1",
        published: true,
        organization: null,
      } as never);
      vi.mocked(db.courseGroup.findMany).mockResolvedValue([]);
      vi.mocked(db.enrollment.findUnique).mockResolvedValue(null);
      vi.mocked(db.enrollment.create).mockResolvedValue({
        id: "enr-new",
        status: "PENDING",
      } as never);
    });

    it("no matricula sin cuenta", async () => {
      vi.mocked(db.user.findUnique).mockResolvedValue(null);
      await expect(requestEnrollmentForUser(base)).rejects.toThrow("Ingresa a tu cuenta");
      expect(db.enrollment.create).not.toHaveBeenCalled();
    });

    it("no matricula con el correo sin confirmar", async () => {
      vi.mocked(db.user.findUnique).mockResolvedValue({
        id: "u-rosa",
        emailVerified: false,
      } as never);
      await expect(requestEnrollmentForUser(base)).rejects.toThrow("Confirma tu correo");
      expect(db.enrollment.create).not.toHaveBeenCalled();
    });

    it("crea matrícula PENDING a nombre de la sesión, con reserva de 48 h y accessToken", async () => {
      const res = await requestEnrollmentForUser(base);
      expect(res.enrollmentId).toBe("enr-new");
      expect(res.accessToken).toMatch(/^[a-f0-9]{32}$/);
      expect(db.user.create).not.toHaveBeenCalled();
      expect(db.enrollment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "u-rosa",
            courseId: "c1",
            status: "PENDING",
            reservedUntil: new Date(now.getTime() + 48 * 60 * 60 * 1000),
          }),
        }),
      );
    });

    it("una matrícula por curso y alumno: si ya existe, devuelve la misma", async () => {
      vi.mocked(db.enrollment.findUnique).mockResolvedValue({
        id: "enr-old",
        status: "PENDING",
        groupId: null,
        accessToken: "tok-existente",
        reservedUntil: new Date("2026-12-02T15:00:00.000Z"),
      } as never);
      const res = await requestEnrollmentForUser(base);
      expect(res).toMatchObject({ enrollmentId: "enr-old", accessToken: "tok-existente" });
      expect(db.enrollment.create).not.toHaveBeenCalled();
    });

    it("rechaza un curso no publicado", async () => {
      vi.mocked(db.course.findUnique).mockResolvedValue({ id: "c1", published: false } as never);
      await expect(requestEnrollmentForUser(base)).rejects.toThrow("no está disponible");
    });

    it("exige elegir grupo si el curso tiene grupos publicados", async () => {
      vi.mocked(db.courseGroup.findMany).mockResolvedValue([group()] as never);
      await expect(requestEnrollmentForUser(base)).rejects.toThrow("Elige un grupo");
    });

    it("guarda el grupo elegido en la matrícula", async () => {
      vi.mocked(db.courseGroup.findMany).mockResolvedValue([group()] as never);
      const res = await requestEnrollmentForUser({ ...base, groupId: "g-dic" });
      expect(res.status).toBe("PENDING");
      expect(db.enrollment.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ groupId: "g-dic" }) }),
      );
    });

    it("rechaza un grupo sin cupos o con la matrícula cerrada", async () => {
      vi.mocked(db.courseGroup.findMany).mockResolvedValue([group({ seats: 3 })] as never);
      await expect(requestEnrollmentForUser({ ...base, groupId: "g-dic" })).rejects.toThrow(
        "no tiene cupos",
      );

      vi.mocked(db.courseGroup.findMany).mockResolvedValue([
        group({ enrollmentClosesAt: new Date("2026-11-30T00:00:00.000Z") }),
      ] as never);
      await expect(requestEnrollmentForUser({ ...base, groupId: "g-dic" })).rejects.toThrow(
        "ya cerró",
      );
    });

    it("no le niega el cupo a quien ya ocupa ese grupo", async () => {
      vi.mocked(db.courseGroup.findMany).mockResolvedValue([group({ seats: 3 })] as never);
      vi.mocked(db.enrollment.findUnique).mockResolvedValue({
        id: "enr-old",
        status: "PENDING",
        groupId: "g-dic",
        accessToken: "tok",
        reservedUntil: new Date("2026-12-02T15:00:00.000Z"),
      } as never);
      const res = await requestEnrollmentForUser({ ...base, groupId: "g-dic" });
      expect(res.enrollmentId).toBe("enr-old");
    });
  });

  describe("observeEnrollmentPayment y submitEnrollmentPaymentReceipt", () => {
    // Plan 004: observar pagos es de la organización. inst-1 es ADMIN de org-1; inst-other es
    // docente del curso pero no puede observar.
    const ownerSession = { user: { id: "inst-1", email: "admin@avala.pe" } };
    const alienSession = { user: { id: "inst-other", email: "docente@avala.pe" } };

    it("exige autorización de la organización y motivo mínimo de 10 caracteres al observar", async () => {
      vi.mocked(db.organizationMember.findUnique).mockImplementation(
        membershipLookup({ "org-1:inst-1": "ADMIN", "org-1:inst-other": "INSTRUCTOR" }) as never,
      );
      vi.mocked(db.enrollment.findUnique).mockResolvedValue({
        id: "enr-1",
        status: "PENDING",
        user: { email: "diego@avala.pe", name: "Diego Paredes" },
        course: { title: "SSOMA", organizationId: "org-1", instructorId: "inst-other" },
      } as never);

      await expect(
        observeEnrollmentPayment(alienSession, {
          enrollmentId: "enr-1",
          reason: "Falta S/ 30.00 en la transferencia.",
        }),
      ).rejects.toThrow(AuthorizationError);

      await expect(
        observeEnrollmentPayment(ownerSession, {
          enrollmentId: "enr-1",
          reason: "Corto",
        }),
      ).rejects.toThrow("al menos 10 caracteres");

      vi.mocked(db.enrollment.update).mockResolvedValue({
        id: "enr-1",
        status: "OBSERVED",
      } as never);
      vi.mocked(db.auditLog.create).mockResolvedValue({ id: "aud-1" } as never);

      const obs = await observeEnrollmentPayment(ownerSession, {
        enrollmentId: "enr-1",
        reason: "Falta S/ 30.00 en el yapeo enviado.",
        amountReceivedPen: 120,
      });

      expect(obs.status).toBe("OBSERVED");
      expect(db.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "enr-1" },
          data: expect.objectContaining({
            status: "OBSERVED",
            observedReason: "Falta S/ 30.00 en el yapeo enviado.",
            paymentAmountReceived: 120,
          }),
        }),
      );
      expect(db.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "OBSERVE_PAYMENT",
            targetId: "enr-1",
          }),
        }),
      );
    });

    it("devuelve matrícula OBSERVED a PENDING y limpia observedReason al reenviar comprobante", async () => {
      const submittedAt = new Date("2026-11-22T18:30:00.000Z");
      vi.mocked(db.enrollment.findUnique).mockResolvedValue({
        id: "enr-obs",
        status: "OBSERVED",
        accessToken: "mat-pago-observado",
        paymentOperationCode: "03912844",
        paymentReceiptUrl: null,
      } as never);
      vi.mocked(db.enrollment.update).mockResolvedValue({
        id: "enr-obs",
        status: "PENDING",
      } as never);

      const result = await submitEnrollmentPaymentReceipt({
        accessToken: "mat-pago-observado",
        method: "YAPE",
        operationCode: "05991234",
        now: submittedAt,
      });

      expect(result).toEqual({
        enrollmentId: "enr-obs",
        status: "PENDING",
      });
      expect(db.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "enr-obs" },
          data: expect.objectContaining({
            status: "PENDING",
            paymentMethod: "YAPE",
            paymentOperationCode: "05991234",
            paymentSubmittedAt: submittedAt,
            observedReason: null,
            paymentAmountReceived: null,
          }),
        }),
      );
    });
  });

  describe("assertOrgRole policy", () => {
    it("permite roles autorizados y rechaza roles sin permiso", () => {
      expect(() => assertOrgRole({ role: "OWNER" }, ["OWNER", "ADMIN"])).not.toThrow();
      expect(() => assertOrgRole({ role: "STUDENT" }, ["OWNER", "ADMIN"])).toThrow(
        AuthorizationError,
      );
      expect(() => assertOrgRole(null, ["STUDENT"])).toThrow(AuthorizationError);
    });
  });
});
