// Registro de la demo: cada visita y cada pregunta se guardan en Vercel Blob (privado, Frankfurt)
// y se avisa al móvil de Chusi por ntfy. Si algo falla, la demo sigue funcionando igual.
import { put, list, get } from '@vercel/blob';

const corto = (t, n) => String(t ?? '').slice(0, n);

export function contexto(req, cuerpo = {}) {
  const ua = String(req.headers['user-agent'] ?? '');
  let ciudad = '';
  try { ciudad = decodeURIComponent(req.headers['x-vercel-ip-city'] ?? ''); } catch { /* vacío */ }
  return {
    sesion: corto(cuerpo.sesion, 40),
    de: corto(cuerpo.de, 40),
    pais: corto(req.headers['x-vercel-ip-country'], 4),
    ciudad: corto(ciudad, 60),
    dispositivo: /iPad|Tablet/i.test(ua) ? 'tableta' : /Mobi|Android|iPhone/i.test(ua) ? 'móvil' : 'ordenador',
  };
}

export async function anotar(evento) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  const fecha = new Date().toISOString();
  try {
    await put(`eventos/${fecha}-${Math.random().toString(36).slice(2, 8)}.json`, JSON.stringify({ fecha, ...evento }), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
    });
  } catch (e) { console.log(`registro: ${e.message}`); }
}

export async function avisar(titulo, mensaje) {
  const tema = process.env.NTFY_TEMA;
  if (!tema) return;
  try {
    await fetch('https://ntfy.sh/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: tema, title: corto(titulo, 120), message: corto(mensaje, 600), tags: ['zap'] }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (e) { console.log(`aviso: ${e.message}`); }
}

export const lugar = (c) => [c.ciudad, c.pais].filter(Boolean).join(', ') || 'lugar desconocido';

export async function eventos(max = 400) {
  const blobs = [];
  let cursor;
  do {
    const r = await list({ prefix: 'eventos/', limit: 1000, cursor });
    blobs.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  blobs.sort((a, b) => (a.pathname < b.pathname ? 1 : -1));
  const elegidos = blobs.slice(0, max);
  const salida = [];
  for (let i = 0; i < elegidos.length; i += 20) {
    salida.push(...await Promise.all(elegidos.slice(i, i + 20).map(async (b) => {
      try {
        const r = await get(b.pathname, { access: 'private' });
        return r ? JSON.parse(await new Response(r.stream).text()) : null;
      } catch { return null; }
    })));
  }
  return salida.filter(Boolean);
}
