import mysql from 'mysql2/promise';
import { config } from './config';

export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  timezone: 'Z',
  dateStrings: true, // fixtime llega como 'YYYY-MM-DD HH:MM:SS' (UTC), sin conversiones
});
