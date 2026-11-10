import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, Download01Icon, File01Icon, FileExportIcon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface ExportMenuProps {
  onExportExcel: () => void
  onExportPDF: () => void
  disabled?: boolean
}

/** Menú desplegable para exportar a Excel (.xlsx) o PDF. */
export function ExportMenu({ onExportExcel, onExportPDF, disabled }: ExportMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="h-8" disabled={disabled} />}>
        <HugeiconsIcon icon={Download01Icon} />
        <span className="hidden sm:inline">Exportar</span>
        <HugeiconsIcon icon={ArrowDown01Icon} className="opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onExportExcel}>
          <HugeiconsIcon icon={FileExportIcon} /> Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExportPDF}>
          <HugeiconsIcon icon={File01Icon} /> PDF (.pdf)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
