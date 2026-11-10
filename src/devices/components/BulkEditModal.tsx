import React, { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchSelect } from '@/components/search-select';
import type { TraccarGeofence, TraccarGroup } from '../../live/types';
import { useDeviceOptions } from './DeviceFormFields';

type CampoEditable = 'base' | 'sector' | 'groupId';

interface BulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (fieldOrKey: string, value: string, isAttribute: boolean) => Promise<void>;
  totalSeleccionados: number;
  progreso: { actual: number; total: number } | null;
  geofences: TraccarGeofence[];
  groups: TraccarGroup[];
  basesConocidas: string[];
}

const CAMPOS: Array<{ value: CampoEditable; label: string }> = [
  { value: 'base', label: 'Base' },
  { value: 'sector', label: 'Sector' },
  { value: 'groupId', label: 'Grupo' },
];

export const BulkEditModal: React.FC<BulkEditModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  totalSeleccionados,
  progreso,
  geofences,
  groups,
  basesConocidas,
}) => {
  const [campo, setCampo] = useState<CampoEditable>('base');
  const [valor, setValor] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const { opcionesGrupo, opcionesSector, opcionesBase } = useDeviceOptions(groups, geofences, basesConocidas);

  const isExecuting = progreso !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLocal(null);
    try {
      await onSubmit(campo, valor.trim(), campo !== 'groupId');
      setValor('');
    } catch (err: any) {
      setErrorLocal(err.message || 'Error al aplicar el cambio en masa.');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && !isExecuting && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar en masa ({totalSeleccionados} dispositivos)</DialogTitle>
            <DialogDescription>Aplica el mismo valor a los dispositivos seleccionados.</DialogDescription>
          </DialogHeader>

          {errorLocal && (
            <Alert variant="destructive">
              <AlertDescription>{errorLocal}</AlertDescription>
            </Alert>
          )}

          <Field>
            <FieldLabel>Campo a modificar</FieldLabel>
            <Select
              value={campo}
              disabled={isExecuting}
              onValueChange={(v) => {
                setCampo(v as CampoEditable);
                setValor('');
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CAMPOS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Nuevo valor para los {totalSeleccionados} dispositivos</FieldLabel>
            {campo === 'base' && (
              <SearchSelect
                options={opcionesBase}
                value={valor}
                onChange={setValor}
                placeholder="Buscar o escribir una base..."
                emptyOptionLabel="Sin base (borra el atributo)"
                allowCustomValue
                disabled={isExecuting}
              />
            )}
            {campo === 'sector' && (
              <SearchSelect
                options={opcionesSector}
                value={valor}
                onChange={setValor}
                placeholder="Buscar sector..."
                emptyOptionLabel="Sin sector"
                allowCustomValue={false}
                disabled={isExecuting}
              />
            )}
            {campo === 'groupId' && (
              <SearchSelect
                options={opcionesGrupo}
                value={valor}
                onChange={setValor}
                placeholder={opcionesGrupo.length === 0 ? 'Sin grupos en Traccar' : 'Buscar grupo...'}
                emptyOptionLabel="Sin grupo"
                allowCustomValue={false}
                disabled={isExecuting}
              />
            )}
          </Field>

          {progreso && (
            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/50 p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2">
                  <HugeiconsIcon icon={Loading03Icon} className="size-3.5 animate-spin text-primary" />
                  Actualizando en lote...
                </span>
                <span className="font-mono">
                  {progreso.actual} / {progreso.total}
                </span>
              </div>
              <Progress value={(progreso.actual / progreso.total) * 100} />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" disabled={isExecuting} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isExecuting}>
              <HugeiconsIcon icon={isExecuting ? Loading03Icon : Tick02Icon} className={isExecuting ? 'animate-spin' : ''} />
              Aplicar cambio en masa
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BulkEditModal;
