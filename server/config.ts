export const config = {
  port: Number(process.env.PORT || 3000),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3307),
    user: process.env.DB_USER || 'reportes',
    password: process.env.DB_PASSWORD || 'reportes',
    database: process.env.DB_NAME || 'traccar',
  },
  // Traccar HTTP (para validar sesión y hacer proxy de /api/*)
  traccarUrl: (process.env.TRACCAR_URL || 'http://localhost:8082').replace(/\/+$/, ''),
  cartoKey: process.env.CARTO_KEY || '',
  distDir: process.env.DIST_DIR || './dist',
  tilesCacheDir: process.env.TILES_CACHE_DIR || './.cache/tiles',
  templatePath: process.env.TEMPLATE_PATH || './public/plantilla_informe_base.docx',
  // Zona que se escribe en el informe individual cuando la persona no tiene grupo
  zonaDefecto: process.env.ZONA_DEFECTO || 'TACNA CERCADO',
  // Perú = UTC-5 fijo (sin horario de verano)
  tzOffsetHours: -5,
};
