import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpDownIcon,
  Delete02Icon,
  PencilEdit01Icon,
  Layers01Icon,
  Loading03Icon,
  SearchRemoveIcon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { GrupoBadge, SectorBadge } from '@/components/device-badges';
import { StatusDot } from '@/components/status-dot';
import { TablePagination } from '@/components/table-pagination';
import { cn } from '@/lib/utils';
import type { ManagedDevice } from '../types';
import { DEVICE_TABLE_COLUMNS, type DeviceColumnDef } from '../constants';
import { formatearDuracionDesde } from '../../shared/utils/formato';

interface DevicesTableProps {
  devices: ManagedDevice[];
  selectedIds: Set<number>;
  onToggleSeleccion: (id: number) => void;
  onSeleccionarTodos: () => void;
  onDeseleccionarTodo: () => void;
  onOpenEditModal: (device: ManagedDevice) => void;
  onEliminarDispositivo: (device: ManagedDevice) => void;
  onOpenBulkEdit: () => void;
  sortConfig: { key: string; direction: 'asc' | 'desc' };
  onSortChange: (key: string) => void;
  paginaActual: number;
  totalPaginas: number;
  onCambiarPagina: (pag: number) => void;
  filasPorPagina: number;
  onCambiarFilasPorPagina: (num: number) => void;
  totalRegistros: number;
  cargando: boolean;
}

const EmptyState: React.FC<{ cargando: boolean }> = ({ cargando }) =>
  cargando ? (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-muted-foreground">
      <HugeiconsIcon icon={Loading03Icon} className="size-6 animate-spin text-primary" />
      <span className="text-xs font-medium">Cargando dispositivos desde Traccar...</span>
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-16 text-center text-muted-foreground">
      <HugeiconsIcon icon={SearchRemoveIcon} className="size-6" />
      <p className="text-xs font-semibold text-foreground">No se encontraron dispositivos coincidentes</p>
      <p className="text-2xs">Prueba modificando los términos de búsqueda o los filtros activos.</p>
    </div>
  );

/**
 * Tabla de dispositivos (shadcn Table). Orden y paginación vienen controlados por
 * `useDevicesSortAndPagination`; la edición pasa por `DeviceEditModal`.
 */
export const DevicesTable: React.FC<DevicesTableProps> = ({
  devices,
  selectedIds,
  onToggleSeleccion,
  onSeleccionarTodos,
  onDeseleccionarTodo,
  onOpenEditModal,
  onEliminarDispositivo,
  onOpenBulkEdit,
  sortConfig,
  onSortChange,
  paginaActual,
  totalPaginas,
  onCambiarPagina,
  filasPorPagina,
  onCambiarFilasPorPagina,
  totalRegistros,
  cargando,
}) => {
  const todosSeleccionados = devices.length > 0 && devices.every((d) => selectedIds.has(d.id));

  const renderCell = (device: ManagedDevice, col: DeviceColumnDef) => {
    switch (col.key) {
      case 'name':
        return (
          <div className="flex items-center gap-2" title={`${device.estado} · ${formatearDuracionDesde(device.lastUpdate)}`}>
            <StatusDot estado={device.estado} />
            <span className="truncate font-medium">{device.name}</span>
          </div>
        );
      case 'uniqueId':
        return <span className="font-mono text-muted-foreground">{device.uniqueId}</span>;
      case 'phone':
        return <span className="font-mono text-muted-foreground">{device.phone || '—'}</span>;
      case 'groupId':
        return <GrupoBadge grupo={device.grupoNombre} />;
      case 'base': {
        const base = device.attributes?.base || '';
        return (
          <span className="block max-w-40 truncate text-muted-foreground" title={base || undefined}>
            {base || '—'}
          </span>
        );
      }
      case 'sector':
        return <SectorBadge sector={device.attributes?.sector} />;
      default:
        return null;
    }
  };

  const rowActions = (device: ManagedDevice) => (
    <div className="flex items-center justify-center gap-0.5">
      <Tooltip>
        <TooltipTrigger
          render={<Button variant="ghost" size="icon" onClick={() => onOpenEditModal(device)} aria-label="Editar dispositivo" />}
        >
          <HugeiconsIcon icon={PencilEdit01Icon} />
        </TooltipTrigger>
        <TooltipContent>Editar dispositivo</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              onClick={() => onEliminarDispositivo(device)}
              aria-label="Eliminar dispositivo"
            />
          }
        >
          <HugeiconsIcon icon={Delete02Icon} />
        </TooltipTrigger>
        <TooltipContent>Eliminar dispositivo de Traccar</TooltipContent>
      </Tooltip>
    </div>
  );

  const renderMobileCard = (device: ManagedDevice) => {
    const base = device.attributes?.base || '';
    return (
      <div key={device.id} className={cn('flex flex-col gap-2.5 p-3.5', selectedIds.has(device.id) && 'bg-primary/5')}>
        <div className="flex items-start gap-2.5">
          <Checkbox
            className="mt-1"
            checked={selectedIds.has(device.id)}
            onCheckedChange={() => onToggleSeleccion(device.id)}
            aria-label={`Seleccionar ${device.name}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <StatusDot estado={device.estado} />
              <span className="truncate text-sm font-semibold">{device.name}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <span>{device.uniqueId}</span>
              {device.phone && (
                <>
                  <span>·</span>
                  <span>{device.phone}</span>
                </>
              )}
            </div>
          </div>
          {rowActions(device)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pl-6">
          <GrupoBadge grupo={device.grupoNombre} />
          <SectorBadge sector={device.attributes?.sector} />
          {base && (
            <span className="max-w-40 truncate text-2xs text-muted-foreground" title={base}>
              Base: {base}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex-1 divide-y overflow-y-auto sm:hidden">
        {devices.length === 0 ? <EmptyState cargando={cargando} /> : devices.map(renderMobileCard)}
      </div>

      <div className="hidden flex-1 overflow-auto sm:block">
        <Table className="min-w-[680px]">
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={todosSeleccionados}
                  onCheckedChange={() => (todosSeleccionados ? onDeseleccionarTodo() : onSeleccionarTodos())}
                  aria-label="Seleccionar todos"
                />
              </TableHead>
              {DEVICE_TABLE_COLUMNS.map((col) => {
                const isSorted = sortConfig.key === col.key;
                return (
                  <TableHead
                    key={col.key}
                    onClick={() => onSortChange(col.key)}
                    className="cursor-pointer select-none text-2xs uppercase tracking-wide"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <HugeiconsIcon
                        icon={isSorted ? (sortConfig.direction === 'asc' ? ArrowUp01Icon : ArrowDown01Icon) : ArrowUpDownIcon}
                        className={cn('size-3', !isSorted && 'opacity-40')}
                      />
                    </span>
                  </TableHead>
                );
              })}
              <TableHead className="w-24 text-center text-2xs uppercase tracking-wide">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={DEVICE_TABLE_COLUMNS.length + 2}>
                  <EmptyState cargando={cargando} />
                </TableCell>
              </TableRow>
            ) : (
              devices.map((device) => (
                <TableRow
                  key={device.id}
                  data-state={selectedIds.has(device.id) ? 'selected' : undefined}
                  onDoubleClick={() => onOpenEditModal(device)}
                >
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(device.id)}
                      onCheckedChange={() => onToggleSeleccion(device.id)}
                      aria-label={`Seleccionar ${device.name}`}
                    />
                  </TableCell>
                  {DEVICE_TABLE_COLUMNS.map((col) => (
                    <TableCell key={col.key}>{renderCell(device, col)}</TableCell>
                  ))}
                  <TableCell>{rowActions(device)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {selectedIds.size > 0 && (
        <div className="absolute bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border bg-popover px-3.5 py-1.5 text-popover-foreground shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-200">
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            {selectedIds.size} seleccionados
          </span>
          <Button size="sm" onClick={onOpenBulkEdit}>
            <HugeiconsIcon icon={Layers01Icon} />
            Editar en masa
          </Button>
          <Button size="sm" variant="ghost" onClick={onDeseleccionarTodo}>
            Desmarcar
          </Button>
        </div>
      )}

      <TablePagination
        pageIndex={paginaActual - 1}
        pageCount={totalPaginas}
        pageSize={filasPorPagina}
        total={totalRegistros}
        onPageChange={(i) => onCambiarPagina(i + 1)}
        onPageSizeChange={onCambiarFilasPorPagina}
        noun="dispositivos"
      />
    </div>
  );
};

export default DevicesTable;
