// ISQX · Servidor web (Node.js 18+, sin dependencias).
//   node servidor.mjs            → http://localhost:8000
//   PORT=3000 ISQX_PROXY=1 node servidor.mjs   (detrás del proxy del alojamiento)
// Skill created by Kike Argandona · Licencia MIT.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ErrorUsuario } from "./lib/calculo.mjs";
import { VERSION } from "./lib/perfil.mjs";
import { Almacen } from "./servidor/almacen.mjs";
import { Fuentes } from "./servidor/fuentes.mjs";
import { preparar } from "./servidor/preparar.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon" };
// Solo se sirven estos archivos (nada más del proyecto es accesible).
const PUBLICOS = new Map([
  ["/", "web/index.html"], ["/index.html", "web/index.html"], ["/app.js", "web/app.js"], ["/estilos.css", "web/estilos.css"],
  ["/icono.svg", "web/icono.svg"], ["/manifest.webmanifest", "web/manifest.webmanifest"],
  ["/lib/pdf.mjs", "lib/pdf.mjs"], ["/lib/perfil.mjs", "lib/perfil.mjs"], ["/lib/metricas.mjs", "lib/metricas.mjs"],
]);
const POR_MINUTO_IP = 20, POR_MINUTO_TOTAL = 120;

export function crearServidor({ fuentes = new Fuentes(), almacen = new Almacen(process.env.ISQX_CACHE || join(RAIZ, "cache")), proxy = process.env.ISQX_PROXY === "1" } = {}) {
  const visitas = new Map();
  let total = [];
  const limitar = (ip) => {
    const ahora = Date.now(), corte = ahora - 60e3;
    total = total.filter((t) => t > corte);
    const v = (visitas.get(ip) || []).filter((t) => t > corte);
    if (v.length >= POR_MINUTO_IP || total.length >= POR_MINUTO_TOTAL) return false;
    v.push(ahora); total.push(ahora); visitas.set(ip, v);
    if (visitas.size > 5000) visitas.clear();
    return true;
  };
  const cabeceras = (tipo) => ({
    "Content-Type": tipo,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    ...(proxy ? { "Strict-Transport-Security": "max-age=31536000" } : {}),
  });
  const json = (res, codigo, cuerpo) => { res.writeHead(codigo, { ...cabeceras("application/json; charset=utf-8"), "Cache-Control": "no-store" }); res.end(JSON.stringify(cuerpo)); };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "Método no permitido." });
      if (url.pathname === "/api/salud") return json(res, 200, { ok: true, version: VERSION });
      if (url.pathname === "/api/instrumento") {
        const ip = (proxy && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";
        if (!limitar(ip)) return json(res, 429, { error: "Demasiadas consultas seguidas. Espera un minuto." });
        try {
          const r = await preparar(url.searchParams.get("simbolo"), { fuentes, almacen });
          return json(res, 200, { simbolo: r.simbolo, fila: r.fila, fecha: r.fecha });
        } catch (e) {
          if (e instanceof ErrorUsuario) return json(res, 400, { error: e.message });
          console.error("ISQX:", e);
          return json(res, 500, { error: "Error inesperado. Inténtalo de nuevo en unos minutos." });
        }
      }
      const archivo = PUBLICOS.get(url.pathname);
      if (!archivo) { res.writeHead(404, cabeceras("text/plain; charset=utf-8")); return res.end("No encontrado"); }
      const datos = await readFile(join(RAIZ, archivo));
      res.writeHead(200, { ...cabeceras(TIPOS[extname(archivo)] || "application/octet-stream"), "Cache-Control": "no-cache" });
      res.end(req.method === "HEAD" ? undefined : datos);
    } catch (e) {
      console.error("ISQX:", e);
      if (!res.headersSent) json(res, 500, { error: "Error inesperado." });
    }
  });
}

// Arranca si se ejecuta directamente o si lo carga el gestor del alojamiento (ISQX_PROXY=1).
const esPrincipal = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); }
  catch { return false; }
})();
if (esPrincipal || process.env.ISQX_PROXY === "1") {
  const p = process.env.PORT;
  const srv = crearServidor();
  if (p && !/^\d+$/.test(p)) {
    srv.listen(p, () => console.log(`ISQX ${VERSION} en ${p}`)); // socket del alojamiento
  } else {
    const puerto = Number(p) || 8000;
    const host = process.env.HOST || (process.argv.includes("--red") || process.env.ISQX_PROXY === "1" ? "0.0.0.0" : "127.0.0.1");
    srv.listen(puerto, host, () => console.log(`ISQX ${VERSION} en http://${host === "0.0.0.0" ? "<IP-del-equipo>" : host}:${puerto}`));
  }
}
