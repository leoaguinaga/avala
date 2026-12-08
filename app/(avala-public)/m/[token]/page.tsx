import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { SearchX } from "lucide-react";
import { getEnrollmentCheckoutByToken } from "@/server/services/enrollment.service";
import { EnrollmentStatusClient } from "@/features/enrollment/components/enrollment-status-client";
import { EmptyState } from "@/components/avala/empty-state";
import { PublicNav } from "@/components/avala/public-nav";
import { PublicFooter } from "@/components/avala/public-footer";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const checkout = await getEnrollmentCheckoutByToken(token);

  if (!checkout) {
    return {
      title: "Matrícula | Avala",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `Matrícula · ${checkout.course.title} | ${checkout.organization.name}`,
    robots: { index: false, follow: false },
  };
}

function buildQrSvgPath(payload: string): { size: number; path: string } | null {
  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const parts: string[] = [];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[y * size + x]) {
          parts.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }

    return {
      size,
      path: parts.join(""),
    };
  } catch {
    return null;
  }
}

export default async function MatriculaEstadoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const checkout = await getEnrollmentCheckoutByToken(token);

  if (!checkout) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <PublicNav
          links={[
            { label: "Verificar", href: "/v" },
            { label: "Organizaciones", href: "/#organizaciones" },
          ]}
          actions={[
            { label: "Ingresar", href: "/ingresar", variant: "secondary" },
          ]}
        />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-[440px]">
            <EmptyState
              icon={<SearchX className="size-6" aria-hidden="true" />}
              title="Matrícula no encontrada"
              description="Revisa que el enlace esté completo o solicita una nueva matrícula desde el catálogo del curso."
              action={
                <Link href="/" className={buttonVariants({ variant: "secondary" })}>
                  Volver al inicio
                </Link>
              }
            />
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const phoneDigits = (checkout.organization.yapeNumber || "999888777").replace(
    /\D/g,
    ""
  );
  const priceSegment =
    checkout.course.pricePen !== null
      ? checkout.course.pricePen.toFixed(2)
      : "0.00";
  const qrPayload = `Avala|${checkout.organization.slug}|${phoneDigits}|PEN:${priceSegment}|${checkout.payment.paymentReference}`;
  const qrSvgData = buildQrSvgPath(qrPayload);

  return (
    <EnrollmentStatusClient checkout={checkout} qrSvgData={qrSvgData} />
  );
}
