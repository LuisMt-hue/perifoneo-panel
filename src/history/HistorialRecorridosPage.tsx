import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  ArrowRight01Icon,
  Clock01Icon,
  RefreshIcon,
  Route01Icon,
  Time04Icon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { TableCell, TableRow } from '@/components/ui/table';
import { GrupoBadge, SectorBadge } from '@/components/device-badges';
import { DataTable } from '@/components/data-table';
import { DateRangePicker } from '@/components/date-range-picker';
import { ExportMenu } from '@/components/export-menu';
import { MobileFilterSheet } from '@/components/mobile-filter-sheet';
import { PageHeader } from '@/components/page-header';
import { SearchInput } from '@/components/search-input';
import { SearchSelect } from '@/components/search-select';
import { StatCard } from '@/components/stat-card';
import type { ItemHistorial } from './api';
import { useHistorialCatalogos } from './hooks/useHistorialCatalogos';
import { useHistorialFiltros } from './hooks/useHistorialFiltros';
import { useHistorialResumenQuery } from './hooks/useHistorialResumenQuery';
import { formatearDuracion } from '../shared/utils/formato';
import { exportarExcel } from '../shared/utils/excel';
import { exportarHistorialPDF } from '../shared/utils/pdf';

/**
 * Historial de Recorridos: resumen consolidado de kilometraje y actividad
 * (endpoint `/api/reports/summary` de Traccar) cruzado con dispositivos, geocercas y grupos.
 */
export const HistorialRecorridosPage: React.FC = () => {
  const navigate = useNavigate();

  const { dispositivos, geocercas, grupos, listaSectores, listaGrupos, listaBases, cargando: cargandoCatalogos } =
    useHistorialCatalogos();

  const { filtros, setFiltros, targetDeviceIds } = useHistorialFiltros(dispositivos, geocercas);

  const {
    data: itemsResumen = [],
    isLoading: cargandoResumen,
    refetch: refetchResumen,
    isFetching,
  } = useHistorialResumenQuery({
    dispositivos,
    geocercas,
    grupos,
    targetDeviceIds,
    filtros,
    cargandoCatalogos,
  });

  const opcionesSectorFiltro = useMemo(
    () => [
      { value: 'SIN_SECTOR', label: 'Sin sector asignado' },
      ...listaSectores.map((s) => ({ value: s, label: s })),
    ],
    [listaSectores]
  );
  const opcionesGrupoFiltro = useMemo(
    () => listaGrupos.map((g) => ({ value: String(g.id), label: g.name })),
    [listaGrupos]
  );
  const opcionesBaseFiltro = useMemo(() => listaBases.map((b) => ({ value: b, label: b })), [listaBases]);

  const itemsFiltrados = useMemo(() => {
    if (!filtros.soloConActividad) return itemsResumen;
    return itemsResumen.filter((item) => item.tieneActividad);
  }, [itemsResumen, filtros.soloConActividad]);

  const irADetalle = (deviceId: number) => {
    navigate(`/recorrido/${deviceId}?desde=${filtros.fechaInicio}&hasta=${filtros.fechaFin}`);
  };

  const verRutaButton = (item: ItemHistorial, className?: string) => (
    <Button
      size="sm"
      className={className}
      onClick={(e) => {
        e.stopPropagation();
        irADetalle(item.deviceId);
      }}
      title="Ver recorrido y geocerca en el mapa"
      aria-label={`Ver ruta de ${item.dispositivoNombre}`}
    >
      Ver ruta
      <HugeiconsIcon icon={ArrowRight01Icon} />
    </Button>
  );

  const columns = useMemo<ColumnDef<ItemHistorial, unknown>[]>(
    () => [
      {
        header: 'Dispositivo',
        accessorKey: 'dispositivoNombre',
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex flex-col">
              <span className="font-semibold">{row.dispositivoNombre}</span>
              {row.conductor && row.conductor !== row.dispositivoNombre && (
                <span className="text-2xs text-muted-foreground">{row.conductor}</span>
              )}
            </div>
          );
        },
      },
      {
        header: 'DNI / Doc',
        accessorKey: 'dni',
        cell: (info) => (
          <span className="font-mono tabular-nums text-muted-foreground">{(info.getValue() as string) || '—'}</span>
        ),
      },
      {
        header: 'Distancia',
        accessorKey: 'distanciaKm',
        cell: (info) => (
          <span className="font-mono font-bold tabular-nums">
            {Number((info.getValue() as number) || 0).toFixed(1)} km
          </span>
        ),
      },
      {
        header: 'Grupo',
        accessorKey: 'grupoNombre',
        cell: (info) => <GrupoBadge grupo={info.getValue() as string | null} />,
      },
      {
        header: 'Sector',
        accessorKey: 'sectorAsignado',
        cell: (info) => <SectorBadge sector={info.getValue() as string | null} />,
      },
      {
        header: 'Base',
        accessorKey: 'base',
        cell: (info) => (
          <span className="font-mono text-muted-foreground">{(info.getValue() as string | null) || '—'}</span>
        ),
      },
      {
        header: '',
        id: 'acciones',
        enableSorting: false,
        cell: ({ row }) => <div className="flex justify-end">{verRutaButton(row.original)}</div>,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtros.fechaInicio, filtros.fechaFin]
  );

  const totales = useMemo(() => {
    return itemsFiltrados.reduce(
      (acc, item) => ({
        registros: acc.registros + 1,
        activos: acc.activos + (item.tieneActividad ? 1 : 0),
        minutosActivos: acc.minutosActivos + (item.duracionMinutos || 0),
        distanciaKm: acc.distanciaKm + item.distanciaKm,
      }),
      { registros: 0, activos: 0, minutosActivos: 0, distanciaKm: 0 }
    );
  }, [itemsFiltrados]);

  const handleExportExcel = () => {
    const exportData = itemsFiltrados.map((item) => ({
      Dispositivo: item.dispositivoNombre,
      'DNI / Documento': item.dni || '-',
      Distancia: Number(item.distanciaKm.toFixed(1)),
      Grupo: item.grupoNombre || 'Sin grupo',
      Sector: item.sectorAsignado || 'Sin sector',
      Base: item.base || '-',
    }));

    exportarExcel(exportData, `Historial_Traccar_${filtros.fechaInicio}_al_${filtros.fechaFin}`);
  };

  const handleExportPDF = () => {
    exportarHistorialPDF(itemsFiltrados, {
      fechaInicio: filtros.fechaInicio,
      fechaFin: filtros.fechaFin,
      sector: filtros.sectorFiltro || undefined,
    });
  };

  const estaCargando = cargandoCatalogos || cargandoResumen;

  const filtroSector = (
    <SearchSelect
      options={opcionesSectorFiltro}
      value={filtros.sectorFiltro}
      onChange={(v) => setFiltros({ sectorFiltro: v })}
      placeholder="Sector..."
      emptyOptionLabel="Todos los sectores"
      allowCustomValue={false}
    />
  );
  const filtroGrupo = (
    <SearchSelect
      options={opcionesGrupoFiltro}
      value={filtros.grupoFiltro}
      onChange={(v) => setFiltros({ grupoFiltro: v })}
      placeholder="Grupo..."
      emptyOptionLabel="Todos los grupos"
      allowCustomValue={false}
    />
  );
  const filtroBase = (
    <SearchSelect
      options={opcionesBaseFiltro}
      value={filtros.baseFiltro}
      onChange={(v) => setFiltros({ baseFiltro: v })}
      placeholder="Base..."
      emptyOptionLabel="Todas las bases"
      allowCustomValue={false}
    />
  );
  const soloActividad = (idSufijo: string) => (
    <Label
      htmlFor={`solo-actividad-${idSufijo}`}
      className="h-8 cursor-pointer gap-2 rounded-md border px-3 text-xs font-medium"
    >
      <Checkbox
        id={`solo-actividad-${idSufijo}`}
        checked={filtros.soloConActividad}
        onCheckedChange={(v) => setFiltros({ soloConActividad: Boolean(v) })}
      />
      Solo con actividad
    </Label>
  );

  return (
    <div className="h-full overflow-y-auto bg-background p-4 sm:p-6 lg:p-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6">
        <PageHeader
          icon={Time04Icon}
          title="Historial de Recorridos"
          description="Resumen consolidado de kilometraje y actividad conectado directamente a Traccar."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            icon={Activity01Icon}
            label="Unidades con actividad"
            value={
              <>
                {totales.activos}{' '}
                <span className="text-xs font-normal text-muted-foreground">/ {totales.registros}</span>
              </>
            }
            hint="Con kilometraje registrado"
          />
          <StatCard
            icon={Clock01Icon}
            label="Tiempo activo acumulado"
            value={formatearDuracion(totales.minutosActivos)}
            hint="Tiempo en movimiento auditado"
          />
          <StatCard
            icon={Route01Icon}
            label="Distancia total recorrida"
            value={`${totales.distanciaKm.toFixed(1)} km`}
            hint="Odómetro GPS consolidado"
          />
        </div>

        <Card size="sm" className="flex-row flex-wrap items-center gap-2.5 px-3 py-3">
          <DateRangePicker
            desde={filtros.fechaInicio}
            hasta={filtros.fechaFin}
            onCambio={(obj) => setFiltros({ fechaInicio: obj.desde, fechaFin: obj.hasta })}
          />

          <SearchInput
            className="w-full sm:w-64 md:w-72"
            value={filtros.dispositivoFiltro}
            onChange={(v) => setFiltros({ dispositivoFiltro: v })}
            placeholder="Buscar por nombre o DNI..."
          />

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-8"
              onClick={() => refetchResumen()}
              disabled={isFetching}
              title="Recargar datos de Traccar"
              aria-label="Actualizar datos de Traccar"
            >
              <HugeiconsIcon icon={RefreshIcon} className={isFetching ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualizar</span>
            </Button>
            <ExportMenu
              onExportExcel={handleExportExcel}
              onExportPDF={handleExportPDF}
              disabled={itemsFiltrados.length === 0}
            />
          </div>

          <div className="hidden md:contents">
            <div className="w-40">{filtroSector}</div>
            <div className="w-36">{filtroGrupo}</div>
            <div className="w-36">{filtroBase}</div>
            <div className="ml-auto">{soloActividad('desktop')}</div>
          </div>

          <MobileFilterSheet
            className="ml-auto md:hidden"
            activeCount={
              [
                Boolean(filtros.sectorFiltro),
                Boolean(filtros.grupoFiltro),
                Boolean(filtros.baseFiltro),
                filtros.soloConActividad,
              ].filter(Boolean).length
            }
          >
            <Field>
              <FieldLabel>Sector</FieldLabel>
              {filtroSector}
            </Field>
            <Field>
              <FieldLabel>Grupo</FieldLabel>
              {filtroGrupo}
            </Field>
            <Field>
              <FieldLabel>Base</FieldLabel>
              {filtroBase}
            </Field>
            {soloActividad('mobile')}
          </MobileFilterSheet>
        </Card>

        <DataTable
          data={itemsFiltrados}
          columns={columns}
          loading={estaCargando}
          onRowClick={(row) => irADetalle(row.deviceId)}
          defaultPageSize={25}
          mobileCard={(item) => (
            <div className="flex flex-col gap-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{item.dispositivoNombre}</div>
                  {item.conductor && item.conductor !== item.dispositivoNombre && (
                    <div className="truncate text-2xs text-muted-foreground">{item.conductor}</div>
                  )}
                  <div className="mt-0.5 font-mono text-2xs text-muted-foreground">{item.dni || '—'}</div>
                </div>
                <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                  {item.distanciaKm.toFixed(1)} km
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <GrupoBadge grupo={item.grupoNombre} />
                <SectorBadge sector={item.sectorAsignado} />
                {item.base && (
                  <span className="max-w-32 truncate text-2xs text-muted-foreground" title={item.base}>
                    Base: {item.base}
                  </span>
                )}
              </div>

              {verRutaButton(item, 'self-start')}
            </div>
          )}
          footer={
            <TableRow>
              <TableCell colSpan={columns.length} className="text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground">{itemsFiltrados.length} unidades listadas</span>
                  <span>·</span>
                  <span>
                    Activas: <strong className="font-mono tabular-nums text-foreground">{totales.activos}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Distancia acumulada:{' '}
                    <strong className="font-mono tabular-nums text-foreground">
                      {totales.distanciaKm.toFixed(1)} km
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Tiempo activo:{' '}
                    <strong className="font-mono tabular-nums text-foreground">
                      {formatearDuracion(totales.minutosActivos)}
                    </strong>
                  </span>
                </div>
              </TableCell>
            </TableRow>
          }
        />
      </div>
    </div>
  );
};

export default HistorialRecorridosPage;
