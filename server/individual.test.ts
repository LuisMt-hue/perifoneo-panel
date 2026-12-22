import { expect, test } from 'bun:test';
import JSZip from 'jszip';
import { createCanvas } from '@napi-rs/canvas';
import { generarDocxIndividual } from './docx-individual';
import { generarPdfIndividual } from './pdf';
import type { Dispositivo } from './queries';
import type { ReporteItemDia } from './reports';

const device = { id: 1, name: 'JUAN PRUEBA', uniqueId: '12345678', phone: '900000000', model: 'ABC 123' } as Dispositivo;
const dia = (dayStr: string, viajes: number, totalMinutes: number, totalKm: number, avgKmh: number): ReporteItemDia => ({
  date: dayStr.split('-').reverse().join('/'), dayStr, selected: true, viajes, totalMinutes,
  totalHours: Math.round(totalMinutes / 6) / 10, totalKm, avgKmh,
});
// Total: 2 días, 9 viajes, 275 min = 4 h 35 min, 31.8 km, 31.8 / (275/60) = 6.9 km/h
const dias = [dia('2026-10-27', 6, 215, 21.8, 6.1), dia('2026-10-28', 3, 60, 10, 10)];
const mapa = createCanvas(130, 80).toBuffer('image/jpeg');
const mapas = [mapa, mapa];

test('el Word individual trae datos del conductor, resumen total, resumen por día y la zona', async () => {
  const zip = await JSZip.loadAsync(await generarDocxIndividual('POCOLLAY', device, dias, mapas));
  const xml = await zip.file('word/document.xml')!.async('string');
  const celdas = [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('|');

  expect(celdas).toContain('Datos del conductor');
  expect(celdas).toContain('JUAN PRUEBA|12345678|900000000|POCOLLAY|ABC 123');
  expect(celdas).toContain('Resumen total del periodo');
  expect(celdas).toContain('2|9|4 h 35 min|31.8|6.9');
  expect(celdas).toContain('Resumen por día');
  expect(celdas).toContain('Fecha|Viajes|Tiempo|Km|Vel. media (km/h)');
  expect(celdas).toContain('27/10/2026|6|3 h 35 min|21.8|6.1');
  expect(celdas).toContain('28/10/2026|3|1 h|10.0|10.0');
  expect(celdas).toContain('TOTAL|9|4 h 35 min|31.8|6.9');
  expect(celdas).toContain('Imagen de la zona');
  expect(celdas).not.toContain('Resumen de participaciones');
  expect(Object.keys(zip.files).filter((f) => f.endsWith('.jpg'))).toHaveLength(2);
});

test('el PDF individual trae el resumen total y por día antes de los mapas', () => {
  const pdf = generarPdfIndividual('POCOLLAY', device, dias, mapas).toString('latin1');
  for (const t of ['Datos del conductor', 'Resumen total del periodo', 'Resumen por día', '27/10/2026', '3 h 35 min', '4 h 35 min', 'TOTAL', 'Imagen de la zona'])
    expect(pdf).toContain(`(${t}) Tj`);
});

test('el Word individual pone un solo mapa en cada hoja', async () => {
  const zip = await JSZip.loadAsync(await generarDocxIndividual('POCOLLAY', device, dias, mapas));
  const xml = await zip.file('word/document.xml')!.async('string');
  const hojas = xml.split('w:type="page"').slice(1); // la primera parte es el resumen

  expect(hojas).toHaveLength(2);
  for (const h of hojas) expect(h.match(/<w:drawing>/g)).toHaveLength(1);
});

test('el PDF individual pone un solo mapa en cada hoja', () => {
  const pdf = generarPdfIndividual('POCOLLAY', device, dias, mapas).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(3); // resumen + 1 por día
});
