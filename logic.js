/* Clint Lab: draft heuristics, not actual in-match inventory or calculated damage. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if(typeof module === 'object' && module.exports) module.exports = api;
  root.ClintLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const heavyCC = new Set(['stun','knockup','knockback','freeze','polymorph','immobilize','taunt','fear','pull','displacement','throw']);
  const cleansingCC = new Set(['stun','knockup','knockback','freeze','polymorph','immobilize','taunt','fear','pull','displacement','throw']);
  const n = (h,k) => Number(h?.traits?.[k] || 0);
  const total = (arr,k) => arr.reduce((a,h)=>a+n(h,k),0);
  const uniq = a => [...new Set(a)];
  const cap = (v,min,max)=>Math.min(max,Math.max(min,v));
  const nameOf = h=>h?.name || '';

  function analyzeDraft(data, enemyNames=[], allyNames=[], opts={}) {
    const byName=new Map(data.heroes.map(h=>[h.name,h]));
    const enemies=uniq(enemyNames).filter(x=>x!=='Clint').map(x=>byName.get(x)).filter(Boolean).slice(0,5);
    const allyNamesClean=uniq(allyNames).filter(x=>x!=='Clint'&&!enemies.some(h=>h.name===x));
    const allies=allyNamesClean.map(x=>byName.get(x)).filter(Boolean).slice(0,4);
    const en=k=>total(enemies,k), al=k=>total(allies,k);
    const ccCount=enemies.filter(h=>(h.cc||[]).some(x=>heavyCC.has(x))).length;
    const cleanseCC=enemies.filter(h=>(h.cc||[]).some(x=>cleansingCC.has(x))).length;
    const suppress=enemies.filter(h=>(h.cc||[]).includes('suppress')).length;
    const stuns=enemies.reduce((s,h)=>s+(h.cc||[]).filter(x=>cleansingCC.has(x)).length,0);
    const prof=h=>data.profiles[h.name];
    const protection=allies.reduce((s,h)=>s+prof(h).peel*.75+prof(h).setup*.30+n(h,'Q')*.30+n(h,'H')*.22,0);
    const denial=enemies.reduce((s,h)=>s+prof(h).shotDenial,0);
    // Smart Antiheal - passive critical priority.
    const dedicatedHealers=new Set(['Estes','Floryn','Angela','Rafaela','Minotaur']);
    const strongSustain=new Set(['Alpha','Ruby','Alice','Uranus','Yu Zhong','Esmeralda','Freya','Terizla','Lapu-Lapu','Thamuz','Alucard']);
    const healerCount=enemies.filter(h=>dedicatedHealers.has(h.name)).length;
    const sustainCount=enemies.filter(h=>strongSustain.has(h.name)).length;
    const hasEstes=enemies.some(h=>h.name==='Estes');
    const heal=en('H')*1.25+en('S')*.45+en('L')*.15+en('Q')*.25;
    const bulky=en('T')*.83+en('F')*.41;
    const crowd=en('C')*.45+ccCount*.55+enemies.reduce((s,h)=>s+prof(h).interrupt*.15,0);
    const dive=cap(enemies.reduce((s,h)=>s+prof(h).access*.82+prof(h).mobility*.30+prof(h).burst*.20,0)-protection*.39,0,30);
    const physical=enemies.reduce((s,h)=>{
      const r=String(h.role||'').toLowerCase();
      const isPhysical=prof(h).damageTypes.includes('physical')||(/assassin|fighter|marksman/.test(r)&&n(h,'G')<2);
      return s+(isPhysical?(n(h,'D')*.66+n(h,'B')*.59+n(h,'A')*.40+n(h,'P')*.28):n(h,'D')*.10);
    },0);
    const magic=enemies.reduce((s,h)=>s+Math.max(n(h,'G'),prof(h).damageTypes.includes('magic')?1:0)*.77+(n(h,'G')>=2?n(h,'B')*.35:0),0);
    const physicalRisk=cap(physical*.88+dive*.45-protection*.25,0,35);
    const magicRisk=cap(magic*.92+en('C')*.09-protection*.24,0,35);
    const slow=enemies.reduce((s,h)=>s+((h.cc||[]).includes('slow')?1:0),0) + en('Z')*.25;
    const physicalEmergency=physicalRisk>=14 && dive>=9 && (protection<6 || physicalRisk>=19) && en('D')>=6;
    const magicEmergency=magicRisk>=7.4 && (dive>=3.4||en('B')>=5);
    const hardPhysical=physicalEmergency;
    const hardMagic=magicRisk>=5.3 && (dive>=2.7 || magicRisk>=7.8);
    const hardHeal=hasEstes ||
      healerCount>=2 ||
      (healerCount>=1 && sustainCount>=1) ||
      sustainCount>=3 ||
      (sustainCount>=2 && heal>=5.5) ||
      heal>=9.0;
    const mediumHeal=!hardHeal && (healerCount>=1 || sustainCount>=2 || heal>=4.5);
    const hardControl=crowd>=5.0 || stuns>=5;
    const hardDive=dive>=4.8;
    const isSafe=dive<3.4&&crowd<4.0&&physicalRisk<5.4&&magicRisk<5.4;

    // Golden Staff conflicts with crit-focused model.
    // Boots cover positioning, control and lane pressure; attack-speed boots are not the default.
    const boots=(magicRisk>=3.6 && crowd>=3.8) || (hardControl && crowd>=5.0 && suppress===0)
      ? 'tough' : (physicalRisk>=6.2&&magicRisk<3.4 ? 'warrior' : 'rapid');

    const signals={heal,bulky,crowd,dive,physicalRisk,magicRisk,protection,slow,ccCount,
      stuns,suppress,hardPhysical,hardMagic,hardHeal,hardControl,hardDive,physicalEmergency,magicEmergency,denial};

    let spell='Flicker';
    // Purify cannot cleanse suppression. Choose only when multiple removable CC threats matter.
    if(suppress===0 && (cleanseCC>=2 || (cleanseCC===1&&crowd>=5.8)) &&
      crowd>=4.5 && (dive>=2.9 || crowd>=6.8)) spell='Purify';
    else if(suppress===0 && slow>=5.2&&cleanseCC===0&&dive<4.8&&crowd<4.7) spell='Sprint';

    const pool=['berserker','endless','gun','blade','hepta','hunter','dragon','haas','wind','roar','sea','nature','meteor'];
    const required=[];if(hardHeal)required.push('sea');if(physicalEmergency)required.push('nature');if(magicEmergency)required.push('meteor');
    const optional=pool.filter(id=>!required.includes(id)&&(id!=='sea'||mediumHeal)&&(id!=='nature'||physicalRisk>=8)&&(id!=='meteor'||hardMagic));
    const pressure=cap((dive+crowd*.55+denial*.65-protection*.22)/12,0,1);
    const armorTargets=enemies.length?enemies.map(h=>45+n(h,'T')*32+n(h,'F')*12):[65,110,180];
    const candidates=[];
    const bootsPool=boots==='tough'?['tough']:boots==='warrior'?['warrior']:['magic','rapid','swift'];
    function evaluate(ids){
      const t={attack:0,crit:0,critDamage:0,pen:0,cdr:0,speed:0};
      for(const id of ids)for(const k of Object.keys(t))t[k]+=data.items[id].model[k]||0;
      const atk=250+t.attack*1.05+10, chance=cap(t.crit/100,0,1), mult=2+t.critDamage/100;
      const pct=1-ids.reduce((a,id)=>a*(1-(['gun','roar'].includes(id)?data.items[id].model.pen/100:0)),1);
      const flat=15+ids.reduce((a,id)=>a+(['hunter','hepta'].includes(id)?data.items[id].model.pen:0),0);
      const armor=armorTargets.reduce((a,b)=>a+b,0)/armorTargets.length;
      const factor=armorTargets.reduce((a,b)=>{const x=b*(1-pct)-flat;return a+(x>=0?120/(120+x):2-120/(120-x));},0)/armorTargets.length;
      const proc=ids.includes('endless')?atk*.6:0;
      const normal=(150+atk)*factor+proc,peak=(150+atk*mult)*factor+proc;
      const expected=normal+(peak-normal)*chance;
      const cdr=Math.min(40,t.cdr)/100;
      const skill=(400+.85*atk)*1.6*factor+(400+atk)*factor;
      const combo=skill+2*(expected-proc)+proc*(1+(1-pressure)*.5);
      const window=seconds=>{const s1=1+Math.floor(seconds/(5*(1-cdr)));const ult=Math.min(3+Math.floor(seconds/(5*(1-cdr))),Math.floor(seconds/1.2));const shots=Math.min(s1+ult,Math.floor(seconds/.9));return s1*(400+.85*atk)*1.6*factor+ult*(400+atk)*factor+shots*(expected-proc)+Math.min(shots,1+Math.floor(seconds/1.5))*proc;};
      const d3=window(3),d5=window(5),d10=window(10);
      const spacing=1+(ids.includes('gun')?.06+pressure*.10:0)+(ids.includes('hunter')?.035+pressure*.025:0)+(ids[0]==='rapid'?.03:0);
      const safety=1+(ids.includes('nature')?Math.min(.23,physicalRisk*.012):0)+(ids.includes('meteor')?Math.min(.20,magicRisk*.017):0)+(ids[0]==='tough'?.09:0)+(ids[0]==='warrior'?.06:0);
      const anti=ids.includes('sea')?1+Math.min(.13,heal*.014):1;
      const score=(combo*(.65+pressure*.35)+d10/2*(.65-pressure*.3))*spacing*safety*anti*(1+cdr*pressure*.23);
      return {ids,metrics:{...t,chance,mult,peak,expected,normal,combo,d3,d5,d10,armor,flat,pct,atk},score};
    }
    function choose(start,arr,left){if(!left){for(const b of bootsPool)candidates.push(evaluate([b,...required,...arr]));return;}for(let i=start;i<=optional.length-left;i++)choose(i+1,[...arr,optional[i]],left-1);}
    choose(0,[],5-required.length);
    const winner=candidates.reduce((a,b)=>b.score>a.score?b:a);
    function ordered(c){const ids=c.ids,rest=ids.slice(1),order=[ids[0]];const take=id=>{if(rest.includes(id)&&!order.includes(id))order.push(id);};for(const id of ['hunter','hepta','endless','dragon','gun','berserker','haas','roar','wind','blade']){take(id);if(order.length===2&&hardHeal)take('sea');if(order.length>=3){if(physicalEmergency)take('nature');if(magicEmergency)take('meteor');}}for(const id of rest)take(id);return order;}
    const order=ordered(winner), m=winner.metrics;
    const modes=[['penetration','Penetration / burst',c=>c.metrics.chance===0],['critical','Critical burst',c=>c.metrics.chance>=.45],['hybrid','Hybrid skill + crit',c=>c.metrics.chance>0&&c.ids.includes('endless')],['rotation','Rotasi skill / CDR',c=>c.metrics.cdr>=20]];
    const alternatives=modes.flatMap(([mode,label,filter])=>{const list=candidates.filter(filter);if(!list.length)return [];const best=list.reduce((a,b)=>b.score>a.score?b:a);return [{mode,label,order:ordered(best),metrics:best.metrics,autoScore:best.score}];});
    const style=hardDive||hardControl?'Hit & run defensif':bulky>=5?'Kite frontline':'Burst / poke';
    const tactic=style==='Hit & run defensif'?'Ultimate → basic dari jarak aman; simpan S2 untuk diver, jangan habiskan semua charge.':style==='Kite frontline'?'Pilih sudut agar pasif menembus frontline menuju core; selingi S1 dan ultimate dengan basic.':'S1 → basic → ultimate → basic; gunakan S2 hanya jika aman atau untuk keluar.';
    const autoFocus=m.chance>=.45?'Critical burst':m.chance>0?'Hybrid skill + crit':'Penetration / burst';
    const notes={magic:'CDR untuk rotasi dan S2.',tough:'Prioritas perlindungan magic/CC.',warrior:'Prioritas tekanan fisik.',rapid:'Rotasi dan spacing.',swift:'Ritme basic tambahan.',sea:'Antiheal saat sustain menghambat kill.',nature:'Aktif manual untuk physical damage; tidak menahan true damage.',meteor:'Slot perlindungan magic burst.',roar:'Penetrasi terhadap estimasi armor lawan.',gun:'Penetrasi dan spacing; jangkauan pasif perlu diuji.'};
    const enemyProfiles=enemies.map(h=>({name:h.name,...prof(h)})).sort((a,b)=>b.counterScore-a.counterScore),allyProfiles=allies.map(h=>({name:h.name,...prof(h)})).sort((a,b)=>b.synergyScore-a.synergyScore);
    return {order,spell,style,tactic,tags:[autoFocus,hardHeal?'Antiheal':null,hardDive?'Waspada dive':null,hardControl?'Waspada CC':null].filter(Boolean),signals,notes,lateSwap:'Jika kondisi berubah, pertimbangkan Wind of Nature untuk physical burst, Rose Gold Meteor untuk magic burst, atau Immortality untuk late game. Jangan jual sepatu jika masih perlu reposition.',metrics:m,alternatives,autoFocus,autoReason:'Kandidat dinilai dengan objective yang sama: burst, rotasi, armor target, spacing, perlindungan dan antiheal. Tidak ada core damage yang dikunci.',autoScore:winner.score,enemyProfiles,allyProfiles,emblem:'Assassin',talents:['Rupture','Weapon Master','Quantum Charge'],selectedCounters:required,explanations:[],version:data.patch};
  }
  return {analyzeDraft};
});
