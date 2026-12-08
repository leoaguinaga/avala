import { AvalaA } from "@/components/avala/brand/avala-marks";

/** La A de Avala como marca pequeña (por ejemplo, en el sello de custodia del certificado). */
export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return <AvalaA className={className} />;
}
