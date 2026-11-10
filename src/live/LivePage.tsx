import React, { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Alert02Icon, ListViewIcon, MapsLocation01Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLiveTracking } from './hooks/useLiveTracking';
import { useLiveFilters } from './hooks/useLiveFilters';
import LiveMap from './components/LiveMap';
import LiveSidebar from './components/LiveSidebar';
import LiveStatusCard from './components/LiveStatusCard';
import LiveMapFilters from './components/LiveMapFilters';
import type { LiveDevice } from './types';

export const LivePage: React.FC = () => {
  const [vistaMovil, setVistaMovil] = useState<'mapa' | 'lista'>('mapa');
  const [focusTrigger, setFocusTrigger] = useState<number>(0);

  const {
    devices,
    geofences,
    selectedDeviceId,
    selectedDevice,
    setSelectedDeviceId,
    socketConectado,
    cargando,
    error,
    recargar,
  } = useLiveTracking();

  const filterProps = useLiveFilters(devices, geofences);

  const handleSelectDevice = (device: LiveDevice) => {
    setSelectedDeviceId(device.id);
    setFocusTrigger(Date.now());
    setVistaMovil('mapa');
  };

  const handleFocusDevice = (device: LiveDevice) => {
    setSelectedDeviceId(device.id);
    setFocusTrigger(Date.now());
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-muted">
      {error && (
        <Alert variant="destructive" className="absolute left-1/2 top-3 z-40 w-auto max-w-[90%] -translate-x-1/2 bg-card shadow-xl">
          <HugeiconsIcon icon={Alert02Icon} />
          <AlertDescription>{error}</AlertDescription>
          <AlertAction>
            <Button size="xs" variant="outline" onClick={recargar}>
              Reintentar
            </Button>
          </AlertAction>
        </Alert>
      )}

      <div className="absolute inset-0 z-0">
        <LiveMap
          devices={filterProps.filteredDevices}
          geofences={geofences}
          selectedDevice={selectedDevice}
          focusTrigger={focusTrigger}
          onSelectDevice={handleSelectDevice}
        />
      </div>

      <LiveMapFilters filterProps={filterProps} geofences={geofences} devices={devices} />

      <LiveSidebar
        selectedDeviceId={selectedDeviceId}
        onSelectDevice={handleSelectDevice}
        filterProps={filterProps}
        socketConectado={socketConectado}
        cargando={cargando}
        visibleOnMobile={vistaMovil === 'lista'}
      />

      {selectedDevice && (
        <LiveStatusCard
          device={selectedDevice}
          onClose={() => setSelectedDeviceId(null)}
          onFocusDevice={handleFocusDevice}
        />
      )}

      {/* Alternador móvil mapa/lista; se oculta con un dispositivo seleccionado (la tarjeta ocupa esa zona). */}
      {!selectedDevice && (
        <Tabs
          value={vistaMovil}
          onValueChange={(v) => setVistaMovil(v as 'mapa' | 'lista')}
          className="absolute bottom-5 left-1/2 z-30 -translate-x-1/2 md:hidden"
        >
          <TabsList className="shadow-xl">
            <TabsTrigger value="mapa" className="gap-1.5 px-3">
              <HugeiconsIcon icon={MapsLocation01Icon} />
              Mapa
            </TabsTrigger>
            <TabsTrigger value="lista" className="gap-1.5 px-3">
              <HugeiconsIcon icon={ListViewIcon} />
              Lista
              <Badge variant="secondary" className="font-mono tabular-nums">
                {filterProps.counts.visibles}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}
    </div>
  );
};

export default LivePage;
