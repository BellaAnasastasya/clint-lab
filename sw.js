const CACHE='clint-lab-shell-v15';
const ART='clint-lab-art-v4';
const DATA='clint-lab-data-v2';
const LEGACY_DATA='clint-lab-data-v1';
const SHELL=['./index.html','./database-loader.js?v=15','./manifest.webmanifest','./core-fallback/database-hero.json','./core-fallback/database-item.json','./core-fallback/database-emblem.json','./core-fallback/database-spell.json'];
const ICONS=['./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Required app files must all succeed. Existing repository icons are optional for installation.
  await cache.addAll(SHELL.map(url=>new Request(new URL(url,self.registration.scope),{cache:'reload'})));
  await Promise.allSettled(ICONS.map(url=>cache.add(new Request(new URL(url,self.registration.scope),{cache:'reload'}))));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  // Preserve last-known-good data across shell upgrades; migrate on successful remote fetch.
  await Promise.all(keys.filter(k=>(k.startsWith('clint-lab-shell-')&&k!==CACHE)||(k.startsWith('clint-lab-art-')&&k!==ART)).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const same=new URL(r.url).origin===self.location.origin;
  if(r.mode==='navigate'&&same){
    e.respondWith((async()=>{const cache=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok){await cache.put('./index.html',res.clone());return res;}return await cache.match('./index.html')||res;}catch{return await cache.match('./index.html')||Response.error();}})());return;
  }
  // Cross-origin Core requests stay network-only; loader caches the validated whole bundle.
  if(!same&&r.destination!=='image')return;
  if(same||r.destination==='image'){
    e.respondWith((async()=>{
      const c=await caches.open(r.destination==='image'?ART:CACHE);
      const hit=await c.match(r);if(hit)return hit;
      const res=await fetch(r);
      if(res.ok||res.type==='opaque')try{await c.put(r,res.clone());}catch{}
      return res;
    })());
  }
});
