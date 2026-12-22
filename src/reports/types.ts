export interface ReporteItemDia {
  date: string;       // DD/MM/AAAA
  dayStr: string;     // YYYY-MM-DD
  selected: boolean;
  viajes: number;
  totalHours: number;
  totalMinutes: number;
  totalKm: number;
  avgKmh: number;     // velocidad media (km/h)
  alerta?: boolean; // solo informe General: horas del día por encima del límite
}

export interface ReporteConfigState {
  deviceId: number | null;
  fechaInicio: string;  // YYYY-MM-DD
  fechaFin: string;     // YYYY-MM-DD
  diasSeleccionados: string[]; // array de YYYY-MM-DD (máximo 6 para una hoja)
  /** Incluir en el informe las tablas «Resumen total del periodo» y «Resumen por día». */
  incluirResumen: boolean;
}

export interface ReporteGeneradoData {
  device: {
    id: number;
    name: string;
    uniqueId: string;
    phone: string;
    base: string;
    placa: string;
  };
  periodoStr: string;
  fechaEmision: string;
  diasTotales: number;
  horasTotales: number;
  kmTotales: number;
  dias: ReporteItemDia[];
}

/** Grupo de Traccar con personas (informe por grupo). */
export interface GrupoReporte {
  id: number;
  name: string;
  personas: number;
}

/** Fila de resumen de una persona dentro de un grupo. */
export interface PersonaResumen {
  id: number;
  name: string;
  uniqueId: string;
  phone: string;
  dias: number;   // días con actividad incluidos en el informe
  viajes: number;
  horas: number;
  minutos: number;
  km: number;
  avgKmh: number; // velocidad media (km/h)
  diasElegidos: string[]; // YYYY-MM-DD
}

export interface ResumenGrupo {
  grupo: { id: number; name: string };
  personas: PersonaResumen[];
}

/** Fila de resumen de una persona en el informe General. */
export interface PersonaGeneral extends PersonaResumen {
  zona: string;
  alertas: number;
}

/** Parámetros del informe General. */
export interface CriteriosGeneral {
  alertaMaxHorasDia: number;
}

export interface ResumenGeneral {
  criterios: CriteriosGeneral;
  personas: PersonaGeneral[];
}
