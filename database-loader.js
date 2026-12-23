/* MLBB Core schema 1 — copy this file into each Lab. No dependencies. */
(function (root) {
  'use strict';
  const files = { hero: 'database-hero.json', item: 'database-item.json', emblem: 'database-emblem.json', spell: 'database-spell.json' };
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  function validate(data) {
    const fields = {hero:['heroes'],item:['items'],emblem:['emblems','talents'],spell:['spells']};
    if (!object(data)) throw Error('Core tidak valid');
    for (const [key, names] of Object.entries(fields)) {
      const doc = data[key];
      if (!object(doc) || doc.schemaVersion !== 1 || typeof doc.patch !== 'string') throw Error('Schema tidak kompatibel: '+key);
      for (const name of names) {
        if (!object(doc[name]) || !Object.keys(doc[name]).length || !Object.values(doc[name]).every(object)) throw Error('Katalog tidak valid: '+name);
      }
    }
    for (const [name,h] of Object.entries(data.hero.heroes)) {
      if (typeof h.role !== 'string' || !Array.isArray(h.cc) || !Array.isArray(h.controlProfile) || !object(h.mechanics) || !object(h.damageProfile) || !Array.isArray(h.imageUrls)) throw Error('Profil hero tidak valid: '+name);
    }
    for (const i of Object.values(data.item.items)) if (typeof i.name !== 'string' || !Number.isFinite(i.gold)) throw Error('Item tidak valid');
    for (const s of Object.values(data.spell.spells)) if (typeof s.name !== 'string' || !Number.isFinite(s.cooldownSec)) throw Error('Spell tidak valid');
    return data;
  }
  // Backward-compatible schema-1 loader; optional Lab validation and durable mirror.
  async function load(baseUrl,{timeoutMs=8000,fallback=null,validateExtra=null,cacheName=null,legacyKey=null,legacyCache=null,preferBundledIfNewer=false}={}) {
    const base=new URL(baseUrl.endsWith('/')?baseUrl:baseUrl+'/');
    if(!['https:','http:'].includes(base.protocol))throw Error('URL HTTP(S) diperlukan');
    const cacheKey='mlbb-core:schema1:'+base.href;
    const verify=data=>{validate(data);if(validateExtra)validateExtra(data);return data;};
    const localURL=root.location?new URL('./__core_bundle__',root.location.href).href:null;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    let failure;
    try {
      const entries=await Promise.all(Object.entries(files).map(async ([key,file])=>{
        const r=await fetch(new URL(file,base),{cache:'no-store',signal:controller.signal});
        if(!r.ok)throw Error(file+': HTTP '+r.status);
        return [key,await r.json()];
      }));
      const data=verify(Object.fromEntries(entries)),savedAt=new Date().toISOString();
      const record=JSON.stringify({data,savedAt});
      let saved=false;
      try{root.localStorage.setItem(cacheKey,record);saved=true;}catch(_){}
      if(cacheName&&localURL)try{const c=await root.caches.open(cacheName);await c.put(localURL,new Response(record,{headers:{'Content-Type':'application/json'}}));saved=true;}catch(_){}
      return {data,source:'network',savedAt,cacheSaved:saved};
    }catch(e){failure=e;}finally{clearTimeout(timer);controller.abort();}
    const candidates=[];
    const add=record=>{if(record){const data=verify(record.data||record);const savedAt=typeof record.savedAt==='string'&&Number.isFinite(Date.parse(record.savedAt))?record.savedAt:null;candidates.push({data,source:'cache',savedAt,warning:String(failure)});}};
    try{add(JSON.parse(root.localStorage.getItem(cacheKey)));}catch(_){}
    if(cacheName&&localURL)try{const r=await (await root.caches.open(cacheName)).match(localURL);if(r)add(await r.json());}catch(_){}
    if(legacyKey)try{add(JSON.parse(root.localStorage.getItem(legacyKey)));}catch(_){}
    if(legacyCache&&localURL)try{const r=await (await root.caches.open(legacyCache)).match(localURL);if(r)add(await r.json());}catch(_){}
    if(candidates.length){
      candidates.sort((a,b)=>(Date.parse(b.savedAt)||0)-(Date.parse(a.savedAt)||0));
      if(preferBundledIfNewer&&fallback)try{
        const data=verify(typeof fallback==='function'?await fallback():fallback),cached=candidates[0].data;
        const version=v=>String(v||'').split('.').map(Number);
        const a=version(data.hero.patch),b=version(cached.hero.patch);
        let cmp=0;for(let i=0;i<Math.max(a.length,b.length);i++){cmp=(a[i]||0)-(b[i]||0);if(cmp)break;}
        const newer=cmp>0||(cmp===0&&Object.keys(files).every(k=>String(data[k].updatedAt||'')>=String(cached[k].updatedAt||''))&&Object.keys(files).some(k=>String(data[k].updatedAt||'')>String(cached[k].updatedAt||'')));
        if(newer)return {data,source:'bundled',savedAt:null,warning:String(failure)};
      }catch(_){}
      return candidates[0];
    }
    if(fallback){const data=verify(typeof fallback==='function'?await fallback():fallback);return {data,source:'bundled',savedAt:null,warning:String(failure)};}
    throw Error('Core gagal dimuat dan cache belum tersedia: '+failure);
  }
  // Only local tactical fields are accepted here, so a local matchup cannot overwrite a global CC/patch/role.
  function mergeHero(hero, matchup={}) {
    if (!object(hero)) throw Error('Hero tidak ditemukan');
    const result=JSON.parse(JSON.stringify(hero));
    for (const key of ['threat','response','ally','slowFit','review']) if (Object.hasOwn(matchup,key)) result[key]=matchup[key];
    if (Object.hasOwn(matchup,'magicDefenseRisk')) result.durabilityProfile.magicDefenseRisk=matchup.magicDefenseRisk;
    return result;
  }
  // Keep legacy names/IDs in draft rules; use itemLabel for rendering only.
  function itemLabel(item) { return item?.displayName || item?.name || ''; }
  function findItem(doc, idOrName) {
    const items = doc?.items || {};
    const key = String(idOrName ?? '').trim().toLowerCase();
    return items[idOrName] || Object.values(items).find(item =>
      [item.name, item.displayName, ...(item.aliases || [])].some(
        name => typeof name === 'string' && name.toLowerCase() === key
      )
    ) || null;
  }
  root.MLBBCore=Object.freeze({load,validate,mergeHero,itemLabel,findItem});
})(globalThis);
