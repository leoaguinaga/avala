export type InvitationLookupState =
  | { status: "NOT_FOUND" }
  | { status: "ACCEPTED"; organizationName: string }
  | {
      status: "EXPIRED";
      token: string;
      emailMasked: string;
      organization: {
        name: string;
        accentColor: string;
        initials: string | null;
      };
    }
  | {
      status: "VALID";
      token: string;
      name: string;
      firstName: string;
      email: string;
      dniMasked: string;
      rawDniForValidation: string | null;
      organization: {
        name: string;
        accentColor: string;
        initials: string | null;
      };
    };

export interface OrgSelectorItem {
  organizationId: string;
  slug: string;
  name: string;
  initials: string;
  accentColor: string;
  roleLabel: string;
  /** Propietario, administrador o docente: entra al panel. Estudiante: entra a su aula. */
  isStaff: boolean;
  summaryLine: string;
  /** Solo en la opción «Mi perfil» del alumno: va al sitio público en vez de a un aula. */
  href?: string;
}
