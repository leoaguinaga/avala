import { defineConfig, devices } from "@playwright/test";
import os from "node:os";

const pgUser = process.env.PGUSER || os.userInfo().username;
const e2eDatabaseUrl =
  process.env.E2E_DATABASE_URL || `postgresql://${pgUser}@localhost:5432/avala_e2e`;

if (
  !/localhost|127\.0\.0\.1|e2e/i.test(e2eDatabaseUrl) &&
  process.env.ALLOW_NON_LOCAL_E2E_DB !== "1"
) {
  throw new Error(
    `Refusing to run E2E against non-local / non-e2e database URL: ${e2eDatabaseUrl}`,
  );
}

const webServerEnv: Record<string, string> = {};
for (const [k, v] of Object.entries(process.env)) {
  if (typeof v === "string") webServerEnv[k] = v;
}
webServerEnv.DATABASE_URL = e2eDatabaseUrl;
webServerEnv.DIRECT_URL = e2eDatabaseUrl;
webServerEnv.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
// Nunca enviar correos reales desde los E2E (crean alumnos con buzones que no existen y los rebotes
// dañan la reputación del remitente en Resend). Sin clave, server/email/send.ts imprime el correo.
webServerEnv.RESEND_API_KEY = "";
if (process.env.AVALA_E2E_DB_DELAY_MS) {
  webServerEnv.AVALA_E2E_DB_DELAY_MS = process.env.AVALA_E2E_DB_DELAY_MS;
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "es-PE",
    timezoneId: "America/Lima",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "desktop",
      dependencies: ["setup"],
      testIgnore: [/auth\.setup\.ts/, /\.mobile\.spec\.ts/],
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile",
      dependencies: ["setup"],
      testMatch: [/(aula|skeletons)\.spec\.ts/],
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: "pnpm dev --port 3000",
    url: "http://localhost:3000/ingresar",
    reuseExistingServer: false,
    timeout: 120_000,
    env: webServerEnv,
  },
});
