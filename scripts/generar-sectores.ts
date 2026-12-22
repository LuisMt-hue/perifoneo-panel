/**
 * Genera server/data/sectores.json a partir del registro de perifoneo en Excel:
 *   personas: DNI -> distrito y sectores (columnas SECTOR / NOMBRE / DNI)
 *   zonas:    distrito -> sector -> zona (asociación/urbanización), responsable y número (tabla al costado: SECTOR NN | ASOCIACION | ...)
 * Uso: bun scripts/generar-sectores.ts ["armedreport/REGISTRO ... .xlsx"]
 */
import * as XLSX from 'xlsx';

const archivo = process.argv[2] ?? 'armedreport/REGISTRO DE EQUIPO DE PERIFONEO POR DISTRITO FINAL - sandro.xlsx';
// Hoja del Excel -> carpeta de imágenes (armedreport/sectors/individuales/<distrito>)
const DISTRITOS: [RegExp, string][] = [
  [/ALTO DE LA ALIANZA/i, 'alto-de-la-alianza'],
  [/CIUDAD NUEVA/i, 'ciudad-nueva'],
  [/POCOLLAY/i, 'pocollay'],
  [/^GAL$|GREGORIO/i, 'gregorio-albarracin'],
  [/CERCADO/i, 'tacna-cercado'],
];

const wb = XLSX.read(await Bun.file(archivo).arrayBuffer());
const out: Record<string, { distrito: string; nombre: string; sectores: number[] }> = {};
const zonas: Record<string, Record<string, { zona: string; responsable: string; telefono: string }>> = {};
const limpiar = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

for (const hoja of wb.SheetNames) {
  const distrito = DISTRITOS.find(([re]) => re.test(hoja.trim()))?.[1];
  if (!distrito) continue;
  const filas = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[hoja], { header: 1, raw: false, defval: '' });
  const iCab = filas.findIndex((f) => f.some((c) => String(c).trim() === 'SECTOR') && f.some((c) => String(c).trim() === 'DNI'));
  if (iCab < 0) continue;
  const cab = filas[iCab].map((c) => String(c).trim());
  const cSector = cab.indexOf('SECTOR');
  const cNombre = cab.indexOf('NOMBRE');
  const cDni = cab.indexOf('DNI');
  // Tabla de zonas al costado: una celda «SECTOR NN» seguida de asociación, responsable y número
  for (const f of filas) {
    f.forEach((c, j) => {
      const m = /^SECTOR\s+(\d+)$/i.exec(limpiar(c));
      if (!m || !limpiar(f[j + 1])) return;
      (zonas[distrito] ??= {})[String(Number(m[1]))] = {
        zona: limpiar(f[j + 1]),
        responsable: limpiar(f[j + 2]),
        telefono: limpiar(f[j + 3]).replace(/\D/g, ''),
      };
    });
  }
  let sector = 0;
  for (const f of filas.slice(iCab + 1)) {
    const s = Number(String(f[cSector]).trim());
    if (Number.isInteger(s) && s > 0) sector = s;
    // En filas de continuación (otro turno del mismo sector) el nombre y el DNI pueden estar desplazados:
    // se busca el primer número de 7-9 cifras de la fila a partir de la columna del nombre
    let dni = String(f[cDni] ?? '').replace(/\D/g, '');
    let nombre = String(f[cNombre] ?? '').trim();
    if (!/^\d{7,8}$/.test(dni)) {
      const j = f.findIndex((c, k) => k > cSector && /^\d{7,8}$/.test(String(c).replace(/\s/g, '')));
      if (j < 0) continue;
      dni = String(f[j]).replace(/\D/g, '');
      nombre = String(f[j - 1] ?? '').trim();
    }
    if (!sector) continue;
    const k = dni.replace(/^0+/, '');
    const e = (out[k] ??= { distrito, nombre, sectores: [] });
    if (e.distrito === distrito && !e.sectores.includes(sector)) e.sectores.push(sector);
  }
}
for (const e of Object.values(out)) e.sectores.sort((a, b) => a - b);
await Bun.write('server/data/sectores.json', JSON.stringify({ personas: out, zonas }, null, 2) + '\n');
const nZonas = Object.values(zonas).reduce((a, z) => a + Object.keys(z).length, 0);
console.log(`${Object.keys(out).length} personas y ${nZonas} zonas de sector -> server/data/sectores.json`);
