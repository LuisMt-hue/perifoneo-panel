import JSZip from 'jszip';
import { config } from './config';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';

/** Una persona del informe: sus días (máx. 6) y un mapa por día, en el mismo orden. */
export interface PersonaInforme {
  device: Dispositivo;
  dias: ReporteItemDia[];
  mapas: Buffer[];
}

// Detalle de recorridos: 2 columnas x 2 filas = 4 mapas por hoja (más grandes que los 6 de antes)
const POR_PAGINA = 4;
const ANCHO_COL = 7119; // twips; 2 columnas + separador = 14838 (ancho útil de la hoja horizontal)
const ANCHO_SEP = 600;
const IMG_CX = 4176000; // EMU: 11.6 cm
const IMG_CY = 2088000; // EMU: 5.8 cm (2:1, igual que el mapa renderizado)
const REL_IMAGEN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';

const esc = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
const r1 = (n: number) => Math.round(n * 10) / 10;
const fechaLarga = (iso: string) => iso.split('-').reverse().join('/'); // dd/mm/aaaa
const fechaCorta = (iso: string) => fechaLarga(iso).slice(0, 5); // dd/mm
const hoyLima = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

/** Reemplaza, en orden, el texto de cada <w:t> de un fragmento XML. */
const setTexts = (xml: string, valores: string[]) => {
  let i = 0;
  return xml.replace(/(<w:t(?:\s[^>]*)?>)[^<]*(<\/w:t>)/g, (_, a, b) => `${a}${esc(valores[i++] ?? '')}${b}`);
};
const inicioParrafo = (xml: string, idx: number) => Math.max(xml.lastIndexOf('<w:p>', idx), xml.lastIndexOf('<w:p ', idx));


interface ImagenDia { rid: string; texto: string; nombre: string }

/** Separa la plantilla del detalle en: lo anterior a la tabla, la tabla y lo posterior. */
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
    antes: detalle.slice(0, tIni),
    despues: detalle.slice(tFin),
    prefijo,
    // filas de la plantilla: imágenes | textos | separador
    filaImg: filas[0], filaTxt: filas[1], filaSep: filas[2],
    celdaImg: celdas(filas[0])[0], celdaTxt: celdas(filas[1])[0],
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
const celdaTexto = (m: Modelo, img?: ImagenDia) => setTexts(ajustarAncho(m.celdaTxt), [img?.texto ?? '']);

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
    filas.push(filaDeDos(m.filaTxt, celdaTexto(m, a), celdaTexto(m, b)));
  }
  return m.prefijo + filas.join('') + '</w:tbl>';
}

/**
 * Rellena la plantilla Word para 1 o N personas de una zona:
 *  - Tabla 1 (resumen): una fila por persona (crece si hay más de 6) y la fila TOTAL.
 *  - Detalle de recorridos: por persona, hojas de 4 mapas (todos los días con actividad del periodo).
 */
export async function generarDocx(zona: string, desde: string, hasta: string, personas: PersonaInforme[]): Promise<Buffer> {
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
      String(i + 1), p.device.name, p.device.uniqueId, p.device.phone || 'S/N', zona.toUpperCase(),
      p.device.model || 'S/P', String(p.dias.length), horas.toFixed(1), km.toFixed(1),
    ]);
  });
  const tablaNueva =
    tabla.slice(0, tabla.indexOf(filaCab)) +
    filaCab + filasNuevas.join('') +
    setTexts(filaTotal, ['TOTAL', String(totDias), totHoras.toFixed(1), totKm.toFixed(1)]) +
    '</w:tbl>';
  head = (head.slice(0, tIni) + tablaNueva + head.slice(tFin))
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
    const textoDia = (d: ReporteItemDia) =>
      `${d.manana.active ? `M: ${d.manana.interval} (${d.manana.hours} h, ${d.manana.km} km)` : 'M: -'}   |   ${
        d.tarde.active ? `T: ${d.tarde.interval} (${d.tarde.hours} h, ${d.tarde.km} km)` : 'T: -'
      }`;
    const imagenes: ImagenDia[] = p.dias.map((d, j) => {
      const id = `rIdP${k}D${j}`;
      zip.file(`word/media/p${k}d${j}.jpg`, p.mapas[j]);
      rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="${REL_IMAGEN}" Target="media/p${k}d${j}.jpg"/></Relationships>`);
      return { rid: id, texto: textoDia(d), nombre: `mapa_${p.device.uniqueId}_${d.dayStr}.jpg` };
    });

    for (let i = 0; i < imagenes.length; i += POR_PAGINA) {
      const tabla = tablaPagina(mod, imagenes.slice(i, i + POR_PAGINA), () => docPrId++);
      paginas.push(
        (mod.antes + tabla + mod.despues)
          .replaceAll('TACNA CERCADO', ZONA)
          .replaceAll('HAROLD SMITH PEÑA VICENTE', esc(p.device.name))
          .replaceAll('placa: S/P', `placa: ${esc(p.device.model || 'S/P')}`)
          .replaceAll('24/10 al 31/10/2026', `${fechaCorta(desde)} al ${fechaLarga(hasta)}`)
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
