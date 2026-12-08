import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const geistSans = Geist({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Avala — Certificados que se verifican en segundos",
    template: "%s · Avala",
  },
  description:
    "Avala es el aula virtual y el certificado verificable para instructores, certificadoras e institutos del Perú.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://avala.pe"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-card text-foreground">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
