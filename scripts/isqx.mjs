#!/usr/bin/env node
// ISQX · Orden para la skill: prepara el PDF de uno o varios activos.
//   node scripts/isqx.mjs EURUSD [NDX …] [--salida CARPETA]
// Skill created by Kike Argandona · Licencia MIT.

import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { ErrorUsuario, utcTexto } from "../lib/calculo.mjs";
import { generarPDF, nombreArchivo } from "../lib/pdf.mjs";
import { T1, T2 } from "../lib/perfil.mjs";
import { Almacen } from "../servidor/almacen.mjs";
import { Fuentes } from "../servidor/fuentes.mjs";
import { preparar } from "../servidor/preparar.mjs";

const args = process.argv.slice(2);
let salida = process.env.ISQX_DATOS || join(homedir(), "ISQX-datos");
const i = args.indexOf("--salida");
if (i >= 0) { salida = args[i + 1]; args.splice(i, 2); }
if (!args.length || args.includes("-h") || args.includes("--ayuda")) {
  console.log("Uso: node scripts/isqx.mjs <ACTIVO> [<ACTIVO2> …] [--salida CARPETA]");
  process.exit(args.length ? 0 : 2);
}

const fuentes = new Fuentes(), almacen = new Almacen(join(resolve(salida), "interno"));
const filas = [], errores = [];
let fecha = utcTexto(new Date());
for (const a of args) {
  try {
    const r = await preparar(a, { fuentes, almacen });
    filas.push(r.fila);
    if (r.fecha < fecha) fecha = r.fecha;
  } catch (e) {
    if (e instanceof ErrorUsuario) errores.push(e.message); else throw e;
  }
}
for (const e of errores) console.log(`✗ ${e}`);
if (!filas.length) process.exit(1);

const md = (cols) => [
  "| " + cols.map((c) => c[1]).join(" | ") + " |",
  "|" + cols.map(() => "---").join("|") + "|",
  ...filas.map((f) => "| " + cols.map((c) => f[c[0]]).join(" | ") + " |"),
].join("\n");
console.log("\n1. Configuración principal del instrumento\n\n" + md(T1));
console.log("\n2. Comisiones, swaps y rollover\n\n" + md(T2));

const carpeta = join(resolve(salida), "pdf");
mkdirSync(carpeta, { recursive: true });
const ruta = join(carpeta, nombreArchivo(filas.map((f) => f.simbolo), fecha));
writeFileSync(ruta, generarPDF(filas, { fecha }));
console.log(`\nPDF: ${ruta}`);
console.log(`Datos del ${fecha} UTC`);
