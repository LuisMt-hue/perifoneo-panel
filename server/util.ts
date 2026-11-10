import { config } from './config';
export const horaPeruDe = (ms: number) => new Date(ms + config.tzOffsetHours * 3_600_000).getUTCHours();
