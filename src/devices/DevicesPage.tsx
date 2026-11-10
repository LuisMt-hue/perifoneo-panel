import React, { useMemo, useState } from 'react';
import { SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { useDevicesManager } from './hooks/useDevicesManager';
import DevicesToolbar from './components/DevicesToolbar';
import DevicesTable from './components/DevicesTable';
import DeviceCreateModal from './components/DeviceCreateModal';
import DeviceEditModal from './components/DeviceEditModal';
import DeviceDeleteConfirmModal from './components/DeviceDeleteConfirmModal';
import BulkEditModal from './components/BulkEditModal';
import ManageListsModal from './components/ManageListsModal';
import type { ManagedDevice } from './types';

export const DevicesPage: React.FC = () => {
  const {
    devices,
    paginated,
    cargando,
    error,
    recargar,
    filters,
    setFilters,
    counts,
    geofences,
    groups,
    selectedIds,
    toggleSeleccion,
    seleccionarTodosVisibles,
    deseleccionarTodo,
    crearNuevoDispositivo,
    guardarDispositivoCompleto,
    confirmarEliminarDispositivo,
    eliminandoDispositivo,
    bulkEditarCampo,
    progresoLote,
    crearGrupo,
    renombrarGrupo,
    eliminarGrupo,
    renombrarBase,
    eliminarBase,
    progresoBase,
    sortConfig,
    onSortChange,
    paginaActual,
    setPaginaActual,
    filasPorPagina,
    setFilasPorPagina,
    totalPaginas,
    totalRegistros,
  } = useDevicesManager();

  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);
  const [modalEdicionMasivaAbierto, setModalEdicionMasivaAbierto] = useState(false);
  const [modalGestionAbierto, setModalGestionAbierto] = useState(false);
  const [dispositivoParaEditar, setDispositivoParaEditar] = useState<ManagedDevice | null>(null);
  const [dispositivoParaEliminar, setDispositivoParaEliminar] = useState<ManagedDevice | null>(null);

  const basesConocidas = useMemo(() => {
    const set = new Set<string>();
    for (const d of devices) {
      const base = String(d.attributes?.base || '').trim();
      if (base) set.add(base);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [devices]);

  const handleBulkEditSubmit = async (fieldOrKey: string, valor: string, isAttribute: boolean) => {
    const value = fieldOrKey === 'groupId' ? (valor ? Number(valor) : null) : valor;
    await bulkEditarCampo(Array.from(selectedIds), fieldOrKey, value, isAttribute);
    setModalEdicionMasivaAbierto(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-background p-3 sm:p-5 lg:p-7">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 sm:gap-5">
        <PageHeader
          icon={SmartPhone01Icon}
          title="Dispositivos de perifoneo"
          description="Perifoneadores y unidades móviles conectadas a Traccar."
        />

        {error && (
          <Alert variant="destructive">
            <AlertDescription>Error de conexión con Traccar: {error}</AlertDescription>
            <AlertAction>
              <Button size="xs" variant="outline" onClick={recargar}>
                Reintentar
              </Button>
            </AlertAction>
          </Alert>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <DevicesToolbar
            filters={filters}
            onFilterChange={setFilters}
            counts={counts}
            onOpenCreateDevice={() => setModalCrearAbierto(true)}
            onOpenManageLists={() => setModalGestionAbierto(true)}
          />

          <DevicesTable
            devices={paginated}
            selectedIds={selectedIds}
            onToggleSeleccion={toggleSeleccion}
            onSeleccionarTodos={seleccionarTodosVisibles}
            onDeseleccionarTodo={deseleccionarTodo}
            onOpenEditModal={(dev) => setDispositivoParaEditar(dev)}
            onEliminarDispositivo={(dev) => setDispositivoParaEliminar(dev)}
            onOpenBulkEdit={() => setModalEdicionMasivaAbierto(true)}
            sortConfig={sortConfig}
            onSortChange={onSortChange}
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            onCambiarPagina={setPaginaActual}
            filasPorPagina={filasPorPagina}
            onCambiarFilasPorPagina={setFilasPorPagina}
            totalRegistros={totalRegistros}
            cargando={cargando}
          />
        </Card>
      </div>

      <DeviceCreateModal
        isOpen={modalCrearAbierto}
        onClose={() => setModalCrearAbierto(false)}
        onCreate={crearNuevoDispositivo}
        geofences={geofences}
        groups={groups}
        basesConocidas={basesConocidas}
      />

      <DeviceEditModal
        device={dispositivoParaEditar}
        isOpen={Boolean(dispositivoParaEditar)}
        onClose={() => setDispositivoParaEditar(null)}
        onSave={guardarDispositivoCompleto}
        geofences={geofences}
        groups={groups}
        basesConocidas={basesConocidas}
      />

      <DeviceDeleteConfirmModal
        device={dispositivoParaEliminar}
        isOpen={Boolean(dispositivoParaEliminar)}
        onClose={() => setDispositivoParaEliminar(null)}
        onConfirm={async (id) => {
          await confirmarEliminarDispositivo(id);
          setDispositivoParaEliminar(null);
        }}
        isDeleting={eliminandoDispositivo}
      />

      <BulkEditModal
        isOpen={modalEdicionMasivaAbierto}
        onClose={() => setModalEdicionMasivaAbierto(false)}
        onSubmit={handleBulkEditSubmit}
        totalSeleccionados={selectedIds.size}
        progreso={progresoLote}
        geofences={geofences}
        groups={groups}
        basesConocidas={basesConocidas}
      />

      <ManageListsModal
        isOpen={modalGestionAbierto}
        onClose={() => setModalGestionAbierto(false)}
        groups={groups}
        devices={devices}
        onCreateGroup={crearGrupo}
        onRenameGroup={renombrarGrupo}
        onDeleteGroup={eliminarGrupo}
        onRenameBase={renombrarBase}
        onDeleteBase={eliminarBase}
        progresoBase={progresoBase}
      />
    </div>
  );
};

export default DevicesPage;
