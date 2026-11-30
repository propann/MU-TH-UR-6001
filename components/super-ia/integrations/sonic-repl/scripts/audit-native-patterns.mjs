// Audit natif des patterns : aucune sortie audio, aucune exécution du corpus importé.
import {Console} from 'node:console';
// Avant le chargement des bibliothèques : stdout réservé au document JSON.
const emitJSON=process.stdout.write.bind(process.stdout);
globalThis.console=new Console({stdout:process.stderr,stderr:process.stderr});
const core=await import('@strudel/core');
const mini=await import('@strudel/mini');
const tonal=await import('@strudel/tonal');
import {readFile} from 'node:fs/promises';
const names=["Gm7","Cm7","Dm7","Fm9","Bbm9","Dbmaj7","C7alt","Dm9","G13","Cmaj9","A7alt","Abmaj7","Eb6","Am9","Fmaj7","Em7","Cm9","G7sus4","Em9","Cmaj7","Am11","B7alt","G6","Bb13","Ebmaj9","G7alt","Ebmaj7","D13","Gmaj7","Bb6"];
const cases=[
 ...['minor','harmonicMinor','harmonic minor','minorPentatonic','minor pentatonic','phrygianDominant','phrygian dominant','dorian','lydian','major'].map(name=>({kind:'scale',name,make:()=>mini.mini('0 1 2 3 4 5 6 7').n().scale('C4:'+name)})),
 ...names.flatMap(name=>['default','ireal'].map(dictionary=>({kind:'chord',name,dictionary,make:()=>{const p=mini.mini(name).chord();return (dictionary==='default'?p:p.dict(dictionary)).voicing();}}))),
 ...names.filter(name=>name.includes('maj')||name.includes('sus4')).flatMap(original=>[...new Set(original.includes('maj')?[original.replace('maj','^'),original.replace('maj','M')]:[original.replace('sus4','sus'),original.replace('7sus4','sus7')])].flatMap(name=>['default','ireal'].map(dictionary=>({kind:'candidate',original,name,dictionary,make:()=>{const p=mini.mini(name).chord();return (dictionary==='default'?p:p.dict(dictionary)).voicing();}})))),
 ...[
  {name:'note baseline',make:()=>mini.mini('c4 e4').note()},
  {name:'note add 7',make:()=>mini.mini('c4 e4').note().add(7)},
  {name:'note transpose 7',make:()=>mini.mini('c4 e4').note().transpose(7)},
  {name:'degree baseline',make:()=>mini.mini('0 2').n().scale('C4:minor')},
  {name:'degree add before scale',make:()=>mini.mini('0 2').n().add(7).scale('C4:minor')},
  {name:'degree add after scale',make:()=>mini.mini('0 2').n().scale('C4:minor').add(7)},
  {name:'degree transpose after scale',make:()=>mini.mini('0 2').n().scale('C4:minor').transpose(7)}
 ].map(c=>({...c,kind:'transform'}))

];
for(const name of ['harmonic minor','minor pentatonic','phrygian dominant']){
 for(const spelling of [name,name.replaceAll(' ',':'),name.replaceAll(' ','_')]){
  cases.push({kind:'mini-scale',name:spelling,make:()=>mini.mini('0 1 2 3 4 5 6 7').n().scale(mini.mini('C4:'+spelling))});
 }
}
for(const name of ['note add','note transpose','note transpose interval','note add semitone object','note transpose before note','degree add before scale','degree add after scale']){
 const make=()=>{
  const p=mini.mini('c4 e4'),d=mini.mini('0 2').n();
  switch(name){
   case 'note add':return p.note().add(7);
   case 'note transpose':return p.note().transpose(7);
   case 'note transpose interval':return p.note().transpose('7P');
   case 'note add semitone object':return p.note().add({note:7});
   case 'note transpose before note':return p.transpose(7).note();
   case 'degree add before scale':return d.add(7).scale(mini.mini('C4:minor'));
   case 'degree add after scale':return d.scale(mini.mini('C4:minor')).add(7);
  }
 };
 cases.push({kind:'transposition-v2',name,make});
}
// Sondes fixes : aucun code importé ni modification du profil Mother.
const tonalBase=()=>mini.mini('0 2').n().scale(mini.mini('C4:minor'));
const noteBase=()=>mini.mini('c4 e4').note();
for(const [name,make] of [
 ['scale add note +7',()=>tonalBase().add({note:7})],
 ['scale add note -7',()=>tonalBase().add({note:-7})],
 ['scale add note +12',()=>tonalBase().add({note:12})],
 ['note add note fractional',()=>noteBase().add({note:.15})],
 ['note off baseline',()=>noteBase().off(1/8,x=>x.gain(.35))],
 ['note off add note',()=>noteBase().off(1/8,x=>x.add({note:7}).gain(.35))],
 ['scale off add note',()=>tonalBase().off(1/8,x=>x.add({note:7}).gain(.35))],
 ['scale every add note',()=>tonalBase().every(2,x=>x.add({note:12}))],
 ['scale sometimes add note',()=>tonalBase().sometimes(x=>x.add({note:12}))],
 ['stack gain baseline',()=>core.stack(mini.mini('bd').s().gain(1.1),mini.mini('sd').s().gain(.9),mini.mini('hh*4').s().gain(mini.mini('.5 .7 .5 .8')))],
 ['stack gain outer',()=>core.stack(mini.mini('bd').s().gain(1.1),mini.mini('sd').s().gain(.9),mini.mini('hh*4').s().gain(mini.mini('.5 .7 .5 .8'))).gain(.8)],
 ['stack gain per voice',()=>core.stack(mini.mini('bd').s().gain(.88),mini.mini('sd').s().gain(.72),mini.mini('hh*4').s().gain(mini.mini('.4 .56 .4 .64')))]
])cases.push({kind:'semantic-v3',name,make});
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
  results.push({kind:c.kind,name:c.name,dictionary:c.dictionary,original:c.original,status:haps.length&&notes.length?'events-with-notes':haps.length?'events-without-notes':'empty',events:haps.length,notes,values});
 }catch(e){results.push({kind:c.kind,name:c.name,dictionary:c.dictionary,original:c.original,status:'error',error:String(e.message||e)});}
}
emitJSON(JSON.stringify({format:'sonic-native-pattern-audit-v1',dependencies:Object.fromEntries(Object.entries(pkg.dependencies).filter(([k])=>k.startsWith('@strudel/'))),results},null,2)+'\n');
