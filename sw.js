// Sempre busca a versão mais nova na internet; sem sinal, usa a última que guardou.
const CACHE = "acionamento";
const PAGINAS = ["index.html", "acionamento.html", "apresentacao.html", "fechamento.html", "comercial.html", "tensao.html", "trafo.html", "troca.html", "folha.html", "utm-foto.js", "fotos-salvas.js", "ios.js", "icon-180.png", "pdfjs/pdf.min.mjs", "pdfjs/pdf.worker.min.mjs", "manifest.json", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGINAS)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  if (/\.apk(\?|$)|versao\.json/.test(e.request.url)) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
