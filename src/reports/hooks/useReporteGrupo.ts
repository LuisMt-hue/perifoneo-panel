import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import { descargarInformeGrupo, obtenerGruposReporte, obtenerResumenGrupo } from '../api';

export function useReporteGrupo() {
  const [grupoId, setGrupoId] = useState<number | null>(null);
  const [rango, setRango] = useState({ desde: '2026-10-24', hasta: '2026-10-31' });
  const [excluidos, setExcluidos] = useState<number[]>([]);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const { data: grupos = [], isLoading: cargandoGrupos, isError: errorGrupos } = useQuery({
    queryKey: ['reportes', 'grupos'],
    queryFn: obtenerGruposReporte,
    staleTime: 10 * 60 * 1000,
  });

  const { data: resumen, isLoading: cargandoResumen, isError: errorResumen } = useQuery({
    queryKey: ['reportes', 'grupo-resumen', grupoId, rango.desde, rango.hasta],
    queryFn: () => obtenerResumenGrupo(grupoId!, rango.desde, rango.hasta),
    enabled: grupoId != null,
  });

  const personas = resumen?.personas ?? [];
  const incluidas = personas.filter((p) => p.dias > 0 && !excluidos.includes(p.id));
  const total = {
    dias: incluidas.reduce((a, p) => a + p.dias, 0),
    horas: Math.round(incluidas.reduce((a, p) => a + p.horas, 0) * 10) / 10,
    km: Math.round(incluidas.reduce((a, p) => a + p.km, 0) * 10) / 10,
  };

  // 4 mapas por hoja, por persona
  const paginasDetalle = incluidas.reduce((a, p) => a + Math.ceil(p.dias / 4), 0);

  const elegirGrupo = (id: number) => {
    setGrupoId(id);
    setExcluidos([]);
  };
  const toggleExcluido = (id: number) =>
    setExcluidos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const generar = async () => {
    if (grupoId == null || incluidas.length === 0) return;
    try {
      setGenerando(true);
      setError('');
      const { blob, filename } = await descargarInformeGrupo(grupoId, rango.desde, rango.hasta, excluidos);
      saveAs(blob, filename);
    } catch (err: any) {
      console.error('Error generando informe de grupo:', err);
      setError(err?.message || String(err));
    } finally {
      setGenerando(false);
    }
  };

  return {
    grupos, cargandoGrupos, errorGrupos, grupoId, elegirGrupo, rango, setRango,
    personas, incluidas, total, paginasDetalle, excluidos, toggleExcluido,
    cargandoResumen, errorResumen, generando, error, generar,
  };
}
