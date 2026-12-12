#!/usr/bin/env node
/**
 * check:styles · garantiza que todo el estilo sea Tailwind y se pueda auditar.
 *
 *   1. No hay archivos .css fuera de las entradas permitidas.
 *   2. No hay etiquetas <style> en .astro / .tsx / .jsx / .html.
 *   3. `style` solo pasa variables CSS:  style={{ "--org": color }}  o  style="--org: #c2410c".
 *
 * Uso: node scripts/check-styles.mjs [carpeta…]   (por defecto: apps)
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";

const ROOT = process.cwd();
const ALLOWED_CSS = new Set([
  "apps/front-office/src/styles/global.css",
  "apps/back-office/app/globals.css",
]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  ".astro",
  "dist",
  ".vercel",
  ".turbo",
  "coverage",
  "playwright-report",
  "test-results",
]);
// @react-pdf y Satori (imágenes OG) usan objetos de estilo propios, no CSS del navegador;
// los correos llevan estilos en línea porque los clientes de correo ignoran las hojas de estilo.
const SKIP_PATHS = [
  "apps/back-office/server/pdf/",
  "apps/back-office/server/og/",
  "apps/back-office/server/email/",
];
const MARKUP = new Set([".astro", ".tsx", ".jsx", ".html"]);

const errors = [];
const report = (file, index, src, msg) => {
  const line = src.slice(0, index).split("\n").length;
  errors.push(`${relative(ROOT, file)}:${line}  ${msg}`);
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Devuelve el contenido entre la llave en `open` y su cierre, respetando cadenas. */
function balanced(src, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") {
      depth--;
      if (depth === 0) return src.slice(open + 1, i);
    }
  }
  return null;
}

/** Parte por comas de primer nivel. */
function topLevelSplit(text, sep) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("{([".includes(c)) depth++;
    else if ("})]".includes(c)) depth--;
    else if (c === sep && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

const isCustomProp = (key) =>
  /^--[\w-]+$/.test(
    key
      .trim()
      .replace(/^\[|\]$/g, "")
      .replace(/\s+as\s+[\w.]+$/, "")
      .trim()
      .replace(/^["'`]|["'`]$/g, ""),
  );

function checkObjectStyle(file, src, at, objectText) {
  for (const entry of topLevelSplit(objectText, ",")) {
    if (entry.startsWith("...")) {
      report(file, at, src, `style con spread no verificable: ${entry}`);
      continue;
    }
    const colon = topLevelSplit(entry, ":")[0] ?? entry;
    if (!isCustomProp(colon))
      report(
        file,
        at,
        src,
        `style con propiedad no permitida «${colon.trim()}» → usa clases de Tailwind`,
      );
  }
}

function checkMarkup(file, src) {
  for (const m of src.matchAll(/<style[\s>]/g))
    report(file, m.index, src, "etiqueta <style> → usa clases de Tailwind");

  for (const m of src.matchAll(/\bstyle\s*=\s*/g)) {
    const at = m.index;
    const next = m.index + m[0].length;
    const c = src[next];
    if (c === '"' || c === "'") {
      const end = src.indexOf(c, next + 1);
      for (const decl of src
        .slice(next + 1, end)
        .split(";")
        .map((d) => d.trim())
        .filter(Boolean)) {
        const prop = decl.split(":")[0].trim();
        if (!prop.startsWith("--"))
          report(
            file,
            at,
            src,
            `style con propiedad no permitida «${prop}» → usa clases de Tailwind`,
          );
      }
    } else if (c === "{") {
      const inner = balanced(src, next);
      const trimmed = inner?.trim() ?? "";
      if (trimmed.startsWith("{") && trimmed.endsWith("}"))
        checkObjectStyle(file, src, at, trimmed.slice(1, -1));
      else
        report(
          file,
          at,
          src,
          `style no verificable (${trimmed.slice(0, 40)}) → pasa solo un objeto de variables CSS`,
        );
    }
  }
}

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ["apps"];
let files = [];
for (const t of targets) {
  try {
    files = files.concat(walk(join(ROOT, t)));
  } catch {
    console.warn(`check:styles · no existe ${t}, se omite`);
  }
}

for (const file of files) {
  const rel = relative(ROOT, file);
  if (SKIP_PATHS.some((p) => rel.startsWith(p))) continue;
  const ext = extname(file);
  if (ext === ".css" && !ALLOWED_CSS.has(rel)) {
    errors.push(
      `${rel}  archivo CSS no permitido → mueve los estilos a clases de Tailwind o a @avala/tokens`,
    );
  } else if (MARKUP.has(ext)) {
    checkMarkup(file, readFileSync(file, "utf8"));
  }
}

if (errors.length) {
  console.error(`check:styles · ${errors.length} problema(s)\n`);
  for (const e of errors) console.error("  " + e);
  process.exit(1);
}
console.log(`check:styles · ${files.length} archivos revisados, todo en Tailwind.`);
