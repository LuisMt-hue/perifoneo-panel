import React, { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Alert02Icon, Delete02Icon, Loading03Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { ManagedDevice } from '../types';

interface DeviceDeleteConfirmModalProps {
  device: ManagedDevice | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (id: number) => Promise<void>;
  isDeleting: boolean;
}

export const DeviceDeleteConfirmModal: React.FC<DeviceDeleteConfirmModalProps> = ({
  device,
  isOpen,
  onClose,
  onConfirm,
  isDeleting,
}) => {
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) setErrorLocal(null);
  }, [isOpen]);

  if (!device) return null;

  const handleConfirm = async () => {
    try {
      await onConfirm(device.id);
    } catch (err: any) {
      setErrorLocal(err.message || 'Error al eliminar el dispositivo en Traccar.');
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(o) => !o && !isDeleting && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <HugeiconsIcon icon={Alert02Icon} />
          </AlertDialogMedia>
          <AlertDialogTitle>¿Eliminar dispositivo de Traccar?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción eliminará de forma permanente la unidad del servidor Traccar. Su configuración y datos
            operativos serán eliminados.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="rounded-lg border bg-muted/50 p-3 text-sm">
          <div className="font-bold">{device.name}</div>
          <div className="mt-1 font-mono text-xs text-muted-foreground">
            DNI: {device.uniqueId} (ID #{device.id})
          </div>
        </div>

        {errorLocal && (
          <Alert variant="destructive">
            <AlertDescription>{errorLocal}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
          <Button variant="destructive" disabled={isDeleting} onClick={handleConfirm}>
            <HugeiconsIcon icon={isDeleting ? Loading03Icon : Delete02Icon} className={isDeleting ? 'animate-spin' : ''} />
            {isDeleting ? 'Eliminando...' : 'Eliminar definitivamente'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default DeviceDeleteConfirmModal;
