import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download01Icon,
  InformationCircleIcon,
  Loading03Icon,
  Route01Icon,
  UserGroupIcon,
  Xls01Icon,
} from '@hugeicons/core-free-icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DateRangePicker } from '@/components/date-range-picker';
import { StatCard } from '@/components/stat-card';
import { formatearDuracion } from '@/shared/utils/formato';
import { useReporteGeneral } from '../hooks/useReporteGeneral';
import { PasoCard } from './PasoCard';
import { EmptyMessage } from './EmptyMessage';

/** Informe General: todos los perifoneadores, con los viajes de Traccar. */
export function ReporteGeneralTab() {
  const g = useReporteGeneral();
  const c = g.criterios;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button variant="outline" onClick={g.descargarExcel} disabled={g.cargando || g.incluidas.length === 0}>
          <HugeiconsIcon icon={Xls01Icon} />
          Descargar ranking (.xlsx)
        </Button>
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
            icon={InformationCircleIcon}
            titulo="Origen de los datos"
            descripcion="Se explica también en la primera hoja del informe."
          >
            <ul className="flex list-disc flex-col gap-1 pl-4 text-xs text-muted-foreground">
              <li>Viajes, tiempo y km son los de Traccar (Informes &gt; Viajes)</li>
              <li>Los tramos de 2 h o más sin datos del equipo no cuentan como tiempo</li>
              <li>Velocidad media = km totales ÷ tiempo en movimiento</li>
              {c ? (
                <li className="list-none pl-0 pt-1 text-foreground">
                  <HugeiconsIcon icon={Alert02Icon} className="mr-1 inline size-3.5 text-amber-500" />
                  Alerta si un día supera {c.alertaMaxHorasDia} h en movimiento
                </li>
              ) : (
                <li className="list-none pl-0">
                  <EmptyMessage loading={g.cargando}>Cargando...</EmptyMessage>
                </li>
              )}
            </ul>
          </PasoCard>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard icon={UserGroupIcon} label="Personas" value={String(g.incluidas.length)} hint={`de ${g.personas.length}`} />
            <StatCard icon={Clock01Icon} label="Horas totales" value={formatearDuracion(g.total.minutos)} />
            <StatCard icon={Route01Icon} label="Km totales" value={g.total.km.toFixed(1)} hint={`${g.total.avgKmh.toFixed(1)} km/h · ${g.total.viajes} viajes`} />
            <StatCard icon={Alert02Icon} label="Días con alerta" value={String(g.total.alertas)} />
          </div>

          <PasoCard
            n={3}
            icon={CheckmarkCircle02Icon}
            titulo="Perifoneadores a incluir en el informe"
            descripcion="Entran todos con actividad en el periodo. Se listan y aparecen en el .docx ordenados por base y apellido."
            pie={
              g.personas.length > 0 && (
                <>
                  <span className="text-muted-foreground">
                    {g.total.dias} mapas en {g.paginasDetalle} hojas de detalle
                  </span>
                  <span className="font-bold">
                    {g.incluidas.length} / {g.personas.length}
                  </span>
                </>
              )
            }
          >
            {g.cargando ? (
              <EmptyMessage loading>Calculando recorridos de todos los perifoneadores... en rangos largos puede tardar más de un minuto la primera vez.</EmptyMessage>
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
                    <TableHead className="text-right">Viajes</TableHead>
                    <TableHead className="text-right">Tiempo</TableHead>
                    <TableHead className="text-right">Km</TableHead>
                    <TableHead className="text-right">Vel. media</TableHead>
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
                        <TableCell className="text-right">{sinActividad ? '-' : p.viajes}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : formatearDuracion(p.minutos)}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.km.toFixed(1)}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : `${p.avgKmh.toFixed(1)} km/h`}</TableCell>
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
                    <TableCell className="text-right font-bold">{g.total.viajes}</TableCell>
                    <TableCell className="text-right font-bold">{formatearDuracion(g.total.minutos)}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.km.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.avgKmh.toFixed(1)} km/h</TableCell>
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
