'use strict';

// Anti-zoom protection
['gesturestart','gesturechange','gestureend'].forEach(type=>{
  document.addEventListener(type,e=>{
    if(e.cancelable)e.preventDefault();
  },{passive:false});
});

['touchstart','touchmove'].forEach(type=>{
  document.addEventListener(type,e=>{
    if(e.touches.length>1&&e.cancelable){
      e.preventDefault();
    }
  },{passive:false});
});

document.addEventListener('dblclick',e=>{
  if(e.cancelable)e.preventDefault();
},{passive:false});

document.addEventListener('wheel',e=>{
  if(e.ctrlKey&&e.cancelable)e.preventDefault();
},{passive:false});

const DATA=window.CLINT_DATA;
const byId=x=>document.getElementById(x);
const HERO=new Map(DATA.heroes.map(h=>[h.name,h]));
const selected={enemy:[],ally:[]};
const state={};
const imageSuccess=new Map();
const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
// Hero file-naming and EXACT remote source order copied from Gord Lab V11.
const heroSlug=s=>s.toLowerCase().replace(/[.'’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const heroUrls=name=>{
  const special={"Chang'e":"chang27e","Lapu-Lapu":"lapu-lapu","Yi Sun-shin":"yi_sun-shin"};
  const filename=special[name]||heroSlug(name).replaceAll('-','_');
  return [
    `https://raw.githubusercontent.com/Ceplin03/database-mlbb.Mobile-Legends-Bang-Bang/master/images-hero/${filename}.png`,
    `https://mlbbhub.com/images/heroes/${heroSlug(name)}.png`
  ];
};
function face(urls,name,small=false){
  const first=imageSuccess.get(name)||urls[0];
  const all=[first,...urls.filter(u=>u!==first)];
  return `<span class="face ${small?'sm':''}">${small?'':`<span class="letters">${esc(name.slice(0,2).toUpperCase())}</span>`}<img alt="${esc(name)}" src="${esc(all[0])}" data-next="1" data-urls="${esc(encodeURIComponent(JSON.stringify(all)))}" loading="lazy" referrerpolicy="no-referrer" onerror="retryImage(this)"></span>`;
}
window.retryImage=img=>{
  let urls;
  try{urls=JSON.parse(decodeURIComponent(img.dataset.urls));}catch(e){img.remove();return;}
  let next=Number(img.dataset.next)||0;
  if(next<urls.length){img.dataset.next=String(next+1);img.src=urls[next];}
  else{img.onerror=null;img.remove();}
};
function loadDraft(){
  try{
    const old=JSON.parse(localStorage.getItem('clint-lab-draft-v1')||'{}');
    const used=new Set(['Clint']);
    for(const side of ['enemy','ally']){
      const max=side==='enemy'?5:4;
      selected[side]=(Array.isArray(old[side])?old[side]:[]).slice(0,max).filter(n=>{
        if(!HERO.has(n)||used.has(n))return false;
        used.add(n);return true;
      });
    }
  }catch(e){}
}
function saveDraft(){try{localStorage.setItem('clint-lab-draft-v1',JSON.stringify(selected));}catch(e){}}
function rank(h){return h.tier==='S'?0:h.tier==='A'?1:h.proMeta?2:3;}
function renderTeam(side){
  const group=selected[side],max=side==='enemy'?5:4,full=group.length>=max;
  byId(side+'Count').textContent=`${group.length}/${max}`;
  byId(side+'Slots').innerHTML=Array.from({length:max},(_,i)=>{
    const name=group[i];
    return name?`<button type="button" class="slot chosen" data-remove="${i}" aria-label="Hapus ${esc(name)}">${face(heroUrls(name),name)}<span>${esc(name)}</span><b class="x">×</b></button>`:'<span class="slot">+</span>';
  }).join('');
  byId(side+'Slots').querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{
    group.splice(Number(btn.dataset.remove),1);saveDraft();renderTeam('enemy');renderTeam('ally');renderBuild();
  });
  byId(side+'Search').style.display=full?'none':'';
  byId(side+'Matches').style.display=full?'none':'';
  const query=byId(side+'Search').value.trim().toLowerCase();
  const found=full||!query?[]:DATA.heroes.filter(h=>h.name!=='Clint' &&
    !selected.enemy.includes(h.name)&&!selected.ally.includes(h.name)&&h.name.toLowerCase().includes(query))
    .sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name)).slice(0,12);
  byId(side+'Matches').innerHTML=found.map(h=>`<button class="suggest" type="button" data-name="${esc(h.name)}">${face(heroUrls(h.name),h.name,true)}<span>${esc(h.name)}</span>${['S','A'].includes(h.tier)?`<i class="tier">${h.tier}</i>`:h.proMeta?'<i class="tier">PRO</i>':''}</button>`).join('');
  byId(side+'Matches').querySelectorAll('[data-name]').forEach(btn=>btn.onclick=()=>{
    const name=btn.dataset.name;
    if(group.length>=max||!HERO.has(name)||name==='Clint'||selected.enemy.includes(name)||selected.ally.includes(name))return;
    group.push(name);byId(side+'Search').value='';saveDraft();renderTeam('enemy');renderTeam('ally');renderBuild();
  });
}
function spellFace(spell){return face(DATA.spells[spell]?.imgs||[],spell,true);}
function renderBuild(){
  const r=ClintLogic.analyzeDraft(DATA,selected.enemy,selected.ally,state);
  const cards=r.order.map((id,i)=>{
    const it=DATA.items[id];
    return `<div class="item ${id==='berserker'?'must':''}"><span class="num">${i+1}</span>${face(it.imgs,it.name)}<b>${esc(it.name)}</b></div>`;
  }).join('');
  const emblem=DATA.emblem;
  const itemWhy=r.order.map((id,i)=>`<div class="why"><b>${i+1}. ${esc(DATA.items[id].name)}</b><span>${esc(r.notes[id]||DATA.items[id].why)}</span></div>`).join('');
  byId('result').innerHTML=`<div class="resulthead"><b>Build Clint</b><div class="actions"><button class="linkbtn" id="copy" type="button">Salin ↗</button></div></div>
    <div class="itemgrid">${cards}</div>
    <div class="loadout-row"><div class="loadout-card">${face(emblem.imgs,emblem.name,true)}<div><small>Emblem</small><b>${esc(emblem.name)}</b><span>${esc(r.talents.join(' / '))}</span></div></div>
    <div class="loadout-card">${spellFace(r.spell)}<div><small>Battle Spell</small><b>${esc(r.spell)}</b><span>${esc(r.spell==='Purify'?'Rantai CC':r.spell==='Sprint'?'Slow & zoning':'Escape & reposition')}</span></div></div></div>
    <div class="plan"><b>🎯 Tips bermain</b><div>${esc(r.tactic)}</div></div>
    <details class="notes"><summary>Detail analisis build & matchup</summary>
      <div class="chips"><span class="pill">${esc(r.style)}</span>${r.tags.map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</div>
      ${renderAnalysis(r)}
      <details class="notes"><summary>Alasan item & opsi late game</summary>${itemWhy}<div class="why"><b>Jika kondisi berubah</b><span>${esc(r.lateSwap)}</span></div></details>
    </details>`;
  byId('copy').onclick=async()=>{
    const text=`Clint Lab — build situasional\nMusuh: ${selected.enemy.join(', ')||'-'}\nTeman: ${selected.ally.join(', ')||'-'}\n${r.order.map((id,i)=>`${i+1}. ${DATA.items[id].name}`).join('\n')}\nEmblem: ${r.emblem} · ${r.talents.join(' / ')}\nSpell: ${r.spell}\nFokus otomatis: ${r.autoFocus}\nGaya main: ${r.style}\n${r.tactic}`;
    try{await navigator.clipboard.writeText(text);}catch(e){const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
    byId('copy').textContent='Disalin ✓';
  };
  return r;
}
// User explicitly opts into prefetching; no bundled game-art files.
const ART_CACHE='clint-lab-art-v1';
function tasks(){return [
  ...DATA.heroes.map(h=>({name:h.name,urls:heroUrls(h.name)})),
  ...Object.values(DATA.items).map(i=>({name:i.name,urls:i.imgs})),
  {name:DATA.emblem.name,urls:DATA.emblem.imgs},
  ...Object.values(DATA.spells).map(s=>({name:s.name,urls:s.imgs}))
];}
let artBusy=false;
function loadOne(url,limit=3700){return new Promise(resolve=>{
  const img=new Image();let done=false;
  const timer=setTimeout(()=>finish(false),limit);
  function finish(result){if(done)return;done=true;clearTimeout(timer);img.onload=null;img.onerror=null;resolve(result);}
  img.referrerPolicy='no-referrer';img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src=url;
});}
async function countCached(){
  if(!('caches' in window))return 0;
  const cache=await caches.open(ART_CACHE);let count=0;
  for(const task of tasks()) if((await Promise.all(task.urls.map(u=>cache.match(u)))).some(Boolean))count++;
  return count;
}
async function updateCacheStatus(){
  const all=tasks().length;byId('artProgress').max=all;
  if(!('caches' in window)){byId('artStatus').textContent='Browser tidak mendukung Cache Storage.';return;}
  try{const n=await countCached();byId('artProgress').value=n;
    byId('artStatus').textContent=`${n}/${all} jenis gambar tersimpan. Offline memakai gambar yang berhasil disimpan.`;
    byId('offlinePanel').closest('.offline').style.display=n===all?'none':'';
  }catch(e){byId('artStatus').textContent='Cache tidak tersedia di mode ini.';}
}
async function downloadImages(){
  if(artBusy)return;
  if(!('caches' in window)){byId('artStatus').textContent='Cache Storage tidak didukung.';return;}
  artBusy=true;const btn=byId('download');btn.disabled=true;btn.textContent='Mengunduh gambar…';
  const list=tasks(),all=list.length,cache=await caches.open(ART_CACHE);
  let next=0,completed=0,good=0;
  async function worker(){while(next<all){
    const task=list[next++];let found=false;
    for(const url of task.urls){
      try{
        if(await cache.match(url)){imageSuccess.set(task.name,url);found=true;break;}
        if(!(await loadOne(url)))continue;
        const r=await fetch(url,{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
        if(r.ok||r.type==='opaque'){await cache.put(url,r.clone());imageSuccess.set(task.name,url);found=true;break;}
      }catch(e){} // CORS/source failures are normal: try Gord's second URL.
    }
    completed++;if(found)good++;
    byId('artProgress').value=completed;
    byId('artStatus').textContent=`Diproses ${completed}/${all} · berhasil ${good} · gagal ${completed-good}`;
  }}
  try{await Promise.all(Array.from({length:6},worker));
    const total=await countCached();
    byId('artProgress').value=total;
    byId('artStatus').textContent=`Selesai. ${total}/${all} gambar di-cache. ${all-total} belum tersedia dari sumber online; teks/fallback tetap muncul.`;
  }catch(e){byId('artStatus').textContent='Gagal menyimpan semuanya; coba lagi saat online.';}
  finally{
    artBusy=false;
    btn.disabled=false;
    btn.textContent='Coba simpan gambar yang belum ada';
    await updateCacheStatus();
  }
}
(function init(){
  if(!DATA||DATA.heroCount!==133||DATA.heroes.length!==133||!HERO.has('Clint')){
    byId('result').innerHTML='<div class="empty">Data hero tidak lengkap.</div>';return;
  }
  loadDraft();byId('logo').innerHTML=face(heroUrls('Clint'),'Clint');
  for(const s of ['enemy','ally']){byId(s+'Search').addEventListener('input',()=>renderTeam(s));renderTeam(s);}
  byId("deepSearch").oninput=renderDatabase; renderDatabase(); renderBuild();byId('download').onclick=downloadImages;updateCacheStatus();
  if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){
    navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
      .catch(()=>{});
  }
})();

function profileHTML(name){const q=DATA.profiles[name],h=HERO.get(name);if(!q||!h)return '';return `<div class="why"><b>${esc(name)} · ${esc(h.role)} · ${esc(h.tier)}</b><span>${esc(h.kit)}</span><span>Ancaman ${q.counterScore}/100 · Sinergi ${q.synergyScore}/100 (estimasi)</span><span>Mobilitas ${q.mobility}/3 · Akses ${q.access}/3 · Peel ${q.peel}/3 · Setup ${q.setup}/3</span><span>CC: ${esc(h.cc.join(', ')||'—')} · Damage: ${esc(q.damageTypes.join(', ')||'—')}</span><span><b>Ancaman:</b> ${esc(q.threat)}</span><span><b>Respons:</b> ${esc(q.response)}</span><span><b>Sinergi:</b> ${esc(q.ally)}</span><span>Fase: ${esc(q.phase)} · ${esc(q.review)}</span>${h.patchChange?`<span>Patch ${esc(h.patchChange.version)}: ${esc(h.patchChange.summary)}</span>`:''}</div>`;}
function renderDatabase(){const term=byId('deepSearch').value.toLowerCase().trim();const list=DATA.heroes.filter(h=>h.name.toLowerCase().includes(term));byId('deepList').innerHTML=list.map(h=>`<button class="suggest" data-hero="${esc(h.name)}">${face(heroUrls(h.name),h.name,true)}<span>${esc(h.name)}</span></button>`).join('');byId('deepList').querySelectorAll('[data-hero]').forEach(b=>b.onclick=()=>{byId('deepProfile').innerHTML=profileHTML(b.dataset.hero);});}
function renderAnalysis(r){const f=x=>Math.round(x);return `<div class="plan"><b>Otomatis: ${esc(r.autoFocus)}</b><div>${esc(r.autoReason)}</div><div>Skor draft: ${f(r.autoScore)} (indeks estimasi)</div><b>Model damage komparatif</b><div>Crit chance ≈ ${f(r.metrics.chance*100)}% · Crit multiplier ≈ ${f(r.metrics.mult*100)}% · CDR item ${r.metrics.cdr}% · AS item +${r.metrics.speed}%</div><div>Estimasi pasif: ${f(r.metrics.expected)} · peak: ${f(r.metrics.peak)} (estimasi, bukan damage aktual)</div><div>Combo: ${f(r.metrics.combo)} · 3s: ${f(r.metrics.d3)} · 5s: ${f(r.metrics.d5)} · 10s: ${f(r.metrics.d10)}</div><div>Armor target ≈ ${f(r.metrics.armor)} · Penetrasi ${f(r.metrics.pct*100)}% + ${f(r.metrics.flat)}</div><div class="tip">${esc(DATA.modelNote)}</div></div><details class="notes"><summary>Referensi pendekatan (bukan pilihan manual)</summary>${r.alternatives.map(x=>`<div class="why"><b>${esc(x.label)} · indeks ${f(x.metrics.expected)} / peak ${f(x.metrics.peak)} · skor draft ${f(x.autoScore)}</b><span>${esc(x.order.map(i=>DATA.items[i].name).join(' → '))}</span></div>`).join('')}</details><details class="notes" ${selected.enemy.length||selected.ally.length?'open':''}><summary>Counter & sinergi hero terpilih</summary>${r.enemyProfiles.map(x=>`<div class="why"><b>⚔ ${esc(x.name)} · ancaman ${x.counterScore}/100</b><span>${esc(x.threat)}</span><span>${esc(x.response)}</span></div>`).join('')}${r.allyProfiles.map(x=>`<div class="why"><b>🛡 ${esc(x.name)} · sinergi ${x.synergyScore}/100</b><span>${esc(x.ally)}</span></div>`).join('')||''}${!selected.enemy.length&&!selected.ally.length?'<div class="tip">Pilih hero untuk analisis matchup.</div>':''}</details>`;}
