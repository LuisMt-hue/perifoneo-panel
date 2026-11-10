import { useMemo, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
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

export interface SearchSelectOption {
  value: string
  label: string
  /** Texto secundario a la derecha (ej. DNI). */
  sublabel?: string
  /** Texto adicional (no visible) que también se compara al buscar. */
  keywords?: string
}

interface SearchSelectProps {
  options: SearchSelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  emptyOptionLabel?: string
  /** Si es true (default), un texto que no coincide con ninguna opción se acepta como valor nuevo. */
  allowCustomValue?: boolean
  disabled?: boolean
  className?: string
}

/**
 * Selector con búsqueda (Popover + Command de shadcn). Con `allowCustomValue`
 * permite confirmar un texto libre; sin él solo valores de la lista.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  placeholder = "Buscar...",
  emptyOptionLabel = "Sin asignar",
  allowCustomValue = true,
  disabled = false,
  className,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const current = useMemo(() => options.find((o) => o.value === value), [options, value])
  const display = current?.label ?? value
  const trimmed = query.trim()
  const exact = options.some((o) => o.label.toLowerCase() === trimmed.toLowerCase())

  const pick = (v: string) => {
    onChange(v)
    setOpen(false)
    setQuery("")
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setQuery("")
      }}
    >
      <PopoverTrigger
        disabled={disabled}
        render={
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn("h-8 w-full justify-between px-2.5 font-normal", className)}
          />
        }
      >
        <span className={cn("truncate", !display && "text-muted-foreground")}>
          {display || placeholder}
        </span>
        <span className="flex items-center gap-1">
          {value && !disabled && (
            <span
              role="button"
              aria-label="Limpiar"
              className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.stopPropagation()
                onChange("")
              }}
            >
              <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
            </span>
          )}
          <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5 opacity-50" />
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-52 gap-0 p-0">
        <Command>
          <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>Sin coincidencias</CommandEmpty>
            <CommandGroup>
              {!trimmed && (
                <CommandItem value="__vacio__" onSelect={() => pick("")} className="italic text-muted-foreground">
                  {emptyOptionLabel}
                </CommandItem>
              )}
              {allowCustomValue && trimmed && !exact && (
                <CommandItem value={`__custom__ ${trimmed}`} forceMount onSelect={() => pick(trimmed)}>
                  Usar "{trimmed}"
                </CommandItem>
              )}
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.keywords ?? ""}`}
                  onSelect={() => pick(o.value)}
                  data-checked={o.value === value}
                >
                  <span className="truncate">{o.label}</span>
                  {o.sublabel && (
                    <span className="ml-auto font-mono text-2xs text-muted-foreground">{o.sublabel}</span>
                  )}
                  {o.value === value && <HugeiconsIcon icon={Tick02Icon} className="ml-auto size-3.5" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
