import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import { formatearDuracion } from '@/shared/utils/formato';
import { descargarInformeGeneral, obtenerResumenGeneral } from '../api';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Informe General: todos los perifoneadores en un rango de fechas, viajes de Traccar. */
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
    viajes: incluidas.reduce((a, p) => a + p.viajes, 0),
    minutos: incluidas.reduce((a, p) => a + p.minutos, 0),
    km: r1(incluidas.reduce((a, p) => a + p.km, 0)),
    alertas: incluidas.reduce((a, p) => a + p.alertas, 0),
    avgKmh: 0,
  };
  total.avgKmh = total.minutos > 0 ? r1(total.km / (total.minutos / 60)) : 0;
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

  /** Ranking en Excel: la tabla de resumen de las personas incluidas, de más a menos días trabajados. */
  const descargarExcel = () => {
    if (incluidas.length === 0) return;
    const ranking = [...incluidas].sort((a, b) => b.dias - a.dias || b.minutos - a.minutos || b.km - a.km);
    const fecha = (iso: string) => iso.split('-').reverse().join('/');
    const filas = [
      ['Ranking de perifoneadores por días trabajados'],
      [`Periodo: ${fecha(rango.desde)} al ${fecha(rango.hasta)}`],
      [],
      ['Puesto', 'Nombres y apellidos', 'Zona', 'Días', 'Viajes', 'Tiempo', 'Km', 'Vel. media (km/h)', 'Alertas'],
      ...ranking.map((p, i) => [i + 1, p.name, p.zona, p.dias, p.viajes, formatearDuracion(p.minutos), r1(p.km), r1(p.avgKmh), p.alertas]),
      ['', 'TOTAL', '', total.dias, total.viajes, formatearDuracion(total.minutos), total.km, total.avgKmh, total.alertas],
    ];
    const hoja = XLSX.utils.aoa_to_sheet(filas);
    hoja['!cols'] = [8, 38, 18, 8, 8, 14, 10, 18, 9].map((wch) => ({ wch }));
    hoja['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Ranking');
    XLSX.writeFile(libro, `Ranking_Perifoneo_${rango.desde}_${rango.hasta}.xlsx`);
  };

  return {
    rango, setRango, criterios: resumen?.criterios, personas, incluidas, total, paginasDetalle,
    excluidos, toggleExcluido, cargando, errorResumen, generando, error, generar, descargarExcel,
  };
}
