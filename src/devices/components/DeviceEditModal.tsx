import React, { useState, useEffect } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Loading03Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import type { TraccarDevice, ManagedDevice } from '../types';
import type { TraccarGeofence, TraccarGroup } from '../../live/types';
import { DeviceFormFields, type DeviceFormValues } from './DeviceFormFields';

interface DeviceEditModalProps {
  device: ManagedDevice | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (device: TraccarDevice) => Promise<unknown>;
  geofences: TraccarGeofence[];
  groups: TraccarGroup[];
  basesConocidas: string[];
}

const VACIO: DeviceFormValues = { name: '', uniqueId: '', phone: '', groupId: '', base: '', sector: '' };

export const DeviceEditModal: React.FC<DeviceEditModalProps> = ({
  device,
  isOpen,
  onClose,
  onSave,
  geofences,
  groups,
  basesConocidas,
}) => {
  const [values, setValues] = useState<DeviceFormValues>(VACIO);
  const [disabled, setDisabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (device && isOpen) {
      setValues({
        name: device.name || '',
        uniqueId: device.uniqueId || '',
        phone: device.phone || '',
        groupId: device.groupId != null ? String(device.groupId) : '',
        base: device.attributes?.base ? String(device.attributes.base) : '',
        sector: device.attributes?.sector ? String(device.attributes.sector) : '',
      });
      setDisabled(Boolean(device.disabled));
      setErrorLocal(null);
    }
  }, [device, isOpen]);

  if (!device) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorLocal(null);
    try {
      const finalAttributes: Record<string, any> = { ...(device.attributes || {}) };
      if (values.base.trim()) finalAttributes.base = values.base.trim();
      else delete finalAttributes.base;
      if (values.sector) finalAttributes.sector = values.sector;
      else delete finalAttributes.sector;

      const updatedDevice: TraccarDevice = {
        id: device.id,
        name: values.name.trim(),
        uniqueId: values.uniqueId.trim(),
        phone: values.phone.trim() || undefined,
        contact: device.contact,
        category: device.category,
        disabled,
        status: device.status,
        lastUpdate: device.lastUpdate,
        positionId: device.positionId,
        groupId: values.groupId ? Number(values.groupId) : undefined,
        model: device.model,
        attributes: finalAttributes,
      };

      await onSave(updatedDevice);
      onClose();
    } catch (err: any) {
      console.error('Error al actualizar dispositivo:', err);
      setErrorLocal(err.message || 'Error al guardar los cambios en Traccar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar dispositivo</DialogTitle>
            <DialogDescription>
              {device.name} · ID #{device.id}
            </DialogDescription>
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
            disabled={saving}
          />

          <Field orientation="horizontal" className="rounded-lg border p-3">
            <FieldContent>
              <FieldLabel htmlFor="dev-enabled">Habilitación</FieldLabel>
              <FieldDescription>
                {disabled ? 'Deshabilitado en Traccar' : 'Habilitado y activo para rastreo'}
              </FieldDescription>
            </FieldContent>
            <Switch id="dev-enabled" disabled={saving} checked={!disabled} onCheckedChange={(v) => setDisabled(!v)} />
          </Field>

          <DialogFooter>
            <Button type="button" variant="ghost" disabled={saving} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !values.name.trim() || !values.uniqueId.trim()}>
              <HugeiconsIcon icon={saving ? Loading03Icon : Tick02Icon} className={saving ? 'animate-spin' : ''} />
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DeviceEditModal;
