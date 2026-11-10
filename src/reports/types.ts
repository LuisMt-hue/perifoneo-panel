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
