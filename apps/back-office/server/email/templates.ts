import "server-only";

/**
 * Plantillas de correo transaccional. HTML de correo (tablas y estilos en línea, porque Gmail y
 * Outlook ignoran las hojas de estilo), con los colores de @avala/tokens/public.css.
 * Cada plantilla devuelve también la versión en texto plano.
 */

const C = {
  bg: "#f5f5f7",
  paper: "#ffffff",
  ink: "#1d1d1f",
  ink2: "#424245",
  muted: "#6e6e73",
  line: "#e8e8ed",
  button: "#1d1d1f",
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export interface EmailOrg {
  name: string;
  accentColor: string;
  initials: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Color de la organización solo si es un hex válido (va dentro de un atributo style). */
const safeColor = (c: string) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : "#2a2a28");

function orgBadge(org: EmailOrg): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;border-radius:9px;background:${safeColor(org.accentColor)};color:#ffffff;font:600 13px ${FONT};letter-spacing:-0.02em">${esc(org.initials)}</td>
  <td style="padding-left:12px;font:600 15px ${FONT};color:${C.ink}">${esc(org.name)}</td>
</tr></table>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px"><tr>
  <td style="border-radius:999px;background:${C.button}"><a href="${esc(href)}" style="display:inline-block;padding:13px 24px;font:500 15px ${FONT};color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)}</a></td>
</tr></table>`;
}

function layout(opts: { preheader: string; org?: EmailOrg; body: string; footer: string }): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title></title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg}"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
    <tr><td style="background:${C.paper};border:1px solid ${C.line};border-radius:20px;padding:32px">
      ${opts.org ? `<div style="margin-bottom:28px">${orgBadge(opts.org)}</div>` : ""}
      ${opts.body}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font:400 12px/1.5 ${FONT};color:${C.muted}">${opts.footer}</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const h1 = (s: string) =>
  `<h1 style="margin:0 0 12px;font:500 24px/1.2 ${FONT};letter-spacing:-0.02em;color:${C.ink}">${s}</h1>`;
const p = (s: string) =>
  `<p style="margin:0 0 12px;font:400 15px/1.55 ${FONT};color:${C.ink2}">${s}</p>`;
const small = (s: string) =>
  `<p style="margin:16px 0 0;font:400 13px/1.5 ${FONT};color:${C.muted}">${s}</p>`;
const linkFallback = (href: string) =>
  small(
    `Si el botón no funciona, copia este enlace en tu navegador:<br><a href="${esc(href)}" style="color:${C.ink2};word-break:break-all">${esc(href)}</a>`,
  );

const FOOTER_AVALA = "Enviado por Avala, la plataforma de cursos y certificados verificables.";

/** Recibo interno de un pago confirmado (memoria de pagos: no reemplaza una boleta SUNAT). */
export interface ReceiptLine {
  number: string;
  /** «S/ 180.00». */
  amount: string;
  /** «9 de diciembre de 2026». */
  date: string;
}

function receiptHtml(r: ReceiptLine): string {
  return small(
    `Recibo <b style="color:${C.ink}">${esc(r.number)}</b> · ${esc(r.amount)} · ${esc(r.date)}. Es un comprobante interno; no reemplaza una boleta.`,
  );
}

function receiptText(r: ReceiptLine): string {
  return `Recibo ${r.number} · ${r.amount} · ${r.date}. Es un comprobante interno; no reemplaza una boleta.`;
}

/** Pago confirmado y alumno sin contraseña: crear la cuenta desde la invitación. */
export function invitationEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string | null;
  url: string;
  expiresInDays: number;
  /** Recibo interno del pago confirmado (no reemplaza una boleta). */
  receipt?: ReceiptLine | null;
}): RenderedEmail {
  const intro = d.courseTitle
    ? `${esc(d.org.name)} confirmó tu pago de <b style="color:${C.ink}">${esc(d.courseTitle)}</b>. Crea tu contraseña para entrar a tu aula.`
    : `${esc(d.org.name)} te invitó a su aula en Avala. Crea tu contraseña para entrar.`;
  return {
    subject: d.courseTitle
      ? `Tu acceso a ${d.courseTitle} está listo`
      : `${d.org.name} te invitó a su aula`,
    html: layout({
      preheader: "Crea tu contraseña para entrar a tu aula.",
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(intro),
        ...(d.receipt ? [receiptHtml(d.receipt)] : []),
        button(d.url, "Crear mi contraseña"),
        small(
          `El enlace vence en ${d.expiresInDays} días. Si no esperabas este correo, puedes ignorarlo.`,
        ),
        linkFallback(d.url),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      d.courseTitle
        ? `${d.org.name} confirmó tu pago de ${d.courseTitle}. Crea tu contraseña para entrar a tu aula:`
        : `${d.org.name} te invitó a su aula en Avala. Crea tu contraseña para entrar:`,
      d.url,
      "",
      `El enlace vence en ${d.expiresInDays} días.`,
      ...(d.receipt ? ["", receiptText(d.receipt)] : []),
    ].join("\n"),
  };
}

/** Invitación al equipo de la organización (P15i): docente o administrador. */
export function teamInvitationEmail(d: {
  firstName: string;
  org: EmailOrg;
  roleLabel: string;
  courseTitle: string | null;
  url: string;
  expiresInDays: number;
}): RenderedEmail {
  const what = d.courseTitle
    ? `como ${esc(d.roleLabel.toLowerCase())} de <b style="color:${C.ink}">${esc(d.courseTitle)}</b>`
    : `como ${esc(d.roleLabel.toLowerCase())}`;
  return {
    subject: `${d.org.name} te invitó a su equipo en Avala`,
    html: layout({
      preheader: "Crea tu contraseña para entrar al panel.",
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(
          `${esc(d.org.name)} te invitó a su equipo ${what}. Crea tu contraseña para entrar al panel.`,
        ),
        button(d.url, "Crear mi contraseña"),
        small(
          `El enlace vence en ${d.expiresInDays} días. Si no esperabas este correo, puedes ignorarlo.`,
        ),
        linkFallback(d.url),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      `${d.org.name} te invitó a su equipo como ${d.roleLabel.toLowerCase()}${d.courseTitle ? ` de ${d.courseTitle}` : ""}. Crea tu contraseña para entrar al panel:`,
      d.url,
      "",
      `El enlace vence en ${d.expiresInDays} días.`,
    ].join("\n"),
  };
}

/** Pago confirmado y el alumno ya tiene cuenta: solo avisar que el curso está habilitado. */
export function accessEnabledEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string;
  url: string;
  receipt?: ReceiptLine | null;
}): RenderedEmail {
  return {
    subject: `Tu acceso a ${d.courseTitle} está listo`,
    html: layout({
      preheader: "Tu curso ya aparece en tu aula.",
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(
          `${esc(d.org.name)} confirmó tu pago de <b style="color:${C.ink}">${esc(d.courseTitle)}</b>. El curso ya aparece en tu aula.`,
        ),
        ...(d.receipt ? [receiptHtml(d.receipt)] : []),
        button(d.url, "Ir a mi aula"),
        small("Ingresa con tu correo y la contraseña que ya usas en Avala."),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      `${d.org.name} confirmó tu pago de ${d.courseTitle}. El curso ya aparece en tu aula:`,
      d.url,
      ...(d.receipt ? ["", receiptText(d.receipt)] : []),
    ].join("\n"),
  };
}

/** Recuperar contraseña. */
export function passwordResetEmail(d: { url: string; expiresInMinutes: number }): RenderedEmail {
  return {
    subject: "Restablece tu contraseña de Avala",
    html: layout({
      preheader: `El enlace vence en ${d.expiresInMinutes} minutos.`,
      body: [
        h1("Restablece tu contraseña"),
        p("Recibimos una solicitud para cambiar la contraseña de tu cuenta en Avala."),
        button(d.url, "Crear una contraseña nueva"),
        small(
          `El enlace vence en ${d.expiresInMinutes} minutos y solo funciona una vez. Si no lo pediste, ignora este correo: tu contraseña sigue igual.`,
        ),
        linkFallback(d.url),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      "Recibimos una solicitud para cambiar la contraseña de tu cuenta en Avala.",
      "",
      d.url,
      "",
      `El enlace vence en ${d.expiresInMinutes} minutos. Si no lo pediste, ignora este correo.`,
    ].join("\n"),
  };
}

/** «Recuperar contraseña» de alguien que llenó el registro pero no confirmó su correo. */
export function pendingSignupEmail(d: {
  firstName: string;
  loginUrl: string;
  signupUrl: string;
}): RenderedEmail {
  return {
    subject: "Termina de crear tu cuenta de Avala",
    html: layout({
      preheader: "Te falta confirmar tu correo.",
      body: [
        h1(d.firstName ? `Hola, ${esc(d.firstName)}` : "Te falta un paso"),
        p(
          "Pediste recuperar tu contraseña, pero tu cuenta aún no está creada: te faltó escribir el código que te enviamos al registrarte.",
        ),
        p(
          "Ingresa con el correo y la contraseña que elegiste y te enviaremos un código nuevo para terminar.",
        ),
        button(d.loginUrl, "Terminar mi registro"),
        small(
          `¿No recuerdas la contraseña que elegiste? <a href="${esc(d.signupUrl)}" style="color:${C.ink}">Vuelve a llenar el registro</a> con este mismo correo. Si no fuiste tú, ignora este correo.`,
        ),
        linkFallback(d.loginUrl),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      "Pediste recuperar tu contraseña, pero tu cuenta aún no está creada: te faltó escribir el código que te enviamos al registrarte.",
      "",
      "Ingresa con el correo y la contraseña que elegiste y te enviaremos un código nuevo:",
      d.loginUrl,
      "",
      `¿No recuerdas la contraseña? Vuelve a registrarte con este mismo correo: ${d.signupUrl}`,
    ].join("\n"),
  };
}

/** Código de 6 números para confirmar el correo al crear la cuenta. */
export function signupCodeEmail(d: {
  firstName: string;
  code: string;
  expiresInMinutes: number;
}): RenderedEmail {
  const digits = d.code
    .split("")
    .map(
      (n) =>
        `<td width="40" height="52" align="center" valign="middle" style="width:40px;height:52px;border:1px solid ${C.line};border-radius:10px;font:500 26px ui-monospace, SFMono-Regular, Menlo, monospace;color:${C.ink}">${esc(n)}</td><td width="8"></td>`,
    )
    .join("");
  return {
    subject: `${d.code} es tu código de Avala`,
    html: layout({
      preheader: `Tu código vence en ${d.expiresInMinutes} minutos.`,
      body: [
        h1(d.firstName ? `Hola, ${esc(d.firstName)}` : "Confirma tu correo"),
        p("Escribe este código en Avala para terminar de crear tu cuenta:"),
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 8px"><tr>${digits}</tr></table>`,
        small(
          `Vence en ${d.expiresInMinutes} minutos. Si no estás creando una cuenta en Avala, ignora este correo: nadie podrá usar tu correo sin este código.`,
        ),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      "Escribe este código en Avala para terminar de crear tu cuenta:",
      "",
      d.code,
      "",
      `Vence en ${d.expiresInMinutes} minutos. Si no estás creando una cuenta, ignora este correo.`,
    ].join("\n"),
  };
}

/** La organización observó el pago: qué no cuadró y cómo corregirlo. */
export function paymentObservedEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string;
  message: string;
  url: string;
}): RenderedEmail {
  return {
    subject: `Revisa tu pago de ${d.courseTitle}`,
    html: layout({
      preheader: "Tu cupo sigue reservado mientras corriges el pago.",
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(
          `${esc(d.org.name)} revisó tu pago de <b style="color:${C.ink}">${esc(d.courseTitle)}</b>:`,
        ),
        p(`«${esc(d.message)}»`),
        button(d.url, "Enviar nuevo comprobante"),
        small("Tu cupo sigue reservado mientras lo corriges."),
        linkFallback(d.url),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      `${d.org.name} revisó tu pago de ${d.courseTitle}:`,
      `«${d.message}»`,
      "",
      "Envía el nuevo comprobante aquí:",
      d.url,
    ].join("\n"),
  };
}

/** Recordatorio de una reserva sin comprobante. */
export function reservationReminderEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string;
  /** «hoy 6:00 p. m.». */
  dueText: string;
  url: string;
}): RenderedEmail {
  return {
    subject: `Tu cupo en ${d.courseTitle} vence ${d.dueText}`,
    html: layout({
      preheader: "Envía tu comprobante para no perder el cupo.",
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(
          `Tu cupo en <b style="color:${C.ink}">${esc(d.courseTitle)}</b> está reservado hasta ${esc(d.dueText)}. Envía la captura o el número de operación de tu pago para que ${esc(d.org.name)} lo confirme.`,
        ),
        button(d.url, "Enviar comprobante"),
        linkFallback(d.url),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      `Tu cupo en ${d.courseTitle} está reservado hasta ${d.dueText}. Envía tu comprobante aquí:`,
      d.url,
    ].join("\n"),
  };
}

/** Certificado emitido (P8i) o reenviado: enlace a la verificación pública y al PDF. */
export function certificateIssuedEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string;
  code: string;
  verifyUrl: string;
  pdfUrl: string;
}): RenderedEmail {
  return {
    subject: `Tu certificado de ${d.courseTitle}`,
    html: layout({
      preheader: `Código ${d.code}. Cualquiera puede verificarlo en línea.`,
      org: d.org,
      body: [
        h1(`Felicitaciones, ${esc(d.firstName)}`),
        p(
          `${esc(d.org.name)} emitió tu certificado de <b style="color:${C.ink}">${esc(d.courseTitle)}</b>. Su código es <b style="color:${C.ink}">${esc(d.code)}</b> y cualquiera puede verificarlo en línea.`,
        ),
        button(d.pdfUrl, "Descargar PDF"),
        small(
          `Página de verificación: <a href="${esc(d.verifyUrl)}" style="color:${C.ink2};word-break:break-all">${esc(d.verifyUrl)}</a>`,
        ),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Felicitaciones, ${d.firstName}.`,
      "",
      `${d.org.name} emitió tu certificado de ${d.courseTitle}. Código: ${d.code}.`,
      "",
      `Descárgalo: ${d.pdfUrl}`,
      `Verificación: ${d.verifyUrl}`,
    ].join("\n"),
  };
}

/** Certificado revocado (P8b). El motivo queda en el historial; el alumno no lo ve. */
export function certificateRevokedEmail(d: {
  firstName: string;
  org: EmailOrg;
  courseTitle: string;
  code: string;
}): RenderedEmail {
  return {
    subject: `Tu certificado de ${d.courseTitle} fue revocado`,
    html: layout({
      preheader: `La verificación pública de ${d.code} ahora dice «Revocado».`,
      org: d.org,
      body: [
        h1(`Hola, ${esc(d.firstName)}`),
        p(
          `${esc(d.org.name)} revocó tu certificado <b style="color:${C.ink}">${esc(d.code)}</b> de ${esc(d.courseTitle)}. Desde ahora su verificación pública dice «Revocado».`,
        ),
        p(`Si crees que es un error, responde este correo para escribirle a ${esc(d.org.name)}.`),
      ].join(""),
      footer: FOOTER_AVALA,
    }),
    text: [
      `Hola, ${d.firstName}.`,
      "",
      `${d.org.name} revocó tu certificado ${d.code} de ${d.courseTitle}. Desde ahora su verificación pública dice «Revocado».`,
      `Si crees que es un error, responde este correo.`,
    ].join("\n"),
  };
}
