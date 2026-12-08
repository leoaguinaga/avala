"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AvalaWordmark } from "@/components/avala/brand/avala-marks";

const LINKS = [
  { href: "/cursos", label: "Cursos", match: (p: string) => p === "/cursos" || /^\/o\/[^/]+\/cursos\//.test(p) },
  { href: "/para-organizaciones", label: "Para organizaciones", match: (p: string) => p === "/para-organizaciones" },
  { href: "/v", label: "Verificar", match: (p: string) => p === "/v" || p.startsWith("/v/") },
];

/**
 * Navegación global del front office. Es idéntica en todas las páginas públicas,
 * incluida la página de cada organización (decisión de producto, dic 2026).
 */
export function SiteNav() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const signIn = pathname === "/ingresar" || pathname.startsWith("/recuperar");

  return (
    <nav className={scrolled ? "nav scrolled" : "nav"} aria-label="Principal">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="Avala, inicio">
          <AvalaWordmark height={21} />
        </Link>
        <ul className="nav-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={l.match(pathname) ? "page" : undefined}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="nav-actions">
          <Link className="plain" href="/ingresar" aria-current={signIn ? "page" : undefined}>
            Ingresar
          </Link>
          <Link className="btn btn-primary btn-sm" href="/para-organizaciones#demo">
            Pedir una demo
          </Link>
        </div>
      </div>
    </nav>
  );
}
