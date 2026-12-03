# ISQX — Instrumentos de StrategyQuant X

**Crea los instrumentos de StrategyQuant X para obtener tus estrategias.**

Escribe el activo (EURUSD, NDX, XAUUSD…) y descarga un PDF con todos los parámetros del instrumento, listos para copiarlos en StrategyQuant X:

1. **Configuración principal del instrumento**: nombre recomendado, tipo, Pip/Tick, Point Value $, No Pip/Tick, spread medio, slippage, min dist., order mult. y order step.
2. **Comisiones, swaps y rollover**: modelo de comisión, comisión a poner en SQ, swap largo, swap corto, triple swap y rollover.

Funciona con forex, índices, materias primas y cripto. Perfil: MT5, cuenta en USD, datos históricos clonados a «(EST+07) New York Trading hours, US DST».

## ▶ Abrir ISQX

**[isqx.kikeargandona.com](https://isqx.kikeargandona.com)**: en el ordenador, el móvil o la tablet, sin instalar nada. Escribe el activo, pulsa **Obtener parámetros** y después **Descargar PDF**.

Enlace directo a un activo: `https://isqx.kikeargandona.com/?activo=EURUSD`

Si prefieres usarla en tu equipo o con Claude Code, sigue la instalación.

## Instalación (3 pasos)

1. Instala [Node.js](https://nodejs.org) 18 o superior. No hace falta nada más.
2. Descarga ISQX:

   ```bash
   git clone https://github.com/Strato-Kikal/ISQX.git ~/ISQX
   ```

   (o **Code → Download ZIP** y descomprímelo).
3. Para usarla con Claude Code, regístrala como skill:

   ```bash
   mkdir -p ~/.claude/skills && ln -s ~/ISQX ~/.claude/skills/isqx
   ```

   En Windows, copia la carpeta ISQX dentro de `%USERPROFILE%\.claude\skills\isqx`.

## Cómo se usa

- **Con Claude Code**: pide «ISQX EURUSD» o «prepárame el instrumento de EURUSD».
- **En el navegador** (ordenador, móvil o tablet):

  ```bash
  cd ~/ISQX
  node servidor.mjs          # http://localhost:8000
  node servidor.mjs --red    # también desde el móvil o la tablet en la misma Wi-Fi
  ```

  Escribe el activo, pulsa **Obtener parámetros** y después **Descargar PDF**.
- **PDF directo, sin navegador**: `node scripts/isqx.mjs EURUSD NDX` (el PDF se guarda en `~/ISQX-datos/pdf`).
- **Pruebas**: `npm test`.

## Licencia

MIT © 2026 Kike Argandona. Ver [LICENSE](LICENSE).

*Skill created by Kike Argandona*
