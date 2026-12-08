# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Organizaciones (cliente que paga):** instructores independientes con unos 4 cursos y 15 a 20 alumnos, certificadoras técnicas pequeñas y, más adelante, institutos y academias del Perú. Hoy operan con Google Drive, WhatsApp y Excel, y cobran por Yape, Plin o transferencia.
- **Alumnos:** se matriculan en un grupo, estudian en el aula, rinden evaluaciones sobre 20 y conservan sus certificados. Suelen llegar por el enlace que su organización comparte, pero también pueden descubrir cursos en el catálogo global.
- **Quien verifica:** empleadores y áreas de RR. HH. que escanean el QR o escriben el código de un certificado.

## Product Purpose

Avala reemplaza el Drive, el WhatsApp y el Excel de quien enseña y certifica por un aula ordenada y un certificado verificable, con la marca de la organización. El éxito es que la organización deje de perseguir pagos y entregas a mano y que sus certificados se comprueben en segundos.

## Positioning

No es una biblioteca masiva de contenido como Platzi ni aloja video. Avala ordena lo que la organización ya tiene: se pega un enlace de YouTube, Drive, PDF o Zoom y el aula lo organiza en bloques con fechas. El cierre es un certificado con código y QR que cualquiera verifica en una página pública.

## Operating Context

- Curso = plantilla; Grupo = edición con fechas, alumnos, sesiones en vivo y notas. La matrícula es a un grupo.
- Matrícula: reserva de 48 h, pago por Yape, Plin o transferencia, envío de comprobante, confirmación manual (estados pendiente, observado y activo).
- Evaluación en escala vigesimal (0–20). Certificado = nota mínima + tareas requeridas.
- Rutas públicas: `/` (landing), `/o/[slug]` (organización + catálogo), `/v/[codigo]` (verificación), `/p/[usuario]` (perfil público opt-in).
- Copy en español del Perú.

## Capabilities and Constraints

- Sin alojamiento ni streaming de video; todo recurso es un enlace externo.
- La raíz `/` habla primero a la organización e incluye un catálogo global de cursos de todas las organizaciones (decisión del 7 dic 2026).
- El DNI nunca se muestra completo; la verificación no revela datos de más.
- Sin red social: nada de publicaciones, seguidores ni mensajes en el perfil.

## Brand Commitments

- Nombre: **Avala** (dominio avala.pe).
- La organización aporta solo su color de acento (marca, franja del certificado); nunca se usa en botones ni estados.

## Evidence on Hand

- No hay clientes, testimonios, cifras ni logos reales todavía. Toda organización, curso o testimonio en la landing es de ejemplo y debe rotularse así; no se inventan métricas ni clientes como hechos.
- Precios: no definidos públicamente.

## Product Principles

1. La siguiente acción siempre es evidente: para el alumno, qué toca hoy; para la organización, qué pago o entrega espera.
2. La confianza se demuestra, no se declara: emisor, código, estado y enlace de verificación siempre visibles.
3. Ordenar, no alojar: Avala trabaja con los enlaces que la organización ya usa.
4. Estados explícitos: pago confirmado, curso aprobado y certificado emitido son eventos distintos.
