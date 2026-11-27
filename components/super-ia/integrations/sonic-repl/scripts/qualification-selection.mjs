// Sélection de recettes par identifiant ou rapport précédent, sans exécuter de code.
export function selectRecipes(rows,{start=1,limit=500,ids=null,retry=null}={}){
 const byId=new Map(rows.map((row,i)=>[row.id,{row,index:i+1}]));
 if(byId.size!==rows.length)throw Error('Identifiants corpus non uniques');
 if(ids&&retry)throw Error('Choisir --ids ou --retry, pas les deux');
 let chosen=null;
 if(ids){chosen=new Set(ids);for(const id of chosen)if(!byId.has(id))throw Error('Recette inconnue : '+id);}
 if(retry){
  if(retry[0]?.type!=='run'||retry[0]?.format!=='sonic-audio-qualification-v1')throw Error('Rapport source invalide');
  chosen=new Set();const seen=new Set();
  for(const entry of retry.filter(x=>x.type==='recipe')){
   const found=byId.get(entry.id);
   if(!found||found.index!==entry.index||seen.has(entry.id))throw Error('Identité du rapport incohérente : '+entry.id);
   seen.add(entry.id);
   if(!['quick-pass','signal-pass','syntax-review'].includes(entry.status))chosen.add(entry.id);
  }
 }
 return [...byId.values()].filter(x=>chosen?chosen.has(x.row.id):x.index>=start).slice(0,limit);
}
