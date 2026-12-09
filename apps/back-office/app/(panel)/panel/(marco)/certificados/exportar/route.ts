import { getSession } from "@/server/auth";
import { getActiveOrgAccess } from "@/server/org-access";
import { isOrgAdmin } from "@/server/policies";
import { exportCertificatesCsv } from "@/server/services/org-certificates.service";

/** «Exportar» de Certificados (P8): CSV de la pestaña, solo para la organización. */
export async function GET(req: Request) {
  const session = await getSession();
  const access = session ? await getActiveOrgAccess(session) : null;
  if (!access || !isOrgAdmin(access)) return new Response("No autorizado", { status: 403 });

  const estado = new URL(req.url).searchParams.get("estado");
  const csv = await exportCertificatesCsv(
    access,
    estado === "revocados" ? "revocados" : estado === "por-emitir" ? "por-emitir" : "emitidos",
  );
  const day = new Date().toISOString().slice(0, 10);
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="certificados-${estado ?? "emitidos"}-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
