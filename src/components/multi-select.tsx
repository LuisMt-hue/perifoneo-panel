import { useState, type ReactNode } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export interface MultiSelectOption {
  value: number | string
  label: string
}

export interface MultiSelectProps {
  icon?: ReactNode
  label: string
  options: MultiSelectOption[]
  selectedValues: (number | string)[]
  onToggle: (value: number | string) => void
  onClear: () => void
  placeholder?: string
  /** `inline` (compacto) o `block` (ancho completo, para hojas móviles). */
  variant?: "inline" | "block"
  className?: string
}

/** Selector múltiple con búsqueda (Popover + Command de shadcn). */
export function MultiSelect({
  icon,
  label,
  options,
  selectedValues,
  onToggle,
  onClear,
  placeholder = "Buscar...",
  variant = "inline",
  className,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const count = selectedValues.length

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className={cn("h-8 gap-1.5 font-normal", variant === "block" && "w-full justify-between", className)}
          />
        }
      >
        <span className="flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
          {count > 0 && (
            <Badge variant="secondary" className="px-1.5">
              {count}
            </Badge>
          )}
        </span>
        <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-0 p-0">
        <Command>
          <CommandInput placeholder={placeholder} />
          <CommandList>
            <CommandEmpty>Sin coincidencias</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const selected = selectedValues.includes(o.value)
                return (
                  <CommandItem key={o.value} value={o.label} onSelect={() => onToggle(o.value)}>
                    <span className="truncate">{o.label}</span>
                    {selected && <HugeiconsIcon icon={Tick02Icon} className="ml-auto size-3.5" />}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
          {count > 0 && (
            <div className="border-t p-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={onClear}>
                Limpiar selección ({count})
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
