import {
  abrirPlantilla,
  EMU_POR_TWIP,
  inicioParrafo,
  parrafo,
  parrafoCentrado,
  recuadroZona,
  rejillaSinBordes,
  tablaSimple,
  type Fila,
} from './docx-base';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';
import { duracion, totalDias } from './resumen-individual';
import type { ImagenZona } from './zonas';

// Informe individual. Es independiente de los informes general y de grupo (`docx.ts`).

export interface OpcionesIndividual {
  /** Incluir las tablas «Resumen total del periodo» y «Resumen por día». */
  resumen: boolean;
  /** Imágenes de la zona; vacío deja el recuadro para pegarla a mano. */
  zonas: ImagenZona[];
}

type Plantilla = Awaited<ReturnType<typeof abrirPlantilla>>;
const CM = 360_000; // EMU

/**
 * Imágenes de la zona: una ocupa el ancho de la hoja; dos o más van en 2 columnas. El alto máximo depende de si
 * la hoja lleva además las tablas de resumen.
 */
function bloqueZona(p: Plantilla, zonas: ImagenZona[], conResumen: boolean, uniqueId: string) {
  const cols = zonas.length === 1 ? 1 : 2;
  const anchoMax = (Math.floor(14838 / cols) - 160) * EMU_POR_TWIP;
  const altoMax = (cols === 1 ? (conResumen ? 10 : 12.5) : conResumen ? 7.5 : 9) * CM;
  const celdas = zonas.map((z, i) => {
    const k = Math.min(anchoMax / z.ancho, altoMax / z.alto);
    const img = p.imagen(z.img, `zona_${uniqueId}_${i + 1}.jpg`, z.ancho * k, z.alto * k);
    return parrafoCentrado(img, 40) + parrafo(z.titulo, { b: true, sz: 18, jc: 'center', despues: 120 });
  });
  return rejillaSinBordes(celdas, cols);
}

/** Primera hoja: datos del conductor, (opcional) resumen total y por día, e imagen de su zona. */
function bloqueResumen(p: Plantilla, zona: string, device: Dispositivo, dias: ReporteItemDia[], o: OpcionesIndividual) {
  const rotulo = (t: string) => parrafo(t, { b: true, sz: 20, despues: 40 });
  const sep = parrafo('', { sz: 8, despues: 80 });
  const t = totalDias(dias);
  const filasDias: Fila[] = dias.map((d) => ({
    v: [d.date, String(d.viajes), duracion(d.totalMinutes), d.totalKm.toFixed(1), d.avgKmh.toFixed(1)],
  }));
  filasDias.push({ v: ['TOTAL', String(t.viajes), duracion(t.minutos), t.km.toFixed(1), t.media.toFixed(1)], b: true, fondo: 'D9D9D9' });

  let xml =
    rotulo('Datos del conductor') +
    tablaSimple([5000, 2400, 2400, 2400, 2638], ['Nombres y apellidos', 'DNI', 'Celular', 'Base', 'Placa'], [
      { v: [device.name, device.uniqueId, device.phone || 'S/N', zona.toUpperCase(), device.model || 'S/P'] },
    ]) +
    sep;
  if (o.resumen) {
    xml +=
      rotulo('Resumen total del periodo') +
      tablaSimple([2968, 2968, 2968, 2968, 2966], ['Días', 'Viajes', 'Horas totales', 'Km totales', 'Vel. media (km/h)'], [
        { v: [String(dias.length), String(t.viajes), duracion(t.minutos), t.km.toFixed(1), t.media.toFixed(1)], b: true },
      ]) +
      sep +
      rotulo('Resumen por día') +
      tablaSimple([3200, 2200, 3200, 2800, 3438], ['Fecha', 'Viajes', 'Tiempo', 'Km', 'Vel. media (km/h)'], filasDias) +
      sep;
  }
  xml += o.zonas.length
    ? rotulo(o.zonas.length === 1 ? 'Zona asignada' : 'Zonas asignadas') + bloqueZona(p, o.zonas, o.resumen, device.uniqueId)
    : recuadroZona(o.resumen ? 3600 : 7000);
  return xml + parrafo('', { sz: 8 });
}

/** Word del informe individual: resumen en la primera hoja y después los mapas, uno por hoja. `dias` en orden. */
export async function generarDocxIndividual(
  zona: string,
  device: Dispositivo,
  dias: ReporteItemDia[],
  mapas: Buffer[],
  o: OpcionesIndividual,
): Promise<Buffer> {
  if (dias.length === 0) throw new Error('No hay días para el informe');
  const plantilla = await abrirPlantilla(zona, dias[0].dayStr, dias[dias.length - 1].dayStr);
  const head = plantilla.head;
  // El rótulo «Tabla 1» de la plantilla y su tabla se sustituyen por el resumen del conductor
  const ini = inicioParrafo(head, head.indexOf('Tabla 1'));
  const fin = head.indexOf('</w:tbl>', head.indexOf('<w:tbl>')) + '</w:tbl>'.length;
  const cuerpo = head.slice(0, ini) + bloqueResumen(plantilla, zona, device, dias, o) + head.slice(fin);
  return plantilla.cerrar(cuerpo + plantilla.hojasMapas(0, device.uniqueId, dias, mapas, 1).join(''));
}
