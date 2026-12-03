# Demo · Asistente virtual de Cuerva

Demo autónoma del chatbot propio con la web pública de cuervaenergia.com (521 páginas en español del mapa web, sin páginas de autor ni listados paginados). Se publica en Vercel (directorio raíz `demos/cuerva`) y llama a Claude Haiku 5.5 por el AI Gateway de Vercel (OIDC, sin claves en el repositorio).

- `index.html`: página de demo con el chat y la lista de páginas que conoce.
- `api/chat.mjs`: función sin estado (el historial lo manda el navegador). Mismas reglas que el núcleo: sensibles enmascarados, límites antes del modelo, información como dato, comprobación de cifras y fugas, citas [n] convertidas en enlaces.
- `lib/`: copia de los módulos del núcleo + `indice.mjs` (BM25 en memoria).
- `datos/`: ficha, páginas y trozos.

Recargar la web: descargar las URLs del mapa web a una carpeta (`encodeURIComponent(url).html`) y `node demos/cuerva/scripts/construir.mjs <carpeta> <urls.txt>` (necesita `cheerio`).
