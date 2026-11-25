import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download01Icon,
  FilterIcon,
  Loading03Icon,
  Route01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DateRangePicker } from '@/components/date-range-picker';
import { StatCard } from '@/components/stat-card';
import { useReporteGeneral } from '../hooks/useReporteGeneral';
import { PasoCard } from './PasoCard';
import { EmptyMessage } from './EmptyMessage';

/** Informe General: todos los perifoneadores con los criterios anti-engaño aplicados. */
export function ReporteGeneralTab() {
  const g = useReporteGeneral();
  const c = g.criterios;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button onClick={g.generar} disabled={g.generando || g.incluidas.length === 0}>
          <HugeiconsIcon icon={g.generando ? Loading03Icon : Download01Icon} className={g.generando ? 'animate-spin' : ''} />
          {g.generando ? 'Generando informe...' : 'Descargar informe general (.docx)'}
        </Button>
      </div>

      {g.error && (
        <Alert variant="destructive">
          <AlertTitle>No se pudo generar el informe</AlertTitle>
          <AlertDescription>{g.error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-4">
          <PasoCard n={1} icon={Calendar03Icon} titulo="Periodo a consultar">
            <DateRangePicker className="w-full justify-start" desde={g.rango.desde} hasta={g.rango.hasta} onCambio={g.setRango} />
          </PasoCard>

          <PasoCard
            n={2}
            icon={FilterIcon}
            titulo="Criterios de filtrado"
            descripcion="Un viaje no se cuenta si cumple alguno. Se detallan en la primera hoja del informe."
          >
            {c ? (
              <ul className="flex list-disc flex-col gap-1 pl-4 text-xs text-muted-foreground">
                <li>Distancia del viaje menor a {c.minKm} km</li>
                <li>Duración del viaje menor a {c.minMin} min</li>
                <li>Velocidad media menor a {c.minKmh} km/h</li>
                <li>Velocidad media mayor a {c.maxKmh} km/h</li>
                <li>Posiciones GPS con precisión peor a {c.maxAccuracyM} m se descartan</li>
                <li className="list-none pl-0 pt-1 text-foreground">
                  <HugeiconsIcon icon={Alert02Icon} className="mr-1 inline size-3.5 text-amber-500" />
                  Alerta si un día supera {c.alertaMaxHorasDia} h en movimiento (no excluye datos)
                </li>
              </ul>
            ) : (
              <EmptyMessage loading={g.cargando}>Cargando criterios...</EmptyMessage>
            )}
          </PasoCard>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard icon={UserGroupIcon} label="Personas" value={String(g.incluidas.length)} hint={`de ${g.personas.length}`} />
            <StatCard icon={Clock01Icon} label="Horas totales" value={g.total.horas.toFixed(1)} />
            <StatCard icon={Route01Icon} label="Km totales" value={g.total.km.toFixed(1)} />
            <StatCard icon={Alert02Icon} label="Días con alerta" value={String(g.total.alertas)} />
          </div>

          <PasoCard
            n={3}
            icon={CheckmarkCircle02Icon}
            titulo="Perifoneadores a incluir en el informe"
            descripcion="Entran todos con actividad en el periodo. En el .docx aparecen en orden aleatorio; aquí se listan por nombre."
            pie={
              g.personas.length > 0 && (
                <>
                  <span className="text-muted-foreground">
                    {g.total.dias} mapas en {g.paginasDetalle} hojas de detalle · excluido: {g.total.excluidoViajes} viajes ·{' '}
                    {g.total.excluidoKm.toFixed(1)} km
                  </span>
                  <span className="font-bold">
                    {g.incluidas.length} / {g.personas.length}
                  </span>
                </>
              )
            }
          >
            {g.cargando ? (
              <EmptyMessage loading>Calculando recorridos de todos los perifoneadores...</EmptyMessage>
            ) : g.errorResumen ? (
              <EmptyMessage icon>No se pudo cargar el resumen general.</EmptyMessage>
            ) : g.personas.length === 0 ? (
              <EmptyMessage>No hay perifoneadores.</EmptyMessage>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Nombres y apellidos</TableHead>
                    <TableHead>Zona</TableHead>
                    <TableHead className="text-right">Días</TableHead>
                    <TableHead className="text-right">Horas</TableHead>
                    <TableHead className="text-right">Km</TableHead>
                    <TableHead className="text-right">Excluido</TableHead>
                    <TableHead className="text-right">Alertas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.personas.map((p) => {
                    const sinActividad = p.dias === 0;
                    const incluida = !sinActividad && !g.excluidos.includes(p.id);
                    return (
                      <TableRow
                        key={p.id}
                        data-state={incluida ? 'selected' : undefined}
                        className={sinActividad ? 'opacity-60' : 'cursor-pointer'}
                        onClick={() => !sinActividad && g.toggleExcluido(p.id)}
                      >
                        <TableCell>
                          <Checkbox checked={incluida} disabled={sinActividad} aria-label={`Incluir ${p.name}`} />
                        </TableCell>
                        <TableCell className="font-medium">
                          {p.name}
                          {sinActividad && (
                            <Badge variant="outline" className="ml-2">
                              Sin actividad
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{p.zona}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.dias}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.horas.toFixed(1)}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.km.toFixed(1)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {p.excluidos.viajes ? `${p.excluidos.viajes} · ${p.excluidos.km.toFixed(1)} km` : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {p.alertas > 0 ? (
                            <Badge variant="outline" className="border-amber-500 text-amber-600">
                              <HugeiconsIcon icon={Alert02Icon} className="size-3" />
                              {p.alertas}
                            </Badge>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="font-bold">
                      TOTAL
                    </TableCell>
                    <TableCell className="text-right font-bold">{g.total.dias}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.horas.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.km.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.excluidoKm.toFixed(1)} km</TableCell>
                    <TableCell className="text-right font-bold">{g.total.alertas}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </PasoCard>
        </div>
      </div>
    </div>
  );
}
