import { env } from "@/lib/env";

/** Origen público del Back-Office (app.*): enlaces en correos, URLs de subida local. */
export function appOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || env.BETTER_AUTH_URL).replace(/\/$/, "");
}

export const appUrl = (path: string) => `${appOrigin()}${path}`;
