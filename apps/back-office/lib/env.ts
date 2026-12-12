import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url().default("postgresql://postgres:postgres@localhost:5432/certifox"),
  DIRECT_URL: z.string().url().default("postgresql://postgres:postgres@localhost:5432/certifox"),
  BETTER_AUTH_SECRET: z.string().min(16).default("dev-secret-certifox-development-key-32b"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  // Bucket público (portadas, avatares, logos), servido por NEXT_PUBLIC_MEDIA_URL.
  R2_BUCKET: z.string().optional().default("certifox-media"),
  // Bucket privado, sin dominio público (comprobantes, firmas, capturas de soporte, certificados):
  // se lee solo con URL firmada de corta duración.
  R2_PRIVATE_BUCKET: z.string().optional().default("certifox-private"),
  NEXT_PUBLIC_MEDIA_URL: z.string().default("https://media.certifox.edu"),
  NEXT_PUBLIC_PAYMENT_WHATSAPP: z.string().default("51960606442"),
  // WhatsApp de Soporte de Avala (Cuenta · Obtener ayuda del panel). Vacío = la tarjeta no enlaza.
  NEXT_PUBLIC_SUPPORT_WHATSAPP: z.string().optional().default(""),
  // Correo transaccional (Resend). Sin clave, en desarrollo el correo se imprime en consola.
  RESEND_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default("Avala <no-reply@avala.pe>"),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  DIRECT_URL: process.env.DIRECT_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
  R2_BUCKET: process.env.R2_BUCKET,
  R2_PRIVATE_BUCKET: process.env.R2_PRIVATE_BUCKET,
  NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
  NEXT_PUBLIC_PAYMENT_WHATSAPP: process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP,
  NEXT_PUBLIC_SUPPORT_WHATSAPP: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  EMAIL_FROM: process.env.EMAIL_FROM || undefined,
});
