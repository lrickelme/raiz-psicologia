/*
 * Só abre o aplicativo sem rede. O cache é preenchido uma vez, na instalação,
 * com a página `/offline`, os estáticos que ela usa e os ícones. Nenhuma
 * resposta vista em uso é guardada: as da API e as páginas trazem dado de
 * paciente (spec plataforma, "Shell disponível sem rede").
 */
const OFFLINE = "/offline";
const ICONES = ["/icones/raiz-192.png", "/icones/raiz-512.png"];
// A versão vem no endereço do registro, então cada build renova o cache.
const CACHE = `raiz-shell-${new URL(self.location.href).searchParams.get("v")}`;

async function guardarShell() {
  const pagina = await fetch(OFFLINE, { cache: "reload" });
  if (!pagina.ok || pagina.redirected) throw new Error("página offline indisponível");
  const html = await pagina.clone().text();
  const estaticos = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g));
  const cache = await caches.open(CACHE);
  await cache.put(OFFLINE, pagina);
  await cache.addAll([...estaticos, ...ICONES]);
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(guardarShell().then(() => self.skipWaiting()));
});

async function apagarAnteriores() {
  const nomes = await caches.keys();
  await Promise.all(nomes.filter((n) => n.startsWith("raiz-shell-") && n !== CACHE).map((n) => caches.delete(n)));
  await self.clients.claim();
}

self.addEventListener("activate", (evento) => evento.waitUntil(apagarAnteriores()));

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    evento.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE)) ?? Response.error()));
  } else if (url.pathname.startsWith("/_next/static/") || ICONES.includes(url.pathname)) {
    // Rede primeiro: o cache é só a reserva de quem está sem conexão.
    evento.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()));
  }
});
