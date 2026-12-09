import { PrismaClient } from "@prisma/client";

/**
 * Da acceso al panel a un usuario: lo hace miembro de una organización con un rol del equipo.
 * Uso: pnpm make-instructor <email> <slug-org> [INSTRUCTOR|ADMIN|OWNER]
 * (plan 004 §1: el permiso sale de OrganizationMember.role, no de la cuenta).
 */
const prisma = new PrismaClient();
const ROLES = ["INSTRUCTOR", "ADMIN", "OWNER"] as const;
type StaffRole = (typeof ROLES)[number];

async function main() {
  const [email, orgSlug, roleArg = "INSTRUCTOR"] = process.argv.slice(2);

  if (!email || !orgSlug || !ROLES.includes(roleArg as StaffRole)) {
    console.error("Uso: pnpm make-instructor <email> <slug-org> [INSTRUCTOR|ADMIN|OWNER]");
    process.exit(1);
  }
  const role = roleArg as StaffRole;

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user) {
    console.error(`No se encontró ningún usuario con el correo: ${email}`);
    process.exit(1);
  }

  const org = await prisma.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) {
    console.error(`No se encontró la organización: ${orgSlug}`);
    process.exit(1);
  }

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: { role },
    create: { organizationId: org.id, userId: user.id, role },
  });

  console.log(`${user.name} (${user.email}) ahora es ${role} en ${org.name}.`);
}

main()
  .catch((err) => {
    console.error("Error al asignar el rol:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
