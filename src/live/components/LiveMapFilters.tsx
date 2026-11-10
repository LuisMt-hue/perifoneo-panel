import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Location01Icon,
  RefreshIcon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EstadoToggle } from '@/components/estado-toggle';
import { SearchInput } from '@/components/search-input';
import { MobileFilterSheet } from '@/components/mobile-filter-sheet';
import { MultiSelect } from '@/components/multi-select';
import type { TraccarGeofence, LiveDevice } from '../types';
import type { UseLiveFiltersReturn } from '../hooks/useLiveFilters';

interface LiveMapFiltersProps {
  filterProps: UseLiveFiltersReturn;
  geofences: TraccarGeofence[];
  devices: LiveDevice[];
}

type EstadoFiltro = UseLiveFiltersReturn['filters']['estadoFiltro'];

/** Barra flotante de filtros del mapa en vivo (escritorio en línea; móvil en hoja inferior). */
export const LiveMapFilters: React.FC<LiveMapFiltersProps> = ({ filterProps, geofences, devices }) => {
  const {
    filters,
    setBusqueda,
    setOcultarDesconectados,
    setEstadoFiltro,
    toggleGeofenceId,
    clearGeofenceIds,
    setSectorFiltro,
    limpiarFiltros,
    hayFiltrosActivos,
    counts,
  } = filterProps;

  const sectoresDisponibles = React.useMemo(() => {
    const set = new Set<string>();
    for (const d of devices) if (d.sector) set.add(d.sector);
    return Array.from(set).sort();
  }, [devices]);

  const opcionesZonas = React.useMemo(
    () => geofences.map((g) => ({ value: g.id, label: g.name })),
    [geofences],
  );

  const activeSheetFilterCount = [
    filters.geofenceIds.length > 0,
    filters.sectorFiltro !== 'TODOS',
    filters.estadoFiltro !== 'TODOS',
    filters.ocultarDesconectados,
  ].filter(Boolean).length;

  const estadoToggle = (
    <EstadoToggle<EstadoFiltro>
      value={filters.estadoFiltro}
      onChange={setEstadoFiltro}
      fallback="TODOS"
      options={[
        { value: 'TODOS', kind: 'todos', count: counts.visibles },
        { value: 'ACTIVOS', kind: 'activo', count: counts.activos },
        { value: 'DETENIDOS', kind: 'detenido', count: counts.detenidos },
        { value: 'DESCONECTADOS', kind: 'desconectado', count: counts.desconectados },
      ]}
    />
  );

  const sectorSelect = (
    <Select value={filters.sectorFiltro} onValueChange={(v) => setSectorFiltro(v ?? 'TODOS')}>
      <SelectTrigger className="w-full lg:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="TODOS">Todos los sectores</SelectItem>
        {sectoresDisponibles.map((s) => (
          <SelectItem key={s} value={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const ocultarButton = (
    <Button
      variant={filters.ocultarDesconectados ? 'default' : 'outline'}
      className="h-8 gap-1.5"
      onClick={() => setOcultarDesconectados((prev) => !prev)}
    >
      <HugeiconsIcon icon={filters.ocultarDesconectados ? ViewOffIcon : ViewIcon} />
      {filters.ocultarDesconectados ? 'Sin desconectados' : 'Todos'}
    </Button>
  );

  return (
    <div className="absolute left-3 top-3 z-20 md:left-[21.5rem] lg:left-[22.5rem]">
      <div className="flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 rounded-xl border bg-card/90 p-1.5 shadow-lg backdrop-blur-md">
        <SearchInput
          className="w-36 shrink-0 sm:w-44 lg:w-52"
          value={filters.busqueda}
          onChange={setBusqueda}
          placeholder="Buscar chofer o DNI..."
        />

        <div className="hidden items-center gap-1.5 lg:flex">
          {geofences.length > 0 && (
            <MultiSelect
              icon={<HugeiconsIcon icon={Location01Icon} />}
              label="Zonas"
              options={opcionesZonas}
              selectedValues={filters.geofenceIds}
              onToggle={(v) => toggleGeofenceId(Number(v))}
              onClear={clearGeofenceIds}
              placeholder="Buscar zona..."
            />
          )}
          {geofences.length === 0 && sectoresDisponibles.length > 0 && sectorSelect}
          {estadoToggle}
          {ocultarButton}
          {hayFiltrosActivos && (
            <Button variant="destructive" className="h-8 gap-1" onClick={limpiarFiltros} title="Restablecer filtros">
              <HugeiconsIcon icon={RefreshIcon} />
              Limpiar
            </Button>
          )}
        </div>

        <MobileFilterSheet activeCount={activeSheetFilterCount} className="shrink-0 lg:hidden">
          {geofences.length > 0 && (
            <Field>
              <FieldLabel>Zona</FieldLabel>
              <MultiSelect
                icon={<HugeiconsIcon icon={Location01Icon} />}
                label={filters.geofenceIds.length > 0 ? 'Zonas seleccionadas' : 'Todas las zonas'}
                options={opcionesZonas}
                selectedValues={filters.geofenceIds}
                onToggle={(v) => toggleGeofenceId(Number(v))}
                onClear={clearGeofenceIds}
                placeholder="Buscar zona..."
                variant="block"
              />
            </Field>
          )}
          {geofences.length === 0 && sectoresDisponibles.length > 0 && (
            <Field>
              <FieldLabel>Sector</FieldLabel>
              {sectorSelect}
            </Field>
          )}
          <Field>
            <FieldLabel>Estado</FieldLabel>
            {estadoToggle}
          </Field>
          {ocultarButton}
          {hayFiltrosActivos && (
            <Button variant="destructive" onClick={limpiarFiltros}>
              <HugeiconsIcon icon={RefreshIcon} />
              Limpiar filtros
            </Button>
          )}
        </MobileFilterSheet>
      </div>
    </div>
  );
};

export default React.memo(LiveMapFilters);
