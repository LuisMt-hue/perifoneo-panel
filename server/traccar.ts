import { config } from './config';
import type { Viaje } from './queries';
import { dispositivosLocalTc, gruposLocal } from './local-api';

export interface TcDevice { id: number; name: string; uniqueId: string; phone?: string; model?: string; groupId?: number }
export interface TcGroup { id: number; name: string; groupId?: number }

/**
 * GET a la API de Traccar con el token del usuario. Traccar solo devuelve lo que ese
 * usuario puede ver, así que sirve también de control de acceso. `null` = no autorizado.
 */
async function tcGet<T>(auth: string | null, path: string, timeoutMs = 8000): Promise<T | null> {
  if (!auth?.startsWith('Bearer ')) return null;
  try {
    const res = await fetch(config.traccarUrl + path, {
      headers: { Authorization: auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) console.warn(`[traccar] GET ${path.split('?')[0]} -> HTTP ${res.status}`);
    return res.ok ? ((await res.json()) as T) : null;
  } catch (e) {
    console.warn(`[traccar] GET ${path.split('?')[0]} falló:`, (e as Error).message);
    return null;
  }
}

export const listarGrupos = (auth: string | null) => (config.modoLocal ? gruposLocal() : tcGet<TcGroup[]>(auth, '/api/groups'));
export const listarDispositivos = (auth: string | null) =>
  config.modoLocal ? dispositivosLocalTc() : tcGet<TcDevice[]>(auth, '/api/devices');

interface TcTrip { startTime: string; endTime: string; distance: number; duration: number; averageSpeed: number; maxSpeed: number }

// Los viajes de Traccar tardan (hasta decenas de segundos con rangos largos): se guardan por dispositivo y rango para que el
// resumen y el informe no los pidan dos veces. Se guarda la promesa: las peticiones simultáneas comparten la misma consulta.
// La caché es válida entre usuarios porque quien llama ya comprobó con su token que puede ver el dispositivo.
const TTL_ABIERTO_MS = 5 * 60_000;   // el rango incluye el momento actual: los datos aún cambian
const TTL_CERRADO_MS = 60 * 60_000;  // el rango ya terminó
const cacheViajes = new Map<string, { hasta: number; p: Promise<Viaje[] | null> }>();

/**
 * Viajes tal como los calcula Traccar (los mismos de «Informes > Viajes»), para que el informe coincida con ellos.
 * `null` si Traccar no responde o el usuario no está autorizado: quien llama usa su cálculo local.
 */
export function viajesTraccar(auth: string | null, deviceId: number, fromMs: number, toMs: number): Promise<Viaje[] | null> {
  if (config.modoLocal) return Promise.resolve(null); // sin Traccar: cálculo local
  const k = `${deviceId}|${fromMs}|${toMs}`;
  const hit = cacheViajes.get(k);
  if (hit && hit.hasta > Date.now()) return hit.p;
  const p = pedirViajes(auth, deviceId, fromMs, toMs);
  cacheViajes.set(k, { hasta: Date.now() + (toMs < Date.now() ? TTL_CERRADO_MS : TTL_ABIERTO_MS), p });
  p.then((v) => { if (!v) cacheViajes.delete(k); }, () => cacheViajes.delete(k)); // un fallo no se guarda
  for (const [key, v] of cacheViajes) if (v.hasta <= Date.now()) cacheViajes.delete(key);
  return p;
}

async function pedirViajes(auth: string | null, deviceId: number, fromMs: number, toMs: number): Promise<Viaje[] | null> {
  const q = new URLSearchParams({ deviceId: String(deviceId), from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() });
  const trips = await tcGet<TcTrip[]>(auth, `/api/reports/trips?${q}`, 120_000); // el informe de Traccar tarda con rangos largos
  if (!trips) {
    console.warn(`[traccar] viajes del dispositivo ${deviceId}: se usa el cálculo local`);
    return null;
  }
  return trips.map((t) => ({
    start: Date.parse(t.startTime),
    end: Date.parse(t.endTime),
    distM: t.distance,
    durMs: t.duration,
    avgKmh: t.averageSpeed * 1.852,
    maxKmh: t.maxSpeed * 1.852,
  }));
}
