import React, { useState } from 'react';
import {
  FileText,
  Calendar,
  User,
  Download,
  CheckCircle2,
  Loader2,
  Sparkles,
  Info,
} from 'lucide-react';
import { useReporteIndividual } from './hooks/useReporteIndividual';

export const ReportesPage: React.FC = () => {
  const {
    config,
    setConfig,
    dispositivos,
    cargandoDispositivos,
    diasDisponibles,
    cargandoViajes,
    toggleDiaSeleccionado,
    seleccionarTodosLosDias,
    generando,
    progresoMsg,
    generarReporteDocx,
  } = useReporteIndividual();

  const [busqueda, setBusqueda] = useState('');

  const dispFiltrados = dispositivos.filter(
    (d) =>
      d.name.toLowerCase().includes(busqueda.toLowerCase()) ||
      d.uniqueId.includes(busqueda)
  );

  const selectedDevice = dispositivos.find((d) => d.id === config.deviceId);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-zinc-50 overflow-y-auto">
      {/* Header del módulo estilo Apple UI */}
      <div className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-20">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
              <FileText size={18} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-zinc-900 tracking-tight">
                Módulo de Reportes Oficiales
              </h1>
              <p className="text-xs text-zinc-500">
                Generador de informes de perifoneo con fotos de recorridos por día y auditoría anti-engaño
              </p>
            </div>
          </div>
        </div>

        {/* Botón de Generar y Descargar */}
        <div className="flex items-center gap-3">
          {progresoMsg && (
            <div className="flex items-center gap-2 text-xs text-blue-600 font-medium animate-pulse">
              <Loader2 size={14} className="animate-spin" />
              <span>{progresoMsg}</span>
            </div>
          )}
          <button
            onClick={generarReporteDocx}
            disabled={generando || !config.deviceId || config.diasSeleccionados.length === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {generando ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Generando Informe...</span>
              </>
            ) : (
              <>
                <Download size={15} />
                <span>Descargar Informe Word (.docx)</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: Configuración del Reporte */}
        <div className="lg:col-span-5 space-y-5">
          {/* Tarjeta 1: Selección de Persona */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                <User size={14} className="text-blue-600" />
                1. Seleccionar Perifoneador
              </label>
              {selectedDevice && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-200">
                  ID: {selectedDevice.uniqueId}
                </span>
              )}
            </div>

            <input
              type="text"
              placeholder="Buscar por nombre o DNI..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 mb-2"
            />

            <div className="max-h-48 overflow-y-auto divide-y divide-zinc-100 border border-zinc-100 rounded-xl">
              {cargandoDispositivos ? (
                <div className="p-4 text-center text-xs text-zinc-400">Cargando personal...</div>
              ) : dispFiltrados.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-400">No se encontraron perifoneadores</div>
              ) : (
                dispFiltrados.map((d) => {
                  const isSelected = config.deviceId === d.id;
                  return (
                    <button
                      key={d.id}
                      onClick={() => setConfig((prev) => ({ ...prev, deviceId: d.id, diasSeleccionados: [] }))}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50 text-blue-900 font-semibold' : 'hover:bg-zinc-50 text-zinc-700'
                      }`}
                    >
                      <div className="truncate mr-2">
                        <p className="truncate font-medium">{d.name}</p>
                        <p className="text-[10px] text-zinc-400">DNI: {d.uniqueId} | Tel: {d.phone || 'S/N'}</p>
                      </div>
                      {isSelected && <CheckCircle2 size={14} className="text-blue-600 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Tarjeta 2: Selección de Rango de Fechas */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
            <label className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5 mb-3">
              <Calendar size={14} className="text-blue-600" />
              2. Periodo a Consultar
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-zinc-500 mb-1 block">Desde</span>
                <input
                  type="date"
                  value={config.fechaInicio}
                  onChange={(e) => setConfig((prev) => ({ ...prev, fechaInicio: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <span className="text-[11px] text-zinc-500 mb-1 block">Hasta</span>
                <input
                  type="date"
                  value={config.fechaFin}
                  onChange={(e) => setConfig((prev) => ({ ...prev, fechaFin: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Tarjeta 3: Configuración Anti-Engaño Informativa */}
          <div className="bg-linear-to-br from-blue-500/5 to-indigo-500/5 rounded-2xl border border-blue-200/60 p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <Sparkles size={14} className="text-blue-600" />
              <span className="text-xs font-bold text-blue-900">Auditoría Anti-Engaño Activa</span>
            </div>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              El motor matemático descarta automáticamente pausas ficticias con GPS encendido, viajes menores a 250m o
              velocidades promedio menores a 1.5 km/h para asegurar horas computadas reales.
            </p>
          </div>
        </div>

        {/* Columna Derecha: Selección de Días y Vista Previa */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-blue-600" />
                  3. Días Trabajados a Incluir en el Informe
                </h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Selecciona exactamente hasta 6 días para que entren uniformemente en la hoja
                </p>
              </div>

              {diasDisponibles.length > 0 && (
                <button
                  onClick={seleccionarTodosLosDias}
                  className="text-xs text-blue-600 hover:text-blue-700 font-semibold px-2.5 py-1 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  Primeros 6
                </button>
              )}
            </div>

            {/* Lista de Días */}
            {!config.deviceId ? (
              <div className="py-12 text-center text-zinc-400 text-xs flex flex-col items-center gap-2">
                <Info size={24} className="text-zinc-300" />
                <span>Selecciona un perifoneador en el panel izquierdo para cargar sus días</span>
              </div>
            ) : cargandoViajes ? (
              <div className="py-12 text-center text-zinc-500 text-xs flex flex-col items-center gap-2">
                <Loader2 size={24} className="animate-spin text-blue-600" />
                <span>Consultando historial y calculando recorridos válidos...</span>
              </div>
            ) : diasDisponibles.length === 0 ? (
              <div className="py-12 text-center text-zinc-400 text-xs">
                No se registraron viajes válidos en el rango de fechas seleccionado.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-3 pb-1 border-b border-zinc-100">
                  <span>Día</span>
                  <span>Mañana (00–12h)</span>
                  <span>Tarde (12–24h)</span>
                  <span>Total Día</span>
                </div>

                {diasDisponibles.map((dia) => {
                  const isChecked = config.diasSeleccionados.includes(dia.dayStr);
                  return (
                    <div
                      key={dia.dayStr}
                      onClick={() => toggleDiaSeleccionado(dia.dayStr)}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                        isChecked
                          ? 'border-blue-500 bg-blue-50/50 shadow-2xs'
                          : 'border-zinc-200/80 hover:border-zinc-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                        />
                        <div>
                          <p className="font-bold text-zinc-900">{dia.date}</p>
                          <p className="text-[10px] text-zinc-400">{dia.dayStr}</p>
                        </div>
                      </div>

                      {/* Mañana */}
                      <div className="text-center">
                        <span className="text-[11px] font-medium text-blue-700">
                          {dia.manana.active ? `${dia.manana.interval}` : '-'}
                        </span>
                        <p className="text-[10px] text-zinc-400">
                          {dia.manana.active ? `${dia.manana.hours}h | ${dia.manana.km}km` : 'Sin actividad'}
                        </p>
                      </div>

                      {/* Tarde */}
                      <div className="text-center">
                        <span className="text-[11px] font-medium text-amber-700">
                          {dia.tarde.active ? `${dia.tarde.interval}` : '-'}
                        </span>
                        <p className="text-[10px] text-zinc-400">
                          {dia.tarde.active ? `${dia.tarde.hours}h | ${dia.tarde.km}km` : 'Sin actividad'}
                        </p>
                      </div>

                      {/* Total */}
                      <div className="text-right">
                        <span className="font-bold text-zinc-900">{dia.totalHours} h</span>
                        <p className="text-[10px] text-zinc-500">{dia.totalKm} km</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Resumen del reporte a generar */}
            {config.diasSeleccionados.length > 0 && (
              <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-zinc-500">Días seleccionados para el Word:</span>{' '}
                  <span className="font-bold text-zinc-900">{config.diasSeleccionados.length} / 6</span>
                </div>
                <div className="text-right">
                  <span className="text-zinc-500">Horas Totales:</span>{' '}
                  <span className="font-bold text-blue-600">
                    {Math.round(
                      diasDisponibles
                        .filter((d) => config.diasSeleccionados.includes(d.dayStr))
                        .reduce((acc, d) => acc + d.totalHours, 0) * 10
                    ) / 10}{' '}
                    h
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportesPage;
