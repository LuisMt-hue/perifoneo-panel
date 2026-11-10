import JSZip from 'jszip';
import { config } from './config';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';

const MUESTRAS = [
  'M: 08:54–09:05 (0.2 h, 3.4 km)   |   T: 12:23–23:59 (5.5 h, 58.0 km)',
  'M: 05:33–12:05 (4.0 h, 35.4 km)   |   T: 13:13–23:45 (4.1 h, 27.1 km)',
  'M: 08:05–09:43 (1.6 h, 10.7 km)   |   T: 12:30–23:56 (5.2 h, 57.3 km)',
  'M: 09:38–09:48 (0.2 h, 4.2 km)   |   T: 14:43–23:53 (3.9 h, 46.5 km)',
  'M: 08:06–12:23 (1.3 h, 11.2 km)   |   T: 15:01–23:57 (3.2 h, 46.2 km)',
  'M: 08:43–12:05 (0.4 h, 5.1 km)   |   T: 12:20–00:00 (5.7 h, 73.8 km)',
];

const esc = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

/** Rellena la plantilla Word (imágenes y textos) y devuelve el .docx. */
export async function generarDocx(device: Dispositivo, dias: ReporteItemDia[], mapas: Buffer[]): Promise<Buffer> {
  const zip = await JSZip.loadAsync(await Bun.file(config.templatePath).arrayBuffer());

  for (let i = 0; i < 6; i++) {
    const img = mapas[i] ?? mapas[0];
    if (img) zip.file(`word/media/image${i + 1}.png`, img);
  }

  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('Plantilla inválida: falta word/document.xml');
  let xml = await docFile.async('string');

  const periodo = `${dias[0].date} al ${dias[dias.length - 1].date}`;
  xml = xml
    .replaceAll('HAROLD SMITH PEÑA VICENTE', esc(device.name))
    .replaceAll('72530698', esc(device.uniqueId))
    .replaceAll('948111058', esc(device.phone || 'S/N'))
    .replaceAll('24/10/2026 al 31/10/2026', esc(periodo))
    .replaceAll('24/10 al 31/10/2026', esc(periodo));

  dias.slice(0, 6).forEach((d, i) => {
    const m = d.manana.active ? `M: ${d.manana.interval} (${d.manana.hours} h, ${d.manana.km} km)` : 'M: -';
    const t = d.tarde.active ? `T: ${d.tarde.interval} (${d.tarde.hours} h, ${d.tarde.km} km)` : 'T: -';
    xml = xml.replace(MUESTRAS[i], esc(`${m}   |   ${t}`));
  });

  zip.file('word/document.xml', xml);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
