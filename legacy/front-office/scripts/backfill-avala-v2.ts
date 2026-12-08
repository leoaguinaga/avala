import { PrismaClient } from "@prisma/client";
import { generateAvalaCode } from "../lib/certificate-code";

const prisma = new PrismaClient();

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return base || "egresado";
}

async function main() {
  console.log("🔄 Iniciando backfill de Avala Público v2...");

  // 1. Asegurar slugs públicos únicos para usuarios existentes
  const usersWithoutSlug = await prisma.user.findMany({
    where: { publicSlug: null },
    select: { id: true, name: true },
  });

  for (const user of usersWithoutSlug) {
    const baseSlug = slugifyName(user.name);
    let candidate = baseSlug;
    let suffix = 1;
    while (await prisma.user.findUnique({ where: { publicSlug: candidate } })) {
      suffix += 1;
      candidate = `${baseSlug}-${suffix}`;
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { publicSlug: candidate },
    });
  }
  console.log(`✅ Slugs generados para ${usersWithoutSlug.length} usuarios.`);

  // 2. Backfill de horas, nota, lugar y códigos opcionales en certificados
  const certs = await prisma.certificate.findMany({
    include: {
      enrollment: {
        include: {
          course: { include: { organization: true } },
          submissions: {
            where: { status: "APPROVED" },
            orderBy: { submittedAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  let updatedCerts = 0;
  for (const cert of certs) {
    const needsHours = cert.hours === 0 && cert.enrollment.course.hours > 0;
    const needsGrade =
      cert.grade === null && cert.enrollment.submissions[0]?.score != null;
    const needsPlace =
      !cert.place && Boolean(cert.enrollment.course.organization?.city);
    const isLegacyCode = !cert.code.startsWith("AVL-");

    if (needsHours || needsGrade || needsPlace || isLegacyCode) {
      let nextCode = cert.code;
      if (isLegacyCode && process.env.BACKFILL_REWRITE_CODES === "true") {
        nextCode = generateAvalaCode();
        while (await prisma.certificate.findUnique({ where: { code: nextCode } })) {
          nextCode = generateAvalaCode();
        }
      }

      await prisma.certificate.update({
        where: { id: cert.id },
        data: {
          code: nextCode,
          hours: needsHours ? cert.enrollment.course.hours : cert.hours,
          grade: needsGrade
            ? cert.enrollment.submissions[0]?.score
            : cert.grade,
          place: needsPlace
            ? cert.enrollment.course.organization?.city ?? null
            : cert.place,
        },
      });
      updatedCerts += 1;
    }
  }

  console.log(`✅ Backfill completado en ${updatedCerts} certificados.`);
}

main()
  .catch((err) => {
    console.error("❌ Error en backfill:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
