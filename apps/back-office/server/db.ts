import "server-only";
import { PrismaClient } from "@prisma/client";
import { log } from "@/server/log";

/**
 * Cliente de Prisma con log de consultas controlado por `DB_LOG`:
 *
 * - `slow` (por defecto): solo las consultas que tardan ≥ `DB_SLOW_MS` (300 ms), como aviso.
 * - `queries`: una línea por consulta: tiempo, operación y tabla (`  12ms SELECT enrollments`).
 * - `sql`: además, el SQL completo (para depurar una consulta concreta).
 * - `off`: nada (errores y avisos de Prisma siguen saliendo).
 */
type DbLogMode = "off" | "slow" | "queries" | "sql";

const mode: DbLogMode = (() => {
  const v = process.env.DB_LOG?.toLowerCase();
  return v === "off" || v === "queries" || v === "sql" ? v : "slow";
})();
const slowMs = Number(process.env.DB_SLOW_MS) || 300;

/** «SELECT enrollments», «UPDATE submissions», «COUNT certificates»… a partir del SQL. */
export function describeQuery(sql: string): string {
  const op = sql.trimStart().split(/\s+/, 1)[0]?.toUpperCase() ?? "?";
  const table = (re: RegExp) => sql.match(re)?.[1] ?? "?";
  if (op === "SELECT") {
    if (/^SELECT COUNT\(\*\)/i.test(sql)) return `COUNT ${table(/FROM "public"\."(\w+)"/)}`;
    if (/^SELECT 1\b/i.test(sql)) return "PING";
    return `SELECT ${table(/FROM "public"\."(\w+)"/)}`;
  }
  if (op === "INSERT") return `INSERT ${table(/INTO "public"\."(\w+)"/)}`;
  if (op === "UPDATE") return `UPDATE ${table(/UPDATE "public"\."(\w+)"/)}`;
  if (op === "DELETE") return `DELETE ${table(/FROM "public"\."(\w+)"/)}`;
  return op;
}

function createClient(): PrismaClient {
  const client = new PrismaClient({
    log: [
      { emit: "event", level: "query" },
      { emit: "stdout", level: "error" },
      { emit: "stdout", level: "warn" },
    ],
  });
  if (mode !== "off") {
    client.$on("query", (e) => {
      const ms = e.duration;
      const what = describeQuery(e.query);
      if (ms >= slowMs) {
        log.warn(
          "db",
          `consulta lenta ${ms}ms ${what}`,
          mode === "sql" ? { sql: e.query } : undefined,
        );
      } else if (mode === "queries" || mode === "sql") {
        log.debug("db", `${String(ms).padStart(4)}ms ${what}`);
        if (mode === "sql") log.debug("db", e.query);
      }
    });
  }
  const delayMs = Number(process.env.AVALA_E2E_DB_DELAY_MS);
  if (process.env.NODE_ENV !== "production" && Number.isFinite(delayMs) && delayMs > 0) {
    return client.$extends({
      query: {
        $allOperations: async ({ args, query }) => {
          await new Promise((r) => setTimeout(r, delayMs));
          return query(args);
        },
      },
    }) as unknown as PrismaClient;
  }
  return client;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const db = globalForPrisma.prisma ?? createClient();

export const prisma = db;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
