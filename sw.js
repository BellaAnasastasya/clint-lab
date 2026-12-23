const CACHE='clint-lab-shell-v14-fix1';
const ART='clint-lab-art-v3';
const DATA='clint-lab-data-v1';
const SHELL=['./index.html','./manifest.webmanifest'];
const OPTIONAL=['./','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})));
 await Promise.allSettled(OPTIONAL.map(url=>c.add(new Request(url,{cache:'reload'}))));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('clint-lab-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const same=new URL(r.url).origin===self.location.origin;
 if(r.mode==='navigate'){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{
   const res=await fetch(r,{cache:'no-store'});if(res.ok){await c.put('./index.html',res.clone());return res;}
   return await c.match('./index.html')||res;
  }catch{return await c.match('./index.html')||Response.error();}})());return;
 }
 if(r.destination==='image'){
  e.respondWith((async()=>{const c=await caches.open(ART),hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok||res.type==='opaque'){try{await c.put(r,res.clone())}catch{}}return res})());return;
 }
 if(same){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r,{cache:'no-store'});if(res.ok){try{await c.put(r,res.clone())}catch{}return res;}return await c.match(r)||res;}catch{return await c.match(r)||Response.error();}})());
 }
});
