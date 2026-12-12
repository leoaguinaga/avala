import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { AUTH_FILES } from "./auth-paths";

const SUFFIX = Math.random().toString(36).slice(2, 7);

test.describe("Organización (profe@avala.pe)", () => {
  test.use({ storageState: AUTH_FILES.owner });

  test("Cursos (P2/P2a): pestañas con conteos, borrador con Faltan/Seguir, Nuevo curso y Asignar docente", async ({
    page,
  }) => {
    await page.goto("/panel/cursos");

    const nav = page.getByRole("navigation", { name: "Estado del curso" });
    await expect(nav.getByRole("link", { name: /Publicados\s+\d+/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Borradores\s+\d+/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Archivados\s+\d+/ })).toBeVisible();

    // Ir a Borradores: debe mostrar "Faltan: …" y "Seguir"
    await nav.getByRole("link", { name: /Borradores/ }).click();
    await expect(page).toHaveURL(/estado=borradores/);
    await expect(page.getByText(/Faltan:/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Seguir" }).first()).toBeVisible();

    // Crear "Nuevo curso" -> crea borrador y lleva a /informacion
    await page.getByRole("button", { name: "Nuevo curso" }).click();
    await expect(page).toHaveURL(/\/panel\/cursos\/[^/]+\/informacion$/);

    // Volver a Cursos y probar Asignar docente en el curso recién creado o un borrador
    await page.goto("/panel/cursos?estado=borradores");
    const draftRow = page.getByRole("row").filter({ hasText: "Curso nuevo" }).first();
    await expect(draftRow).toBeVisible();
    // En borradores, el nombre del docente es botón que abre P2a
    await draftRow.locator("button").first().click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Asignar docente")).toBeVisible();
    // Esperar a que carguen las opciones del equipo y elegir un docente no marcado
    const checkboxes = dialog.getByRole("checkbox", { name: /^Elegir a / });
    await expect(checkboxes.first()).toBeVisible();
    const count = await checkboxes.count();
    let targetName = "";
    for (let i = 0; i < count; i++) {
      const cb = checkboxes.nth(i);
      if (!(await cb.isChecked())) {
        const aria = (await cb.getAttribute("aria-label")) ?? "";
        targetName = aria.replace(/^Elegir a /, "");
        await cb.click();
        break;
      }
    }
    expect(targetName).not.toBe("");
    await dialog.getByRole("button", { name: "Asignar", exact: true }).click();
    await expect(page.getByText(`Asignaste a ${targetName}`)).toBeVisible();
    await expect(draftRow).toContainText(targetName);
  });

  test("Información (P3i): editar campos, límite de 600 en resumen, guardar y actualizar Para publicar", async ({
    page,
  }) => {
    // Creamos un borrador dedicado para editar sin tocar cursos de referencia
    await page.goto("/panel/cursos");
    await page.getByRole("button", { name: "Nuevo curso" }).click();
    await expect(page).toHaveURL(/\/panel\/cursos\/[^/]+\/informacion$/);

    const summary = page.locator("#c-summary");
    await expect(summary).toHaveAttribute("maxlength", "600");

    // Intentar llenar > 600 caracteres -> el control acota a 600
    await summary.fill("x".repeat(650));
    expect((await summary.inputValue()).length).toBeLessThanOrEqual(600);

    // Editar nombre, resumen, horas, nivel y precio
    const title = `Curso E2E ${SUFFIX}`;
    await page.locator("#c-title").fill(title);
    await summary.fill("Descripción breve del curso de prueba E2E.");
    await page.locator("#c-hours").fill("16");
    await page.locator("#c-level").selectOption("Avanzado");
    await page.locator("#c-price").fill("280");

    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Guardaste la información del curso")).toBeVisible();

    // «Para publicar» debe marcar Información básica como lista (ya no muestra "falta la descripción")
    await expect(page.getByRole("heading", { name: "Para publicar" })).toBeVisible();
    await expect(page.getByText("falta la descripción")).toHaveCount(0);
    await expect(page.getByText("falta el precio")).toHaveCount(0);
  });

  test("Certificado (P3c): guardar configuración y persistir al recargar", async ({ page }) => {
    await page.goto("/panel/cursos/rescate-en-altura-2026/certificado");

    await expect(page.getByText("Condiciones para obtenerlo")).toBeVisible();

    await page.locator("#cert-min").selectOption("15");
    await page.locator("#cert-exam").selectOption("1");
    await page.locator("#cert-valid").selectOption("24");
    await page.locator("#cert-issue").selectOption("auto");

    // Alternar la primera tarea obligatoria
    const firstTask = page.getByRole("checkbox", { name: /obligatoria$/ }).first();
    const beforeTask = await firstTask.isChecked();
    await firstTask.click();

    await page.getByRole("button", { name: "Guardar condiciones" }).click();
    await expect(page.getByText("Guardaste las condiciones del certificado")).toBeVisible();

    // Recargar y verificar persistencia
    await page.reload();
    await expect(page.locator("#cert-min")).toHaveValue("15");
    await expect(page.locator("#cert-exam")).toHaveValue("1");
    await expect(page.locator("#cert-valid")).toHaveValue("24");
    await expect(page.locator("#cert-issue")).toHaveValue("auto");
    const afterTask = await page
      .getByRole("checkbox", { name: /obligatoria$/ })
      .first()
      .isChecked();
    expect(afterTask).not.toBe(beforeTask);

    // Restaurar examen opcional y emisión manual para no afectar el resto de la suite
    await page.locator("#cert-exam").selectOption("0");
    await page.locator("#cert-issue").selectOption("manual");
    await page.getByRole("button", { name: "Guardar condiciones" }).click();
    await expect(page.getByText("Guardaste las condiciones del certificado")).toBeVisible();
  });

  test("Grupos (D2/P5): lista de ediciones, filtros, selector, búsqueda, lote, exportar CSV y reenviar", async ({
    page,
  }) => {
    await page.goto("/panel/cursos/rescate-en-altura-2026/grupos");

    // Lista de ediciones
    await expect(page.getByText("Ediciones de este curso")).toBeVisible();
    await expect(page.getByRole("link", { name: /Grupo diciembre/ })).toBeVisible();

    // Filtros
    const filterGroup = page.getByRole("group", { name: "Filtrar por estado" });
    for (const label of ["Todos", "Por confirmar", "En curso", "Finalizados", "Desaprobados"]) {
      await expect(filterGroup.getByRole("link", { name: new RegExp(label) })).toBeVisible();
    }

    // Selector de grupo incluye "Todos los grupos"
    const picker = page.locator("#grupo-select");
    await expect(picker).toBeVisible();
    await expect(picker.locator('option[value="todos"]')).toHaveText("Todos los grupos");

    // Búsqueda por nombre
    const search = page.locator("#grupo-buscar");
    await search.fill("Rosa");
    await search.press("Enter");
    await expect(page).toHaveURL(/q=Rosa/);
    await expect(page.getByText("Rosa Quispe")).toBeVisible();

    // Seleccionar fila -> activa barra de lote
    await page.getByRole("checkbox", { name: /Seleccionar a Rosa Quispe/ }).click();
    await expect(page.getByText("1 seleccionado")).toBeVisible();

    // Exportar descarga CSV con las filas elegidas
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Exportar" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("alumnos-rescate-en-altura-2026.csv");
    const csvPath = await download.path();
    const csvContent = fs.readFileSync(csvPath!, "utf-8");
    expect(csvContent).toContain("nombre,dni,correo,estado,avance,examen,ultimo_acceso");
    expect(csvContent).toContain("Rosa Quispe");

    // Reenviar invitación / acceso
    await page.getByRole("button", { name: "Reenviar invitación" }).click();
    await expect(page.getByText(/Enviamos \d+ correo/)).toBeVisible();
  });

  test("Nueva edición: calendario recalculado, generar clases, badge Meet, borrador y abrir matrícula", async ({
    page,
  }) => {
    const draftName = `Edición Borrador ${SUFFIX}`;
    const openName = `Edición Abierta ${SUFFIX}`;

    await page.goto("/panel/cursos/rescate-en-altura-2026/grupos/nueva");
    await expect(page.locator("#ed-name")).toBeVisible();

    // Guardar primero una edición como borrador
    await page.locator("#ed-name").fill(draftName);
    await page.locator("#ed-start").fill("2026-07-06");
    await expect(page.locator("table tbody tr").first()).toContainText("6 – 12 jul");

    // Cambiar fecha de inicio -> calendario se recalcula
    await page.locator("#ed-start").fill("2026-08-03");
    await expect(page.locator("table tbody tr").first()).toContainText("3 – 9 ago");

    await page.locator("#ed-seats").fill("25");
    await page.locator("#ed-price").fill("350");

    // Programar -> Generar clases (4 semanas -> 4 clases)
    await page.getByRole("button", { name: "Programar" }).click();
    await page.getByRole("button", { name: "Generar clases" }).click();
    const urlInputs = page.locator('input[placeholder="Pegar enlace de Zoom, Meet o Teams"]');
    await expect(urlInputs).toHaveCount(4);

    // Pegar enlace de Meet muestra etiqueta "Meet"
    await urlInputs.first().fill("https://meet.google.com/e2e-test-url");
    await expect(page.getByText("Meet", { exact: true }).first()).toBeVisible();

    // Guardar como borrador
    await page.getByRole("button", { name: "Guardar como borrador" }).click();
    await expect(page).toHaveURL(/\/panel\/cursos\/rescate-en-altura-2026\/grupos$/);
    await expect(page.getByRole("link", { name: new RegExp(draftName) })).toContainText("Borrador");

    // Crear otra edición y abrir matrícula
    await page.getByRole("link", { name: "Nueva edición" }).click();
    await page.locator("#ed-name").fill(openName);
    await page.locator("#ed-start").fill("2026-09-07");
    await page.locator("#ed-seats").fill("30");
    await page.getByRole("button", { name: "Crear grupo y abrir matrícula" }).click();
    await expect(page).toHaveURL(/\/panel\/cursos\/rescate-en-altura-2026\/grupos$/);
    await expect(page.getByRole("link", { name: new RegExp(openName) })).toBeVisible();
  });

  test("Importar (P6): CSV con 1 fila válida y 2 malas (errores + descarga + importar) y modo manual", async ({
    page,
  }) => {
    await page.goto("/panel/cursos/rescate-en-altura-2026/grupos");

    // 1. Modo CSV
    await page.getByRole("button", { name: "Importar CSV" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Importar alumnos")).toBeVisible();

    const okEmail = `csv.ok.${SUFFIX}@avala.pe`;
    const csvPayload = [
      "nombre,dni,correo,celular",
      `Carla Validada ${SUFFIX},72010203,${okEmail},987111222`,
      "Mal Correo,72010204,sin-arroba,987111223",
      "Mal DNI,123,maldni@avala.pe,987111224",
    ].join("\n");

    await dialog.locator('input[type="file"]').setInputFiles({
      name: "alumnos-e2e.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csvPayload, "utf-8"),
    });

    await expect(dialog.getByText("1 lista")).toBeVisible();
    await expect(dialog.getByText("2 con error")).toBeVisible();

    // Descargar errores funciona
    const [errDownload] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: "Descargar errores" }).click(),
    ]);
    expect(errDownload.suggestedFilename()).toBe("errores-alumnos.csv");
    const errContent = fs.readFileSync((await errDownload.path())!, "utf-8");
    expect(errContent).toContain("Mal Correo");
    expect(errContent).toContain("Mal DNI");

    // Importar 1 alumno
    await dialog.getByRole("button", { name: "Importar 1 alumno" }).click();
    await expect(dialog.getByText(/Invitaste a 1 alumno/)).toBeVisible();
    await dialog.getByRole("button", { name: "Listo" }).click();

    // 2. Modo manual
    await page.getByRole("button", { name: "Invitar alumnos" }).click();
    const manualDialog = page.getByRole("dialog");
    await expect(manualDialog.getByText("Invitar alumnos")).toBeVisible();
    await manualDialog.locator("#m-n-2").fill(`Diego Manual ${SUFFIX}`);
    await manualDialog.locator("#m-d-2").fill("72998877");
    await manualDialog.locator("#m-e-2").fill(`manual.${SUFFIX}@avala.pe`);
    await manualDialog.getByRole("button", { name: "Revisar" }).click();
    await expect(manualDialog.getByText("1 lista")).toBeVisible();
    await manualDialog.getByRole("button", { name: "Invitar 1 alumno" }).click();
    await expect(manualDialog.getByText(/Invitaste a 1 alumno/)).toBeVisible();
    await manualDialog.getByRole("button", { name: "Listo" }).click();
  });

  test("Alumnos (P16/P16f): pestañas, búsqueda, paginación (>20), ficha, reenviar acceso, matricular e invitar", async ({
    page,
  }) => {
    await page.goto("/panel/alumnos");

    // Pestañas y paginación (> 20 alumnos sembrados)
    const tabs = page.getByRole("navigation", { name: "Vista" });
    await expect(tabs.getByRole("link", { name: /Todos/ })).toBeVisible();
    await expect(tabs.getByRole("link", { name: /Pago pendiente/ })).toBeVisible();
    await expect(tabs.getByRole("link", { name: /Sin acceso/ })).toBeVisible();

    const pager = page.getByRole("navigation", { name: "Páginas" });
    await expect(pager).toContainText("Página 1 de 2");
    await pager.getByRole("link", { name: "Siguiente" }).click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(page.getByRole("navigation", { name: "Páginas" })).toContainText("Página 2 de 2");

    // Búsqueda por nombre -> Rosa Quispe
    const search = page.locator("#org-alumnos-q");
    await search.fill("Rosa Quispe");
    await search.press("Enter");
    await expect(page).toHaveURL(/q=Rosa/);

    // Abrir la ficha lateral (P16f)
    await page
      .getByRole("button", { name: /Rosa Quispe/ })
      .first()
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name: "Rosa Quispe" })).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "Matrículas" })).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "Pagos" })).toBeVisible();
    await expect(sheet.locator('a[href^="/api/recibos/"]').first()).toBeVisible();

    // Reenviar acceso
    await sheet.getByRole("button", { name: "Reenviar acceso" }).click();
    await expect(page.getByText(/Reenviamos el acceso a Rosa Quispe/)).toBeVisible();

    // Matricular en otro curso (si hay cursos disponibles para Rosa)
    const enrollBtn = sheet.getByRole("button", { name: "Matricular en otro curso" });
    if (await enrollBtn.isEnabled()) {
      await enrollBtn.click();
      await sheet.getByRole("button", { name: "Matricular", exact: true }).click();
      await expect(page.getByText(/Matriculaste a Rosa Quispe/)).toBeVisible();
    }

    await page.keyboard.press("Escape");

    // Invitar alumnos -> elegir curso -> abre diálogo manual
    await page.getByRole("button", { name: "Invitar alumnos" }).click();
    await page.getByRole("menuitem", { name: /Rescate en Altura/ }).click();
    const inviteDialog = page.getByRole("dialog");
    await expect(inviteDialog.getByText("Invitar alumnos")).toBeVisible();
    await expect(inviteDialog.locator("#m-n-2")).toBeVisible();
  });

  test("Pagos: Descargar recibo en un pago confirmado devuelve PDF válido", async ({
    page,
    request,
  }) => {
    await page.goto("/panel/pagos?estado=confirmados");
    await expect(page.getByText(/Confirmados en/)).toBeVisible();

    // Abrir menú de la primera fila con recibo
    const menuBtn = page.locator('button[aria-label^="Acciones del pago de "]').first();
    await menuBtn.click();
    const link = page.getByRole("menuitem", { name: "Descargar recibo" });
    await expect(link).toBeVisible();
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^\/api\/recibos\//);

    // Verificar directamente el endpoint con las cookies de la sesión
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    const body = await res.body();
    expect(body.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  test("Ayuda (P17): abrir consulta, responder (Respondida), cerrar otra y ver Soporte de Avala", async ({
    page,
  }) => {
    await page.goto("/panel/ayuda");
    await expect(page.getByRole("heading", { name: "Ayuda" })).toBeVisible();

    // 1. Abrir la consulta de pago E2E y responderla
    const payRow = page
      .getByRole("row")
      .filter({ hasText: "Consulta E2E sobre comprobante" })
      .first();
    await expect(payRow).toBeVisible();
    await payRow.locator("button").first().click();

    const sheet = page.getByRole("dialog");
    await sheet
      .locator("#ticket-answer")
      .fill("Recibimos tu comprobante y ya confirmamos tu pago.");
    await sheet.getByRole("button", { name: "Responder" }).click();
    await expect(page.getByText("Respondiste la consulta")).toBeVisible();
    await expect(payRow).toContainText("Respondida");

    // 2. Abrir la consulta de contenido E2E y cerrarla sin escribir respuesta
    const contentRow = page
      .getByRole("row")
      .filter({ hasText: "Consulta E2E sobre nudos" })
      .first();
    await expect(contentRow).toBeVisible();
    await contentRow.locator("button").first().click();

    const sheet2 = page.getByRole("dialog");
    await sheet2.getByRole("button", { name: "Marcar como resuelta" }).click();
    await expect(page.getByText("Marcaste la consulta como resuelta")).toBeVisible();
    await expect(contentRow).toContainText("Cerrada");

    // 3. Pestaña Soporte de Avala muestra guías y contacto
    await page.getByRole("link", { name: "Soporte de Avala" }).click();
    await expect(page).toHaveURL(/vista=soporte/);
    await expect(page.getByText("Guías rápidas")).toBeVisible();
    await expect(page.getByText("Hablar con Avala")).toBeVisible();
    await expect(page.getByRole("link", { name: "Escribir por WhatsApp" })).toBeVisible();
  });
});

test.describe("Permisos de Certificado para docente", () => {
  test.use({ storageState: AUTH_FILES.teacher });

  test("un docente que entra a /certificado recibe 404", async ({ page }) => {
    await page.goto("/panel/cursos/rescate-en-altura-2026/certificado");
    await expect(page.getByText("Error 404")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
  });
});
