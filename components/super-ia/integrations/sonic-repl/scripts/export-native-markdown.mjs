import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {nativeEdition} from './native-edition.mjs';
import {validateGeneratedCode} from '../src/compat.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
const raw=await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8');
const {rows}=JSON.parse(raw);
const args=process.argv.slice(2);
const v4=args.includes('--v4');if(v4)args.splice(args.indexOf('--v4'),1);
const edition=v4?'native-v4':'native-v3',label=v4?'Native V4':'Native V3';
if(args.length!==2||args[0]!=='--out')throw Error('Usage: --out nouveau-dossier');
const out=resolve(args[1]);
const names={'Rythmiques':'Rythmiques.md','Basses':'Basses.md','Arpèges et mélodies':'Arpeges-et-melodies.md','Nappes':'Nappes.md'};
const groups=Object.fromEntries(Object.keys(names).map(x=>[x,[]]));
let changed=0,review=0;
if(rows.length!==500||new Set(rows.map(r=>r.id)).size!==500)throw Error('Corpus inattendu');
for(const row of rows){
 const next=nativeEdition(row,edition);validateGeneratedCode(next.code);
 if(next.code!==row.code)changed++;
 const semantic=next.code.includes('.add(');if(semantic)review++;
 if(!groups[row.family]||/[\r\n]/.test(next.code)||next.code.includes('`'))throw Error('Recette non exportable '+row.id);
 groups[row.family].push({...row,code:next.code,hash:sha(next.code),semantic,changes:next.changes.map(x=>x.kind)});
}
if(changed!==(v4?76:58))throw Error('Migration inattendue '+changed);
await mkdir(out,{recursive:false});
const intro=v4?'Édition Native V4 — staging documentaire privé. 22 candidats audio et logique positifs rapportés ; 478 codes V3 inchangés. Consolidation individuelle par empreinte à effectuer. Écoute, licences et recette physique à terminer. Aucune activation Mother. Codes inline.\n\n':'Édition Native V3 — staging documentaire privé. Couverture audio agrégée rapportée : 480 quick-pass et 20 signal-pass sur 500 ; rapports individuels non fournis à cet export. Qualification logique, écoute et licences à terminer. Aucune activation Mother. Les codes sont en inline, pas en blocs strudel exécutables.\n\n';
for(const [family,items] of Object.entries(groups)){
 const content='---\ntype: documentation\nedition: '+edition+'\nvalide: false\n---\n\n# '+family+' — '+label+'\n\n'+intro+items.map(x=>'## '+x.title+'\n\nID : '+x.id+' · BPM : '+x.bpm+' · Volume : '+x.volume+' · Source : '+x.source+' / ligne '+x.line+'\n\nSHA-256 : '+x.hash+'\n\nMigration : '+(x.changes.join(', ')||'inchangée')+' ; sémantique add : '+(x.semantic?'à revoir':'non concernée')+' ; statut individuel : non joint.\n\n`'+x.code+'`\n').join('\n');
 await writeFile(join(out,names[family]),content,{flag:'wx'});
}
await writeFile(join(out,'INDEX.md'),'# Bibliothèque '+label+'\n\n'+intro+Object.entries(groups).map(([k,v])=>'- [['+names[k].replace('.md','')+'|'+k+']] : '+v.length).join('\n')+'\n\nSource SHA-256 : '+sha(raw)+'\n\n500 identifiants uniques ; '+changed+' dérivés ; '+review+' recettes avec add à écouter ou revoir.\n',{flag:'wx'});
console.log(JSON.stringify({total:rows.length,changed,review,families:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length]))},null,2));
