// ISQX · Perfil de la academia y formato de las tablas (mismo formato que la skill anterior).
// Skill created by Kike Argandona · Licencia MIT.

export const NOMBRE = "ISQX";
export const VERSION = "1.0.0";
export const TITULO = "Configuración de símbolos de StrategyQuant para Darwinex";
export const FINALIDAD = "Instrumentos de StrategyQuant X para obtener estrategias";
export const CREDITO = "Skill created by Kike Argandona";

// Mandatos de la academia: decisiones de configuración, no datos del bróker.
export const PERFIL = Object.freeze({
  broker: "Darwinex",
  plataforma: "MT5",
  divisa_cuenta: "USD",
  zona_clon: "(EST+07) New York Trading hours, US DST",
  sufijo_nombre: "_Darwinex",
  ajustes: Object.freeze({
    slippage: "0",
    min_dist: "0",
    order_mult: "1",
    order_step: "0.01",
    rollover: "23:59",
  }),
});

// [clave, cabecera, ancho relativo, alineación] — mismas columnas que el PDF de la skill.
export const T1 = [
  ["simbolo", "Símbolo", 205, "izq"], ["nombre", "Nombre recomendado", 292, "izq"],
  ["tipo", "Tipo", 146, "cen"], ["pip_tick", "Pip/Tick", 133, "cen"],
  ["point_value", "Point Value $", 176, "cen"], ["no_pip_tick", "No Pip/Tick", 150, "cen"],
  ["spread", "Spread medio (pips)", 184, "cen"], ["slippage", "Slippage", 125, "cen"],
  ["min_dist", "Min dist.", 103, "cen"], ["order_mult", "Order mult.", 125, "cen"],
  ["order_step", "Order step", 124, "cen"],
];
export const T2 = [
  ["simbolo", "Símbolo", 240, "izq"], ["modelo_comision", "Modelo de comisión", 344, "izq"],
  ["comision", "Comisión a poner en SQ", 308, "cen"], ["swap_largo", "Swap largo", 327, "cen"],
  ["swap_corto", "Swap corto", 326, "cen"], ["triple_swap", "Triple swap", 240, "cen"],
  ["rollover", "Rollover", 172, "cen"],
];
// Posición y ancho de cada tabla en % del ancho de la página (A4 apaisado).
export const T1_IZQ = 15.5, T1_ANCHO = 69.7;
export const T2_IZQ = 10.8, T2_ANCHO = 78.4;

export const NOTA_SPREAD =
  "Spread medio (pips) = Default Spread de StrategyQuant X: spread medio de 30 días, 24 horas, sin comisiones " +
  "(sin 30 días o con el mercado cerrado, el último valor fiable). Las comisiones van en la tabla 2.";
