import JSZip from 'jszip';
import { config } from './config';
import type { Dispositivo } from './queries';
import type { Excluidos, ReporteItemDia } from './reports';

/** Una persona del informe: sus días (máx. 6) y un mapa por día, en el mismo orden. */
export interface PersonaInforme {
  device: Dispositivo;
  dias: ReporteItemDia[];
  mapas: Buffer[];
  zona?: string;          // informe «General»: grupo de la persona
  excluidos?: Excluidos;  // informe «General»: viajes descartados por los criterios
}

// Detalle de recorridos: 2 columnas x 2 filas = 4 mapas por hoja, sin filas de texto (el resumen va dentro de la imagen)
const POR_PAGINA = 4;
const ANCHO_COL = 7119; // twips; 2 columnas + separador = 14838 (ancho útil de la hoja horizontal)
const ANCHO_SEP = 600;
const IMG_CX = 4392000; // EMU: 12.2 cm (ancho de columna menos márgenes de celda)
const IMG_CY = 2703000; // EMU: 7.5 cm (1300:800, igual que el mapa renderizado)
const REL_IMAGEN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';

const esc = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
const r1 = (n: number) => Math.round(n * 10) / 10;
const fechaLarga = (iso: string) => iso.split('-').reverse().join('/'); // dd/mm/aaaa
const hoyLima = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

/** Reemplaza, en orden, el texto de cada <w:t> de un fragmento XML. */
const setTexts = (xml: string, valores: string[]) => {
  let i = 0;
  return xml.replace(/(<w:t(?:\s[^>]*)?>)[^<]*(<\/w:t>)/g, (_, a, b) => `${a}${esc(valores[i++] ?? '')}${b}`);
};
const inicioParrafo = (xml: string, idx: number) => Math.max(xml.lastIndexOf('<w:p>', idx), xml.lastIndexOf('<w:p ', idx));


// --- Hoja resumen por perifoneador: datos + tabla de días (mañana / tarde / total)
const FUENTE = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>';
const parrafo = (texto: string, o: { b?: boolean; sz?: number; jc?: string; despues?: number } = {}) =>
  `<w:p><w:pPr><w:spacing w:before="0" w:after="${o.despues ?? 0}" w:line="240" w:lineRule="auto"/>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>` +
  `<w:r><w:rPr>${FUENTE}${o.b ? '<w:b/><w:bCs/>' : ''}<w:sz w:val="${o.sz ?? 22}"/><w:szCs w:val="${o.sz ?? 22}"/></w:rPr><w:t xml:space="preserve">${esc(texto)}</w:t></w:r></w:p>`;
const BORDE = '<w:tcBorders>' + ['top', 'left', 'bottom', 'right'].map((l) => `<w:${l} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join('') + '</w:tcBorders>';
const celda = (w: number, texto: string, o: { b?: boolean; span?: number; fondo?: string; jc?: string; vm?: 'restart' | 'cont' } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${
    o.vm ? `<w:vMerge${o.vm === 'restart' ? ' w:val="restart"' : ''}/>` : ''
  }${BORDE}${
    o.fondo ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fondo}"/>` : ''
  }<w:vAlign w:val="center"/></w:tcPr>` +
  parrafo(texto, { b: o.b, sz: 18, jc: o.jc ?? 'center' }).replace('<w:spacing w:before="0"', '<w:spacing w:before="20"').replace('w:after="0"', 'w:after="20"') +
  '</w:tc>';
const fila = (celdas: string, cab = false) =>
  `<w:tr><w:trPr><w:cantSplit/>${cab ? '<w:tblHeader/>' : ''}</w:trPr>${celdas}</w:tr>`;

// Anchos (twips) que suman 14838, el ancho útil de la hoja horizontal
const COLS = [2200, 2200, 4000, 3000, 3438]; // Fecha | Turno | Horario | Tiempo (h) | Km
const GRIS = 'D9D9D9';
const CLARO = 'F2F2F2';
const ALERTA = 'FFE699';
const horas = (n: number) => n.toFixed(1);

function hojaResumen(p: PersonaInforme, zona: string, desde: string, hasta: string, general = false) {
  type Fila = { v: string[]; b?: boolean; fondo?: string };
  // Cada bloque (un día, o el total) son filas con la primera celda combinada verticalmente
  const bloque = (etiqueta: string, filas: Fila[]) =>
    filas.map((f, i) =>
      fila(
        celda(COLS[0], i === 0 ? etiqueta : '', { b: true, vm: i === 0 ? 'restart' : 'cont', fondo: f.fondo }) +
          f.v.map((t, j) => celda(COLS[j + 1], t, { b: f.b, fondo: f.fondo })).join(''),
      ),
    ).join('');

  const turnoFila = (nombre: string, t: ReporteItemDia['manana']): Fila[] =>
    t.active ? [{ v: [nombre, t.interval, horas(t.hours), t.km.toFixed(1)] }] : [];
  const suma = (ds: ReporteItemDia[], k: 'manana' | 'tarde') => ({
    h: r1(ds.reduce((a, d) => a + d[k].hours, 0)),
    km: r1(ds.reduce((a, d) => a + d[k].km, 0)),
  });

  const filasDias = p.dias.map((d) => {
    const filas: Fila[] = [...turnoFila('Mañana', d.manana), ...turnoFila('Tarde', d.tarde)];
    if (filas.length === 0) return bloque(d.date, [{ v: ['Sin actividad', '-', '-', '-'] }]);
    filas.push(
      d.alerta
        ? { v: [`Día - ALERTA: supera ${config.alertaMaxHorasDia} h`, '', horas(d.totalHours), d.totalKm.toFixed(1)], b: true, fondo: ALERTA }
        : { v: ['Día', '', horas(d.totalHours), d.totalKm.toFixed(1)], b: true, fondo: CLARO },
    );
    return bloque(d.date, filas);
  });

  const m = suma(p.dias, 'manana');
  const t = suma(p.dias, 'tarde');
  const filaTotal = bloque('TOTAL', [
    { v: ['Mañana', '', horas(m.h), m.km.toFixed(1)], fondo: GRIS },
    { v: ['Tarde', '', horas(t.h), t.km.toFixed(1)], fondo: GRIS },
    {
      v: ['Periodo', '', horas(r1(p.dias.reduce((a, d) => a + d.totalHours, 0))), r1(p.dias.reduce((a, d) => a + d.totalKm, 0)).toFixed(1)],
      b: true,
      fondo: GRIS,
    },
  ]);

  const cabecera = fila(
    ['Fecha', 'Turno', 'Horario', 'Tiempo (h)', 'Km'].map((x, i) => celda(COLS[i], x, { b: true, fondo: GRIS })).join(''),
    true,
  );
  const tabla =
    '<w:tbl><w:tblPr><w:tblW w:w="14838" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>' +
    `<w:tblGrid>${COLS.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
    cabecera + filasDias.join('') + filaTotal + '</w:tbl>';

  return (
    parrafo(`DETALLE DE RECORRIDOS: ${zona}`, { b: true, sz: 24, jc: 'center', despues: 120 }) +
    parrafo(`Perifoneador: ${p.device.name}`, { b: true }) +
    parrafo(
      `DNI / ID: ${p.device.uniqueId}     Teléfono: ${p.device.phone || 'S/N'}     Placa: ${p.device.model || 'S/P'}     Periodo: ${fechaLarga(desde)} al ${fechaLarga(hasta)}`,
      { despues: 120 },
    ) +
    tabla +
    (general && p.excluidos?.viajes
      ? parrafo(`Excluido por los criterios de filtrado: ${textoExcluidos(p.excluidos)}`, { sz: 16, despues: 0 })
      : parrafo('', { sz: 4 }))
  );
}

const ETIQUETA_MOTIVO: Record<string, string> = {
  distancia: 'distancia mínima',
  duracion: 'duración mínima',
  lento: 'velocidad media baja',
  rapido: 'velocidad media alta',
};
const textoExcluidos = (e: Excluidos) =>
  `${e.viajes} viajes · ${e.km.toFixed(1)} km · ${e.horas.toFixed(1)} h (${Object.entries(e.motivos)
    .map(([m, n]) => `${ETIQUETA_MOTIVO[m] ?? m}: ${n}`)
    .join('; ')})`;

/** Recuadro de la primera hoja del informe «General»: criterios aplicados, exclusiones y alertas. */
function bloqueCriterios(personas: PersonaInforme[]) {
  const f = config.filtros;
  const total: Excluidos = { viajes: 0, km: 0, horas: 0, motivos: {} };
  for (const p of personas) {
    const e = p.excluidos;
    if (!e) continue;
    total.viajes += e.viajes;
    total.km += e.km;
    total.horas += e.horas;
    for (const [m, n] of Object.entries(e.motivos)) total.motivos[m as keyof Excluidos['motivos']] = (total.motivos[m as keyof Excluidos['motivos']] ?? 0) + (n ?? 0);
  }
  const conAlerta = personas
    .map((p) => ({ nombre: p.device.name, n: p.dias.filter((d) => d.alerta).length }))
    .filter((x) => x.n > 0);
  const linea = (t: string, o: { b?: boolean } = {}) => parrafo(t, { sz: 17, ...o });
  return (
    parrafo('CRITERIOS DE FILTRADO APLICADOS A LOS DATOS', { b: true, sz: 20, despues: 40 }) +
    linea('Un viaje no se cuenta si cumple alguno de estos criterios:') +
    linea(`1. Distancia del viaje menor a ${f.minKm} km.`) +
    linea(`2. Duración del viaje menor a ${f.minMin} min.`) +
    linea(`3. Velocidad media del viaje (km ÷ tiempo) menor a ${f.minKmh} km/h.`) +
    linea(`4. Velocidad media del viaje mayor a ${f.maxKmh} km/h.`) +
    linea(`5. Se descartan las posiciones GPS con precisión peor a ${f.maxAccuracyM} m antes de armar los viajes.`) +
    linea(
      total.viajes
        ? `Total excluido: ${textoExcluidos(total)}.`
        : 'Total excluido: ningún viaje.',
      { b: true },
    ) +
    linea(
      `Alerta (no excluye datos): día con más de ${config.alertaMaxHorasDia} h en movimiento. ` +
        (conAlerta.length ? conAlerta.map((x) => `${x.nombre} (${x.n} ${x.n === 1 ? 'día' : 'días'})`).join('; ') + '.' : 'Ningún día superó el límite.'),
    ) +
    parrafo('', { sz: 8 })
  );
}

interface ImagenDia { rid: string; nombre: string }

/** Separa la plantilla del detalle en: salto de página, la tabla y lo posterior (se descartan los títulos). */
function modeloDetalle(detalle: string) {
  const tIni = detalle.indexOf('<w:tbl>');
  const tFin = detalle.indexOf('</w:tbl>', tIni) + '</w:tbl>'.length;
  const tabla = detalle.slice(tIni, tFin);
  const filas = tabla.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g)!;
  const prefijo = tabla
    .slice(0, tabla.indexOf(filas[0]))
    .replace(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/, `<w:tblGrid><w:gridCol w:w="${ANCHO_COL}"/><w:gridCol w:w="${ANCHO_SEP}"/><w:gridCol w:w="${ANCHO_COL}"/></w:tblGrid>`);
  const celdas = (f: string) => f.match(/<w:tc>[\s\S]*?<\/w:tc>/g)!;
  return {
    // solo el párrafo del salto de página; los títulos (DETALLE DE RECORRIDOS / Perifoneador) se quitan
    antes: detalle.slice(0, detalle.indexOf('</w:p>') + '</w:p>'.length),
    despues: detalle.slice(tFin),
    prefijo,
    // filas de la plantilla: imágenes | (textos, no se usa) | separador
    filaImg: filas[0], filaSep: filas[2],
    celdaImg: celdas(filas[0])[0],
  };
}
type Modelo = ReturnType<typeof modeloDetalle>;

/** Fila de 2 columnas (celda, separador, celda) a partir de una fila de 3 columnas de la plantilla. */
function filaDeDos(fila: string, izq: string, der: string) {
  const sep = fila.match(/<w:tc>[\s\S]*?<\/w:tc>/g)![1].replace('w:w="300"', `w:w="${ANCHO_SEP}"`);
  return fila.slice(0, fila.indexOf('<w:tc>')) + izq + sep + der + '</w:tr>';
}
const ajustarAncho = (celda: string) => celda.replace('w:w="4746"', `w:w="${ANCHO_COL}"`);

function celdaImagen(m: Modelo, img: ImagenDia | undefined, nextId: () => number) {
  if (!img) return ajustarAncho(m.celdaImg).replace(/<w:r><w:drawing>[\s\S]*?<\/w:drawing><\/w:r>/, '');
  return ajustarAncho(m.celdaImg)
    .replace(/r:embed="[^"]+"/, `r:embed="${img.rid}"`)
    .replace(/<wp:docPr id="\d+" name="[^"]*"/, `<wp:docPr id="${nextId()}" name="${esc(img.nombre)}"`)
    .replace(/<pic:cNvPr id="0" name="[^"]*"/, `<pic:cNvPr id="0" name="${esc(img.nombre)}"`)
    .replace(/(<wp:extent|<a:ext) cx="\d+" cy="\d+"/g, `$1 cx="${IMG_CX}" cy="${IMG_CY}"`);
}

/** Tabla de una hoja con hasta 4 mapas (2x2); la última hoja puede traer menos. */
function tablaPagina(m: Modelo, imgs: ImagenDia[], nextId: () => number) {
  const filas: string[] = [];
  for (let g = 0; g < 2; g++) {
    const a = imgs[g * 2];
    const b = imgs[g * 2 + 1];
    if (!a) break;
    if (g === 1) {
      const c = m.filaSep.match(/<w:tc>[\s\S]*?<\/w:tc>/g)!;
      filas.push(filaDeDos(m.filaSep, ajustarAncho(c[0]), ajustarAncho(c[2])));
    }
    filas.push(filaDeDos(m.filaImg, celdaImagen(m, a, nextId), celdaImagen(m, b, nextId)));
  }
  return m.prefijo + filas.join('') + '</w:tbl>';
}

/**
 * Rellena la plantilla Word para 1 o N personas de una zona:
 *  - Tabla 1 (resumen): una fila por persona (crece si hay más de 6) y la fila TOTAL.
 *  - Detalle de recorridos: por persona, hojas de 4 mapas (todos los días con actividad del periodo).
 */
export async function generarDocx(
  zona: string,
  desde: string,
  hasta: string,
  personas: PersonaInforme[],
  general = false, // informe «General»: criterios en la 1ª hoja, zona por persona, alertas y exclusiones
  tablaDetalle = true, // hoja con la tabla de horas/km por día de cada persona (false en el informe individual)
): Promise<Buffer> {
  if (personas.length === 0) throw new Error('No hay personas para el informe');
  const zip = await JSZip.loadAsync(await Bun.file(config.templatePath).arrayBuffer());
  let xml = await zip.file('word/document.xml')!.async('string');
  let rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
  let tipos = await zip.file('[Content_Types].xml')!.async('string');
  const ZONA = esc(zona.toUpperCase());

  // --- Dividir: resumen (head) | detalle por persona (desde el salto de página) | cola (sectPr)
  const sect = xml.lastIndexOf('<w:sectPr');
  const brPagina = inicioParrafo(xml, xml.indexOf('w:type="page"'));
  if (sect < 0 || brPagina < 0) throw new Error('Plantilla inválida: no se encontró el detalle de recorridos');
  let head = xml.slice(0, brPagina);
  const detalle = xml.slice(brPagina, sect);
  const cola = xml.slice(sect);

  // --- Tabla 1: filas por persona + TOTAL
  const tIni = head.indexOf('<w:tbl>');
  const tFin = head.indexOf('</w:tbl>', tIni) + '</w:tbl>'.length;
  const tabla = head.slice(tIni, tFin);
  const filas = tabla.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g)!;
  const [filaCab, filaModelo, filaTotal] = [filas[0], filas[1], filas[filas.length - 1]];
  const totDias = personas.reduce((a, p) => a + p.dias.length, 0);
  const totHoras = r1(personas.reduce((a, p) => a + p.dias.reduce((x, d) => x + d.totalHours, 0), 0));
  const totKm = r1(personas.reduce((a, p) => a + p.dias.reduce((x, d) => x + d.totalKm, 0), 0));

  const nFilas = Math.max(personas.length, 6); // la plantilla trae 6 filas; las vacías quedan para firmar
  const filasNuevas = Array.from({ length: nFilas }, (_, i) => {
    const p = personas[i];
    if (!p) return setTexts(filaModelo, [String(i + 1), '', '', '', '', '', '', '', '']);
    const horas = r1(p.dias.reduce((a, d) => a + d.totalHours, 0));
    const km = r1(p.dias.reduce((a, d) => a + d.totalKm, 0));
    return setTexts(filaModelo, [
      String(i + 1), p.device.name, p.device.uniqueId, p.device.phone || 'S/N', (p.zona ?? zona).toUpperCase(),
      p.device.model || 'S/P', String(p.dias.length), horas.toFixed(1), km.toFixed(1),
    ]);
  });
  const tablaNueva =
    tabla.slice(0, tabla.indexOf(filaCab)) +
    filaCab + filasNuevas.join('') +
    setTexts(filaTotal, ['TOTAL', String(totDias), totHoras.toFixed(1), totKm.toFixed(1)]) +
    '</w:tbl>';
  head = head.slice(0, tIni) + tablaNueva + head.slice(tFin);
  if (general) {
    // criterios antes del rótulo «Tabla 1», en la primera hoja
    const pos = head.indexOf('Tabla 1');
    const ins = pos >= 0 ? inicioParrafo(head, pos) : head.indexOf('<w:tbl>');
    head = head.slice(0, ins) + bloqueCriterios(personas) + head.slice(ins);
    head = head.replace('RESUMEN DE LA ZONA: TACNA CERCADO', 'RESUMEN GENERAL');
  }
  head = head
    .replaceAll('TACNA CERCADO', ZONA)
    .replaceAll('24/10/2026 al 31/10/2026', `${fechaLarga(desde)} al ${fechaLarga(hasta)}`)
    .replaceAll('04/11/2026', fechaLarga(hoyLima()));

  // --- Quitar las imágenes de ejemplo de la plantilla
  for (let i = 1; i <= 6; i++) zip.remove(`word/media/image${i}.png`);
  rels = rels.replace(/<Relationship [^>]*Target="media\/image\d\.png"[^>]*\/>/g, '');
  if (!tipos.includes('Extension="jpg"')) tipos = tipos.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default ');

  // --- Detalle: por persona, páginas de 4 mapas (todos los días del periodo)
  const mod = modeloDetalle(detalle);
  let docPrId = 1000;
  const paginas: string[] = [];
  personas.forEach((p, k) => {
    if (tablaDetalle) paginas.push(mod.antes + hojaResumen(p, (p.zona ?? zona).toUpperCase(), desde, hasta, general)); // hoja resumen de la persona
    const imagenes: ImagenDia[] = p.dias.map((d, j) => {
      const id = `rIdP${k}D${j}`;
      zip.file(`word/media/p${k}d${j}.jpg`, p.mapas[j]);
      rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="${REL_IMAGEN}" Target="media/p${k}d${j}.jpg"/></Relationships>`);
      return { rid: id, nombre: `mapa_${p.device.uniqueId}_${d.dayStr}.jpg` };
    });

    for (let i = 0; i < imagenes.length; i += POR_PAGINA) {
      const tabla = tablaPagina(mod, imagenes.slice(i, i + POR_PAGINA), () => docPrId++);
      paginas.push(
        (mod.antes + tabla + mod.despues)
          .replace(/ w14:(paraId|textId)="[^"]*"/g, ''), // ids duplicados al clonar la página
      );
    }
  });

  zip.file('word/document.xml', head + paginas.join('') + cola);
  zip.file('word/_rels/document.xml.rels', rels);
  zip.file('[Content_Types].xml', tipos);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export type { Dispositivo };
