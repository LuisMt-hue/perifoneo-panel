import type { RowDataPacket } from 'mysql2';
import { pool } from './db';
import { config } from './config';

export interface Punto {
  t: number;       // epoch ms (UTC)
  lat: number;
  lon: number;
  speedKmh: number;
  td: number | null; // totalDistance acumulada (m)
  motion: boolean;
}

export interface Dispositivo {
  id: number;
  name: string;
  uniqueId: string;
  phone: string;
  model: string;
  attributes?: Record<string, unknown>;
}

export interface Viaje {
  start: number; // epoch ms
  end: number;
  distM: number;
  durMs: number;
  avgKmh: number;
  maxKmh: number;
}

const toMs = (s: string) => Date.parse(s.replace(' ', 'T') + 'Z');
const toSql = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

export async function getDispositivo(deviceId: number): Promise<Dispositivo | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT id, name, uniqueid, phone, model, attributes FROM tc_devices WHERE id = ?',
    [deviceId],
  );
  const r = rows[0];
  if (!r) return null;
  let attributes: Record<string, unknown> = {};
  try {
    attributes = r.attributes ? JSON.parse(r.attributes) : {};
  } catch {
    // atributos inválidos: se ignoran
  }
  return { id: r.id, name: r.name, uniqueId: r.uniqueid, phone: r.phone ?? '', model: r.model ?? '', attributes };
}

/**
 * Posiciones del rango [fromMs, toMs). Solo las columnas necesarias.
 * Si se indica `maxAccuracyM`, se descartan los puntos menos precisos (accuracy mayor a ese valor, en metros).
 * Con `soloValidos` false también entran las posiciones que Traccar marca `valid = 0` (sin fix), para no perder tramos.
 */
export async function getPuntos(deviceId: number, fromMs: number, toMsExcl: number, maxAccuracyM?: number, soloValidos = true): Promise<Punto[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT fixtime, latitude, longitude, speed,
            JSON_EXTRACT(attributes, '$.totalDistance') AS td,
            JSON_EXTRACT(attributes, '$.motion') AS mo
       FROM tc_positions
      WHERE deviceid = ? AND fixtime >= ? AND fixtime < ? ${soloValidos ? ' AND valid = 1' : ''}${maxAccuracyM != null ? ' AND (accuracy IS NULL OR accuracy <= ?)' : ''}
      ORDER BY fixtime`,
    maxAccuracyM != null
      ? [deviceId, toSql(fromMs), toSql(toMsExcl), maxAccuracyM]
      : [deviceId, toSql(fromMs), toSql(toMsExcl)],
  );
  return rows.map((r) => ({
    t: toMs(r.fixtime),
    lat: r.latitude,
    lon: r.longitude,
    speedKmh: (r.speed || 0) * 1.852,
    td: r.td == null ? null : Number(r.td),
    motion: r.mo === true || r.mo === 'true' || r.mo === 1,
  }));
}

const MIN_PARKING_MS = 5 * 60 * 1000; // igual que Traccar (tripMinimalParkingDuration)
// Algunos equipos reportan speed = 0 y motion = false aunque el odómetro avanza: el tramo se considera
// en movimiento si la velocidad implícita (Δodómetro / Δt) supera este umbral (por encima del ruido del GPS parado).
const MIN_IMPLICIT_KMH = 3;

/**
 * Detecta viajes como Traccar: tramos con `motion` true; un tramo solo se cierra
 * si la detención dura >= 5 min. La distancia sale del odómetro (totalDistance).
 */
export function calcularViajes(pts: Punto[]): Viaje[] {
  const viajes: Viaje[] = [];
  let ini = -1; // índice del primer punto en movimiento del viaje actual
  let ult = -1; // índice del último punto en movimiento visto
  let maxKmh = 0;

  const cerrar = () => {
    if (ini < 0 || ult < 0) return;
    const a = pts[ini];
    const b = pts[ult];
    const durMs = b.t - a.t;
    const distM = a.td != null && b.td != null ? Math.max(0, b.td - a.td) : 0;
    viajes.push({
      start: a.t,
      end: b.t,
      distM,
      durMs,
      avgKmh: durMs > 0 ? distM / 1000 / (durMs / 3_600_000) : 0,
      maxKmh,
    });
    ini = ult = -1;
    maxKmh = 0;
  };

  const dia = (ms: number) => Math.floor((ms + config.tzOffsetHours * 3_600_000) / 86_400_000);

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    // Corta el viaje si hay un hueco de datos largo o si cruza la medianoche peruana
    // (el reporte es por día; Traccar también recortaba por el rango pedido).
    if (ini >= 0 && (p.t - pts[ult].t >= MIN_PARKING_MS || dia(p.t) !== dia(pts[ult].t))) cerrar();
    // Tramo (i-1 → i) en movimiento según el odómetro, aunque el equipo no marque `motion`
    const prev = pts[i - 1];
    const dt = prev ? p.t - prev.t : 0;
    const implicito =
      !p.motion && prev && dt > 0 && dt < MIN_PARKING_MS && p.td != null && prev.td != null &&
      ((p.td - prev.td) / dt) * 3600 >= MIN_IMPLICIT_KMH;
    if (p.motion || implicito) {
      if (ini < 0) ini = implicito ? i - 1 : i;
      ult = i;
      if (p.speedKmh > maxKmh) maxKmh = p.speedKmh;
    } else if (ini >= 0 && p.t - pts[ult].t >= MIN_PARKING_MS) {
      cerrar();
    }
  }
  cerrar();
  return viajes;
}

/** Nombre del grupo de Traccar al que pertenece el dispositivo (o null). */
export async function getNombreGrupo(deviceId: number): Promise<string | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT g.name FROM tc_groups g JOIN tc_devices d ON d.groupid = g.id WHERE d.id = ?',
    [deviceId],
  );
  return rows[0]?.name ?? null;
}

export interface Geocerca {
  nombre: string;
  color: string; // #RRGGBB
  /** Vértices [lat, lon]; en CIRCLE, solo el centro. */
  puntos: [number, number][];
  cerrada: boolean; // POLYGON/CIRCLE sí, LINESTRING (polilínea) no
  radioM?: number;
}

/** Interpreta el WKT de Traccar: POLYGON ((lat lon, ...)), LINESTRING (lat lon, ...) o CIRCLE (lat lon, radio). */
export function parsearArea(area: string): Omit<Geocerca, 'nombre' | 'color'> | null {
  const tipo = area.trim().split(/\s*\(/)[0].toUpperCase();
  const nums = (s: string) => s.split(',').map((par) => par.trim().split(/\s+/).map(Number)).filter((v) => v.length >= 2 && v.every(Number.isFinite));
  const dentro = area.slice(area.indexOf('(')).replace(/[()]/g, '');
  if (tipo === 'CIRCLE') {
    const [c] = nums(dentro);
    return c && c[2] > 0 ? { puntos: [[c[0], c[1]]], cerrada: true, radioM: c[2] } : null;
  }
  const pts = nums(dentro).map((v) => [v[0], v[1]] as [number, number]);
  if (pts.length < 2) return null;
  return { puntos: pts, cerrada: tipo === 'POLYGON' };
}

/**
 * Geocercas (zonas) asignadas a un dispositivo, para marcarlas en sus mapas: las vinculadas en Traccar
 * (tc_device_geofence) y las nombradas en el atributo «geocerca» del dispositivo (p. ej. "E2" o "E2, E3").
 */
export async function getGeocercasDispositivo(device: Dispositivo): Promise<Geocerca[]> {
  const nombres = String(device.attributes?.geocerca ?? device.attributes?.geocercas ?? '')
    .split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT g.id, g.name, g.area, g.attributes FROM tc_geofences g
      WHERE g.id IN (SELECT geofenceid FROM tc_device_geofence WHERE deviceid = ?)
         ${nombres.length ? 'OR g.name IN (?)' : ''}
      ORDER BY g.name`,
    nombres.length ? [device.id, nombres] : [device.id],
  );
  const out: Geocerca[] = [];
  for (const r of rows) {
    const forma = parsearArea(String(r.area ?? ''));
    if (!forma) continue;
    let color = '#2563eb';
    try {
      const c = String(JSON.parse(r.attributes || '{}').color ?? '');
      if (/^#[0-9a-f]{6}/i.test(c)) color = c.slice(0, 7);
    } catch {
      // atributos inválidos: color por defecto
    }
    out.push({ nombre: r.name, color, ...forma });
  }
  return out;
}
