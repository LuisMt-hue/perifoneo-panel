import React, { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BatteryFullIcon,
  BatteryChargingIcon,
  Cancel01Icon,
  Clock01Icon,
  Copy01Icon,
  DashboardSpeed01Icon,
  Location01Icon,
  Shield01Icon,
  SmartPhone01Icon,
  Target02Icon,
  Tick02Icon,
  UserIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from '@/components/ui/card';
import { StatusDot } from '@/components/status-dot';
import type { LiveDevice } from '../types';

interface LiveStatusCardProps {
  device: LiveDevice;
  onClose: () => void;
  onFocusDevice?: (device: LiveDevice) => void;
}

const Metric: React.FC<{ icon: IconSvgElement; label: string; children: React.ReactNode }> = ({
  icon,
  label,
  children,
}) => (
  <div className="flex flex-col rounded-lg bg-muted/50 p-2">
    <span className="flex items-center gap-1 text-3xs font-semibold uppercase text-muted-foreground">
      <HugeiconsIcon icon={icon} className="size-3" />
      {label}
    </span>
    <span className="mt-0.5 truncate font-mono text-xs font-bold tabular-nums">{children}</span>
  </div>
);

const Row: React.FC<{ icon: IconSvgElement; label: string; children: React.ReactNode }> = ({ icon, label, children }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="flex items-center gap-1.5 text-muted-foreground">
      <HugeiconsIcon icon={icon} className="size-3" />
      {label}
    </span>
    {children}
  </div>
);

/** Inspector flotante del dispositivo seleccionado en el mapa en vivo. */
export const LiveStatusCard: React.FC<LiveStatusCardProps> = ({ device, onClose, onFocusDevice }) => {
  const [copiado, setCopiado] = useState(false);
  const { name, uniqueId, placa, conductor, telefono, sector, categoria, velocidadKmh, bateria, enCarga, ultimaActualizacion, estado, lat, lon } =
    device;

  const handleCopiarCoords = () => {
    if (lat !== null && lon !== null) {
      navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  return (
    <div className="absolute inset-x-3 bottom-3 z-30 md:left-[21.5rem] md:right-auto md:w-96 lg:left-[22.5rem]">
      <Card size="sm" className="bg-card/95 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StatusDot estado={estado} className="size-2.5" />
            <span className="truncate">{conductor || name}</span>
            {placa && (
              <Badge variant="outline" className="font-mono">
                {placa}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            DNI: {uniqueId}
            {categoria ? ` · ${categoria}` : ''}
          </CardDescription>
          <CardAction className="flex gap-0.5">
            {onFocusDevice && (
              <Button variant="ghost" size="icon" title="Centrar en el mapa" onClick={() => onFocusDevice(device)}>
                <HugeiconsIcon icon={Target02Icon} />
              </Button>
            )}
            <Button variant="ghost" size="icon" title="Cerrar detalle" onClick={onClose}>
              <HugeiconsIcon icon={Cancel01Icon} />
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-1.5">
            <Metric icon={DashboardSpeed01Icon} label="Velocidad">
              {velocidadKmh} <span className="text-3xs font-normal text-muted-foreground">km/h</span>
            </Metric>
            <Metric icon={enCarga ? BatteryChargingIcon : BatteryFullIcon} label="Batería">
              {bateria !== null ? `${bateria}%` : 'N/D'}
            </Metric>
            <Metric icon={Clock01Icon} label="Reporte">
              {ultimaActualizacion}
            </Metric>
          </div>

          <div className="flex flex-col gap-1.5 border-t pt-2.5 text-xs">
            <Row icon={UserIcon} label="Conductor">
              <span className="font-medium">{conductor || name}</span>
            </Row>
            {telefono && (
              <Row icon={SmartPhone01Icon} label="Teléfono">
                <a href={`tel:${telefono}`} className="font-mono text-primary hover:underline">
                  {telefono}
                </a>
              </Row>
            )}
            {sector && (
              <Row icon={Shield01Icon} label="Sector asignado">
                <span className="font-semibold text-primary">{sector}</span>
              </Row>
            )}
            {lat !== null && lon !== null && (
              <Row icon={Location01Icon} label="Coordenadas">
                <Button variant="ghost" size="xs" className="gap-1 font-mono" onClick={handleCopiarCoords}>
                  {lat.toFixed(4)}, {lon.toFixed(4)}
                  <HugeiconsIcon icon={copiado ? Tick02Icon : Copy01Icon} className={copiado ? 'text-success' : ''} />
                </Button>
              </Row>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default React.memo(LiveStatusCard);
