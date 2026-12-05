import {assembleTracks} from './compat.js';
import {catalog} from '../strudel/index.js';
export {catalog};
export const categories=[...new Set(catalog.map(x=>x.category))];
// SAMPLES FIX 01 : recherche insensible aux accents (arpege = arpège), comme searchNative.
const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function searchCatalog(category,query=''){const q=fold(query).trim();if(!q)return catalog.filter(x=>category==='Tout'||x.category===category);return catalog.filter(x=>(category==='Tout'||x.category===category)&&fold([x.title,x.description,x.code,x.id].join(' ')).includes(q));}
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

 // Références intégrées : données musicales uniquement, jamais évaluées ici.
export function catalogReferences(query,budget=1500){
 if(typeof query!=='string'||!Number.isFinite(budget)||budget<180)return [];
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const words=[...new Set(norm(query.slice(0,1500)).match(/[a-z0-9]{3,}/g)||[])].filter(w=>!['une','des','les','dans','avec','pour','ajoute','compose','morceau','partition'].includes(w));
 const aliases={'bass-sub':'basse bass sub','bass-acid':'basse bass acid techno','lead':'melodie melody lead','pad':'nappe pad accord chord ambient','arp':'arpege arp arpeggio','perc-kick':'batterie drum kick percussion','perc-click':'batterie drum percussion','perc-metal':'batterie drum percussion','drone':'texture nappe drone ambient'};
 const hits=catalog.filter(e=>e.kind==='track'&&!e.requires.length).map(e=>({e,score:words.reduce((n,w)=>n+(norm(e.title+' '+e.id+' '+e.category+' '+(e.category==='Percussions'?'batterie drum kit percussion rythme ':'')+(aliases[e.id]||'')).includes(w)?3:0),0)})).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.e.id.localeCompare(b.e.id));
 const out=[];for(const {e} of hits){const ref={source:'builtin:strudel/'+e.id,category:e.category,code:e.code,license:e.license};if(JSON.stringify([...out,ref]).length<=Math.min(1800,budget))out.push(ref);if(out.length===3)break;}return out;
}
