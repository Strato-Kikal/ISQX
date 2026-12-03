// ISQX · Página: pide el activo, muestra las dos tablas y descarga el PDF (generado en el navegador).
// Skill created by Kike Argandona · Licencia MIT.

import { generarPDF, nombreArchivo } from "/lib/pdf.mjs";
import { NOTA_SPREAD, T1, T2, TITULO } from "/lib/perfil.mjs";

const $ = (id) => document.getElementById(id);
let ultimo = null;

$("anio").textContent = String(new Date().getFullYear());
$("nota-spread").textContent = NOTA_SPREAD;

function pintarTabla(tabla, cols, fila) {
  tabla.replaceChildren();
  const thead = tabla.createTHead().insertRow();
  for (const [, cab] of cols) { const th = document.createElement("th"); th.textContent = cab; thead.appendChild(th); }
  const tr = tabla.createTBody().insertRow();
  for (const [clave, cab, , al] of cols) {
    const td = tr.insertCell();
    td.textContent = fila[clave] ?? "";
    td.dataset.etiqueta = cab;
    td.className = al + (fila[clave] === "Sin dato fiable" ? " sin-dato" : "");
  }
}

function estado(texto, tipo = "") { $("estado").textContent = texto; $("estado").className = `estado ${tipo}`; }

$("formulario").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const activo = $("activo").value.trim();
  if (!activo) return;
  $("obtener").disabled = true;
  $("resultado").hidden = true;
  estado("Preparando los parámetros…");
  try {
    const r = await fetch(`/api/instrumento?simbolo=${encodeURIComponent(activo)}`, { cache: "no-store" });
    const d = await r.json().catch(() => ({ error: "Respuesta no válida. Inténtalo de nuevo." }));
    if (!r.ok) throw new Error(d.error || "No se pudo preparar el instrumento.");
    ultimo = d;
    $("titulo-resultado").textContent = `${TITULO} · ${d.simbolo}`;
    $("fecha").textContent = `Datos del ${d.fecha} UTC`;
    pintarTabla($("t1"), T1, d.fila);
    pintarTabla($("t2"), T2, d.fila);
    $("resultado").hidden = false;
    estado("");
    $("descargar").focus();
  } catch (e) {
    estado(e.message || "No se pudo preparar el instrumento.", "error");
  } finally {
    $("obtener").disabled = false;
  }
});

// Enlace directo a un activo: /?activo=EURUSD
const pedido = new URLSearchParams(location.search).get("activo");
if (pedido) { $("activo").value = pedido.slice(0, 40); $("formulario").requestSubmit(); }

$("descargar").addEventListener("click", () => {
  if (!ultimo) return;
  const bytes = generarPDF([ultimo.fila], { fecha: ultimo.fecha });
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nombreArchivo([ultimo.simbolo], ultimo.fecha) });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});
