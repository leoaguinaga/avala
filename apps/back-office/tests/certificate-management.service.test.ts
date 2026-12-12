import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const prismaMock = {
  enrollment: { findUnique: vi.fn(), findMany: vi.fn() },
  certificate: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
};

const auditMock = vi.fn();

vi.mock("@/server/db", () => ({ prisma: prismaMock, db: prismaMock }));
vi.mock("@/server/audit", () => ({ recordAudit: auditMock, recordAuditSafe: auditMock }));
vi.mock("@/server/org-access", () => ({
  requireOrgRole: vi.fn(),
  requireActiveOrgRole: vi.fn(),
}));
vi.mock("@/server/services/storage.service", () => ({
  getR2Client: vi.fn(() => null),
  privateMediaUrl: vi.fn(async (key: string) => `https://signed.local/${key}`),
  putServerObject: vi.fn(),
}));
vi.mock("@/server/certificate-qr", () => ({
  publicBaseUrl: () => "https://avala.pe",
  printedVerifyUrl: (code: string) => `avala.pe/v/${code}`,
}));

const { autoIssueCertificate, certificateExpiry } =
  await import("../server/services/certificate-management.service");
const { loadCertificateC3PropsByCode } = await import("../server/services/certificate-pdf.service");

function makeEnrollment(overrides: Record<string, unknown> = {}) {
  return {
    id: "enr-1",
    userId: "u-student",
    courseId: "c-1",
    status: "COMPLETED",
    user: { name: "Rosa Quispe" },
    certificate: null,
    submissions: [
      { assessmentId: "a-exam", score: 18, status: "APPROVED" },
      { assessmentId: "a-task", score: 15, status: "APPROVED" },
    ],
    course: {
      title: "Rescate en Altura",
      hours: 24,
      organizationId: "org-1",
      certAutoIssue: true,
      certValidityMonths: 12,
      organization: { city: "Lima" },
      assessments: [
        { id: "a-exam", kind: "EXAM", passingScore: 14 },
        { id: "a-task", kind: "TASK", passingScore: 14 },
      ],
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("certificate-management.service · certificateExpiry", () => {
  it("calcula el vencimiento en meses o devuelve null si no tiene vigencia", () => {
    const issued = new Date("2026-03-15T15:00:00.000Z");

    const exp12 = certificateExpiry(issued, 12)!;
    expect(exp12.getFullYear()).toBe(2027);
    expect(exp12.getMonth()).toBe(issued.getMonth());
    expect(exp12.getDate()).toBe(issued.getDate());

    const exp24 = certificateExpiry(issued, 24)!;
    expect(exp24.getFullYear()).toBe(2028);

    expect(certificateExpiry(issued, null)).toBeNull();
    expect(certificateExpiry(issued, 0)).toBeNull();
    expect(certificateExpiry(issued, -6)).toBeNull();
  });
});

describe("certificate-management.service · autoIssueCertificate", () => {
  it("emite automáticamente solo cuando el curso tiene certAutoIssue y la matrícula está COMPLETED", async () => {
    prismaMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment());
    prismaMock.certificate.findUnique.mockResolvedValueOnce(null);
    prismaMock.certificate.create.mockImplementationOnce(async ({ data }) => ({
      ...data,
      id: "cert-1",
    }));

    const code = await autoIssueCertificate("enr-1");
    expect(code).toMatch(/^AVL-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const created = prismaMock.certificate.create.mock.calls[0]![0].data;
    expect(created.enrollmentId).toBe("enr-1");
    expect(created.grade).toBe(18);
    expect(created.hours).toBe(24);
    expect(created.expiresAt).toBeInstanceOf(Date);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "u-student",
        action: "AUTO_ISSUE_CERTIFICATE",
        organizationId: "org-1",
      }),
    );
  });

  it("no emite si certAutoIssue es false, si la matrícula no está COMPLETED o si ya tenía certificado", async () => {
    // 1. Sin emisión automática
    prismaMock.enrollment.findUnique.mockResolvedValueOnce(
      makeEnrollment({
        course: { ...makeEnrollment().course, certAutoIssue: false },
      }),
    );
    expect(await autoIssueCertificate("enr-1")).toBeNull();

    // 2. Matrícula aún ACTIVE
    prismaMock.enrollment.findUnique.mockResolvedValueOnce(makeEnrollment({ status: "ACTIVE" }));
    expect(await autoIssueCertificate("enr-1")).toBeNull();

    // 3. Ya tiene certificado
    prismaMock.enrollment.findUnique.mockResolvedValueOnce(
      makeEnrollment({ certificate: { code: "AVL-AAAA-BBBB", sha256: "abc" } }),
    );
    expect(await autoIssueCertificate("enr-1")).toBeNull();

    // 4. Matrícula inexistente
    prismaMock.enrollment.findUnique.mockResolvedValueOnce(null);
    expect(await autoIssueCertificate("no-existe")).toBeNull();

    expect(prismaMock.certificate.create).not.toHaveBeenCalled();
  });
});

describe("certificate-pdf.service · firmantes (certSignerIds)", () => {
  const allSigners = [
    { id: "sig-1", name: "Ing. Marco Salas", role: "Gerente", signatureKey: "signatures/1.png" },
    { id: "sig-2", name: "Lic. Ana Ríos", role: "Directora", signatureKey: "signatures/2.png" },
  ];

  function certRecord(certSignerIds: string[]) {
    return {
      id: "cert-1",
      code: "AVL-1234-5678",
      status: "VALID",
      issuedAt: new Date("2026-06-01T15:00:00Z"),
      expiresAt: null,
      revokedAt: null,
      hours: 20,
      grade: 18,
      place: "Lima",
      pdfKey: null,
      enrollment: {
        user: { name: "Rosa Quispe", institution: null },
        submissions: [],
        course: {
          title: "Rescate en Altura",
          hours: 20,
          certSignerIds,
          instructor: { name: "Carlos Mendoza", institution: null },
          organization: {
            name: "Altura Segura",
            ruc: "20601234567",
            tagline: null,
            accentColor: "#E8590C",
            initials: "AS",
            city: "Lima",
            signers: allSigners,
          },
        },
      },
    };
  }

  it("certSignerIds vacío incluye a todos los firmantes de la organización", async () => {
    prismaMock.certificate.findFirst.mockResolvedValueOnce(certRecord([]));
    const loaded = await loadCertificateC3PropsByCode("AVL-1234-5678");
    expect(loaded?.props.signers.map((s) => s.name)).toEqual(["Ing. Marco Salas", "Lic. Ana Ríos"]);
  });

  it("certSignerIds explícito filtra únicamente a los firmantes seleccionados", async () => {
    prismaMock.certificate.findFirst.mockResolvedValueOnce(certRecord(["sig-2"]));
    const loaded = await loadCertificateC3PropsByCode("AVL-1234-5678");
    expect(loaded?.props.signers).toEqual([
      {
        name: "Lic. Ana Ríos",
        role: "Directora",
        signatureImageSrc: "https://signed.local/signatures/2.png",
      },
    ]);
  });
});
