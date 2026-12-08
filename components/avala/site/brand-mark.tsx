/** Marca de Avala tal como aparece en los prototipos aprobados (docs/propuestas). */
export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1" y="1" width="20" height="20" rx="6" fill="#1d1d1f" />
      <path
        d="M6.5 15.5 11 6l4.5 9.5M8.3 12h5.4"
        stroke="#fff"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
