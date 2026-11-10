import { useState, type ReactNode } from "react"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowUpDownIcon,
  SearchRemoveIcon,
} from "@hugeicons/core-free-icons"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TablePagination } from "@/components/table-pagination"
import { cn } from "@/lib/utils"

export const DEFAULT_PAGE_SIZE = 25

export interface DataTableProps<TData> {
  columns: ColumnDef<TData, any>[] // eslint-disable-line @typescript-eslint/no-explicit-any
  data: TData[]
  loading?: boolean
  onRowClick?: (row: TData) => void
  footer?: ReactNode
  pagination?: boolean
  defaultPageSize?: number
  className?: string
  /** Tarjeta para móvil (< sm): sustituye la tabla por una lista. */
  mobileCard?: (row: TData) => ReactNode
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-muted-foreground">
      <HugeiconsIcon icon={SearchRemoveIcon} className="size-6" />
      <p className="text-xs font-medium text-foreground">No se encontraron registros</p>
      <p className="text-2xs">Ajusta los filtros de búsqueda para consultar la información</p>
    </div>
  )
}

/** Tabla de datos genérica: shadcn Table + TanStack Table (orden y paginación). */
export function DataTable<TData>({
  columns,
  data,
  loading = false,
  onRowClick,
  footer,
  pagination = true,
  defaultPageSize = DEFAULT_PAGE_SIZE,
  className,
  mobileCard,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [pag, setPag] = useState({ pageIndex: 0, pageSize: defaultPageSize })

  const table = useReactTable({
    data,
    columns,
    state: { sorting, ...(pagination ? { pagination: pag } : {}) },
    onSortingChange: setSorting,
    ...(pagination ? { onPaginationChange: setPag, getPaginationRowModel: getPaginationRowModel() } : {}),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const total = data.length
  const { pageIndex, pageSize } = pag
  const rows = table.getRowModel().rows

  const loadingBlock = (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  )

  return (
    <div className={cn("w-full overflow-hidden rounded-lg border bg-card", className)}>
      {mobileCard && (
        <div className="divide-y sm:hidden">
          {loading ? (
            loadingBlock
          ) : rows.length === 0 ? (
            <EmptyState />
          ) : (
            rows.map((row) => (
              <div
                key={row.id}
                onClick={() => onRowClick?.(row.original)}
                className={cn(onRowClick && "cursor-pointer active:bg-muted/50")}
              >
                {mobileCard(row.original)}
              </div>
            ))
          )}
        </div>
      )}

      <div className={cn(mobileCard && "hidden sm:block")}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <TableHead
                      key={header.id}
                      className={cn("text-2xs uppercase tracking-wide", canSort && "cursor-pointer select-none")}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          <HugeiconsIcon
                            icon={sorted === "asc" ? ArrowUp01Icon : sorted === "desc" ? ArrowDown01Icon : ArrowUpDownIcon}
                            className={cn("size-3", !sorted && "opacity-40")}
                          />
                        )}
                      </span>
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length || 1}>{loadingBlock}</TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length || 1}>
                  <EmptyState />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(onRowClick && "cursor-pointer")}
                  onClick={() => onRowClick?.(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
          {footer && <TableFooter>{footer}</TableFooter>}
        </Table>
      </div>

      {pagination && total > 0 && (
        <TablePagination
          pageIndex={pageIndex}
          pageCount={table.getPageCount()}
          pageSize={pageSize}
          total={total}
          onPageChange={(i) => table.setPageIndex(i)}
          onPageSizeChange={(n) => table.setPageSize(n)}
        />
      )}
    </div>
  )
}
