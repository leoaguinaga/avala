export interface PasswordValidationResult {
  minLength: boolean;
  notDniOrEmail: boolean;
  hasNumber: boolean;
  allValid: boolean;
}

/**
 * Valida las 3 reglas de contraseña definidas en 06 · Acceso (A2):
 * 1. Al menos 8 caracteres.
 * 2. No coincide con el DNI ni con el correo (ni su parte local).
 * 3. Incluye al menos un número.
 */
export function validatePasswordRules(
  password: string,
  context: { email?: string | null; dni?: string | null } = {}
): PasswordValidationResult {
  const minLength = password.length >= 8;
  const hasNumber = /\d/.test(password);

  const lowerPwd = password.trim().toLowerCase();
  const cleanEmail = context.email?.trim().toLowerCase() ?? "";
  const emailLocal = cleanEmail.split("@")[0] ?? "";
  const cleanDni = context.dni?.trim().toLowerCase() ?? "";

  let notDniOrEmail = password.length > 0;
  if (lowerPwd) {
    if (cleanDni && (lowerPwd === cleanDni || lowerPwd.includes(cleanDni))) {
      notDniOrEmail = false;
    }
    if (
      cleanEmail &&
      (lowerPwd === cleanEmail ||
        (emailLocal.length >= 4 && lowerPwd.includes(emailLocal)))
    ) {
      notDniOrEmail = false;
    }
  }

  return {
    minLength,
    notDniOrEmail,
    hasNumber,
    allValid: minLength && notDniOrEmail && hasNumber,
  };
}

/**
 * Enmascara un correo conservando los dos primeros caracteres y el dominio:
 * "rosa.quispe@gmail.com" -> "ro••••@gmail.com"
 */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 0) return "••••";
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}••••${domain}`;
}
