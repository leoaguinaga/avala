import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __clearIdentityCache, lookupDni, toTitleCase } from "@/server/services/identity.service";

describe("identity.service", () => {
  beforeEach(() => __clearIdentityCache());
  afterEach(() => vi.unstubAllEnvs());

  it("convierte a tipo título respetando partículas", () => {
    expect(toTitleCase("QUISPE DE LA CRUZ")).toBe("Quispe de la Cruz");
    expect(toTitleCase("HUAMÁN")).toBe("Huamán");
  });

  it("rechaza DNI con formato inválido sin consultar", async () => {
    expect(await lookupDni("1234")).toEqual({ ok: false, code: "invalid" });
  });

  describe("modo simulado (sin token)", () => {
    beforeEach(() => vi.stubEnv("DECOLECTA_TOKEN", ""));
    it("devuelve el DNI de ejemplo", async () => {
      const r = await lookupDni("45874521");
      expect(r).toMatchObject({
        ok: true,
        source: "simulado",
        identity: { fullName: "Rosa Quispe Huamán" },
      });
    });
    it("simula no encontrado y caída", async () => {
      expect(await lookupDni("12345678")).toEqual({ ok: false, code: "not_found" });
      expect(await lookupDni("11111111")).toEqual({ ok: false, code: "unavailable" });
    });
  });

  describe("con token", () => {
    beforeEach(() => vi.stubEnv("DECOLECTA_TOKEN", "test-token"));
    it("consulta Decolecta con el token solo en la cabecera y cachea", async () => {
      const fetchImpl = vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              first_name: "ROSA",
              first_last_name: "QUISPE",
              second_last_name: "HUAMÁN",
            }),
            { status: 200 },
          ),
      ) as unknown as typeof fetch;
      const r = await lookupDni("45874521", { fetchImpl });
      expect(r).toMatchObject({ ok: true, source: "decolecta" });
      const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(String(url)).not.toContain("test-token");
      expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer test-token" });
      await lookupDni("45874521", { fetchImpl });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    });
    it("mapea errores del proveedor", async () => {
      const notFound = vi.fn(
        async () => new Response("{}", { status: 404 }),
      ) as unknown as typeof fetch;
      expect(await lookupDni("87654321", { fetchImpl: notFound })).toEqual({
        ok: false,
        code: "not_found",
      });
      const down = vi.fn(async () => {
        throw new Error("timeout");
      }) as unknown as typeof fetch;
      expect(await lookupDni("87654322", { fetchImpl: down })).toEqual({
        ok: false,
        code: "unavailable",
      });
    });
  });
});
