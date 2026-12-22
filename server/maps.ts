import { createCanvas, loadImage, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { mkdir } from 'node:fs/promises';
import { config } from './config';
import type { Geocerca, Punto } from './queries';

const TILE = 256;
// 1.625:1 para llenar las celdas del informe (2 columnas x 2 filas por hoja, sin tablas de texto)
const W = 1300;
const H = 800;
const SUBS = ['a', 'b', 'c', 'd'];

function deg2num(lat: number, lon: number, zoom: number): [number, number] {
  const n = 2 ** zoom;
  const latRad = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n];
}

/** Tile con caché en disco: el mismo mapa se repite entre días y dispositivos. `retina`: tile @2x (512 px). */
async function getTile(z: number, x: number, y: number, retina = false) {
  const sufijo = retina ? '@2x' : '';
  const path = `${config.tilesCacheDir}/${z}_${x}_${y}${sufijo}.png`;
  const cached = Bun.file(path);
  try {
    if (await cached.exists()) return await loadImage(Buffer.from(await cached.arrayBuffer()));
    const url = `https://${SUBS[(x + y) % 4]}.basemaps.cartocdn.com/rastertiles/light_all/${z}/${x}/${y}${sufijo}.png${
      config.cartoKey ? `?key=${config.cartoKey}` : ''
    }`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(config.tilesCacheDir, { recursive: true });
    await Bun.write(path, buf);
    return await loadImage(buf);
  } catch {
    return null;
  }
}

/**
 * Mapa JPEG 1300x800 de un día: cada tramo se colorea por su velocidad (verde, amarillo o rojo),
 * inicio verde y fin rojo. Con `conLeyenda` se dibuja el cuadro con los colores.
 * `nitidez` 2 genera la misma imagen al doble de resolución (2600x1600, tiles @2x): para mapas a hoja completa.
 * `trazo` 'fino': líneas y marcadores más delgados (mapas pequeños, 4 por hoja, del informe General).
 */
export async function renderMapaDia(
  puntos: Punto[],
  fecha: string,
  conLeyenda = false,
  nitidez: 1 | 2 = 1,
  geocercas: Geocerca[] = [],
  trazo: 'normal' | 'fino' = 'normal',
): Promise<Buffer> {
  const out = createCanvas(W * nitidez, H * nitidez);
  const ctx = out.getContext('2d');
  ctx.scale(nitidez, nitidez); // se dibuja en coordenadas de 1300x800
  const fino = trazo === 'fino';
  // Las líneas finas pierden nitidez con la compresión JPEG: más calidad
  const calidad = nitidez > 1 || fino ? 90 : 80;
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(0, 0, W, H);
  if (puntos.length === 0 && geocercas.length === 0) {
    badgeFecha(ctx, fecha);
    return out.toBuffer('image/jpeg', calidad);
  }

  // Límites del recorrido. Se recortan 0.2 % de puntos extremos por lado para que un salto GPS aislado
  // no encoja todo el mapa; con pocos puntos equivale a usar todos.
  const rango = (v: number[]): [number, number] => {
    const o = [...v].sort((x, y) => x - y);
    const k = Math.floor(o.length * 0.002);
    return [o[k], o[o.length - 1 - k]];
  };
  // Las geocercas asignadas entran completas en el cuadro
  const vertices = geocercas.flatMap(verticesGeocerca);
  const lats = vertices.map((v) => v[0]), lons = vertices.map((v) => v[1]);
  // El cuadro se ajusta a la zona donde se concentran los puntos: un viaje largo (p. ej. a otra ciudad)
  // queda fuera de la imagen en lugar de alejar todo el mapa.
  const nucleo = puntosNucleo(puntos);
  let [minLat, maxLat] = nucleo.length ? rango(nucleo.map((p) => p.lat)) : [Infinity, -Infinity];
  let [minLon, maxLon] = nucleo.length ? rango(nucleo.map((p) => p.lon)) : [Infinity, -Infinity];
  minLat = Math.min(minLat, ...lats); maxLat = Math.max(maxLat, ...lats);
  minLon = Math.min(minLon, ...lons); maxLon = Math.max(maxLon, ...lons);
  // Tamaño mínimo (~660 m) para que un recorrido diminuto no se amplíe de más
  const MIN_SPAN = 0.006;
  if (maxLat - minLat < MIN_SPAN) { const c = (maxLat + minLat) / 2; minLat = c - MIN_SPAN / 2; maxLat = c + MIN_SPAN / 2; }
  if (maxLon - minLon < MIN_SPAN) { const c = (maxLon + minLon) / 2; minLon = c - MIN_SPAN / 2; maxLon = c + MIN_SPAN / 2; }

  // Zoom más alto en el que el recorrido (con 8 % de margen por lado) cabe en el cuadro; luego un ajuste
  // de escala para llenarlo. Si sobra más de 1.45x se usa un zoom más y se reduce (más nítido).
  const MARGEN = 1.16;
  const medida = (z: number) => {
    const [xa, ya] = deg2num(maxLat, minLon, z);
    const [xb, yb] = deg2num(minLat, maxLon, z);
    return { bw: Math.abs(xb - xa) * TILE * MARGEN, bh: Math.abs(yb - ya) * TILE * MARGEN };
  };
  let zoom = 10;
  for (let z = 17; z >= 10; z--) {
    const { bw, bh } = medida(z);
    if (bw <= W && bh <= H) { zoom = z; break; }
  }
  let { bw, bh } = medida(zoom);
  let escala = Math.min(W / bw, H / bh);
  if (escala > 1.45 && zoom < 17) {
    zoom++;
    ({ bw, bh } = medida(zoom));
    escala = Math.min(W / bw, H / bh);
  }

  // Ventana visible (en píxeles del mundo a este zoom), centrada en el recorrido
  const [cxt, cyt] = deg2num((minLat + maxLat) / 2, (minLon + maxLon) / 2, zoom);
  const vw = W / escala, vh = H / escala;
  const vx = cxt * TILE - vw / 2, vy = cyt * TILE - vh / 2;
  const xMin = Math.floor(vx / TILE), xMax = Math.floor((vx + vw) / TILE);
  const yMin = Math.floor(vy / TILE), yMax = Math.floor((vy + vh) / TILE);

  // Lienzo de tiles: con nitidez 2 cada tile mide 512 px (r = 2 píxeles del lienzo por píxel del mundo)
  const r = nitidez;
  const TP = TILE * r;
  const full: Canvas = createCanvas((xMax - xMin + 1) * TP, (yMax - yMin + 1) * TP);
  const f = full.getContext('2d');
  f.fillStyle = '#fafaf8';
  f.fillRect(0, 0, full.width, full.height);

  const jobs: Promise<void>[] = [];
  for (let ty = yMin; ty <= yMax; ty++)
    for (let tx = xMin; tx <= xMax; tx++)
      jobs.push(getTile(zoom, tx, ty, r > 1).then((img) => { if (img) f.drawImage(img, (tx - xMin) * TP, (ty - yMin) * TP, TP, TP); }));
  await Promise.all(jobs);

  const px = (p: { lat: number; lon: number }): [number, number] => {
    const [xt, yt] = deg2num(p.lat, p.lon, zoom);
    return [(xt - xMin) * TP, (yt - yMin) * TP];
  };
  const e = escala / r; // píxeles de salida (en 1300x800) por píxel del lienzo

  // Geocercas debajo del recorrido: relleno translúcido, borde con su color (oscurecido) y su nombre
  for (const g of geocercas) dibujarGeocerca(f, g, px, e);

  // Trazos y marcadores: el grosor se divide por la escala para que en la imagen final midan lo mismo.
  // Se dibujan TODOS los puntos del día en orden (sin depender de la detección de viajes, que puede dejar
  // fuera equipos que reportan speed/motion en 0). Cada tramo (punto anterior → punto) lleva el color de su velocidad.
  const ordenados = [...puntos].sort((a, b) => a.t - b.t);
  const tramos = ordenados.slice(1).map((p, i) => ({ a: px(ordenados[i]), b: px(p), kmh: velocidadTramo(ordenados[i], p) }));
  // Primero los halos (para que se vean sobre el mapa) y luego las líneas, de más lenta a más rápida
  // para que los tramos rápidos no queden tapados por los puntos parados.
  const [halo, linea] = fino ? [3.6, 2] : [8, 4.5];
  for (const t of tramos) trazar(f, [t.a, t.b], 'rgba(255, 255, 255, 0.9)', halo / e);
  for (const t of [...tramos].sort((x, y) => x.kmh - y.kmh)) trazar(f, [t.a, t.b], colorVelocidad(t.kmh), linea / e);
  if (ordenados.length) {
    const tam = fino ? 0.7 : 1;
    marcador(f, px(ordenados[0]), '#10b981', e, '#fff', tam);
    marcador(f, px(ordenados[ordenados.length - 1]), '#ffffff', e, '#111827', tam);
  }
  // Borde de la zona otra vez por encima, para que no quede tapado en días con mucho recorrido
  for (const g of geocercas) bordeGeocerca(f, g, px, e);

  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(full, (vx - xMin * TILE) * r, (vy - yMin * TILE) * r, vw * r, vh * r, 0, 0, W, H);
  badgeFecha(ctx, fecha);
  if (conLeyenda) leyendaVelocidad(ctx, geocercas);
  return out.toBuffer('image/jpeg', calidad);
}

const M_POR_GRADO = 111_320;

const CELDA_GRADOS = 0.01; // ~1.1 km
const RADIO_NUCLEO_M = 12_000; // cubre de sobra la ciudad de Tacna desde cualquier punto de ella

/**
 * Puntos de la zona donde se concentra el día: se busca la celda (~1 km) con más puntos y se toman los que
 * están a menos de 12 km de ella. Así un viaje a otra ciudad no aleja el mapa; si todo el día fue en la
 * ciudad, se devuelven todos los puntos.
 */
function puntosNucleo(puntos: Punto[]): Punto[] {
  if (puntos.length < 3) return puntos;
  const celdas = new Map<string, { n: number; lat: number; lon: number }>();
  for (const p of puntos) {
    const k = `${Math.floor(p.lat / CELDA_GRADOS)}|${Math.floor(p.lon / CELDA_GRADOS)}`;
    const c = celdas.get(k) ?? { n: 0, lat: 0, lon: 0 };
    c.n++; c.lat += p.lat; c.lon += p.lon;
    celdas.set(k, c);
  }
  let mejor = { n: 0, lat: 0, lon: 0 };
  for (const c of celdas.values()) if (c.n > mejor.n) mejor = c;
  const centro = { lat: mejor.lat / mejor.n, lon: mejor.lon / mejor.n } as Punto;
  return puntos.filter((p) => distanciaM(centro, p) <= RADIO_NUCLEO_M);
}
// Zona asignada: siempre en azul, para distinguirla de los colores de velocidad del recorrido
const AZUL_ZONA = '#1d4ed8';
const AZUL_ZONA_RELLENO = '#3b82f6';

/** Vértices [lat, lon] de una geocerca; el círculo se aproxima con 48 lados. */
function verticesGeocerca(g: Geocerca): [number, number][] {
  if (g.radioM == null) return g.puntos;
  const [lat, lon] = g.puntos[0];
  const dLat = g.radioM / M_POR_GRADO;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    return [lat + dLat * Math.sin(a), lon + dLon * Math.cos(a)] as [number, number];
  });
}

type Proyeccion = (p: { lat: number; lon: number }) => [number, number];

function dibujarGeocerca(c: SKRSContext2D, g: Geocerca, px: Proyeccion, e: number) {
  const pts = verticesGeocerca(g).map(([lat, lon]) => px({ lat, lon }));
  const borde = AZUL_ZONA;
  c.save();
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (g.cerrada) {
    c.closePath();
    c.globalAlpha = 0.15;
    c.fillStyle = AZUL_ZONA_RELLENO;
    c.fill();
    c.globalAlpha = 1;
  }
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.setLineDash([14 / e, 8 / e]);
  c.lineWidth = 4 / e;
  c.strokeStyle = borde;
  c.stroke();
  c.restore();
}

function bordeGeocerca(c: SKRSContext2D, g: Geocerca, px: Proyeccion, e: number) {
  const pts = verticesGeocerca(g).map(([lat, lon]) => px({ lat, lon }));
  if (g.cerrada) pts.push(pts[0]);
  trazar(c, pts, 'rgba(255,255,255,0.9)', 7 / e);
  c.save();
  c.setLineDash([16 / e, 9 / e]);
  trazar(c, pts, AZUL_ZONA, 4 / e);
  c.restore();
}

function trazar(c: SKRSContext2D, pts: [number, number][], color: string, w: number) {
  c.beginPath();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

function marcador(c: SKRSContext2D, [x, y]: [number, number], color: string, escala = 1, borde = '#fff', tam = 1) {
  c.beginPath();
  c.arc(x, y, (8 * tam) / escala, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.lineWidth = (3 * tam) / escala;
  c.strokeStyle = borde;
  c.stroke();
}

// --- Color por velocidad: verde 0–20, amarillo 20–30, rojo 30–40 (o más)
const RANGOS = [
  { hasta: 20, color: '#16a34a', texto: '0–20' },
  { hasta: 30, color: '#eab308', texto: '20–30' },
  { hasta: Infinity, color: '#dc2626', texto: '30–40' },
];

const colorVelocidad = (kmh: number) => RANGOS.find((r) => kmh < r.hasta)!.color;

const MAX_HUECO_VEL_MS = 5 * 60 * 1000; // con huecos así de largos la velocidad implícita no es fiable

function distanciaM(a: Punto, b: Punto): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Velocidad (km/h) del tramo a → b: la mayor entre la reportada por el equipo y la implícita (distancia / tiempo).
 * Hay equipos que reportan speed = 0 mientras se mueven; la implícita solo se calcula con huecos menores a 5 min.
 */
function velocidadTramo(a: Punto, b: Punto): number {
  const dt = b.t - a.t;
  const implicita = dt > 0 && dt < MAX_HUECO_VEL_MS ? (distanciaM(a, b) / (dt / 1000)) * 3.6 : 0;
  return Math.max(b.speedKmh, implicita);
}

/** Cuadro pequeño con los tres colores de velocidad (esquina inferior izquierda). */
function leyendaVelocidad(c: SKRSContext2D, geocercas: Geocerca[] = []) {
  const extra = geocercas.length ? 30 : 0;
  const x = 18, w = 270, h = 74 + extra, y = H - 18 - h;
  const bx = x + 16, tramo = (w - 32) / RANGOS.length, by = y + 12, bh = 16;
  c.save();
  c.fillStyle = 'rgba(255,255,255,0.94)';
  c.beginPath();
  c.roundRect(x, y, w, h, 8);
  c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'top';
  RANGOS.forEach((r, i) => {
    c.fillStyle = r.color;
    c.fillRect(bx + tramo * i, by, tramo, bh);
    c.fillStyle = '#0f172a';
    c.font = 'bold 15px sans-serif';
    c.fillText(r.texto, bx + tramo * (i + 0.5), by + bh + 5);
  });
  c.font = '12px sans-serif';
  c.fillText('Velocidad (km/h)', x + w / 2, by + bh + 25);
  if (geocercas.length) {
    const ly = by + bh + 48;
    c.setLineDash([7, 4]);
    c.lineWidth = 2.5;
    c.strokeStyle = AZUL_ZONA;
    c.fillStyle = AZUL_ZONA_RELLENO + '44';
    c.fillRect(bx, ly, 28, 16);
    c.strokeRect(bx, ly, 28, 16);
    c.setLineDash([]);
    c.fillStyle = '#0f172a';
    c.textAlign = 'left';
    c.font = 'bold 14px sans-serif';
    c.fillText(`Zona asignada: ${geocercas.map((g) => g.nombre).join(', ')}`, bx + 38, ly + 1);
  }
  c.restore();
}

function badgeFecha(c: SKRSContext2D, fecha: string) {
  c.save();
  c.font = 'bold 36px "Times New Roman", Times, serif';
  const w = c.measureText(fecha).width + 28;
  c.fillStyle = 'rgba(255,255,255,0.94)';
  c.beginPath();
  c.roundRect(18, 18, w, 52, 8);
  c.fill();
  c.fillStyle = '#0f172a';
  c.textBaseline = 'middle';
  c.fillText(fecha, 32, 45);
  c.restore();
}
