import { expect, test } from "@playwright/test";
import { AUTH_FILES } from "./auth-paths";

const SUFFIX = Math.random().toString(36).slice(2, 6);

test.describe("Docente (docente@avala.pe)", () => {
  test.use({ storageState: AUTH_FILES.teacher });

  test("barra lateral y ficha del curso ocultan opciones exclusivas de la organización", async ({
    page,
  }) => {
    await page.goto("/panel");

    const nav = page.getByRole("navigation", { name: "Panel" });
    await expect(nav.getByRole("link", { name: "Pendientes" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Cursos" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Alumnos" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Ayuda" })).toBeVisible();

    // No ve Pagos, Certificados, Configuración ni Equipo
    await expect(nav.getByRole("link", { name: "Pagos" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Certificados" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Configuración" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Equipo" })).toHaveCount(0);

    // En la ficha del curso no ve la pestaña Certificado
    await page.goto("/panel/cursos/rescate-en-altura-2026/contenido");
    const tabs = page.getByRole("navigation", { name: "Secciones del curso" });
    await expect(tabs.getByRole("link", { name: "Contenido" })).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Grupos" })).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Certificado" })).toHaveCount(0);
  });

  test("/panel/alumnos muestra la vista de docente (P16d) sin acciones de organización", async ({
    page,
  }) => {
    await page.goto("/panel/alumnos");

    await expect(page.getByRole("heading", { name: "Alumnos" })).toBeVisible();
    await expect(page.getByText(/en \d+ grupos? de \d+ cursos?/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Sin avance/ })).toBeVisible();

    // No muestra pestañas de organización ni botón Invitar alumnos
    await expect(page.getByRole("link", { name: /Pago pendiente/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Invitar alumnos" })).toHaveCount(0);
  });

  test("en Grupos solo ve sus grupos y sin acciones por lote (P5d)", async ({ page }) => {
    await page.goto("/panel/cursos/rescate-en-altura-2026/grupos");

    // No ve «Ediciones de este curso», ni checkboxes de selección, ni importar/invitar, ni «Todos los grupos»
    await expect(page.getByText("Ediciones de este curso")).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "Seleccionar todos" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Importar CSV" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Invitar alumnos" })).toHaveCount(0);
    await expect(page.locator('#grupo-select option[value="todos"]')).toHaveCount(0);

    // Ve su grupo (Grupo diciembre) y la nota explicativa de P5d
    await expect(page.getByRole("heading", { name: /Grupo diciembre/ })).toBeVisible();
    await expect(
      page.getByText("Ves a un alumno cuando la organización confirma su pago."),
    ).toBeVisible();
  });

  test("Contenido: dividir en sesiones, agregar, renombrar, mover recurso, recargar y eliminar", async ({
    page,
  }) => {
    // izaje-de-cargas-y-rigging pertenece a docente@avala.pe (canEdit = true)
    await page.goto("/panel/cursos/izaje-de-cargas-y-rigging/contenido");

    const blockMenuBtn = page.locator('button[aria-label^="Acciones de "]').first();
    await expect(blockMenuBtn).toBeVisible();

    // 1. Dividir en sesiones (Sesión 1 absorbe el recurso existente)
    await blockMenuBtn.click();
    await page.getByRole("menuitem", { name: "Dividir en sesiones" }).click();
    const firstInput = page.locator('input[id^="sesion-nueva-"]');
    await firstInput.fill(`Fundamentos ${SUFFIX}`);
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(page.getByText("Sesión 1")).toBeVisible();
    await expect(page.getByText(`Fundamentos ${SUFFIX}`)).toBeVisible();

    // 2. Agregar sesión 2
    await blockMenuBtn.click();
    await page.getByRole("menuitem", { name: "Agregar sesión" }).click();
    const secondInput = page.locator('input[id^="sesion-nueva-"]');
    await secondInput.fill(`Práctica inicial ${SUFFIX}`);
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(page.getByText("Sesión 2")).toBeVisible();

    // 3. Renombrar sesión 2
    await page.getByRole("button", { name: "Acciones de Sesión 2" }).click();
    await page.getByRole("menuitem", { name: "Renombrar" }).click();
    const renameInput = page.locator('input[id^="sesion-"]').first();
    const renamed = `Práctica avanzada ${SUFFIX}`;
    await renameInput.fill(renamed);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByText(renamed)).toBeVisible();

    // 4. Mover recurso «Tablas de Carga y Radios de Operación» a sesión 2
    await page
      .getByRole("button", { name: "Acciones de Tablas de Carga y Radios de Operación" })
      .click();
    await page.getByRole("menuitem", { name: new RegExp(`Mover a sesión 2 · ${renamed}`) }).click();

    // 5. Recargar y verificar que todo se conserva
    await page.reload();
    await expect(page.getByText(`Fundamentos ${SUFFIX}`)).toBeVisible();
    await expect(page.getByText(renamed)).toBeVisible();
    await expect(page.getByText("Tablas de Carga y Radios de Operación")).toBeVisible();
    // La sesión 1 quedó con 0 recursos y la sesión 2 con 1 recurso
    await expect(page.getByText(`${renamed}`).locator("..")).toContainText("· 1");

    // 6. Eliminar sesión 2 y luego sesión 1 (aceptando confirm) para dejar el bloque limpio
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Acciones de Sesión 2" }).click();
    await page.getByRole("menuitem", { name: "Eliminar sesión" }).click();
    await expect(page.getByText("Sesión eliminada")).toBeVisible();
    await expect(page.getByText(renamed)).toHaveCount(0);

    await page.getByRole("button", { name: "Acciones de Sesión 1" }).click();
    await page.getByRole("menuitem", { name: "Eliminar sesión" }).click();
    await expect(page.getByText(`Fundamentos ${SUFFIX}`)).toHaveCount(0);
    // El recurso no se borró: sigue presente en el bloque
    await expect(page.getByText("Tablas de Carga y Radios de Operación")).toBeVisible();
  });
});
