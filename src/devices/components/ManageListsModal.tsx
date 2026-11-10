import React, { useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  Delete02Icon,
  Loading03Icon,
  PencilEdit01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { TraccarGroup } from '../../live/types';
import type { ManagedDevice } from '../types';

interface ManageListsModalProps {
  isOpen: boolean;
  onClose: () => void;
  groups: TraccarGroup[];
  devices: ManagedDevice[];
  onCreateGroup: (name: string) => Promise<unknown>;
  onRenameGroup: (grupo: TraccarGroup, nuevoNombre: string) => Promise<unknown>;
  onDeleteGroup: (id: number) => Promise<unknown>;
  onRenameBase: (valorActual: string, nuevoValor: string) => Promise<unknown>;
  onDeleteBase: (valorActual: string) => Promise<unknown>;
  progresoBase: { actual: number; total: number } | null;
}

type Confirmacion = { tipo: 'grupo'; grupo: TraccarGroup } | { tipo: 'base'; nombre: string };

interface FilaProps {
  nombre: string;
  total: number;
  editando: boolean;
  valorEdicion: string;
  onValorEdicion: (v: string) => void;
  onEditar: () => void;
  onConfirmar: () => void;
  onEliminar: () => void;
}

/** Fila editable (renombrar / eliminar) compartida por las listas de grupos y bases. */
const FilaEditable: React.FC<FilaProps> = ({
  nombre,
  total,
  editando,
  valorEdicion,
  onValorEdicion,
  onEditar,
  onConfirmar,
  onEliminar,
}) => (
  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60">
    {editando ? (
      <Input
        autoFocus
        value={valorEdicion}
        onChange={(e) => onValorEdicion(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onConfirmar()}
        className="h-7 flex-1"
      />
    ) : (
      <span className="flex-1 truncate text-xs font-medium">{nombre}</span>
    )}
    <span className="shrink-0 font-mono text-2xs text-muted-foreground">{total}</span>
    {editando ? (
      <Button variant="ghost" size="icon-sm" className="text-success" onClick={onConfirmar} aria-label="Confirmar">
        <HugeiconsIcon icon={Tick02Icon} />
      </Button>
    ) : (
      <Button variant="ghost" size="icon-sm" onClick={onEditar} aria-label="Renombrar">
        <HugeiconsIcon icon={PencilEdit01Icon} />
      </Button>
    )}
    <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={onEliminar} aria-label="Eliminar">
      <HugeiconsIcon icon={Delete02Icon} />
    </Button>
  </div>
);

/**
 * Gestión de Grupos (entidad nativa de Traccar, CRUD real) y Bases (atributo de texto,
 * "CRUD" derivado de los dispositivos: renombrar/eliminar aplica en lote a quien la tenga;
 * crear una base nueva se hace desde el selector del formulario de dispositivo).
 */
export const ManageListsModal: React.FC<ManageListsModalProps> = ({
  isOpen,
  onClose,
  groups,
  devices,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
  onRenameBase,
  onDeleteBase,
  progresoBase,
}) => {
  const [nuevoGrupo, setNuevoGrupo] = useState('');
  const [editando, setEditando] = useState<string | null>(null); // `group:${id}` o `base:${nombre}`
  const [valorEdicion, setValorEdicion] = useState('');
  const [creando, setCreando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);

  const basesConConteo = useMemo(() => {
    const conteo = new Map<string, number>();
    for (const d of devices) {
      const base = String(d.attributes?.base || '').trim();
      if (base) conteo.set(base, (conteo.get(base) || 0) + 1);
    }
    return Array.from(conteo.entries())
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  }, [devices]);

  const gruposConConteo = useMemo(() => {
    const conteo = new Map<number, number>();
    for (const d of devices) {
      if (d.groupId != null) conteo.set(d.groupId, (conteo.get(d.groupId) || 0) + 1);
    }
    return [...groups]
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }))
      .map((g) => ({ ...g, total: conteo.get(g.id) || 0 }));
  }, [groups, devices]);

  const handleCrearGrupo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoGrupo.trim()) return;
    setCreando(true);
    setErrorLocal(null);
    try {
      await onCreateGroup(nuevoGrupo.trim());
      setNuevoGrupo('');
    } catch (err: any) {
      setErrorLocal(err.message || 'Error al crear el grupo.');
    } finally {
      setCreando(false);
    }
  };

  const iniciarEdicion = (key: string, valorActual: string) => {
    setEditando(key);
    setValorEdicion(valorActual);
    setErrorLocal(null);
  };

  const confirmarRenombre = async (actual: string, accion: (nuevo: string) => Promise<unknown>, msg: string) => {
    const nuevo = valorEdicion.trim();
    if (!nuevo || nuevo === actual) {
      setEditando(null);
      return;
    }
    try {
      await accion(nuevo);
      setEditando(null);
    } catch (err: any) {
      setErrorLocal(err.message || msg);
    }
  };

  const ejecutarEliminacion = async () => {
    if (!confirmacion) return;
    try {
      if (confirmacion.tipo === 'grupo') await onDeleteGroup(confirmacion.grupo.id);
      else await onDeleteBase(confirmacion.nombre);
    } catch (err: any) {
      setErrorLocal(err.message || `Error al eliminar ${confirmacion.tipo === 'grupo' ? 'el grupo' : 'la base'}.`);
    } finally {
      setConfirmacion(null);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gestionar grupos y bases</DialogTitle>
            <DialogDescription>Administra las listas usadas para clasificar a los perifoneadores.</DialogDescription>
          </DialogHeader>

          {errorLocal && (
            <Alert variant="destructive">
              <AlertDescription>{errorLocal}</AlertDescription>
            </Alert>
          )}

          {progresoBase && (
            <Alert>
              <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
              <AlertDescription>
                Actualizando dispositivos... {progresoBase.actual}/{progresoBase.total}
              </AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="grupos" className="min-h-0 flex-1">
            <TabsList className="w-full">
              <TabsTrigger value="grupos">Grupos</TabsTrigger>
              <TabsTrigger value="bases">Bases</TabsTrigger>
            </TabsList>

            <TabsContent value="grupos" className="flex min-h-0 flex-col gap-2">
              <form onSubmit={handleCrearGrupo} className="flex items-center gap-2">
                <Input
                  disabled={creando}
                  value={nuevoGrupo}
                  onChange={(e) => setNuevoGrupo(e.target.value)}
                  placeholder="Nombre del nuevo grupo"
                />
                <Button type="submit" size="icon-lg" disabled={creando || !nuevoGrupo.trim()} title="Crear grupo" aria-label="Crear grupo">
                  <HugeiconsIcon icon={creando ? Loading03Icon : Add01Icon} className={creando ? 'animate-spin' : ''} />
                </Button>
              </form>
              <ScrollArea className="max-h-72">
                {gruposConConteo.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">No hay grupos creados en Traccar aún.</p>
                )}
                {gruposConConteo.map((g) => {
                  const key = `group:${g.id}`;
                  return (
                    <FilaEditable
                      key={g.id}
                      nombre={g.name}
                      total={g.total}
                      editando={editando === key}
                      valorEdicion={valorEdicion}
                      onValorEdicion={setValorEdicion}
                      onEditar={() => iniciarEdicion(key, g.name)}
                      onConfirmar={() =>
                        confirmarRenombre(g.name, (n) => onRenameGroup(g, n), 'Error al renombrar el grupo.')
                      }
                      onEliminar={() => setConfirmacion({ tipo: 'grupo', grupo: g })}
                    />
                  );
                })}
              </ScrollArea>
            </TabsContent>

            <TabsContent value="bases" className="flex min-h-0 flex-col gap-2">
              <p className="text-2xs text-muted-foreground">
                Las bases se crean asignándolas a un dispositivo. Aquí solo se renombran o eliminan.
              </p>
              <ScrollArea className="max-h-72">
                {basesConConteo.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Ningún dispositivo tiene una base asignada aún.
                  </p>
                )}
                {basesConConteo.map((b) => {
                  const key = `base:${b.nombre}`;
                  return (
                    <FilaEditable
                      key={b.nombre}
                      nombre={b.nombre}
                      total={b.total}
                      editando={editando === key}
                      valorEdicion={valorEdicion}
                      onValorEdicion={setValorEdicion}
                      onEditar={() => iniciarEdicion(key, b.nombre)}
                      onConfirmar={() =>
                        confirmarRenombre(b.nombre, (n) => onRenameBase(b.nombre, n), 'Error al renombrar la base.')
                      }
                      onEliminar={() => setConfirmacion({ tipo: 'base', nombre: b.nombre })}
                    />
                  );
                })}
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(confirmacion)} onOpenChange={(o) => !o && setConfirmacion(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmacion?.tipo === 'grupo' ? '¿Eliminar grupo?' : '¿Eliminar base?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmacion?.tipo === 'grupo'
                ? `Se eliminará el grupo "${confirmacion.grupo.name}". Los dispositivos quedarán sin grupo.`
                : confirmacion
                  ? `Se quitará la base "${confirmacion.nombre}" de todos los dispositivos que la tengan.`
                  : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={ejecutarEliminacion}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ManageListsModal;
