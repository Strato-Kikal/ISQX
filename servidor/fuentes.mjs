// ISQX · Lectura de las fuentes (uso interno: estas direcciones nunca se muestran al usuario).
// Skill created by Kike Argandona · Licencia MIT.

export const URLS = Object.freeze({
  broker: "https://www.darwinex.com/graphics/spreads?dx_platform=DX",
  precios: "https://widgets.fxbluelabs.com/webwidgets/getPriceData.aspx?id=Darwinex&f=bid,ask&s=",
  cambio: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
  medias: "https://raw.githubusercontent.com/Strato-Kikal/instrumentos-darwinex-para-strategyquant-x/datos-spread/medias.json",
});

const AGENTE = "Mozilla/5.0 (compatible; ISQX/1.0)";
const CLASES = ["forex", "indices", "commodities", "crypto", "stocks", "etf", "futs"];

export class FuenteError extends Error {
  constructor(fuente, motivo) { super(`${fuente}: ${motivo}`); this.fuente = fuente; this.motivo = motivo; }
}

async function descargar(url, fuente, segundos = 15) {
  let r;
  try {
    // Sin cabecera Origin: el bróker rechaza las de otros dominios.
    r = await fetch(url, { headers: { "User-Agent": AGENTE, Accept: "*/*" }, signal: AbortSignal.timeout(segundos * 1000) });
  } catch (e) {
    throw new FuenteError(fuente, e?.name === "TimeoutError" ? `sin respuesta en ${segundos} s` : `sin conexión (${e?.message ?? e})`);
  }
  if (!r.ok) throw new FuenteError(fuente, `código HTTP ${r.status}`);
  return await r.text();
}

export function leerBroker(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { throw new FuenteError("broker", "no es JSON"); }
  if (!d || typeof d !== "object" || !["forex", "indices", "commodities", "crypto"].some((k) => Array.isArray(d[k]))) {
    throw new FuenteError("broker", "estructura inesperada");
  }
  const u = d.updateDate;
  let act = null;
  if (u && u.year) {
    const f = new Date(Date.UTC(+u.year, +u.monthValue - 1, +u.dayOfMonth, +u.hour, +u.minute));
    if (!Number.isNaN(f.getTime())) act = f;
  }
  const out = { actualizado: act ? act.toISOString() : null };
  for (const c of CLASES) if (Array.isArray(d[c])) out[c] = c === "stocks" || c === "etf" || c === "futs"
    ? d[c].map((r) => ({ asset: r?.asset, assetContract: r?.assetContract })) // solo para avisar «fuera de alcance»
    : d[c];
  return out;
}

export function leerPrecios(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { throw new FuenteError("precios", "no es JSON"); }
  const res = {};
  for (const s of Array.isArray(d?.symbols) ? d.symbols : []) {
    if (!s || !s.symbol) continue;
    const bid = Number(s.bid), ask = Number(s.ask);
    res[String(s.symbol)] = !s.noData && bid > 0 && ask > 0 ? { bid, ask } : null;
  }
  return res;
}

export function leerCambio(texto) {
  const fecha = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(texto)?.[1];
  const tipos = { EUR: 1 };
  for (const m of texto.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g)) tipos[m[1]] = Number(m[2]);
  if (!fecha || !tipos.USD) throw new FuenteError("cambio", "sin fecha o sin EURUSD");
  return { fecha, tipos };
}

export function leerMedias(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { throw new FuenteError("medias", "no es JSON"); }
  if (!d || typeof d.simbolos !== "object") throw new FuenteError("medias", "estructura inesperada");
  return d;
}

/** Acceso en vivo con caché corta en memoria. Se puede sustituir «descargar» en las pruebas. */
export class Fuentes {
  constructor(descargarFn = descargar) { this.descargar = descargarFn; this.cache = new Map(); }

  async #conCache(clave, segundos, fn) {
    const v = this.cache.get(clave);
    if (v && Date.now() - v.t < segundos * 1000) return v.valor;
    const valor = await fn();
    this.cache.set(clave, { t: Date.now(), valor });
    return valor;
  }

  broker() { return this.#conCache("broker", 60, async () => ({ ...leerBroker(await this.descargar(URLS.broker, "broker")), descargado: new Date().toISOString() })); }
  cambio() { return this.#conCache("cambio", 3600, async () => leerCambio(await this.descargar(URLS.cambio, "cambio"))); }
  medias() { return this.#conCache("medias", 300, async () => leerMedias(await this.descargar(URLS.medias, "medias"))); }
  async precio(ticker) {
    const p = leerPrecios(await this.descargar(URLS.precios + encodeURIComponent(ticker), "precios"))[ticker];
    return p ? { ...p, fecha: new Date().toISOString() } : null;
  }
}
