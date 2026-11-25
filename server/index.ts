import { config } from './config';
import { puedeVerDispositivo } from './auth';
import { getDispositivo, getNombreGrupo, type Dispositivo } from './queries';
import { datosDias, datosPersona, diasDisponibles } from './reports';
import { renderMapaDia } from './maps';
import { generarPdfIndividual } from './pdf';
import { generarDocx, type PersonaInforme } from './docx';
import { listarDispositivos, listarGrupos } from './traccar';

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

const docxResponse = (docx: Buffer, filename: string) =>
  new Response(docx, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename.replace(/[^A-Za-z0-9._-]/g, '_')}"`,
    },
  });

async function apiGrupos(req: Request, url: URL): Promise<Response> {
  const auth = req.headers.get('authorization');
  const [grupos, dispositivos] = await Promise.all([listarGrupos(auth), listarDispositivos(auth)]);
  if (!grupos || !dispositivos) return json({ error: 'No autorizado' }, 401);

  // GET /api/reportes/grupos -> grupos con al menos un dispositivo
  if (url.pathname === '/api/reportes/grupos') {
    const cuenta = new Map<number, number>();
    for (const d of dispositivos) if (d.groupId) cuenta.set(d.groupId, (cuenta.get(d.groupId) ?? 0) + 1);
    return json(
      grupos
        .filter((g) => cuenta.has(g.id))
        .map((g) => ({ id: g.id, name: g.name, personas: cuenta.get(g.id)! }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  const groupId = Number(url.searchParams.get('groupId'));
  const grupo = grupos.find((g) => g.id === groupId);
  if (!grupo) return json({ error: 'Grupo no encontrado' }, 404);
  const desde = url.searchParams.get('desde') ?? '';
  const hasta = url.searchParams.get('hasta') ?? '';
  if (!DAY_RE.test(desde) || !DAY_RE.test(hasta) || desde > hasta) return json({ error: 'Rango inválido' }, 400);
  const miembros = dispositivos.filter((d) => d.groupId === groupId).sort((a, b) => a.name.localeCompare(b.name));

  // GET /api/reportes/grupo/resumen -> una fila por persona (días, horas, km)
  if (url.pathname === '/api/reportes/grupo/resumen') {
    const personas = await conLimite(miembros, 4, async (d) => ({
      id: d.id, name: d.name, uniqueId: d.uniqueId, phone: d.phone ?? '',
      ...(await datosPersona(d.id, desde, hasta)).resumen,
    }));
    return json({ grupo: { id: grupo.id, name: grupo.name }, personas });
  }

  // GET /api/reportes/grupo/informe?...&excluir=1,2 -> .docx del grupo
  if (url.pathname === '/api/reportes/grupo/informe') {
    const excluir = new Set((url.searchParams.get('excluir') ?? '').split(',').filter(Boolean).map(Number));
    const elegidos = miembros.filter((d) => !excluir.has(d.id));
    const datos = (await conLimite(elegidos, 4, async (d) => ({ d, ...(await datosPersona(d.id, desde, hasta)) }))).filter(
      (x) => x.datos.length > 0,
    );
    if (datos.length === 0) return json({ error: 'Ninguna persona tiene actividad en el periodo' }, 400);

    // Todos los mapas del grupo, con a lo sumo 4 renders a la vez
    const trabajos = datos.flatMap((x, k) => x.datos.map((dia, j) => ({ k, j, dia })));
    const imagenes = await conLimite(trabajos, 4, (t) => renderMapaDia(t.dia.puntos, t.dia.viajes, t.dia.item.date));
    const personas: PersonaInforme[] = datos.map((x) => ({
      device: { id: x.d.id, name: x.d.name, uniqueId: x.d.uniqueId, phone: x.d.phone ?? '', model: x.d.model ?? '' } as Dispositivo,
      dias: x.datos.map((dia) => dia.item),
      mapas: [],
    }));
    trabajos.forEach((t, i) => (personas[t.k].mapas[t.j] = imagenes[i]));

    const docx = await generarDocx(grupo.name, desde, hasta, personas);
    return docxResponse(docx, `Informe_Grupo_${grupo.name}_${desde}.docx`);
  }
  return json({ error: 'No encontrado' }, 404);
}

/** Orden aleatorio (Fisher–Yates) sin modificar el arreglo original. */
function barajar<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Informe «General»: todos los perifoneadores, con los criterios anti-engaño aplicados. */
async function apiGeneral(req: Request, url: URL): Promise<Response> {
  const auth = req.headers.get('authorization');
  const [grupos, dispositivos] = await Promise.all([listarGrupos(auth), listarDispositivos(auth)]);
  if (!grupos || !dispositivos) return json({ error: 'No autorizado' }, 401);
  const desde = url.searchParams.get('desde') ?? '';
  const hasta = url.searchParams.get('hasta') ?? '';
  if (!DAY_RE.test(desde) || !DAY_RE.test(hasta) || desde > hasta) return json({ error: 'Rango inválido' }, 400);
  const zonaDe = (groupId?: number) => grupos.find((g) => g.id === groupId)?.name ?? 'SIN GRUPO';
  const todos = [...dispositivos].sort((a, b) => a.name.localeCompare(b.name));

  // GET /api/reportes/general/resumen -> una fila por perifoneador (ya filtrada)
  if (url.pathname === '/api/reportes/general/resumen') {
    const personas = await conLimite(todos, 4, async (d) => ({
      id: d.id, name: d.name, uniqueId: d.uniqueId, phone: d.phone ?? '', zona: zonaDe(d.groupId),
      ...(await datosPersona(d.id, desde, hasta, true)).resumen,
    }));
    return json({
      criterios: { ...config.filtros, alertaMaxHorasDia: config.alertaMaxHorasDia },
      personas,
    });
  }

  // GET /api/reportes/general/informe?...&excluir=1,2 -> .docx con todos, en orden aleatorio
  if (url.pathname === '/api/reportes/general/informe') {
    const excluir = new Set((url.searchParams.get('excluir') ?? '').split(',').filter(Boolean).map(Number));
    const elegidos = todos.filter((d) => !excluir.has(d.id));
    const datos = (await conLimite(elegidos, 4, async (d) => ({ d, ...(await datosPersona(d.id, desde, hasta, true)) }))).filter(
      (x) => x.datos.length > 0,
    );
    if (datos.length === 0) return json({ error: 'Ninguna persona tiene actividad en el periodo' }, 400);

    const orden = barajar(datos); // mismo orden en la Tabla 1 y en los detalles
    const trabajos = orden.flatMap((x, k) => x.datos.map((dia, j) => ({ k, j, dia })));
    const imagenes = await conLimite(trabajos, 4, (t) => renderMapaDia(t.dia.puntos, t.dia.viajes, t.dia.item.date));
    const personas: PersonaInforme[] = orden.map((x) => ({
      device: { id: x.d.id, name: x.d.name, uniqueId: x.d.uniqueId, phone: x.d.phone ?? '', model: x.d.model ?? '' } as Dispositivo,
      dias: x.datos.map((dia) => dia.item),
      mapas: [],
      zona: zonaDe(x.d.groupId),
      excluidos: x.resumen.excluidos,
    }));
    trabajos.forEach((t, i) => (personas[t.k].mapas[t.j] = imagenes[i]));

    const docx = await generarDocx('GENERAL', desde, hasta, personas, true);
    return docxResponse(docx, `Informe_General_${desde}_${hasta}.docx`);
  }
  return json({ error: 'No encontrado' }, 404);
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

  // GET /api/reportes/individual?deviceId=&dias=2026-10-24,2026-10-25[&formato=pdf]  -> .docx (o .pdf)
  if (url.pathname === '/api/reportes/individual') {
    const dias = (url.searchParams.get('dias') ?? '').split(',').filter(Boolean);
    if (dias.length === 0 || dias.length > 62 || !dias.every((d) => DAY_RE.test(d))) {
      return json({ error: 'Indica entre 1 y 62 días (YYYY-MM-DD)' }, 400);
    }
    const device = await getDispositivo(deviceId);
    if (!device) return json({ error: 'Dispositivo no encontrado' }, 404);

    const datos = await datosDias(deviceId, dias);
    const mapas = await conLimite(datos, 3, (d) => renderMapaDia(d.puntos, d.viajes, d.item.date));
    const zona = (await getNombreGrupo(deviceId)) ?? config.zonaDefecto;
    const items = datos.map((d) => d.item);
    if (url.searchParams.get('formato') === 'pdf') {
      const pdf = generarPdfIndividual(zona, device, items, mapas);
      return new Response(pdf, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Informe_Perifoneo_${device.uniqueId.replace(/[^A-Za-z0-9._-]/g, '_')}_${items[0].dayStr}.pdf"`,
        },
      });
    }
    // Informe individual: sin la tabla de horas/km por día (solo resumen y mapas)
    const docx = await generarDocx(zona, items[0].dayStr, items[items.length - 1].dayStr, [{ device, dias: items, mapas }], false, false);
    return docxResponse(docx, `Informe_Perifoneo_${device.uniqueId}_${items[0].dayStr}.docx`);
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
      if (url.pathname === '/api/reportes/grupos' || url.pathname.startsWith('/api/reportes/grupo/')) return await apiGrupos(req, url);
      if (url.pathname.startsWith('/api/reportes/general/')) return await apiGeneral(req, url);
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
