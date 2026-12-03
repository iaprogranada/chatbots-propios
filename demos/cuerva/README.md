# Demo · Asistente virtual de Cuerva

Demo autónoma del chatbot propio con la web pública de cuervaenergia.com (521 páginas en español del mapa web, sin páginas de autor ni listados paginados). Se publica en Vercel (directorio raíz `demos/cuerva`) y llama a Claude Haiku 5.5 por el AI Gateway de Vercel (OIDC, sin claves en el repositorio).

- `index.html`: página de demo con el chat y la lista de páginas que conoce.
- `api/chat.mjs`: función autónoma y sin estado (el historial lo manda el navegador). Mismas reglas que el núcleo: sensibles enmascarados, límites antes del modelo, información como dato, comprobación de cifras y fugas, citas [n] convertidas en enlaces. Búsqueda BM25 en memoria.
- `scripts/build.mjs`: paso de build en Vercel; descarga la web, la trocea y genera `datos/paginas.json`, `datos/trozos.json` y `public/`. Cada despliegue vuelve a leer la web.
- `datos/ficha.json`: datos fijos del negocio y contacto.

El proyecto de Vercel (`cuerva-asistente-demo`, equipo IAPRO) no está conectado a GitHub: se despliega subiendo estos archivos. Pruebas en local: `ANTHROPIC_API_KEY=... node` con la función (usa la API directa en vez del gateway).
