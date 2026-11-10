import { config } from './config';
import { calcularViajes, getPuntos, viajeValido, type Punto, type Viaje } from './queries';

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
}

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

/** Viajes válidos del rango agrupados por día peruano (según la hora de inicio). */
async function viajesPorDia(deviceId: number, desde: string, hasta: string) {
  const from = inicioDia(desde);
  const to = inicioDia(hasta) + DAY; // hasta inclusive
  const pts = await getPuntos(deviceId, from, to);
  const porDia = new Map<string, Viaje[]>();
  for (const v of calcularViajes(pts).filter(viajeValido)) {
    const d = diaPeru(v.start);
    (porDia.get(d) ?? porDia.set(d, []).get(d)!).push(v);
  }
  return { pts, porDia };
}

function itemDia(dayStr: string, vs: Viaje[], selected = false): ReporteItemDia {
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

/** Datos de los días pedidos con UNA sola consulta a la BD. */
export async function datosDias(deviceId: number, dias: string[]): Promise<DiaParaMapa[]> {
  const orden = [...dias].sort();
  const { pts, porDia } = await viajesPorDia(deviceId, orden[0], orden[orden.length - 1]);
  return orden.map((d) => {
    const ini = inicioDia(d);
    return {
      item: itemDia(d, porDia.get(d) ?? [], true),
      puntos: pts.filter((p) => p.t >= ini && p.t < ini + DAY),
      viajes: porDia.get(d) ?? [],
    };
  });
}
