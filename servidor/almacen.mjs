// ISQX · Último valor fiable de cada fuente, guardado en disco (uso interno).
// Si el mercado está cerrado o una fuente no responde, se usa la última lectura válida con su fecha.
// Skill created by Kike Argandona · Licencia MIT.

import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export class Almacen {
  constructor(carpeta) {
    this.carpeta = carpeta;
    this.ruta = join(carpeta, "ultimo-fiable.json");
    try { this.d = JSON.parse(readFileSync(this.ruta, "utf8")); } catch { this.d = {}; }
    this.d.spreads ??= {}; this.d.swaps ??= {};
  }

  get broker() { return this.d.broker ?? null; }
  set broker(v) { this.d.broker = v; }
  get cambio() { return this.d.cambio ?? null; }
  set cambio(v) { this.d.cambio = v; }
  get medias() { return this.d.medias ?? null; }
  set medias(v) { this.d.medias = v; }

  spread(ticker) { return this.d.spreads[ticker] ?? null; }
  guardarSpread(ticker, valor, fecha) { this.d.spreads[ticker] = { valor, fecha }; }
  swaps(ticker) { return this.d.swaps[ticker] ?? null; }
  guardarSwaps(ticker, v) { this.d.swaps[ticker] = v; }

  escribir() {
    mkdirSync(this.carpeta, { recursive: true });
    const tmp = `${this.ruta}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.d));
    renameSync(tmp, this.ruta); // escritura atómica
  }

  /** Trazabilidad interna: una línea JSON por consulta (fuentes, fórmulas y fechas). */
  registrar(entrada) {
    const ruta = join(this.carpeta, "traza", `${new Date().toISOString().slice(0, 7)}.jsonl`);
    mkdirSync(dirname(ruta), { recursive: true });
    appendFileSync(ruta, JSON.stringify(entrada) + "\n");
  }
}
