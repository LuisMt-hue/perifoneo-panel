import React, { useMemo } from 'react';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SearchSelect } from '@/components/search-select';
import type { TraccarGeofence, TraccarGroup } from '../../live/types';

/** Opciones de grupo / sector / base para los selectores de dispositivos. */
export function useDeviceOptions(groups: TraccarGroup[], geofences: TraccarGeofence[], basesConocidas: string[]) {
  const opcionesGrupo = useMemo(() => groups.map((g) => ({ value: String(g.id), label: g.name })), [groups]);
  const opcionesSector = useMemo(() => geofences.map((g) => ({ value: g.name, label: g.name })), [geofences]);
  const opcionesBase = useMemo(() => basesConocidas.map((b) => ({ value: b, label: b })), [basesConocidas]);
  return { opcionesGrupo, opcionesSector, opcionesBase };
}

export interface DeviceFormValues {
  name: string;
  uniqueId: string;
  phone: string;
  groupId: string;
  base: string;
  sector: string;
}

interface DeviceFormFieldsProps {
  values: DeviceFormValues;
  onChange: (patch: Partial<DeviceFormValues>) => void;
  groups: TraccarGroup[];
  geofences: TraccarGeofence[];
  basesConocidas: string[];
  disabled?: boolean;
}

/** Campos compartidos de los formularios de alta y edición de dispositivos. */
export const DeviceFormFields: React.FC<DeviceFormFieldsProps> = ({
  values,
  onChange,
  groups,
  geofences,
  basesConocidas,
  disabled,
}) => {
  const { opcionesGrupo, opcionesSector, opcionesBase } = useDeviceOptions(groups, geofences, basesConocidas);

  return (
    <FieldGroup className="gap-4">
      <Field>
        <FieldLabel htmlFor="dev-name">Nombre *</FieldLabel>
        <Input
          id="dev-name"
          required
          disabled={disabled}
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="dev-dni">DNI *</FieldLabel>
          <Input
            id="dev-dni"
            required
            disabled={disabled}
            className="font-mono"
            value={values.uniqueId}
            onChange={(e) => onChange({ uniqueId: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="dev-phone">Celular</FieldLabel>
          <Input
            id="dev-phone"
            disabled={disabled}
            className="font-mono"
            placeholder="Número telefónico"
            value={values.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
          />
        </Field>
      </div>

      <Field>
        <FieldLabel>Grupo</FieldLabel>
        <SearchSelect
          options={opcionesGrupo}
          value={values.groupId}
          onChange={(groupId) => onChange({ groupId })}
          placeholder={opcionesGrupo.length === 0 ? 'Sin grupos en Traccar' : 'Buscar grupo...'}
          emptyOptionLabel="Sin grupo"
          allowCustomValue={false}
          disabled={disabled}
        />
      </Field>

      <Field>
        <FieldLabel>Base</FieldLabel>
        <SearchSelect
          options={opcionesBase}
          value={values.base}
          onChange={(base) => onChange({ base })}
          placeholder="Buscar o escribir una base..."
          emptyOptionLabel="Sin base"
          allowCustomValue
          disabled={disabled}
        />
      </Field>

      <Field>
        <FieldLabel>Sector</FieldLabel>
        <SearchSelect
          options={opcionesSector}
          value={values.sector}
          onChange={(sector) => onChange({ sector })}
          placeholder="Buscar sector..."
          emptyOptionLabel="Sin sector"
          allowCustomValue={false}
          disabled={disabled}
        />
      </Field>
    </FieldGroup>
  );
};
