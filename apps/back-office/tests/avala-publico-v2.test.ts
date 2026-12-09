/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  CROCKFORD_ALPHABET,
  deriveCertificateState,
  generateAvalaCode,
  normalizeCertificateCode,
} from "../lib/certificate-code";
import { getVerificationByCode } from "../server/services/verification.service";
import { renderCertificatePdfBuffer } from "../server/services/certificate-pdf.service";
import {
  getPublicProfileBySlug,
  updatePublicProfileSlug,
} from "../server/services/public-profile.service";
import { db } from "../server/db";

vi.mock("@/server/db", () => {
  const mockDb = {
    certificate: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    certificateVerification: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };

  return {
    db: mockDb,
    prisma: mockDb,
  };
});

describe("Avala Público v2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // 1. Códigos Crockford base32 y derivación de estado
  // ---------------------------------------------------------------------------
  it("generateAvalaCode genera formato AVL-XXXX-XXXX sin caracteres ambiguos 0/O/1/I", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const code = generateAvalaCode();
      expect(code).toMatch(/^AVL-[2-9A-HJ-KM-NP-TV-Z]{4}-[2-9A-HJ-KM-NP-TV-Z]{4}$/);
      expect(code.slice(4)).not.toMatch(/[0O1ILU]/);
      seen.add(code);
    }
    expect(seen.size).toBe(40);
    expect(CROCKFORD_ALPHABET).not.toContain("0");
    expect(CROCKFORD_ALPHABET).not.toContain("O");
    expect(CROCKFORD_ALPHABET).not.toContain("1");
    expect(CROCKFORD_ALPHABET).not.toContain("I");
  });

  it("normalizeCertificateCode acepta minúsculas, sin guiones, espacios y formato legacy", () => {
    expect(normalizeCertificateCode("avl7q4k2m9x")).toBe("AVL-7Q4K-2M9X");
    expect(normalizeCertificateCode("  avl-7q4k-2m9x ")).toBe("AVL-7Q4K-2M9X");
    expect(normalizeCertificateCode("avl 2026 00418")).toBe("AVL-2026-00418");
    expect(normalizeCertificateCode("cfx20259831")).toBe("CFX-2025-9831");
  });

  it("deriveCertificateState deriva VALID, EXPIRED y REVOKED (REVOKED prevalece sobre vencido)", () => {
    const now = new Date("2026-11-22T12:00:00Z");

    expect(
      deriveCertificateState(
        {
          status: "VALID",
          expiresAt: new Date("2027-11-22T12:00:00Z"),
          revokedAt: null,
        },
        now,
      ),
    ).toBe("VALID");

    expect(
      deriveCertificateState(
        {
          status: "VALID",
          expiresAt: new Date("2026-01-01T00:00:00Z"),
          revokedAt: null,
        },
        now,
      ),
    ).toBe("EXPIRED");

    expect(
      deriveCertificateState(
        {
          status: "REVOKED",
          expiresAt: new Date("2025-01-01T00:00:00Z"),
          revokedAt: new Date("2026-06-01T00:00:00Z"),
        },
        now,
      ),
    ).toBe("REVOKED");
  });

  // ---------------------------------------------------------------------------
  // 2. Verificación pública /v/[codigo]
  // ---------------------------------------------------------------------------
  it("getVerificationByCode enmascara DNI, respeta publicShowGrades y oculta perfil si publicEnabled=false", async () => {
    vi.mocked(db.certificate.findFirst).mockResolvedValueOnce({
      id: "cert-1",
      code: "AVL-7Q4K-2M9X",
      status: "VALID",
      issuedAt: new Date("2026-11-01T12:00:00Z"),
      expiresAt: new Date("2028-11-01T12:00:00Z"),
      revokedAt: null,
      revocationReason: null,
      showRevokeReason: false,
      hours: 8,
      grade: 16,
      enrollment: {
        user: {
          name: "Rosa Quispe Huamán",
          documentNumber: "45895821",
          publicEnabled: false,
          publicSlug: "rosa-quispe",
          publicShowGrades: false,
        },
        course: {
          title: "Trabajo seguro en altura · Nivel 1",
          hours: 8,
          instructor: { institution: "Altura Segura SAC" },
          organization: {
            name: "Altura Segura SAC",
            legalName: "Altura Segura S.A.C.",
            slug: "altura-segura",
            ruc: "20601234567",
            accentColor: "#E8590C",
            initials: "AS",
            logoUrl: null,
            contactEmail: "hola@alturasegura.pe",
          },
        },
        submissions: [{ score: 16 }],
      },
    } as any);

    const dto = await getVerificationByCode("avl7q4k2m9x");

    expect(dto).not.toBeNull();
    expect(dto?.code).toBe("AVL-7Q4K-2M9X");
    expect(dto?.state).toBe("VALID");
    expect(dto?.documentMasked).toBe("•••• 5821");
    expect(JSON.stringify(dto)).not.toContain("45895821");
    expect(dto?.grade).toBeNull();
    expect(dto?.profileSlug).toBeNull();
  });

  it("getVerificationByCode devuelve motivo genérico salvo showRevokeReason=true", async () => {
    vi.mocked(db.certificate.findFirst).mockResolvedValueOnce({
      id: "cert-rev-1",
      code: "AVL-2026-00377",
      status: "REVOKED",
      issuedAt: new Date("2026-05-01T00:00:00Z"),
      expiresAt: null,
      revokedAt: new Date("2026-11-10T00:00:00Z"),
      revocationReason: "Motivo interno confidencial",
      showRevokeReason: false,
      hours: 8,
      grade: 15,
      enrollment: {
        user: {
          name: "Pedro Salazar",
          documentNumber: "70112233",
          publicEnabled: true,
          publicSlug: "pedro-salazar",
          publicShowGrades: true,
        },
        course: {
          title: "Trabajo seguro",
          hours: 8,
          instructor: { institution: "Altura Segura SAC" },
          organization: {
            name: "Altura Segura SAC",
            legalName: "Altura Segura S.A.C.",
            slug: "altura-segura",
            ruc: "20601234567",
            accentColor: "#E8590C",
            initials: "AS",
            logoUrl: null,
            contactEmail: "hola@alturasegura.pe",
          },
        },
        submissions: [],
      },
    } as any);

    const hiddenReason = await getVerificationByCode("AVL-2026-00377");
    expect(hiddenReason?.state).toBe("REVOKED");
    expect(hiddenReason?.revokeReason).not.toContain("confidencial");

    vi.mocked(db.certificate.findFirst).mockResolvedValueOnce({
      id: "cert-rev-2",
      code: "AVL-2026-00378",
      status: "REVOKED",
      issuedAt: new Date("2026-05-01T00:00:00Z"),
      expiresAt: null,
      revokedAt: new Date("2026-11-10T00:00:00Z"),
      revocationReason: "Recertificación anual vencida",
      showRevokeReason: true,
      hours: 8,
      grade: 15,
      enrollment: {
        user: {
          name: "Pedro Salazar",
          documentNumber: "70112233",
          publicEnabled: true,
          publicSlug: "pedro-salazar",
          publicShowGrades: true,
        },
        course: {
          title: "Trabajo seguro",
          hours: 8,
          instructor: { institution: "Altura Segura SAC" },
          organization: {
            name: "Altura Segura SAC",
            legalName: "Altura Segura S.A.C.",
            slug: "altura-segura",
            ruc: "20601234567",
            accentColor: "#E8590C",
            initials: "AS",
            logoUrl: null,
            contactEmail: "hola@alturasegura.pe",
          },
        },
        submissions: [],
      },
    } as any);

    const visibleReason = await getVerificationByCode("AVL-2026-00378");
    expect(visibleReason?.revokeReason).toBe("Recertificación anual vencida");
  });

  // ---------------------------------------------------------------------------
  // 3. PDF C3 (< 300 KB, 3 marcas, REVOCADO, nombre largo)
  // ---------------------------------------------------------------------------
  it("renderCertificatePdfBuffer genera PDF < 300 KB para las 3 marcas, REVOCADO y nombre largo", async () => {
    const brands = [
      {
        name: "Altura Segura SAC",
        accentColor: "#E8590C",
        initials: "AS",
        ruc: "20601234567",
        tagline: "Certificadora en seguridad industrial",
      },
      {
        name: "Instituto Contable del Norte",
        accentColor: "#0F5F5C",
        initials: "ICN",
        ruc: "20548791234",
        tagline: "Especialización contable",
      },
      {
        name: "Avala Academia",
        accentColor: "#2A2A28",
        initials: "AV",
        ruc: "20609988771",
        tagline: "Certificación verificable",
      },
    ];

    for (const org of brands) {
      const pdfBytes = await renderCertificatePdfBuffer({
        code: "AVL-7Q4K-2M9X",
        studentName: "María de los Ángeles Ñiquén Santisteban",
        courseTitle: "Trabajo seguro en altura · Nivel 1",
        hours: 16,
        grade: 18,
        issuedAtFormatted: "22 nov 2026",
        place: "Chiclayo, Perú",
        isRevoked: org.initials === "AV",
        organization: org,
        signers: [
          { name: "Ing. Carlos Mendoza", role: "Docente del curso" },
          { name: "Rocío Ñique Vera", role: "Gerencia general" },
        ],
      });

      const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
      expect(header).toBe("%PDF-");
      expect(pdfBytes.byteLength).toBeGreaterThan(5_000);
      expect(pdfBytes.byteLength).toBeLessThan(300 * 1024);
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Perfil público /p/[usuario] y regla de 30 días de slug
  // ---------------------------------------------------------------------------
  it("getPublicProfileBySlug devuelve null si publicEnabled=false", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      id: "u1",
      name: "Rosa Quispe",
      publicSlug: "rosa-quispe",
      publicEnabled: false,
      enrollments: [],
    } as any);

    const profile = await getPublicProfileBySlug("rosa-quispe");
    expect(profile).toBeNull();
  });

  it("getPublicProfileBySlug excluye revocados, ordena vigentes primero y respeta flags", async () => {
    const now = new Date("2026-11-22T12:00:00Z");
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      id: "u1",
      name: "Rosa Quispe Huamán",
      publicSlug: "rosa-quispe",
      publicHeadline: "Técnica en seguridad industrial",
      publicCity: "Chiclayo",
      publicEnabled: true,
      publicShowGrades: false,
      publicShowCity: false,
      publicIndexable: false,
      dniVerifiedAt: new Date("2026-10-01T00:00:00Z"),
      enrollments: [
        // Vencido primero en la lista para verificar ordenamiento
        {
          course: {
            title: "SSOMA 2025",
            hours: 10,
            instructor: { institution: "Altura Segura SAC" },
            organization: {
              id: "org-1",
              name: "Altura Segura SAC",
              slug: "altura-segura",
              accentColor: "#E8590C",
              initials: "AS",
              logoUrl: null,
            },
          },
          submissions: [{ score: 15 }],
          certificate: {
            id: "c-exp",
            code: "AVL-EXP1-1111",
            status: "VALID",
            shownOnProfile: true,
            issuedAt: new Date("2024-11-01T00:00:00Z"),
            expiresAt: new Date("2025-11-01T00:00:00Z"),
            revokedAt: null,
            hours: 10,
            grade: 15,
          },
        },
        // Vigente
        {
          course: {
            title: "Trabajo en altura N1",
            hours: 8,
            instructor: { institution: "Altura Segura SAC" },
            organization: {
              id: "org-1",
              name: "Altura Segura SAC",
              slug: "altura-segura",
              accentColor: "#E8590C",
              initials: "AS",
              logoUrl: null,
            },
          },
          submissions: [{ score: 18 }],
          certificate: {
            id: "c-val",
            code: "AVL-VAL1-2222",
            status: "VALID",
            shownOnProfile: true,
            issuedAt: new Date("2026-11-01T00:00:00Z"),
            expiresAt: new Date("2028-11-01T00:00:00Z"),
            revokedAt: null,
            hours: 8,
            grade: 18,
          },
        },
        // Revocado (debe excluirse)
        {
          course: {
            title: "Curso Revocado",
            hours: 20,
            instructor: { institution: "Altura Segura SAC" },
            organization: {
              id: "org-1",
              name: "Altura Segura SAC",
              slug: "altura-segura",
              accentColor: "#E8590C",
              initials: "AS",
              logoUrl: null,
            },
          },
          submissions: [],
          certificate: {
            id: "c-rev",
            code: "AVL-REV1-3333",
            status: "REVOKED",
            shownOnProfile: true,
            issuedAt: new Date("2026-01-01T00:00:00Z"),
            expiresAt: null,
            revokedAt: new Date("2026-06-01T00:00:00Z"),
            hours: 20,
            grade: 14,
          },
        },
      ],
    } as any);

    const profile = await getPublicProfileBySlug("rosa-quispe", now);

    expect(profile).not.toBeNull();
    expect(profile?.city).toBeNull();
    expect(profile?.dniVerified).toBe(true);
    expect(profile?.stats.validCertificatesCount).toBe(1);
    expect(profile?.stats.certifiedHours).toBe(8);
    expect(profile?.visibleCodes).not.toContain("AVL-REV1-3333");
    expect(profile?.groups[0].certificates.map((c) => c.state)).toEqual(["VALID", "EXPIRED"]);
    expect(profile?.groups[0].certificates[0].grade).toBeNull();
  });

  it("updatePublicProfileSlug rechaza cambios antes de 30 días y rechaza duplicados", async () => {
    const session = {
      user: { id: "u1", email: "rosa@avala.pe", name: "Rosa Quispe" },
    };

    const now = new Date("2026-11-22T12:00:00Z");

    // Cambiado hace 10 días -> debe fallar
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({
      publicSlug: "rosa-quispe",
      publicSlugUpdatedAt: new Date("2026-11-12T12:00:00Z"),
    } as any);

    await expect(updatePublicProfileSlug(session, "rosa-nueva", now)).rejects.toThrow("30 días");

    // Cambiado hace 45 días pero ya usado por otro usuario -> debe fallar
    vi.mocked(db.user.findUnique)
      .mockResolvedValueOnce({
        publicSlug: "rosa-quispe",
        publicSlugUpdatedAt: new Date("2026-10-01T12:00:00Z"),
      } as any)
      .mockResolvedValueOnce({ id: "otro-usuario" } as any);

    await expect(updatePublicProfileSlug(session, "slug-ocupado", now)).rejects.toThrow("en uso");
  });
});
