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

const stopWords=new Set('une des les dans avec pour ajoute ajouter compose composer ecris creer cree fais fait moi sur cette partition piste voix code strudel bpm mesure mesures motif musique morceau modifie modifier allonge allonger boucle boucles'.split(' '));
export function nativeReferences(query,bpm=null,budget=1500){
 if(typeof query!=='string'||!Number.isFinite(budget)||budget<180)return [];
 const words=[...new Set((norm(query.slice(0,1500)).match(/[a-z0-9]{3,}/g)||[]).filter(w=>!stopWords.has(w)&&!/^\d+$/.test(w)))];
 if(!words.length)return [];
 const stated=query.match(/\b(\d{2,3})\s*bpm\b/i),target=stated?Number(stated[1]):bpm;
 const hits=nativeCatalog.map(e=>{
 const title=norm(e.title),family=norm(e.category+' '+aliases[e.category]);
 const score=words.reduce((n,w)=>n+(title.includes(w)?8:0)+(family.includes(w)?4:0)+(e.search.includes(w)?1:0),0);
 return {e,score,distance:Number.isFinite(target)?Math.abs(e.bpm-target):0};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.distance-b.distance||a.e.id.localeCompare(b.e.id));
 const out=[],codes=new Set();
 for(const {e} of hits){if(codes.has(e.code)||e.code.length>700)continue;const item={source:'private:native-v4/'+e.id,category:e.category,code:e.code,license:'non vérifiée',bpm:e.bpm};if(JSON.stringify([...out,item]).length>Math.min(1500,budget))continue;out.push(item);codes.add(e.code);if(out.length===3)break;}
 return out;
}
