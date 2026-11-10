import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Layers01Icon, Route01Icon, Maximize02Icon } from '@hugeicons/core-free-icons';
import { Toggle } from '@/components/ui/toggle';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface LiveMapToolbarProps {
  onCenterAll: () => void;
  mostrarRecorrido: boolean;
  onToggleRecorrido: () => void;
  mostrarGeocercas: boolean;
  onToggleGeocercas: () => void;
}

/** Herramientas flotantes del mapa: centrar, recorrido en vivo y geocercas. */
export const LiveMapToolbar: React.FC<LiveMapToolbarProps> = ({
  onCenterAll,
  mostrarRecorrido,
  onToggleRecorrido,
  mostrarGeocercas,
  onToggleGeocercas,
}) => {
  return (
    <div className="absolute right-3 top-3 z-20 flex flex-col gap-1 rounded-xl border bg-card/90 p-1 shadow-lg backdrop-blur-md">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button variant="ghost" size="icon-lg" onClick={onCenterAll} aria-label="Centrar en todos los dispositivos" />
          }
        >
          <HugeiconsIcon icon={Maximize02Icon} />
        </TooltipTrigger>
        <TooltipContent side="left">Centrar en todos los dispositivos</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              size="lg"
              pressed={mostrarRecorrido}
              onPressedChange={onToggleRecorrido}
              aria-label="Recorrido en tiempo real"
            />
          }
        >
          <HugeiconsIcon icon={Route01Icon} />
        </TooltipTrigger>
        <TooltipContent side="left">
          {mostrarRecorrido ? 'Ocultar recorrido' : 'Ver recorrido en tiempo real'}
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle size="lg" pressed={mostrarGeocercas} onPressedChange={onToggleGeocercas} aria-label="Geocercas" />
          }
        >
          <HugeiconsIcon icon={Layers01Icon} />
        </TooltipTrigger>
        <TooltipContent side="left">{mostrarGeocercas ? 'Ocultar geocercas' : 'Mostrar geocercas'}</TooltipContent>
      </Tooltip>
    </div>
  );
};

export default React.memo(LiveMapToolbar);
