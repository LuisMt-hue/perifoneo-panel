import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, CheckmarkCircle02Icon, Route01Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { obtenerDuracionSegundos, type TraccarReportTrip } from '../api';
import { tripKey } from '../hooks/useViajeSeleccionado';
import { formatearHora, formatearDuracion } from '../../shared/utils/formato';

interface ViajesSidebarProps {
  trips: TraccarReportTrip[];
  selectedTripKeys: Set<string>;
  onToggleTrip: (trip: TraccarReportTrip) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  cargando: boolean;
}

/**
 * Lista de viajes (trips) del rango seleccionado como tarjetas de selección múltiple.
 * Sin ninguna marcada se ve el recorrido completo del rango.
 */
export const ViajesSidebar: React.FC<ViajesSidebarProps> = ({
  trips,
  selectedTripKeys,
  onToggleTrip,
  onSelectAll,
  onClearSelection,
  cargando,
}) => {
  const haySeleccion = selectedTripKeys.size > 0;

  return (
    <Card size="sm" className="h-36 w-full shrink-0 gap-0 py-0 lg:h-full lg:w-64">
      <CardHeader className="border-b py-2.5">
        <CardTitle className="flex items-center gap-2 text-2xs uppercase tracking-wider text-muted-foreground">
          <HugeiconsIcon icon={Route01Icon} className="size-3.5 text-primary" />
          <span className="truncate">
            Viajes ({trips.length})
            {haySeleccion && <span className="ml-1 font-mono text-primary">· {selectedTripKeys.size} sel.</span>}
          </span>
        </CardTitle>
        <CardAction className="flex gap-1">
          {trips.length > 0 && selectedTripKeys.size < trips.length && (
            <Button variant="ghost" size="xs" onClick={onSelectAll} title="Seleccionar todos los viajes">
              Todos
            </Button>
          )}
          {haySeleccion && (
            <Button variant="ghost" size="xs" onClick={onClearSelection} title="Ver el recorrido completo del rango">
              <HugeiconsIcon icon={Cancel01Icon} />
              Limpiar
            </Button>
          )}
        </CardAction>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="flex flex-col gap-1 p-2">
            {cargando ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)
            ) : trips.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-muted-foreground">Sin viajes registrados en este rango</p>
            ) : (
              trips.map((trip) => {
                const key = tripKey(trip);
                const seleccionado = selectedTripKeys.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggleTrip(trip)}
                    aria-pressed={seleccionado}
                    className={cn(
                      'rounded-lg border border-transparent px-2.5 py-2 text-left transition-colors hover:bg-muted/60',
                      seleccionado && 'border-primary/40 bg-primary/10 hover:bg-primary/10',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold">
                        {formatearHora(trip.startTime)} – {formatearHora(trip.endTime)}
                      </span>
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        className={cn('size-3.5', seleccionado ? 'text-primary' : 'text-muted-foreground/40')}
                      />
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
                      <span>{formatearDuracion(Math.round(obtenerDuracionSegundos(trip) / 60))}</span>
                      <span>·</span>
                      <span>{((trip.distance || 0) / 1000).toFixed(1)} km</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default ViajesSidebar;
