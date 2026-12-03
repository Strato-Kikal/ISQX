import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarPDF, nombreArchivo } from "../lib/pdf.mjs";
import { crearServidor } from "../servidor.mjs";
import { Almacen } from "../servidor/almacen.mjs";
import { preparar } from "../servidor/preparar.mjs";
import { fuentesFalsas, sinFuentes } from "./apoyo.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ahora = new Date("2026-12-03T15:00:00Z");

async function conServidor(opciones, fn) {
  const s = crearServidor(opciones);
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  try { await fn(base); } finally { await new Promise((ok) => s.close(ok)); }
}

test("PDF: estructura válida, mismo título y firma, nombre de archivo", () => {
  const fila = { simbolo: "EURUSD", nombre: "EURUSD_Darwinex", spread: "0.44", triple_swap: "WEDNESDAY" };
  const bytes = generarPDF([fila], { fecha: "2026-12-03 15:00" });
  const t = Buffer.from(bytes).toString("latin1");
  assert.ok(t.startsWith("%PDF-1.4"));
  assert.ok(t.trimEnd().endsWith("%%EOF"));
  assert.match(t, /Configuraci\\363n de s\\355mbolos de StrategyQuant para Darwinex/);
  assert.match(t, /Skill created by Kike Argandona/);
  // Cada entrada de la tabla xref apunta al inicio de su objeto.
  const xref = Number(/startxref\n(\d+)/.exec(t)[1]);
  const offs = [...t.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  offs.forEach((o, i) => assert.ok(t.startsWith(`${i + 1} 0 obj`, o), `objeto ${i + 1}`));
  assert.deepEqual(sinFuentes(t), []);
  assert.equal(nombreArchivo(["EURUSD"], "2026-12-03 15:00"), "EURUSD_Darwinex_2026-12-03.pdf");
  // Muchos activos: varias páginas
  const varias = Buffer.from(generarPDF(Array.from({ length: 23 }, () => fila))).toString("latin1");
  assert.match(varias, /\/Count 3/);
});

test("preparar: último valor fiable si las fuentes fallan", async () => {
  const dir = mkdtempSync(join(tmpdir(), "isqx-"));
  try {
    const almacen = new Almacen(dir);
    const vivo = await preparar("EURUSD", { fuentes: fuentesFalsas(), almacen, ahora });
    assert.equal(vivo.fila.spread, "0.44");
    // Todo falla: mismos valores desde el almacén en disco (nueva instancia).
    const caido = await preparar("EURUSD", { fuentes: fuentesFalsas(["broker", "cambio", "medias", "precios"]), almacen: new Almacen(dir), ahora });
    assert.deepEqual(caido.fila, vivo.fila);
    assert.equal(caido.fecha, "2026-12-03 10:00");     // fecha de los datos guardados
    // La traza interna sí guarda las fuentes (para auditar), fuera de la respuesta.
    const traza = readFileSync(join(dir, "traza", readdirSync(join(dir, "traza"))[0]), "utf8");
    assert.match(traza, /"fallos":\[\{"fuente":"broker"/);
    // Sin nada guardado y sin fuentes: mensaje claro.
    await assert.rejects(preparar("EURUSD", { fuentes: fuentesFalsas(["broker"]), almacen: new Almacen(join(dir, "vacio")), ahora }), /no se pueden obtener los datos/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("servidor: API sin fuentes, solo archivos públicos, cabeceras y límite de consultas", async () => {
  const dir = mkdtempSync(join(tmpdir(), "isqx-"));
  try {
    await conServidor({ fuentes: fuentesFalsas(), almacen: new Almacen(dir) }, async (base) => {
      const r = await fetch(`${base}/api/instrumento?simbolo=xauusd`);
      assert.equal(r.status, 200);
      const cuerpo = await r.text();
      const d = JSON.parse(cuerpo);
      assert.deepEqual(Object.keys(d).sort(), ["fecha", "fila", "simbolo"]);
      assert.equal(d.fila.comision, "0.005");
      assert.deepEqual(sinFuentes(cuerpo), []);
      assert.match(r.headers.get("content-security-policy"), /default-src 'self'/);

      const malo = await fetch(`${base}/api/instrumento?simbolo=AAPL`);
      assert.equal(malo.status, 400);
      assert.deepEqual(sinFuentes(await malo.text()), []);

      for (const p of ["/", "/app.js", "/estilos.css", "/lib/pdf.mjs", "/lib/perfil.mjs", "/lib/metricas.mjs"]) {
        const x = await fetch(base + p);
        assert.equal(x.status, 200, p);
        assert.deepEqual(sinFuentes(await x.text()), [], p);
      }
      for (const p of ["/servidor/fuentes.mjs", "/lib/calculo.mjs", "/cache/ultimo-fiable.json", "/package.json", "/../README.md"]) {
        assert.equal((await fetch(base + p)).status, 404, p);
      }
      let ultimo = 200;
      for (let i = 0; i < 25; i++) ultimo = (await fetch(`${base}/api/instrumento?simbolo=EURUSD`)).status;
      assert.equal(ultimo, 429);
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("visibilidad: ningún texto visible nombra las fuentes", () => {
  const visibles = ["web/index.html", "web/app.js", "web/estilos.css", "web/manifest.webmanifest", "lib/perfil.mjs", "lib/pdf.mjs", "README.md", "SKILL.md"];
  for (const f of visibles) assert.deepEqual(sinFuentes(readFileSync(join(RAIZ, f), "utf8")), [], f);
});
