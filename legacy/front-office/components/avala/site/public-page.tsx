import { SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";

export type PublicPageName =
  | "landing"
  | "cursos"
  | "curso"
  | "organizacion"
  | "para-organizaciones"
  | "verificar"
  | "ingresar"
  | "perfil";

/**
 * Envoltorio de cada página pública. La clase `pg-*` activa la hoja de estilos
 * generada desde el prototipo correspondiente (app/(avala-public)/_styles).
 */
export function PublicPage({
  page,
  children,
  className,
  footer = true,
}: {
  page: PublicPageName;
  children: React.ReactNode;
  className?: string;
  footer?: boolean;
}) {
  return (
    <div className={`avala js pg-${page}${className ? ` ${className}` : ""}`}>
      <SiteNav />
      {children}
      {footer && <SiteFooter />}
    </div>
  );
}
