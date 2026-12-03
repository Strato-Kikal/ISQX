import { test } from "node:test";
import assert from "node:assert/strict";
import { buscar, calcular, elegirSpread, ErrorUsuario, esMiercolesTrading, normalizar, pipRegla, SIN_DATO } from "../lib/calculo.mjs";
import { cent, importe, redondearSpread, txt } from "../lib/numeros.mjs";
import { leerCambio } from "../servidor/fuentes.mjs";
import { leer } from "./apoyo.mjs";

const dx = JSON.parse(leer("broker.json"));
const bce = leerCambio(leer("cambio.xml"));
const jueves = new Date("2026-12-03T15:00:00Z");
const miercoles = new Date("2026-12-02T16:00:00Z");

function fila(simbolo, extra = {}) {
  const { clase, r, ticker } = buscar(dx, normalizar(simbolo));
  return calcular({ simbolo: normalizar(simbolo), ticker, clase, r, bce, spread: { valor: "1.00", origen: "media", detalle: {} },
    momentoDatos: jueves, ahora: jueves, ...extra }).fila;
}

test("números: punto decimal, sin notación científica y redondeo half up", () => {
  assert.equal(txt(1e-5), "0.00001");
  assert.equal(txt(0.1 + 0.2), "0.3");
  assert.equal(cent(2.675), "2.68");
  assert.equal(cent(-11.645), "-11.65");
  assert.equal(importe(-21.172), "-21.172");
  assert.equal(importe(-8.3), "-8.30");
  assert.equal(redondearSpread(0.439884), "0.44");
  assert.equal(redondearSpread(0.0567), "0.057");
  assert.equal(redondearSpread(5), "5.00");
});

test("EURUSD: forex en USD, comisión en EUR convertida, triple del bróker", () => {
  const f = fila("eurusd");
  assert.equal(f.nombre, "EURUSD_Darwinex");
  assert.equal(f.tipo, "Forex");
  assert.equal(f.pip_tick, "0.0001");
  assert.equal(f.no_pip_tick, "0.00001");
  assert.equal(f.point_value, "100000");
  assert.equal(f.modelo_comision, "En función del tamaño");
  assert.equal(f.comision, "5.50 aprox.");       // 2.5 EUR × 2 × 1.10
  assert.equal(f.swap_largo, "-7.50");
  assert.equal(f.swap_corto, "1.20");
  assert.equal(f.triple_swap, "WEDNESDAY");
  assert.deepEqual([f.slippage, f.min_dist, f.order_mult, f.order_step, f.rollover], ["0", "0", "1", "0.01", "23:59"]);
});

test("USDJPY: Point Value y swaps convertidos de JPY; comisión en USD sin conversión", () => {
  const f = fila("USD/JPY");
  assert.equal(f.pip_tick, "0.01");
  assert.equal(f.no_pip_tick, "0.001");
  assert.equal(f.point_value, "647.06 aprox.");   // 100000 × 1.10 / 170
  assert.equal(f.comision, "5.00");
  assert.equal(f.swap_largo, "5.18 aprox.");
  assert.equal(f.swap_corto, "-11.65 aprox.");
});

test("USDCAD: triple swap del jueves", () => assert.equal(fila("USDCAD").triple_swap, "THURSDAY"));

test("índices: NDX, GDAXI (EUR) y NI225 (tick de la plataforma, no tickValue ÷ contrato)", () => {
  const ndx = fila("NDX");
  assert.deepEqual([ndx.tipo, ndx.pip_tick, ndx.no_pip_tick, ndx.point_value, ndx.comision, ndx.triple_swap], ["Index", "1", "0.1", "10", "5.50", "FRIDAY"]);
  const dax = fila("GDAXI");
  assert.deepEqual([dax.point_value, dax.comision, dax.swap_largo], ["11.00 aprox.", "5.50 aprox.", "-33.00 aprox."]);
  const ni = fila("NI225");
  assert.deepEqual([ni.no_pip_tick, ni.point_value, ni.comision], ["1", "0.65 aprox.", "0.45 aprox."]);
});

test("ticker de datos históricos → mismo mercado del bróker", () => {
  const f = fila("USATECHIDXUSD");
  assert.equal(f.simbolo, "USATECHIDXUSD");
  assert.equal(f.nombre, "NDX_Darwinex");
});

test("metales y cripto: comisión en porcentaje ida y vuelta", () => {
  const oro = fila("XAUUSD");
  assert.deepEqual([oro.tipo, oro.pip_tick, oro.no_pip_tick, oro.point_value, oro.modelo_comision, oro.comision],
    ["Forex / CFD", "0.01", "0.01", "100", "Comisión en porcentaje", "0.005"]);
  const btc = fila("BTCUSD");
  assert.deepEqual([btc.tipo, btc.pip_tick, btc.no_pip_tick, btc.point_value, btc.comision, btc.triple_swap, btc.swap_largo],
    ["Crypto / CFD", "1", "0.01", "1", "0.1", "THURSDAY", "-20.00"]);
});

test("XTIUSD: sin triple swap; el miércoles el swap de la tabla se corrige (× 3 o lectura de otro día)", () => {
  const normal = fila("XTIUSD");
  assert.deepEqual([normal.triple_swap, normal.swap_largo, normal.swap_corto], ["Sin triple swap", "15.00", "-30.00"]);
  const mie = fila("XTIUSD", { momentoDatos: miercoles });
  assert.deepEqual([mie.swap_largo, mie.swap_corto], ["45.00", "-90.00"]);
  const ant = fila("XTIUSD", { momentoDatos: miercoles, swapsAnteriores: { swapLong: 16, swapShort: -31, fecha: "2026-12-01 16:00" } });
  assert.deepEqual([ant.swap_largo, ant.swap_corto], ["16.00", "-31.00"]);
});

test("miércoles de trading según la hora de Nueva York", () => {
  assert.equal(esMiercolesTrading(new Date("2026-12-02T16:00:00Z")), true);   // miércoles 11:00 NY
  assert.equal(esMiercolesTrading(new Date("2026-12-01T23:00:00Z")), true);   // martes 18:00 NY = día de trading del miércoles
  assert.equal(esMiercolesTrading(new Date("2026-12-03T15:00:00Z")), false);  // jueves 10:00 NY
});

test("sin tipo de cambio: la casilla queda «Sin dato fiable», nunca un valor supuesto", () => {
  const f = fila("USDJPY", { bce: null });
  assert.equal(f.point_value, SIN_DATO);
  assert.equal(f.comision, "5.00");
});

test("errores claros y sin fuentes", () => {
  assert.throws(() => normalizar("  "), ErrorUsuario);
  assert.throws(() => normalizar("<script>"), ErrorUsuario);
  assert.throws(() => buscar(dx, "AAPL"), /es una acción/);
  assert.throws(() => buscar(dx, "EURUSX"), /¿Quizá EURUSD\?/);
});

test("pip de la tabla por clase", () => {
  const r = (a) => buscar(dx, a);
  assert.equal(pipRegla("forex", r("USDJPY").r), 0.01);
  assert.equal(pipRegla("commodities", r("XAGUSD").r), 0.001);
});

test("spread: el más fiable disponible, siempre relleno", () => {
  const medias = JSON.parse(leer("medias.json"));
  const abierto = new Date("2026-12-03T15:00:00Z"), cerrado = new Date("2026-12-03T22:00:00Z");
  const e = (ticker, pip, ahora, extra = {}) => elegirSpread({ medias, ticker, pip, ahora, ...extra });
  assert.deepEqual([e("EURUSD", 0.0001, abierto).valor, e("EURUSD", 0.0001, abierto).origen], ["0.44", "media"]);
  assert.deepEqual([e("NDX", 1, cerrado).valor, e("NDX", 1, cerrado).origen], ["1.50", "cierre"]);
  assert.deepEqual([e("NDX", 1, abierto).valor, e("NDX", 1, abierto).origen], ["1.09", "media"]);
  assert.equal(e("XAGUSD", 0.001, abierto).valor, "16.30");          // pips de 0.01 → pips de 0.001
  const cot = { bid: 1.36, ask: 1.36015, fecha: "x" };
  assert.deepEqual([e("USDCAD", 0.0001, abierto, { cotizacion: cot }).valor, e("USDCAD", 0.0001, abierto, { cotizacion: cot }).origen], ["1.50", "cotizacion"]);
  // Feed congelado: no se usa la cotización; queda el último guardado.
  const btc = e("BTCUSD", 1, abierto, { cotizacion: { bid: 1, ask: 2 }, guardado: { valor: "11.00", fecha: "2026-12-01 18:00" } });
  assert.deepEqual([btc.valor, btc.origen], ["11.00", "guardado"]);
  assert.equal(e("XXX", 1, abierto), null);
});
