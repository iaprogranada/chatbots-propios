// POST /api/registro { tipo: 'visita'|'pregunta', sesion, de, pregunta?, respuesta?, fuentes? }
// Lo envía registro.js desde la página: anota la visita o la pregunta y avisa al móvil.
import { contexto, anotar, avisar, lugar } from './_registro.mjs';

// Lo mínimo para no guardar datos sensibles si alguien los escribe en el chat.
const ocultar = (t) => String(t ?? '')
  .replace(/\b[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]{4}){3,7}\b/gi, '[IBAN oculto]')
  .replace(/\b\d(?:[\s-]?\d){12,18}\b/g, '[número oculto]')
  .replace(/\b[XYZ]?[\s-]?\d{7,8}[\s-]?[A-Z]\b/gi, '[DNI oculto]')
  .replace(/\b(contrase[nñ]a|password|clave|pin)\b\s*[:=]?\s*\S+/gi, '[contraseña oculta]');

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'solo POST' });
  let cuerpo = {};
  try { cuerpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {}); } catch { /* vacío */ }
  const c = contexto(req, cuerpo);
  if (cuerpo.tipo === 'pregunta') {
    const pregunta = ocultar(String(cuerpo.pregunta ?? '').slice(0, 1000)).trim();
    if (!pregunta) return res.status(204).end();
    const fuentes = Array.isArray(cuerpo.fuentes) ? cuerpo.fuentes.map(String).filter((u) => u.startsWith('https://cuervaenergia.com/')).slice(0, 3) : [];
    await Promise.all([
      anotar({ tipo: 'pregunta', ...c, pregunta, respuesta: String(cuerpo.respuesta ?? '').slice(0, 3000), fuentes }),
      avisar(`Pregunta en la demo de Cuerva (${lugar(c)})`, pregunta),
    ]);
  } else {
    await Promise.all([
      anotar({ tipo: 'visita', ...c }),
      avisar('Visita a la demo de Cuerva', `Alguien ha abierto la demo desde ${lugar(c)} (${c.dispositivo})${c.de ? `, enlace de «${c.de}»` : ''}.`),
    ]);
  }
  res.status(204).end();
}
