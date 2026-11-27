// Mesures échantillonnées après master, pas un analyseur exhaustif.
export function summarize(played,stopped,errors=[]){
 const active=played.filter(x=>x.status?.includes('code évalué'));
 const peak=Math.max(0,...active.map(x=>x.peak)),rms=Math.sqrt(active.reduce((s,x)=>s+x.rms*x.rms,0)/Math.max(1,active.length));
 const stopPeak=Math.max(0,...stopped.map(x=>x.peak)),events=Math.max(0,...active.map(x=>x.events));
 const clippingWindows=active.filter(x=>x.peak>=.999).length;
 const result={peak,rms,events,clippingWindows,windows:active.length,stopPeak,stopWindows:stopped.length,errors:errors.slice(0,20)};
 if(errors.length||[...played,...stopped].some(x=>x.finite===false||x.status?.startsWith('Audio :')))return {...result,status:'runtime-review',reason:'Erreur moteur ou signal non fini'};
 if(!active.length)return {...result,status:'runtime-review',reason:'Aucune confirmation de lecture'};
 if(stopped.length<10||stopped.some(x=>x.status!=='STOP')||stopPeak>=.0001)return {...result,status:'stop-review',reason:'Silence STOP non confirmé'};
 if(peak<=.0001)return {...result,status:'signal-review',reason:peak===0?'Silence total':'Signal sous le seuil'};
 if(!events)return {...result,status:'event-review',reason:'Signal mesuré sans événement comptabilisé'};
 if(clippingWindows)return {...result,status:'level-review',reason:'Crêtes proches de 0 dBFS'};
 return {...result,status:'signal-pass'};
}
