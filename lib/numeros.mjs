// ISQX · Números con punto decimal, sin notación científica y con redondeo «half up».

function limpio(n) {
  // Quita el ruido binario (0.1 + 0.2) conservando 12 cifras significativas.
  return Number(Number(n).toPrecision(12));
}

/** Número → texto con punto decimal, sin ceros sobrantes ni notación científica. */
export function txt(n) {
  const v = limpio(n);
  if (v === 0) return "0";
  let s = String(v);
  if (/e/i.test(s)) s = v.toFixed(20);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return s;
}

/** Redondeo half up a «d» decimales, como texto con exactamente «d» decimales. */
export function redondear(n, d) {
  const v = limpio(n);
  const f = 10 ** d;
  const r = Math.round(Number((Math.abs(v) * f).toPrecision(15))) / f;
  const s = (Math.sign(v) < 0 && r !== 0 ? -r : r).toFixed(d);
  return s === "-0.00" ? "0.00" : s;
}

export const cent = (n) => redondear(n, 2);

/** Importe con 2 decimales, o los que tenga si son más (no se pierde precisión). */
export function importe(n) {
  const t = txt(n);
  const dec = t.includes(".") ? t.split(".")[1].length : 0;
  return dec > 2 ? t : cent(n);
}

/** Spread en pips: 2 decimales; con menos de 0.1, dos cifras significativas. */
export function redondearSpread(n) {
  const v = limpio(n);
  if (v === 0) return "0";
  if (Math.abs(v) < 0.1) {
    const d = -Math.floor(Math.log10(Math.abs(v))) + 1;
    return redondear(v, d);
  }
  return redondear(v, 2);
}

export function aNumero(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}
