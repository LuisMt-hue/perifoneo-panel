import JSZip from 'jszip';
import { config } from './config';
import type { ReporteItemDia } from './reports';

// Piezas comunes de los informes Word: plantilla, tablas y hojas de mapas. El contenido de cada informe
// está en `docx.ts` (general y grupo) y en `docx-individual.ts` (individual).

// Detalle de recorridos (general y grupo): 2 columnas x 2 filas = 4 mapas por hoja, sin filas de texto (el resumen va dentro de la imagen)
const ANCHO_COL = 7119; // twips; 2 columnas + separador = 14838 (ancho útil de la hoja horizontal)
const ANCHO_SEP = 600;
const IMG_CX = 4392000; // EMU: 12.2 cm (ancho de columna menos márgenes de celda)
const IMG_CY = 2703000; // EMU: 7.5 cm (1300:800, igual que el mapa renderizado)
// Un mapa por hoja (informe individual): ocupa el ancho útil y deja margen para no desbordar a otra hoja
const ANCHO_UNICO = 14838; // twips
const IMG_UNICA_CX = 8460000; // EMU: 23.5 cm
const IMG_UNICA_CY = Math.round((IMG_UNICA_CX * 800) / 1300);
const REL_IMAGEN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';

export const esc = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
export const fechaLarga = (iso: string) => iso.split('-').reverse().join('/'); // dd/mm/aaaa
const hoyLima = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

export const inicioParrafo = (xml: string, idx: number) => Math.max(xml.lastIndexOf('<w:p>', idx), xml.lastIndexOf('<w:p ', idx));


// --- Piezas de las hojas generadas
const FUENTE = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>';
export const parrafo = (texto: string, o: { b?: boolean; sz?: number; jc?: string; despues?: number } = {}) =>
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

const GRIS = 'D9D9D9';

/** Tabla genérica con cabecera (se repite en cada hoja) y filas que no se parten. Los anchos suman 14838. */
export type Fila = { v: string[]; b?: boolean; fondo?: string };
export const tablaSimple = (cols: number[], cab: string[], filas: Fila[]) =>
  '<w:tbl><w:tblPr><w:tblW w:w="14838" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>' +
  `<w:tblGrid>${cols.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
  fila(cab.map((x, i) => celda(cols[i], x, { b: true, fondo: GRIS })).join(''), true) +
  filas.map((f) => fila(f.v.map((t, j) => celda(cols[j], t, { b: f.b || j === 0, fondo: f.fondo })).join(''))).join('') +
  '</w:tbl>';

/** Recuadro vacío (alto en twips) donde se pega a mano la imagen de la zona. */
export const recuadroZona = (alto: number) =>
  '<w:tbl><w:tblPr><w:tblW w:w="14838" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>' +
  '<w:tblGrid><w:gridCol w:w="14838"/></w:tblGrid>' +
  `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${alto}"/></w:trPr>${celda(14838, 'Imagen de la zona')}</w:tr></w:tbl>`;

interface ImagenDia { rid: string; nombre: string }

export const EMU_POR_TWIP = 635;

const imagenEnLinea = (rid: string, id: number, nombre: string, cx: number, cy: number) =>
  `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>` +
  `<wp:docPr id="${id}" name="${nombre}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
  '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
  '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
  `<pic:nvPicPr><pic:cNvPr id="0" name="${nombre}"/><pic:cNvPicPr/></pic:nvPicPr>` +
  `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
  `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
  '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';

/** Párrafo centrado que contiene `runs` (p. ej. una imagen en línea). */
export const parrafoCentrado = (runs: string, despues = 0) =>
  `<w:p><w:pPr><w:keepNext/><w:spacing w:before="0" w:after="${despues}" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${runs}</w:p>`;

/** Tabla sin bordes de celdas de igual ancho (suman 14838) con el contenido XML dado; filas que no se parten. */
export const rejillaSinBordes = (celdas: string[], columnas: number) => {
  const w = Math.floor(14838 / columnas);
  const filas: string[] = [];
  for (let i = 0; i < celdas.length; i += columnas) {
    const fila = celdas.slice(i, i + columnas);
    while (fila.length < columnas) fila.push(parrafo(''));
    filas.push(
      '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
        fila.map((c) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${c}</w:tc>`).join('') +
        '</w:tr>',
    );
  }
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="14838" w:type="dxa"/><w:tblLayout w:type="fixed"/>' +
    '<w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
    `<w:tblGrid>${Array.from({ length: columnas }, () => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
    filas.join('') +
    '</w:tbl>'
  );
};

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

/** Tabla de una hoja con un solo mapa, centrado en todo el ancho. */
function tablaMapaUnico(m: Modelo, img: ImagenDia, nextId: () => number) {
  const celdaUnica = celdaImagen(m, img, nextId)
    .replace(`w:w="${ANCHO_COL}"`, `w:w="${ANCHO_UNICO}"`)
    .replace(/(<wp:extent|<a:ext) cx="\d+" cy="\d+"/g, `$1 cx="${IMG_UNICA_CX}" cy="${IMG_UNICA_CY}"`);
  const prefijo = m.prefijo.replace(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/, `<w:tblGrid><w:gridCol w:w="${ANCHO_UNICO}"/></w:tblGrid>`);
  return prefijo + m.filaImg.slice(0, m.filaImg.indexOf('<w:tc>')) + celdaUnica + '</w:tr></w:tbl>';
}

/** Abre la plantilla y la divide en resumen (head) | detalle (desde el salto de página) | cola (sectPr). */
export async function abrirPlantilla(zona: string, desde: string, hasta: string) {
  const zip = await JSZip.loadAsync(await Bun.file(config.templatePath).arrayBuffer());
  const xml = await zip.file('word/document.xml')!.async('string');
  let rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
  let tipos = await zip.file('[Content_Types].xml')!.async('string');

  const sect = xml.lastIndexOf('<w:sectPr');
  const brPagina = inicioParrafo(xml, xml.indexOf('w:type="page"'));
  if (sect < 0 || brPagina < 0) throw new Error('Plantilla inválida: no se encontró el detalle de recorridos');
  // Textos de la plantilla (antes de insertar las tablas, para no tocar la zona de cada persona)
  const head = xml
    .slice(0, brPagina)
    .replaceAll('TACNA CERCADO', esc(zona.toUpperCase()))
    .replaceAll('24/10/2026 al 31/10/2026', `${fechaLarga(desde)} al ${fechaLarga(hasta)}`)
    .replaceAll('04/11/2026', fechaLarga(hoyLima()));

  // Quitar las imágenes de ejemplo de la plantilla
  for (let i = 1; i <= 6; i++) zip.remove(`word/media/image${i}.png`);
  rels = rels.replace(/<Relationship [^>]*Target="media\/image\d\.png"[^>]*\/>/g, '');
  if (!tipos.includes('Extension="jpg"')) tipos = tipos.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default ');

  const mod = modeloDetalle(xml.slice(brPagina, sect));
  let docPrId = 1000;
  let extra = 0;

  return {
    head,
    salto: mod.antes,
    /** Hojas de mapas de una persona (4 o 1 por hoja); `k` distingue sus imágenes dentro del documento. */
    hojasMapas(k: number, uniqueId: string, dias: ReporteItemDia[], mapas: Buffer[], porPagina: 1 | 4 = 4) {
      const imagenes: ImagenDia[] = dias.map((d, j) => {
        const id = `rIdP${k}D${j}`;
        zip.file(`word/media/p${k}d${j}.jpg`, mapas[j]);
        rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="${REL_IMAGEN}" Target="media/p${k}d${j}.jpg"/></Relationships>`);
        return { rid: id, nombre: `mapa_${uniqueId}_${d.dayStr}.jpg` };
      });
      const paginas: string[] = [];
      const nextId = () => docPrId++;
      for (let i = 0; i < imagenes.length; i += porPagina) {
        const tabla = porPagina === 1 ? tablaMapaUnico(mod, imagenes[i], nextId) : tablaPagina(mod, imagenes.slice(i, i + porPagina), nextId);
        paginas.push(
          (mod.antes + tabla + mod.despues)
            .replace(/ w14:(paraId|textId)="[^"]*"/g, ''), // ids duplicados al clonar la página
        );
      }
      return paginas;
    },
    /** Imagen JPEG en línea (un `<w:r>`), de `cx` x `cy` EMU. */
    imagen(jpeg: Buffer, nombre: string, cx: number, cy: number): string {
      const n = extra++;
      const rid = `rIdX${n}`;
      zip.file(`word/media/x${n}.jpg`, jpeg);
      rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="${REL_IMAGEN}" Target="media/x${n}.jpg"/></Relationships>`);
      return imagenEnLinea(rid, docPrId++, esc(nombre), Math.round(cx), Math.round(cy));
    },
    async cerrar(cuerpo: string): Promise<Buffer> {
      zip.file('word/document.xml', cuerpo + xml.slice(sect));
      zip.file('word/_rels/document.xml.rels', rels);
      zip.file('[Content_Types].xml', tipos);
      return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    },
  };
}
