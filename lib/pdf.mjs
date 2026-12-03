// ISQX · PDF de las tablas (mismo formato que la skill anterior), sin dependencias.
// Funciona igual en el navegador y en Node: devuelve un Uint8Array.
// Skill created by Kike Argandona · Licencia MIT.

import { HELVETICA, HELVETICA_BOLD } from "./metricas.mjs";
import { CREDITO, FINALIDAD, NOTA_SPREAD, T1, T1_ANCHO, T1_IZQ, T2, T2_ANCHO, T2_IZQ, TITULO } from "./perfil.mjs";

const W = 842, H = 595;               // A4 apaisado, en puntos
const MM = 72 / 25.4;
const AZUL = [0x2c, 0x4d, 0x76], BORDE = [0x7a, 0x93, 0xb2], CEBRA = [0xf4, 0xf6, 0xfa];
const GRIS = [0x7f, 0x7f, 0x7f], GRIS_NOTA = [0x40, 0x40, 0x40], SIN_DATO_ROJO = [0x9c, 0x00, 0x06];
const FILAS_POR_PAGINA = 10;

// Unicode → cp1252 (WinAnsiEncoding) para los caracteres que no son Latin-1.
const CP1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x2026: 0x85, 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2122: 0x99 };

function codigos(s) {
  const out = [];
  for (const ch of String(s)) {
    const u = ch.codePointAt(0);
    if (u >= 32 && u < 127) out.push(u);
    else if (u >= 0xa0 && u <= 0xff) out.push(u);
    else if (CP1252[u]) out.push(CP1252[u]);
    else if (u === 0x2212) out.push(0x2d);          // signo menos → guion
    else out.push(0x3f);                              // ?
  }
  return out;
}

function ancho(s, negrita, size) {
  const m = negrita ? HELVETICA_BOLD : HELVETICA;
  return codigos(s).reduce((a, c) => a + (m[c - 32] || 556), 0) * size / 1000;
}

function literal(s) {
  return "(" + codigos(s).map((c) => {
    if (c === 0x28 || c === 0x29 || c === 0x5c) return "\\" + String.fromCharCode(c);
    if (c > 126) return "\\" + c.toString(8).padStart(3, "0");
    return String.fromCharCode(c);
  }).join("") + ")";
}

const rgb = (c) => c.map((x) => (x / 255).toFixed(3)).join(" ");
const n = (x) => Number(x.toFixed(2)).toString();

/** Corta un texto en líneas que caben en «max» puntos. */
function partir(texto, negrita, size, max) {
  const lineas = [];
  for (const parrafo of String(texto).split("\n")) {
    let actual = "";
    for (const palabra of parrafo.split(" ")) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (ancho(prueba, negrita, size) <= max || !actual) actual = prueba;
      else { lineas.push(actual); actual = palabra; }
    }
    lineas.push(actual);
  }
  return lineas;
}

class Lienzo {
  constructor() { this.ops = []; }
  rect(x, yTop, w, h, relleno, borde) {
    const y = H - yTop - h;
    if (relleno) this.ops.push(`${rgb(relleno)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`);
    if (borde) this.ops.push(`${rgb(borde)} RG 0.6 w ${n(x)} ${n(y)} ${n(w)} ${n(h)} re S`);
  }
  texto(s, x, yBase, size, { fuente = "F1", color = [0, 0, 0] } = {}) {
    this.ops.push(`BT /${fuente} ${n(size)} Tf ${rgb(color)} rg ${n(x)} ${n(H - yBase)} Td ${literal(s)} Tj ET`);
  }
  centrado(s, cx, yBase, size, op = {}) {
    this.texto(s, cx - ancho(s, op.fuente === "F2", size) / 2, yBase, size, op);
  }
}

function dibujarTabla(lz, y, filas, cols, izq, anchoPct) {
  const x0 = W * izq / 100, total = cols.reduce((a, c) => a + c[2], 0);
  const anchos = cols.map((c) => W * anchoPct / 100 * c[2] / total);
  const SIZE = 7, LH = SIZE * 1.15, padH = 1 * MM, padV = 3.2 * MM, padCelda = 1.2 * MM;
  // Cabecera
  const cab = cols.map((c, i) => partir(c[1], true, SIZE, anchos[i] - 2 * padH));
  const hCab = 2 * padV + Math.max(...cab.map((l) => l.length)) * LH;
  let x = x0;
  cols.forEach((c, i) => {
    lz.rect(x, y, anchos[i], hCab, AZUL, BORDE);
    const lineas = cab[i], alto = lineas.length * LH;
    lineas.forEach((l, j) => lz.centrado(l, x + anchos[i] / 2, y + (hCab - alto) / 2 + (j + 0.8) * LH, SIZE, { fuente: "F2", color: [255, 255, 255] }));
    x += anchos[i];
  });
  y += hCab;
  // Filas
  const hFila = 2 * 1.05 * MM + LH;
  filas.forEach((f, k) => {
    x = x0;
    cols.forEach(([clave, , , al], i) => {
      const v = String(f[clave] ?? "");
      const sinDato = v === "Sin dato fiable";
      lz.rect(x, y, anchos[i], hFila, k % 2 === 0 ? CEBRA : [255, 255, 255], BORDE);
      let size = SIZE;
      while (ancho(v, sinDato, size) > anchos[i] - 2 * padCelda && size > 4.5) size -= 0.25;
      const op = { fuente: sinDato ? "F2" : "F1", color: sinDato ? SIN_DATO_ROJO : [0, 0, 0] };
      const base = y + hFila / 2 + size * 0.35;
      if (al === "izq") lz.texto(v, x + padCelda, base, size, op);
      else lz.centrado(v, x + anchos[i] / 2, base, size, op);
      x += anchos[i];
    });
    y += hFila;
  });
  return y;
}

function pagina(filas, { fecha, numero, total }) {
  const lz = new Lienzo();
  let y = 12 * MM;
  lz.centrado(TITULO, W / 2, y + 20, 20, { fuente: "F2", color: AZUL });
  y += 20 + 3 * MM;
  lz.centrado(`${FINALIDAD}${fecha ? ` · datos del ${fecha} UTC` : ""}`, W / 2, y + 8, 8, { color: GRIS });
  y += 8 + 6 * MM;

  lz.texto("1. Configuración principal del instrumento", W * 0.031, y + 12, 12, { fuente: "F2", color: AZUL });
  y += 12 + 2 * MM + 2;
  y = dibujarTabla(lz, y, filas, T1, T1_IZQ, T1_ANCHO);
  y += 1.5 * MM;
  const xNota = W * T1_IZQ / 100, maxNota = W * (100 - T1_IZQ - 8) / 100;
  for (const l of partir(NOTA_SPREAD, false, 6.5, maxNota)) { lz.texto(l, xNota, y + 6.5, 6.5, { color: GRIS_NOTA }); y += 6.5 * 1.3; }
  y += 8 * MM;

  lz.texto("2. Comisiones, swaps y rollover", W * 0.031, y + 12, 12, { fuente: "F2", color: AZUL });
  y += 12 + 2 * MM + 2;
  dibujarTabla(lz, y, filas, T2, T2_IZQ, T2_ANCHO);

  lz.centrado(CREDITO, W / 2, H - 10 * MM, 7, { fuente: "F3", color: GRIS });
  if (total > 1) lz.texto(`Página ${numero} de ${total}`, W - 30 * MM, H - 10 * MM, 7, { color: GRIS });
  return lz.ops.join("\n");
}

/** PDF con las dos tablas. filas: [{simbolo, nombre, tipo, …}] · opciones: {fecha: "AAAA-MM-DD HH:MM"} */
export function generarPDF(filas, { fecha = "" } = {}) {
  const grupos = [];
  for (let i = 0; i < filas.length; i += FILAS_POR_PAGINA) grupos.push(filas.slice(i, i + FILAS_POR_PAGINA));
  if (!grupos.length) grupos.push([]);
  const objetos = [];
  const add = (s) => { objetos.push(s); return objetos.length; };
  const catalogo = add(null), paginas = add(null);
  const fuentes = ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique"].map((b) =>
    add(`<< /Type /Font /Subtype /Type1 /BaseFont /${b} /Encoding /WinAnsiEncoding >>`));
  const recursos = `<< /Font << /F1 ${fuentes[0]} 0 R /F2 ${fuentes[1]} 0 R /F3 ${fuentes[2]} 0 R >> >>`;
  const kids = grupos.map((g, i) => {
    const cont = pagina(g, { fecha, numero: i + 1, total: grupos.length });
    const s = add(`<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`);
    return add(`<< /Type /Page /Parent ${paginas} 0 R /MediaBox [0 0 ${W} ${H}] /Resources ${recursos} /Contents ${s} 0 R >>`);
  });
  objetos[catalogo - 1] = `<< /Type /Catalog /Pages ${paginas} 0 R >>`;
  objetos[paginas - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const info = add(`<< /Title ${literal(TITULO)} /Author ${literal("Kike Argandona")} /Creator ${literal("ISQX")} /Producer ${literal("ISQX")} >>`);

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = [];
  objetos.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

export function nombreArchivo(simbolos, fecha) {
  const base = simbolos.length === 1 ? simbolos[0] : `${simbolos.length}_simbolos`;
  return `${base}_Darwinex_${String(fecha).slice(0, 10)}.pdf`;
}
