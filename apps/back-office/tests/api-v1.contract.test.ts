/**
 * Tests de contrato de /api/v1 (plan 003 · Fase 3).
 * Por endpoint: entrada inválida → 400, no encontrado → 404, salida = esquema de @avala/contracts.
 * Los servicios se simulan: aquí se prueba la capa HTTP (validación, errores, caché, clave, límites).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  apiError,
  CLIENT_IP_HEADER,
  coursePageResponse,
  createEnrollmentResponse,
  enrollmentCheckoutResponse,
  listCoursesResponse,
  meResponse,
  myProfileResponse,
  organizationPageResponse,
  profilePageResponse,
  receiptUploadResponse,
  SERVICE_KEY_HEADER,
  sitemapResponse,
  submitReceiptResponse,
  verificationResponse,
  type CertificateView,
  type CoursePageResponse,
  type EnrollmentCheckoutResponse,
  type OrganizationPageResponse,
  type ProfilePageResponse,
  type PublicCourseCard,
  type VerificationResponse,
} from "@avala/contracts";
import type { z } from "zod";

vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));
vi.mock("@/server/services/public-catalog.service", () => ({
  listPublicCourseCards: vi.fn(),
  listPublicCourseCardsByOrgSlug: vi.fn(),
  getPublicOrganization: vi.fn(),
}));
vi.mock("@/server/services/course-page.service", () => ({ getCoursePageData: vi.fn() }));
vi.mock("@/server/services/verification.service", () => ({
  getVerificationByCode: vi.fn(),
  recordCertificateVerification: vi.fn(),
}));
vi.mock("@/server/services/profile-page.service", () => ({ getProfilePageData: vi.fn() }));
vi.mock("@/server/services/enrollment.service", () => ({
  getEnrollmentCheckoutByToken: vi.fn(),
  submitEnrollmentPaymentReceipt: vi.fn(),
  requestEnrollmentForUser: vi.fn(),
}));
vi.mock("@/server/services/public-enrollment.service", () => ({
  createReceiptUploadUrl: vi.fn(),
}));
vi.mock("@/server/services/my-account.service", () => ({
  getMe: vi.fn(),
  getMyProfile: vi.fn(),
}));
vi.mock("@/server/services/demo-request.service", () => ({ createDemoRequest: vi.fn() }));
vi.mock("@/server/services/organization.service", () => ({
  listPublicOrganizationsAndCoursesForSitemap: vi.fn(),
}));

import { auth } from "@/server/auth";
import { resetRateLimits } from "@/server/rate-limit";
import * as catalog from "@/server/services/public-catalog.service";
import { getCoursePageData } from "@/server/services/course-page.service";
import * as verification from "@/server/services/verification.service";
import { getProfilePageData } from "@/server/services/profile-page.service";
import * as enrollment from "@/server/services/enrollment.service";
import * as publicEnrollment from "@/server/services/public-enrollment.service";
import * as myAccount from "@/server/services/my-account.service";
import { createDemoRequest } from "@/server/services/demo-request.service";
import { listPublicOrganizationsAndCoursesForSitemap } from "@/server/services/organization.service";

import * as coursesRoute from "@/app/api/v1/public/courses/route";
import * as orgRoute from "@/app/api/v1/public/orgs/[org]/route";
import * as courseRoute from "@/app/api/v1/public/orgs/[org]/courses/[course]/route";
import * as certificateRoute from "@/app/api/v1/public/certificates/[code]/route";
import * as profileRoute from "@/app/api/v1/public/profiles/[user]/route";
import * as checkoutRoute from "@/app/api/v1/public/enrollments/[token]/route";
import * as receiptRoute from "@/app/api/v1/public/enrollments/[token]/receipt/route";
import * as uploadRoute from "@/app/api/v1/public/enrollments/[token]/receipt-upload/route";
import * as demoRoute from "@/app/api/v1/public/demo-requests/route";
import * as sitemapRoute from "@/app/api/v1/public/sitemap/route";
import * as meRoute from "@/app/api/v1/me/route";
import * as meEnrollmentsRoute from "@/app/api/v1/me/enrollments/route";
import * as meProfileRoute from "@/app/api/v1/me/profile/route";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const KEY = "clave-de-servicio-de-prueba";
const SITE = "http://localhost:4321";

type Handler = (
  req: Request,
  ctx: { params: Promise<Record<string, string>> },
) => Promise<Response>;

async function call(
  handler: unknown,
  {
    path = "/",
    method = "GET",
    params = {},
    body,
    headers = {},
    service = false,
  }: {
    path?: string;
    method?: string;
    params?: Record<string, string>;
    body?: unknown;
    headers?: Record<string, string>;
    service?: boolean;
  } = {},
) {
  const req = new Request(`http://localhost:3000${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(service ? { [SERVICE_KEY_HEADER]: KEY } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const res = await (handler as Handler)(req, { params: Promise.resolve(params) });
  const text = await res.text();
  return { res, json: text ? JSON.parse(text) : null };
}

/** Espera un error con la forma única `{ error: { code, message } }`. */
function expectError(r: Awaited<ReturnType<typeof call>>, status: number, code: string) {
  expect(r.res.status).toBe(status);
  expect(apiError.parse(r.json).error.code).toBe(code);
  expect(r.res.headers.get("cache-control")).toBe("private, no-store");
}

function expectBody<S extends z.ZodType>(
  r: Awaited<ReturnType<typeof call>>,
  schema: S,
  status = 200,
) {
  expect(r.res.status).toBe(status);
  return schema.parse(r.json);
}

// ---------------------------------------------------------------------------
// Datos de ejemplo (tipados con el contrato: si el contrato cambia, esto no compila)
// ---------------------------------------------------------------------------

const org = { slug: "altura-segura", name: "Altura Segura SAC", initials: "AS", color: "#c2410c" };

const card: PublicCourseCard = {
  id: "c1",
  slug: "trabajo-en-altura",
  title: "Trabajo seguro en altura",
  category: "Seguridad",
  hours: 24,
  modality: "Presencial",
  pricePen: 180,
  tag: "few",
  seatsLeft: 3,
  nextStart: "2026-12-15T13:00:00.000Z",
  enrollmentOpen: true,
  org,
};

const orgPage: OrganizationPageResponse = {
  org: {
    ...org,
    ruc: "20601234567",
    tagline: null,
    logoUrl: null,
    city: "Lima",
    phone: null,
  },
  courses: [card],
  signers: [{ name: "Ing. Carlos Mendoza", role: "Docente del curso" }],
  stats: { activeCourses: 1, certificatesIssued: 42, firstYear: 2024 },
};

const coursePage: CoursePageResponse = {
  org: {
    ...org,
    tagline: null,
    ruc: null,
    city: "Lima",
    logoUrl: null,
    phone: null,
    email: null,
    payment: { yape: { number: "999999999", holder: "Altura Segura" }, plin: null, bank: null },
  },
  course: {
    id: "c1",
    slug: "trabajo-en-altura",
    title: "Trabajo seguro en altura",
    summary: "Curso práctico.",
    category: "Seguridad",
    level: "Básico",
    hours: 24,
    modality: "Presencial",
    pricePen: 180,
    passingScore: 14,
    liveCount: 2,
    lessonsCount: 6,
    instructor: { name: "Marco Viteri", initials: "MV", about: null },
    modules: [
      {
        id: "m1",
        title: "Módulo 1",
        lessons: [{ id: "l1", title: "Arnés", kind: "VIDEO", durationMin: 12 }],
      },
    ],
  },
  groups: [
    {
      id: "g1",
      name: "Grupo diciembre",
      startsAt: "2026-12-15T13:00:00.000Z",
      endsAt: null,
      scheduleLabel: "Sáb 9:00",
      location: "Lima",
      modality: "Presencial",
      pricePen: 180,
      seatsLeft: 3,
      open: true,
    },
  ],
  signers: [{ name: "Ana Pérez", role: "Gerente" }],
};

const certView: CertificateView = {
  code: "AVL-7K2M-9QXR",
  number: null,
  kind: "Certificado de aprobación",
  holderName: "Rosa Quispe Huamán",
  courseTitle: "Trabajo seguro en altura",
  courseDetail: null,
  hours: 24,
  grade: "18 / 20",
  issued: "14 nov 2026",
  place: "Lima",
  verifyUrl: "avala.pe/v/AVL-7K2M-9QXR",
  org: {
    name: org.name,
    subtitle: null,
    initials: "AS",
    color: org.color,
    logoUrl: null,
    city: "Lima",
  },
  signers: [{ name: "Ana Pérez", role: "Gerente", signatureUrl: null }],
  qrSvg: "<svg/>",
};

const verified: VerificationResponse = {
  id: "cert1",
  code: certView.code,
  state: "VALID",
  verifiedAtFormatted: "8 dic 2026, 13:00",
  holderName: certView.holderName,
  holderFirstName: "Rosa",
  documentMasked: "4587****",
  courseTitle: certView.courseTitle,
  hours: 24,
  grade: 18,
  issuedAtFormatted: "14 nov 2026",
  expiresAtFormatted: null,
  revokedAtFormatted: null,
  revokeReason: null,
  profileSlug: "rosa-quispe",
  documentType: "DNI",
  certificate: certView,
  organization: {
    name: org.name,
    legalName: org.name,
    slug: org.slug,
    ruc: null,
    accentColor: org.color,
    initials: "AS",
    logoUrl: null,
    contactEmail: null,
    city: "Lima",
    tagline: null,
  },
};

const profile: ProfilePageResponse = {
  slug: "rosa-quispe",
  name: "Rosa Quispe Huamán",
  initials: "RQ",
  headline: null,
  city: "Lima",
  dniVerified: true,
  indexable: true,
  publicEnabled: true,
  isOwner: false,
  cards: [],
  past: [],
};

const checkout: EnrollmentCheckoutResponse = {
  enrollmentId: "e1",
  accessToken: "tok_1234567890",
  stage: "PAYMENT_PENDING",
  status: "PENDING",
  course: {
    id: "c1",
    slug: "trabajo-en-altura",
    title: "Trabajo seguro en altura",
    hours: 24,
    level: "Básico",
    pricePen: 180,
  },
  organization: {
    id: "o1",
    slug: org.slug,
    name: org.name,
    accentColor: org.color,
    initials: "AS",
    logoUrl: null,
    contactEmail: null,
    contactPhone: null,
    yapeNumber: "999999999",
    yapeHolder: "Altura Segura",
    plinNumber: null,
    bankName: null,
    bankAccount: null,
    bankCci: null,
  },
  student: {
    firstName: "Rosa",
    fullName: "Rosa Quispe Huamán",
    email: "rosa@example.com",
    emailMasked: "r***@example.com",
    documentMasked: "4587****",
  },
  payment: {
    method: null,
    operationCode: null,
    hasReceipt: false,
    submittedAtIso: null,
    amountReceivedPen: null,
    observedReason: null,
    reservedUntilIso: "2026-12-10T13:00:00.000Z",
    activatedAtIso: null,
    receiptNumber: null,
    paymentReference: "AVL-E1",
  },
  whatsappUrl: "https://wa.me/51999999999",
};

const enrollmentBody = { courseId: "c1", groupId: "g1" };

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  vi.stubEnv("AVALA_SERVICE_KEY", KEY);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

describe("GET /api/v1/public/courses", () => {
  it("devuelve el catálogo con la forma del contrato y caché de CDN", async () => {
    vi.mocked(catalog.listPublicCourseCards).mockResolvedValue([card]);
    const r = await call(coursesRoute.GET, { path: "/api/v1/public/courses" });
    expect(expectBody(r, listCoursesResponse).courses).toHaveLength(1);
    expect(r.res.headers.get("cache-control")).toContain("s-maxage=60");
  });

  it("filtra por organización", async () => {
    vi.mocked(catalog.listPublicCourseCardsByOrgSlug).mockResolvedValue([card]);
    const r = await call(coursesRoute.GET, { path: "/api/v1/public/courses?org=altura-segura" });
    expectBody(r, listCoursesResponse);
    expect(catalog.listPublicCourseCardsByOrgSlug).toHaveBeenCalledWith("altura-segura");
  });

  it("slug inválido → 400", async () => {
    const r = await call(coursesRoute.GET, { path: "/api/v1/public/courses?org=No%20Valido!" });
    expectError(r, 400, "bad_request");
  });

  it("organización inexistente → 404", async () => {
    vi.mocked(catalog.listPublicCourseCardsByOrgSlug).mockResolvedValue(null);
    const r = await call(coursesRoute.GET, { path: "/api/v1/public/courses?org=no-existe" });
    expectError(r, 404, "not_found");
  });

  it("si el servicio devuelve algo fuera de contrato → 500, sin filtrar detalles", async () => {
    vi.mocked(catalog.listPublicCourseCards).mockResolvedValue([{ ...card, tag: "raro" } as never]);
    const r = await call(coursesRoute.GET);
    expectError(r, 500, "internal");
    expect(r.json.error.message).not.toContain("raro");
  });
});

describe("GET /api/v1/public/orgs/:org", () => {
  it("200 con la forma del contrato", async () => {
    vi.mocked(catalog.getPublicOrganization).mockResolvedValue(orgPage);
    const r = await call(orgRoute.GET, { params: { org: "altura-segura" } });
    expectBody(r, organizationPageResponse);
  });
  it("400 con slug inválido", async () => {
    expectError(await call(orgRoute.GET, { params: { org: "../etc" } }), 400, "bad_request");
  });
  it("404 si no existe", async () => {
    vi.mocked(catalog.getPublicOrganization).mockResolvedValue(null);
    expectError(await call(orgRoute.GET, { params: { org: "no-existe" } }), 404, "not_found");
  });
});

describe("GET /api/v1/public/orgs/:org/courses/:course", () => {
  it("200 con la forma del contrato", async () => {
    vi.mocked(getCoursePageData).mockResolvedValue(coursePage);
    const r = await call(courseRoute.GET, {
      params: { org: "altura-segura", course: "trabajo-en-altura" },
    });
    expectBody(r, coursePageResponse);
    expect(getCoursePageData).toHaveBeenCalledWith("altura-segura", "trabajo-en-altura");
  });
  it("400 con slug inválido", async () => {
    const r = await call(courseRoute.GET, { params: { org: "altura-segura", course: "Mal Slug" } });
    expectError(r, 400, "bad_request");
  });
  it("404 si no existe", async () => {
    vi.mocked(getCoursePageData).mockResolvedValue(null);
    const r = await call(courseRoute.GET, {
      params: { org: "altura-segura", course: "no-existe" },
    });
    expectError(r, 404, "not_found");
  });
});

describe("GET /api/v1/public/sitemap", () => {
  it("fechas en ISO y forma del contrato", async () => {
    const d = new Date("2026-12-01T00:00:00Z");
    vi.mocked(listPublicOrganizationsAndCoursesForSitemap).mockResolvedValue([
      {
        slug: "altura-segura",
        updatedAt: d,
        courses: [{ slug: "trabajo-en-altura", updatedAt: d }],
      },
    ]);
    const body = expectBody(await call(sitemapRoute.GET), sitemapResponse);
    expect(body.orgs[0]?.updatedAt).toBe("2026-12-01T00:00:00.000Z");
  });
});

// ---------------------------------------------------------------------------
// Verificación y perfiles
// ---------------------------------------------------------------------------

describe("GET /api/v1/public/certificates/:code", () => {
  it("200, registra la consulta y no se cachea", async () => {
    vi.mocked(verification.getVerificationByCode).mockResolvedValue(verified);
    const r = await call(certificateRoute.GET, { params: { code: "AVL-7K2M-9QXR" } });
    expectBody(r, verificationResponse);
    expect(r.res.headers.get("cache-control")).toBe("private, no-store");
    expect(verification.recordCertificateVerification).toHaveBeenCalledWith(
      "cert1",
      expect.anything(),
    );
  });
  it("400 con código inválido", async () => {
    const r = await call(certificateRoute.GET, { params: { code: "<script>" } });
    expectError(r, 400, "bad_request");
  });
  it("404 si no existe (y no registra nada)", async () => {
    vi.mocked(verification.getVerificationByCode).mockResolvedValue(null);
    const r = await call(certificateRoute.GET, { params: { code: "AVL-0000-0000" } });
    expectError(r, 404, "not_found");
    expect(verification.recordCertificateVerification).not.toHaveBeenCalled();
  });
  it("429 a la consulta 31 del mismo visitante en un minuto", async () => {
    vi.mocked(verification.getVerificationByCode).mockResolvedValue(null);
    const headers = { "x-forwarded-for": "203.0.113.7" };
    for (let i = 0; i < 30; i++) {
      await call(certificateRoute.GET, { params: { code: "AVL-0000-0000" }, headers });
    }
    const r = await call(certificateRoute.GET, { params: { code: "AVL-0000-0000" }, headers });
    expectError(r, 429, "rate_limited");
    expect(r.res.headers.get("retry-after")).toBe("60");
  });
});

describe("GET /api/v1/public/profiles/:user", () => {
  it("200 con la vista anónima", async () => {
    vi.mocked(getProfilePageData).mockResolvedValue(profile);
    const r = await call(profileRoute.GET, { params: { user: "rosa-quispe" } });
    expect(expectBody(r, profilePageResponse).isOwner).toBe(false);
    expect(getProfilePageData).toHaveBeenCalledWith("rosa-quispe", null);
  });
  it("400 con usuario inválido", async () => {
    expectError(await call(profileRoute.GET, { params: { user: "a b" } }), 400, "bad_request");
  });
  it("privado o inexistente → el mismo 404", async () => {
    vi.mocked(getProfilePageData).mockResolvedValue({ ...profile, publicEnabled: false });
    const priv = await call(profileRoute.GET, { params: { user: "rosa-quispe" } });
    vi.mocked(getProfilePageData).mockResolvedValue(null);
    const missing = await call(profileRoute.GET, { params: { user: "nadie" } });
    expectError(priv, 404, "not_found");
    expectError(missing, 404, "not_found");
    expect(priv.json).toEqual({
      error: { ...missing.json.error },
    });
  });
});

// ---------------------------------------------------------------------------
// Clave de servicio
// ---------------------------------------------------------------------------

describe("Clave de servicio (X-Avala-Service-Key)", () => {
  it("sin clave → 401", async () => {
    const r = await call(meEnrollmentsRoute.POST, { method: "POST", body: enrollmentBody });
    expectError(r, 401, "unauthorized");
    expect(enrollment.requestEnrollmentForUser).not.toHaveBeenCalled();
  });
  it("clave equivocada → 401", async () => {
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: enrollmentBody,
      headers: { [SERVICE_KEY_HEADER]: "otra-clave-de-servicio-de-prueba" },
    });
    expectError(r, 401, "unauthorized");
  });
  it("servidor sin AVALA_SERVICE_KEY → cerrado (500), nunca abierto", async () => {
    vi.stubEnv("AVALA_SERVICE_KEY", "");
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: enrollmentBody,
      service: true,
    });
    expectError(r, 500, "internal");
    expect(enrollment.requestEnrollmentForUser).not.toHaveBeenCalled();
  });
  it("sin clave, la IP reenviada se ignora (no sirve para saltarse el límite)", async () => {
    const { clientIp } = await import("@/server/api/client");
    const req = new Request("http://localhost/", {
      headers: { [CLIENT_IP_HEADER]: "1.1.1.1", "x-forwarded-for": "203.0.113.9" },
    });
    expect(clientIp(req)).toBe("203.0.113.9");
  });
});

// ---------------------------------------------------------------------------
// Matrícula
// ---------------------------------------------------------------------------

describe("POST /api/v1/me/enrollments", () => {
  const withSession = () =>
    vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id: "u-rosa" } } as never);

  it("201 a nombre de la cuenta de la sesión (no del cuerpo)", async () => {
    withSession();
    vi.mocked(enrollment.requestEnrollmentForUser).mockResolvedValue({
      accessToken: "tok_1234567890",
      enrollmentId: "e1",
      status: "PENDING",
      reservedUntilIso: "2026-12-10T13:00:00.000Z",
    });
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: { ...enrollmentBody, userId: "otra-persona" },
      service: true,
    });
    expectBody(r, createEnrollmentResponse, 201);
    expect(enrollment.requestEnrollmentForUser).toHaveBeenCalledWith({
      userId: "u-rosa",
      courseId: enrollmentBody.courseId,
      groupId: enrollmentBody.groupId,
    });
  });
  it("sin sesión → 401 y no se matricula", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: enrollmentBody,
      service: true,
    });
    expectError(r, 401, "unauthorized");
    expect(enrollment.requestEnrollmentForUser).not.toHaveBeenCalled();
  });
  it("400 si el cuerpo no es JSON", async () => {
    withSession();
    const r = await call(meEnrollmentsRoute.POST, { method: "POST", body: "{nope", service: true });
    expectError(r, 400, "bad_request");
  });
  it("error de negocio del servicio → 400 con su mensaje", async () => {
    withSession();
    vi.mocked(enrollment.requestEnrollmentForUser).mockRejectedValue(
      new Error("Confirma tu correo antes de matricularte."),
    );
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: enrollmentBody,
      service: true,
    });
    expectError(r, 400, "bad_request");
    expect(r.json.error.message).toBe("Confirma tu correo antes de matricularte.");
  });
  it("fallo inesperado → 500 sin filtrar el mensaje interno", async () => {
    withSession();
    vi.mocked(enrollment.requestEnrollmentForUser).mockRejectedValue(
      new TypeError("Cannot read properties of undefined"),
    );
    const r = await call(meEnrollmentsRoute.POST, {
      method: "POST",
      body: enrollmentBody,
      service: true,
    });
    expectError(r, 500, "internal");
    expect(r.json.error.message).not.toContain("undefined");
  });
  it("límite por visitante usando la IP que reenvía el Front-Office", async () => {
    withSession();
    vi.mocked(enrollment.requestEnrollmentForUser).mockResolvedValue({
      accessToken: "tok_1234567890",
      enrollmentId: "e1",
      status: "PENDING",
      reservedUntilIso: "2026-12-10T13:00:00.000Z",
    });
    const from = (ip: string) =>
      call(meEnrollmentsRoute.POST, {
        method: "POST",
        body: enrollmentBody,
        service: true,
        headers: { [CLIENT_IP_HEADER]: ip },
      });
    for (let i = 0; i < 10; i++) expect((await from("198.51.100.1")).res.status).toBe(201);
    expectError(await from("198.51.100.1"), 429, "rate_limited");
    expect((await from("198.51.100.2")).res.status).toBe(201);
  });
});

describe("GET /api/v1/public/enrollments/:token", () => {
  it("200 con clave de servicio y sin caché", async () => {
    vi.mocked(enrollment.getEnrollmentCheckoutByToken).mockResolvedValue(checkout);
    const r = await call(checkoutRoute.GET, { params: { token: "tok_1234567890" }, service: true });
    expectBody(r, enrollmentCheckoutResponse);
    expect(r.res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("401 sin clave (datos personales)", async () => {
    expectError(
      await call(checkoutRoute.GET, { params: { token: "tok_1234567890" } }),
      401,
      "unauthorized",
    );
  });
  it("400 con token demasiado corto", async () => {
    expectError(
      await call(checkoutRoute.GET, { params: { token: "abc" }, service: true }),
      400,
      "bad_request",
    );
  });
  it("404 si no existe", async () => {
    vi.mocked(enrollment.getEnrollmentCheckoutByToken).mockResolvedValue(null);
    const r = await call(checkoutRoute.GET, {
      params: { token: "tok_inexistente" },
      service: true,
    });
    expectError(r, 404, "not_found");
  });
});

describe("POST /api/v1/public/enrollments/:token/receipt", () => {
  it("200 con el nuevo estado", async () => {
    vi.mocked(enrollment.submitEnrollmentPaymentReceipt).mockResolvedValue({
      status: "PENDING",
    } as never);
    const r = await call(receiptRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body: { method: "YAPE", operationCode: "123456" },
      service: true,
    });
    expectBody(r, submitReceiptResponse);
  });
  it("400 si el comprobante es una URL y no una clave de receipts/", async () => {
    const r = await call(receiptRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body: { method: "YAPE", receiptKey: "https://otro-sitio.com/captura.png" },
      service: true,
    });
    expectError(r, 400, "bad_request");
  });
  it("400 con método de pago desconocido", async () => {
    const r = await call(receiptRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body: { method: "EFECTIVO" },
      service: true,
    });
    expectError(r, 400, "bad_request");
  });
});

describe("POST /api/v1/public/enrollments/:token/receipt-upload", () => {
  const body = { mimeType: "image/png", sizeBytes: 120_000 };
  it("200 con la URL firmada", async () => {
    vi.mocked(publicEnrollment.createReceiptUploadUrl).mockResolvedValue({
      ok: true,
      upload: {
        uploadUrl: "https://r2.example.com/put",
        fileKey: "receipts/a.png",
        expiresInSeconds: 300,
      },
    });
    const r = await call(uploadRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body,
      service: true,
    });
    expectBody(r, receiptUploadResponse);
  });
  it("400 con archivo de más de 2 MB", async () => {
    const r = await call(uploadRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body: { ...body, sizeBytes: 3 * 1024 * 1024 },
      service: true,
    });
    expectError(r, 400, "bad_request");
  });
  it("404 si la matrícula no existe; 409 si ya no admite comprobantes", async () => {
    vi.mocked(publicEnrollment.createReceiptUploadUrl).mockResolvedValueOnce({
      ok: false,
      reason: "not_found",
    });
    const a = await call(uploadRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body,
      service: true,
    });
    vi.mocked(publicEnrollment.createReceiptUploadUrl).mockResolvedValueOnce({
      ok: false,
      reason: "closed",
    });
    const b = await call(uploadRoute.POST, {
      method: "POST",
      params: { token: "tok_1234567890" },
      body,
      service: true,
    });
    expectError(a, 404, "not_found");
    expectError(b, 409, "conflict");
  });
});

// ---------------------------------------------------------------------------
// DNI y demo
// ---------------------------------------------------------------------------

describe("POST /api/v1/public/demo-requests", () => {
  const demo = {
    name: "Ana Pérez",
    organization: "Altura Segura",
    kind: "cer",
    phone: "999 888 777",
    email: "ana@example.com",
    size: "De 4 a 10",
    interests: ["cert"],
  };
  it("201 y guarda la solicitud (celular normalizado)", async () => {
    const r = await call(demoRoute.POST, { method: "POST", body: demo, service: true });
    expect(r.res.status).toBe(201);
    expect(createDemoRequest).toHaveBeenCalledWith(expect.objectContaining({ phone: "999888777" }));
  });
  it("campo trampa lleno → 201 pero no guarda", async () => {
    const r = await call(demoRoute.POST, {
      method: "POST",
      body: { ...demo, website: "http://spam" },
      service: true,
    });
    expect(r.res.status).toBe(201);
    expect(createDemoRequest).not.toHaveBeenCalled();
  });
  it("400 con celular inválido", async () => {
    const r = await call(demoRoute.POST, {
      method: "POST",
      body: { ...demo, phone: "12345" },
      service: true,
    });
    expectError(r, 400, "bad_request");
  });
});

// ---------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------

describe("GET /api/v1/me", () => {
  const me = {
    firstName: "Rosa",
    fullName: "Rosa Quispe Huamán",
    email: "rosa@example.com",
    initials: "RQ",
    isStudent: true,
    emailVerified: true,
    documentMasked: "DNI •••• 4521",
    enrollmentCount: 2,
  };
  it("sin sesión → user null, sin caché", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);
    const r = await call(meRoute.GET, { service: true });
    expect(expectBody(r, meResponse)).toEqual({ user: null });
    expect(r.res.headers.get("cache-control")).toBe("private, no-store");
    expect(myAccount.getMe).not.toHaveBeenCalled();
  });
  it("con sesión → resumen de la cuenta", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id: "u-rosa" } } as never);
    vi.mocked(myAccount.getMe).mockResolvedValue(me);
    const r = await call(meRoute.GET, { service: true });
    expect(expectBody(r, meResponse).user).toEqual(me);
    expect(myAccount.getMe).toHaveBeenCalledWith("u-rosa");
  });
  it("el navegador no puede llamarla directo (sin clave → 401)", async () => {
    expectError(await call(meRoute.GET), 401, "unauthorized");
  });
});

describe("GET /api/v1/me/profile", () => {
  it("sin sesión → 401", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);
    expectError(await call(meProfileRoute.GET, { service: true }), 401, "unauthorized");
  });
  it("con sesión → la forma del contrato", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id: "u-rosa" } } as never);
    vi.mocked(myAccount.getMyProfile).mockResolvedValue({
      user: {
        fullName: "Rosa Quispe Huamán",
        firstName: "Rosa",
        initials: "RQ",
        email: "rosa@example.com",
        phone: "987654321",
        documentType: "DNI",
        documentMasked: "DNI •••• 4521",
        dniVerified: true,
        memberSinceIso: "2026-12-01T00:00:00.000Z",
        publicSlug: null,
        publicEnabled: false,
      },
      courses: [],
      certificates: [],
      suggestions: [],
    });
    const r = await call(meProfileRoute.GET, { service: true });
    expect(expectBody(r, myProfileResponse).user.firstName).toBe("Rosa");
    expect(r.res.headers.get("cache-control")).toBe("private, no-store");
  });
});
