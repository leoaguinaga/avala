import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { AUTH_DIR, AUTH_FILES } from "./auth-paths";

interface E2eFixtures {
  rosaReceiptEnrollmentId: string;
  mariaReceiptEnrollmentId: string;
  rescateGroupId: string;
}

function readFixtures(): E2eFixtures {
  const file = path.join(AUTH_DIR, "e2e-fixtures.json");
  return JSON.parse(fs.readFileSync(file, "utf-8")) as E2eFixtures;
}

test.describe("Alumna (rosa.quispe@avala.pe)", () => {
  test.use({ storageState: AUTH_FILES.student });

  test("Contenido del curso: cada bloque abierto lista enlaces a sus sesiones", async ({
    page,
  }) => {
    await page.goto("/aula/cursos/rescate-en-altura-2026");

    // Semana 2 viene abierta por defecto y tiene dos sesiones explícitas
    await expect(
      page.locator('a[href="/aula/cursos/rescate-en-altura-2026/sesion/2"]'),
    ).toContainText("Equipos y anclajes");
    await expect(
      page.locator('a[href="/aula/cursos/rescate-en-altura-2026/sesion/3"]'),
    ).toContainText("Práctica guiada de nudos");

    // Abrir Semana 1 (bloque pasado, abierto) -> lista su sesión implícita (sesion/1)
    await page.getByRole("button", { name: /Semana 01/ }).click();
    await expect(
      page.locator('a[href="/aula/cursos/rescate-en-altura-2026/sesion/1"]'),
    ).toBeVisible();
  });

  test("Sesión 2: cabecera, eyebrow, repaso bloqueado→abierto→desmarcar conserva, quiz se desbloquea y vecinos", async ({
    page,
    isMobile,
  }) => {
    // Limpiar respuestas previas del navegador para partir de un estado conocido
    await page.goto("/aula/cursos/rescate-en-altura-2026/sesion/2");
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith("avala:repaso:")) localStorage.removeItem(k);
      }
    });
    await page.reload();

    // Cabecera y eyebrow («Semana 2 · … · sesión 2 de 5»)
    await expect(page.getByRole("heading", { name: "Equipos y anclajes" })).toBeVisible();
    await expect(page.getByText(/Semana 2 · .+ · sesión 2 de \d+/)).toBeVisible();

    if (isMobile) {
      // Mobile: «En esta sesión» plegable (<details>) y navegación fija abajo (<nav aria-label="Sesiones">)
      const details = page.locator("details").filter({ hasText: "En esta sesión" });
      await expect(details).toBeVisible();
      await expect(details).not.toHaveAttribute("open", "");
      await details.locator("summary").click();
      await expect(details).toHaveAttribute("open", "");

      const bottomNav = page.getByRole("navigation", { name: "Sesiones" });
      await expect(bottomNav).toBeVisible();
      await expect(bottomNav).toHaveCSS("position", "fixed");
    }

    // Material 2 («Ficha técnica: anclajes certificados») tiene 2 preguntas de repaso bloqueadas
    const mat2Card = page
      .locator('[id^="material-"]')
      .filter({ hasText: "Ficha técnica: anclajes certificados" });
    if (await mat2Card.getByRole("button", { name: "Desmarcar" }).isVisible()) {
      await mat2Card.getByRole("button", { name: "Desmarcar" }).click();
    }
    await expect(
      mat2Card.getByText(
        "Se abre cuando marques este material como visto. No cuenta para tu nota.",
      ),
    ).toBeVisible();

    // Quiz de la sesión bloqueado mientras falten materiales por ver
    await expect(page.getByRole("button", { name: "Empezar quiz" })).toBeDisabled();

    // Marcar material 2 como visto -> se abre su repaso
    await mat2Card.getByRole("button", { name: "Marcar como visto" }).click();
    const review = mat2Card.getByRole("region", { name: "Repaso" });
    await expect(review).toBeVisible();

    // Responder una pregunta del repaso
    await review.getByRole("radio", { name: /22 kN/ }).click();
    await expect(review.getByText("Tu respuesta · correcta")).toBeVisible();

    // Desmarcar -> el repaso SIGUE abierto con sus respuestas
    await mat2Card.getByRole("button", { name: "Desmarcar" }).click();
    await expect(mat2Card.getByRole("button", { name: "Marcar como visto" })).toBeVisible();
    await expect(review).toBeVisible();
    await expect(review.getByText("Tu respuesta · correcta")).toBeVisible();

    // Volver a marcar material 2 y marcar material 3 («Calculadora de factor de caída») -> el quiz se abre
    await mat2Card.getByRole("button", { name: "Marcar como visto" }).click();
    const mat3Card = page
      .locator('[id^="material-"]')
      .filter({ hasText: "Calculadora de factor de caída" });
    if (await mat3Card.getByRole("button", { name: "Marcar como visto" }).isVisible()) {
      await mat3Card.getByRole("button", { name: "Marcar como visto" }).click();
    }

    // Quiz pasa de botón disabled a enlace «Empezar quiz» habilitado
    await expect(page.getByRole("link", { name: "Empezar quiz" })).toBeVisible();

    // Restaurar materiales 2 y 3 sin revisar para que el test sea repetible (desktop y mobile)
    await mat2Card.getByRole("button", { name: "Desmarcar" }).click();
    await mat3Card.getByRole("button", { name: "Desmarcar" }).click();
    await expect(page.getByRole("button", { name: "Empezar quiz" })).toBeDisabled();

    // Navegación anterior/siguiente: ir a sesión 3 y verificar que sesión 4 (Semana 3) está bloqueada
    const navScope = isMobile ? page.getByRole("navigation", { name: "Sesiones" }) : page;
    const nextLink = navScope.getByRole("link", { name: /Sesión 3/ }).first();
    await nextLink.click();
    await expect(page).toHaveURL(/\/aula\/cursos\/rescate-en-altura-2026\/sesion\/3$/);
    await expect(
      navScope
        .locator("[aria-disabled]")
        .filter({ hasText: /Semana 3 · se abre el/ })
        .first(),
    ).toBeVisible();
  });

  test("/sesion/999 devuelve 404", async ({ page }) => {
    await page.goto("/aula/cursos/rescate-en-altura-2026/sesion/999");
    await expect(page.getByText("Error 404")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
  });

  test("/api/recibos/{id}: propio → 200 PDF; ajeno → 404/403; sin sesión → 401", async ({
    playwright,
    request,
  }) => {
    const { rosaReceiptEnrollmentId, mariaReceiptEnrollmentId } = readFixtures();

    // 1. Propio (Rosa) -> 200 application/pdf
    const own = await request.get(`/api/recibos/${rosaReceiptEnrollmentId}`);
    expect(own.status()).toBe(200);
    expect(own.headers()["content-type"]).toContain("application/pdf");
    expect((await own.body()).subarray(0, 4).toString("ascii")).toBe("%PDF");

    // 2. Ajeno (María, visto con sesión de Rosa) -> denegado (404 IDOR-safe en receipt.service.ts)
    const other = await request.get(`/api/recibos/${mariaReceiptEnrollmentId}`);
    expect([403, 404]).toContain(other.status());

    // 3. Sin sesión -> 401 (storageState vacío explícito para no heredar la sesión de test.use)
    const anon = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
      storageState: { cookies: [], origins: [] },
    });
    const unauth = await anon.get(`/api/recibos/${rosaReceiptEnrollmentId}`);
    expect(unauth.status()).toBe(401);
    await anon.dispose();
  });
});

test.describe("Staff entrando a una sesión del aula", () => {
  test.use({ storageState: AUTH_FILES.owner });

  test("el staff que entra a una sesión vuelve a la ficha del curso", async ({ page }) => {
    await page.goto("/aula/cursos/rescate-en-altura-2026/sesion/2");
    await expect(page).toHaveURL(/\/aula\/cursos\/rescate-en-altura-2026$/);
  });
});
