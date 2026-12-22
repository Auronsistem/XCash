const CACHE='xcash-card-tracker-v8';
const ASSETS=['/','/styles.css','/app.js','/manifest.webmanifest','/icon.svg','/nexothic.svg?v=1'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const url=new URL(e.request.url);
  const freshFirst=e.request.mode==='navigate'||url.pathname==='/app.js'||url.pathname==='/styles.css'||url.pathname==='/sw.js';
  e.respondWith((freshFirst?fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return res}).catch(()=>caches.match(e.request)):caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return res}))).catch(()=>caches.match('/')));
});