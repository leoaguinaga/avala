import { certificateCode, verificationResponse } from "@avala/contracts";
import { limit } from "@/server/api/client";
import { notFound, ok, parse, route } from "@/server/api/respond";
import {
  getVerificationByCode,
  recordCertificateVerification,
} from "@/server/services/verification.service";

type Ctx = { params: Promise<{ code: string }> };

/**
 * Verificación pública de un certificado. Cada consulta queda registrada (analítica), por eso no se
 * cachea. Límite: 30 consultas por minuto por visitante (RNF-04).
 */
export const GET = route<Ctx>(async (req, { params }) => {
  const code = parse(certificateCode, decodeURIComponent((await params).code));
  limit(req, "verify", 30, 60_000);
  const data = await getVerificationByCode(code);
  if (!data) throw notFound("Certificado");
  await recordCertificateVerification(data.id, req.headers);
  return ok(verificationResponse, data);
});
