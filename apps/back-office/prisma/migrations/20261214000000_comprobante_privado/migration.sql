-- El comprobante de pago pasa al bucket privado: se guarda la clave (receipts/{uuid}.{ext}),
-- no una URL pública. Se lee con URL firmada solo desde el panel de la organización.
ALTER TABLE "enrollments" RENAME COLUMN "paymentReceiptUrl" TO "paymentReceiptKey";
-- Las URL viejas (datos de desarrollo) no son claves válidas: se descartan.
UPDATE "enrollments" SET "paymentReceiptKey" = NULL
  WHERE "paymentReceiptKey" IS NOT NULL
    AND "paymentReceiptKey" !~ '^receipts/[0-9a-f-]{36}\.(png|jpg|webp)$';
