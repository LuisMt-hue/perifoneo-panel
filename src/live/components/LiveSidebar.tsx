import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { LiveDevice } from '../types';
import type { UseLiveFiltersReturn } from '../hooks/useLiveFilters';
import LiveDeviceList from './LiveDeviceList';

interface LiveSidebarProps {
  selectedDeviceId: number | null;
  onSelectDevice: (device: LiveDevice) => void;
  filterProps: UseLiveFiltersReturn;
  socketConectado: boolean;
  cargando: boolean;
  visibleOnMobile: boolean;
}

/** Panel flotante con la lista de dispositivos del mapa en vivo. */
export const LiveSidebar: React.FC<LiveSidebarProps> = ({
  selectedDeviceId,
  onSelectDevice,
  filterProps,
  socketConectado,
  cargando,
  visibleOnMobile,
}) => {
  return (
    <aside
      className={cn(
        'absolute inset-y-0 left-0 z-20 flex w-full flex-col overflow-hidden border-r bg-card/95 shadow-xl backdrop-blur-md transition-transform duration-300 sm:w-80 md:inset-y-3 md:left-3 md:rounded-xl md:border',
        visibleOnMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
      )}
    >
      <div className="flex items-center justify-between border-b px-3.5 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Dispositivos</h2>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {filterProps.counts.visibles}
          </Badge>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <span className={cn('size-1.5 rounded-full', socketConectado ? 'animate-pulse bg-success' : 'bg-warning')} />
          {socketConectado ? 'En vivo' : 'Reconectando'}
        </Badge>
      </div>

      <LiveDeviceList
        devices={filterProps.filteredDevices}
        selectedDeviceId={selectedDeviceId}
        onSelectDevice={onSelectDevice}
        onResetFilters={filterProps.limpiarFiltros}
        cargando={cargando}
      />
    </aside>
  );
};

export default React.memo(LiveSidebar);
