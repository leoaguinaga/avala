export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
export function fmtStart(iso: string | null): string {
  if (!iso) return "Empiezas cuando quieras";
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", month: "numeric", day: "numeric" }).formatToParts(d);
  const day = p.find((x) => x.type === "day")?.value;
  const m = Number(p.find((x) => x.type === "month")?.value) - 1;
  return `Inicia el ${day} ${MES[m]}`;
}

export function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = fold(text).indexOf(fold(q));
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function formatPen(n: number | null): string {
  if (n == null) return "Gratis";
  return `S/ ${Number.isInteger(n) ? n : n.toFixed(2)}`;
}
