/**
 * Membresías falsas para los mocks de `db.organizationMember.findUnique` (plan 004 §1: el permiso
 * sale del rol en la organización). Clave: "orgId:userId" → rol.
 */
export function membershipLookup(table: Record<string, string>) {
  return async (args: {
    where: { organizationId_userId: { organizationId: string; userId: string } };
  }) => {
    const { organizationId, userId } = args.where.organizationId_userId;
    const role = table[`${organizationId}:${userId}`];
    return role ? ({ role } as never) : null;
  };
}
