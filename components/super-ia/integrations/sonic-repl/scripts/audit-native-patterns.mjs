// Audit natif des patterns : aucune sortie audio, aucune exécution du corpus importé.
import {Console} from 'node:console';
// Avant le chargement des bibliothèques : stdout réservé au document JSON.
const emitJSON=process.stdout.write.bind(process.stdout);
globalThis.console=new Console({stdout:process.stderr,stderr:process.stderr});
const core=await import('@strudel/core');
const mini=await import('@strudel/mini');
const tonal=await import('@strudel/tonal');
import {readFile} from 'node:fs/promises';
const cases=[
 ...['minor','harmonicMinor','harmonic minor','minorPentatonic','minor pentatonic','phrygianDominant','phrygian dominant','dorian','lydian','major'].map(name=>({kind:'scale',name,make:()=>mini.mini('0 1 2 3 4 5 6 7').n().scale('C4:'+name)})),
 ...['Cm7','Fm9','Dm9','G13','Cmaj9','C7alt','A7alt','B7alt','G7alt','Am11','Eb6','G7sus4'].map(name=>({kind:'chord',name,make:()=>mini.mini(name).chord().voicing()}))
];
const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
await core.evalScope(core,mini,tonal);
const results=[];
for(const c of cases){
 try{
  const pattern=c.make();
  if(typeof pattern.queryArc!=='function')throw Error('API queryArc indisponible');
  const haps=pattern.queryArc(0,2);
  const values=haps.slice(0,64).map(h=>h.value);
  const notes=values.flatMap(v=>Array.isArray(v?.note)?v.note:[v?.note]).filter(x=>x!==undefined&&x!==null);
  results.push({kind:c.kind,name:c.name,status:haps.length&&notes.length?'events-with-notes':haps.length?'events-without-notes':'empty',events:haps.length,notes,values});
 }catch(e){results.push({kind:c.kind,name:c.name,status:'error',error:String(e.message||e)});}
}
emitJSON(JSON.stringify({format:'sonic-native-pattern-audit-v1',dependencies:Object.fromEntries(Object.entries(pkg.dependencies).filter(([k])=>k.startsWith('@strudel/'))),results},null,2)+'\n');
