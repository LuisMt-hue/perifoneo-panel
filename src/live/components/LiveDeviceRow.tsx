import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BatteryChargingIcon,
  BatteryEmptyIcon,
  BatteryFullIcon,
  Clock01Icon,
} from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { StatusDot } from '@/components/status-dot';
import { cn } from '@/lib/utils';
import type { LiveDevice } from '../types';

interface LiveDeviceRowProps {
  device: LiveDevice;
  isSelected: boolean;
  onSelect: (device: LiveDevice) => void;
}

export const LiveDeviceRow: React.FC<LiveDeviceRowProps> = ({ device, isSelected, onSelect }) => {
  const { name, uniqueId, placa, conductor, sector, velocidadKmh, bateria, enCarga, ultimaActualizacion, estado } =
    device;

  const bateriaIcon = enCarga ? BatteryChargingIcon : bateria !== null && bateria <= 20 ? BatteryEmptyIcon : BatteryFullIcon;
  const bateriaColor = enCarga ? 'text-success' : bateria !== null && bateria <= 20 ? 'text-destructive' : 'text-muted-foreground';

  return (
    <button
      type="button"
      onClick={() => onSelect(device)}
      data-active={isSelected}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors hover:bg-muted/60',
        isSelected && 'border-primary/40 bg-primary/10 hover:bg-primary/10',
      )}
    >
      <StatusDot estado={estado} className="size-2.5" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold">{conductor || name}</span>
          {placa && (
            <Badge variant="outline" className="font-mono">
              {placa}
            </Badge>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-1 truncate text-2xs text-muted-foreground">
          <span className={cn('truncate', sector && 'font-medium text-primary')}>
            {sector || (conductor ? name : uniqueId)}
          </span>
          <span>·</span>
          <HugeiconsIcon icon={Clock01Icon} className="size-2.5 shrink-0" />
          <span className="shrink-0">{ultimaActualizacion}</span>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge variant={velocidadKmh > 0 ? 'default' : 'secondary'} className="font-mono tabular-nums">
          {velocidadKmh} km/h
        </Badge>
        {bateria !== null && (
          <span className={cn('flex items-center gap-0.5 font-mono text-3xs tabular-nums', bateriaColor)}>
            <HugeiconsIcon icon={bateriaIcon} className="size-3" />
            {bateria}%
          </span>
        )}
      </div>
    </button>
  );
};

export default React.memo(LiveDeviceRow);
