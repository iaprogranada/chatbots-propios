// Construye la base de conocimiento de la demo a partir de las páginas descargadas de cuervaenergia.com.
// Uso: node demos/cuerva/scripts/construir.mjs <carpeta-html> <lista-urls.txt>
// Cada archivo de la carpeta se llama encodeURIComponent(url) + '.html'.
import fs from 'node:fs';
import path from 'node:path';
import { trocearSitio } from './trocear.mjs';

const [carpeta, lista] = process.argv.slice(2);
const urls = fs.readFileSync(lista, 'utf8').trim().split('\n');
const paginas = [];
for (const url of urls) {
  const f = path.join(carpeta, `${encodeURIComponent(url)}.html`);
  if (fs.existsSync(f)) paginas.push({ url, html: fs.readFileSync(f, 'utf8') });
}
const sitio = trocearSitio(paginas, { maxPalabras: 220, solape: 40 });
const limpiarTitulo = (t) => t.replace(/\s*\|\s*Cuerva\s*$/i, '').trim();
const salidaPaginas = [];
const trozos = [];
for (const p of sitio) {
  const i = salidaPaginas.push({ url: p.url, titulo: limpiarTitulo(p.titulo) }) - 1;
  for (const t of p.trozos) {
    if (t.texto.split(' ').length < 8) continue;
    trozos.push({ p: i, s: t.seccion, x: t.texto });
  }
}
const destino = new URL('../datos/', import.meta.url);
fs.writeFileSync(new URL('paginas.json', destino), JSON.stringify(salidaPaginas));
fs.writeFileSync(new URL('trozos.json', destino), JSON.stringify(trozos));
console.log(`${salidaPaginas.length} páginas, ${trozos.length} trozos, ${(JSON.stringify(trozos).length / 1e6).toFixed(1)} MB`);
