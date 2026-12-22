/** bun scripts/sectores/generar.ts [distrito] — genera una foto por sector. */
import { loadImage } from '@napi-rs/canvas';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { renderSector, validar, type Mapa } from './render';

const RAIZ = join(import.meta.dir, '..', '..');
const ORIGEN = join(RAIZ, 'armedreport', 'sectors');
const DATOS = join(import.meta.dir, 'datos');

const hasta = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));
const ESPERADOS: Record<string, string[]> = {
  'alto-de-la-alianza': hasta(5),
  'ciudad-nueva': hasta(5),
  'gregorio-albarracin': hasta(18),
  pocollay: hasta(10),
  'tacna-cercado': hasta(18),
};

const filtro = process.argv[2];
const mapas: Mapa[] = [];
for (const f of (await readdir(DATOS)).filter((f) => f.endsWith('.json')).sort()) {
  const m = (await Bun.file(join(DATOS, f)).json()) as Mapa;
  if (!filtro || m.distrito === filtro) mapas.push(m);
}
if (!mapas.length) throw new Error(`Sin datos${filtro ? ` para ${filtro}` : ''}`);

// Se valida todo antes de escribir nada
const fuentes = new Map<Mapa, Buffer>();
const tamanos = new Map<Mapa, { w: number; h: number }>();
for (const m of mapas) {
  const buf = Buffer.from(await Bun.file(join(ORIGEN, m.imagen)).arrayBuffer());
  const img = await loadImage(buf);
  fuentes.set(m, buf);
  tamanos.set(m, { w: img.width, h: img.height });
}
validar(mapas, (m) => tamanos.get(m)!, ESPERADOS);

let total = 0;
for (const m of mapas) {
  const dir = join(ORIGEN, 'individuales', m.distrito);
  await mkdir(dir, { recursive: true });
  for (const [sector, puntos] of Object.entries(m.sectores)) {
    await Bun.write(join(dir, `${m.distrito}_sector-${sector}.jpeg`), await renderSector(fuentes.get(m)!, puntos, sector, m.etiqueta));
    total++;
  }
}
console.log(`${total} imágenes generadas`);
