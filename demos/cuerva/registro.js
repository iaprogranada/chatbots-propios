// Registro de la demo: anota la visita (con el enlace personal ?de=nombre si lo hay) y cada pregunta
// que se hace al chat con su respuesta. Escucha las llamadas a /api/chat sin tocar el código del chat.
(() => {
  const sesion = Math.random().toString(36).slice(2, 12);
  const de = (new URLSearchParams(location.search).get('de') || '').slice(0, 40);
  const enviar = (datos) => fetchOriginal('/api/registro', {
    method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ sesion, de, ...datos }),
  }).catch(() => {});
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = async (url, opciones) => {
    const res = await fetchOriginal(url, opciones);
    if (String(url).endsWith('/api/chat') && opciones?.body) {
      try {
        const { mensaje } = JSON.parse(opciones.body);
        res.clone().json().then((r) => enviar({ tipo: 'pregunta', pregunta: mensaje, respuesta: r.respuesta, fuentes: (r.fuentes || []).map((f) => f.url) })).catch(() => {});
      } catch { /* sin registro */ }
    }
    return res;
  };
  enviar({ tipo: 'visita' });
})();
