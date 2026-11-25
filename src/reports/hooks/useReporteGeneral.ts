import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import { descargarInformeGeneral, obtenerResumenGeneral } from '../api';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Informe General: todos los perifoneadores en un rango de fechas, con los criterios de filtrado del servidor. */
export function useReporteGeneral() {
  const [rango, setRango] = useState({ desde: '2026-10-24', hasta: '2026-10-31' });
  const [excluidos, setExcluidos] = useState<number[]>([]);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const { data: resumen, isLoading: cargando, isError: errorResumen } = useQuery({
    queryKey: ['reportes', 'general-resumen', rango.desde, rango.hasta],
    queryFn: () => obtenerResumenGeneral(rango.desde, rango.hasta),
  });

  const personas = resumen?.personas ?? [];
  const incluidas = personas.filter((p) => p.dias > 0 && !excluidos.includes(p.id));
  const total = {
    dias: incluidas.reduce((a, p) => a + p.dias, 0),
    horas: r1(incluidas.reduce((a, p) => a + p.horas, 0)),
    km: r1(incluidas.reduce((a, p) => a + p.km, 0)),
    alertas: incluidas.reduce((a, p) => a + p.alertas, 0),
    excluidoViajes: incluidas.reduce((a, p) => a + p.excluidos.viajes, 0),
    excluidoKm: r1(incluidas.reduce((a, p) => a + p.excluidos.km, 0)),
  };
  // 4 mapas por hoja, por persona
  const paginasDetalle = incluidas.reduce((a, p) => a + Math.ceil(p.dias / 4), 0);

  const toggleExcluido = (id: number) =>
    setExcluidos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const generar = async () => {
    if (incluidas.length === 0) return;
    try {
      setGenerando(true);
      setError('');
      const { blob, filename } = await descargarInformeGeneral(rango.desde, rango.hasta, excluidos);
      saveAs(blob, filename);
    } catch (err: any) {
      console.error('Error generando informe general:', err);
      setError(err?.message || String(err));
    } finally {
      setGenerando(false);
    }
  };

  return {
    rango, setRango, criterios: resumen?.criterios, personas, incluidas, total, paginasDetalle,
    excluidos, toggleExcluido, cargando, errorResumen, generando, error, generar,
  };
}
