// ISQX · Apoyo de las pruebas: fuentes falsas con datos sintéticos (tests/datos).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FuenteError, Fuentes, URLS } from "../servidor/fuentes.mjs";

export const DATOS = join(dirname(fileURLToPath(import.meta.url)), "datos");
export const leer = (n) => readFileSync(join(DATOS, n), "utf8");

/** Fuentes con descargas falsas. fallan: nombres de fuente que deben fallar ("broker", "cambio", "medias", "precios"). */
export function fuentesFalsas(fallan = []) {
  return new Fuentes(async (url, fuente) => {
    if (fallan.includes(fuente)) throw new FuenteError(fuente, "fallo simulado");
    if (url === URLS.broker) return leer("broker.json");
    if (url === URLS.cambio) return leer("cambio.xml");
    if (url === URLS.medias) return leer("medias.json");
    if (url.startsWith(URLS.precios)) return leer("precios.json");
    throw new FuenteError(fuente, `URL inesperada ${url}`);
  });
}

// Palabras que no pueden aparecer en nada de lo que ve el usuario (regla de visibilidad).
export const PROHIBIDAS = ["fxblue", "fxbluelabs", "widgets", "ecb", "europa.eu", "bce", "banco central", "help.darwinex",
  "darwinex.com", "githubusercontent", "medias.json", "forex benchmark", "forexbenchmark", "dukascopy", "muestreo", "datos-spread"];

export function sinFuentes(texto) {
  const t = String(texto).toLowerCase();
  return PROHIBIDAS.filter((p) => new RegExp(`(^|[^a-z])${p.replace(/\./g, "\\.")}([^a-z]|$)`).test(t));
}
