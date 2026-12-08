/**
 * Ilustración de la columna derecha del acceso: un certificado de ejemplo con tres avisos flotantes.
 * Es decorativa (aria-hidden). Desaparece por debajo de 980 px, como en el prototipo.
 */

const ACCENT = "#c2410c";

/** QR decorativo de 21 módulos: tres marcas de posición y un patrón fijo (no codifica nada). */
function FakeQr() {
  const n = 21;
  const cells: Array<[number, number]> = [];
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  let seed = 7;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      if (!finder(x, y) && seed % 100 < 46) cells.push([x, y]);
    }
  }
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fffffe" />
      <rect x={x + 2} y={y + 2} width={3} height={3} />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="size-full" shapeRendering="crispEdges" fill="#1c1c1a">
      {eye(0, 0)}
      {eye(n - 7, 0)}
      {eye(0, n - 7)}
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} />
      ))}
    </svg>
  );
}

function Chip({
  className,
  delay,
  ok,
  icon,
  title,
  note,
}: {
  className: string;
  delay: string;
  ok?: boolean;
  icon: React.ReactNode;
  title: string;
  note: string;
}) {
  return (
    <div
      className={`absolute flex animate-auth-up items-center gap-2.5 rounded-[var(--radius-lg)] border border-black/5 bg-white/90 py-2.5 pr-3.5 pl-2.5 text-[13px] leading-[1.3] shadow-[0_12px_30px_-16px_rgba(16,24,40,0.35)] backdrop-blur-md ${className}`}
      style={{ animationDelay: delay }}
    >
      <span
        className={`grid size-8 flex-none place-items-center rounded-[10px] ${ok ? "bg-success-subtle text-success" : "bg-muted text-[#1c1c1a]"}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {icon}
        </svg>
      </span>
      <span>
        <b className="block text-[14px] font-medium text-[#1c1c1a]">{title}</b>
        <small className="text-[13px] tabular-nums text-[#7b7975]">{note}</small>
      </span>
    </div>
  );
}

export function AuthArt() {
  return (
    <aside
      aria-hidden="true"
      className="relative hidden min-h-[620px] animate-auth-up place-items-center overflow-hidden rounded-[32px] bg-muted p-12 [animation-delay:.1s] min-[981px]:grid"
    >
      <div className="@container relative aspect-[1.414] w-full max-w-[400px] -translate-y-6 -rotate-3 overflow-hidden rounded-[10px] border border-border bg-[#fffffe] text-[#1c1c1a] shadow-[0_1px_1px_rgba(0,0,0,0.03),0_40px_60px_-34px_rgba(16,24,40,0.45)]">
        <span className="absolute inset-y-0 left-0 w-[2.4cqw]" style={{ background: ACCENT }} />
        <div className="absolute inset-[6cqw_6cqw_5cqw_9cqw] flex flex-col">
          <div className="flex items-center gap-[2.4cqw]">
            <span
              className="grid size-[7.5cqw] place-items-center rounded-[1.8cqw] text-[2.8cqw] leading-none font-semibold text-white"
              style={{ background: ACCENT }}
            >
              AS
            </span>
            <div>
              <b className="block text-[3cqw] font-medium">Altura Segura SAC</b>
              <small className="block font-mono text-[2.2cqw] text-[#7b7975]">RUC 20601234567</small>
            </div>
          </div>
          <div className="mt-[6cqw] text-[2.4cqw] font-medium tracking-[0.02em] uppercase" style={{ color: ACCENT }}>
            Certificado de aprobación
          </div>
          <div className="mt-[1.2cqw] text-[6cqw] leading-[1.05] font-medium tracking-[-0.035em]">Rosa Quispe Huamán</div>
          <div className="mt-[1.6cqw] text-[2.7cqw] text-[#424245]">Trabajo seguro en altura · 24 horas · Nota 18/20</div>
          <div className="mt-auto flex items-end justify-between gap-[3cqw]">
            <div className="text-[2.2cqw] text-[#7b7975]">
              <svg
                viewBox="0 0 100 30"
                className="mb-[0.6cqw] h-[6cqw] w-[20cqw]"
                fill="none"
                stroke="#1c1c1a"
                strokeWidth={1.4}
                strokeLinecap="round"
              >
                <path d="M4 22c8-14 14-16 16-8s-4 12 2 6 10-16 14-10-2 12 6 8 10-10 16-8 4 8 12 4 12-6 26-6" />
              </svg>
              <span className="block border-t border-border pt-[1cqw]">Ing. Milagros Puicón · Docente</span>
            </div>
            <div className="size-[12cqw]">
              <FakeQr />
            </div>
          </div>
        </div>
      </div>

      <Chip
        className="top-[13%] left-[8%]"
        delay=".45s"
        title="Semana 3 te toca hoy"
        note="Clase en vivo · 7:00 p. m."
        icon={
          <>
            <path d="m12 3 9 5-9 5-9-5 9-5z" />
            <path d="m3 13 9 5 9-5" />
          </>
        }
      />
      <Chip
        className="top-[47%] right-[7%]"
        delay=".6s"
        ok
        title="Pago confirmado"
        note="S/ 180 · Yape"
        icon={<path d="m5 12 5 5 9-10" />}
      />
      <Chip
        className="bottom-[20%] left-[10%]"
        delay=".75s"
        title="Examen final"
        note="18 / 20 · Cumple"
        icon={
          <>
            <path d="M9 11l2 2 4-4" />
            <rect x="4" y="3" width="16" height="18" rx="3" />
          </>
        }
      />

      <p className="absolute right-8 bottom-7 left-8 text-balance text-[15px] text-muted-foreground">
        <b className="font-medium text-foreground">Tu aula, tus notas y tus certificados</b> en un solo acceso. Ejemplo
        ilustrativo.
      </p>
    </aside>
  );
}
