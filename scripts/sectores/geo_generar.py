#!/usr/bin/env python3
"""python3 scripts/sectores/geo_generar.py [distrito...]  ->  GeoJSON y una foto por sector."""
import io
import json
import math
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from georef import R, ajustar, aplicar, encuadrar, inversa, mercator, pegar, revisar

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
CACHE = RAIZ / '.cache' / 'sectores'
AGENTE = {'User-Agent': 'sector-mapper'}
CAJA = '-18.12,-70.35,-17.94,-70.17'  # sur, oeste, norte, este: toda la ciudad de Tacna
TOTAL = {'alto-de-la-alianza': 5, 'ciudad-nueva': 5, 'gregorio-albarracin': 18, 'pocollay': 10, 'tacna-cercado': 18}
TITULO = {'alto-de-la-alianza': 'DISTRITO ALTO DE LA ALIANZA', 'ciudad-nueva': 'DISTRITO DE CIUDAD NUEVA',
          'gregorio-albarracin': 'DISTRITO GREGORIO ALBARRACÍN', 'pocollay': 'DISTRITO DE POCOLLAY',
          'tacna-cercado': 'TACNA CERCADO'}


def descargar(url, destino, datos=None):
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, datos, AGENTE), timeout=90) as r:
            destino.write_bytes(r.read())
    return destino.read_bytes()


def clave_carto():
    """CARTO_KEY del entorno o de .env (la misma de los reportes)."""
    if os.environ.get('CARTO_KEY'):
        return os.environ['CARTO_KEY']
    env = RAIZ / '.env'
    for linea in env.read_text().splitlines() if env.exists() else []:
        if linea.startswith('CARTO_KEY='):
            return linea.split('=', 1)[1].strip().strip('"\'')
    raise SystemExit('Falta CARTO_KEY en el entorno o en .env')


def calles_osm():
    consulta = f'[out:json][timeout:90];way[highway]({CAJA});out geom;'
    crudo = descargar('https://overpass-api.de/api/interpreter', CACHE / 'tacna_osm.json',
                      urllib.parse.urlencode({'data': consulta}).encode())
    return [(e.get('tags', {}).get('name'), [mercator(p['lon'], p['lat']) for p in e['geometry']])
            for e in json.loads(crudo)['elements']]


def cruce(calles, a, b, cerca=None):
    """Punto medio entre los puntos más cercanos de `a` y `b`. `cerca` [lat, lon] elige entre varios cruces. Si `a` == `b` (un óvalo), devuelve su centro."""
    import numpy as np

    def puntos(nombres):
        out = []
        for nombre, g in calles:
            if nombre in nombres:
                for p, q in zip(g, g[1:]):
                    n = max(1, int(math.dist(p, q) / 3))
                    out += [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n + 1)]
        if not out:
            raise SystemExit(f'No se encontró la calle {nombres}')
        if cerca:
            c = mercator(cerca[1], cerca[0])
            out = [p for p in out if math.dist(p, c) < 300]
            if not out:
                raise SystemExit(f'La calle {nombres} no pasa por {cerca}')
        return np.array(out)

    if a == b:
        return tuple(puntos(a).mean(0))
    A, B = puntos(a), puntos(b)
    d = ((A[:, None, :] - B[None, :, :]) ** 2).sum(2)
    i, j = np.unravel_index(d.argmin(), d.shape)
    if math.sqrt(d[i, j]) > 40:
        raise SystemExit(f'Las calles {a} y {b} no se cruzan')
    return tuple((A[i] + B[j]) / 2)


def mapa_base(minx, miny, maxx, maxy, ancho=1600):
    """Mosaico CARTO (el mismo de los reportes) recortado a la caja. Devuelve (imagen, mundo->píxel)."""
    mundo = 2 * math.pi * R
    z = min(17, math.ceil(math.log2(ancho * mundo / (256 * (maxx - minx)))))
    k = 256 * 2 ** z / mundo
    x0, y0 = (minx + mundo / 2) * k, (mundo / 2 - maxy) * k
    w, h = (maxx - minx) * k, (maxy - miny) * k
    base = Image.new('RGB', (int(w), int(h)), '#fafaf8')
    clave = urllib.parse.quote(clave_carto())
    for tx in range(int(x0 // 256), int((x0 + w) // 256) + 1):
        for ty in range(int(y0 // 256), int((y0 + h) // 256) + 1):
            crudo = descargar(f'https://a.basemaps.cartocdn.com/rastertiles/light_all/{z}/{tx}/{ty}.png?key={clave}',
                              CACHE / f'{z}_{tx}_{ty}.png')
            base.paste(Image.open(io.BytesIO(crudo)).convert('RGB'), (int(tx * 256 - x0), int(ty * 256 - y0)))
    f = ancho / base.width
    base = base.resize((ancho, round(ancho * (maxy - miny) / (maxx - minx))), Image.LANCZOS)
    return base, lambda p: (((p[0] + mundo / 2) * k - x0) * f, ((mundo / 2 - p[1]) * k - y0) * f)


def letra(tam):
    try:
        return ImageFont.truetype('DejaVuSans-Bold.ttf', tam)
    except OSError:
        return ImageFont.load_default(tam)


def foto(base, aplica, sectores, elegidos, titulo, subtitulo=None):
    """`elegidos`: lista de sectores a resaltar."""
    capa = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    for s, g in sectores.items():
        if s not in elegidos:
            p = [aplica(q) for q in g]
            d.line(p + p[:1], fill=(110, 110, 110, 150), width=2)
            c = (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p))
            d.text(c, s, font=letra(22), fill=(100, 100, 100, 220), anchor='mm')
    for elegido in elegidos:
        p = [aplica(q) for q in sectores[elegido]]
        d.polygon(p, fill=(0, 60, 220, 70))
        d.line(p + p[:2], fill=(0, 0, 204, 255), width=6, joint='curve')
        c = (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p))
        d.text(c, elegido, font=letra(44), fill=(0, 0, 120, 255), anchor='mm', stroke_width=4, stroke_fill='white')
    d.rectangle((20, 20, 560, 120), fill='white', outline='black', width=2)
    d.text((290, 52), titulo, font=letra(28), fill='black', anchor='mm')
    d.text((290, 93), subtitulo or ('SECTOR ' if len(elegidos) == 1 else 'SECTORES ') + ', '.join(elegidos), font=letra(34), fill='black', anchor='mm')
    d.text((base.width - 8, base.height - 8), '© OpenStreetMap © CARTO', font=letra(16), fill=(60, 60, 60, 255),
           anchor='rd', stroke_width=3, stroke_fill='white')
    return Image.alpha_composite(base.convert('RGBA'), capa).convert('RGB')


def ubicar(archivo, calles, vias):
    """Un mapa calcado -> {sector: polígono en Mercator}."""
    trazo = json.loads(archivo.read_text())
    conf = json.loads((AQUI / 'control' / archivo.name).read_text())
    # `mundo` [lat, lon] fija a mano un punto que OSM no nombra
    mundo = [mercator(c['mundo'][1], c['mundo'][0]) if 'mundo' in c else cruce(calles, *c['calles'], c.get('cerca'))
             for c in conf['puntos']]
    m, errores = ajustar([c['pixel'] for c in conf['puntos']], mundo)
    escala = math.cos(math.radians(inversa(mundo[0])[1]))  # Mercator -> metros reales
    print(f'  {archivo.stem}: ' + ', '.join(f"{c['nombre']} {e * escala:.0f} m" for c, e in zip(conf['puntos'], errores)))
    return {s: [pegar(aplicar(m, v), vias, 35 / escala) for v in g] for s, g in trazo['sectores'].items()}


def main(distrito):
    archivos = [f for f in sorted((AQUI / 'datos').glob('*.json'))
                if json.loads(f.read_text())['distrito'] == distrito]
    calles = calles_osm()
    vias = [g for _, g in calles]
    partes = [ubicar(f, calles, vias) for f in archivos]
    revisar(distrito, [s for p in partes for s in p], TOTAL[distrito])
    sectores = dict(sorted((s, g) for p in partes for s, g in p.items()))

    geo = {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'distrito': distrito, 'sector': s},
         'geometry': {'type': 'Polygon', 'coordinates': [[[round(a, 6) for a in inversa(p)] for p in g + g[:1]]]}}
        for s, g in sectores.items()]}
    (AQUI / 'geo').mkdir(exist_ok=True)
    (AQUI / 'geo' / f'{distrito}.geojson').write_text(json.dumps(geo))

    todos = [p for g in sectores.values() for p in g]
    base, aplica = mapa_base(*encuadrar(todos, 1600 / 1000, 0.05))
    salida = RAIZ / 'armedreport' / 'sectors' / 'individuales' / distrito
    salida.mkdir(parents=True, exist_ok=True)
    for s in sectores:
        foto(base, aplica, sectores, [s], TITULO[distrito]).save(salida / f'{distrito}_sector-{s}.jpeg', quality=90)
    print(f'{len(sectores)} imágenes y geo/{distrito}.geojson')


if __name__ == '__main__':
    for nombre in sys.argv[1:] or TOTAL:
        main(nombre)
