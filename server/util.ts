import { config } from './config';
export const horaPeruDe = (ms: number) => new Date(ms + config.tzOffsetHours * 3_600_000).getUTCHours();

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los']);

/** Primer apellido de «Nombres Apellido1 Apellido2» (con solo dos palabras, la segunda). Une «de la Cruz». */
export function primerApellido(nombre: string): string {
  const partes: string[] = [];
  let particula = '';
  for (const x of nombre.trim().split(/\s+/)) {
    if (PARTICULAS.has(x.toLowerCase())) particula += `${x} `;
    else { partes.push(particula + x); particula = ''; }
  }
  return partes[partes.length > 2 ? partes.length - 2 : partes.length - 1] ?? '';
}

/** Orden por apellido y, a igual apellido, por nombre completo (sin distinguir mayúsculas ni tildes). */
export const porApellido = (a: { name: string }, b: { name: string }) => {
  const cmp = (x: string, y: string) => x.localeCompare(y, 'es', { sensitivity: 'base' });
  return cmp(primerApellido(a.name), primerApellido(b.name)) || cmp(a.name, b.name);
};
