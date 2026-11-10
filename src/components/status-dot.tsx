import { cn } from "@/lib/utils"
import type { EstadoDispositivo } from "@/shared/utils/deviceStatus"

const COLOR: Record<EstadoDispositivo, string> = {
  ACTIVO: "bg-success",
  DETENIDO: "bg-warning",
  DESCONECTADO: "bg-muted-foreground/50",
}

/** Punto de color según el estado del dispositivo (pulsa cuando está activo). */
export function StatusDot({ estado, className }: { estado: EstadoDispositivo; className?: string }) {
  return (
    <span
      aria-label={estado}
      className={cn("inline-block size-2 shrink-0 rounded-full", COLOR[estado], estado === "ACTIVO" && "animate-pulse", className)}
    />
  )
}
