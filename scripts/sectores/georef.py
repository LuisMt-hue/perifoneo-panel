"""Paso de píxeles del mapa dibujado a coordenadas reales (Web Mercator)."""
import math

import numpy as np

R = 6378137.0


def mercator(lon, lat):
    return (R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def inversa(p):
    return (math.degrees(p[0] / R), math.degrees(2 * math.atan(math.exp(p[1] / R)) - math.pi / 2))


def ajustar(pixeles, mundo):
    """Transformación afín por mínimos cuadrados. Devuelve (matriz, error de cada punto)."""
    if len(pixeles) < 3:
        raise ValueError('Se necesitan al menos 3 puntos de control')
    p = np.array([(x, y, 1) for x, y in pixeles], float)
    w = np.array(mundo, float)
    m = np.linalg.lstsq(p, w, rcond=None)[0]
    return m, np.linalg.norm(p @ m - w, axis=1).tolist()


def aplicar(m, px):
    x, y = np.array((px[0], px[1], 1.0)) @ m
    return (float(x), float(y))


def pegar(punto, calles, maximo):
    """Punto más cercano sobre las calles si está a menos de `maximo`; si no, el mismo punto."""
    mejor, dist = punto, maximo
    for calle in calles:
        for (ax, ay), (bx, by) in zip(calle, calle[1:]):
            dx, dy = bx - ax, by - ay
            largo = dx * dx + dy * dy
            t = 0 if not largo else max(0, min(1, ((punto[0] - ax) * dx + (punto[1] - ay) * dy) / largo))
            q = (ax + t * dx, ay + t * dy)
            d = math.dist(punto, q)
            if d <= dist:
                mejor, dist = q, d
    return mejor


def encuadrar(puntos, razon, margen):
    """Caja (minx, miny, maxx, maxy) con proporción ancho/alto = `razon` que contiene los puntos con margen."""
    xs, ys = [p[0] for p in puntos], [p[1] for p in puntos]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    w, h = w * (1 + 2 * margen), h * (1 + 2 * margen)
    w, h = max(w, h * razon), max(h, w / razon)
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)


def revisar(distrito, sectores, total):
    """Lanza ValueError si hay sectores repetidos o falta alguno de 01..total."""
    if len(sectores) != len(set(sectores)):
        raise ValueError(f'{distrito}: sector repetido')
    esperados = {f'{i:02d}' for i in range(1, total + 1)}
    if set(sectores) != esperados:
        raise ValueError(f'{distrito}: falta {sorted(esperados - set(sectores))}, sobra {sorted(set(sectores) - esperados)}')
