import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeft01Icon,
  ArrowLeftDoubleIcon,
  ArrowRight01Icon,
  ArrowRightDoubleIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

interface TablePaginationProps {
  /** Índice de página base 0. */
  pageIndex: number
  pageCount: number
  pageSize: number
  total: number
  onPageChange: (pageIndex: number) => void
  onPageSizeChange: (size: number) => void
  /** Texto del total (por defecto "registros"). */
  noun?: string
}

/** Barra de paginación compartida por las tablas (rango mostrado, filas por página, navegación). */
export function TablePagination({
  pageIndex,
  pageCount,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  noun = "registros",
}: TablePaginationProps) {
  const inicio = total === 0 ? 0 : pageIndex * pageSize + 1
  const fin = Math.min((pageIndex + 1) * pageSize, total)
  const canPrev = pageIndex > 0
  const canNext = pageIndex < pageCount - 1

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground sm:flex-row">
      <div className="flex items-center gap-3">
        <span>
          Mostrando <strong className="tabular-nums text-foreground">{inicio}</strong> a{" "}
          <strong className="tabular-nums text-foreground">{fin}</strong> de{" "}
          <strong className="tabular-nums text-foreground">{total}</strong> {noun}
        </span>
        <div className="hidden items-center gap-1.5 sm:flex">
          <span>Filas:</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger size="sm" className="w-16">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <span className="mr-1">
          Página <strong className="tabular-nums text-foreground">{pageIndex + 1}</strong> de{" "}
          <strong className="tabular-nums text-foreground">{Math.max(1, pageCount)}</strong>
        </span>
        <Button variant="outline" size="icon-sm" onClick={() => onPageChange(0)} disabled={!canPrev} aria-label="Primera página">
          <HugeiconsIcon icon={ArrowLeftDoubleIcon} />
        </Button>
        <Button variant="outline" size="icon-sm" onClick={() => onPageChange(pageIndex - 1)} disabled={!canPrev} aria-label="Página anterior">
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>
        <Button variant="outline" size="icon-sm" onClick={() => onPageChange(pageIndex + 1)} disabled={!canNext} aria-label="Página siguiente">
          <HugeiconsIcon icon={ArrowRight01Icon} />
        </Button>
        <Button variant="outline" size="icon-sm" onClick={() => onPageChange(pageCount - 1)} disabled={!canNext} aria-label="Última página">
          <HugeiconsIcon icon={ArrowRightDoubleIcon} />
        </Button>
      </div>
    </div>
  )
}
