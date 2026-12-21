// App shell offline; API responses (including passenger/admin sessions) are NEVER cached.
const CACHE='meu-onibus-shell-v21';
const SHELL=['/','/style.css','/app.js','/common.js','/offline.js','/icon.svg','/icon-192.png','/icon-512.png','/manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('meu-onibus-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/admin'))return;
 if(!SHELL.includes(u.pathname))return;
 // Core assets are versioned together. A fresh service worker replaces this cache on upgrade.
 e.respondWith((async()=>{const cache=await caches.open(CACHE),key=u.pathname;
   if(e.request.mode==='navigate'){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);try{const r=await fetch(e.request,{signal:controller.signal});if(r.ok){await cache.put(key,r.clone()).catch(()=>{});return r}const old=await cache.match(key);return old||r}catch{const old=await cache.match(key);return old||new Response('Conecte-se à internet para abrir o aplicativo pela primeira vez.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}finally{clearTimeout(timer)}}
   const cached=await cache.match(key);if(cached)return cached;const r=await fetch(e.request);if(r.ok)await cache.put(key,r.clone()).catch(()=>{});return r;
 })());
});
