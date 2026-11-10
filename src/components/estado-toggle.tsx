import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export interface EstadoToggleOption<T extends string> {
  value: T
  kind: "todos" | "activo" | "detenido" | "desconectado"
  count: number
}

interface EstadoToggleProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: EstadoToggleOption<T>[]
  /** Valor al que se vuelve al desmarcar la opción activa (por defecto el primero). */
  fallback?: T
  className?: string
}

const DOT: Record<EstadoToggleOption<string>["kind"], string> = {
  todos: "",
  activo: "bg-success",
  detenido: "bg-warning",
  desconectado: "bg-muted-foreground/50",
}

const LABEL: Record<EstadoToggleOption<string>["kind"], string> = {
  todos: "Todos",
  activo: "Activos",
  detenido: "Detenidos",
  desconectado: "Desconectados",
}

/** Filtro segmentado por estado de dispositivo (Todos / Activos / Detenidos / Desconectados). */
export function EstadoToggle<T extends string>({ value, onChange, options, fallback, className }: EstadoToggleProps<T>) {
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      spacing={0}
      className={className}
      value={[value]}
      onValueChange={(v) => onChange((v[0] ?? fallback ?? options[0].value) as T)}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} aria-label={LABEL[o.kind]} className="gap-1.5">
          {o.kind === "todos" ? <span>Todos</span> : <span className={`size-1.5 rounded-full ${DOT[o.kind]}`} />}
          <span className="tabular-nums">{o.count}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
