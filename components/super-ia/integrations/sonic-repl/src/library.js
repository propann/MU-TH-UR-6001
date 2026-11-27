import {assembleTracks} from './compat.js';
import {catalog} from '../strudel/index.js';
export {catalog};
export const categories=[...new Set(catalog.map(x=>x.category))];
export function searchCatalog(category,query=''){const q=query.trim().toLowerCase();return catalog.filter(x=>(category==='Tout'||x.category===category)&&[x.title,x.description,x.code,x.id].join(' ').toLowerCase().includes(q));}
export function appendTrack(before,fragment){return assembleTracks(before,fragment);}

 // Cible volontairement limitée aux pistes monolignes autonomes du catalogue.
 // Les expressions complexes/multilignes restent à éditer à la main.
export function simpleTracks(code){
 const lines=code.split('\n'), out=[];
 const simple=/^\s*\$:\s*(?:note|s|sound)\("(?:[^"\\]|\\.)*"\)(?:\.[a-zA-Z_]\w*\((?:[^()"';{}]|"(?:[^"\\]|\\.)*")*\))*\s*;?\s*$/;
 for(let i=0;i<lines.length;i++){if(simple.test(lines[i])&&!/^\s*\./.test(lines[i+1]||''))out.push({line:i,text:lines[i]});}
 return out;
}
export function insertModifier(code,target,modifier){
 if(!simpleTracks(code).some(t=>t.line===target.line&&t.text===target.text))throw Error('Piste modifiée ou complexe : sélectionner à nouveau');
 if(!catalog.some(e=>e.kind==='modifier'&&e.code===modifier))throw Error('Fragment modifié : insertion manuelle requise');
 const lines=code.split('\n');lines[target.line]=target.text.trimEnd().replace(/;$/,'')+modifier;
 const next=lines.join('\n');if(next.length>12000)throw Error('Limite du morceau');return next;
}

// Pagination bornée : jamais plus de 30 cartes par rendu.
export function catalogPage(entries,page=0,size=30){if(!Array.isArray(entries)||!Number.isInteger(size)||size<1||size>100)throw Error('Pagination invalide');const pages=Math.max(1,Math.ceil(entries.length/size));const index=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));return {entries:entries.slice(index*size,(index+1)*size),page:index,pages,total:entries.length};}
