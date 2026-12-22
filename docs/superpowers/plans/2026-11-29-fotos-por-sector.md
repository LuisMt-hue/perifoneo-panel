# Fotos individuales por sector: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generar 56 JPEG, cada uno con el mapa de su distrito y un solo sector resaltado.

**Architecture:** Un JSON por mapa original guarda los polígonos en píxeles. Un módulo dibuja un sector sobre el JPEG y un comando recorre los JSON.

**Tech Stack:** Bun 1.4, TypeScript, `@napi-rs/canvas` (ya instalado), `bun test`.

**Spec:** `docs/superpowers/specs/2026-11-29-fotos-por-sector-design.md`

## Global Constraints

- Salida: `armedreport/sectors/individuales/<distrito>/<distrito>_sector-NN.jpeg`, `NN` con dos dígitos.
- Distritos y cantidades: `alto-de-la-alianza` 5, `ciudad-nueva` 5, `gregorio-albarracin` 18, `pocollay` 10, `tacna-cercado` 18.
- `tacna-cercado`: 01–06 y 13–18 del mapa centro; 07–12 del mapa Leguía.
- Mismo tamaño que el original. Los originales no se modifican.
- Título, leyenda y tamaño originales se mantienen; el título añade «SECTOR NN».
- Primero Pocollay y revisión del usuario; después los otros 46.
- Sin dependencias nuevas. Sin commits salvo que el usuario los pida. Nunca añadir `armedreport/` a git.

## Review Focus

- Vértice fuera de la imagen (error de calco): el comando falla y nombra mapa y sector.
- Polígono con menos de 3 vértices: mismo comportamiento.
- Sector repetido entre los dos mapas de Tacna: falla en vez de sobrescribir.
- Sector que falta en un distrito: falla cuando el distrito está completo en datos.
- Borde grueso o etiqueta «SECTOR NN» tapando título o leyenda: se revisa a la vista en las Tareas 2 y 3.

---

### Task 1: Dibujante y comando

**Files:**
- Create: `scripts/sectores/render.ts`, `scripts/sectores/generar.ts`
- Test: `scripts/sectores/render.test.ts`

**Interfaces (Produces):**

```ts
export type Punto = [x: number, y: number];
export interface Mapa {
  distrito: string;
  imagen: string;                      // nombre de archivo en armedreport/sectors/
  etiqueta: { x: number; y: number };  // esquina superior izquierda de «SECTOR NN», bajo el título
  sectores: Record<string, Punto[]>;   // claves "01".."18"
}
export function validar(mapas: Mapa[], ancho: (m: Mapa) => { w: number; h: number }, esperados: Record<string, string[]>): void; // lanza Error
export async function renderSector(imagen: Buffer, puntos: Punto[], sector: string, etiqueta: Mapa['etiqueta']): Promise<Buffer>;
```

`generar.ts`: `bun scripts/sectores/generar.ts [distrito]`. Lee `scripts/sectores/datos/*.json` (cada uno un `Mapa`), valida todo antes de escribir y crea las carpetas.

- [ ] **Step 1: Escribir las pruebas** (imagen sintética 200x200 gris medio `#808080`, polígono cuadrado 50–150)

```ts
test('conserva dentro, atenúa fuera, mismo tamaño', async () => {
  // píxel (100,100): cada canal a ±4 de 128
  // píxel (10,190): canal rojo > 170 (velo claro) y < 235 (calles legibles)
  // tamaño 200x200
});
test('dibuja borde en el contorno', async () => { /* píxel (50,100): azul > rojo + 80 */ });
test('validar rechaza vértice fuera', () => expect(() => ...).toThrow(/pocollay.*07/));
test('validar rechaza menos de 3 vértices', () => expect(() => ...).toThrow(/07/));
test('validar rechaza sector repetido entre mapas', () => expect(() => ...).toThrow(/repetido/));
test('validar rechaza sector faltante', () => expect(() => ...).toThrow(/falta/));
```

- [ ] **Step 2:** `bun test scripts/sectores` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar.** Velo blanco con alfa 0.55 en todo salvo el polígono (relleno `evenodd`); borde azul `#0000cc` de 7 px; etiqueta negra sobre caja blanca con borde, como el título; JPEG calidad 90. `esperados` se define en `generar.ts` según Global Constraints y solo se exige a los distritos presentes en `datos/`.
- [ ] **Step 4:** `bun test scripts/sectores` → PASS.

### Task 2: Calcar Pocollay y revisión

**Files:**
- Create: `scripts/sectores/datos/pocollay.json`

**Interfaces (Consumes):** `Mapa`, comando `generar.ts`.

- [ ] **Step 1:** Calcar los 10 polígonos sobre `pocollay_sectores-01-10.jpeg` (1541x1600), siguiendo las líneas azules y rojas. Ampliar recortes en el scratchpad para leer coordenadas.
- [ ] **Step 2:** Generar una imagen de control en el scratchpad con los 10 contornos sobre el original; corregir huecos y solapes visibles.
- [ ] **Step 3:** `bun scripts/sectores/generar.ts pocollay` → 10 archivos en `individuales/pocollay/`.
- [ ] **Step 4:** Abrir las 10 imágenes y comprobar borde, número y que título y leyenda no queden tapados.
- [ ] **Step 5: ALTO.** El usuario revisa Pocollay antes de la Tarea 3.

### Task 3: Los otros 46

**Files:**
- Create: `scripts/sectores/datos/{alto-de-la-alianza,ciudad-nueva,gregorio-albarracin,tacna-cercado-centro,tacna-cercado-leguia}.json`

Los dos JSON de Tacna usan `distrito: "tacna-cercado"`.

- [ ] **Step 1:** Calcar cada mapa con el método de la Tarea 2 (pasos 1 y 2).
- [ ] **Step 2:** `bun scripts/sectores/generar.ts` → 56 archivos.
- [ ] **Step 3:** `find armedreport/sectors/individuales -name '*.jpeg' | wc -l` → `56`; revisar a la vista cada imagen.
- [ ] **Step 4:** `bun test scripts/sectores` → PASS; `git status` sin cambios en archivos existentes por este trabajo.
