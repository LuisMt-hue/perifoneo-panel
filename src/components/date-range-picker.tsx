import { useMemo, useState, type ReactNode } from "react"
import { subDays, startOfWeek, startOfMonth, parseISO, format } from "date-fns"
import { es } from "date-fns/locale"
import { formatInTimeZone } from "date-fns-tz"
import type { DateRange } from "react-day-picker"
import { HugeiconsIcon } from "@hugeicons/react"
import { Calendar03Icon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { hoy, formatearFecha, ZONA_LIMA } from "@/shared/utils/formato"

export interface DateRangePickerProps {
  desde: string
  hasta: string
  onCambio: (params: { desde: string; hasta: string }) => void
  children?: ReactNode
  className?: string
}

const fechaISO = (d: Date) => formatInTimeZone(d, ZONA_LIMA, "yyyy-MM-dd")

/**
 * Selector de rango de fechas (Popover + Calendar de shadcn) con atajos rápidos.
 * Las fechas viajan como `yyyy-MM-dd` (zona Lima).
 */
export function DateRangePicker({ desde, hasta, onCambio, children, className }: DateRangePickerProps) {
  const [open, setOpen] = useState(false)

  const atajos = useMemo(() => {
    const h = hoy()
    const ayer = fechaISO(subDays(new Date(), 1))
    return [
      { label: "Hoy", desde: h, hasta: h },
      { label: "Ayer", desde: ayer, hasta: ayer },
      { label: "Esta semana", desde: fechaISO(startOfWeek(new Date(), { weekStartsOn: 1 })), hasta: h },
      { label: "Este mes", desde: fechaISO(startOfMonth(new Date())), hasta: h },
    ]
  }, [])

  const etiqueta = useMemo(() => {
    if (!desde || !hasta) return "Seleccionar fechas"
    const a = atajos.find((x) => x.desde === desde && x.hasta === hasta)
    if (a) return a.label
    if (desde === hasta) return formatearFecha(desde)
    return `${formatearFecha(desde)} – ${formatearFecha(hasta)}`
  }, [desde, hasta, atajos])

  const selected: DateRange | undefined = desde
    ? { from: parseISO(desde), to: hasta ? parseISO(hasta) : undefined }
    : undefined

  const handleSelect = (range: DateRange | undefined) => {
    if (!range?.from) return
    const d = format(range.from, "yyyy-MM-dd")
    onCambio({ desde: d, hasta: range.to ? format(range.to, "yyyy-MM-dd") : d })
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="outline" className={cn("h-8 gap-1.5 font-normal", className)} />}
      >
        <HugeiconsIcon icon={Calendar03Icon} />
        {etiqueta}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto gap-2 p-0">
        <div className="flex flex-wrap gap-1 border-b p-2">
          {atajos.map((a) => (
            <Button
              key={a.label}
              size="sm"
              variant={a.desde === desde && a.hasta === hasta ? "default" : "ghost"}
              onClick={() => {
                onCambio({ desde: a.desde, hasta: a.hasta })
                setOpen(false)
              }}
            >
              {a.label}
            </Button>
          ))}
        </div>
        <Calendar
          mode="range"
          locale={es}
          weekStartsOn={1}
          numberOfMonths={1}
          defaultMonth={selected?.from}
          selected={selected}
          onSelect={handleSelect}
        />
        {children && <div className="border-t p-2">{children}</div>}
      </PopoverContent>
    </Popover>
  )
}
