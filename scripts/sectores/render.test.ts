import { describe, expect, test } from 'bun:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { renderSector, validar, type Mapa, type Punto } from './render';

const cuadro: Punto[] = [[50, 50], [150, 50], [150, 150], [50, 150]];

async function salida() {
  const c = createCanvas(200, 200);
  const x = c.getContext('2d');
  x.fillStyle = '#808080';
  x.fillRect(0, 0, 200, 200);
  const buf = await renderSector(c.toBuffer('image/png'), cuadro, '07', { x: 4, y: 4 });
  const img = await loadImage(buf);
  const out = createCanvas(img.width, img.height);
  out.getContext('2d').drawImage(img, 0, 0);
  const px = (a: number, b: number) => [...out.getContext('2d').getImageData(a, b, 1, 1).data];
  return { img, px };
}

describe('renderSector', () => {
  test('conserva dentro, atenúa fuera, mismo tamaño', async () => {
    const { img, px } = await salida();
    expect([img.width, img.height]).toEqual([200, 200]);
    for (const canal of px(100, 100).slice(0, 3)) expect(Math.abs(canal - 128)).toBeLessThanOrEqual(4);
    expect(px(10, 190)[0]).toBeGreaterThan(170);
    expect(px(10, 190)[0]).toBeLessThan(235);
  });

  test('dibuja borde en el contorno', async () => {
    const { px } = await salida();
    const [r, , b] = px(50, 100);
    expect(b).toBeGreaterThan(r + 80);
  });
});

const mapa = (sectores: Mapa['sectores']): Mapa => ({
  distrito: 'pocollay', imagen: 'p.jpeg', etiqueta: { x: 0, y: 0 }, sectores,
});
const tam = () => ({ w: 200, h: 200 });

describe('validar', () => {
  test('acepta datos correctos', () => {
    expect(() => validar([mapa({ '07': cuadro })], tam, { pocollay: ['07'] })).not.toThrow();
  });
  test('rechaza vértice fuera', () => {
    const m = mapa({ '07': [[0, 0], [500, 0], [0, 10]] });
    expect(() => validar([m], tam, { pocollay: ['07'] })).toThrow(/pocollay.*07/);
  });
  test('rechaza menos de 3 vértices', () => {
    const m = mapa({ '07': [[0, 0], [10, 10]] });
    expect(() => validar([m], tam, { pocollay: ['07'] })).toThrow(/07/);
  });
  test('rechaza sector repetido entre mapas', () => {
    const m = mapa({ '07': cuadro });
    expect(() => validar([m, m], tam, { pocollay: ['07'] })).toThrow(/repetido/);
  });
  test('rechaza sector faltante', () => {
    expect(() => validar([mapa({ '07': cuadro })], tam, { pocollay: ['07', '08'] })).toThrow(/falta.*08/);
  });
});
