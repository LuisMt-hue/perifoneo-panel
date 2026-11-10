import type { ReactNode } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

interface PasoCardProps {
  /** Número del paso (1, 2, 3...). */
  n: number;
  titulo: string;
  icon: IconSvgElement;
  descripcion?: string;
  /** Contenido alineado a la derecha del encabezado (badge, botón...). */
  accion?: ReactNode;
  /** Pie de tarjeta (totales, resumen...). */
  pie?: ReactNode;
  children: ReactNode;
}

/** Tarjeta de un paso del flujo de reportes. La usan los dos modos (persona y grupo). */
export function PasoCard({ n, titulo, icon, descripcion, accion, pie, children }: PasoCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wider">
          <HugeiconsIcon icon={icon} className="size-3.5 text-primary" />
          {n}. {titulo}
        </CardTitle>
        {descripcion && <CardDescription>{descripcion}</CardDescription>}
        {accion && <CardAction>{accion}</CardAction>}
      </CardHeader>
      <CardContent className="flex flex-col gap-2">{children}</CardContent>
      {pie && <CardFooter className="justify-between border-t text-xs">{pie}</CardFooter>}
    </Card>
  );
}
