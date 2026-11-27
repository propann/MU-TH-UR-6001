import corpus from '../strudel/imports/drive-candidates.json' with {type:'json'};
import {nativeEdition} from '../scripts/native-edition.mjs';
import {validateGeneratedCode} from './compat.js';
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const aliases={'Rythmiques':'rythme batterie drum beat percussion kick','Basses':'basse bass sub','Arpèges et mélodies':'arpege arp lead melodie melody','Nappes':'nappe pad ambient texture'};
export const nativeFamilies=Object.keys(aliases);
export const nativeCatalog=Object.freeze(corpus.rows.map(row=>{
 const code=nativeEdition(row,'native-v4').code;validateGeneratedCode(code);
 return Object.freeze({id:row.id,title:row.title,description:row.family+' · '+row.bpm+' BPM · Native V4 · privé',category:row.family,bpm:row.bpm,code,kind:'track',requires:[],source:row.source,license:'non vérifiée',search:norm([row.title,row.family,aliases[row.family],row.bpm,row.id,code].join(' '))});
}));
export function searchNative(family,query='',bpm=null){
 const words=norm(query).trim().split(/\s+/).filter(w=>w&&w!=='bpm');
 return nativeCatalog.filter(e=>(family==='Toutes'||e.category===family)&&words.every(w=>e.search.includes(w))).sort((a,b)=>Number.isFinite(bpm)?Math.abs(a.bpm-bpm)-Math.abs(b.bpm-bpm):0);
}
