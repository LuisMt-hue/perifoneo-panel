import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from './db';
import { calcularViajes, getPuntos } from './queries';
import type { TcDevice, TcGroup } from './traccar';

/**
 * Modo local: responde desde la base de datos (MySQL de Traccar) los endpoints de la API de
 * Traccar que usa el panel, sin depender de un servidor Traccar ni de inicio de sesión.
 */

const json = (data: unknown, status = 200) => Response.json(data, { status });
const KMH_A_NUDOS = 1 / 1.852;

const USUARIO_LOCAL = {
  id: 1,
  name: 'Local',
  email: 'local@localhost',
  administrator: true,
  readonly: false,
  disabled: false,
  attributes: { modoLocal: true },
};

const parseAttrs = (s: unknown): Record<string, unknown> => {
  if (!s) return {};
  if (typeof s === 'object') return s as Record<string, unknown>;
  try {
    return JSON.parse(String(s));
  } catch {
    return {};
  }
};
// Las fechas llegan como 'YYYY-MM-DD HH:MM:SS' en UTC (dateStrings + timezone Z)
const iso = (s: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z').toISOString() : null);
const toSql = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const ONLINE_MS = 10 * 60_000;

function mapDevice(r: RowDataPacket) {
  const last = iso(r.lastupdate);
  return {
    id: r.id,
    name: r.name,
    uniqueId: r.uniqueid,
    status: last && Date.now() - Date.parse(last) < ONLINE_MS ? 'online' : 'offline',
    disabled: Boolean(r.disabled),
    lastUpdate: last,
    positionId: r.positionid ?? 0,
    groupId: r.groupid ?? 0,
    phone: r.phone ?? '',
    model: r.model ?? '',
    contact: r.contact ?? '',
    category: r.category ?? null,
    attributes: parseAttrs(r.attributes),
  };
}

function mapPosition(r: RowDataPacket) {
  return {
    id: r.id,
    deviceId: r.deviceid,
    protocol: r.protocol,
    serverTime: iso(r.servertime),
    deviceTime: iso(r.devicetime),
    fixTime: iso(r.fixtime),
    outdated: false,
    valid: Boolean(r.valid),
    latitude: r.latitude,
    longitude: r.longitude,
    altitude: r.altitude,
    speed: r.speed,
    course: r.course,
    address: r.address,
    accuracy: r.accuracy,
    network: parseAttrs(r.network),
    geofenceIds: r.geofenceids ? parseAttrs(r.geofenceids) : null,
    attributes: parseAttrs(r.attributes),
  };
}

export async function dispositivosLocal(): Promise<ReturnType<typeof mapDevice>[]> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM tc_devices ORDER BY name');
  return rows.map(mapDevice);
}

export async function gruposLocal(): Promise<TcGroup[]> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM tc_groups ORDER BY name');
  return rows.map((r) => ({ id: r.id, name: r.name, groupId: r.groupid ?? 0, attributes: parseAttrs(r.attributes) }));
}

/** Dispositivos con la forma que esperan los informes (`TcDevice`). */
export async function dispositivosLocalTc(): Promise<TcDevice[]> {
  return (await dispositivosLocal()).map((d) => ({ ...d, groupId: d.groupId || undefined }));
}

async function ultimasPosiciones() {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT p.* FROM tc_devices d JOIN tc_positions p ON p.id = d.positionid',
  );
  return rows.map(mapPosition);
}

/** Lee deviceId (repetible), from y to de un informe. */
function rangoInforme(url: URL) {
  const ids = url.searchParams.getAll('deviceId').map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const from = Date.parse(url.searchParams.get('from') ?? '');
  const to = Date.parse(url.searchParams.get('to') ?? '');
  if (!ids.length || Number.isNaN(from) || Number.isNaN(to) || from > to) return null;
  return { ids, from, to };
}

async function nombres(ids: number[]) {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT id, name FROM tc_devices WHERE id IN (?)', [ids]);
  return new Map(rows.map((r) => [r.id as number, r.name as string]));
}

async function informeRuta(url: URL) {
  const r = rangoInforme(url);
  if (!r) return json({ error: 'Parámetros inválidos' }, 400);
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM tc_positions WHERE deviceid IN (?) AND fixtime >= ? AND fixtime <= ? ORDER BY deviceid, fixtime',
    [r.ids, toSql(r.from), toSql(r.to)],
  );
  return json(rows.map(mapPosition));
}

async function viajesDe(id: number, from: number, to: number) {
  return calcularViajes(await getPuntos(id, from, to + 1));
}

async function informeViajes(url: URL) {
  const r = rangoInforme(url);
  if (!r) return json({ error: 'Parámetros inválidos' }, 400);
  const nom = await nombres(r.ids);
  const out = [];
  for (const id of r.ids) {
    for (const v of await viajesDe(id, r.from, r.to)) {
      out.push({
        deviceId: id,
        deviceName: nom.get(id) ?? '',
        startTime: new Date(v.start).toISOString(),
        endTime: new Date(v.end).toISOString(),
        distance: v.distM,
        duration: v.durMs,
        averageSpeed: v.avgKmh * KMH_A_NUDOS,
        maxSpeed: v.maxKmh * KMH_A_NUDOS,
      });
    }
  }
  return json(out);
}

/** Paradas: los huecos entre viajes consecutivos. */
async function informeParadas(url: URL) {
  const r = rangoInforme(url);
  if (!r) return json({ error: 'Parámetros inválidos' }, 400);
  const nom = await nombres(r.ids);
  const out = [];
  for (const id of r.ids) {
    const vs = await viajesDe(id, r.from, r.to);
    for (let i = 1; i < vs.length; i++) {
      const start = vs[i - 1].end;
      const end = vs[i].start;
      if (end <= start) continue;
      out.push({
        deviceId: id,
        deviceName: nom.get(id) ?? '',
        startTime: new Date(start).toISOString(),
        endTime: new Date(end).toISOString(),
        duration: end - start,
      });
    }
  }
  return json(out);
}

async function informeResumen(url: URL) {
  const r = rangoInforme(url);
  if (!r) return json({ error: 'Parámetros inválidos' }, 400);
  const nom = await nombres(r.ids);
  const out = [];
  for (const id of r.ids) {
    const vs = await viajesDe(id, r.from, r.to);
    const distance = vs.reduce((s, v) => s + v.distM, 0);
    const durMs = vs.reduce((s, v) => s + v.durMs, 0);
    out.push({
      deviceId: id,
      deviceName: nom.get(id) ?? '',
      distance,
      averageSpeed: durMs > 0 ? (distance / 1000 / (durMs / 3_600_000)) * KMH_A_NUDOS : 0,
      maxSpeed: vs.reduce((m, v) => Math.max(m, v.maxKmh), 0) * KMH_A_NUDOS,
      engineHours: durMs,
      startTime: vs.length ? new Date(vs[0].start).toISOString() : null,
      endTime: vs.length ? new Date(vs[vs.length - 1].end).toISOString() : null,
    });
  }
  return json(out);
}

async function guardarDispositivo(id: number, req: Request) {
  const d = (await req.json()) as Record<string, any>;
  await pool.query(
    `UPDATE tc_devices SET name = ?, uniqueid = ?, phone = ?, model = ?, contact = ?, category = ?,
            groupid = ?, disabled = ?, attributes = ? WHERE id = ?`,
    [
      d.name, d.uniqueId, d.phone || null, d.model || null, d.contact || null, d.category || null,
      d.groupId || null, d.disabled ? 1 : 0, JSON.stringify(d.attributes ?? {}), id,
    ],
  );
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM tc_devices WHERE id = ?', [id]);
  return rows[0] ? json(mapDevice(rows[0])) : json({ error: 'No encontrado' }, 404);
}

async function crearDispositivo(req: Request) {
  const d = (await req.json()) as Record<string, any>;
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO tc_devices (name, uniqueid, phone, model, contact, category, groupid, disabled, attributes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      d.name, d.uniqueId, d.phone || null, d.model || null, d.contact || null, d.category || null,
      d.groupId || null, d.disabled ? 1 : 0, JSON.stringify(d.attributes ?? {}),
    ],
  );
  return guardarDispositivo(res.insertId, new Request('http://x', { method: 'PUT', body: JSON.stringify(d) }));
}

/** Atiende /api/* en modo local. */
export async function apiLocal(req: Request, url: URL): Promise<Response> {
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/session') {
    if (m === 'DELETE') return new Response(null, { status: 204 });
    return json(USUARIO_LOCAL);
  }
  if (p === '/api/session/token') return new Response('local', { headers: { 'Content-Type': 'text/plain' } });
  if (p === '/api/server') return json({ id: 1, registration: false, readonly: false, attributes: {} });
  if (p.startsWith('/api/users/')) return m === 'GET' ? json(USUARIO_LOCAL) : json({ error: 'No disponible en modo local' }, 400);

  if (p === '/api/devices' && m === 'GET') {
    const ids = url.searchParams.getAll('id').map(Number);
    const all = await dispositivosLocal();
    return json(ids.length ? all.filter((d) => ids.includes(d.id)) : all);
  }
  if (p === '/api/devices' && m === 'POST') return crearDispositivo(req);
  const dev = p.match(/^\/api\/devices\/(\d+)$/);
  if (dev) {
    const id = Number(dev[1]);
    if (m === 'PUT') return guardarDispositivo(id, req);
    if (m === 'DELETE') {
      await pool.query('DELETE FROM tc_devices WHERE id = ?', [id]);
      return new Response(null, { status: 204 });
    }
    const all = await dispositivosLocal();
    const d = all.find((x) => x.id === id);
    return d ? json(d) : json({ error: 'No encontrado' }, 404);
  }

  if (p === '/api/groups' && m === 'GET') return json(await gruposLocal());
  if (p === '/api/groups' && m === 'POST') {
    const g = (await req.json()) as { name: string };
    const [res] = await pool.query<ResultSetHeader>('INSERT INTO tc_groups (name, attributes) VALUES (?, ?)', [g.name, '{}']);
    return json({ id: res.insertId, name: g.name, groupId: 0, attributes: {} });
  }
  const grp = p.match(/^\/api\/groups\/(\d+)$/);
  if (grp) {
    const id = Number(grp[1]);
    if (m === 'PUT') {
      const g = (await req.json()) as { name: string };
      await pool.query('UPDATE tc_groups SET name = ? WHERE id = ?', [g.name, id]);
      return json({ ...g, id });
    }
    if (m === 'DELETE') {
      await pool.query('UPDATE tc_devices SET groupid = NULL WHERE groupid = ?', [id]);
      await pool.query('DELETE FROM tc_groups WHERE id = ?', [id]);
      return new Response(null, { status: 204 });
    }
  }

  if (p === '/api/geofences') {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM tc_geofences ORDER BY name');
    return json(rows.map((r) => ({ id: r.id, name: r.name, description: r.description, area: r.area, calendarId: r.calendarid ?? 0, attributes: parseAttrs(r.attributes) })));
  }
  if (p === '/api/positions') {
    const ids = url.searchParams.getAll('id').map(Number);
    const all = await ultimasPosiciones();
    return json(ids.length ? all.filter((x) => ids.includes(x.id)) : all);
  }
  if (p === '/api/reports/route') return informeRuta(url);
  if (p === '/api/reports/trips') return informeViajes(url);
  if (p === '/api/reports/stops') return informeParadas(url);
  if (p === '/api/reports/summary') return informeResumen(url);
  if (p === '/api/reports/geofences' || p === '/api/reports/events') return json([]);

  return json({ error: 'No disponible en modo local' }, 404);
}

/** Mensaje inicial del WebSocket (lo mismo que envía Traccar al conectar). */
export async function snapshotSocket(): Promise<string> {
  const [devices, positions] = await Promise.all([dispositivosLocal(), ultimasPosiciones()]);
  return JSON.stringify({ devices, positions });
}
