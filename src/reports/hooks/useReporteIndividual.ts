import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import { obtenerDispositivosTraccar } from '../../shared/services/traccarCatalog';
import { obtenerDiasReporte, descargarInformeIndividual } from '../api';
import type { ReporteConfigState, ReporteItemDia } from '../types';

/** Igual que MAX_DIAS_INDIVIDUAL del servidor (un mapa a hoja completa por día). */
const MAX_DIAS_INFORME = 120;

export function useReporteIndividual() {
  // Estado de configuración
  const [config, setConfig] = useState<ReporteConfigState>({
    deviceId: null,
    fechaInicio: '2026-10-24',
    fechaFin: '2026-10-31',
    diasSeleccionados: [],
    incluirResumen: true,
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
      const nextList = exists
        ? prev.diasSeleccionados.filter((d) => d !== dayStr)
        : [...prev.diasSeleccionados, dayStr];
      return { ...prev, diasSeleccionados: nextList };
    });
  };

  const seleccionarTodosLosDias = () => {
    setConfig((prev) => ({ ...prev, diasSeleccionados: diasDisponibles.map((d) => d.dayStr) }));
  };

  // El backend arma mapas y .docx; aquí solo se pide y se descarga
  const generarReporte = async (formato: 'docx' | 'pdf') => {
    if (!config.deviceId) {
      alert('Por favor selecciona un perifoneador');
      return;
    }
    const dias = diasDisponibles.filter((d) => d.selected).map((d) => d.dayStr);
    if (dias.length === 0) {
      alert('Por favor selecciona al menos 1 día');
      return;
    }
    if (dias.length > MAX_DIAS_INFORME) {
      alert(`Seleccionaste ${dias.length} días; el máximo por informe es ${MAX_DIAS_INFORME}. Acorta el periodo o desmarca algunos días.`);
      return;
    }

    try {
      setGenerando(true);
      setProgresoMsg('Generando informe en el servidor...');
      const { blob, filename } = await descargarInformeIndividual(config.deviceId, dias, formato, config.incluirResumen);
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
    generarReporte,
  };
}
