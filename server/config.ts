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
  // Criterios anti-engaño: SOLO se aplican en el informe «General»
  filtros: {
    minKm: Number(process.env.FILTRO_MIN_KM || 0.25),         // distancia mínima de un viaje
    minMin: Number(process.env.FILTRO_MIN_MIN || 2),          // duración mínima (min)
    minKmh: Number(process.env.FILTRO_MIN_KMH || 1.5),        // velocidad media mínima
    maxKmh: Number(process.env.FILTRO_MAX_KMH || 45),         // velocidad media máxima
    maxAccuracyM: Number(process.env.FILTRO_MAX_ACCURACY_M || 100), // puntos menos precisos se descartan
  },
  // Alerta (no excluye nada): horas en movimiento de un día por encima de este límite
  alertaMaxHorasDia: Number(process.env.ALERTA_MAX_HORAS_DIA || 8),
  // Perú = UTC-5 fijo (sin horario de verano)
  tzOffsetHours: -5,
};
