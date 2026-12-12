import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { AUTH_DIR, AUTH_FILES } from "./auth-paths";

/**
 * Verificación de Skeleton 1:1 (CLAUDE.md · docs/plan-pruebas.md §4).
 *
 * Corre con `AVALA_E2E_DB_DELAY_MS=250` (`pnpm test:e2e:skeletons`) para capturar el skeleton
 * antes de que resuelvan las consultas de Prisma y compararlo contra la página resuelta:
 * - Criterio: bloques `[data-sk]` (cabeceras, pestañas y grupos) con tolerancia de 1 px en `y` y `height`.
 * - Diagnóstico: superposición con `pixelmatch` guardada en `e2e/.skeleton-diffs/`.
 * - Límite conocido (`root` / carga completa): se reporta, no falla la prueba.
 */

const DIFF_DIR = path.resolve(__dirname, ".skeleton-diffs");
const TOLERANCE_PX = 1;

interface SkBox {
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface E2eFixtures {
  rescateGroupId: string;
}

function getRescateGroupId(): string {
  const file = path.join(AUTH_DIR, "e2e-fixtures.json");
  if (!fs.existsSync(file)) return "";
  return (JSON.parse(fs.readFileSync(file, "utf-8")) as E2eFixtures).rescateGroupId;
}

async function measureSkBlocks(page: Page): Promise<SkBox[]> {
  return page.evaluate(() => {
    const out: { kind: string; x: number; y: number; width: number; height: number }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("[data-sk]")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      out.push({
        kind: el.dataset.sk ?? "block",
        x: Math.round(r.x * 10) / 10,
        y: Math.round(r.y * 10) / 10,
        width: Math.round(r.width * 10) / 10,
        height: Math.round(r.height * 10) / 10,
      });
    }
    return out;
  });
}

function computePixelDiff(skBuf: Buffer, realBuf: Buffer, diffPath: string): number {
  const imgA = PNG.sync.read(skBuf);
  const imgB = PNG.sync.read(realBuf);
  if (imgA.width !== imgB.width || imgA.height !== imgB.height) return -1;
  const diff = new PNG({ width: imgA.width, height: imgA.height });
  const mismatched = pixelmatch(imgA.data, imgB.data, diff.data, imgA.width, imgA.height, {
    threshold: 0.15,
  });
  fs.mkdirSync(path.dirname(diffPath), { recursive: true });
  fs.writeFileSync(diffPath, PNG.sync.write(diff));
  return Math.round((mismatched / (imgA.width * imgA.height)) * 10000) / 100;
}

interface BoxDelta {
  index: number;
  kind: string;
  dy: number;
  dh: number;
  sk: SkBox;
  real: SkBox;
}

function compareBoxes(skBoxes: SkBox[], realBoxes: SkBox[]): BoxDelta[] {
  const n = Math.min(skBoxes.length, realBoxes.length);
  const deltas: BoxDelta[] = [];
  for (let i = 0; i < n; i++) {
    const sk = skBoxes[i]!;
    const real = realBoxes[i]!;
    deltas.push({
      index: i,
      kind: `${sk.kind}/${real.kind}`,
      dy: Math.round(Math.abs(sk.y - real.y) * 10) / 10,
      dh: Math.round(Math.abs(sk.height - real.height) * 10) / 10,
      sk,
      real,
    });
  }
  return deltas;
}

async function waitForLoadingHidden(page: Page) {
  await expect(page.locator('[role="status"]').filter({ hasText: "Cargando" })).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}

async function clientPush(page: Page, targetUrl: string) {
  // Intenta window.next.router.push (plan §4); si Next 16 no lo expone, navega por enlace existente o pushState.
  const pushed = await page.evaluate((url) => {
    const w = window as unknown as {
      next?: { router?: { push?: (u: string) => void } };
    };
    if (w.next?.router?.push) {
      w.next.router.push(url);
      return "next-router";
    }
    const existing = document.querySelector<HTMLAnchorElement>(`a[href="${url}"]`);
    if (existing) {
      existing.click();
      return "link";
    }
    return "none";
  }, targetUrl);

  if (pushed === "none") {
    // Fallback: navegar via link con pathname exacto si existe en sidebar/tabs, o goto commit
    await page.goto(targetUrl, { waitUntil: "commit" });
  }
}

async function captureAndVerify(
  page: Page,
  opts: {
    name: string;
    url: string;
    neighbor: string;
    level: "frame" | "course";
    viewportTag: string;
    checkRoot?: boolean;
    /** Selector opcional de bloques [data-sk] a exigir estrictamente (p. ej. cuando el cuerpo depende del tipo de material). */
    strictKinds?: string[];
  },
) {
  const status = page.locator('[role="status"]').filter({ hasText: "Cargando" });
  const slugName = opts.name.replace(/[^a-z0-9-]+/gi, "_");

  // 1. Carga completa (nivel root) — límite conocido: solo diagnóstico, no falla el test
  if (opts.checkRoot) {
    await page.goto(opts.url, { waitUntil: "commit" });
    const sawRootSk = await status
      .first()
      .waitFor({ state: "attached", timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (sawRootSk) {
      const rootSkBoxes = await measureSkBlocks(page);
      const rootSkPng = await page.screenshot({ fullPage: false });
      await waitForLoadingHidden(page);
      const rootRealBoxes = await measureSkBlocks(page);
      const rootRealPng = await page.screenshot({ fullPage: false });
      const pct = computePixelDiff(
        rootSkPng,
        rootRealPng,
        path.join(DIFF_DIR, `${opts.viewportTag}-${slugName}-root-diff.png`),
      );
      const deltas = compareBoxes(rootSkBoxes, rootRealBoxes);
      const maxDy = Math.max(0, ...deltas.map((d) => d.dy));
      const maxDh = Math.max(0, ...deltas.map((d) => d.dh));
      console.log(
        `[skeleton:root diagnóstico] ${opts.viewportTag} ${opts.name}: bloques ${rootSkBoxes.length}/${rootRealBoxes.length}, maxDy=${maxDy}px, maxDh=${maxDh}px, pixelmatch=${pct}%`,
      );
    }
  }

  // 2. Navegación dentro del marco (nivel frame o course)
  await page.goto(opts.neighbor);
  await waitForLoadingHidden(page);

  await clientPush(page, opts.url);
  const sawSk = await status
    .first()
    .waitFor({ state: "attached", timeout: 5_000 })
    .then(() => true)
    .catch(() => false);

  expect(
    sawSk,
    `No apareció [role=status] "Cargando" al navegar ${opts.neighbor} → ${opts.url} (${opts.level}). ¿Está activo AVALA_E2E_DB_DELAY_MS?`,
  ).toBe(true);

  const skBoxes = await measureSkBlocks(page);
  const skPng = await page.screenshot({ fullPage: false });

  // 3. Página resuelta
  await waitForLoadingHidden(page);
  const realBoxes = await measureSkBlocks(page);
  const realPng = await page.screenshot({ fullPage: false });

  const pct = computePixelDiff(
    skPng,
    realPng,
    path.join(DIFF_DIR, `${opts.viewportTag}-${slugName}-${opts.level}-diff.png`),
  );

  const deltas = compareBoxes(skBoxes, realBoxes);
  console.log(
    `[skeleton:${opts.level}] ${opts.viewportTag} ${opts.name}: bloques ${skBoxes.length}/${realBoxes.length}, pixelmatch=${pct}%`,
  );

  expect(
    skBoxes.length,
    `${opts.name} (${opts.level}) debe renderizar bloques [data-sk]`,
  ).toBeGreaterThan(0);

  if (opts.strictKinds) {
    const skStrict = skBoxes.filter((b) => opts.strictKinds!.includes(b.kind));
    const realStrict = realBoxes.filter((b) => opts.strictKinds!.includes(b.kind));
    expect(skStrict.length).toBe(realStrict.length);
    const strictDeltas = compareBoxes(skStrict, realStrict);
    const bad = strictDeltas.filter((d) => d.dy > TOLERANCE_PX || d.dh > TOLERANCE_PX);
    expect(
      bad,
      `Desfase > ${TOLERANCE_PX}px en ${opts.name} (${opts.viewportTag}/${opts.level}):\n` +
        bad
          .map(
            (b) =>
              `  #${b.index} (${b.kind}): dy=${b.dy}px (sk.y=${b.sk.y} vs real.y=${b.real.y}), dh=${b.dh}px (sk.h=${b.sk.height} vs real.h=${b.real.height})`,
          )
          .join("\n"),
    ).toEqual([]);
    return;
  }

  expect(
    skBoxes.length,
    `Cantidad de bloques [data-sk] distinta en ${opts.name} (${opts.level}): skeleton=${skBoxes.length} vs real=${realBoxes.length}`,
  ).toBe(realBoxes.length);

  const bad = deltas.filter((d) => d.dy > TOLERANCE_PX || d.dh > TOLERANCE_PX);
  expect(
    bad,
    `Desfase > ${TOLERANCE_PX}px en ${opts.name} (${opts.viewportTag}/${opts.level}):\n` +
      bad
        .map(
          (b) =>
            `  #${b.index} (${b.kind}): dy=${b.dy}px (sk.y=${b.sk.y} vs real.y=${b.real.y}), dh=${b.dh}px (sk.h=${b.sk.height} vs real.h=${b.real.height})`,
        )
        .join("\n"),
  ).toEqual([]);
}

test.describe("Skeleton 1:1 · Panel @skeletons", () => {
  test.use({ storageState: AUTH_FILES.owner });

  const slug = "rescate-en-altura-2026";
  const groupId = getRescateGroupId();

  const panelCases: {
    name: string;
    url: string;
    levels: { level: "frame" | "course"; neighbor: string }[];
  }[] = [
    {
      name: "cursos",
      url: "/panel/cursos",
      levels: [{ level: "frame", neighbor: "/panel" }],
    },
    {
      name: "informacion",
      url: `/panel/cursos/${slug}/informacion`,
      levels: [
        { level: "frame", neighbor: "/panel" },
        { level: "course", neighbor: `/panel/cursos/${slug}/contenido` },
      ],
    },
    {
      name: "certificado",
      url: `/panel/cursos/${slug}/certificado`,
      levels: [
        { level: "frame", neighbor: "/panel" },
        { level: "course", neighbor: `/panel/cursos/${slug}/contenido` },
      ],
    },
    {
      name: "grupos",
      url: `/panel/cursos/${slug}/grupos`,
      levels: [
        { level: "frame", neighbor: "/panel" },
        { level: "course", neighbor: `/panel/cursos/${slug}/contenido` },
      ],
    },
    {
      name: "grupos-nueva",
      url: `/panel/cursos/${slug}/grupos/nueva`,
      levels: [
        { level: "frame", neighbor: "/panel" },
        { level: "course", neighbor: `/panel/cursos/${slug}/grupos` },
      ],
    },
    ...(groupId
      ? [
          {
            name: "grupos-id",
            url: `/panel/cursos/${slug}/grupos/${groupId}`,
            levels: [
              { level: "frame" as const, neighbor: "/panel" },
              { level: "course" as const, neighbor: `/panel/cursos/${slug}/grupos` },
            ],
          },
        ]
      : []),
    {
      name: "alumnos",
      url: "/panel/alumnos",
      levels: [{ level: "frame", neighbor: "/panel" }],
    },
    {
      name: "ayuda",
      url: "/panel/ayuda",
      levels: [{ level: "frame", neighbor: "/panel" }],
    },
    {
      name: "ayuda-soporte",
      url: "/panel/ayuda?vista=soporte",
      levels: [{ level: "frame", neighbor: "/panel" }],
    },
  ];

  for (const c of panelCases) {
    for (const l of c.levels) {
      test(`${c.name} (${l.level})`, async ({ page }, testInfo) => {
        await captureAndVerify(page, {
          name: c.name,
          url: c.url,
          neighbor: l.neighbor,
          level: l.level,
          viewportTag: testInfo.project.name,
          checkRoot: l.level === "frame",
        });
      });
    }
  }
});

test.describe("Skeleton 1:1 · Aula @skeletons", () => {
  test.use({ storageState: AUTH_FILES.student });

  test("sesion/[n] (frame)", async ({ page }, testInfo) => {
    await captureAndVerify(page, {
      name: "aula-sesion-2",
      url: "/aula/cursos/rescate-en-altura-2026/sesion/2",
      neighbor: "/aula",
      level: "frame",
      viewportTag: testInfo.project.name,
      checkRoot: true,
      // El cuerpo de una sesión varía según cantidad de materiales, si hay video 16:9 o tareas;
      // la cabecera y el bloque de arranque deben coincidir a 1 px.
      strictKinds: ["session-header"],
    });
  });
});
