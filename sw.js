// Меняй номер версии при каждом обновлении приложения — старый кэш удалится.
const V="kazna-v5",FILES=["./","index.html","core.js","app.js","style.css","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Сначала сеть (чтобы видеть обновления), но не дольше 3 секунд: на плохом интернете открываем из кэша. В кэш попадают только успешные ответы.
const net=req=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error("timeout")),3000);fetch(req).then(r=>{clearTimeout(t);ok(r)},e=>{clearTimeout(t);no(e)})});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(net(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});
