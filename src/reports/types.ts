export interface ReporteItemDia {
  date: string;       // DD/MM/AAAA
  dayStr: string;     // YYYY-MM-DD
  selected: boolean;
  manana: {
    interval: string;
    hours: number;
    km: number;
    active: boolean;
  };
  tarde: {
    interval: string;
    hours: number;
    km: number;
    active: boolean;
  };
  totalHours: number;
  totalKm: number;
  alerta?: boolean; // solo informe General: horas del día por encima del límite
}

export interface ReporteConfigState {
  deviceId: number | null;
  fechaInicio: string;  // YYYY-MM-DD
  fechaFin: string;     // YYYY-MM-DD
  diasSeleccionados: string[]; // array de YYYY-MM-DD (máximo 6 para una hoja)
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
  horas: number;
  km: number;
  diasElegidos: string[]; // YYYY-MM-DD
}

export interface ResumenGrupo {
  grupo: { id: number; name: string };
  personas: PersonaResumen[];
}

/** Viajes que el informe General no contó por los criterios de filtrado. */
export interface Excluidos {
  viajes: number;
  km: number;
  horas: number;
  motivos: Partial<Record<'distancia' | 'duracion' | 'lento' | 'rapido', number>>;
}

/** Fila de resumen de una persona en el informe General (ya filtrada). */
export interface PersonaGeneral extends PersonaResumen {
  zona: string;
  alertas: number;
  excluidos: Excluidos;
}

/** Umbrales aplicados por el servidor en el informe General. */
export interface CriteriosGeneral {
  minKm: number;
  minMin: number;
  minKmh: number;
  maxKmh: number;
  maxAccuracyM: number;
  alertaMaxHorasDia: number;
}

export interface ResumenGeneral {
  criterios: CriteriosGeneral;
  personas: PersonaGeneral[];
}
