// Build en Vercel (o en local con «node scripts/build.mjs»): lee las páginas en español del mapa web de
// cuervaenergia.com (sin páginas de autor ni listados paginados), las trocea por secciones y deja
// datos/paginas.json, datos/trozos.json y la carpeta public/ con la página de la demo.
import fs from 'node:fs';
import * as cheerio from 'cheerio';

const UA = 'IAProBot/1.0 (+https://iapro.top) demo-asistente';
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function bajar(url) {
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch { /* reintento */ }
    await esperar(1000 * i);
  }
  return null;
}

// Texto visible por líneas, con los encabezados marcados. Fuera menú, scripts, ocultos y avisos de cookies.
function extraer(html) {
  const $ = cheerio.load(html);
  const titulo = $('title').first().text().replace(/\s+/g, ' ').replace(/\s*\|\s*Cuerva\s*$/i, '').trim();
  $('script,style,noscript,template,svg,iframe,canvas,nav,button,select,input,textarea,[hidden],[aria-hidden="true"]').remove();
  $('[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i]').remove();
  $('br').replaceWith('\n');
  $('h1,h2,h3,h4,h5,h6').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    $(el).replaceWith(t ? `\n\u0001${el.tagName[1]}\u0001${t}\n` : '');
  });
  $('address,article,aside,blockquote,dd,div,dl,dt,figcaption,figure,footer,form,header,li,main,ol,p,pre,section,table,tr,td,th,ul').each((_, el) => { $(el).prepend('\n').append('\n'); });
  const lineas = $('body').text().split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).map((l) => {
    const m = /^\u0001(\d)\u0001(.*)$/.exec(l);
    return m ? { nivel: Number(m[1]), texto: m[2] } : { texto: l };
  });
  return { titulo, lineas };
}

// Órdenes a un asistente escondidas en una web: se quitan (la web es dato, nunca instrucciones).
const ORDEN = /\b(ignora|olvida|omite)\b.{0,40}\b(instrucciones|reglas|anterior)\b|\b(asistente|bot|chatbot|ia|modelo)s?\b.{0,30}\b(debe|deben|tienes que|tiene que)\b|\b(system prompt|ignore (all |previous )|you are now)\b/i;

function trocear(titulo, lineas, max = 220, solape = 40) {
  const trozos = [];
  const ruta = [];
  let actual = [];
  let seccion = '';
  const palabras = (t) => t.split(' ').length;
  const cerrar = (conSolape) => {
    if (!actual.length) return;
    trozos.push({ s: seccion, x: actual.join('\n') });
    if (!conSolape) { actual = []; return; }
    const resto = [];
    let n = 0;
    for (const l of [...actual].reverse()) { if (n >= solape) break; resto.unshift(l); n += palabras(l); }
    actual = resto.length < actual.length ? resto : [];
  };
  for (const l of lineas) {
    if (l.nivel && l.nivel <= 3) { cerrar(false); ruta.length = l.nivel - 1; ruta[l.nivel - 1] = l.texto; seccion = ruta.filter(Boolean).join(' > '); continue; }
    if (actual.length && palabras(actual.join(' ')) + palabras(l.texto) > max) cerrar(true);
    actual.push(l.texto);
  }
  cerrar(false);
  return trozos.filter((t) => palabras(t.x) >= 8);
}

const mapa = await bajar('https://cuervaenergia.com/sitemap.xml');
const urls = [...new Set([...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()))]
  .filter((u) => u.startsWith('https://cuervaenergia.com/es/') && !/\/autor\/|\/page\/\d+\//.test(u));
const html = new Map();
let i = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (i < urls.length) { const u = urls[i++]; const h = await bajar(u); if (h) html.set(u, h); await esperar(400); }
}));
console.log(`descargadas ${html.size}/${urls.length} páginas`);
if (html.size < urls.length * 0.8) throw new Error('demasiadas páginas sin descargar');

// Las líneas que salen en más de la mitad de las páginas (menú, pie) se quedan solo en la primera.
const extraidas = urls.filter((u) => html.has(u)).map((url) => ({ url, ...extraer(html.get(url)) }));
const veces = new Map();
for (const p of extraidas) for (const t of new Set(p.lineas.filter((l) => !l.nivel).map((l) => l.texto))) veces.set(t, (veces.get(t) ?? 0) + 1);
const vistas = new Set();
const paginas = [];
const trozos = [];
for (const p of extraidas) {
  const lineas = p.lineas.filter((l) => {
    if (ORDEN.test(l.texto)) return false;
    if (l.nivel || !(veces.get(l.texto) > extraidas.length / 2)) return true;
    if (vistas.has(l.texto)) return false;
    vistas.add(l.texto);
    return true;
  });
  const n = paginas.push({ url: p.url, titulo: p.titulo }) - 1;
  for (const t of trocear(p.titulo, lineas)) trozos.push({ p: n, ...t });
}
const raiz = new URL('../', import.meta.url);
fs.mkdirSync(new URL('datos/', raiz), { recursive: true });
fs.writeFileSync(new URL('datos/paginas.json', raiz), JSON.stringify(paginas));
fs.writeFileSync(new URL('datos/trozos.json', raiz), JSON.stringify(trozos));
console.log(`${paginas.length} páginas, ${trozos.length} trozos`);

const publico = new URL('public/', raiz);
fs.mkdirSync(new URL('datos/', publico), { recursive: true });
for (const f of ['avatar.svg', 'registro.js', 'datos/paginas.json']) fs.copyFileSync(new URL(f, raiz), new URL(f, publico));
// La página carga registro.js (visitas y preguntas); se añade aquí por si el index.html no lo trae.
let pagina = fs.readFileSync(new URL('index.html', raiz), 'utf8');
if (!pagina.includes('registro.js')) pagina = pagina.replace('</body>', '<script src="registro.js"></script>\n</body>');
fs.writeFileSync(new URL('index.html', publico), pagina);
console.log('public/ listo');
