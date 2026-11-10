import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import { obtenerDispositivosTraccar } from '../../shared/services/traccarCatalog';
import { obtenerDiasReporte, descargarInformeDocx } from '../api';
import type { ReporteConfigState, ReporteItemDia } from '../types';

export function useReporteIndividual() {
  // Estado de configuración
  const [config, setConfig] = useState<ReporteConfigState>({
    deviceId: null,
    fechaInicio: '2026-10-24',
    fechaFin: '2026-10-31',
    diasSeleccionados: [],
  });

  const [generando, setGenerando] = useState(false);
  const [progresoMsg, setProgresoMsg] = useState('');

  // 1. Catálogo de dispositivos
  const { data: dispositivos = [], isLoading: cargandoDispositivos } = useQuery({
    queryKey: ['reportes', 'devices'],
    queryFn: obtenerDispositivosTraccar,
    staleTime: 10 * 60 * 1000,
  });

  // 2. Días con actividad del rango (calculados en el backend desde la BD)
  const {
    data: diasConDatos = [],
    isLoading: cargandoViajes,
    refetch: recargarViajes,
  } = useQuery({
    queryKey: ['reportes', 'dias', config.deviceId, config.fechaInicio, config.fechaFin],
    queryFn: () => obtenerDiasReporte(config.deviceId!, config.fechaInicio, config.fechaFin),
    enabled: !!config.deviceId && !!config.fechaInicio && !!config.fechaFin,
  });

  const diasDisponibles: ReporteItemDia[] = diasConDatos.map((d) => ({
    ...d,
    selected: config.diasSeleccionados.includes(d.dayStr),
  }));

  const toggleDiaSeleccionado = (dayStr: string) => {
    setConfig((prev) => {
      const exists = prev.diasSeleccionados.includes(dayStr);
      let nextList = exists
        ? prev.diasSeleccionados.filter((d) => d !== dayStr)
        : [...prev.diasSeleccionados, dayStr];
      if (nextList.length > 6) {
        nextList = nextList.slice(0, 6);
      }
      return { ...prev, diasSeleccionados: nextList };
    });
  };

  const seleccionarTodosLosDias = () => {
    const primeros6 = diasDisponibles.slice(0, 6).map((d) => d.dayStr);
    setConfig((prev) => ({ ...prev, diasSeleccionados: primeros6 }));
  };

  // El backend arma mapas y .docx; aquí solo se pide y se descarga
  const generarReporteDocx = async () => {
    if (!config.deviceId) {
      alert('Por favor selecciona un perifoneador');
      return;
    }
    const dias = diasDisponibles.filter((d) => d.selected).map((d) => d.dayStr);
    if (dias.length === 0) {
      alert('Por favor selecciona al menos 1 día (máximo 6 para una hoja)');
      return;
    }

    try {
      setGenerando(true);
      setProgresoMsg('Generando informe en el servidor...');
      const { blob, filename } = await descargarInformeDocx(config.deviceId, dias);
      saveAs(blob, filename);
    } catch (err: any) {
      console.error('Error generando reporte:', err);
      alert(`Error al generar el reporte: ${err?.message || err}`);
    } finally {
      setGenerando(false);
      setProgresoMsg('');
    }
  };

  return {
    config,
    setConfig,
    dispositivos,
    cargandoDispositivos,
    diasDisponibles,
    cargandoViajes,
    recargarViajes,
    toggleDiaSeleccionado,
    seleccionarTodosLosDias,
    generando,
    progresoMsg,
    generarReporteDocx,
  };
}
