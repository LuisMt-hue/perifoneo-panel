import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Download01Icon,
  Loading03Icon,
  SparklesIcon,
  UserIcon,
} from '@hugeicons/core-free-icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DateRangePicker } from '@/components/date-range-picker';
import { SearchInput } from '@/components/search-input';
import { cn } from '@/lib/utils';
import { useReporteIndividual } from '../hooks/useReporteIndividual';
import { PasoCard } from './PasoCard';
import { EmptyMessage } from './EmptyMessage';

/** Informe de una persona: elige perifoneador, periodo y los días a incluir. */
export function ReporteIndividualTab() {
  const {
    config,
    setConfig,
    dispositivos,
    cargandoDispositivos,
    diasDisponibles,
    cargandoViajes,
    toggleDiaSeleccionado,
    seleccionarTodosLosDias,
    generando,
    progresoMsg,
    generarReporteDocx,
  } = useReporteIndividual();

  const [busqueda, setBusqueda] = useState('');

  const dispFiltrados = dispositivos.filter(
    (d) => d.name.toLowerCase().includes(busqueda.toLowerCase()) || d.uniqueId.includes(busqueda)
  );
  const selectedDevice = dispositivos.find((d) => d.id === config.deviceId);

  const horasSeleccionadas =
    Math.round(
      diasDisponibles
        .filter((d) => config.diasSeleccionados.includes(d.dayStr))
        .reduce((acc, d) => acc + d.totalHours, 0) * 10
    ) / 10;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {progresoMsg && (
          <span className="flex animate-pulse items-center gap-2 text-xs font-medium text-primary">
            <HugeiconsIcon icon={Loading03Icon} className="size-3.5 animate-spin" />
            {progresoMsg}
          </span>
        )}
        <Button onClick={generarReporteDocx} disabled={generando || !config.deviceId || config.diasSeleccionados.length === 0}>
          <HugeiconsIcon icon={generando ? Loading03Icon : Download01Icon} className={generando ? 'animate-spin' : ''} />
          {generando ? 'Generando informe...' : 'Descargar informe Word (.docx)'}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <PasoCard
            n={1}
            icon={UserIcon}
            titulo="Seleccionar perifoneador"
            accion={selectedDevice && <Badge variant="secondary">ID: {selectedDevice.uniqueId}</Badge>}
          >
            <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar por nombre o DNI..." />
            <ScrollArea className="h-48 rounded-md border">
              {cargandoDispositivos ? (
                <div className="flex flex-col gap-1.5 p-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-9 w-full" />
                  ))}
                </div>
              ) : dispFiltrados.length === 0 ? (
                <EmptyMessage>No se encontraron perifoneadores</EmptyMessage>
              ) : (
                <div className="divide-y">
                  {dispFiltrados.map((d) => {
                    const isSelected = config.deviceId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, deviceId: d.id, diasSeleccionados: [] }))}
                        className={cn(
                          'flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-muted/60',
                          isSelected && 'bg-primary/10 font-semibold hover:bg-primary/10'
                        )}
                      >
                        <div className="mr-2 min-w-0">
                          <p className="truncate font-medium">{d.name}</p>
                          <p className="text-2xs text-muted-foreground">
                            DNI: {d.uniqueId} | Tel: {d.phone || 'S/N'}
                          </p>
                        </div>
                        {isSelected && <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5 shrink-0 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </PasoCard>

          <PasoCard n={2} icon={Calendar03Icon} titulo="Periodo a consultar">
            <DateRangePicker
              className="w-full justify-start"
              desde={config.fechaInicio}
              hasta={config.fechaFin}
              onCambio={({ desde, hasta }) => setConfig((prev) => ({ ...prev, fechaInicio: desde, fechaFin: hasta }))}
            />
          </PasoCard>

          <Alert>
            <HugeiconsIcon icon={SparklesIcon} />
            <AlertTitle>Auditoría anti-engaño activa</AlertTitle>
            <AlertDescription>
              El motor matemático descarta automáticamente pausas ficticias con GPS encendido, viajes menores a 250 m o
              velocidades promedio menores a 1.5 km/h para asegurar horas computadas reales.
            </AlertDescription>
          </Alert>
        </div>

        <div className="lg:col-span-7">
          <PasoCard
            n={3}
            icon={CheckmarkCircle02Icon}
            titulo="Días trabajados a incluir en el informe"
            descripcion="Se incluyen todos los días que marques; cada hoja del informe lleva 4 mapas"
            accion={
              diasDisponibles.length > 0 && (
                <Button variant="ghost" size="sm" onClick={seleccionarTodosLosDias}>
                  Todos los días
                </Button>
              )
            }
            pie={
              config.diasSeleccionados.length > 0 && (
                <>
                  <div>
                    <span className="text-muted-foreground">Días seleccionados para el Word:</span>{' '}
                    <span className="font-bold">
                      {config.diasSeleccionados.length} / {diasDisponibles.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Horas totales:</span>{' '}
                    <span className="font-bold text-primary">{horasSeleccionadas} h</span>
                  </div>
                </>
              )
            }
          >
            {!config.deviceId ? (
              <EmptyMessage icon>Selecciona un perifoneador en el panel izquierdo para cargar sus días</EmptyMessage>
            ) : cargandoViajes ? (
              <EmptyMessage loading>Consultando historial y calculando recorridos válidos...</EmptyMessage>
            ) : diasDisponibles.length === 0 ? (
              <EmptyMessage>No se registraron viajes válidos en el rango de fechas seleccionado.</EmptyMessage>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Día</TableHead>
                    <TableHead>Mañana (00–12h)</TableHead>
                    <TableHead>Tarde (12–24h)</TableHead>
                    <TableHead className="text-right">Total día</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {diasDisponibles.map((dia) => {
                    const isChecked = config.diasSeleccionados.includes(dia.dayStr);
                    return (
                      <TableRow
                        key={dia.dayStr}
                        data-state={isChecked ? 'selected' : undefined}
                        className="cursor-pointer"
                        onClick={() => toggleDiaSeleccionado(dia.dayStr)}
                      >
                        <TableCell>
                          <Checkbox checked={isChecked} aria-label={`Incluir ${dia.dayStr}`} />
                        </TableCell>
                        <TableCell>
                          <p className="font-bold">{dia.date}</p>
                          <p className="text-2xs text-muted-foreground">{dia.dayStr}</p>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-primary">{dia.manana.active ? dia.manana.interval : '-'}</p>
                          <p className="text-2xs text-muted-foreground">
                            {dia.manana.active ? `${dia.manana.hours}h | ${dia.manana.km}km` : 'Sin actividad'}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-warning">{dia.tarde.active ? dia.tarde.interval : '-'}</p>
                          <p className="text-2xs text-muted-foreground">
                            {dia.tarde.active ? `${dia.tarde.hours}h | ${dia.tarde.km}km` : 'Sin actividad'}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">
                          <p className="font-bold">{dia.totalHours} h</p>
                          <p className="text-2xs text-muted-foreground">{dia.totalKm} km</p>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </PasoCard>
        </div>
      </div>
    </div>
  );
}
