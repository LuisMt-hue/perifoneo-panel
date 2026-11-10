import { config } from './config';

export interface TcDevice { id: number; name: string; uniqueId: string; phone?: string; model?: string; groupId?: number }
export interface TcGroup { id: number; name: string; groupId?: number }

/**
 * GET a la API de Traccar con el token del usuario. Traccar solo devuelve lo que ese
 * usuario puede ver, así que sirve también de control de acceso. `null` = no autorizado.
 */
async function tcGet<T>(auth: string | null, path: string): Promise<T | null> {
  if (!auth?.startsWith('Bearer ')) return null;
  try {
    const res = await fetch(config.traccarUrl + path, {
      headers: { Authorization: auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const listarGrupos = (auth: string | null) => tcGet<TcGroup[]>(auth, '/api/groups');
export const listarDispositivos = (auth: string | null) => tcGet<TcDevice[]>(auth, '/api/devices');
