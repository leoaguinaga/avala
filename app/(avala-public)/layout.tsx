export default function AvalaPublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-card text-foreground">
      {children}
    </div>
  );
}
