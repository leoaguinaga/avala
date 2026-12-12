import fs from "node:fs";
import { expect, test as setup } from "@playwright/test";
import { AUTH_DIR, AUTH_FILES } from "./auth-paths";

const PASSWORD = "Password123!";
const ORIGIN = "http://localhost:3000";

const ACCOUNTS: Record<keyof typeof AUTH_FILES, string> = {
  owner: "profe@avala.pe",
  admin2: "profe2@avala.pe",
  teacher: "docente@avala.pe",
  student: "rosa.quispe@avala.pe",
  student2: "maria.niquen@avala.pe",
};

setup("autentica cada rol por API y guarda storageState", async ({ playwright }) => {
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  for (const [role, email] of Object.entries(ACCOUNTS) as [keyof typeof AUTH_FILES, string][]) {
    const ctx = await playwright.request.newContext({ baseURL: ORIGIN });
    const res = await ctx.post("/api/auth/sign-in/email", {
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
      },
      data: { email, password: PASSWORD },
    });
    expect(res.status(), `Login fallido para ${email}: ${await res.text()}`).toBe(200);
    await ctx.storageState({ path: AUTH_FILES[role] });
    await ctx.dispose();
  }
});
