import React, { useCallback, useMemo, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  Clock01Icon,
  Compass01Icon,
  Download01Icon,
  Loading03Icon,
  PrinterIcon,
  Route01Icon,
} from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { obtenerDuracionSegundos } from './api';
import { useDetalleRecorridoBase } from './hooks/useDetalleRecorridoBase';
import { useViajeSeleccionado } from './hooks/useViajeSeleccionado';
import ViajesSidebar from './components/ViajesSidebar';
import RecorridoMap from './components/RecorridoMap';
import ReproductorRuta from '../shared/components/map/ReproductorRuta';
import { formatearFecha, formatearDuracion, hoy } from '../shared/utils/formato';
import { exportarGPX } from '../shared/utils/gpx';
import type { PuntoRecorrido } from '../shared/types/perifoneo.types';
import type { TraccarReportTrip } from './api';

/**
 * Detalle de Recorrido: sidebar con los viajes (trips) del rango seleccionado en la
 * tabla de Historial, como tarjetas de selección múltiple. Sin ninguna marcada se ve
 * el recorrido completo del rango; al marcar una o más, el mapa, el resumen (tiempo +
 * km) y el reproductor punto-a-punto se acotan a la combinación de esos viajes.
 *
 * Todo el contenido cabe en una sola pantalla (sin scroll de página): el `<main>` de
 * `MainLayout` ya está acotado a `100vh - header`, así que aquí se reparte ese alto
 * fijo con flexbox (`flex-1 min-h-0`) en vez de alturas mínimas forzadas. Solo la
 * lista de viajes del sidebar puede scrollear internamente si hay muchos.
 */
export const DetalleRecorridoPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const fechaLegacy = queryParams.get('fecha');
  const desde = queryParams.get('desde') || fechaLegacy || hoy();
  const hasta = queryParams.get('hasta') || fechaLegacy || hoy();

  const deviceId = Number(id);

  const [posicionActual, setPosicionActual] = useState<PuntoRecorrido | null>(null);
  const onPosicionCambio = useCallback((p: PuntoRecorrido) => setPosicionActual(p), []);
  const [fitTrigger, setFitTrigger] = useState(0);
  const handleEncuadrar = useCallback(() => setFitTrigger(Date.now()), []);

  const { dispositivo, sectorInfo, sectoresFondo, trips, fromISO, toISO, cargandoTrips, cargandoCatalogos } =
    useDetalleRecorridoBase(deviceId, desde, hasta);

  const {
    selectedTripKeys,
    selectedTrips,
    toggleTrip,
    selectAll,
    clearSelection,
    puntos,
    reproductorKey,
    cargandoRuta,
  } = useViajeSeleccionado(deviceId, trips, sectorInfo.geofenceId, fromISO, toISO);

  const handleToggleTrip = (trip: TraccarReportTrip) => {
    toggleTrip(trip);
    setPosicionActual(null);
  };

  const handleClearSelection = () => {
    clearSelection();
    setPosicionActual(null);
  };

  const handleSelectAll = () => {
    selectAll();
    setPosicionActual(null);
  };

  // Resumen: tiempo total y km totales de los viajes seleccionados (todos, por
  // defecto) — reacciona en vivo a cada deselección, incluyendo bajar a cero.
  const resumenRango = useMemo(() => {
    const segundos = selectedTrips.reduce((acc, t) => acc + obtenerDuracionSegundos(t), 0);
    const distanciaKm = selectedTrips.reduce((acc, t) => acc + (t.distance || 0), 0) / 1000;
    return { minutosTotales: Math.round(segundos / 60), distanciaKm };
  }, [selectedTrips]);

  const nombreDispositivo = dispositivo?.name || `Dispositivo #${deviceId}`;
  const rangoLabel = desde === hasta ? formatearFecha(desde) : `${formatearFecha(desde)} – ${formatearFecha(hasta)}`;

  if (cargandoCatalogos || cargandoTrips) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-muted-foreground">
        <HugeiconsIcon icon={Loading03Icon} className="size-7 animate-spin text-primary" />
        <span className="text-xs font-medium">Cargando viajes desde Traccar...</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background p-3 sm:p-4">
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-3">
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Button variant="outline" size="icon-lg" onClick={() => navigate('/historial')} aria-label="Regresar al historial de recorridos" title="Regresar al historial">
            <HugeiconsIcon icon={ArrowLeft01Icon} />
          </Button>

          <div className="min-w-0">
            <h1 className="flex items-center gap-1.5 truncate text-sm font-bold tracking-tight">
              <HugeiconsIcon icon={Compass01Icon} className="size-4 shrink-0 text-primary" />
              <span className="truncate">{nombreDispositivo}</span>
            </h1>
            <p className="truncate text-2xs text-muted-foreground">
              {sectorInfo.sectorNombre || 'Sin sector asignado'} · <span className="font-mono">{rangoLabel}</span>
            </p>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="h-8 gap-1.5 px-2.5 font-mono text-xs tabular-nums">
              <HugeiconsIcon icon={Clock01Icon} className="text-success" />
              {formatearDuracion(resumenRango.minutosTotales)}
            </Badge>
            <Badge variant="outline" className="h-8 gap-1.5 px-2.5 font-mono text-xs tabular-nums">
              <HugeiconsIcon icon={Route01Icon} className="text-primary" />
              {resumenRango.distanciaKm.toFixed(1)} km
            </Badge>

            <Button
              variant="outline"
              className="h-8"
              disabled={puntos.length === 0}
              onClick={() => exportarGPX(puntos, `${nombreDispositivo}_${selectedTrips[0]?.startTime || desde}`)}
              aria-label="Descargar recorrido en formato GPX"
            >
              <HugeiconsIcon icon={Download01Icon} />
              <span className="hidden sm:inline">GPX</span>
            </Button>

            <Button variant="outline" className="no-print h-8" onClick={() => window.print()} aria-label="Imprimir informe de recorrido">
              <HugeiconsIcon icon={PrinterIcon} />
              <span className="hidden sm:inline">Imprimir</span>
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          <ViajesSidebar
            trips={trips}
            selectedTripKeys={selectedTripKeys}
            onToggleTrip={handleToggleTrip}
            onSelectAll={handleSelectAll}
            onClearSelection={handleClearSelection}
            cargando={cargandoTrips}
          />

          <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border shadow-xs">
            <RecorridoMap
              puntos={puntos}
              sectoresFondo={sectoresFondo}
              posicionActual={posicionActual}
              cargandoRuta={cargandoRuta}
              fitTrigger={fitTrigger}
            />
          </div>
        </div>

        {puntos.length > 0 && (
          <div className="shrink-0">
            <ReproductorRuta
              key={reproductorKey}
              puntos={puntos}
              onPosicionCambio={onPosicionCambio}
              onEncuadrar={handleEncuadrar}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default DetalleRecorridoPage;
