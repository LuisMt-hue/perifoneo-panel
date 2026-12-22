import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';
import { duracion, totalDias } from './resumen-individual';
import type { OpcionesIndividual } from './docx-individual';

const ANCHO = 270; // mm del mapa (1300:800), uno por hoja
const ALTO = (ANCHO * 800) / 1300;
const fechaLarga = (iso: string) => iso.split('-').reverse().join('/');
/**
 * PDF del informe individual: primera hoja con los datos del conductor, (opcional) el resumen total y por día y la
 * imagen de su zona; luego el mapa de cada día, uno por hoja en A4 horizontal.
 */
export function generarPdfIndividual(
  zona: string,
  device: Dispositivo,
  dias: ReporteItemDia[],
  mapas: Buffer[],
  o: OpcionesIndividual,
): Buffer {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const x0 = (W - 266) / 2; // margen de la primera hoja
  const xMapa = (W - ANCHO) / 2;
  const desde = dias[0].dayStr;
  const hasta = dias[dias.length - 1].dayStr;

  primeraHoja(doc, zona, device, dias, x0, desde, hasta, o);
  doc.addPage();

  dias.forEach((_, i) => {
    if (i > 0) doc.addPage();
    doc.setFont('times', 'bold').setFontSize(13);
    doc.text(`DETALLE DE RECORRIDOS: ${zona.toUpperCase()}`, W / 2, 12, { align: 'center' });
    doc.setFontSize(10).text(`Perifoneador: ${device.name}`, xMapa, 19);
    doc.setFont('times', 'normal').setFontSize(9);
    doc.text(
      `DNI / ID: ${device.uniqueId}     Teléfono: ${device.phone || 'S/N'}     Placa: ${device.model || 'S/P'}     Periodo: ${fechaLarga(desde)} al ${fechaLarga(hasta)}`,
      xMapa,
      24,
    );
    doc.addImage(new Uint8Array(mapas[i]), 'JPEG', xMapa, 28, ANCHO, ALTO);
  });
  return Buffer.from(doc.output('arraybuffer'));
}

/**
 * Primera hoja: datos del conductor, (opcional) resumen total y por día, e imagen de su zona (o un recuadro vacío
 * si no se encontró). Con muchos días la tabla sigue en otra hoja, y la zona pasa a una nueva si no le queda sitio.
 */
function primeraHoja(
  doc: jsPDF,
  zona: string,
  device: Dispositivo,
  dias: ReporteItemDia[],
  x0: number,
  desde: string,
  hasta: string,
  o: OpcionesIndividual,
) {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const ancho = W - 2 * x0;
  const gris: [number, number, number] = [217, 217, 217];
  const t = totalDias(dias);

  doc.setFont('times', 'bold').setFontSize(13);
  doc.text(`RECORRIDOS: ${zona.toUpperCase()}`, W / 2, 12, { align: 'center' });
  doc.setFont('times', 'normal').setFontSize(9);
  doc.text(`Periodo: ${fechaLarga(desde)} al ${fechaLarga(hasta)}`, x0, 18);

  /** Rótulo + tabla en `y`; devuelve dónde termina. `total` resalta la última fila. */
  const tabla = (titulo: string, head: string[], body: string[][], y: number, total = false) => {
    doc.setFont('times', 'bold').setFontSize(10).text(titulo, x0, y);
    autoTable(doc, {
      startY: y + 2,
      margin: { left: x0, right: x0, bottom: 10 },
      tableWidth: ancho,
      head: [head],
      body,
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: { font: 'times', fontSize: 9, cellPadding: 1.6, lineColor: [0, 0, 0], lineWidth: 0.2, halign: 'center', valign: 'middle', textColor: 0 },
      headStyles: { fillColor: gris, textColor: 0, fontStyle: 'bold' },
      didParseCell: (d) => {
        if (total && d.section === 'body' && d.row.index === body.length - 1) {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.fillColor = gris;
        }
      },
    });
    return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  };

  let y = tabla('Datos del conductor', ['Nombres y apellidos', 'DNI', 'Celular', 'Base', 'Placa'], [
    [device.name, device.uniqueId, device.phone || 'S/N', zona.toUpperCase(), device.model || 'S/P'],
  ], 25) + 7;
  if (o.resumen) {
    y = tabla('Resumen total del periodo', ['Días', 'Viajes', 'Horas totales', 'Km totales', 'Vel. media (km/h)'], [
      [String(dias.length), String(t.viajes), duracion(t.minutos), t.km.toFixed(1), t.media.toFixed(1)],
    ], y);
    y = tabla('Resumen por día', ['Fecha', 'Viajes', 'Tiempo', 'Km', 'Vel. media (km/h)'], [
      ...dias.map((d) => [d.date, String(d.viajes), duracion(d.totalMinutes), d.totalKm.toFixed(1), d.avgKmh.toFixed(1)]),
      ['TOTAL', String(t.viajes), duracion(t.minutos), t.km.toFixed(1), t.media.toFixed(1)],
    ], y + 7, true) + 7;
  }

  if (H - y - 10 < 60) {
    doc.addPage();
    y = 12;
  }
  if (!o.zonas.length) {
    doc.setDrawColor(0).setLineWidth(0.2).rect(x0, y, ancho, H - y - 10);
    doc.setFont('times', 'normal').setFontSize(10).text('Imagen de la zona', W / 2, y + (H - y - 10) / 2, { align: 'center' });
    return;
  }

  // Imágenes de la zona: una a todo el ancho; dos o más en 2 columnas. Cada una con su título debajo.
  doc.setFont('times', 'bold').setFontSize(10).text(o.zonas.length === 1 ? 'Zona asignada' : 'Zonas asignadas', x0, y);
  y += 3;
  const cols = o.zonas.length === 1 ? 1 : 2;
  const gap = 6;
  const anchoCol = (ancho - gap * (cols - 1)) / cols;
  const altoMax = cols === 1 ? 125 : 85; // mm
  for (let i = 0; i < o.zonas.length; i += cols) {
    const fila = o.zonas.slice(i, i + cols);
    // Se reduce para caber en lo que queda de la hoja; si quedan menos de 60 mm, pasa a otra
    if (H - 10 - y - 7 < 60) {
      doc.addPage();
      y = 12;
    }
    const alto = Math.min(altoMax, H - 10 - y - 7);
    const medidas = fila.map((z) => {
      const k = Math.min(anchoCol / z.ancho, alto / z.alto);
      return { w: z.ancho * k, h: z.alto * k };
    });
    const altoFila = Math.max(...medidas.map((m) => m.h)) + 7;
    fila.forEach((z, j) => {
      const { w, h } = medidas[j];
      const xc = x0 + j * (anchoCol + gap) + anchoCol / 2;
      doc.addImage(new Uint8Array(z.img), 'JPEG', xc - w / 2, y, w, h);
      doc.setFont('times', 'bold').setFontSize(9).text(z.titulo, xc, y + h + 4, { align: 'center' });
    });
    y += altoFila;
  }
}
