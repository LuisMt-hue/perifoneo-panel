import type { ReactNode } from "react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Card, CardAction, CardContent, CardDescription, CardHeader } from "@/components/ui/card"

interface StatCardProps {
  icon: IconSvgElement
  label: string
  value: ReactNode
  hint?: string
}

/** Tarjeta métrica (etiqueta + valor + nota) usada en Historial y Dispositivos. */
export function StatCard({ icon, label, value, hint }: StatCardProps) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardAction>
          <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
            <HugeiconsIcon icon={icon} className="size-4" />
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="font-mono text-2xl font-bold tabular-nums">{value}</div>
        {hint && <p className="mt-1 text-2xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}
