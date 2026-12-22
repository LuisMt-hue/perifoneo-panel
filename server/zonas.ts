import { loadImage } from '@napi-rs/canvas';
import { readdir } from 'node:fs/promises';
import { config } from './config';
import registro from './data/sectores.json';

// Imágenes de zona del informe individual. Carpeta (config.zonasDir):
//   <distrito>_sectores-*.jpeg                       vista general del distrito
//   individuales/<distrito>/<distrito>_sector-NN.jpeg un sector
// Sectores de cada persona, en este orden: atributo «sector» del dispositivo (p. ej. "3" o "1, 2"),
// registro del Excel (server/data/sectores.json, por DNI) y, si no hay ninguno, la vista general del distrito de su grupo.

export interface ImagenZona {
  titulo: string;
  img: Buffer;
  ancho: number; // px
  alto: number;
}

type Registro = {
  personas: Record<string, { distrito: string; nombre: string; sectores: number[] }>;
  zonas: Record<string, Record<string, { zona: string; responsable: string; telefono: string }>>;
};

/** Zona (asociación/urbanización) de un sector según el Excel, si figura. */
export const zonaDeSector = (distrito: string, sector: number): string | null =>
  (registro as Registro).zonas[distrito]?.[String(sector)]?.zona ?? null;

/** Distrito y sectores de una persona según el registro del Excel (por DNI). */
export const registroPersona = (uniqueId: string) => (registro as Registro).personas[uniqueId.replace(/^0+/, '')] ?? null;

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const NOMBRE_DISTRITO: Record<string, string> = {
  'alto-de-la-alianza': 'ALTO DE LA ALIANZA',
  'ciudad-nueva': 'CIUDAD NUEVA',
  pocollay: 'POCOLLAY',
  'gregorio-albarracin': 'GREGORIO ALBARRACÍN',
  'tacna-cercado': 'TACNA CERCADO',
};

/** Distrito (nombre de carpeta) a partir del nombre del grupo de Traccar. */
function distritoDeGrupo(grupo: string | null): string | null {
  if (!grupo) return null;
  const s = slug(grupo);
  if (s.includes('gregorio') || s === 'gal') return 'gregorio-albarracin';
  if (s.includes('cercado')) return 'tacna-cercado';
  if (s.includes('pocollay')) return 'pocollay';
  return Object.keys(NOMBRE_DISTRITO).find((d) => s.includes(d)) ?? null;
}

const sectoresDeTexto = (v: unknown) =>
  [...String(v ?? '').matchAll(/\d+/g)].map((m) => Number(m[0])).filter((n) => n > 0 && n < 100);

async function leer(ruta: string, titulo: string): Promise<ImagenZona | null> {
  const f = Bun.file(ruta);
  if (!(await f.exists())) return null;
  const img = Buffer.from(await f.arrayBuffer());
  const { width, height } = await loadImage(img);
  return { titulo, img, ancho: width, alto: height };
}

/**
 * Imágenes de la zona de una persona. Vacío si no se encuentra ninguna: el informe deja entonces el recuadro
 * para pegarla a mano.
 */
export async function imagenesZona(
  device: { uniqueId: string; attributes?: Record<string, unknown> },
  grupo: string | null,
): Promise<ImagenZona[]> {
  const dir = config.zonasDir;
  const reg = registroPersona(device.uniqueId);
  const attrSector = device.attributes?.sector ?? device.attributes?.Sector ?? device.attributes?.SECTOR;
  const distrito = reg?.distrito ?? distritoDeGrupo(grupo);
  if (!distrito) return [];
  const sectores = attrSector != null && sectoresDeTexto(attrSector).length ? sectoresDeTexto(attrSector) : reg?.sectores ?? [];
  const nombre = NOMBRE_DISTRITO[distrito] ?? distrito.toUpperCase();

  const individuales = (
    await Promise.all(
      sectores.map((n) => {
        const nn = String(n).padStart(2, '0');
        const z = zonaDeSector(distrito, n);
        return leer(`${dir}/individuales/${distrito}/${distrito}_sector-${nn}.jpeg`, `${nombre} — Sector ${nn}${z ? `: ${z}` : ''}`);
      }),
    )
  ).filter((x): x is ImagenZona => x !== null);
  if (individuales.length) return individuales;

  // Sin sectores (o sin su imagen): vista general del distrito
  let archivos: string[] = [];
  try {
    archivos = (await readdir(dir)).filter((f) => f.startsWith(`${distrito}`) && /_sectores-.*\.jpe?g$/i.test(f)).sort();
  } catch {
    return [];
  }
  const generales = await Promise.all(
    archivos.map((f) => {
      const parte = f.replace(/\.jpe?g$/i, '').split('_')[0].slice(distrito.length).replace(/^-/, '');
      return leer(`${dir}/${f}`, `${nombre}${parte ? ` (${parte.toUpperCase()})` : ''} — Vista general de sectores`);
    }),
  );
  return generales.filter((x): x is ImagenZona => x !== null);
}
