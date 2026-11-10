import { HugeiconsIcon } from "@hugeicons/react"
import { Location01Icon, UserGroupIcon } from "@hugeicons/core-free-icons"
import { Badge } from "@/components/ui/badge"

/** Insignia de grupo de Traccar ("Sin grupo" si no hay). */
export function GrupoBadge({ grupo }: { grupo: string | null | undefined }) {
  return grupo ? (
    <Badge variant="secondary" className="gap-1">
      <HugeiconsIcon icon={UserGroupIcon} />
      {grupo}
    </Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Sin grupo
    </Badge>
  )
}

/** Insignia del sector asignado ("Sin sector" si no hay). */
export function SectorBadge({ sector }: { sector: string | null | undefined }) {
  return sector ? (
    <Badge className="gap-1">
      <HugeiconsIcon icon={Location01Icon} />
      {sector}
    </Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Sin sector
    </Badge>
  )
}
