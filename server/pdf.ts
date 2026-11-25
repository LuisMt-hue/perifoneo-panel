import { jsPDF } from 'jspdf';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';

const ANCHO = 130; // mm por mapa (1300:800)
const ALTO = 80;
const fechaLarga = (iso: string) => iso.split('-').reverse().join('/');

/**
 * PDF del informe individual: encabezado con los datos de la persona y los mapas
 * de cada día, 4 por hoja (2x2) en A4 horizontal. Sin tablas de horas/km.
 */
export function generarPdfIndividual(zona: string, device: Dispositivo, dias: ReporteItemDia[], mapas: Buffer[]): Buffer {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const x0 = (W - (ANCHO * 2 + 6)) / 2;
  const desde = dias[0].dayStr;
  const hasta = dias[dias.length - 1].dayStr;

  dias.forEach((_, i) => {
    const pos = i % 4;
    if (pos === 0) {
      if (i > 0) doc.addPage();
      doc.setFont('times', 'bold').setFontSize(13);
      doc.text(`DETALLE DE RECORRIDOS: ${zona.toUpperCase()}`, W / 2, 12, { align: 'center' });
      doc.setFontSize(10).text(`Perifoneador: ${device.name}`, x0, 19);
      doc.setFont('times', 'normal').setFontSize(9);
      doc.text(
        `DNI / ID: ${device.uniqueId}     Teléfono: ${device.phone || 'S/N'}     Placa: ${device.model || 'S/P'}     Periodo: ${fechaLarga(desde)} al ${fechaLarga(hasta)}`,
        x0,
        24,
      );
    }
    const x = x0 + (pos % 2) * (ANCHO + 6);
    const y = 28 + Math.floor(pos / 2) * (ALTO + 4);
    doc.addImage(new Uint8Array(mapas[i]), 'JPEG', x, y, ANCHO, ALTO);
  });
  return Buffer.from(doc.output('arraybuffer'));
}
