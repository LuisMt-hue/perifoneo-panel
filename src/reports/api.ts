import { buildTraccarUrl, getTraccarHeaders, fetchTraccarJson } from '../shared/services/traccarClient';
import type { GrupoReporte, ReporteItemDia, ResumenGeneral, ResumenGrupo } from './types';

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

async function descargarDocx(path: string, params: URLSearchParams): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(buildTraccarUrl(`${path}?${params}`), { headers: getTraccarHeaders() });
  if (!res.ok) {
    const msg = await res.json().then((j) => j?.error).catch(() => null);
    throw new Error(msg || `El servidor respondió ${res.status}`);
  }
  const cd = res.headers.get('Content-Disposition') || '';
  const filename = /filename="([^"]+)"/.exec(cd)?.[1] || 'Informe_Perifoneo.docx';
  return { blob: await res.blob(), filename };
}

/** Informe .docx de una persona (mapas incluidos), generado en el backend. */
export function descargarInformeDocx(deviceId: number, dias: string[]) {
  return descargarDocx('/api/reportes/individual', new URLSearchParams({ deviceId: String(deviceId), dias: dias.join(',') }));
}

/** Informe .pdf de una persona (solo mapas), generado en el backend. */
export function descargarInformePdf(deviceId: number, dias: string[]) {
  return descargarDocx(
    '/api/reportes/individual',
    new URLSearchParams({ deviceId: String(deviceId), dias: dias.join(','), formato: 'pdf' }),
  );
}

/** Grupos de Traccar con al menos una persona. */
export async function obtenerGruposReporte(): Promise<GrupoReporte[]> {
  return fetchTraccarJson<GrupoReporte[]>(buildTraccarUrl('/api/reportes/grupos'), {
    method: 'GET',
    headers: getTraccarHeaders(),
  });
}

/** Resumen por persona (días, horas, km) de un grupo en un rango de fechas. */
export async function obtenerResumenGrupo(groupId: number, desde: string, hasta: string): Promise<ResumenGrupo> {
  const params = new URLSearchParams({ groupId: String(groupId), desde, hasta });
  return fetchTraccarJson<ResumenGrupo>(buildTraccarUrl(`/api/reportes/grupo/resumen?${params}`), {
    method: 'GET',
    headers: getTraccarHeaders(),
  });
}

/** Informe .docx del grupo; `excluir` son los ids de dispositivos que no deben aparecer. */
export function descargarInformeGrupo(groupId: number, desde: string, hasta: string, excluir: number[]) {
  const params = new URLSearchParams({ groupId: String(groupId), desde, hasta });
  if (excluir.length) params.set('excluir', excluir.join(','));
  return descargarDocx('/api/reportes/grupo/informe', params);
}

/** Resumen de TODOS los perifoneadores con los criterios de filtrado aplicados (pestaña General). */
export async function obtenerResumenGeneral(desde: string, hasta: string): Promise<ResumenGeneral> {
  const params = new URLSearchParams({ desde, hasta });
  return fetchTraccarJson<ResumenGeneral>(buildTraccarUrl(`/api/reportes/general/resumen?${params}`), {
    method: 'GET',
    headers: getTraccarHeaders(),
  });
}

/** Informe .docx General (todos los perifoneadores, orden aleatorio); `excluir` son ids a omitir. */
export function descargarInformeGeneral(desde: string, hasta: string, excluir: number[]) {
  const params = new URLSearchParams({ desde, hasta });
  if (excluir.length) params.set('excluir', excluir.join(','));
  return descargarDocx('/api/reportes/general/informe', params);
}
