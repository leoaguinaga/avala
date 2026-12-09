import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => {
  const db = {
    user: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    account: { create: vi.fn() },
    verification: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));
  return { db };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: vi.fn().mockResolvedValue({ sent: true, id: null }),
}));
vi.mock("@/server/services/identity.service", () => ({ lookupDni: vi.fn() }));
vi.mock("better-auth/crypto", () => ({
  hashPassword: vi.fn(async (p: string) => `hash(${p})`),
  verifyPassword: vi.fn(
    async ({ hash, password }: { hash: string; password: string }) => hash === `hash(${password})`,
  ),
}));

import { db } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import { lookupDni } from "@/server/services/identity.service";
import {
  confirmSignup,
  notifyPendingSignup,
  resendSignupCode,
  resumeSignup,
  SIGNUP_MAX_ATTEMPTS,
  startSignup,
} from "@/server/services/registration.service";

const now = new Date("2026-12-08T15:00:00.000Z");
const form = {
  documentType: "DNI" as const,
  documentNumber: "45874521",
  email: "Rosa@Ejemplo.pe ",
  phone: "987 654 321",
  password: "clave2026",
  acceptedTerms: true,
};
const rosa = {
  ok: true as const,
  source: "simulado" as const,
  identity: {
    dni: "45874521",
    firstName: "Rosa",
    firstLastName: "Quispe",
    secondLastName: "Huamán",
    fullName: "Rosa Quispe Huamán",
  },
};

/** Lo que quedó guardado en `verifications` y el código que salió por correo. */
function stored() {
  const call = vi.mocked(db.verification.create).mock.calls.at(-1)![0];
  const mail = vi.mocked(sendEmail).mock.calls.at(-1)![0];
  return {
    row: { id: "v1", ...call.data, createdAt: now },
    data: JSON.parse(call.data.value as string),
    code: /^(\d{6}) /.exec(mail.subject)![1]!,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.user.findUnique).mockResolvedValue(null);
  vi.mocked(db.user.findFirst).mockResolvedValue(null);
  vi.mocked(lookupDni).mockResolvedValue(rosa);
  vi.mocked(db.user.create).mockResolvedValue({ id: "u-new" } as never);
  vi.mocked(db.user.update).mockResolvedValue({ id: "u-old" } as never);
});

describe("startSignup", () => {
  it("con DNI: nombre de RENIEC, código al correo y nada escrito en users", async () => {
    const r = await startSignup(form, now);
    expect(r.email).toBe("rosa@ejemplo.pe");
    const { data, code, row } = stored();
    expect(row.identifier).toBe("signup:rosa@ejemplo.pe");
    expect(row.expiresAt).toEqual(new Date(now.getTime() + 15 * 60_000));
    expect(data).toMatchObject({
      name: "Rosa Quispe Huamán",
      dniVerified: true,
      phone: "987654321",
      passwordHash: "hash(clave2026)",
      attempts: 0,
    });
    expect(data.codeHash).not.toContain(code);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("el nombre escrito no reemplaza al de RENIEC", async () => {
    await startSignup({ ...form, firstNames: "Otra", lastNames: "Persona" }, now);
    expect(stored().data.name).toBe("Rosa Quispe Huamán");
  });

  it("si RENIEC no responde o es carné, pide nombres y apellidos", async () => {
    vi.mocked(lookupDni).mockResolvedValue({ ok: false, code: "unavailable" });
    await expect(startSignup(form, now)).rejects.toThrow("Escribe tus nombres");
    await startSignup({ ...form, firstNames: "Rosa", lastNames: "Quispe" }, now);
    expect(stored().data).toMatchObject({ name: "Rosa Quispe", dniVerified: false });

    await expect(
      startSignup({ ...form, documentType: "CE", documentNumber: "001234567" }, now),
    ).rejects.toThrow("Escribe tus nombres");
    expect(lookupDni).toHaveBeenCalledTimes(2);
  });

  it("valida documento, celular, contraseña y términos", async () => {
    await expect(startSignup({ ...form, documentNumber: "1234" }, now)).rejects.toThrow(
      "8 números",
    );
    await expect(
      startSignup({ ...form, documentType: "CE", documentNumber: "1234" }, now),
    ).rejects.toThrow("carné");
    await expect(startSignup({ ...form, phone: "812345678" }, now)).rejects.toThrow("celular");
    await expect(startSignup({ ...form, password: "solotexto" }, now)).rejects.toThrow("número");
    await expect(startSignup({ ...form, password: "x45874521" }, now)).rejects.toThrow("documento");
    await expect(startSignup({ ...form, acceptedTerms: false }, now)).rejects.toThrow("términos");
  });

  it("no crea una segunda cuenta para un correo con contraseña", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValue({
      emailVerified: true,
      accounts: [{ id: "a1" }],
    } as never);
    await expect(startSignup(form, now)).rejects.toThrow("Ya hay una cuenta");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("un documento, una cuenta", async () => {
    vi.mocked(db.user.findFirst).mockResolvedValue({ email: "rosa.q@gmail.com" } as never);
    await expect(startSignup(form, now)).rejects.toThrow("ro••••@gmail.com");
  });
});

describe("confirmSignup", () => {
  async function pending() {
    await startSignup(form, now);
    const s = stored();
    vi.mocked(db.verification.findFirst).mockResolvedValue(s.row as never);
    return s;
  }

  it("código correcto: crea la cuenta verificada con su contraseña y borra el pendiente", async () => {
    const { code } = await pending();
    const r = await confirmSignup("rosa@ejemplo.pe", code, now);
    expect(r.firstName).toBe("Rosa");
    expect(db.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "rosa@ejemplo.pe",
        name: "Rosa Quispe Huamán",
        documentType: "DNI",
        documentNumber: "45874521",
        phone: "987654321",
        emailVerified: true,
        dniVerifiedAt: now,
      }),
    });
    expect(db.account.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u-new",
        providerId: "credential",
        password: "hash(clave2026)",
      }),
    });
    expect(db.verification.deleteMany).toHaveBeenLastCalledWith({
      where: { identifier: "signup:rosa@ejemplo.pe" },
    });
  });

  it("completa la cuenta que nació en una matrícula antigua (sin contraseña)", async () => {
    const { code } = await pending();
    vi.mocked(db.user.findUnique).mockResolvedValue({ id: "u-old", accounts: [] } as never);
    await confirmSignup("rosa@ejemplo.pe", code, now);
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "u-old" } }),
    );
    expect(db.account.create).toHaveBeenCalled();
  });

  it("código equivocado: suma un intento y no crea nada", async () => {
    const { code } = await pending();
    const wrong = code === "123456" ? "654321" : "123456";
    await expect(confirmSignup("rosa@ejemplo.pe", wrong, now)).rejects.toThrow("no coincide");
    const saved = JSON.parse(
      vi.mocked(db.verification.update).mock.calls.at(-1)![0].data.value as string,
    );
    expect(saved.attempts).toBe(1);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("tras demasiados intentos, ni el código correcto sirve", async () => {
    const s = await pending();
    vi.mocked(db.verification.findFirst).mockResolvedValue({
      ...s.row,
      value: JSON.stringify({ ...s.data, attempts: SIGNUP_MAX_ATTEMPTS }),
    } as never);
    await expect(confirmSignup("rosa@ejemplo.pe", s.code, now)).rejects.toThrow("muchos intentos");
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("código vencido", async () => {
    const { code } = await pending();
    const later = new Date(now.getTime() + 16 * 60_000);
    await expect(confirmSignup("rosa@ejemplo.pe", code, later)).rejects.toThrow("venció");
  });

  it("sin formulario pendiente", async () => {
    vi.mocked(db.verification.findFirst).mockResolvedValue(null);
    await expect(confirmSignup("nadie@ejemplo.pe", "123456", now)).rejects.toThrow(
      "Vuelve a llenar",
    );
  });
});

describe("resendSignupCode", () => {
  it("respeta la espera y luego cambia el código", async () => {
    await startSignup(form, now);
    const first = stored();
    vi.mocked(db.verification.findFirst).mockResolvedValue(first.row as never);

    const soon = await resendSignupCode("rosa@ejemplo.pe", new Date(now.getTime() + 10_000));
    expect(soon.resendInSeconds).toBe(35);
    expect(db.verification.update).not.toHaveBeenCalled();

    await resendSignupCode("rosa@ejemplo.pe", new Date(now.getTime() + 60_000));
    const saved = JSON.parse(
      vi.mocked(db.verification.update).mock.calls.at(-1)![0].data.value as string,
    );
    expect(saved.attempts).toBe(0);
    expect(saved.codeHash).not.toBe(first.data.codeHash);
  });
});

describe("resumeSignup (desde Ingresar)", () => {
  it("con la misma contraseña reenvía un código nuevo; con otra, no revela nada", async () => {
    await startSignup(form, now);
    const first = stored();
    vi.mocked(db.verification.findFirst).mockResolvedValue(first.row as never);
    vi.mocked(sendEmail).mockClear();

    expect(await resumeSignup("rosa@ejemplo.pe", "otraClave1", now)).toBeNull();
    expect(sendEmail).not.toHaveBeenCalled();

    const later = new Date(now.getTime() + 60 * 60_000);
    const r = await resumeSignup(" ROSA@ejemplo.pe", "clave2026", later);
    expect(r).toMatchObject({ email: "rosa@ejemplo.pe", resendInSeconds: 45 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const saved = vi.mocked(db.verification.update).mock.calls.at(-1)![0];
    expect(saved.data.expiresAt).toEqual(new Date(later.getTime() + 15 * 60_000));
  });

  it("sin registro pendiente devuelve null", async () => {
    vi.mocked(db.verification.findFirst).mockResolvedValue(null);
    expect(await resumeSignup("nadie@ejemplo.pe", "clave2026", now)).toBeNull();
  });
});

describe("notifyPendingSignup (desde Recuperar)", () => {
  it("avisa por correo cómo terminar el registro", async () => {
    await startSignup(form, now);
    vi.mocked(db.verification.findFirst).mockResolvedValue(stored().row as never);
    vi.mocked(sendEmail).mockClear();
    expect(await notifyPendingSignup("rosa@ejemplo.pe")).toBe(true);
    const mail = vi.mocked(sendEmail).mock.calls[0]![0];
    expect(mail.to).toBe("rosa@ejemplo.pe");
    expect(mail.subject).toMatch(/Termina de crear tu cuenta/);
    expect(mail.text).toContain("/ingresar?correo=rosa%40ejemplo.pe");
  });

  it("sin registro pendiente no envía nada", async () => {
    vi.mocked(db.verification.findFirst).mockResolvedValue(null);
    expect(await notifyPendingSignup("nadie@ejemplo.pe")).toBe(false);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
