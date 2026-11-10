import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SearchRemoveIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { LiveDevice } from '../types';
import LiveDeviceRow from './LiveDeviceRow';

interface LiveDeviceListProps {
  devices: LiveDevice[];
  selectedDeviceId: number | null;
  onSelectDevice: (device: LiveDevice) => void;
  onResetFilters?: () => void;
  cargando?: boolean;
}

export const LiveDeviceList: React.FC<LiveDeviceListProps> = ({
  devices,
  selectedDeviceId,
  onSelectDevice,
  onResetFilters,
  cargando = false,
}) => {
  if (cargando && devices.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-2 p-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (devices.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
        <HugeiconsIcon icon={SearchRemoveIcon} className="size-6" />
        <p className="text-xs font-medium">Sin dispositivos coincidentes</p>
        {onResetFilters && (
          <Button size="sm" onClick={onResetFilters}>
            Restablecer filtros
          </Button>
        )}
      </div>
    );
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="flex flex-col gap-1 p-2">
        {devices.map((device) => (
          <LiveDeviceRow
            key={device.id}
            device={device}
            isSelected={selectedDeviceId === device.id}
            onSelect={onSelectDevice}
          />
        ))}
      </div>
    </ScrollArea>
  );
};

export default React.memo(LiveDeviceList);
