# Fotos individuales por sector

**Intención:** una foto por cada sector, para cruzar información después y colocarla en los reportes
(recuadro «Imagen de la zona»).

**Resultado:** 56 imágenes, cada una con el mapa completo de su distrito y un solo sector resaltado.

```
armedreport/sectors/individuales/
  alto-de-la-alianza/    alto-de-la-alianza_sector-01.jpeg … 05
  ciudad-nueva/          ciudad-nueva_sector-01.jpeg … 05
  gregorio-albarracin/   gregorio-albarracin_sector-01.jpeg … 18
  pocollay/              pocollay_sector-01.jpeg … 10
  tacna-cercado/         tacna-cercado_sector-01.jpeg … 18
```

Tacna Cercado: 01–06 y 13–18 salen del mapa del centro; 07–12 del mapa de Leguía.

**Aspecto:** el sector elegido conserva sus colores y lleva un borde grueso; el resto del mapa se atenúa,
pero las calles siguen legibles. Título, leyenda y tamaño originales se mantienen. El título añade «SECTOR NN».

**Enfoques considerados**
- **A. Resaltar sobre los JPEG originales (elegido por el usuario):** rápido y conserva el aspecto; no sirve para cruzar con el GPS.
- B. Polígonos con coordenadas reales: permite cruzar con el GPS; más trabajo.
- C. Geocercas dibujadas a mano en Traccar: mucho trabajo manual.

**Cómo:** los bordes de cada sector se marcan en píxeles sobre cada JPEG y se guardan en un archivo de datos,
para poder corregirlos y regenerar. Un script produce las imágenes. Los originales no se modifican.

**Orden:** primero Pocollay (10), revisión del usuario, y después los otros 46.

**Fuera de alcance:** insertar las fotos en los reportes, cruzar con el Excel o el GPS.

**A criterio de quien lo construya:** herramienta de dibujo (el proyecto ya usa `@napi-rs/canvas`),
grosor del borde, nivel de atenuado y ubicación del script.

## Cambio del 2026-11-29: se usa el enfoque B

El usuario vio las fotos de Pocollay con A y pidió B. Sustituye a «Aspecto», «Cómo» y «A criterio de quien lo construya».

- Los polígonos calcados en píxeles se ajustan a coordenadas reales con cruces de calles de OpenStreetMap
  (transformación afín) y sus vértices se pegan a la calle más cercana (máx. 35 m).
- Salida: `scripts/sectores/geo/<distrito>.geojson` (para cruzar información) y las fotos sobre mapa real,
  con los mismos nombres y carpetas.
- Lenguaje libre (Python con Pillow y numpy, ya instalados).
- Sigue igual: Pocollay primero y revisión del usuario.
- Cruzar con GPS o Excel e insertar en reportes sigue fuera de alcance.
