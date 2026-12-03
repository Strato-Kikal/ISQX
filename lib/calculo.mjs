// ISQX · Cálculo de los parámetros del instrumento de StrategyQuant X.
// Módulo puro (sin red): lo usan el servidor, la skill y las pruebas, para que todos den lo mismo.
// Cada valor queda en «traza» con su origen y su fórmula. La traza es interna: nunca se muestra.
// Skill created by Kike Argandona · Licencia MIT.

import { PERFIL } from "./perfil.mjs";
import { aNumero, cent, importe, redondearSpread, txt } from "./numeros.mjs";

export const SIN_DATO = "Sin dato fiable";

export const CLASES = {
  forex: { tipo: "Forex", nombre: "forex" },
  indices: { tipo: "Index", nombre: "índices" },
  commodities: { tipo: "Forex / CFD", nombre: "materias primas y metales" },
  crypto: { tipo: "Crypto / CFD", nombre: "cripto" },
};
const FUERA_DE_ALCANCE = { stocks: "una acción", etf: "un ETF", futs: "un futuro" };

// Tickers de datos históricos → ticker del bróker (mismo mercado, comprobado).
export const EQUIVALENCIAS = { USATECHIDXUSD: "NDX", USA30IDXUSD: "WS30", USA500IDXUSD: "SP500" };

// Código «tripleSwapDay» del bróker: 1 = domingo … 7 = sábado.
const DIAS = { 1: "SUNDAY", 2: "MONDAY", 3: "TUESDAY", 4: "WEDNESDAY", 5: "THURSDAY", 6: "FRIDAY", 7: "SATURDAY" };
// Notas publicadas por el bróker (leídas el 2026-11-26), para contrastar el código anterior.
const NOTAS_TRIPLE = { forex: "WEDNESDAY", USDCAD: "THURSDAY", indices: "FRIDAY", commodities: "WEDNESDAY" };
// Sin triple swap: el swap es similar todos los días laborables; el miércoles la tabla lo muestra a 1/3
// y la plataforma lo multiplica por 3 (nota del bróker leída el 2026-12-01).
export const SIN_TRIPLE = new Set(["XTIUSD", "XNGUSD"]);
export const TEXTO_SIN_TRIPLE = "Sin triple swap";
const FACTOR_IDA_VUELTA = 2; // comisión publicada por orden; StrategyQuant X la cobra una vez por operación

export class ErrorUsuario extends Error {}

// ------------------------------------------------------------------ búsqueda del activo

export function normalizar(texto) {
  const s = String(texto ?? "").replace(/[\s/]/g, "").toUpperCase();
  if (!s) throw new ErrorUsuario("Escribe un activo, por ejemplo EURUSD.");
  if (!/^[A-Z0-9._-]{1,40}$/.test(s) || s.includes("..")) {
    throw new ErrorUsuario(`«${String(texto).trim().slice(0, 40)}» no es un activo válido: usa letras y números, por ejemplo EURUSD, NDX o XAUUSD.`);
  }
  return s;
}

function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/** {clase, r, ticker} del activo en los datos del bróker. */
export function buscar(dx, simbolo) {
  const objetivo = EQUIVALENCIAS[simbolo] ?? simbolo;
  const coincide = (r) => r && typeof r === "object" &&
    [String(r.asset ?? "").toUpperCase(), String(r.assetContract ?? "").toUpperCase()].includes(objetivo);
  for (const clase of Object.keys(CLASES)) {
    const r = (dx[clase] || []).find(coincide);
    if (r) return { clase, r, ticker: String(r.asset).toUpperCase() };
  }
  for (const [clase, que] of Object.entries(FUERA_DE_ALCANCE)) {
    if ((dx[clase] || []).some(coincide)) {
      throw new ErrorUsuario(`«${simbolo}» es ${que}. ISQX prepara instrumentos de forex, índices, materias primas y cripto.`);
    }
  }
  const todos = [...new Set(Object.keys(CLASES).flatMap((c) => (dx[c] || []).map((r) => String(r?.asset ?? "").toUpperCase())).filter(Boolean))];
  const sugerencias = todos
    .map((t) => [t, distancia(objetivo, t)])
    .filter(([, d]) => d <= Math.max(1, Math.floor(objetivo.length / 3)))
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .slice(0, 4).map(([t]) => t);
  throw new ErrorUsuario(`«${simbolo}» no está entre los activos disponibles.` + (sugerencias.length ? ` ¿Quizá ${sugerencias.join(", ")}?` : ""));
}

export function listaActivos(dx) {
  return Object.keys(CLASES).flatMap((c) => (dx[c] || []).map((r) => String(r?.asset ?? "").toUpperCase())).filter(Boolean).sort();
}

// ------------------------------------------------------------------ reglas

/** Pip/Tick Size: forex 0.0001 (0.01 si cotiza en JPY); índices y cripto 1; metales y materias primas, el tick. */
export function pipRegla(clase, r) {
  if (clase === "forex") return String(r.currency ?? "").toUpperCase() === "JPY" ? 0.01 : 0.0001;
  if (clase === "indices" || clase === "crypto") return 1;
  const tick = aNumero(r.tickSize);
  return tick && tick > 0 ? tick : null;
}

/** Fecha desplazada a la hora de Nueva York (horario de verano de EE. UU.); leer con getUTC*. */
export function horaNuevaYork(utc) {
  const a = utc.getUTCFullYear();
  const domingo = (mes, n) => {
    const d = new Date(Date.UTC(a, mes - 1, 1));
    d.setUTCDate(1 + ((7 - d.getUTCDay()) % 7) + 7 * (n - 1));
    return d;
  };
  const inicio = domingo(3, 2); inicio.setUTCHours(7);   // 2:00 EST
  const fin = domingo(11, 1); fin.setUTCHours(6);        // 2:00 EDT
  const h = utc >= inicio && utc < fin ? -4 : -5;
  return new Date(utc.getTime() + h * 3600e3);
}

/** True si el momento cae en el miércoles de trading (del martes 17:00 al jueves 00:00 de Nueva York). */
export function esMiercolesTrading(momento) {
  const ny = horaNuevaYork(momento);
  const diaTrading = new Date(ny.getTime() + 7 * 3600e3).getUTCDay();
  return diaTrading === 3 || ny.getUTCDay() === 3;
}

const fechaISO = (d) => d.toISOString().slice(0, 10);
const utcTexto = (d) => d.toISOString().slice(0, 16).replace("T", " ");

/**
 * Spread por orden de fiabilidad (§6): media con 30 días o ≥48 muestras → último spread de la sesión
 * con el mercado cerrado → media con las muestras que haya → cotización actual → último spread guardado.
 * Devuelve {valor, origen, detalle} o null.
 */
export function elegirSpread({ medias, ticker, pip, ahora, cotizacion, guardado }) {
  const info = medias?.simbolos?.[ticker];
  const enPips = (lectura, pipFuente) => (pip ? (lectura * pipFuente) / pip : null);
  let media = null;
  if (info && aNumero(info.spread) !== null && aNumero(info.pip)) {
    const v = enPips(aNumero(info.spread), aNumero(info.pip));
    if (v !== null && v >= 0) {
      media = { valor: redondearSpread(v), origen: "media", detalle: { muestras: Number(info.muestras) || 0, desde: info.desde, hasta: info.hasta, lectura: info.spread, pip_fuente: info.pip } };
    }
  }
  if (media && media.detalle.muestras >= 48) return media;
  const c = medias?.cierres?.[ticker];
  if (c && aNumero(c.spread) !== null && aNumero(c.pip)) {
    const cerro = new Date(String(c.cierre_utc).replace(" ", "T") + ":00Z");
    const reabre = new Date(String(c.reabre_utc).replace(" ", "T") + ":00Z");
    if (cerro <= ahora && ahora < reabre) {
      const v = enPips(aNumero(c.spread), aNumero(c.pip));
      if (v !== null && v >= 0) return { valor: redondearSpread(v), origen: "cierre", detalle: { cierre_utc: c.cierre_utc, bid: c.bid, ask: c.ask } };
    }
  }
  if (media && media.detalle.muestras > 0) return media;
  const congelado = Boolean(medias?.sin_cotizacion?.[ticker]);
  if (cotizacion && !congelado && pip) {
    const l = cotizacion.ask - cotizacion.bid;
    if (l >= 0) return { valor: redondearSpread(l / pip), origen: "cotizacion", detalle: { bid: cotizacion.bid, ask: cotizacion.ask, fecha: cotizacion.fecha } };
  }
  if (guardado?.valor) return { valor: guardado.valor, origen: "guardado", detalle: guardado };
  return null;
}

// ------------------------------------------------------------------ cálculo

/**
 * Parámetros de un activo.
 * entrada: {simbolo, ticker, clase, r, momentoDatos (Date), bce: {fecha, tipos} | null,
 *           spread (resultado de elegirSpread) | null, swapsAnteriores: {swapLong, swapShort, fecha} | null, ahora}
 * Devuelve {fila, traza, incompletos}.
 */
export function calcular(e) {
  const { simbolo, ticker, clase, r, bce } = e;
  const divisa = String(r.currency ?? "").toUpperCase() || null;
  const f = { simbolo }, t = {}, incompletos = [];
  const falta = (k, motivo) => { f[k] = SIN_DATO; t[k] = { origen: "sin_dato", motivo }; incompletos.push(k); };

  const usdPor = (div) => {
    if (div === "USD") return { f: 1, formula: "", entradas: [] };
    if (!bce?.tipos?.USD) return null;
    if (div === "EUR") return { f: bce.tipos.USD, formula: " × EURUSD", entradas: [`EURUSD ${bce.tipos.USD} (${bce.fecha})`] };
    const x = bce.tipos[div];
    if (!x) return null;
    return { f: bce.tipos.USD / x, formula: ` × (EURUSD ÷ EUR${div})`, entradas: [`EURUSD ${bce.tipos.USD}`, `EUR${div} ${x} (${bce.fecha})`] };
  };

  // Nombre y tipo
  f.nombre = `${ticker}${PERFIL.sufijo_nombre}`;
  f.tipo = CLASES[clase].tipo;
  t.nombre = { origen: "regla", regla: "ticker del bróker + sufijo del perfil" };
  t.tipo = { origen: "regla", regla: `${CLASES[clase].nombre} = ${f.tipo}` };

  // Pip/Tick Size
  const pip = pipRegla(clase, r);
  if (pip) { f.pip_tick = txt(pip); t.pip_tick = { origen: "regla", regla: "forex 0.0001 (JPY 0.01); índices y cripto 1; metales y materias primas = tick" }; }
  else falta("pip_tick", "el bróker no da el tick (tickSize)");

  // No Pip/Tick = tick real = tamaño del tick de la plataforma (SYMBOL_TRADE_TICK_SIZE)
  const tick = aNumero(r.tickSize), tv = aNumero(r.tickValue), ct = aNumero(r.contractSize);
  if (tick && tick > 0) {
    f.no_pip_tick = txt(tick);
    t.no_pip_tick = { origen: "dato", campo: "tickSize", valor: tick, comprobacion: tv && ct ? `tickValue ÷ contrato = ${txt(tv / ct)}` : null };
  } else falta("no_pip_tick", "el bróker no da el tick (tickSize)");

  // Point Value $ = contrato × 1.0 de precio, en USD
  if (!ct || ct <= 0) falta("point_value", "el bróker no da el tamaño del contrato");
  else if (!divisa) falta("point_value", "el bróker no indica la divisa de cotización");
  else {
    const u = usdPor(divisa);
    if (!u) falta("point_value", `sin tipo de cambio ${divisa}/USD`);
    else {
      f.point_value = divisa === "USD" ? txt(ct) : `${cent(ct * u.f)} aprox.`;
      t.point_value = { origen: "calculo", formula: `contrato ${txt(ct)} × 1.0 ${divisa}${u.formula}`, entradas: u.entradas };
    }
  }

  // Spread
  if (e.spread) { f.spread = e.spread.valor; t.spread = { origen: e.spread.origen, ...e.spread.detalle }; }
  else falta("spread", "todavía no hay ningún spread registrado de este activo");

  // Comisión
  const porcentaje = clase === "commodities" || clase === "crypto";
  f.modelo_comision = porcentaje ? "Comisión en porcentaje" : "En función del tamaño";
  t.modelo_comision = { origen: "dato", regla: porcentaje ? "% del valor de la orden" : "importe fijo por lote y orden" };
  const c = aNumero(r.commission);
  if (c === null || c < 0) falta("comision", "el bróker no da la comisión");
  else if (porcentaje) {
    const porOrden = clase === "crypto" ? c / 100 : c; // en cripto el bróker lo publica ×100
    f.comision = txt(porOrden * FACTOR_IDA_VUELTA);
    t.comision = { origen: "calculo", formula: `${txt(porOrden)} % por orden × ${FACTOR_IDA_VUELTA} (ida y vuelta)` };
  } else {
    const div = clase === "forex" ? ticker.slice(0, 3) : divisa;
    const u = div ? usdPor(div) : null;
    if (!u) falta("comision", `sin tipo de cambio ${div}/USD`);
    else {
      f.comision = div === "USD" ? cent(c * FACTOR_IDA_VUELTA) : `${cent(c * FACTOR_IDA_VUELTA * u.f)} aprox.`;
      t.comision = { origen: "calculo", formula: `${txt(c)} ${div} por orden × ${FACTOR_IDA_VUELTA}${u.formula}`, entradas: u.entradas };
    }
  }

  // Swaps (USD por lote y día, tipo Money)
  const miercoles = SIN_TRIPLE.has(ticker) && e.momentoDatos && esMiercolesTrading(e.momentoDatos);
  for (const [k, campo] of [["swap_largo", "swapLong"], ["swap_corto", "swapShort"]]) {
    let v = aNumero(r[campo]), como = "lectura del día";
    if (miercoles) {
      const ant = aNumero(e.swapsAnteriores?.[campo]);
      if (ant !== null) { v = ant; como = `última lectura de otro día (${e.swapsAnteriores.fecha})`; }
      else if (v !== null) { v = v * 3; como = "lectura del miércoles × 3 (ese día la tabla muestra 1/3)"; }
    }
    if (v === null) { falta(k, "el bróker no da este swap"); continue; }
    const u = divisa ? usdPor(divisa) : null;
    if (!u) { falta(k, `sin tipo de cambio ${divisa}/USD`); continue; }
    f[k] = divisa === "USD" ? importe(v) : `${cent(v * u.f)} aprox.`;
    t[k] = { origen: "dato", campo, valor: v, como, conversion: u.formula || null, entradas: u.entradas,
      nota: clase === "crypto" ? "el bróker no documenta la unidad del swap de cripto" : null };
  }

  // Triple swap
  if (SIN_TRIPLE.has(ticker)) {
    f.triple_swap = TEXTO_SIN_TRIPLE;
    t.triple_swap = { origen: "dato", regla: "el bróker no cobra triple swap en este activo" };
  } else {
    const cod = aNumero(r.tripleSwapDay), dia = DIAS[cod];
    if (!dia) falta("triple_swap", "el bróker no da el día de triple swap");
    else {
      f.triple_swap = dia;
      const nota = NOTAS_TRIPLE[ticker] ?? NOTAS_TRIPLE[clase] ?? null;
      t.triple_swap = { origen: "dato", campo: "tripleSwapDay", valor: cod, nota_broker: nota, discrepancia: nota && nota !== dia };
    }
  }

  Object.assign(f, PERFIL.ajustes);
  return { fila: f, traza: t, incompletos };
}

export { fechaISO, utcTexto };
