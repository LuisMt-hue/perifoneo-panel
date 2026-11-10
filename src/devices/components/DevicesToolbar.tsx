import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Settings02Icon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { EstadoToggle } from '@/components/estado-toggle';
import { MobileFilterSheet } from '@/components/mobile-filter-sheet';
import { SearchInput } from '@/components/search-input';
import type { DeviceFilterState } from '../types';

interface DevicesToolbarProps {
  filters: DeviceFilterState;
  onFilterChange: (filters: DeviceFilterState) => void;
  counts: {
    total: number;
    activos: number;
    detenidos: number;
    desconectados: number;
    deshabilitados: number;
  };
  onOpenCreateDevice: () => void;
  onOpenManageLists: () => void;
}

export const DevicesToolbar: React.FC<DevicesToolbarProps> = ({
  filters,
  onFilterChange,
  counts,
  onOpenCreateDevice,
  onOpenManageLists,
}) => {
  const handleEstadoChange = (estadoFiltro: DeviceFilterState['estadoFiltro']) =>
    onFilterChange({ ...filters, estadoFiltro });
  const handleToggleDeshabilitados = () =>
    onFilterChange({ ...filters, soloDeshabilitados: !filters.soloDeshabilitados });

  const activeSheetFilterCount = [filters.estadoFiltro !== 'TODOS', filters.soloDeshabilitados].filter(Boolean).length;

  const estadoToggle = (
    <EstadoToggle<DeviceFilterState['estadoFiltro']>
      value={filters.estadoFiltro}
      onChange={handleEstadoChange}
      fallback="TODOS"
      options={[
        { value: 'TODOS', kind: 'todos', count: counts.total },
        { value: 'ACTIVO', kind: 'activo', count: counts.activos },
        { value: 'DETENIDO', kind: 'detenido', count: counts.detenidos },
        { value: 'DESCONECTADO', kind: 'desconectado', count: counts.desconectados },
      ]}
    />
  );

  const deshabilitadosButton = (
    <Button
      variant={filters.soloDeshabilitados ? 'destructive' : 'outline'}
      className="h-8 gap-1.5"
      onClick={handleToggleDeshabilitados}
    >
      <HugeiconsIcon icon={filters.soloDeshabilitados ? ViewOffIcon : ViewIcon} />
      Deshabilitados ({counts.deshabilitados})
    </Button>
  );

  return (
    <div className="flex shrink-0 flex-col gap-3 border-b p-4">
      <div className="flex items-center gap-2 sm:gap-3">
        <SearchInput
          className="min-w-0 flex-1 lg:w-96 lg:flex-none"
          value={filters.search}
          onChange={(search) => onFilterChange({ ...filters, search })}
          placeholder="Buscar por nombre, DNI, celular, grupo, base, sector..."
        />

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" className="h-8" onClick={onOpenManageLists} title="Gestionar grupos y bases">
            <HugeiconsIcon icon={Settings02Icon} />
            <span className="hidden sm:inline">Grupos y bases</span>
          </Button>
          <Button className="h-8" onClick={onOpenCreateDevice} title="Registrar un nuevo perifoneador en Traccar">
            <HugeiconsIcon icon={Add01Icon} />
            <span className="hidden sm:inline">Nuevo dispositivo</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <MobileFilterSheet activeCount={activeSheetFilterCount} className="lg:hidden">
          <Field>
            <FieldLabel>Estado</FieldLabel>
            {estadoToggle}
          </Field>
          {deshabilitadosButton}
        </MobileFilterSheet>

        <div className="hidden lg:block">{estadoToggle}</div>
        <div className="ml-auto hidden lg:block">{deshabilitadosButton}</div>
      </div>
    </div>
  );
};

export default DevicesToolbar;
