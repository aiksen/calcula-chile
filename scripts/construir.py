#!/usr/bin/env python3
"""Genera las páginas HTML del sitio a partir de src/*.html con la misma cabecera y pie.
Uso: python3 scripts/construir.py   (desde la carpeta del proyecto)
Si defines SITIO_URL (ej. https://calculachile.cl) se agregan canonical y sitemap con URLs absolutas."""
import json, os, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SITIO = os.environ.get("SITIO_URL", "").rstrip("/")

PAGINAS = [
    ("index.html", "Inicio", "Calculadoras financieras Chile con UF de hoy",
     "Calculadoras financieras para Chile con la UF, UTM y dólar actualizados cada día: crédito hipotecario, interés compuesto y sueldo líquido."),
    ("credito-hipotecario.html", "Crédito hipotecario", "Simulador de crédito hipotecario en UF y pesos (Chile)",
     "Calcula tu dividendo hipotecario en UF y en pesos con la UF de hoy, seguros de desgravamen e incendio, renta mínima y tabla de amortización."),
    ("interes-compuesto.html", "Interés compuesto", "Calculadora de interés compuesto con aportes mensuales",
     "Calcula cuánto crece tu ahorro con interés compuesto y aportes mensuales, en pesos y en UF de hoy, con gráfico año a año."),
    ("sueldo-liquido.html", "Sueldo líquido", "Calculadora de sueldo líquido Chile 2026",
     "Calcula tu sueldo líquido desde el bruto (o al revés) con AFP, Fonasa o isapre, seguro de cesantía e impuesto único con los tramos vigentes."),
    ("jubilacion.html", "Jubilación", "Calculadora de pensión AFP: cuánto será mi jubilación",
     "Estima tu pensión con tu saldo AFP, edad y sueldo, en pesos de hoy, sumando la PGU y el beneficio por años cotizados de la reforma de pensiones."),
    ("finiquito.html", "Finiquito", "Calculadora de finiquito Chile: vacaciones, aviso e indemnización",
     "Calcula tu finiquito según la causal: días trabajados, vacaciones pendientes y proporcionales, mes de aviso, indemnización por años de servicio con tope de 11 años y 90 UF, y recargos."),
]

# Política de seguridad de contenido: solo scripts propios, fuentes de Google y datos de mindicador.cl.
# Se aplica en el sitio publicado (no en la vista previa, que corre dentro de un marco con sus propias reglas).
CSP = ("<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self'; "
       "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; "
       "img-src 'self' data:; connect-src 'self' https://mindicador.cl; object-src 'none'; base-uri 'self'; "
       "form-action 'none'; upgrade-insecure-requests\">")

LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 19c4-3 7 1 11-2s6-6 11-3" fill="none" stroke="#d6127e" stroke-width="2.5" stroke-linecap="round"/><path d="M7 11c3-2 6 0 9-1s5-3 8-2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".6"/></svg>'


def cabecera(archivo, titulo, desc, nav_activo):
    csp = CSP if SITIO else ""
    canon = f'<link rel="canonical" href="{SITIO}/{"" if archivo == "index.html" else archivo}">' if SITIO else ""
    nav = "".join(
        f'<a href="{a}"{" aria-current=page" if a == archivo else ""}>{n}</a>' for a, n, *_ in PAGINAS[1:])
    return f"""<!DOCTYPE html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo}</title>
<meta name="claude:search" content="Sitio de calculadoras financieras para Chile: simulador de crédito hipotecario en UF, interés compuesto con aportes mensuales, sueldo líquido con AFP, salud e impuesto único, estimación de pensión AFP con PGU y cálculo de finiquito. Muestra la UF, UTM y dólar del día en una franja superior. Diseño claro tipo carta topográfica, con resultados grandes, deslizadores y gráficos de barras.">
<meta name="description" content="{desc}">
<meta name="referrer" content="strict-origin-when-cross-origin">
{csp}
{canon}
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_CL">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/estilo.css">
</head>
<body>
<header><div class="wrap"><a class="logo" href="index.html">{LOGO}Calcula Chile</a><nav aria-label="Calculadoras">{nav}</nav></div></header>
<div class="ticker" id="ticker" aria-label="Indicadores del día"><div class="wrap">
<span>UF hoy <b data-i="uf">…</b></span><span>UTM <b data-i="utm">…</b></span><span>Dólar <b data-i="dolar">…</b></span>
<span class="src" data-i="src">Cargando indicadores…</span></div></div>
"""


PIE = """<footer class="band"><div class="wrap">
<p><b>Calcula Chile</b> · Calculadoras con datos chilenos del día. UF, UTM y dólar desde el Banco Central y el SII, vía mindicador.cl.</p>
<p>Los resultados son estimaciones referenciales y no constituyen una oferta ni asesoría financiera. Confirma condiciones con tu banco, AFP o empleador.</p>
<p>Parámetros vigentes: tramos de impuesto único dic. 2026 (SII, expresados en UTM), topes imponibles 90 UF y 135,2 UF (desde feb. 2026), comisiones AFP según Superintendencia de Pensiones, PGU y beneficio por años cotizados según la reforma de pensiones (Ley 21.735).</p>
</div></footer>
<script src="assets/comun.js"></script>
"""


def main():
    for archivo, nav, titulo, desc in PAGINAS:
        cuerpo = (RAIZ / "src" / archivo).read_text(encoding="utf-8")
        html = cabecera(archivo, titulo, desc, nav) + cuerpo + PIE
        # el script propio de cada página va después de comun.js
        m = re.search(r"<!--js:(.+?)-->", cuerpo)
        if m:
            html = html.replace(m.group(0), "") + f'<script src="assets/{m.group(1)}"></script>\n'
        html += "</body>\n</html>\n"
        (RAIZ / archivo).write_text(html, encoding="utf-8")
        print("ok", archivo)
    if SITIO:
        urls = "".join(f"<url><loc>{SITIO}/{'' if a == 'index.html' else a}</loc><changefreq>daily</changefreq></url>" for a, *_ in PAGINAS)
        (RAIZ / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
        (RAIZ / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITIO}/sitemap.xml\n")


if __name__ == "__main__":
    main()
