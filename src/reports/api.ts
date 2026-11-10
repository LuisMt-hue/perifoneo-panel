import { buildTraccarUrl, getTraccarHeaders, fetchTraccarJson } from '../shared/services/traccarClient';
import type { ReporteItemDia } from './types';

/**
 * Días con actividad (viajes válidos) de un dispositivo en un rango de fechas
 * locales (YYYY-MM-DD, ambas inclusive). Calculado en el backend desde la BD.
 */
export async function obtenerDiasReporte(
  deviceId: number,
  desde: string,
  hasta: string
): Promise<ReporteItemDia[]> {
  const params = new URLSearchParams({ deviceId: String(deviceId), desde, hasta });
  return fetchTraccarJson<ReporteItemDia[]>(buildTraccarUrl(`/api/reportes/dias?${params}`), {
    method: 'GET',
    headers: getTraccarHeaders(),
  });
}

/**
 * Pide al backend el informe .docx ya generado (mapas incluidos) y lo devuelve como Blob.
 */
export async function descargarInformeDocx(deviceId: number, dias: string[]): Promise<{ blob: Blob; filename: string }> {
  const params = new URLSearchParams({ deviceId: String(deviceId), dias: dias.join(',') });
  const res = await fetch(buildTraccarUrl(`/api/reportes/individual?${params}`), {
    headers: getTraccarHeaders(),
  });
  if (!res.ok) {
    const msg = await res.json().then((j) => j?.error).catch(() => null);
    throw new Error(msg || `El servidor respondió ${res.status}`);
  }
  const cd = res.headers.get('Content-Disposition') || '';
  const filename = /filename="([^"]+)"/.exec(cd)?.[1] || 'Informe_Perifoneo.docx';
  return { blob: await res.blob(), filename };
}
