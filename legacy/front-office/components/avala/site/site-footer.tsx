import Link from "next/link";
import { AvalaWordmark } from "@/components/avala/brand/avala-marks";

const COLS = [
  {
    title: "Producto",
    links: [
      { href: "/#como-funciona", label: "Cómo funciona" },
      { href: "/para-organizaciones", label: "Para organizaciones" },
      { href: "/para-organizaciones#demo", label: "Pedir una demo" },
    ],
  },
  {
    title: "Alumnos",
    links: [
      { href: "/cursos", label: "Cursos" },
      { href: "/ingresar", label: "Ingresar al aula" },
      { href: "/v", label: "Verificar un certificado" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terminos", label: "Términos" },
      { href: "/privacidad", label: "Privacidad" },
      { href: "/libro-de-reclamaciones", label: "Libro de reclamaciones" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div>
          <Link className="brand" href="/" aria-label="Avala, inicio">
            <AvalaWordmark height={21} />
          </Link>
          <p style={{ margin: "12px 0 0", maxWidth: "30ch" }}>
            Aula virtual y certificados verificables para quien enseña en el Perú.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h3 className="fh">{c.title}</h3>
            <ul>
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="legal">
          <span>© {new Date().getFullYear()} Avala</span>
          <span>
            Hecho por{" "}
            <a href="https://foxcodepe.com" target="_blank" rel="noopener">
              FoxCode
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
