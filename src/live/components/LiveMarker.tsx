import React, { useMemo } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import type { LiveDevice } from '../types';

interface LiveMarkerProps {
  device: LiveDevice;
  isSelected: boolean;
  onSelect: (device: LiveDevice) => void;
}

export const LiveMarker: React.FC<LiveMarkerProps> = ({ device, isSelected, onSelect }) => {
  if (device.lat === null || device.lon === null) return null;

  const icon = useMemo(() => {
    const { estado, rumbo, enMovimiento } = device;

    let colorBg = 'bg-muted-foreground';
    let ringColor = 'ring-muted-foreground/40';
    let pingColor = 'bg-muted-foreground';

    if (estado === 'ACTIVO') {
      colorBg = 'bg-success';
      ringColor = 'ring-success/50';
      pingColor = 'bg-success';
    } else if (estado === 'DETENIDO') {
      colorBg = 'bg-warning';
      ringColor = 'ring-warning/50';
      pingColor = 'bg-warning';
    }

    const selectedRing = isSelected ? 'ring-4 ring-primary shadow-lg scale-110' : 'ring-2';

    // Si está en movimiento, dibujamos una flecha con rumbo de orientación
    const innerContent = enMovimiento
      ? `<div style="transform: rotate(${rumbo}deg);" class="flex items-center justify-center w-full h-full text-white transition-transform duration-300">
           <svg class="w-3.5 h-3.5 fill-current drop-shadow-xs" viewBox="0 0 24 24">
             <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
           </svg>
         </div>`
      : `<div class="w-2 h-2 rounded-full bg-white shadow-xs"></div>`;

    const html = `
      <div class="relative flex items-center justify-center cursor-pointer transition-transform duration-200">
        ${
          estado === 'ACTIVO'
            ? `<span class="animate-ping pointer-events-none absolute inline-flex h-6 w-6 rounded-full ${pingColor} opacity-70"></span>`
            : ''
        }
        <div class="w-6 h-6 rounded-full ${colorBg} ${ringColor} ${selectedRing} shadow-md flex items-center justify-center relative z-10 transition-all">
          ${innerContent}
        </div>
      </div>
    `;

    return L.divIcon({
      className: 'custom-live-marker',
      html,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
  }, [device, isSelected]);

  return (
    <Marker
      position={[device.lat, device.lon]}
      icon={icon}
      eventHandlers={{
        click: () => onSelect(device),
      }}
    >
      <Tooltip direction="top" offset={[0, -12]} opacity={0.95}>
        <div className="flex flex-col gap-0.5 px-1 py-0.5 text-xs font-medium text-popover-foreground">
          <div className="flex items-center gap-1.5 font-semibold">
            <span>{device.conductor || device.name}</span>
            {device.placa && (
              <span className="rounded bg-muted px-1 font-mono text-3xs text-muted-foreground">
                {device.placa}
              </span>
            )}
          </div>
          <span className="font-mono text-2xs text-muted-foreground">
            {device.velocidadKmh} km/h
          </span>
        </div>
      </Tooltip>
    </Marker>
  );
};

export default React.memo(LiveMarker);
