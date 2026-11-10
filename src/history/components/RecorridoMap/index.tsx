import React, { useMemo } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon } from '@hugeicons/core-free-icons';
import MapaBase, { CENTRO_TACNA } from '../../../shared/components/map/MapaBase';
import CapaSectores from '../../../shared/components/map/CapaSectores';
import RutaBicolor from '../../../shared/components/map/RutaBicolor';
import RecorridoMapCamera from './RecorridoMapCamera';
import { formatearHora } from '../../../shared/utils/formato';
import type { PuntoRecorrido, Sector } from '../../../shared/types/perifoneo.types';

interface RecorridoMapProps {
  puntos: PuntoRecorrido[];
  sectoresFondo: Sector[];
  posicionActual: PuntoRecorrido | null;
  cargandoRuta: boolean;
  /** Cambiar este número fuerza un nuevo encuadre del mapa a todo el recorrido. */
  fitTrigger?: number;
}

/**
 * Mapa del detalle de recorrido: reusa MapaBase/CapaSectores/RutaBicolor tal cual
 * (ya son genéricos), y agrega fitBounds automático a la ruta del viaje seleccionado
 * (antes el mapa no ajustaba la cámara en absoluto).
 */
export const RecorridoMap: React.FC<RecorridoMapProps> = ({
  puntos,
  sectoresFondo,
  posicionActual,
  cargandoRuta,
  fitTrigger,
}) => {
  const centroMapa: [number, number] = puntos.length > 0 ? [puntos[0].lat, puntos[0].lon] : CENTRO_TACNA;

  const boundsToFit = useMemo(() => {
    if (puntos.length === 0) return null;
    return L.latLngBounds(puntos.map((p) => [p.lat, p.lon] as [number, number]));
  }, [puntos]);

  return (
    <div className="relative w-full h-full">
      <MapaBase centro={centroMapa} zoom={14}>
        <RecorridoMapCamera boundsToFit={boundsToFit} fitTrigger={fitTrigger} />
        {sectoresFondo.length > 0 && <CapaSectores sectores={sectoresFondo} />}
        {puntos.length > 0 && <RutaBicolor puntos={puntos} />}

        {posicionActual && posicionActual.lat != null && (
          <Marker position={[posicionActual.lat, posicionActual.lon]}>
            <Popup>
              <div className="text-xs">
                <p className="border-b pb-1 font-bold">Hora</p>
                <p className="font-mono">{formatearHora(posicionActual.device_time)}</p>
              </div>
            </Popup>
          </Marker>
        )}
      </MapaBase>

      {!cargandoRuta && puntos.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/50">
          <p className="rounded-lg border bg-card px-4 py-2 text-xs font-medium text-muted-foreground shadow-xs">
            Sin datos GPS para este rango
          </p>
        </div>
      )}

      {cargandoRuta && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/40">
          <HugeiconsIcon icon={Loading03Icon} className="size-7 animate-spin text-primary" />
        </div>
      )}
    </div>
  );
};

export default RecorridoMap;
