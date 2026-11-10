import { HugeiconsIcon } from '@hugeicons/react';
import {
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download01Icon,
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
import { SearchSelect } from '@/components/search-select';
import { StatCard } from '@/components/stat-card';
import { useReporteGrupo } from '../hooks/useReporteGrupo';
import { PasoCard } from './PasoCard';
import { EmptyMessage } from './EmptyMessage';

const MAX_FILAS_PLANTILLA = 6;

/** Informe de un grupo de Traccar: una fila por persona y un detalle de recorridos por cada una. */
export function ReporteGrupoTab() {
  const g = useReporteGrupo();
  const opciones = g.grupos.map((x) => ({ value: String(x.id), label: x.name, sublabel: `${x.personas} personas` }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button onClick={g.generar} disabled={g.generando || g.incluidas.length === 0}>
          <HugeiconsIcon icon={g.generando ? Loading03Icon : Download01Icon} className={g.generando ? 'animate-spin' : ''} />
          {g.generando ? 'Generando informe...' : 'Descargar informe del grupo (.docx)'}
        </Button>
      </div>

      {g.error && (
        <Alert variant="destructive">
          <AlertTitle>No se pudo generar el informe</AlertTitle>
          <AlertDescription>{g.error}</AlertDescription>
        </Alert>
      )}

      {g.errorGrupos && (
        <Alert variant="destructive">
          <AlertTitle>No se pudieron cargar los grupos</AlertTitle>
          <AlertDescription>
            Revisa que el servidor de reportes esté corriendo con la versión más reciente (reinicia `bun run server`) y que tu
            sesión siga activa.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-4">
          <PasoCard n={1} icon={UserGroupIcon} titulo="Seleccionar grupo">
            <SearchSelect
              options={opciones}
              value={g.grupoId != null ? String(g.grupoId) : ''}
              onChange={(v) => v && g.elegirGrupo(Number(v))}
              placeholder={g.cargandoGrupos ? 'Cargando grupos...' : 'Elegir grupo...'}
              allowCustomValue={false}
            />
          </PasoCard>

          <PasoCard n={2} icon={Calendar03Icon} titulo="Periodo a consultar">
            <DateRangePicker className="w-full justify-start" desde={g.rango.desde} hasta={g.rango.hasta} onCambio={g.setRango} />
          </PasoCard>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <StatCard icon={UserGroupIcon} label="Personas" value={String(g.incluidas.length)} hint={`de ${g.personas.length}`} />
            <StatCard icon={Clock01Icon} label="Horas totales" value={g.total.horas.toFixed(1)} />
            <StatCard icon={Route01Icon} label="Km totales" value={g.total.km.toFixed(1)} />
          </div>

          <PasoCard
            n={3}
            icon={CheckmarkCircle02Icon}
            titulo="Personas a incluir en el informe"
            descripcion="Cada persona entra con todos sus días con actividad del periodo. Quita las que no deban aparecer."
            pie={
              g.personas.length > 0 && (
                <>
                  <span className="text-muted-foreground">
                    {g.total.dias} mapas en {g.paginasDetalle} hojas de detalle
                    {g.incluidas.length > MAX_FILAS_PLANTILLA && ` · la tabla crecerá a ${g.incluidas.length} filas`}
                  </span>
                  <span className="font-bold">
                    {g.incluidas.length} / {g.personas.length}
                  </span>
                </>
              )
            }
          >
            {g.grupoId == null ? (
              <EmptyMessage icon>Selecciona un grupo para ver a sus personas</EmptyMessage>
            ) : g.cargandoResumen ? (
              <EmptyMessage loading>Calculando recorridos de cada persona...</EmptyMessage>
            ) : g.errorResumen ? (
              <EmptyMessage icon>No se pudo cargar el resumen del grupo.</EmptyMessage>
            ) : g.personas.length === 0 ? (
              <EmptyMessage>Este grupo no tiene personas.</EmptyMessage>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead className="w-8">N</TableHead>
                    <TableHead>Nombres y apellidos</TableHead>
                    <TableHead>DNI</TableHead>
                    <TableHead className="text-right">Días</TableHead>
                    <TableHead className="text-right">Horas</TableHead>
                    <TableHead className="text-right">Km</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.personas.map((p, i) => {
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
                        <TableCell>{i + 1}</TableCell>
                        <TableCell className="font-medium">
                          {p.name}
                          {sinActividad && (
                            <Badge variant="outline" className="ml-2">
                              Sin actividad
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{p.uniqueId}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.dias}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.horas.toFixed(1)}</TableCell>
                        <TableCell className="text-right">{sinActividad ? '-' : p.km.toFixed(1)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4} className="font-bold">
                      TOTAL
                    </TableCell>
                    <TableCell className="text-right font-bold">{g.total.dias}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.horas.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-bold">{g.total.km.toFixed(1)}</TableCell>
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
