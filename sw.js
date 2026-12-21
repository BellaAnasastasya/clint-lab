const CACHE='clint-lab-shell-v13';
const ART='clint-lab-art-v3';
const DATA='clint-lab-data-v1';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('clint-lab-shell-')&&![CACHE,ART,DATA].includes(k)).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const same=new URL(r.url).origin===self.location.origin;
 if(r.mode==='navigate'){
  e.respondWith(fetch(r).then(async res=>{if(res.ok){const c=await caches.open(CACHE);await c.put('./index.html',res.clone());}return res;}).catch(async()=>{const c=await caches.open(CACHE);return await c.match('./index.html')||Response.error()}));return;
 }
 if(r.destination==='image'||same){
  e.respondWith((async()=>{const c=await caches.open(r.destination==='image'?ART:CACHE),hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok||res.type==='opaque'){try{await c.put(r,res.clone())}catch{}}return res})()); 
 }
});
