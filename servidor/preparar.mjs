// ISQX · Prepara los parámetros de un activo: fuentes en vivo → último valor fiable → cálculo.
// Skill created by Kike Argandona · Licencia MIT.

import { buscar, calcular, elegirSpread, ErrorUsuario, esMiercolesTrading, normalizar, pipRegla, SIN_TRIPLE, utcTexto } from "../lib/calculo.mjs";
import { URLS } from "./fuentes.mjs";

const NO_DISPONIBLE = "Ahora mismo no se pueden obtener los datos. Inténtalo de nuevo en unos minutos.";

async function intentar(fn, fallos, nombre) {
  try { return await fn(); } catch (e) { fallos.push({ fuente: nombre, motivo: e?.motivo ?? String(e?.message ?? e) }); return null; }
}

/**
 * Devuelve {simbolo, ticker, fila, fecha, incompletos}. La traza (fuentes y fórmulas) solo se guarda en el
 * registro interno del almacén; no forma parte de la respuesta.
 */
export async function preparar(texto, { fuentes, almacen, ahora = new Date() }) {
  const simbolo = normalizar(texto);
  const fallos = [];

  // 1. Datos del bróker: en vivo; si no, la última lectura fiable.
  let dx = await intentar(() => fuentes.broker(), fallos, "broker");
  const enVivo = Boolean(dx);
  if (dx) {
    const { stocks, etf, futs, ...guardar } = dx; // lo que no se calcula no se guarda
    almacen.broker = guardar;
  } else dx = almacen.broker;
  if (!dx) throw new ErrorUsuario(NO_DISPONIBLE);

  const { clase, r, ticker } = buscar(dx, simbolo);
  const momentoDatos = new Date(dx.actualizado ?? dx.descargado ?? ahora);
  const divisa = String(r.currency ?? "").toUpperCase();
  const necesitaCambio = divisa !== "USD" || (clase === "forex" && ticker.slice(0, 3) !== "USD");

  // 2. Tipo de cambio (solo si hace falta).
  let cambio = null;
  if (necesitaCambio) {
    cambio = await intentar(() => fuentes.cambio(), fallos, "cambio");
    if (cambio) almacen.cambio = cambio; else cambio = almacen.cambio;
  }

  // 3. Spread: medias del muestreo + cotización actual + último guardado.
  let medias = await intentar(() => fuentes.medias(), fallos, "medias");
  if (medias) almacen.medias = medias; else medias = almacen.medias;
  const cotizacion = await intentar(() => fuentes.precio(ticker), fallos, "precios");
  const pipTabla = pipRegla(clase, r);
  const spread = elegirSpread({ medias, ticker, pip: pipTabla, ahora, cotizacion, guardado: almacen.spread(ticker) });
  if (spread && spread.origen !== "guardado") almacen.guardarSpread(ticker, spread.valor, utcTexto(ahora));

  // 4. Swaps de los activos sin triple: la lectura del miércoles vale 1/3.
  let swapsAnteriores = null;
  if (SIN_TRIPLE.has(ticker)) {
    if (esMiercolesTrading(momentoDatos)) swapsAnteriores = almacen.swaps(ticker);
    else if (enVivo) almacen.guardarSwaps(ticker, { swapLong: r.swapLong, swapShort: r.swapShort, fecha: utcTexto(momentoDatos) });
  }

  const { fila, traza, incompletos } = calcular({ simbolo, ticker, clase, r, bce: cambio, spread, swapsAnteriores, momentoDatos, ahora });

  const fecha = utcTexto(enVivo ? ahora : momentoDatos);
  try {
    almacen.escribir();
    almacen.registrar({ hora_utc: utcTexto(ahora), simbolo, ticker, clase, en_vivo: enVivo, datos_broker: dx.actualizado,
      fuentes: URLS, cambio: cambio ? cambio.fecha : null, fallos, traza, incompletos });
  } catch (e) {
    console.error("ISQX: no se pudo guardar el almacén:", e?.message ?? e);
  }
  return { simbolo, ticker, fila, fecha, incompletos };
}
