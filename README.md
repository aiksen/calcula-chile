# Calcula Chile: calculadoras financieras con la UF del día

Sitio estático (HTML, CSS y JavaScript sin dependencias) con estas calculadoras:

- `credito-hipotecario.html`: dividendo en UF y pesos, seguros, renta sugerida, tabla de amortización.
- `interes-compuesto.html`: ahorro con aportes mensuales, en pesos, UF y pesos de hoy.
- `sueldo-liquido.html`: bruto a líquido y al revés, AFP, salud, cesantía e impuesto único.
- `boleta-honorarios.html`: líquido o bruto de una boleta con la retención de cada año (15,25% en 2026, 16% en 2027, 17% desde 2028).
- `uf-a-pesos.html`: conversor UF, UTM, dólar y pesos, con la UF de cada día del mes.
- `jubilacion.html` y `finiquito.html`.

## Cómo se mantienen los datos al día

1. `data/indicadores.json` guarda UF, UTM, dólar y la serie diaria de la UF.
2. `scripts/actualizar-indicadores.mjs` lo refresca desde mindicador.cl (Banco Central / SII).
3. `.github/workflows/indicadores.yml` corre ese script cada mañana y publica en GitHub Pages.
4. En el navegador, si el archivo no trae el dato de hoy, se consulta mindicador.cl en vivo; si eso falla, se usa el último valor guardado.

## Editar

Las páginas se generan desde `src/` con `python3 scripts/construir.py` (cabecera, pie, SEO y datos estructurados comunes). Hay que correrlo y subir los HTML generados después de cada cambio.

## Ingresos: anuncios, afiliados y medición (`sitio.json`)

Todo está apagado mientras los campos estén vacíos. Al llenarlos y correr `python3 scripts/construir.py`:

- `url`: dominio público. Con dominio propio, cámbialo (por ejemplo `https://calculachile.cl`) y configúralo en Settings → Pages.
- `adsense.cliente` (`ca-pub-…`) y `adsense.bloques.resultado` / `contenido` (el número `data-ad-slot` de cada bloque): carga AdSense, abre la política de seguridad solo lo necesario y genera `ads.txt`. AdSense pide dominio propio: `ads.txt` tiene que estar en la raíz del dominio.
- `goatcounter`: código de una cuenta gratuita de GoatCounter para medir visitas sin cookies.
- `socios.*.url`: enlace de afiliado o de referido. Aparece un recuadro marcado como "Enlace patrocinado" bajo el resultado de la calculadora que corresponde (hipotecario, inversión, APV).

## Parámetros que hay que revisar

- Tramos del impuesto único: `assets/sueldo.js` (en UTM, se ajustan solos con la UTM del mes).
- Comisiones AFP y topes imponibles (90 UF y 135,2 UF desde feb. 2026): `assets/sueldo.js`. Los topes cambian cada febrero.
- Tasa hipotecaria por defecto (4,1%): `src/credito-hipotecario.html`.
