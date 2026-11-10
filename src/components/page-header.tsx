import type { ReactNode } from "react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"

interface PageHeaderProps {
  icon: IconSvgElement
  title: string
  description?: string
  /** Acciones alineadas a la derecha. */
  actions?: ReactNode
}

/** Encabezado estándar de página (icono + título + descripción + acciones). */
export function PageHeader({ icon, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <HugeiconsIcon icon={icon} className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-balance">{title}</h1>
          {description && <p className="text-xs text-muted-foreground text-pretty sm:text-sm">{description}</p>}
        </div>
      </div>
      {actions}
    </div>
  )
}
