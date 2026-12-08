import "server-only";
import { cookies } from "next/headers";

export const ACTIVE_ORG_COOKIE = "avala_org";

export async function getActiveOrganizationId(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(ACTIVE_ORG_COOKIE)?.value || null;
  } catch {
    return null;
  }
}

export async function setActiveOrganizationCookie(orgId: string): Promise<void> {
  const store = await cookies();
  store.set(ACTIVE_ORG_COOKIE, orgId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 90,
  });
}
