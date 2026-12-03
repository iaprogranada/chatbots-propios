// Búsqueda BM25 en memoria para la demo (sin SQLite: la función de Vercel carga el índice al arrancar).
// Raíces cortas: «instalaciones» e «instalación» caen en la misma raíz «instal».
const VACIAS = new Set(`a al algo algun alguna alguno algunos ante antes aqui asi aun bien cada como con contra cual cuales cuando de del desde donde dos el ella ellas ellos en entre era eres es esa ese eso esta estas este esto estos fue ha hay hola gracias la las le les lo los mas me mi mis mucho muy nada ni no nos nosotros o os otra otro para pero poco por porque puede pueden puedo que quien quiero quisiera saber se segun ser si sin sobre son su sus tambien tan te teneis tengo ti tiene tienen todo todos tu tus un una uno unos usted ustedes vosotros y ya yo buenas buenos dias tardes noches favor podeis podrias decir informacion hacer haceis cuanto cuanta cuantos cuantas vuestra vuestro vuestras vuestros cuerva empresa`.split(/\s+/));

const SINONIMOS = {
  donde: ['oficina', 'direccion'], ubicacion: ['oficina', 'direccion'], oficinas: ['direccion'], sede: ['oficina'],
  contactar: ['contacto', 'telefono', 'email'], contacto: ['telefono', 'email'], llamar: ['telefono'], correo: ['email'],
  luz: ['electricidad', 'energia', 'comercializacion'], tarifa: ['tarifas', 'comercializacion', 'precio'], tarifas: ['comercializacion', 'precio'],
  averia: ['incidencia', 'corte', 'suministro', 'distribucion'], apagon: ['corte', 'suministro', 'distribucion'], corte: ['suministro', 'distribucion'],
  placas: ['fotovoltaica', 'solar', 'autoconsumo'], solares: ['fotovoltaica', 'autoconsumo'], paneles: ['fotovoltaica', 'solar'],
  empleo: ['trabaja', 'talento', 'ofertas'], trabajo: ['trabaja', 'talento', 'empleo'], curriculum: ['trabaja', 'talento'],
  coche: ['electromovilidad', 'recarga'], cargador: ['recarga', 'electromovilidad'],
  historia: ['1939', 'familia', 'trayectoria'], fundada: ['1939', 'historia'], quienes: ['sobre', 'historia'],
  servicios: ['ofrecemos', 'soluciones'], ofreceis: ['ofrecemos', 'servicios'], hacen: ['ofrecemos', 'servicios'],
};

export const normalizar = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const raiz = (p) => (p.length > 6 ? p.slice(0, Math.max(5, p.length - 3)) : p);
export function tokens(texto, { conSinonimos = false } = {}) {
  const out = [];
  for (const p of normalizar(texto).split(/[^a-z0-9ñ]+/)) {
    if (!p || VACIAS.has(p) || (p.length < 3 && !/^\d+$/.test(p))) continue;
    out.push(raiz(p));
    if (conSinonimos && SINONIMOS[p]) out.push(...SINONIMOS[p].map(raiz));
  }
  return out;
}

// Páginas institucionales primero: a igualdad de texto, mejor «Qué ofrecemos» que un artículo del blog.
const PESO = [[/\/es\/(que-ofrecemos|cuerva|contacto|innovacion)\//, 1.6], [/\/es\/(comunidad\/casos-de-exito|recursos)\//, 1.2], [/\/es\/prensa\//, 0.9]];

export function crearIndice(paginas, trozos) {
  const docs = trozos.map((t) => {
    const pag = paginas[t.p];
    const ruta = new URL(pag.url).pathname.replace(/[-/]+/g, ' ');
    const campos = [...tokens(pag.titulo), ...tokens(pag.titulo), ...tokens(ruta), ...tokens(t.s), ...tokens(t.x)];
    const tf = new Map();
    for (const k of campos) tf.set(k, (tf.get(k) ?? 0) + 1);
    const peso = PESO.find(([re]) => re.test(pag.url))?.[1] ?? 1;
    return { tf, largo: campos.length, peso };
  });
  const df = new Map();
  for (const d of docs) for (const k of d.tf.keys()) df.set(k, (df.get(k) ?? 0) + 1);
  const media = docs.reduce((s, d) => s + d.largo, 0) / docs.length;
  const N = docs.length;

  function buscar(pregunta, { limite = 6, corte = 0.35 } = {}) {
    const q = [...new Set(tokens(pregunta, { conSinonimos: true }))].slice(0, 16);
    if (!q.length) return [];
    const puntos = [];
    docs.forEach((d, i) => {
      let s = 0;
      for (const k of q) {
        const f = d.tf.get(k);
        if (!f) continue;
        const idf = Math.log(1 + (N - df.get(k) + 0.5) / (df.get(k) + 0.5));
        s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.largo / media));
      }
      if (s > 0) puntos.push([i, s * d.peso]);
    });
    puntos.sort((a, b) => b[1] - a[1]);
    if (!puntos.length) return [];
    const mejor = puntos[0][1];
    return puntos.slice(0, limite).filter(([, s]) => s >= mejor * corte).map(([i]) => {
      const t = trozos[i];
      return { url: paginas[t.p].url, titulo: paginas[t.p].titulo, seccion: t.s, texto: t.x };
    });
  }
  return { buscar };
}
