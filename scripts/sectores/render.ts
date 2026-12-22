import { createCanvas, loadImage, type SKRSContext2D } from '@napi-rs/canvas';

export type Punto = [x: number, y: number];
export interface Mapa {
  distrito: string;
  imagen: string; // nombre de archivo en armedreport/sectors/
  etiqueta: { x: number; y: number }; // esquina superior izquierda de «SECTOR NN», bajo el título
  sectores: Record<string, Punto[]>; // claves "01".."18"
}

/** Lanza Error ante un polígono mal calcado, un sector repetido o uno que falta. */
export function validar(
  mapas: Mapa[],
  tamano: (m: Mapa) => { w: number; h: number },
  esperados: Record<string, string[]>,
): void {
  const vistos = new Map<string, Set<string>>();
  for (const m of mapas) {
    if (!esperados[m.distrito]) throw new Error(`Distrito desconocido: ${m.distrito}`);
    const { w, h } = tamano(m);
    const del = vistos.get(m.distrito) ?? new Set<string>();
    vistos.set(m.distrito, del);
    for (const [sector, puntos] of Object.entries(m.sectores)) {
      const donde = `${m.distrito} (${m.imagen}) sector ${sector}`;
      if (!esperados[m.distrito].includes(sector)) throw new Error(`${donde}: no existe en el distrito`);
      if (del.has(sector)) throw new Error(`${donde}: repetido`);
      del.add(sector);
      if (puntos.length < 3) throw new Error(`${donde}: menos de 3 vértices`);
      if (puntos.some(([x, y]) => x < 0 || y < 0 || x > w || y > h)) throw new Error(`${donde}: vértice fuera de la imagen`);
    }
  }
  for (const [distrito, del] of vistos) {
    const faltan = esperados[distrito].filter((s) => !del.has(s));
    if (faltan.length) throw new Error(`${distrito}: falta el sector ${faltan.join(', ')}`);
  }
}

function trazar(ctx: SKRSContext2D, puntos: Punto[]) {
  puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** JPEG del mapa con un solo sector resaltado: velo claro fuera, borde azul y etiqueta. */
export async function renderSector(
  imagen: Buffer,
  puntos: Punto[],
  sector: string,
  etiqueta: Mapa['etiqueta'],
): Promise<Buffer> {
  const img = await loadImage(imagen);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  ctx.beginPath();
  ctx.rect(0, 0, img.width, img.height);
  trazar(ctx, puntos);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill('evenodd');

  ctx.beginPath();
  trazar(ctx, puntos);
  ctx.strokeStyle = '#0000cc';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();

  const texto = `SECTOR ${sector}`;
  ctx.font = 'bold 40px sans-serif';
  const ancho = ctx.measureText(texto).width + 40;
  ctx.fillStyle = '#fff';
  ctx.fillRect(etiqueta.x, etiqueta.y, ancho, 60);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.strokeRect(etiqueta.x, etiqueta.y, ancho, 60);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, etiqueta.x + 20, etiqueta.y + 32);

  return canvas.toBuffer('image/jpeg', 90);
}
