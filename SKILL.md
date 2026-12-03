---
name: isqx
description: "ISQX — Instrumentos de StrategyQuant X para obtener estrategias. Prepara en PDF todos los parámetros del instrumento de uno o varios activos (forex, índices, materias primas y cripto) para crearlo en StrategyQuant X con el perfil de la academia (MT5, cuenta en USD). Úsala cuando alguien diga «ISQX», «prepárame el instrumento de <activo>», «la tabla de <activo>», pida los parámetros, la ficha o el PDF de un activo para StrategyQuant, o quiera saber el point value, pip/tick, spread medio, comisión, swaps o triple swap de un activo para StrategyQuant X."
argument-hint: "[activo, p. ej. EURUSD]"
---

# ISQX — Instrumentos de StrategyQuant X

ISQX crea los instrumentos de StrategyQuant X con los que obtener estrategias. El usuario escribe el activo y recibe un PDF con todos los parámetros, en el mismo formato de siempre (dos tablas y la firma «Skill created by Kike Argandona»), listo para copiarlo en StrategyQuant X.

Activo pedido: $ARGUMENTS

## Qué haces

1. **Solo pides el activo**, si no lo ha escrito. Nada más.
2. Ejecutas (`SK` = carpeta de esta skill, la «Base directory» que aparece al cargarla):

   ```bash
   node "SK/scripts/isqx.mjs" <ACTIVO> [<ACTIVO2> …]
   ```

   Necesita Node.js 18 o superior y conexión a internet. Varios activos van en un único PDF.
3. Entregas, breve:
   - las dos tablas en Markdown, tal como las imprime la orden;
   - la ruta completa del PDF;
   - la fecha de los datos («Datos del … UTC»);
   - una línea por cada casilla «Sin dato fiable», si la hay, diciendo que esa casilla no tiene hoy un valor comprobado.

## Reglas fijas

- **No nombres de dónde salen los datos** en tus respuestas, en el PDF ni en ningún texto para el usuario. La orden ya lo resuelve; la trazabilidad queda en el registro interno.
- **No inventes nada**: cada valor sale de la orden. No corrijas ni completes valores a mano. Si una casilla dice «Sin dato fiable», se queda así.
- **Último valor fiable**: con el mercado cerrado o una fuente sin responder, la orden usa la última lectura válida y su fecha. No hace falta avisar más allá de la fecha de los datos.
- **No pidas comprobaciones** en StrategyQuant, MetaTrader ni en ninguna otra aplicación, ni backtests.
- No ejecutes operaciones financieras ni modifiques StrategyQuant, MetaTrader o sus archivos.
- Si la orden dice que el activo no existe o no es de forex, índices, materias primas o cripto, transmite su mensaje tal cual (incluidas sus sugerencias).

## Perfil de la academia (lo aplica la orden)

MT5 · cuenta en USD · datos históricos clonados a «(EST+07) New York Trading hours, US DST» · Slippage 0 · Min dist. 0 · Order mult. 1 · Order step 0.01 · Rollover 23:59 · Default Spread = spread medio de 30 días, 24 horas, sin comisiones (si aún no hay 30 días o el mercado está cerrado, el último valor fiable) · comisión publicada por orden × 2 (ida y vuelta) en USD · triple swap según el bróker · todo en USD y con punto decimal.

## Web (opcional)

Para usarla desde el móvil, la tablet o el navegador del ordenador: `node "SK/servidor.mjs"` (solo este equipo, http://localhost:8000) o `node "SK/servidor.mjs" --red` (también otros dispositivos de la misma Wi-Fi, en http://IP-del-equipo:8000). La página pide el activo, muestra las dos tablas y descarga el PDF.

Skill created by Kike Argandona · Licencia MIT.
