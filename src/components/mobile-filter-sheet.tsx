import { useState, type ReactNode } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { FilterIcon } from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

interface MobileFilterSheetProps {
  /** Controles de filtros a mostrar dentro de la hoja. */
  children: ReactNode
  /** Cantidad de filtros activos (badge sobre el botón). */
  activeCount?: number
  /** Clase de visibilidad responsiva (ej. `md:hidden`) aplicada al botón. */
  className?: string
}

/** Botón "Filtros" + hoja inferior (Sheet de shadcn) para móvil. */
export function MobileFilterSheet({ children, activeCount = 0, className }: MobileFilterSheetProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className}>
      <Button variant="outline" className="h-8 gap-1.5" onClick={() => setOpen(true)}>
        <HugeiconsIcon icon={FilterIcon} />
        Filtros
        {activeCount > 0 && <Badge className="px-1.5">{activeCount}</Badge>}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filtros</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-3 p-4 pt-0">{children}</div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
