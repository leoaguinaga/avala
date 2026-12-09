/** Marco del panel docente (Figma 07): barra lateral de 248 px y la página en una tarjeta. Lo usan el layout y su skeleton. */
export function PanelFrame({
  sidebar,
  children,
}: {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-foreground min-h-dvh font-sans antialiased lg:flex lg:gap-4 lg:p-4">
      {sidebar}
      <main className="bg-card border-border mx-2 mb-2 flex min-w-0 flex-1 flex-col gap-5 rounded-[var(--radius-lg)] border px-5 py-6 sm:px-8 lg:m-0 lg:px-10 lg:py-8">
        {children}
      </main>
    </div>
  );
}
