// GET /api/panel?clave=… → página privada con las visitas y preguntas de la demo, agrupadas por visita.
import { timingSafeEqual } from 'node:crypto';
import { eventos, lugar } from './_registro.mjs';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hora = (iso) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
function claveBuena(dada) {
  const buena = process.env.PANEL_CLAVE ?? '';
  const a = Buffer.from(String(dada ?? '')), b = Buffer.from(buena);
  return buena.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-robots-tag', 'noindex, nofollow');
  if (!claveBuena(req.query?.clave)) return res.status(404).send('No encontrado');
  let lista = [];
  try { lista = await eventos(); } catch (e) { return res.status(500).send(`No se pudo leer el registro: ${esc(e.message)}`); }

  const grupos = new Map();
  for (const e of lista) {
    const k = e.sesion || e.fecha;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(e);
  }
  const preguntas = lista.filter((e) => e.tipo === 'pregunta').length;
  const bloques = [...grupos.values()].map((g) => {
    g.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const p = g[0];
    const filas = g.filter((e) => e.tipo === 'pregunta').map((e) => `
      <div class="q"><span class="h">${esc(hora(e.fecha))}</span><b>${esc(e.pregunta)}</b><p>${esc(e.respuesta)}</p></div>`).join('');
    return `<section><div class="cab"><b>${esc(hora(p.fecha))}</b> · ${esc(lugar(p))} · ${esc(p.dispositivo)}${p.de ? ` · enlace «${esc(p.de)}»` : ''}
      <span class="n">${g.filter((e) => e.tipo === 'pregunta').length} preguntas</span></div>${filas || '<div class="vacio">Abrió la demo y no escribió en el chat.</div>'}</section>`;
  }).join('');

  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.status(200).send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Registro · demo Cuerva</title><style>
body{margin:0;background:#130E1E;color:#fff;font:15px/1.5 system-ui,sans-serif}main{max-width:900px;margin:0 auto;padding:24px 16px}
h1{font-size:24px;margin:0 0 4px}.r{color:#b9b3c6;margin:0 0 20px}.cifras{display:flex;gap:12px;margin-bottom:20px}.cifras div{background:#221B2F;border-radius:12px;padding:12px 16px}.cifras b{display:block;font-size:26px;color:#FFDA00}
section{background:#1A1426;border:1px solid rgba(255,255,255,.09);border-radius:14px;margin-bottom:12px;overflow:hidden}.cab{padding:12px 16px;background:#221B2F;color:#e9e6ef}.n{float:right;color:#FFDA00}
.q{padding:12px 16px;border-top:1px solid rgba(255,255,255,.06)}.q b{display:block}.q p{margin:6px 0 0;color:#b9b3c6;white-space:pre-line}.h{float:right;color:#8a8399;font-size:12px}.vacio{padding:12px 16px;color:#8a8399}
</style></head><body><main><h1>Registro de la demo de Cuerva</h1><p class="r">Visitas y preguntas, de la más reciente a la más antigua. Hora de Madrid.</p>
<div class="cifras"><div><b>${grupos.size}</b>visitas</div><div><b>${preguntas}</b>preguntas</div></div>${bloques || '<p class="r">Todavía no hay visitas registradas.</p>'}
</main></body></html>`);
}
