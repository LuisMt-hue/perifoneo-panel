import React, { useState, useEffect, useRef } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Clock01Icon, Maximize02Icon, PauseIcon, PlayIcon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import type { PuntoRecorrido } from '../../types/perifoneo.types';
import { formatearHora } from '../../utils/formato';

/**
 * Constantes de reproducción temporal de rutas
 */
export const PLAYBACK_SPEED_OPTIONS = [1, 10, 30, 60] as const;

export interface ReproductorRutaProps {
  puntos?: PuntoRecorrido[];
  onPosicionCambio?: (punto: PuntoRecorrido) => void;
  /** Si se provee, muestra un botón para volver a encuadrar el mapa en todo el recorrido. */
  onEncuadrar?: () => void;
}

/**
 * Reproductor de Recorridos GPS estilo macOS (`ReproductorRuta`).
 *
 * Simula la reproducción temporal del trayecto GPS con controles translúcidos,
 * ajuste de velocidad, slider interactivo y barra de telemetría instantánea con iconos.
 */
export const ReproductorRuta: React.FC<ReproductorRutaProps> = ({
  puntos = [],
  onPosicionCambio,
  onEncuadrar,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(0); // 0 a 100%

  const requestRef = useRef<number | undefined>(undefined);
  const lastTimeRef = useRef<number | undefined>(undefined);

  // Duración total en milisegundos reales entre el primer y el último punto
  const totalRealTime =
    puntos.length > 1
      ? new Date(puntos[puntos.length - 1].device_time).getTime() -
        new Date(puntos[0].device_time).getTime()
      : 0;

  useEffect(() => {
    if (!isPlaying) return;

    lastTimeRef.current = performance.now();

    const animate = (time: number) => {
      if (lastTimeRef.current != null) {
        const deltaTime = time - lastTimeRef.current;
        if (totalRealTime > 0) {
          const percentDelta = ((deltaTime * speed) / totalRealTime) * 100;
          setProgress((p) => {
            const nextProgress = p + percentDelta;
            if (nextProgress >= 100) {
              setIsPlaying(false);
              return 100;
            }
            return nextProgress;
          });
        } else {
          setProgress(100);
          setIsPlaying(false);
        }
      }
      lastTimeRef.current = time;
      if (isPlaying) {
        requestRef.current = requestAnimationFrame(animate);
      }
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, speed, totalRealTime]);

  // Sincronización del punto actual según el progreso porcentual usando búsqueda binaria
  useEffect(() => {
    if (!puntos || puntos.length === 0) return;

    if (puntos.length === 1) {
      onPosicionCambio?.(puntos[0]);
      return;
    }

    const startTime = new Date(puntos[0].device_time).getTime();
    const targetTime = startTime + totalRealTime * (progress / 100);

    let left = 0;
    let right = puntos.length - 1;
    let nearest = puntos[0];

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      const midTime = new Date(puntos[mid].device_time).getTime();

      if (midTime === targetTime) {
        nearest = puntos[mid];
        break;
      }

      const diffActual = Math.abs(midTime - targetTime);
      const diffMejor = Math.abs(new Date(nearest.device_time).getTime() - targetTime);
      if (diffActual < diffMejor) {
        nearest = puntos[mid];
      }

      if (midTime < targetTime) {
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    onPosicionCambio?.(nearest);
  }, [progress, puntos, onPosicionCambio, totalRealTime]);

  if (!puntos || puntos.length === 0) return null;

  const currentPointIndex = Math.min(
    Math.floor((progress / 100) * puntos.length),
    puntos.length - 1
  );
  const currentPoint = puntos[currentPointIndex] || puntos[0];

  return (
    <div className="flex items-center gap-2 rounded-xl border bg-card/90 px-3 py-2 shadow-lg backdrop-blur-md sm:gap-3 sm:px-4">
      <Button
        size="icon-lg"
        className="shrink-0 rounded-full"
        onClick={() => {
          if (progress >= 100) setProgress(0);
          setIsPlaying(!isPlaying);
        }}
        title={isPlaying ? 'Pausar recorrido' : 'Reproducir recorrido'}
        aria-label={isPlaying ? 'Pausar recorrido' : 'Reproducir recorrido'}
      >
        <HugeiconsIcon icon={isPlaying ? PauseIcon : PlayIcon} />
      </Button>

      <Select value={String(speed)} onValueChange={(v) => setSpeed(Number(v))}>
        <SelectTrigger size="sm" className="hidden w-16 shrink-0 sm:flex" aria-label="Velocidad de reproducción">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PLAYBACK_SPEED_OPTIONS.map((opt) => (
            <SelectItem key={opt} value={String(opt)}>
              {opt}x
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Slider
        className="min-w-0 flex-1"
        min={0}
        max={100}
        step={0.1}
        value={[progress]}
        onValueChange={(v) => setProgress(Array.isArray(v) ? v[0] : v)}
      />

      {currentPoint && (
        <div className="flex shrink-0 items-center gap-1 font-mono text-2xs font-semibold">
          <HugeiconsIcon icon={Clock01Icon} className="hidden size-3 text-primary sm:block" />
          <span>{formatearHora(currentPoint.device_time)}</span>
          <span className="hidden tabular-nums text-muted-foreground sm:inline">({Math.round(progress)}%)</span>
        </div>
      )}

      {onEncuadrar && (
        <Button variant="outline" size="icon" onClick={onEncuadrar} title="Ver todo el recorrido en el mapa" aria-label="Encuadrar recorrido">
          <HugeiconsIcon icon={Maximize02Icon} />
        </Button>
      )}
    </div>
  );
};

export default ReproductorRuta;
