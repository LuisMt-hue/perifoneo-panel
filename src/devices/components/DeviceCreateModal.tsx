import React, { useState, useEffect } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Loading03Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CreateDevicePayload } from '../types';
import type { TraccarGeofence, TraccarGroup } from '../../live/types';
import { DeviceFormFields, type DeviceFormValues } from './DeviceFormFields';

interface DeviceCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: CreateDevicePayload) => Promise<unknown>;
  geofences: TraccarGeofence[];
  groups: TraccarGroup[];
  basesConocidas: string[];
}

const VACIO: DeviceFormValues = { name: '', uniqueId: '', phone: '', groupId: '', base: '', sector: '' };

export const DeviceCreateModal: React.FC<DeviceCreateModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  geofences,
  groups,
  basesConocidas,
}) => {
  const [values, setValues] = useState<DeviceFormValues>(VACIO);
  const [creando, setCreando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setValues(VACIO);
      setErrorLocal(null);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.name.trim()) return setErrorLocal('El nombre de la unidad es requerido.');
    if (!values.uniqueId.trim()) return setErrorLocal('El DNI o identificador único es requerido.');

    setCreando(true);
    setErrorLocal(null);
    try {
      await onCreate({
        name: values.name.trim(),
        uniqueId: values.uniqueId.trim(),
        phone: values.phone.trim() || undefined,
        base: values.base.trim() || undefined,
        sector: values.sector || undefined,
        groupId: values.groupId ? Number(values.groupId) : undefined,
        disabled: false,
      });
      onClose();
    } catch (err: any) {
      console.error('Error al crear dispositivo:', err);
      setErrorLocal(err.message || 'Error al conectar con Traccar para registrar el dispositivo.');
    } finally {
      setCreando(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && !creando && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo dispositivo</DialogTitle>
            <DialogDescription>Registra un nuevo perifoneador en Traccar.</DialogDescription>
          </DialogHeader>

          {errorLocal && (
            <Alert variant="destructive">
              <AlertDescription>{errorLocal}</AlertDescription>
            </Alert>
          )}

          <DeviceFormFields
            values={values}
            onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
            groups={groups}
            geofences={geofences}
            basesConocidas={basesConocidas}
            disabled={creando}
          />

          <DialogFooter>
            <Button type="button" variant="ghost" disabled={creando} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={creando}>
              <HugeiconsIcon icon={creando ? Loading03Icon : Add01Icon} className={creando ? 'animate-spin' : ''} />
              {creando ? 'Registrando...' : 'Registrar dispositivo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DeviceCreateModal;
