import { config } from './config';

const cache = new Map<string, number>(); // "token|deviceId" -> expira (ms)
const TTL = 60_000;

/**
 * Valida el token del usuario contra Traccar y, de paso, que tenga permiso sobre
 * el dispositivo (Traccar solo devuelve los dispositivos que el usuario puede ver).
 */
export async function puedeVerDispositivo(authHeader: string | null, deviceId: number): Promise<boolean> {
  if (config.modoLocal) return true;
  if (!authHeader?.startsWith('Bearer ')) return false;
  const key = `${authHeader}|${deviceId}`;
  if ((cache.get(key) ?? 0) > Date.now()) return true;
  try {
    const res = await fetch(`${config.traccarUrl}/api/devices?id=${deviceId}`, {
      headers: { Authorization: authHeader, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const list = (await res.json()) as unknown[];
    if (list.length === 0) return false;
    cache.set(key, Date.now() + TTL);
    return true;
  } catch {
    return false;
  }
}
