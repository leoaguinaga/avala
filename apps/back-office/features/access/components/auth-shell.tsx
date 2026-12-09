import Link from "next/link";
import { AvalaWordmark } from "@/components/avala/brand/avala-marks";
import { siteHref } from "@/lib/site-url";
import { AuthArt } from "./auth-art";

const NAV = [
  { path: "/cursos", label: "Cursos" },
  { path: "/para-organizaciones", label: "Para organizaciones" },
  { path: "/v", label: "Verificar" },
];

/** Marco de las páginas de acceso: menú global, formulario a la izquierda e ilustración a la derecha. */
export function AuthShell({
  children,
  art = <AuthArt />,
}: {
  children: React.ReactNode;
  /** Columna derecha. Por defecto, el certificado de ejemplo. */
  art?: React.ReactNode;
}) {
  return (
    <div className="bg-card text-foreground min-h-dvh font-sans antialiased">
      <nav
        aria-label="Principal"
        className="pointer-events-none sticky top-3 z-50 mt-3 px-[clamp(20px,5vw,64px)]"
      >
        <div className="dark:bg-card/80 pointer-events-auto mx-auto flex h-[52px] max-w-[1040px] items-center gap-7 rounded-full border border-black/[0.07] bg-white/80 pl-[18px] pr-2 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_28px_-14px_rgba(16,24,40,0.22)] backdrop-blur-xl backdrop-saturate-[180%] dark:border-white/10">
          <Link href={siteHref("/")} aria-label="Avala, inicio" className="text-foreground">
            <AvalaWordmark height={21} />
          </Link>
          <ul className="m-0 hidden list-none gap-[26px] p-0 min-[821px]:flex">
            {NAV.map((l) => (
              <li key={l.path}>
                <Link
                  href={siteHref(l.path)}
                  className="text-foreground/80 hover:text-foreground whitespace-nowrap text-[14px] no-underline"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-4">
            <Link
              href="/ingresar"
              aria-current="page"
              className="text-foreground hidden whitespace-nowrap text-[14px] font-medium no-underline min-[561px]:inline"
            >
              Ingresar
            </Link>
            <Link
              href={siteHref("/para-organizaciones#demo")}
              className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-[34px] items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium no-underline transition-colors"
            >
              Pedir una demo
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto grid max-w-[1200px] items-center gap-[clamp(32px,6vw,96px)] px-[clamp(20px,5vw,64px)] pb-[clamp(88px,10vw,128px)] pt-[clamp(48px,7vw,88px)] min-[981px]:grid-cols-2">
        <div className="w-full max-w-[440px] justify-self-center">
          <div className="animate-auth-up relative" aria-live="polite">
            {children}
          </div>
        </div>
        {art}
      </main>
    </div>
  );
}
