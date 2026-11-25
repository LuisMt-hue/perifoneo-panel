import { createCanvas, loadImage, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { mkdir } from 'node:fs/promises';
import { config } from './config';
import { horaPeruDe } from './util';
import type { Punto, Viaje } from './queries';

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

/** Tile con caché en disco: el mismo mapa se repite entre días y dispositivos. */
async function getTile(z: number, x: number, y: number) {
  const path = `${config.tilesCacheDir}/${z}_${x}_${y}.png`;
  const cached = Bun.file(path);
  try {
    if (await cached.exists()) return await loadImage(Buffer.from(await cached.arrayBuffer()));
    const url = `https://${SUBS[(x + y) % 4]}.basemaps.cartocdn.com/rastertiles/light_all/${z}/${x}/${y}.png${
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

/** Mapa JPEG 1300x800 de un día: mañana azul, tarde naranja, inicio verde y fin rojo. */
export async function renderMapaDia(puntos: Punto[], viajes: Viaje[], fecha: string): Promise<Buffer> {
  const out = createCanvas(W, H);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(0, 0, W, H);
  if (puntos.length === 0) {
    badgeFecha(ctx, fecha);
    return out.toBuffer('image/jpeg', 80);
  }

  // Límites del recorrido. Se recortan 0.2 % de puntos extremos por lado para que un salto GPS aislado
  // no encoja todo el mapa; con pocos puntos equivale a usar todos.
  const rango = (v: number[]): [number, number] => {
    const o = [...v].sort((x, y) => x - y);
    const k = Math.floor(o.length * 0.002);
    return [o[k], o[o.length - 1 - k]];
  };
  let [minLat, maxLat] = rango(puntos.map((p) => p.lat));
  let [minLon, maxLon] = rango(puntos.map((p) => p.lon));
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

  const full: Canvas = createCanvas((xMax - xMin + 1) * TILE, (yMax - yMin + 1) * TILE);
  const f = full.getContext('2d');
  f.fillStyle = '#fafaf8';
  f.fillRect(0, 0, full.width, full.height);

  const jobs: Promise<void>[] = [];
  for (let ty = yMin; ty <= yMax; ty++)
    for (let tx = xMin; tx <= xMax; tx++)
      jobs.push(getTile(zoom, tx, ty).then((img) => { if (img) f.drawImage(img, (tx - xMin) * TILE, (ty - yMin) * TILE); }));
  await Promise.all(jobs);

  const px = (p: Punto): [number, number] => {
    const [xt, yt] = deg2num(p.lat, p.lon, zoom);
    return [(xt - xMin) * TILE, (yt - yMin) * TILE];
  };

  // Trazos y marcadores: el grosor se divide por la escala para que en la imagen final midan lo mismo
  // Cada viaje se une con el anterior mediante una línea recta, así los saltos (pérdida de señal, huecos de
  // 5 min o más) no dejan el recorrido cortado.
  let previo: [number, number] | null = null;
  for (const v of [...viajes].sort((a, b) => a.start - b.start)) {
    const tramo = puntos.filter((p) => p.t >= v.start && p.t <= v.end).map(px);
    if (tramo.length < 2) continue;
    const manana = horaPeruDe(v.start) < 12;
    const linea = previo ? [previo, ...tramo] : tramo;
    trazar(f, linea, manana ? 'rgba(2, 132, 199, 0.4)' : 'rgba(234, 88, 12, 0.4)', 7 / escala);
    trazar(f, linea, manana ? '#0e74e0' : '#f97316', 4 / escala);
    previo = tramo[tramo.length - 1];
  }
  marcador(f, px(puntos[0]), '#10b981', escala);
  marcador(f, px(puntos[puntos.length - 1]), '#ef4444', escala);

  ctx.drawImage(full, vx - xMin * TILE, vy - yMin * TILE, vw, vh, 0, 0, W, H);
  badgeFecha(ctx, fecha);
  return out.toBuffer('image/jpeg', 80);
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

function marcador(c: SKRSContext2D, [x, y]: [number, number], color: string, escala = 1) {
  c.beginPath();
  c.arc(x, y, 7 / escala, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 2 / escala;
  c.strokeStyle = '#fff';
  c.stroke();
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
