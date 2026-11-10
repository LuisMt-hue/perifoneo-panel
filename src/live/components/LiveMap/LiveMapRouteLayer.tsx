import React from 'react';
import { Marker, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon } from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { LiveDevice } from '../../types';

interface LiveMapRouteLayerProps {
  visible: boolean;
  selectedDevice: LiveDevice | null;
  rutaDispositivo: [number, number][];
}

/**
 * Trazo del "recorrido en tiempo real" del dispositivo seleccionado sobre el mapa.
 * Debe renderizarse dentro de <MapContainer>.
 */
export const LiveMapRouteLayer: React.FC<LiveMapRouteLayerProps> = ({
  visible,
  selectedDevice,
  rutaDispositivo,
}) => {
  if (!visible || !selectedDevice || rutaDispositivo.length <= 1) return null;

  return (
    <>
      {/* Resplandor exterior suave */}
      <Polyline
        positions={rutaDispositivo}
        pathOptions={{
          color: '#3b82f6',
          weight: 8,
          opacity: 0.28,
          lineCap: 'round',
          lineJoin: 'round',
        }}
      />
      {/* Línea principal trazada */}
      <Polyline
        positions={rutaDispositivo}
        pathOptions={{
          color: '#2563eb',
          weight: 4,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        }}
      />
      {/* Marcador del punto de partida del recorrido */}
      <Marker
        position={rutaDispositivo[0]}
        icon={L.divIcon({
          className: 'custom-route-start-marker',
          html: `<div class="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-success text-white font-bold text-3xs shadow-md border border-white/80 pointer-events-none">
                   <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
                   <span>INICIO</span>
                 </div>`,
          iconSize: [46, 18],
          iconAnchor: [23, 9],
        })}
        interactive={false}
      />
    </>
  );
};

interface LiveMapRouteIndicatorProps {
  visible: boolean;
  selectedDevice: LiveDevice | null;
  distanciaTotalKm: number;
  puntosCount: number;
  cargandoRuta: boolean;
  onAjustarRuta: () => void;
}

/**
 * Indicador flotante superior estilo Traccar con el resumen del recorrido en curso.
 * Es UI de overlay, se renderiza fuera de <MapContainer>.
 */
export const LiveMapRouteIndicator: React.FC<LiveMapRouteIndicatorProps> = ({
  visible,
  selectedDevice,
  distanciaTotalKm,
  puntosCount,
  cargandoRuta,
  onAjustarRuta,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-auto absolute left-1/2 top-16 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-xl border bg-card/90 px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200 lg:top-3">
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="size-2 animate-pulse rounded-full bg-primary" />
        <span className="hidden font-semibold sm:inline">
          Recorrido en vivo:
        </span>
      </div>

      {selectedDevice ? (
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="max-w-[120px] truncate font-medium sm:max-w-none">
            {selectedDevice.conductor || selectedDevice.name}
          </span>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {distanciaTotalKm.toFixed(1)} km
          </Badge>
          <span className="hidden shrink-0 font-mono text-3xs text-muted-foreground md:inline">
            · {puntosCount} pts
          </span>
          {puntosCount > 0 && (
            <Button variant="secondary" size="xs" onClick={onAjustarRuta} title="Encuadrar toda la ruta en pantalla">
              Encuadrar
            </Button>
          )}
        </div>
      ) : (
        <span className="truncate text-2xs text-muted-foreground">
          Selecciona un perifoneador en el panel
        </span>
      )}

      {cargandoRuta && (
        <HugeiconsIcon icon={Loading03Icon} className="ml-0.5 size-3.5 shrink-0 animate-spin text-primary" />
      )}
    </div>
  );
};
