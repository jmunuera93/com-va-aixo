/* Service worker propi. Les tres constants les posa la compilació (vite.config.ts). */
const VERSIO = __VERSIO__;
const CLOSCA = __CLOSCA__;
const DIBUIXOS = __DIBUIXOS__;
const PRE = 'com-va-aixo:';
const MEUA = `${PRE}closca:${VERSIO}`;
const CAIXA_DIBUIXOS = `${PRE}dibuixos`; // porten el contingut en el nom: valen per a totes les versions
const CAIXA_ESTAT = `${PRE}estat`;
const url = (f) => new URL(f, self.registration.scope).href;

const activa = async () => (await (await (await caches.open(CAIXA_ESTAT)).match(url('versio-activa')))?.text()) ?? null;
const posaActiva = async (v) => (await caches.open(CAIXA_ESTAT)).put(url('versio-activa'), new Response(v));

async function baixa(caixa, f) {
  const c = await caches.open(caixa);
  if (await c.match(url(f))) return;
  const r = await fetch(url(f), { cache: f.startsWith('assets/') ? 'default' : 'reload' });
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  await c.put(url(f), r);
}
const delMes = () => { const m = String(new Date().getMonth() + 1).padStart(2, '0'); return DIBUIXOS.filter((f) => f.includes(`/${m}_`)); };

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await Promise.all(CLOSCA.map((f) => baixa(MEUA, f)));
  await Promise.all(delMes().map((f) => baixa(CAIXA_DIBUIXOS, f)));
  if (!(await activa())) await posaActiva(VERSIO);
  await self.skipWaiting(); // no canvia el que es veu: es continua servint la versió acceptada
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const guardar = [MEUA, `${PRE}closca:${await activa()}`, CAIXA_DIBUIXOS, CAIXA_ESTAT];
  // Només toca les caixes d'esta app: altres pàgines del mateix compte compartixen origen.
  for (const k of await caches.keys()) if (k.startsWith(PRE) && !guardar.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => {
  const respon = (m) => e.source?.postMessage(m);
  const { que } = e.data ?? {};
  if (que === 'versio') respon({ que: 'versio', versio: VERSIO });
  if (que === 'dibuixos') e.waitUntil((async () => { for (const f of DIBUIXOS) { try { await baixa(CAIXA_DIBUIXOS, f); } catch { return; } } })());
  if (que === 'accepta') e.waitUntil((async () => {
    const abans = await activa();
    await posaActiva(VERSIO);
    if (abans && abans !== VERSIO) await caches.delete(`${PRE}closca:${abans}`);
    const c = await caches.open(CAIXA_DIBUIXOS);
    const bons = new Set(DIBUIXOS.map(url));
    for (const r of await c.keys()) if (!bons.has(r.url)) await c.delete(r);
    respon({ que: 'acceptada' });
  })());
});

async function pagina(req) {
  const v = await activa();
  const vella = v && (await (await caches.open(`${PRE}closca:${v}`)).match(url('./')));
  if (vella) return vella;
  // Si el sistema ha buidat la caixa, val la còpia d'esta versió i, si no, la xarxa.
  const meua = await (await caches.open(MEUA)).match(url('./'));
  if (meua) { await posaActiva(VERSIO); return meua; }
  return fetch(req);
}
async function fitxer(req) {
  const v = await activa();
  for (const n of [`${PRE}closca:${v}`, MEUA, CAIXA_DIBUIXOS]) {
    const r = await (await caches.open(n)).match(req.url);
    if (r) return r;
  }
  const r = await fetch(req);
  if (r.ok && DIBUIXOS.some((f) => url(f) === req.url)) await (await caches.open(CAIXA_DIBUIXOS)).put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope) || request.url === url('sw.js')) return;
  e.respondWith(request.mode === 'navigate' ? pagina(request) : fitxer(request));
});
