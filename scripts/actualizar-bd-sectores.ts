/**
 * Pasa a la base de datos de Traccar los sectores y zonas del Excel (server/data/sectores.json, ver generar-sectores.ts):
 *  - tabla pf_sector_zona: distrito, sector, zona (asociación/urbanización), responsable y teléfono
 *  - atributos de cada dispositivo que figura en el registro (por DNI): «sector» (p. ej. "01, 02") y, si sus
 *    sectores tienen zona en el Excel, «zona». Los demás atributos se conservan.
 * Uso: bun scripts/actualizar-bd-sectores.ts [--aplicar]   (sin --aplicar solo muestra los cambios)
 */
import type { RowDataPacket } from 'mysql2';
import { pool } from '../server/db';
import { registroPersona, zonaDeSector } from '../server/zonas';
import registro from '../server/data/sectores.json';

const aplicar = process.argv.includes('--aplicar');
const zonas = registro.zonas as Record<string, Record<string, { zona: string; responsable: string; telefono: string }>>;

if (aplicar) {
  await pool.query(`CREATE TABLE IF NOT EXISTS pf_sector_zona (
    distrito VARCHAR(64) NOT NULL,
    sector INT NOT NULL,
    zona VARCHAR(255) NOT NULL,
    responsable VARCHAR(255) NULL,
    telefono VARCHAR(32) NULL,
    PRIMARY KEY (distrito, sector)
  ) DEFAULT CHARSET = utf8mb4`);
  for (const [distrito, porSector] of Object.entries(zonas))
    for (const [sector, z] of Object.entries(porSector))
      await pool.query(
        `INSERT INTO pf_sector_zona (distrito, sector, zona, responsable, telefono) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE zona = VALUES(zona), responsable = VALUES(responsable), telefono = VALUES(telefono)`,
        [distrito, Number(sector), z.zona, z.responsable || null, z.telefono || null],
      );
}
console.log(`pf_sector_zona: ${Object.values(zonas).reduce((a, z) => a + Object.keys(z).length, 0)} sectores con zona`);

const [devs] = await pool.query<RowDataPacket[]>('SELECT id, name, uniqueid, attributes FROM tc_devices');
let cambios = 0;
for (const d of devs) {
  const reg = registroPersona(String(d.uniqueid));
  if (!reg || !reg.sectores.length) continue;
  let attrs: Record<string, unknown> = {};
  try {
    attrs = d.attributes ? JSON.parse(d.attributes) : {};
  } catch {
    // atributos inválidos: se reemplazan
  }
  const sector = reg.sectores.map((n) => String(n).padStart(2, '0')).join(', ');
  const zona = reg.sectores
    .map((n) => {
      const z = zonaDeSector(reg.distrito, n);
      return z ? `Sector ${String(n).padStart(2, '0')}: ${z}` : null;
    })
    .filter(Boolean)
    .join(' | ');
  const nuevos = { ...attrs, sector, ...(zona ? { zona } : {}) };
  if (JSON.stringify(nuevos) === JSON.stringify(attrs)) continue;
  cambios++;
  console.log(`${String(d.uniqueid).padEnd(9)} ${String(d.name).slice(0, 32).padEnd(32)} sector=${sector}${zona ? `  zona=${zona}` : ''}`);
  if (aplicar) await pool.query('UPDATE tc_devices SET attributes = ? WHERE id = ?', [JSON.stringify(nuevos), d.id]);
}
console.log(`${cambios} dispositivos ${aplicar ? 'actualizados' : 'por actualizar (ejecuta con --aplicar)'}`);
await pool.end();
