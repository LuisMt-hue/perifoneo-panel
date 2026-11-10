import { config } from './config';
import { puedeVerDispositivo } from './auth';
import { getDispositivo } from './queries';
import { datosDias, diasDisponibles } from './reports';
import { renderMapaDia } from './maps';
import { generarDocx } from './docx';

const json = (data: unknown, status = 200) => Response.json(data, { status });
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Ejecuta `fn` sobre `items` con a lo sumo `n` tareas a la vez, conservando el orden. */
async function conLimite<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

async function apiReportes(req: Request, url: URL): Promise<Response> {
  const deviceId = Number(url.searchParams.get('deviceId'));
  if (!Number.isInteger(deviceId) || deviceId <= 0) return json({ error: 'deviceId inválido' }, 400);
  if (!(await puedeVerDispositivo(req.headers.get('authorization'), deviceId))) return json({ error: 'No autorizado' }, 401);

  // GET /api/reportes/dias?deviceId=&desde=YYYY-MM-DD&hasta=YYYY-MM-DD
  if (url.pathname === '/api/reportes/dias') {
    const desde = url.searchParams.get('desde') ?? '';
    const hasta = url.searchParams.get('hasta') ?? '';
    if (!DAY_RE.test(desde) || !DAY_RE.test(hasta) || desde > hasta) return json({ error: 'Rango inválido' }, 400);
    return json(await diasDisponibles(deviceId, desde, hasta));
  }

  // GET /api/reportes/individual?deviceId=&dias=2026-10-24,2026-10-25  -> .docx
  if (url.pathname === '/api/reportes/individual') {
    const dias = (url.searchParams.get('dias') ?? '').split(',').filter(Boolean);
    if (dias.length === 0 || dias.length > 6 || !dias.every((d) => DAY_RE.test(d))) {
      return json({ error: 'Indica entre 1 y 6 días (YYYY-MM-DD)' }, 400);
    }
    const device = await getDispositivo(deviceId);
    if (!device) return json({ error: 'Dispositivo no encontrado' }, 404);

    const datos = await datosDias(deviceId, dias);
    const mapas = await conLimite(datos, 3, (d) => renderMapaDia(d.puntos, d.viajes, d.item.date));
    const docx = await generarDocx(device, datos.map((d) => d.item), mapas);
    return new Response(docx, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="Informe_Perifoneo_${device.uniqueId}_${datos[0].item.dayStr}.docx"`,
      },
    });
  }
  return json({ error: 'No encontrado' }, 404);
}

/** Proxy HTTP transparente hacia Traccar para el resto de /api/*. */
function proxyTraccar(req: Request, url: URL): Promise<Response> {
  const headers = new Headers(req.headers);
  headers.delete('host');
  return fetch(config.traccarUrl + url.pathname + url.search, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body,
    redirect: 'manual',
  });
}

/** Archivos estáticos de dist/ con fallback SPA a index.html. */
async function estatico(pathname: string): Promise<Response> {
  const safe = pathname.replace(/\.\.+/g, '');
  let file = Bun.file(`${config.distDir}${safe}`);
  if (safe === '/' || !(await file.exists())) file = Bun.file(`${config.distDir}/index.html`);
  const headers: Record<string, string> = {};
  if (safe.startsWith('/assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  else if (file.name?.endsWith('index.html')) headers['Cache-Control'] = 'no-cache';
  return new Response(file, { headers });
}

type WsData = { upstream?: WebSocket; queue: (string | Buffer)[]; path: string; cookie: string | null };

const server = Bun.serve<WsData>({
  port: config.port,
  idleTimeout: 120,
  async fetch(req, srv) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/health') return new Response('healthy\n');
      if (url.pathname === '/api/socket' && req.headers.get('upgrade') === 'websocket') {
        const ok = srv.upgrade(req, { data: { queue: [], path: url.pathname + url.search, cookie: req.headers.get('cookie') } });
        return ok ? undefined : new Response('Upgrade fallido', { status: 400 });
      }
      if (url.pathname.startsWith('/api/reportes/')) return await apiReportes(req, url);
      if (url.pathname.startsWith('/api/')) return await proxyTraccar(req, url);
      return await estatico(url.pathname);
    } catch (err) {
      console.error(err);
      return json({ error: 'Error interno' }, 500);
    }
  },
  // Proxy WebSocket (posiciones en tiempo real) hacia Traccar
  websocket: {
    open(ws) {
      const target = config.traccarUrl.replace(/^http/, 'ws') + ws.data.path;
      const up = new WebSocket(target, { headers: ws.data.cookie ? { Cookie: ws.data.cookie } : undefined } as never);
      ws.data.upstream = up;
      up.onopen = () => ws.data.queue.splice(0).forEach((m) => up.send(m));
      up.onmessage = (e) => ws.send(e.data as string);
      up.onclose = () => ws.close();
      up.onerror = () => ws.close();
    },
    message(ws, msg) {
      const up = ws.data.upstream;
      if (up?.readyState === WebSocket.OPEN) up.send(msg);
      else ws.data.queue.push(msg);
    },
    close(ws) {
      ws.data.upstream?.close();
    },
  },
});

console.log(`Servidor en http://localhost:${server.port}  (Traccar: ${config.traccarUrl})`);
