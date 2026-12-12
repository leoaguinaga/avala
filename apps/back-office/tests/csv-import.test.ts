import { describe, expect, it } from "vitest";
import {
  CSV_MAX_ROWS,
  CSV_TEMPLATE,
  checkStudents,
  errorsCsv,
  parseStudentsCsv,
  rowFormatError,
} from "../lib/csv-import";

describe("csv-import · parseStudentsCsv", () => {
  it("reconoce cabeceras con tildes, mayúsculas, alias y en otro orden", () => {
    const csv = [
      "CORREO ELECTRÓNICO,Teléfono,NOMBRE COMPLETO,Nro documento",
      "ANA.TORRES@GMAIL.COM, 987 654 321 , Ana   Torres Vílchez , 7012 9921 ",
    ].join("\n");

    const parsed = parseStudentsCsv(csv);
    expect(parsed.error).toBeNull();
    expect(parsed.columns).toEqual(["correo", "celular", "nombre", "DNI"]);
    expect(parsed.rows).toEqual([
      {
        row: 2,
        name: "Ana Torres Vílchez",
        dni: "70129921",
        email: "ana.torres@gmail.com",
        phone: "987654321",
      },
    ]);
  });

  it("soporta separadores ',' y ';', BOM UTF-8 y comillas con comas internas", () => {
    const csvSemi =
      '\uFEFFNombre;DNI;Correo;Celular\r\n"Pérez; Ana";70123456;ana@avala.pe;+51 987654321';
    const parsedSemi = parseStudentsCsv(csvSemi);
    expect(parsedSemi.error).toBeNull();
    expect(parsedSemi.rows).toEqual([
      {
        row: 2,
        name: "Pérez; Ana",
        dni: "70123456",
        email: "ana@avala.pe",
        phone: "+51987654321",
      },
    ]);

    const csvComma =
      '\uFEFFnombre,dni,correo,celular\n"Quispe, ""La Jefa"" Rosa",71234567,rosa@avala.pe,999888777';
    const parsedComma = parseStudentsCsv(csvComma);
    expect(parsedComma.error).toBeNull();
    expect(parsedComma.rows[0]?.name).toBe('Quispe, "La Jefa" Rosa');
  });

  it("ignora filas vacías y conserva el número de fila real del archivo", () => {
    const csv = [
      "nombre,dni,correo",
      "",
      "Ana Torres,70129921,ana@avala.pe",
      "   ",
      "Luis Vega,70129922,luis@avala.pe",
    ].join("\n");

    const parsed = parseStudentsCsv(csv);
    expect(parsed.error).toBeNull();
    expect(parsed.rows.map((r) => ({ row: r.row, name: r.name }))).toEqual([
      { row: 3, name: "Ana Torres" },
      { row: 5, name: "Luis Vega" },
    ]);
  });

  it("reporta errores de archivo vacío, sin columnas requeridas, sin alumnos o exceso de filas", () => {
    expect(parseStudentsCsv("   \n\n").error).toBe("El archivo está vacío.");
    expect(parseStudentsCsv("dni,celular\n70123456,987654321").error).toContain("nombre");
    expect(parseStudentsCsv("nombre,correo\n").error).toBe("El archivo no tiene alumnos.");

    const tooMany = [
      "nombre,correo",
      ...Array.from({ length: CSV_MAX_ROWS + 1 }, (_, i) => `Alumno ${i},a${i}@avala.pe`),
    ].join("\n");
    expect(parseStudentsCsv(tooMany).error).toContain(String(CSV_MAX_ROWS));
  });

  it("la plantilla descargable CSV_TEMPLATE es válida al parsear y validar", () => {
    const parsed = parseStudentsCsv(CSV_TEMPLATE);
    expect(parsed.error).toBeNull();
    expect(parsed.rows).toHaveLength(1);
    const checked = checkStudents(parsed.rows);
    expect(checked[0]?.result).toEqual({ ok: true });
  });
});

describe("csv-import · rowFormatError y checkStudents", () => {
  it("valida formato de nombre, correo, DNI/CE y celular", () => {
    expect(rowFormatError({ row: 2, name: "Al", dni: "", email: "a@b.pe", phone: "" })).toBe(
      "Falta el nombre",
    );
    expect(rowFormatError({ row: 2, name: "Ana Torres", dni: "", email: "", phone: "" })).toBe(
      "Falta el correo",
    );
    expect(
      rowFormatError({ row: 2, name: "Ana Torres", dni: "", email: "sin-arroba.pe", phone: "" }),
    ).toBe("Correo sin @");
    expect(
      rowFormatError({ row: 2, name: "Ana Torres", dni: "", email: "ana@invalido", phone: "" }),
    ).toBe("Correo no válido");
    expect(
      rowFormatError({
        row: 2,
        name: "Ana Torres",
        dni: "12345",
        email: "ana@avala.pe",
        phone: "",
      }),
    ).toBe("DNI de 8 dígitos (o CE)");
    expect(
      rowFormatError({
        row: 2,
        name: "Ana Torres",
        dni: "CE12345678",
        email: "ana@avala.pe",
        phone: "12345",
      }),
    ).toBe("Celular no válido");
    expect(
      rowFormatError({
        row: 2,
        name: "Ana Torres",
        dni: "CE12345678",
        email: "ana@avala.pe",
        phone: "987654321",
      }),
    ).toBeNull();
  });

  it("detecta duplicados dentro del archivo y contra matriculados o invitados, conservando el número de fila", () => {
    const csv = [
      "nombre,dni,correo,celular",
      "Ana Torres,70129921,ana@avala.pe,987654321", // fila 2: válida
      "Ana Repetida,70129921,otra@avala.pe,987654322", // fila 3: DNI repetido en archivo
      "Luis Repetido,70129922,ana@avala.pe,987654323", // fila 4: correo repetido en archivo
      "Rosa Matriculada,45123456,nueva@avala.pe,987654324", // fila 5: DNI en taken
      "María Invitada,70129925,maria@avala.pe,987654325", // fila 6: correo en taken
      "Mal Correo,70129926,malcorreo,987654326", // fila 7: error formato (no ensucia seenDni)
      "Mismo DNI de fila inválida,70129926,bueno@avala.pe,987654327", // fila 8: válida
    ].join("\n");

    const parsed = parseStudentsCsv(csv);
    const checked = checkStudents(parsed.rows, {
      emails: new Set(["maria@avala.pe"]),
      dnis: new Set(["45123456"]),
    });

    expect(checked.map((r) => ({ row: r.row, result: r.result }))).toEqual([
      { row: 2, result: { ok: true } },
      { row: 3, result: { ok: false, error: "DNI repetido en el archivo" } },
      { row: 4, result: { ok: false, error: "Correo repetido en el archivo" } },
      { row: 5, result: { ok: false, error: "DNI repetido: ya está en el curso" } },
      { row: 6, result: { ok: false, error: "Correo repetido: ya está en el curso" } },
      { row: 7, result: { ok: false, error: "Correo sin @" } },
      { row: 8, result: { ok: true } },
    ]);
  });

  it("errorsCsv genera un CSV de errores que se puede corregir y re-importar (ida y vuelta)", () => {
    const csv = [
      "nombre,dni,correo,celular",
      "Ana Válida,70129921,ana@avala.pe,987654321",
      '"Pérez, Juan",123,juan@avala.pe,987654322',
      "Sin Correo,70129929,,987654323",
    ].join("\n");

    const checked = checkStudents(parseStudentsCsv(csv).rows);
    const out = errorsCsv(checked);

    expect(out.split("\n")[0]).toBe("nombre,dni,correo,celular,error");
    expect(out).not.toContain("Ana Válida");
    expect(out).toContain('"Pérez, Juan",123,juan@avala.pe,987654322,DNI de 8 dígitos (o CE)');
    expect(out).toContain("Sin Correo,70129929,,987654323,Falta el correo");

    // Ida y vuelta: el usuario corrige las filas del CSV de errores y vuelve a subir el mismo archivo
    const fixed = out
      .replace(",123,", ",70129928,")
      .replace("70129929,,", "70129929,sincorreo@avala.pe,");
    const reparsed = parseStudentsCsv(fixed);
    expect(reparsed.error).toBeNull();
    expect(reparsed.rows).toHaveLength(2);
    expect(reparsed.rows[0]?.name).toBe("Pérez, Juan");
    expect(checkStudents(reparsed.rows).every((r) => r.result.ok)).toBe(true);
  });
});
