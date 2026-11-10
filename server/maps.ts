import { createCanvas, loadImage, type Canvas, type SKRSContext2D } from '@napi-rs/canvas';
import { mkdir } from 'node:fs/promises';
import { config } from './config';
import { horaPeruDe } from './util';
import type { Punto, Viaje } from './queries';

const TILE = 256;
// 2:1 para llenar las celdas del informe (2 columnas x 2 filas por hoja)
const W = 1280;
const H = 640;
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

/** Mapa JPEG 1280x640 de un día: mañana azul, tarde naranja, inicio verde y fin rojo. */
export async function renderMapaDia(puntos: Punto[], viajes: Viaje[], fecha: string): Promise<Buffer> {
  const out = createCanvas(W, H);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fafaf8';
  ctx.fillRect(0, 0, W, H);
  if (puntos.length === 0) {
    badgeFecha(ctx, fecha);
    return out.toBuffer('image/jpeg', 80);
  }

  let minLat = Math.min(...puntos.map((p) => p.lat));
  let maxLat = Math.max(...puntos.map((p) => p.lat));
  let minLon = Math.min(...puntos.map((p) => p.lon));
  let maxLon = Math.max(...puntos.map((p) => p.lon));
  const mLat = Math.max((maxLat - minLat) * 0.12, 0.005);
  const mLon = Math.max((maxLon - minLon) * 0.12, 0.005);
  minLat -= mLat; maxLat += mLat; minLon -= mLon; maxLon += mLon;

  let zoom = 14;
  for (let z = 16; z >= 10; z--) {
    const [x0, y1] = deg2num(maxLat, minLon, z);
    const [x1, y0] = deg2num(minLat, maxLon, z);
    if (Math.abs(x1 - x0) <= 6 && Math.abs(y1 - y0) <= 6) { zoom = z; break; }
  }
  const [x0, y1] = deg2num(maxLat, minLon, zoom);
  const [x1, y0] = deg2num(minLat, maxLon, zoom);
  const xMin = Math.floor(Math.min(x0, x1)), xMax = Math.floor(Math.max(x0, x1));
  const yMin = Math.floor(Math.min(y0, y1)), yMax = Math.floor(Math.max(y0, y1));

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

  for (const v of viajes) {
    const tramo = puntos.filter((p) => p.t >= v.start && p.t <= v.end).map(px);
    if (tramo.length < 2) continue;
    const manana = horaPeruDe(v.start) < 12;
    trazar(f, tramo, manana ? 'rgba(2, 132, 199, 0.4)' : 'rgba(234, 88, 12, 0.4)', 7);
    trazar(f, tramo, manana ? '#0e74e0' : '#f97316', 4);
  }

  const all = puntos.map(px);
  marcador(f, all[0], '#10b981');
  marcador(f, all[all.length - 1], '#ef4444');

  // Recorte 2:1 centrado en el promedio de los puntos
  const aspect = W / H;
  let sx = 0, sy = 0, sw = full.width, sh = full.height;
  if (full.width / full.height > aspect) {
    sw = Math.round(full.height * aspect);
    const avg = all.reduce((a, p) => a + p[0], 0) / all.length;
    sx = Math.max(0, Math.min(Math.round(avg - sw / 2), full.width - sw));
  } else {
    sh = Math.round(full.width / aspect);
    const avg = all.reduce((a, p) => a + p[1], 0) / all.length;
    sy = Math.max(0, Math.min(Math.round(avg - sh / 2), full.height - sh));
  }
  ctx.drawImage(full, sx, sy, sw, sh, 0, 0, W, H);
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

function marcador(c: SKRSContext2D, [x, y]: [number, number], color: string) {
  c.beginPath();
  c.arc(x, y, 7, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 2;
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
