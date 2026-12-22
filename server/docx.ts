import { config } from './config';
import { abrirPlantilla, fechaLarga, inicioParrafo, parrafo, recuadroZona, tablaSimple, type Fila } from './docx-base';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';

// Informes «General» y de grupo. El informe individual está aparte, en `docx-individual.ts`.

/** Una persona del informe: sus días (máx. 6) y un mapa por día, en el mismo orden. */
export interface PersonaInforme {
  device: Dispositivo;
  dias: ReporteItemDia[];
  mapas: Buffer[];
  zona?: string;          // informe «General»: grupo de la persona
}

/** Tabla resumen de todos: solo los datos de cada persona (mínimo 6 filas) y la columna de firma. */
function tablaResumen(personas: PersonaInforme[], zona: string) {
  const filas: Fila[] = Array.from({ length: Math.max(personas.length, 6) }, (_, i) => {
    const p = personas[i];
    if (!p) return { v: [String(i + 1), '', '', '', '', '', ''] }; // filas vacías para firmar
    return {
      v: [String(i + 1), p.device.name, p.device.uniqueId, p.device.phone || 'S/N', (p.zona ?? zona).toUpperCase(), p.device.model || 'S/P', ''],
    };
  });
  return tablaSimple([600, 4600, 1700, 1700, 2400, 1300, 2538], ['N', 'Nombres y apellidos', 'DNI', 'Celular', 'Base', 'Placa', 'Firma'], filas);
}

/** Primera hoja de cada persona (general y grupo): sus datos y espacio para la imagen de su zona. */
function hojaPersona(p: PersonaInforme, zona: string, desde: string, hasta: string) {
  return (
    parrafo(`DETALLE DE RECORRIDOS: ${zona}`, { b: true, sz: 24, jc: 'center', despues: 120 }) +
    parrafo(`Perifoneador: ${p.device.name}`, { b: true }) +
    parrafo(
      `DNI / ID: ${p.device.uniqueId}     Teléfono: ${p.device.phone || 'S/N'}     Placa: ${p.device.model || 'S/P'}     Periodo: ${fechaLarga(desde)} al ${fechaLarga(hasta)}`,
      { despues: 120 },
    ) +
    recuadroZona(7800) +
    parrafo('', { sz: 4 })
  );
}

/** Recuadro de la primera hoja del informe «General»: origen de los datos y alertas por días con muchas horas. */
function bloqueCriterios(personas: PersonaInforme[]) {
  const conAlerta = personas
    .map((p) => ({ nombre: p.device.name, n: p.dias.filter((d) => d.alerta).length }))
    .filter((x) => x.n > 0);
  const linea = (t: string, o: { b?: boolean } = {}) => parrafo(t, { sz: 17, ...o });
  return (
    parrafo('ORIGEN DE LOS DATOS', { b: true, sz: 20, despues: 40 }) +
    linea('Viajes, tiempo y kilómetros son los calculados por Traccar (Informes > Viajes). Los tramos de 2 h o más sin datos del equipo no cuentan como tiempo.') +
    linea('Velocidad media = kilómetros totales ÷ tiempo en movimiento.') +
    linea(
      `Alerta: día con más de ${config.alertaMaxHorasDia} h en movimiento. ` +
        (conAlerta.length ? conAlerta.map((x) => `${x.nombre} (${x.n} ${x.n === 1 ? 'día' : 'días'})`).join('; ') + '.' : 'Ningún día superó el límite.'),
    ) +
    parrafo('', { sz: 8 })
  );
}

/**
 * Rellena la plantilla Word para las personas de un grupo o de todos:
 *  - Tabla 1: una fila por persona con sus datos y la firma.
 *  - Detalle de recorridos: por persona, una hoja con sus datos y la imagen de zona, y hojas de 4 mapas (todos los días con actividad del periodo).
 */
export async function generarDocx(
  zona: string,
  desde: string,
  hasta: string,
  personas: PersonaInforme[],
  general = false, // informe «General»: criterios en la 1ª hoja, zona por persona y alertas
): Promise<Buffer> {
  if (personas.length === 0) throw new Error('No hay personas para el informe');
  const plantilla = await abrirPlantilla(zona, desde, hasta);
  let head = plantilla.head;

  // --- Tabla 1: resumen de todos
  const tIni = head.indexOf('<w:tbl>');
  const tFin = head.indexOf('</w:tbl>', tIni) + '</w:tbl>'.length;
  const rotulo = inicioParrafo(head, head.indexOf('Tabla 1'));
  head = head.slice(0, tIni) + tablaResumen(personas, zona) + head.slice(tFin);
  if (general) {
    head = head.slice(0, rotulo) + bloqueCriterios(personas) + head.slice(rotulo); // criterios en la 1ª hoja
    head = head.replace(`RESUMEN DE LA ZONA: ${zona.toUpperCase()}`, 'RESUMEN GENERAL');
  }

  // --- Detalle: por persona, su hoja de datos y las páginas de mapas
  const paginas = personas.flatMap((p, k) => [
    plantilla.salto + hojaPersona(p, (p.zona ?? zona).toUpperCase(), desde, hasta),
    ...plantilla.hojasMapas(k, p.device.uniqueId, p.dias, p.mapas),
  ]);

  return plantilla.cerrar(head + paginas.join(''));
}
