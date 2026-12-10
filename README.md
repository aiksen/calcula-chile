# Calcula Chile: calculadoras financieras con la UF del día

Sitio estático (HTML, CSS y JavaScript sin dependencias) con tres calculadoras:

- `credito-hipotecario.html`: dividendo en UF y pesos, seguros, renta sugerida, tabla de amortización.
- `interes-compuesto.html`: ahorro con aportes mensuales, en pesos, UF y pesos de hoy.
- `sueldo-liquido.html`: bruto a líquido y al revés, AFP, salud, cesantía e impuesto único.

## Cómo se mantienen los datos al día

1. `data/indicadores.json` guarda UF, UTM, dólar y la serie diaria de la UF.
2. `scripts/actualizar-indicadores.mjs` lo refresca desde mindicador.cl (Banco Central / SII).
3. `.github/workflows/indicadores.yml` corre ese script cada mañana y publica en GitHub Pages.
4. En el navegador, si el archivo no trae el dato de hoy, se consulta mindicador.cl en vivo; si eso falla, se usa el último valor guardado.

## Editar

Las páginas se generan desde `src/` con `python3 scripts/construir.py` (cabecera, pie y SEO comunes).
Con dominio propio: `SITIO_URL=https://tu-dominio.cl python3 scripts/construir.py` agrega canonical, sitemap.xml y robots.txt.

## Parámetros que hay que revisar

- Tramos del impuesto único: `assets/sueldo.js` (en UTM, se ajustan solos con la UTM del mes).
- Comisiones AFP y topes imponibles (90 UF y 135,2 UF desde feb. 2026): `assets/sueldo.js`. Los topes cambian cada febrero.
- Tasa hipotecaria por defecto (4,1%): `src/credito-hipotecario.html`.
