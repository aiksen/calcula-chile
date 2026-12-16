#!/usr/bin/env python3
"""Genera las páginas HTML del sitio a partir de src/*.html con la misma cabecera y pie.
Uso: python3 scripts/construir.py   (desde la carpeta del proyecto)

La configuración vive en sitio.json:
  url          dirección pública (canonical, sitemap, datos estructurados). SITIO_URL la reemplaza.
  adsense      cliente ca-pub-... y un bloque (data-ad-slot) por ubicación. Vacío = sin anuncios.
  goatcounter  código de GoatCounter para medir visitas sin cookies. Vacío = sin medición.
  socios       enlaces de afiliado que se muestran bajo el resultado. url vacía = no se muestra.

Marcadores que se pueden poner en src/*.html:
  <!--anuncio:NOMBRE-->  bloque de AdSense (solo si adsense.bloques.NOMBRE tiene valor)
  <!--socio:NOMBRE-->    recuadro de afiliado (solo si socios.NOMBRE.url tiene valor)
  <!--js:archivo.js-->   script propio de la página"""
import html as H, json, os, pathlib, re
from datetime import date

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CONF = json.loads((RAIZ / "sitio.json").read_text(encoding="utf-8")) if (RAIZ / "sitio.json").exists() else {}
SITIO = (os.environ.get("SITIO_URL") or CONF.get("url") or "").rstrip("/")
ADS = CONF.get("adsense") or {}
ADS_CLIENTE = (ADS.get("cliente") or "").strip()
if ADS_CLIENTE and not re.fullmatch(r"ca-pub-\d{10,20}", ADS_CLIENTE):
    raise SystemExit("adsense.cliente debe tener la forma ca-pub-1234567890123456")
GOAT = (CONF.get("goatcounter") or "").strip()
if GOAT and not re.fullmatch(r"[a-z0-9-]{2,50}", GOAT):
    raise SystemExit("goatcounter debe ser solo el código (letras minúsculas, números y guiones)")
SOCIOS = CONF.get("socios") or {}

PAGINAS = [
    ("index.html", "Inicio", "Calculadoras financieras Chile con UF de hoy",
     "Calculadoras financieras para Chile con la UF, UTM y dólar actualizados cada día: crédito hipotecario, sueldo líquido, boleta de honorarios, finiquito, pensión, interés compuesto y UF a pesos."),
    ("credito-hipotecario.html", "Crédito hipotecario", "Simulador de crédito hipotecario en UF y pesos (Chile)",
     "Calcula tu dividendo hipotecario en UF y en pesos con la UF de hoy, seguros de desgravamen e incendio, renta mínima y tabla de amortización."),
    ("interes-compuesto.html", "Interés compuesto", "Calculadora de interés compuesto con aportes mensuales",
     "Calcula cuánto crece tu ahorro con interés compuesto y aportes mensuales, en pesos y en UF de hoy, con gráfico año a año."),
    ("sueldo-liquido.html", "Sueldo líquido", "Calculadora de sueldo líquido Chile 2026",
     "Calcula tu sueldo líquido desde el bruto (o al revés) con AFP, Fonasa o isapre, seguro de cesantía e impuesto único con los tramos vigentes."),
    ("jubilacion.html", "Jubilación", "Calculadora de pensión AFP: cuánto será mi jubilación",
     "Estima tu pensión con tu saldo AFP, edad y sueldo, en pesos de hoy, sumando la PGU y el beneficio por años cotizados de la reforma de pensiones."),
    ("boleta-honorarios.html", "Honorarios", "Calculadora boleta de honorarios 2026 y 2027: retención y líquido",
     "Calcula cuánto recibes líquido de una boleta de honorarios, o cuánto cobrar en bruto, con la retención de 15,25% en 2026 y 16% en 2027."),
    ("uf-a-pesos.html", "UF a pesos", "UF hoy a pesos: conversor de UF, UTM y dólar",
     "Convierte UF a pesos, pesos a UF, UTM y dólar con el valor oficial de hoy, y mira la UF de cualquier día del mes."),
    ("finiquito.html", "Finiquito", "Calculadora de finiquito Chile: vacaciones, aviso e indemnización",
     "Calcula tu finiquito según la causal: días trabajados, vacaciones pendientes y proporcionales, mes de aviso, indemnización por años de servicio con tope de 11 años y 90 UF, y recargos."),
]

# Política de seguridad de contenido: solo scripts propios, fuentes de Google y datos de mindicador.cl.
# Si se activan AdSense o GoatCounter se abren solo los orígenes que necesitan.
# Se aplica en el sitio publicado (no en la vista previa, que corre dentro de un marco con sus propias reglas).
def csp():
    script, connect, img, frame = ["'self'"], ["'self'", "https://mindicador.cl"], ["'self'", "data:"], []
    if GOAT:
        script.append("https://gc.zgo.at"); connect.append(f"https://{GOAT}.goatcounter.com"); img.append(f"https://{GOAT}.goatcounter.com")
    if ADS_CLIENTE:
        # AdSense carga código y anuncios desde muchos dominios de Google que cambian: se permite cualquier https
        script.append("https:"); connect.append("https:"); img.append("https:"); frame.append("https:")
    reglas = [
        "default-src 'self'", "script-src " + " ".join(script),
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
        "img-src " + " ".join(img), "connect-src " + " ".join(connect),
    ]
    if frame: reglas.append("frame-src " + " ".join(frame))
    reglas += ["object-src 'none'", "base-uri 'self'", "form-action 'none'", "upgrade-insecure-requests"]
    return f'<meta http-equiv="Content-Security-Policy" content="{"; ".join(reglas)}">'

LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 19c4-3 7 1 11-2s6-6 11-3" fill="none" stroke="#d6127e" stroke-width="2.5" stroke-linecap="round"/><path d="M7 11c3-2 6 0 9-1s5-3 8-2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".6"/></svg>'


def cabecera(archivo, titulo, desc, nav_activo):
    pol = csp() if SITIO else ""
    url = f'{SITIO}/{"" if archivo == "index.html" else archivo}'
    canon = f'<link rel="canonical" href="{url}">' if SITIO else ""
    og_url = f'<meta property="og:url" content="{url}">' if SITIO else ""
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
{pol}
{canon}
{og_url}
{scripts_externos()}<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_CL">
<meta name="twitter:card" content="summary">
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


def scripts_externos():
    s = ""
    if ADS_CLIENTE:
        s += f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADS_CLIENTE}" crossorigin="anonymous"></script>\n'
    if GOAT:
        s += f'<script data-goatcounter="https://{GOAT}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>\n'
    return s


def anuncio(nombre):
    bloque = str((ADS.get("bloques") or {}).get(nombre) or "").strip()
    if not (ADS_CLIENTE and re.fullmatch(r"\d{6,20}", bloque)):
        return ""
    return (f'<aside class="ad" aria-label="Publicidad"><span>Publicidad</span>'
            f'<ins class="adsbygoogle" style="display:block" data-ad-client="{ADS_CLIENTE}" data-ad-slot="{bloque}" '
            f'data-ad-format="auto" data-full-width-responsive="true"></ins></aside>')


def socio(nombre):
    o = SOCIOS.get(nombre) or {}
    url = str(o.get("url") or "").strip()
    if not url.startswith("https://"):
        return ""
    e = lambda k, d="": H.escape(str(o.get(k) or d))
    return (f'<aside class="socio"><p class="sub">Enlace patrocinado</p><p><b>{e("titulo")}</b> {e("texto")}</p>'
            f'<a class="btn pri" href="{H.escape(url)}" rel="sponsored noopener" target="_blank">{e("boton", "Ver más")}</a></aside>')


def texto_plano(h):
    return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", "", h))).strip()


def datos_estructurados(archivo, titulo, desc, cuerpo):
    if not SITIO:
        return ""
    url = f'{SITIO}/{"" if archivo == "index.html" else archivo}'
    grafo = []
    if archivo == "index.html":
        grafo.append({"@type": "WebSite", "name": "Calcula Chile", "url": SITIO + "/", "inLanguage": "es-CL", "description": desc})
    else:
        grafo.append({"@type": "WebApplication", "name": titulo, "url": url, "description": desc, "inLanguage": "es-CL",
                      "applicationCategory": "FinanceApplication", "operatingSystem": "Cualquiera",
                      "offers": {"@type": "Offer", "price": "0", "priceCurrency": "CLP"}})
        grafo.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Calcula Chile", "item": SITIO + "/"},
            {"@type": "ListItem", "position": 2, "name": titulo, "item": url}]})
    faqs = re.findall(r"<details><summary>(.*?)</summary>(.*?)</details>", cuerpo, flags=re.S)
    if faqs:
        grafo.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": texto_plano(q), "acceptedAnswer": {"@type": "Answer", "text": texto_plano(a)}} for q, a in faqs]})
    j = json.dumps({"@context": "https://schema.org", "@graph": grafo}, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{j}</script>\n'


PIE = """<footer class="band"><div class="wrap">
<p><b>Calcula Chile</b> · Calculadoras con datos chilenos del día. UF, UTM y dólar desde el Banco Central y el SII, vía mindicador.cl.</p>
<p>Los resultados son estimaciones referenciales y no constituyen una oferta ni asesoría financiera. Confirma condiciones con tu banco, AFP o empleador.</p>
<p>Parámetros vigentes: tramos de impuesto único dic. 2026 (SII, expresados en UTM), topes imponibles 90 UF y 135,2 UF (desde feb. 2026), comisiones AFP según Superintendencia de Pensiones, PGU y beneficio por años cotizados según la reforma de pensiones (Ley 21.735).</p>
<p class="firma"><a href="https://aiksen.github.io/blankastudios/" target="_blank" rel="noopener">© Blanka Studios 2026</a></p>
</div></footer>
<script src="assets/comun.js"></script>
"""


def main():
    for archivo, nav, titulo, desc in PAGINAS:
        cuerpo = (RAIZ / "src" / archivo).read_text(encoding="utf-8")
        cuerpo = re.sub(r"<!--anuncio:([a-z0-9-]+)-->", lambda m: anuncio(m.group(1)), cuerpo)
        cuerpo = re.sub(r"<!--socio:([a-z0-9-]+)-->", lambda m: socio(m.group(1)), cuerpo)
        cab = cabecera(archivo, titulo, desc, nav).replace("</head>", datos_estructurados(archivo, titulo, desc, cuerpo) + "</head>")
        html = cab + cuerpo + PIE
        # el script propio de cada página va después de comun.js
        m = re.search(r"<!--js:(.+?)-->", cuerpo)
        if m:
            html = html.replace(m.group(0), "") + f'<script src="assets/{m.group(1)}"></script>\n'
        if ADS_CLIENTE and 'class="adsbygoogle"' in html:
            html += '<script src="assets/anuncios.js"></script>\n'
        html += "</body>\n</html>\n"
        (RAIZ / archivo).write_text(html, encoding="utf-8")
        print("ok", archivo)
    if SITIO:
        hoy = date.today().isoformat()
        urls = "".join(f"<url><loc>{SITIO}/{'' if a == 'index.html' else a}</loc><lastmod>{hoy}</lastmod><changefreq>daily</changefreq></url>" for a, *_ in PAGINAS)
        (RAIZ / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
        (RAIZ / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITIO}/sitemap.xml\n")
    # ads.txt: Google lo busca en la raíz del dominio, por eso solo sirve con dominio propio
    ads = RAIZ / "ads.txt"
    if ADS_CLIENTE:
        ads.write_text(f"google.com, {ADS_CLIENTE.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n")
    elif ads.exists():
        ads.unlink()


if __name__ == "__main__":
    main()
