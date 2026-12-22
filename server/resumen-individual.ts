import type { ReporteItemDia } from './reports';

// Totales y formato del informe individual, iguales en el Word y en el PDF.

const r1 = (n: number) => Math.round(n * 10) / 10;

/** «3 h 35 min» a partir de minutos. */
export const duracion = (min: number) => {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return h === 0 ? `${m} min` : m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
};

/** Totales del periodo. La velocidad media es km totales / tiempo total, no el promedio de los días. */
export function totalDias(dias: ReporteItemDia[]) {
  const viajes = dias.reduce((a, d) => a + d.viajes, 0);
  const minutos = dias.reduce((a, d) => a + d.totalMinutes, 0);
  const km = r1(dias.reduce((a, d) => a + d.totalKm, 0));
  return { viajes, minutos, km, media: minutos > 0 ? r1(km / (minutos / 60)) : 0 };
}
