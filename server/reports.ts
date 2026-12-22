import { config } from './config';
import { viajesTraccar } from './traccar';
import { calcularViajes, getPuntos, type Punto, type Viaje } from './queries';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const OFF = config.tzOffsetHours * HOUR; // -5h

export interface ReporteItemDia {
  date: string;   // DD/MM/AAAA
  dayStr: string; // YYYY-MM-DD
  selected: boolean;
  viajes: number;       // cantidad de viajes del día
  totalHours: number;
  totalMinutes: number;
  totalKm: number;
  avgKmh: number;       // velocidad media = km totales / tiempo total en movimiento
  alerta?: boolean; // solo informe «General»: las horas del día superan el límite de alerta
}

/** Inicio (UTC ms) del día peruano YYYY-MM-DD. */
export const inicioDia = (dayStr: string) => Date.parse(`${dayStr}T00:00:00Z`) - OFF;
/** Fecha peruana YYYY-MM-DD de un instante UTC. */
export const diaPeru = (ms: number) => new Date(ms + OFF).toISOString().slice(0, 10);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Un viaje de Traccar se parte donde el equipo estuvo 2 h o más sin enviar datos (apagado / sin señal). */
const MAX_HUECO_MS = 2 * HOUR;

/**
 * Traccar a veces no cierra un viaje cuando el equipo deja de reportar: un viaje puede durar 74 h con 72 h de
 * huecos. Cada viaje se parte en esos huecos para que el tiempo cuente solo los tramos con datos. Los km se
 * conservan: lo recorrido durante un hueco (odómetro) se suma al tramo que le sigue.
 */
function partirPorHuecos(viajes: Viaje[], pts: Punto[]): Viaje[] {
  const out: Viaje[] = [];
  for (const v of viajes) {
    const dentro = pts.filter((p) => p.t >= v.start && p.t <= v.end);
    if (dentro.length < 2) { out.push(v); continue; }
    const cortes = [0];
    for (let i = 1; i < dentro.length; i++) if (dentro[i].t - dentro[i - 1].t >= MAX_HUECO_MS) cortes.push(i);
    if (cortes.length === 1) { out.push(v); continue; }
    cortes.push(dentro.length);
    let tdPrev = dentro[0].td;
    for (let k = 0; k < cortes.length - 1; k++) {
      const a = dentro[cortes[k]], b = dentro[cortes[k + 1] - 1];
      const distM = tdPrev != null && b.td != null ? Math.max(0, b.td - tdPrev) : k === 0 ? v.distM : 0;
      const durMs = b.t - a.t;
      if (durMs <= 0) continue; // punto suelto tras un hueco: su recorrido pasa al tramo siguiente
      tdPrev = b.td ?? tdPrev;
      out.push({ start: a.t, end: b.t, distM, durMs, avgKmh: durMs > 0 ? distM / 1000 / (durMs / HOUR) : 0, maxKmh: v.maxKmh });
    }
  }
  return out;
}

/**
 * Viajes del rango agrupados por día peruano (según la hora de inicio). Salen de Traccar (igual que
 * «Informes > Viajes»); si no responde, del cálculo local. Los mapas usan TODOS los puntos, también los `valid = 0`.
 */
async function viajesPorDia(deviceId: number, desde: string, hasta: string, auth: string | null = null) {
  const from = inicioDia(desde);
  const to = inicioDia(hasta) + DAY; // hasta inclusive
  // Base de datos y Traccar en paralelo
  const [ptsMapa, deTraccar] = await Promise.all([
    getPuntos(deviceId, from, to, undefined, false),
    auth ? viajesTraccar(auth, deviceId, from, to) : Promise.resolve(null),
  ]);
  const local = calcularViajes(ptsMapa);
  const porDiaMapa = new Map<string, Viaje[]>();
  for (const v of local) {
    const d = diaPeru(v.start);
    (porDiaMapa.get(d) ?? porDiaMapa.set(d, []).get(d)!).push(v);
  }
  const porDia = new Map<string, Viaje[]>();
  for (const v of deTraccar ? partirPorHuecos(deTraccar, ptsMapa) : local) {
    const d = diaPeru(v.start);
    (porDia.get(d) ?? porDia.set(d, []).get(d)!).push(v);
  }
  return { porDia, ptsMapa, porDiaMapa };
}

function itemDia(dayStr: string, vs: Viaje[], selected = false, conAlerta = false): ReporteItemDia {
  const durMs = vs.reduce((a, v) => a + v.durMs, 0);
  const distM = vs.reduce((a, v) => a + v.distM, 0);
  const [y, m, d] = dayStr.split('-');
  return {
    date: `${d}/${m}/${y}`,
    dayStr,
    selected,
    viajes: vs.length,
    totalHours: r1(durMs / HOUR),
    totalMinutes: Math.round(durMs / 60_000),
    totalKm: r1(distM / 1000),
    avgKmh: durMs > 0 ? r1(distM / 1000 / (durMs / HOUR)) : 0,
    ...(conAlerta ? { alerta: durMs / HOUR > config.alertaMaxHorasDia } : {}),
  };
}

export async function diasDisponibles(deviceId: number, desde: string, hasta: string, auth: string | null = null) {
  const { porDia } = await viajesPorDia(deviceId, desde, hasta, auth);
  return [...porDia.keys()].sort().map((d) => itemDia(d, porDia.get(d)!));
}

export interface DiaParaMapa {
  item: ReporteItemDia;
  puntos: Punto[];
  viajes: Viaje[];
}

/** `item` sale de los viajes de las tablas (viajes de Traccar); `puntos`/`viajes` son los del mapa (todos los puntos). */
function armarDia(d: string, v: Awaited<ReturnType<typeof viajesPorDia>>, selected = true, conAlerta = false): DiaParaMapa {
  const ini = inicioDia(d);
  return {
    item: itemDia(d, v.porDia.get(d) ?? [], selected, conAlerta),
    puntos: v.ptsMapa.filter((p) => p.t >= ini && p.t < ini + DAY),
    viajes: v.porDiaMapa.get(d) ?? [],
  };
}

/** Datos de los días pedidos con UNA sola consulta a la BD. */
export async function datosDias(deviceId: number, dias: string[], auth: string | null = null): Promise<DiaParaMapa[]> {
  const orden = [...dias].sort();
  const v = await viajesPorDia(deviceId, orden[0], orden[orden.length - 1], auth);
  return orden.map((d) => armarDia(d, v));
}

export interface ResumenPersona {
  dias: number;   // días con actividad incluidos en el informe
  viajes: number;
  horas: number;
  minutos: number;
  km: number;
  avgKmh: number; // velocidad media = km / tiempo en movimiento
  diasElegidos: string[]; // YYYY-MM-DD
  alertas?: number;       // solo «General»: días que superan el límite de horas
}

/**
 * Informe de grupo / «General»: de cada persona entran TODOS los días con actividad del periodo.
 * Con `general` se calculan además las alertas de días que superan el límite de horas.
 */
export async function datosPersona(deviceId: number, desde: string, hasta: string, general = false, auth: string | null = null) {
  const v = await viajesPorDia(deviceId, desde, hasta, auth);
  const elegidos = [...v.porDia.keys()].sort().map((d) => armarDia(d, v, true, general));
  const minutos = elegidos.reduce((a, d) => a + d.item.totalMinutes, 0);
  const km = r1(elegidos.reduce((a, d) => a + d.item.totalKm, 0));
  const resumen: ResumenPersona = {
    dias: elegidos.length,
    viajes: elegidos.reduce((a, d) => a + d.item.viajes, 0),
    horas: r1(elegidos.reduce((a, d) => a + d.item.totalHours, 0)),
    minutos,
    km,
    avgKmh: minutos > 0 ? r1(km / (minutos / 60)) : 0,
    diasElegidos: elegidos.map((d) => d.item.dayStr),
    ...(general ? { alertas: elegidos.filter((d) => d.item.alerta).length } : {}),
  };
  return { resumen, datos: elegidos };
}

// Resúmenes en memoria (por dispositivo y rango): el mismo cálculo no se repite si el usuario cambia de pestaña o
// de fechas y vuelve, y una petición cancelada por el navegador deja su resultado listo para la siguiente.
// Se guarda la promesa, así que las peticiones simultáneas comparten el mismo cálculo.
const TTL_RESUMEN_MS = 5 * 60_000;       // el rango incluye hoy: los datos aún cambian
const TTL_RESUMEN_CERRADO_MS = 60 * 60_000; // el rango ya terminó: los datos no cambian
const resumenes = new Map<string, { hasta: number; p: Promise<ResumenPersona> }>();

export function resumenPersona(deviceId: number, desde: string, hasta: string, general: boolean, auth: string | null): Promise<ResumenPersona> {
  const k = `${deviceId}|${desde}|${hasta}|${general}`;
  const hit = resumenes.get(k);
  if (hit && hit.hasta > Date.now()) return hit.p;
  const p = datosPersona(deviceId, desde, hasta, general, auth).then((r) => r.resumen);
  const cerrado = hasta < diaPeru(Date.now());
  resumenes.set(k, { hasta: Date.now() + (cerrado ? TTL_RESUMEN_CERRADO_MS : TTL_RESUMEN_MS), p });
  p.catch(() => resumenes.delete(k)); // un fallo no se guarda
  for (const [key, v] of resumenes) if (v.hasta <= Date.now()) resumenes.delete(key);
  return p;
}
