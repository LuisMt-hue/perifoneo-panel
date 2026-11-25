import { config } from './config';
import { calcularViajes, clasificarViaje, getPuntos, type MotivoExclusion, type Punto, type Viaje } from './queries';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const OFF = config.tzOffsetHours * HOUR; // -5h

export interface Turno { interval: string; hours: number; km: number; active: boolean }
export interface ReporteItemDia {
  date: string;   // DD/MM/AAAA
  dayStr: string; // YYYY-MM-DD
  selected: boolean;
  manana: Turno;
  tarde: Turno;
  totalHours: number;
  totalKm: number;
  alerta?: boolean; // solo informe «General»: las horas del día superan el límite de alerta
}

/** Viajes que el informe «General» no contó, con el motivo. */
export interface Excluidos {
  viajes: number;
  km: number;
  horas: number;
  motivos: Partial<Record<MotivoExclusion, number>>;
}
const sinExcluidos = (): Excluidos => ({ viajes: 0, km: 0, horas: 0, motivos: {} });

/** Inicio (UTC ms) del día peruano YYYY-MM-DD. */
export const inicioDia = (dayStr: string) => Date.parse(`${dayStr}T00:00:00Z`) - OFF;
/** Fecha peruana YYYY-MM-DD de un instante UTC. */
export const diaPeru = (ms: number) => new Date(ms + OFF).toISOString().slice(0, 10);
const horaPeru = (ms: number) => new Date(ms + OFF).getUTCHours();
const hhmm = (ms: number) => {
  const d = new Date(ms + OFF);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

function turno(vs: Viaje[]): Turno {
  if (vs.length === 0) return { interval: 'Sin actividad', hours: 0, km: 0, active: false };
  const min = Math.min(...vs.map((v) => v.start));
  const max = Math.max(...vs.map((v) => v.end));
  return {
    interval: `${hhmm(min)}–${hhmm(max)}`,
    hours: r1(vs.reduce((a, v) => a + v.durMs, 0) / HOUR),
    km: r1(vs.reduce((a, v) => a + v.distM, 0) / 1000),
    active: true,
  };
}

/**
 * Viajes del rango agrupados por día peruano (según la hora de inicio).
 * Con `filtrar` (solo informe «General») se aplican los criterios anti-engaño: los viajes
 * descartados se acumulan en `excluidos` en vez de entrar a `porDia`.
 */
async function viajesPorDia(deviceId: number, desde: string, hasta: string, filtrar = false) {
  const from = inicioDia(desde);
  const to = inicioDia(hasta) + DAY; // hasta inclusive
  // Mapas: siempre con TODOS los puntos (también los `valid = 0`) y viajes; no se filtran
  const ptsMapa = await getPuntos(deviceId, from, to, undefined, false);
  const porDiaMapa = new Map<string, Viaje[]>();
  for (const v of calcularViajes(ptsMapa)) {
    const d = diaPeru(v.start);
    (porDiaMapa.get(d) ?? porDiaMapa.set(d, []).get(d)!).push(v);
  }
  // Tablas: con los criterios (y solo posiciones válidas) si `filtrar`; sin filtrar es idéntico a los datos del mapa
  const pts = filtrar ? await getPuntos(deviceId, from, to, config.filtros.maxAccuracyM) : ptsMapa;
  const porDia = new Map<string, Viaje[]>();
  const excluidos = sinExcluidos();
  for (const v of calcularViajes(pts)) {
    const motivo = filtrar ? clasificarViaje(v) : null;
    if (motivo) {
      excluidos.viajes++;
      excluidos.km += v.distM / 1000;
      excluidos.horas += v.durMs / HOUR;
      excluidos.motivos[motivo] = (excluidos.motivos[motivo] ?? 0) + 1;
      continue;
    }
    const d = diaPeru(v.start);
    (porDia.get(d) ?? porDia.set(d, []).get(d)!).push(v);
  }
  excluidos.km = r1(excluidos.km);
  excluidos.horas = r1(excluidos.horas);
  return { pts, porDia, excluidos, ptsMapa, porDiaMapa };
}

function itemDia(dayStr: string, vs: Viaje[], selected = false, conAlerta = false): ReporteItemDia {
  const manana = turno(vs.filter((v) => horaPeru(v.start) < 12));
  const tarde = turno(vs.filter((v) => horaPeru(v.start) >= 12));
  const [y, m, d] = dayStr.split('-');
  return {
    date: `${d}/${m}/${y}`,
    dayStr,
    selected,
    manana,
    tarde,
    totalHours: r1(manana.hours + tarde.hours),
    totalKm: r1(manana.km + tarde.km),
    ...(conAlerta ? { alerta: manana.hours + tarde.hours > config.alertaMaxHorasDia } : {}),
  };
}

export async function diasDisponibles(deviceId: number, desde: string, hasta: string) {
  const { porDia } = await viajesPorDia(deviceId, desde, hasta);
  return [...porDia.keys()].sort().map((d) => itemDia(d, porDia.get(d)!));
}

export interface DiaParaMapa {
  item: ReporteItemDia;
  puntos: Punto[];
  viajes: Viaje[];
}

/** `item` sale de los viajes de las tablas (filtrados); `puntos`/`viajes` son los del mapa (sin filtrar). */
function armarDia(d: string, v: Awaited<ReturnType<typeof viajesPorDia>>, selected = true, conAlerta = false): DiaParaMapa {
  const ini = inicioDia(d);
  return {
    item: itemDia(d, v.porDia.get(d) ?? [], selected, conAlerta),
    puntos: v.ptsMapa.filter((p) => p.t >= ini && p.t < ini + DAY),
    viajes: v.porDiaMapa.get(d) ?? [],
  };
}

/** Datos de los días pedidos con UNA sola consulta a la BD. */
export async function datosDias(deviceId: number, dias: string[]): Promise<DiaParaMapa[]> {
  const orden = [...dias].sort();
  const v = await viajesPorDia(deviceId, orden[0], orden[orden.length - 1]);
  return orden.map((d) => armarDia(d, v));
}

export interface ResumenPersona {
  dias: number;   // días con actividad incluidos en el informe
  horas: number;
  km: number;
  diasElegidos: string[]; // YYYY-MM-DD
  alertas?: number;       // solo «General»: días que superan el límite de horas
  excluidos?: Excluidos;  // solo «General»: viajes descartados por los criterios
}

/**
 * Informe de grupo: de cada persona entran TODOS los días con actividad del periodo.
 * Con `filtrar` (informe «General») se aplican los criterios anti-engaño y se calculan alertas/excluidos.
 */
export async function datosPersona(deviceId: number, desde: string, hasta: string, filtrar = false) {
  const v = await viajesPorDia(deviceId, desde, hasta, filtrar);
  const { excluidos } = v;
  const elegidos = [...v.porDia.keys()].sort().map((d) => armarDia(d, v, true, filtrar));
  const resumen: ResumenPersona = {
    dias: elegidos.length,
    horas: r1(elegidos.reduce((a, d) => a + d.item.totalHours, 0)),
    km: r1(elegidos.reduce((a, d) => a + d.item.totalKm, 0)),
    diasElegidos: elegidos.map((d) => d.item.dayStr),
    ...(filtrar ? { alertas: elegidos.filter((d) => d.item.alerta).length, excluidos } : {}),
  };
  return { resumen, datos: elegidos };
}
