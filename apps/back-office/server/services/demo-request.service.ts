import "server-only";
import { db } from "@/server/db";

/** Guarda una solicitud de demo de /para-organizaciones. */
export async function createDemoRequest(data: {
  name: string;
  organization: string;
  kind: string;
  phone: string;
  email: string;
  size: string;
  interests: string[];
}): Promise<void> {
  await db.demoRequest.create({ data });
}
