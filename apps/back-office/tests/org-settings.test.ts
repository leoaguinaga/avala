import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ db: {} }));

const { brandSchema, generalSchema, paymentsSchema, signerSchema } =
  await import("../server/services/org-settings.service");

const general = {
  name: "Altura Segura SAC",
  legalName: "",
  ruc: "20601234567",
  foundedYear: "2016",
  tagline: "",
  city: "Chiclayo",
  address: "",
  contactEmail: "hola@alturasegura.pe",
  contactPhone: "+51 979 123 456",
};

describe("P9 · Configuración: validación", () => {
  it("General: los vacíos quedan en null y el año es número", () => {
    const r = generalSchema.parse(general);
    expect(r.legalName).toBeNull();
    expect(r.foundedYear).toBe(2016);
  });

  it("General: rechaza un RUC que no tiene 11 dígitos", () => {
    expect(generalSchema.safeParse({ ...general, ruc: "2060" }).success).toBe(false);
  });

  it("Marca: normaliza el color y rechaza direcciones inválidas", () => {
    const ok = brandSchema.parse({ logoUrl: "", accentColor: "#e8590c", slug: "altura-segura" });
    expect(ok.accentColor).toBe("#E8590C");
    expect(ok.logoUrl).toBeNull();
    expect(brandSchema.safeParse({ logoUrl: "", accentColor: "#E8590C", slug: "-x" }).success).toBe(
      false,
    );
  });

  it("Marca: el logo no acepta enlaces a otro dominio sin protocolo", () => {
    const base = { accentColor: "#E8590C", slug: "altura-segura" };
    expect(brandSchema.safeParse({ ...base, logoUrl: "//evil.example/x.png" }).success).toBe(false);
    expect(
      brandSchema.safeParse({ ...base, logoUrl: "/api/upload/local?key=logos/a.png" }).success,
    ).toBe(true);
  });

  it("Pagos: el CCI tiene 20 dígitos", () => {
    const base = {
      yapeNumber: "",
      yapeHolder: "",
      plinNumber: "",
      plinHolder: "",
      bankName: "BCP",
      bankAccount: "",
      paymentsWhatsapp: "",
    };
    expect(paymentsSchema.safeParse({ ...base, bankCci: "123" }).success).toBe(false);
    expect(paymentsSchema.safeParse({ ...base, bankCci: "00219300123456789012" }).success).toBe(
      true,
    );
  });

  it("Firmantes: la firma debe ser un archivo subido a signatures/", () => {
    const base = { name: "Ing. Marco Salas", role: "Gerente general" };
    expect(signerSchema.safeParse({ ...base, signatureKey: "../secreto.png" }).success).toBe(false);
    expect(
      signerSchema.parse({
        ...base,
        signatureKey: "signatures/0f8fad5b-d9cb-469f-a165-70867728950e.png",
      }).signatureKey,
    ).toMatch(/^signatures\//);
    expect(signerSchema.parse({ ...base, signatureKey: "" }).signatureKey).toBeNull();
  });
});
