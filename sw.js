// VitaControl: only handle launches. Authentication, data and module requests go directly to the network.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const root = new URL(self.registration.scope);
const offline = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VitaControl · Sem conexão</title>
<style>
body{margin:0;background:#121214;color:#f4f4f6;font:16px/1.55 "Segoe UI",sans-serif;display:grid;place-items:center;min-height:100vh}
main{width:min(360px,82vw)}h1{font-size:1.7rem;margin:10px 0}strong{color:#ff8388}p{color:#c5c5ce;margin:0 0 24px}a{display:inline-block;background:#c81d25;color:white;padding:10px 18px;border-radius:9px;text-decoration:none;font-weight:600}
</style></head><body><main><strong>VitaControl</strong><h1>Sem conexão</h1>
<p>Confira sua conexão com a internet para entrar e sincronizar seus dados.</p>
<a href="./">Tentar novamente</a></main></body></html>`;

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate' || req.headers.has('Authorization')) return;
  const url = new URL(req.url);
  if (url.origin !== root.origin || (url.pathname !== root.pathname && url.pathname !== root.pathname + 'index.html')) return;
  if ([...url.searchParams.keys()].some(k => k !== 'instalar' && k !== 'v')) return;
  event.respondWith(fetch(req, {cache:'no-cache'}).catch(() => new Response(offline, {
    status:503,
    headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}
  })));
});
