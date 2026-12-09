#!/usr/bin/env python3
"""
Normalización de datos extraídos del catálogo PDF (Tarea 12).

Genera:
  - migracion/salida/productos.csv   (encabezados exactos de docs/PRD.md §6)
  - migracion/salida/listas.csv      (listas para la hoja 'listas' de Google Sheets)
  - migracion/salida/fotos_plan.json (mapa determinista código -> XObjects del PDF)
  - migracion/salida/dudosos.csv     (casos a revisar por Frank / vendedoras)
  - migracion/salida/revision.html   (página autocontenida con miniaturas de 200 px)
"""

import argparse
import base64
import csv
import html
import json
import os
import re
import time
import unicodedata
from collections import Counter, OrderedDict
from pathlib import Path


SIGLAS_PRESERVAR = {
    "spf", "og", "uv", "bb", "cc", "hd", "ph", "led", "xl", "xxl", "2in1", "3en1",
    "b8", "db03", "db09", "ak1", "ak2", "ak15", "jl7", "jl12", "jl14", "la",
}

PALABRAS_MINUS = {
    "de", "del", "la", "las", "el", "los", "y", "e", "o", "u", "en", "con", "sin",
    "para", "por", "a", "al", "x", "to", "in", "on", "of", "the", "and",
}

# Erratas conocidas del PDF original (NO se corrigen automáticamente en el nombre; solo se sugieren)
ERRATAS_CONOCIDAS = [
    (r"\bniacnamida\b", "«Niacnamida» → «Niacinamida»"),
    (r"\bmonctoc\b", "«monctoc» → «Montoc»"),
    (r"\bf[aá]cil\b", "«fácil» → posible «facial»"),
    (r"\bhialorunico\b", "«hialorunico» → «hialurónico»"),
    (r"\bencrespedador\b", "«Encrespedador» → «Encrespador»"),
    (r"\bbloomsheell\b", "«bloomsheell» → «Bloomshell»"),
    (r"\bbeuty\b", "«Beuty» → «Beauty»"),
    (r"\bdoby\b", "«doby» → «body»"),
    (r"\b(?:atena|atene)\b", "«Atena/Atene» → «Atenea»"),
    (r"\bhi\s+zis\b", "«Hi zis» → «Hi Siz»"),
    (r"\bx10miis\b|\bx30miis\b", "falta espacio antes de «Miis»"),
    (r"\bmichiengol\b", "«michiengol» → «michi Engol»"),
    (r"\bpurple\b", "«purple» → en la foto dice «Purpure»"),
    (r"\bliquid[oó]\b", "revisar tilde «liquidó» → «líquido»"),
    (r"\bescense\b", "«escense» → «Scene» o «Essence»"),
    (r"\brevitalif\b", "«Revitalif» → «Revitalift»"),
    (r"\bsegui\b|\bsegu[ií]\b", "«seguí» → «Sagui»"),
    (r"\bkiis\b", "«kiis» → posible «Miis»"),
]


def limpiar_texto(v: str) -> str:
    return re.sub(r"\s+", " ", (v or "").strip())


def normalizar(v: str) -> str:
    s = limpiar_texto(v).lower()
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def normalizar_presentacion(v: str) -> str:
    limpio = limpiar_texto(v)
    if not limpio:
        return ""
    # Formato múltiple ej. "6 x 30 ml"
    m_multi = re.match(r"^(\d+)\s*[xX]\s*(\d+(?:[.,]\d+)?)\s*(ml|gr|gramos|g|oz|kg|l)$", limpio, re.I)
    if m_multi:
        u = m_multi.group(3).lower()
        if u in ("gr", "gramos"):
            u = "g"
        return f"{m_multi.group(1)} x {m_multi.group(2)} {u}"

    m = re.match(r"^(\d+(?:[.,]\d+)?)\s*(ml|gr|gramos|g|oz|kg|l)$", limpio, re.I)
    if not m:
        return limpio
    u = m.group(2).lower()
    if u in ("gr", "gramos"):
        u = "g"
    return f"{m.group(1)} {u}"


def inferir_marca(nombre: str, subcategoria: str, reglas_marcas: list) -> str:
    n = normalizar(nombre)
    for regla in reglas_marcas:
        solo_subs = regla.get("solo_subcategorias")
        if solo_subs and subcategoria not in solo_subs:
            continue
        for var in regla["variantes"]:
            v_norm = normalizar(var)
            # Coincidencia de palabra/frase completa (respetando puntos en L.A. y guiones en Ani-K)
            pat = r"(?<![a-z0-9])" + re.escape(v_norm) + r"(?![a-z0-9])"
            if re.search(pat, n):
                return regla["canonica"]
    return ""


def construir_mapa_casing_marcas(reglas_marcas: list) -> dict:
    """Devuelve mapa de variante normalizada (solo si tiene misma ortografía) -> casing canónico."""
    mapa = {}
    for r in reglas_marcas:
        can = r["canonica"]
        can_norm = normalizar(can)
        # Solo mapear la forma ortográfica exacta para NO auto-corregir erratas (ej. monctoc, bloomsheell)
        mapa[can_norm] = can
        # También conservar variantes tipográficas válidas (no erratas)
        for v in r["variantes"]:
            vn = normalizar(v)
            if vn == can_norm:
                mapa[vn] = can
    # Casos especiales de marcas con puntos o apóstrofos que ya están bien escritas
    mapa["l.a colors"] = "L.A. Colors"
    mapa["l.a color"] = "L.A. Color"
    mapa["l.a girl"] = "L.A. Girl"
    mapa["l.a. colors"] = "L.A. Colors"
    mapa["l.a. girl"] = "L.A. Girl"
    mapa["la colors"] = "L.A. Colors"
    mapa["la girl"] = "L.A. Girl"
    mapa["l'oreal"] = "L'Oréal"
    mapa["l’oreal"] = "L'Oréal"
    mapa["ani-k"] = "Ani-K"
    mapa["got2b"] = "Got2B"
    return mapa


def capitalizar_nombre(nombre_crudo: str, mapa_casing: dict) -> str:
    texto = limpiar_texto(nombre_crudo)
    if not texto:
        return ""

    # Primero normalizar si viene TODO EN MAYÚSCULAS o capitalización mixta inconsistente
    tokens = texto.split(" ")
    n_tokens = len(tokens)
    out = []

    i = 0
    while i < n_tokens:
        # Intentar coincidencia de marca de 2 palabras (ej. "ruby rose", "dolce bella", "l.a colors")
        matched_multi = False
        if i + 1 < n_tokens:
            par_raw = tokens[i] + " " + tokens[i + 1]
            par_clean = par_raw.strip(".,()")
            par_norm = normalizar(par_clean)
            if par_norm in mapa_casing and par_norm not in ("la", "de", "en"):
                # Preservar puntuación exterior si la hubiera
                pref = par_raw[: len(par_raw) - len(par_raw.lstrip(".,("))]
                suf = par_raw[len(par_raw.rstrip(".,)")) :]
                out.append(pref + mapa_casing[par_norm] + suf)
                i += 2
                matched_multi = True
        if matched_multi:
            continue

        tok = tokens[i]
        pref = tok[: len(tok) - len(tok.lstrip(".,("))]
        suf = tok[len(tok.rstrip(".,)")) :]
        core = tok[len(pref) : len(tok) - len(suf) if suf else len(tok)]
        core_norm = normalizar(core)

        if not core:
            out.append(tok)
        elif core_norm in mapa_casing and core_norm not in ("nude", "bloom", "click", "pocion"):
            out.append(pref + mapa_casing[core_norm] + suf)
        elif core_norm in SIGLAS_PRESERVAR or re.match(r"^[a-z]{1,2}\d{1,3}$", core_norm):
            # Siglas (SPF, OG, LED, XL) y códigos de brocha (AK1, DB03, JL14)
            if re.match(r"^x\d+$", core_norm):
                out.append(pref + core_norm + suf)  # x6, x10, x50 en minúscula limpia
            else:
                out.append(pref + core.upper() + suf)
        elif re.match(r"^x\d+$", core_norm):
            out.append(pref + core_norm + suf)
        elif i == 0:
            # Primera palabra: siempre inicial mayúscula
            out.append(pref + core[0].upper() + core[1:].lower() + suf)
        elif core_norm in PALABRAS_MINUS:
            out.append(pref + core.lower() + suf)
        elif core.isupper() and len(core) >= 3:
            # Palabras largas en ALL CAPS que no son sigla ni marca -> minúscula legible
            out.append(pref + core.lower() + suf)
        elif "-" in core and len(core) > 2:
            # Compuestos con guion (eye-catching, glycolic-bright)
            partes = core.split("-")
            p_out = [p.lower() if p.isupper() else p for p in partes]
            out.append(pref + "-".join(p_out) + suf)
        else:
            # Preservar capitalización razonable si ya tiene inicial mayúscula intencional,
            # salvo palabras sueltas todo-mayúsculas o minúsculas en primera posición
            out.append(pref + core + suf)

        i += 1

    resultado = " ".join(out)
    # Limpiar espacios antes de puntuación final si existen
    resultado = re.sub(r"\s+([.,])", r"\1", resultado)
    return resultado


def detectar_erratas(nombre_crudo: str) -> list:
    sugerencias = []
    n_low = nombre_crudo.lower()
    for pat, sug in ERRATAS_CONOCIDAS:
        if pat == r"\bliquid[oó]\b":
            if re.search(r"\bliquidó\b", n_low):
                sugerencias.append(sug)
        elif re.search(pat, n_low):
            sugerencias.append(sug)
    return sugerencias


def formatear_cop(precio) -> str:
    if precio is None or precio == "":
        return "Sin precio"
    return "$ " + f"{int(precio):,}".replace(",", ".")


def generar_revision_html(
    productos_norm: list,
    dudosos_map: dict,
    thumbs_dir: Path,
    out_html: Path,
):
    grupos = OrderedDict()
    for p in productos_norm:
        clave = (p["categoria"], p["subcategoria"])
        grupos.setdefault(clave, []).append(p)

    motivos_unicos = sorted({m for info in dudosos_map.values() for m in info["motivos"]})
    total = len(productos_norm)
    total_dudosos = len(dudosos_map)

    nav_items = []
    secciones_html = []

    for idx_sec, ((cat, sub), items) in enumerate(grupos.items(), 1):
        sec_id = f"sec-{idx_sec}"
        n_dud = sum(1 for it in items if it["codigo"] in dudosos_map)
        badge_dud = f' <span class="nav-dud">{n_dud}</span>' if n_dud else ""
        nav_items.append(
            f'<a href="#{sec_id}" class="nav-link">{html.escape(cat)} › {html.escape(sub)} '
            f'<span class="nav-cnt">({len(items)})</span>{badge_dud}</a>'
        )

        cards = []
        for it in items:
            cod = it["codigo"]
            d_info = dudosos_map.get(cod)
            es_dud = d_info is not None
            motivos = d_info["motivos"] if es_dud else []
            sug = d_info["sugerencia"] if es_dud else ""

            thumb_path = thumbs_dir / f"{cod}.jpg"
            if thumb_path.exists():
                b64 = base64.b64encode(thumb_path.read_bytes()).decode("ascii")
                img_html = (
                    f'<img src="data:image/jpeg;base64,{b64}" alt="{html.escape(it["nombre"])}" '
                    f'loading="lazy" decoding="async">'
                )
            else:
                img_html = '<div class="sin-foto">Sin foto</div>'

            motivos_html = ""
            if motivos:
                tags = "".join(f'<span class="tag-dud">{html.escape(m)}</span>' for m in motivos)
                sug_html = f'<div class="sug">{html.escape(sug)}</div>' if sug else ""
                motivos_html = f'<div class="motivos">{tags}{sug_html}</div>'

            pres_html = f'<span class="pres">{html.escape(it["presentacion"])}</span>' if it["presentacion"] else ""
            marca_html = (
                f'<span class="marca">{html.escape(it["marca"])}</span>'
                if it["marca"]
                else '<span class="marca vacia">Sin marca</span>'
            )
            desc_html = (
                f'<p class="desc">{html.escape(it["descripcion"][:180])}'
                f'{"…" if len(it["descripcion"]) > 180 else ""}</p>'
                if it["descripcion"]
                else ""
            )

            data_motivos = html.escape(",".join(motivos))
            data_search = html.escape(
                normalizar(f"{cod} {it['nombre']} {it['marca']} {cat} {sub} p{it['pagina']}")
            )
            cls = "card dudoso" if es_dud else "card"

            cards.append(
                f'<article class="{cls}" data-dudoso="{"1" if es_dud else "0"}" '
                f'data-motivos="{data_motivos}" data-q="{data_search}">'
                f'<div class="foto">{img_html}</div>'
                f'<div class="info">'
                f'<div class="meta-top"><span class="cod">{html.escape(cod)}</span>'
                f'<span class="pag">p. {it["pagina"]}</span></div>'
                f'<h3 class="nombre">{html.escape(it["nombre"])}</h3>'
                f'<div class="meta-mid">{marca_html}{pres_html}</div>'
                f'<div class="precio">{html.escape(formatear_cop(it["precio"]))}</div>'
                f'{desc_html}{motivos_html}'
                f'</div></article>'
            )

        secciones_html.append(
            f'<section id="{sec_id}" class="seccion">'
            f'<h2>{html.escape(cat)} <span class="sep">›</span> {html.escape(sub)} '
            f'<span class="sec-cnt">{len(items)} productos</span></h2>'
            f'<div class="grid">{"".join(cards)}</div>'
            f'</section>'
        )

    motivos_opts = "".join(
        f'<option value="{html.escape(m)}">{html.escape(m)}</option>' for m in motivos_unicos
    )

    doc = f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Revisión de migración — Beauty by Stefy ({total} productos)</title>
<style>
  :root {{
    --lila: #E5CBF8;
    --malva: #8C6999;
    --ciruela: #542F60;
    --blanco: #FFFFFF;
    --crema: #FDF4DC;
    --alerta-bg: #FFF3CD;
    --alerta-borde: #D97706;
    --alerta-txt: #7C2D12;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: system-ui, -apple-system, sans-serif;
    background: var(--lila);
    color: var(--ciruela);
    line-height: 1.4;
  }}
  header {{
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--ciruela);
    color: var(--blanco);
    padding: 12px 20px;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 2px 8px rgba(84,47,96,.25);
  }}
  header h1 {{ margin: 0; font-size: 1.15rem; }}
  .stats {{ font-size: .9rem; opacity: .95; }}
  .controles {{
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }}
  .controles input, .controles select, .controles button {{
    font: inherit;
    font-size: .88rem;
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px solid rgba(255,255,255,.35);
  }}
  .controles input, .controles select {{
    background: var(--blanco);
    color: var(--ciruela);
  }}
  .controles button {{
    background: var(--malva);
    color: var(--blanco);
    cursor: pointer;
    font-weight: 600;
  }}
  .controles button.activo {{
    background: var(--crema);
    color: var(--ciruela);
  }}
  .layout {{
    display: grid;
    grid-template-columns: 270px 1fr;
    gap: 16px;
    max-width: 1600px;
    margin: 0 auto;
    padding: 16px;
  }}
  nav {{
    position: sticky;
    top: 72px;
    max-height: calc(100vh - 88px);
    overflow-y: auto;
    background: var(--blanco);
    border-radius: 10px;
    padding: 10px;
    border: 1px solid rgba(140,105,153,.35);
  }}
  .nav-link {{
    display: block;
    padding: 5px 8px;
    font-size: .82rem;
    color: var(--ciruela);
    text-decoration: none;
    border-radius: 5px;
  }}
  .nav-link:hover {{ background: var(--lila); }}
  .nav-cnt {{ color: var(--malva); }}
  .nav-dud {{
    background: var(--alerta-bg);
    color: var(--alerta-txt);
    border: 1px solid var(--alerta-borde);
    border-radius: 999px;
    padding: 0 5px;
    font-size: .74rem;
    font-weight: 700;
  }}
  main {{ min-width: 0; }}
  .seccion {{ margin-bottom: 28px; }}
  .seccion h2 {{
    margin: 0 0 12px;
    padding: 8px 12px;
    background: var(--blanco);
    border-left: 5px solid var(--ciruela);
    border-radius: 6px;
    font-size: 1.05rem;
  }}
  .seccion .sep {{ color: var(--malva); }}
  .sec-cnt {{ font-size: .85rem; color: var(--malva); font-weight: 500; margin-left: 8px; }}
  .grid {{
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 12px;
  }}
  .card {{
    background: var(--blanco);
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid rgba(140,105,153,.35);
    display: flex;
    flex-direction: column;
  }}
  .card.dudoso {{
    border: 2px solid var(--alerta-borde);
    background: #FFFDF7;
  }}
  .foto {{
    background: var(--blanco);
    aspect-ratio: 1 / 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    border-bottom: 1px solid #F1E8F7;
  }}
  .foto img {{
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }}
  .sin-foto {{
    color: var(--alerta-txt);
    font-weight: 700;
    font-size: .9rem;
  }}
  .info {{ padding: 10px 12px; display: flex; flex-direction: column; gap: 5px; flex: 1; }}
  .meta-top {{ display: flex; justify-content: space-between; font-size: .78rem; color: var(--malva); font-weight: 600; }}
  .nombre {{ margin: 0; font-size: .94rem; color: var(--ciruela); }}
  .meta-mid {{ display: flex; gap: 6px; flex-wrap: wrap; font-size: .8rem; }}
  .marca {{ color: var(--malva); font-weight: 600; }}
  .marca.vacia {{ color: var(--alerta-txt); font-style: italic; }}
  .pres {{ background: var(--lila); color: var(--ciruela); padding: 1px 6px; border-radius: 4px; }}
  .precio {{ font-weight: 800; font-size: 1rem; color: var(--ciruela); margin-top: auto; }}
  .desc {{ margin: 2px 0 0; font-size: .76rem; color: #555; }}
  .motivos {{ display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }}
  .tag-dud {{
    background: var(--alerta-bg);
    color: var(--alerta-txt);
    border: 1px solid var(--alerta-borde);
    font-size: .7rem;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
  }}
  .sug {{ width: 100%; font-size: .73rem; color: var(--alerta-txt); margin-top: 2px; }}
  .oculto {{ display: none !important; }}
  @media (max-width: 860px) {{
    .layout {{ grid-template-columns: 1fr; }}
    nav {{ position: static; max-height: 220px; }}
  }}
</style>
</head>
<body>
<header>
  <div>
    <h1>Revisión de migración — Beauty by Stefy</h1>
    <div class="stats" id="resumen">{total} productos · {total_dudosos} marcados para revisar</div>
  </div>
  <div class="controles">
    <input type="search" id="buscador" placeholder="Buscar código, nombre, marca o pág…">
    <button type="button" id="btn-dudosos">Solo dudosos ({total_dudosos})</button>
    <select id="sel-motivo">
      <option value="">Todos los motivos</option>
      {motivos_opts}
    </select>
  </div>
</header>
<div class="layout">
  <nav>{"".join(nav_items)}</nav>
  <main>{"".join(secciones_html)}</main>
</div>
<script>
  const cards = Array.from(document.querySelectorAll('.card'));
  const secciones = Array.from(document.querySelectorAll('.seccion'));
  const buscador = document.getElementById('buscador');
  const btnDud = document.getElementById('btn-dudosos');
  const selMot = document.getElementById('sel-motivo');
  const resumen = document.getElementById('resumen');
  let soloDudosos = false;

  function norm(s) {{
    return (s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').trim();
  }}
  function aplicar() {{
    const q = norm(buscador.value);
    const mot = selMot.value;
    let visibles = 0;
    for (const c of cards) {{
      const okDud = !soloDudosos || c.dataset.dudoso === '1';
      const okMot = !mot || (c.dataset.motivos || '').split(',').includes(mot);
      const okQ = !q || (c.dataset.q || '').includes(q);
      const show = okDud && okMot && okQ;
      c.classList.toggle('oculto', !show);
      if (show) visibles++;
    }}
    for (const s of secciones) {{
      const tiene = s.querySelector('.card:not(.oculto)') !== null;
      s.classList.toggle('oculto', !tiene);
    }}
    resumen.textContent = `Mostrando ${{visibles}} de {total} productos · {total_dudosos} marcados para revisar`;
  }}
  buscador.addEventListener('input', aplicar);
  selMot.addEventListener('change', () => {{
    if (selMot.value) {{ soloDudosos = true; btnDud.classList.add('activo'); }}
    aplicar();
  }});
  btnDud.addEventListener('click', () => {{
    soloDudosos = !soloDudosos;
    btnDud.classList.toggle('activo', soloDudosos);
    if (!soloDudosos) selMot.value = '';
    aplicar();
  }});
</script>
</body>
</html>
"""
    out_html.write_text(doc, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Normaliza extraccion.json a CSVs, plan de fotos y revision.html")
    parser.add_argument("--entrada", default="migracion/salida/extraccion.json")
    parser.add_argument("--prefijos", default="scripts/migracion/prefijos.json")
    parser.add_argument("--marcas", default="scripts/migracion/marcas.json")
    parser.add_argument("--salida", default="migracion/salida")
    parser.add_argument("--solo-revision", action="store_true", help="Regenera dudosos.csv y revision.html verificando fotos en disco")
    args = parser.parse_args()

    t0 = time.time()
    out_dir = Path(args.salida)
    out_dir.mkdir(parents=True, exist_ok=True)
    fotos_dir = out_dir / "fotos"
    thumbs_dir = out_dir / "thumbs"
    fotos_reporte_path = out_dir / "fotos_reporte.json"

    extraccion = json.loads(Path(args.entrada).read_text(encoding="utf-8"))
    prefijos = json.loads(Path(args.prefijos).read_text(encoding="utf-8"))
    reglas_marcas = json.loads(Path(args.marcas).read_text(encoding="utf-8"))["marcas"]
    mapa_casing = construir_mapa_casing_marcas(reglas_marcas)

    pendientes_tachado = set()
    if fotos_reporte_path.exists():
        rep_fotos = json.loads(fotos_reporte_path.read_text(encoding="utf-8"))
        pendientes_tachado = {it["codigo"] for it in rep_fotos.get("conTachadoPendiente", [])}

    # Validar prefijos únicos
    if len(set(prefijos.values())) != len(prefijos):
        raise ValueError("Error: existen prefijos duplicados en prefijos.json")

    # Orden determinista por (pagina, posicion)
    productos_raw = sorted(extraccion["productos"], key=lambda p: (p["pagina"], p["posicion"]))

    contadores = Counter()
    productos_norm = []
    fotos_plan = []
    dudosos_map = OrderedDict()

    categorias_orden = []
    subcategorias_orden = []
    marcas_set = set()

    verificar_fotos = fotos_dir.exists() and any(fotos_dir.glob("*.jpg"))

    for p in productos_raw:
        cat = p["categoria"]
        sub = p["subcategoria"]
        if sub not in prefijos:
            raise ValueError(f"Subcategoría sin prefijo definido: {sub!r} (página {p['pagina']})")

        pref = prefijos[sub]
        contadores[pref] += 1
        codigo = f"{pref}-{contadores[pref]:03d}"

        if cat not in categorias_orden:
            categorias_orden.append(cat)
        if sub not in subcategorias_orden:
            subcategorias_orden.append(sub)

        nombre_crudo = p["nombreCrudo"]
        marca = inferir_marca(nombre_crudo, sub, reglas_marcas)
        if marca:
            marcas_set.add(marca)

        nombre = capitalizar_nombre(nombre_crudo, mapa_casing)
        presentacion = normalizar_presentacion(p.get("presentacionCruda", ""))
        precio = p.get("precio")
        descripcion = limpiar_texto(p.get("descripcion", ""))
        flags = list(p.get("flags", []))

        productos_norm.append({
            "codigo": codigo,
            "nombre": nombre,
            "marca": marca,
            "categoria": cat,
            "subcategoria": sub,
            "presentacion": presentacion,
            "precio": precio,
            "descripcion": descripcion,
            "activo": "SI",
            "destacado": "NO",
            "pagina": p["pagina"],
            "posicion": p["posicion"],
        })

        fotos_plan.append({
            "codigo": codigo,
            "pagina": p["pagina"],
            "fotoRect": p.get("fotoRect"),
            "xobjects": [
                {
                    "indice": xo["indice"],
                    "nombre": xo["nombre"],
                    "rect": xo["rect"],
                    "ctm": xo["ctm"],
                }
                for xo in p.get("xobjects", [])
            ],
            "recorteMitad": p.get("recorteMitad"),
        })

        # Evaluar criterios de dudosos (prompt §4)
        motivos = []
        sugerencias = []

        if precio is None:
            motivos.append("sin_precio")
            if p.get("precioTexto"):
                sugerencias.append(f"En PDF decía: «{p['precioTexto']}»")
        elif precio < 3000 or precio > 500000:
            motivos.append("precio_fuera_rango")
            sugerencias.append(f"Precio leído: {precio} (raw: «{p.get('precioTexto', '')}»)")

        if verificar_fotos:
            if not (fotos_dir / f"{codigo}.jpg").exists():
                motivos.append("sin_foto")
        elif not p.get("xobjects"):
            motivos.append("sin_foto")

        if len(nombre.split()) > 8:
            motivos.append("nombre_largo")

        if not marca:
            motivos.append("marca_vacia")

        if "pagina_descripcion" in flags:
            motivos.append("pagina_descripcion")

        if "bolsos" in flags or sub == "Bolsos":
            motivos.append("bolsos")
            sugerencias.append("Sin nombre descriptivo; precio 50.000 tomado del aviso en p477")

        if "subcategoria_sin_separador" in flags:
            motivos.append("subcategoria_sin_separador")
            sugerencias.append("Aparece entre menú de Accesorios (p457) y separador Espejos y ventiladores (p460)")

        if "multi_precio" in flags:
            motivos.append("multi_precio")
            sugerencias.append("Tiene más de un precio/presentación en el PDF; evaluar dividir en 2 productos")

        if "foto_compartida" in flags:
            motivos.append("foto_compartida")
            sugerencias.append("Dos productos compartían la misma foto en el PDF (recorte mitad izq/der)")

        erratas = detectar_erratas(nombre_crudo)
        if erratas:
            motivos.append("posible_errata")
            sugerencias.extend(erratas)

        if codigo in pendientes_tachado:
            motivos.append("foto_con_tachado")
            sugerencias.append("Foto conserva tachado rojo (X incrustada en la imagen original del PDF; requiere reemplazo manual)")

        if motivos:
            dudosos_map[codigo] = {
                "codigo": codigo,
                "pagina": p["pagina"],
                "categoria": cat,
                "subcategoria": sub,
                "nombre": nombre,
                "marca": marca,
                "precio": "" if precio is None else str(precio),
                "motivos": motivos,
                "sugerencia": "; ".join(sugerencias),
            }

    # Detectar nombres repetidos con misma presentación (nombre + presentacion normalizados)
    grupos_nombre = {}
    for it in productos_norm:
        clave_np = (normalizar(it["nombre"]), normalizar(it["presentacion"]))
        grupos_nombre.setdefault(clave_np, []).append(it)

    for clave_np, items_dup in grupos_nombre.items():
        if len(items_dup) < 2:
            continue
        codigos_dup = [x["codigo"] for x in items_dup]
        for it in items_dup:
            cod = it["codigo"]
            otros = [c for c in codigos_dup if c != cod]
            sug_dup = f"Distinguir de {', '.join(otros)}"
            if cod in dudosos_map:
                if "nombre_repetido" not in dudosos_map[cod]["motivos"]:
                    dudosos_map[cod]["motivos"].append("nombre_repetido")
                prev_sug = dudosos_map[cod]["sugerencia"]
                dudosos_map[cod]["sugerencia"] = f"{prev_sug}; {sug_dup}" if prev_sug else sug_dup
            else:
                dudosos_map[cod] = {
                    "codigo": cod,
                    "pagina": it["pagina"],
                    "categoria": it["categoria"],
                    "subcategoria": it["subcategoria"],
                    "nombre": it["nombre"],
                    "marca": it["marca"],
                    "precio": "" if it["precio"] is None else str(it["precio"]),
                    "motivos": ["nombre_repetido"],
                    "sugerencia": sug_dup,
                }

    # Mantener dudosos_map en el orden determinista de productos_norm
    orden_codigos = [it["codigo"] for it in productos_norm]
    dudosos_map = OrderedDict((c, dudosos_map[c]) for c in orden_codigos if c in dudosos_map)

    # 1. productos.csv (encabezados exactos de docs/PRD.md §6)
    campos_prod = [
        "codigo", "nombre", "marca", "categoria", "subcategoria",
        "presentacion", "precio", "descripcion", "activo", "destacado",
    ]
    with (out_dir / "productos.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=campos_prod)
        w.writeheader()
        for it in productos_norm:
            w.writerow({
                "codigo": it["codigo"],
                "nombre": it["nombre"],
                "marca": it["marca"],
                "categoria": it["categoria"],
                "subcategoria": it["subcategoria"],
                "presentacion": it["presentacion"],
                "precio": "" if it["precio"] is None else str(it["precio"]),
                "descripcion": it["descripcion"],
                "activo": it["activo"],
                "destacado": it["destacado"],
            })

    # 2. listas.csv (marcas, categorías, subcategorías)
    marcas_ordenadas = sorted(marcas_set, key=lambda s: normalizar(s))
    max_len = max(len(marcas_ordenadas), len(categorias_orden), len(subcategorias_orden))
    with (out_dir / "listas.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["marca", "categoria", "subcategoria"])
        for i in range(max_len):
            w.writerow([
                marcas_ordenadas[i] if i < len(marcas_ordenadas) else "",
                categorias_orden[i] if i < len(categorias_orden) else "",
                subcategorias_orden[i] if i < len(subcategorias_orden) else "",
            ])

    # 3. fotos_plan.json
    if not args.solo_revision:
        (out_dir / "fotos_plan.json").write_text(
            json.dumps(fotos_plan, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    # 4. dudosos.csv
    with (out_dir / "dudosos.csv").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["codigo", "pagina", "categoria", "subcategoria", "nombre", "marca", "precio", "motivos", "sugerencia"])
        for d in dudosos_map.values():
            w.writerow([
                d["codigo"], d["pagina"], d["categoria"], d["subcategoria"],
                d["nombre"], d["marca"], d["precio"], ";".join(d["motivos"]), d["sugerencia"],
            ])

    # 5. revision.html
    generar_revision_html(productos_norm, dudosos_map, thumbs_dir, out_dir / "revision.html")

    elapsed = time.time() - t0
    conteo_motivos = Counter(m for d in dudosos_map.values() for m in d["motivos"])
    print(
        f"Normalización completada en {elapsed:.2f}s: "
        f"{len(productos_norm)} productos, {len(marcas_ordenadas)} marcas, "
        f"{len(categorias_orden)} categorías, {len(subcategorias_orden)} subcategorías, "
        f"{len(dudosos_map)} dudosos."
    )
    print("Dudosos por motivo:", dict(conteo_motivos.most_common()))


if __name__ == "__main__":
    main()
