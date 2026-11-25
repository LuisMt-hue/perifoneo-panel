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
    'SELECT id, name, uniqueid, phone, model FROM tc_devices WHERE id = ?',
    [deviceId],
  );
  const r = rows[0];
  if (!r) return null;
  return { id: r.id, name: r.name, uniqueId: r.uniqueid, phone: r.phone ?? '', model: r.model ?? '' };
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
    if (p.motion) {
      if (ini < 0) ini = i;
      ult = i;
      if (p.speedKmh > maxKmh) maxKmh = p.speedKmh;
    } else if (ini >= 0 && p.t - pts[ult].t >= MIN_PARKING_MS) {
      cerrar();
    }
  }
  cerrar();
  return viajes;
}

/** Motivos por los que el informe «General» excluye un viaje. */
export type MotivoExclusion = 'distancia' | 'duracion' | 'lento' | 'rapido';

/**
 * Criterios anti-engaño del informe «General» (umbrales en `config.filtros`).
 * Devuelve el motivo de exclusión, o `null` si el viaje es válido. «Velocidad media» = km del viaje / duración.
 */
export function clasificarViaje(v: Viaje): MotivoExclusion | null {
  const f = config.filtros;
  if (v.distM / 1000 < f.minKm) return 'distancia';
  if (v.durMs / 60000 < f.minMin) return 'duracion';
  if (v.avgKmh < f.minKmh) return 'lento';
  if (v.avgKmh > f.maxKmh) return 'rapido';
  return null;
}

/** Nombre del grupo de Traccar al que pertenece el dispositivo (o null). */
export async function getNombreGrupo(deviceId: number): Promise<string | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT g.name FROM tc_groups g JOIN tc_devices d ON d.groupid = g.id WHERE d.id = ?',
    [deviceId],
  );
  return rows[0]?.name ?? null;
}
