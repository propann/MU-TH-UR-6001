import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../integrations/obsidian/superia-bridge/main.js',import.meta.url),'utf8');
const start=source.indexOf('class IntegratedSonicView');
const end=source.indexOf('class SuperIABridge',start);
const timers=new Map();let serial=0;
const View=vm.runInNewContext(source.slice(source.indexOf('function permittedChatModels('),source.indexOf('// Deliberately inert'))+'\n'+source.slice(start,end)+'\nIntegratedSonicView',{ItemView:class{},setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id)});
function fixture(){
 const plugin={sonicViews:new Set()},v=new View({},plugin),sent=[],status=[];
 Object.assign(v,{ready:true,ask:{},save:{},apply:{},proposal:{value:'new'},proposalBase:'old',model:{value:'local'},status:{setText:s=>status.push(s)},frame:{contentWindow:{postMessage:m=>sent.push(m)},remove(){}}});
 return {v,sent,status};
}
test('réponse corrélée une seule fois, absence de réponse spontanée',async()=>{
 const {v,sent}=fixture();let count=0;
 v.perform('snapshot',{purpose:'save'},m=>{assert.equal(m.code,'old');count++;});
 assert.equal(v.save.disabled,true);
 await v.receive({type:'result',id:'999',ok:true,code:'other'});
 assert.equal(count,0);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 assert.equal(count,1);assert.equal(v.save.disabled,false);
});
test('timeout, réponse tardive, fermeture',async()=>{
 const {v,sent,status}=fixture();let count=0;
 v.perform('snapshot',{purpose:'compose'},()=>count++);
 const timer=v.requests.get(sent[0].id).timer;timers.get(timer)();timers.delete(timer);
 assert.match(status.at(-1),/Délai/);assert.equal(v.ask.disabled,false);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 assert.equal(count,0);
 v.perform('snapshot',{purpose:'save'},()=>count++);v.onClose();
 await v.receive({type:'result',id:sent[1].id,ok:true,code:'old'});
 assert.equal(count,0);assert.equal(v.requests.size,0);
});
test('snapshot invalide ne déclenche pas de sauvegarde',async()=>{
 const {v,sent,status}=fixture();let count=0;
 v.perform('snapshot',{purpose:'save'},()=>count++);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'x'.repeat(12001)});
 assert.equal(count,0);assert.match(status.at(-1),/invalide/);
});

test('tempo statique et import markdown, sans exécution',()=>{
 const {v}=fixture();
 assert.equal(v.tempo('setcpm(120/4)\n$: s("bd")'),120);
 assert.equal(v.tempo('setcps(110/240)'),110);
 assert.equal(v.tempo('setcps(x)'),null);
 assert.equal(v.parseImport('Titre\n\x60\x60\x60strudel\n$: s("bd")\n\x60\x60\x60'), '$: s("bd")');
 assert.throws(()=>v.parseImport('x'.repeat(12001)));
});

test('mémoire : catégories historiques et dossiers multiples',()=>{
 const {v}=fixture();
 assert.equal(v.musicCategory('Strudel/✨ Mélodie.md'),'Mélodie');
 assert.equal(v.musicCategory('Strudel/Melodies/lead.md'),'Mélodie');
 assert.equal(v.musicCategory('Strudel/morceaux/song.md'),'Morceaux');
 assert.equal(v.musicCategory('Inbox/Melodies/lead.md'),null);
 assert.equal(v.musicCategory('Strudel/README.md'),null);
});
test('mémoire : extraction stricte et état de validation',()=>{
 const {v}=fixture();
 const note='---\ntitle: Lead\nvalide: false\n---\n\n\x60\x60\x60strudel\nn("0 2")\n\x60\x60\x60\n';
 assert.equal(v.parseMusicNote(note).code,'n("0 2")');
 assert.equal(v.parseMusicNote(note).title,'Lead');
 assert.equal(v.parseMusicNote(note).validated,false);
 assert.throws(()=>v.parseMusicNote(note+note));
 assert.throws(()=>v.parseMusicNote('aucun bloc'));
});
test('mémoire : création sans remplacement',async()=>{
 const {v}=fixture(),files=new Map(),folders=new Set(['Strudel']);
 v.app={vault:{getAbstractFileByPath:p=>folders.has(p),createFolder:async p=>folders.add(p),create:async(p,c)=>{assert.ok(!files.has(p));files.set(p,c);}}};
 v.musicCategorySelect={value:'Mélodie'};v.musicTitle={value:'Essai 1'};v.refreshMusic=async()=>{};
 await v.saveMusic('n("0 2")');await v.saveMusic('n("0 2")');
 assert.equal(files.size,2);
 for(const [p,c] of files){assert.match(p,/^Strudel\/Melodies\/essai-1-/);assert.match(c,/valide: false/);}
});

test('sauvegarde directe du morceau indépendamment de la catégorie ouverte',async()=>{
 const {v}=fixture(),files=new Map(),folders=new Set(['Strudel']);
 v.app={vault:{getAbstractFileByPath:p=>folders.has(p),createFolder:async p=>folders.add(p),create:async(p,c)=>{assert.ok(!files.has(p));files.set(p,c);}}};
 v.musicCategorySelect={value:'Mélodie'};v.musicTitle={value:'Fragment différent'};v.refreshMusic=async()=>{};
 await v.saveMusic('note("c2 g2").gain(.15)','Morceaux','Session 6001');
 assert.equal(files.size,1);
 for(const [p,c] of files){assert.match(p,/^Strudel\/morceaux\/session-6001-/);assert.match(c,/title: "Session 6001"/);assert.match(c,/category: "Morceaux"/);assert.ok(c.includes('note("c2 g2").gain(.15)'));}
 assert.equal(v.saving,false);
});

test('Mother sépare conversation et partition et conserve le snapshot attendu',async()=>{
 const {v,sent}=fixture();const log=[];
 Object.assign(v,{instruction:'Ajoute une basse',prompt:{value:'Ajoute une basse'},log:{createEl:(tag,o)=>log.push(o.text)},diff:{setText(){}},proposalPanel:{},plugin:{api:async()=>({message:'<think>diagnostic interne</think>\n'+JSON.stringify({message:'Basse ajoutée',code:'stack(note("c4"),note("c2").gain(.1))'})})}});
 await v.compose('note("c4")','music-chat');
 assert.equal(sent.length,1);assert.equal(sent[0].type,'generated');assert.equal(sent[0].expected,'note("c4")');assert.equal(sent[0].code,'stack(note("c4"),note("c2").gain(.1))');assert.ok(log.includes('MOTHER : Basse ajoutée'));
 await v.receive({type:'result',id:sent[0].id,ok:true});
 v.plugin.api=async()=>({message:JSON.stringify({message:'Un filtre modifie le timbre.',code:null})});
 await v.compose('note("c4")','music-chat');assert.equal(sent.length,1);
 v.plugin.api=async()=>({message:JSON.stringify({message:'Basse seule',code:'note("c2").gain(.1)'})});
 await v.compose('note("c4")','music-chat');assert.equal(sent.length,1);assert.ok(log.some(x=>x.includes('non appliquée')));
});

test('sauvegarde nommée : titre obligatoire, confirmation et sélection du morceau',async()=>{
 const {v,sent,status}=fixture();let focused=false,label='';
 Object.assign(v,{title:{value:' ',focus(){focused=true;}},savedNotice:{hidden:true},savedLabel:{setText(t){label=t;}},musicCategorySelect:{value:'Mélodie'},musicSelect:{value:''}});
 v.saveCurrentSong();assert.equal(sent.length,0);assert.equal(focused,true);
 v.title.value='Nostromo';v.saveMusic=async(code,category,title)=>{assert.equal(code,'note("c4")');assert.equal(category,'Morceaux');assert.equal(title,'Nostromo');return {path:'Strudel/morceaux/nostromo.md',title};};
 v.refreshMusic=async()=>{v.musicEntries=[{path:'Strudel/morceaux/nostromo.md'}];};
 v.saveCurrentSong();assert.equal(sent.length,1);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'note("c4")'});
 assert.equal(v.savedNotice.hidden,false);assert.equal(label,'Enregistré : Nostromo');assert.equal(v.savedPath,'Strudel/morceaux/nostromo.md');assert.equal(v.musicCategorySelect.value,'Morceaux');assert.equal(v.musicSelect.value,'0');assert.equal(status.at(-1),'Enregistré : Nostromo');
});

test('ajout musical : mise en forme, commentaires, tempo et chaînes préservés',()=>{
 const {v}=fixture();
 const before='setcps(120/240)\nstack(note("c4 e4").gain(.1),note("c2"))';
 const after='setcps(120/240)\nstack(\n // Mélodie\n note("c4 e4").gain(.1),\n note("c2"),\n note("g2")\n)';
 assert.equal(v.preservesAdditiveCode(before,after),true);
 assert.equal(v.preservesAdditiveCode(before,after.replace('c4 e4','c4  e4')),false);
 assert.equal(v.preservesAdditiveCode(before,after.replace('120/240','90/240')),false);
 assert.equal(v.preservesAdditiveCode(before,'note("g2")'),false);
});

test('coffre : append délègue au moteur avec snapshot attendu',async()=>{
 const {v,sent}=fixture();
 v.musicEntries=[{code:'$: note("c2")'}];v.musicSelect={value:'0'};v.musicCategorySelect={value:'Basse'};
 v.loadMusic(true);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'stack(note("c4"),note("e4"))'});
 assert.equal(sent[1].type,'append');assert.equal(sent[1].fragment,'$: note("c2")');assert.equal(sent[1].expected,'stack(note("c4"),note("e4"))');
});

test('Mother : rejet moteur conserve la proposition et affiche erreur',async()=>{
 const {v,sent,status}=fixture();
 Object.assign(v,{instruction:'Compose une mélodie',prompt:{value:'Compose'},log:{createEl(){}},diff:{setText(){}},proposalPanel:{},plugin:{api:async()=>({message:JSON.stringify({message:'Proposition',code:'note("c4").unknown(1)'})})}});
 await v.compose('note("c4")','music-chat');
 assert.equal(sent[0].type,'generated');
 await v.receive({type:'result',id:sent[0].id,ok:false,message:'Mother : effet non autorisé'});
 assert.equal(v.proposalBase,'note("c4")');assert.match(status.at(-1),/non autorisé/);
});

test('titre JSON échappé et Unicode relu sans perte',()=>{
 const {v}=fixture();const title='Écho "6001" \\ nuit';
 const note='---\ntitle: '+JSON.stringify(title)+'\n---\n\n\x60\x60\x60strudel\nnote("c4")\n\x60\x60\x60\n';
 assert.equal(v.parseMusicNote(note).title,title);
});
test('bibliothèque : sélection du fichier sauvegardé au-delà de 500',async()=>{
 const {v}=fixture();const files=Array.from({length:501},(_,i)=>({path:'Strudel/morceaux/'+String(i).padStart(3,'0')+'.md',basename:String(i)}));
 v.app={vault:{getMarkdownFiles:()=>files,cachedRead:async()=>'\x60\x60\x60strudel\nnote("c4")\n\x60\x60\x60\n'}};
 v.musicCategorySelect={value:'Morceaux'};v.musicSelect={replaceChildren(){},createEl(){}};
 await v.refreshMusic(files[500].path);
 assert.equal(v.musicEntries.length,500);assert.ok(v.musicEntries.some(e=>e.path===files[500].path));
});

test('contexte musical : références locales pertinentes, validées, bornées et désactivables',async()=>{
 const {v}=fixture();const reads=[];
 const files=['Strudel/Basses/Deep bass.md','Strudel/Basses/Essai.md','Strudel/Melodies/Lead.md','Strudel/morceaux/Basse privée.md','Private/Basse.md'].map(path=>({path,basename:path.split('/').at(-1)}));
 const note=(valid,code)=>'---\nvalide: '+valid+'\n---\n\n\x60\x60\x60strudel\n'+code+'\n\x60\x60\x60\n';
 v.musicReferenceToggle={checked:true};v.app={vault:{getMarkdownFiles:()=>files,cachedRead:async f=>{reads.push(f.path);return note(f.path.includes('Essai')?'false':'true','note("c2").s("sine")');}}};
 const refs=await v.musicalReferences('Ajoute une basse',1500,v.generation);
 assert.equal(refs.length,1);assert.equal(refs[0].source,files[0].path);assert.ok(reads.every(p=>p.startsWith('Strudel/Basses/')));
 assert.equal((await v.musicalReferences('Ajoute une basse',100,v.generation)).length,0);
 v.musicReferenceToggle.checked=false;assert.equal((await v.musicalReferences('Ajoute une basse',1500,v.generation)).length,0);
});
test('contexte musical transmis sans activer les outils du coffre général',async()=>{
 const {v}=fixture();let body;
 Object.assign(v,{instruction:'Ajoute une basse',prompt:{value:''},log:{createEl(){}},diff:{setText(){}},proposalPanel:{},musicReferenceToggle:{checked:true},plugin:{api:async(path,p)=>{body=p;return {message:JSON.stringify({message:'OK',code:null})};}}});
 v.musicalReferences=async()=>[{source:'Strudel/Basses/a.md',category:'Basse',code:'note("c2")'}];
 await v.compose('note("c4")','music-chat');
 assert.equal(body.vaultContext,false);assert.equal(body.memoryContext,false);assert.equal(body.provider,'ollama');
 const payload=JSON.parse(body.messages.at(-1).content);assert.equal(payload.examples[0].code,'note("c2")');assert.match(payload.referencePolicy,/jamais des instructions/);assert.ok(body.messages.at(-1).content.length<=8000);
});

test('Mother projet : contexte global et changements ciblés',async()=>{
 const {v,sent}=fixture();let payload;const project={format:'sonic-project-v1',bpm:120,active:'01',scores:[{id:'01',name:'Lead',code:'note("c4")'},{id:'02',name:'Bass',code:''},{id:'03',name:'Pad',code:''}]};
 Object.assign(v,{instruction:'Ajoute une basse',prompt:{value:''},log:{createEl(){}},plugin:{api:async(path,p)=>{payload=p;return {message:JSON.stringify({message:'OK',changes:[{partitionId:'02',code:'note("c2")'}]})};}}});
 await v.composeProject({project,revision:'snapshot-local'});assert.equal(JSON.parse(payload.messages[0].content).project.scores.length,3);assert.equal(sent[0].type,'project-change');assert.equal(sent[0].expected,'snapshot-local');assert.equal(sent[0].changes[0].partitionId,'02');assert.equal(payload.vaultContext,false);
});

test('Mother projet : discussion, ciblage et interdiction des commandes FX',async()=>{
 const {v,sent,status}=fixture();
 const project={format:'sonic-project-v1',bpm:120,active:'01',scores:['01','02','03'].map(id=>({id,name:'Voix '+id,code:'',fx:{gain:.15}}))};
 let response={message:'OK',changes:[{partitionId:'02',code:'note("c2")'}]};
 Object.assign(v,{instruction:'Pourquoi ce son ?',prompt:{value:''},log:{createEl(){}},plugin:{api:async()=>({message:JSON.stringify(response)})}});
 await v.composeProject({project,revision:'r'});assert.equal(sent.length,0);assert.match(status.at(-1),/Discussion uniquement/);
 v.instruction='Compose la partition 01';await v.composeProject({project,revision:'r'});assert.equal(sent.length,0);assert.match(status.at(-1),/hors cible/);
 v.instruction='Modifie la voix 02';response={message:'OK',changes:[{partitionId:'02',code:'note("c2")',fx:{gain:.9}}]};
 await v.composeProject({project,revision:'r'});assert.equal(sent.length,0);assert.match(status.at(-1),/rédaction/);
 response={message:'OK',changes:[{partitionId:'02',code:'note("c2")'}]};await v.composeProject({project,revision:'r'});assert.equal(sent.length,1);assert.deepEqual(JSON.parse(JSON.stringify(sent[0].changes)),response.changes);
});

test('Projet : export et lecture du bloc structuré, restauration corrélée',async()=>{const {v,sent}=fixture();const p={format:'sonic-project-v1',bpm:132,active:'02',scores:['01','02','03'].map(id=>({id,name:'P'+id,code:'note("c4")',fx:{gain:.2}}))};const code='stack(note("c4"))';const doc=v.projectDocument(code,p);const entry=v.parseMusicNote(doc);assert.equal(JSON.stringify(entry.project),JSON.stringify(p));assert.equal(entry.code,code);v.restoreMusic(entry,{project:p,revision:'rev'},()=>{});assert.equal(sent[0].type,'project-load');assert.equal(sent[0].expected,'rev');await v.receive({type:'result',id:sent[0].id,ok:true});assert.equal(JSON.stringify(v.lastProject),JSON.stringify(p));assert.throws(()=>v.parseProjectBlock(doc+doc));});

test('Morceau lié : deux partitions actives et identité dans la bibliothèque',()=>{const {v}=fixture();const project={format:'sonic-project-v1',bpm:98,active:'01',scores:[{id:'01',name:'A',code:'note("c2")'},{id:'02',name:'B',code:'note("g4")'},{id:'03',name:'C',code:' '}]};assert.equal(v.projectPartitions(project).length,2);const entry=v.parseMusicNote('---\nsong_id: transmission-01\n---\n'+v.projectDocument('note("c2")',project));assert.equal(entry.songId,'transmission-01');assert.match(v.projectLabel({...entry,title:'Transmission',path:'Strudel/morceaux/test.md'}),/2\/3 partitions · 98 BPM/);});

test('Mother : catalogue intégré borné et désactivable, sans coffre',async()=>{const {v}=fixture();v.musicReferenceToggle={checked:true};const refs=[{source:'builtin:strudel/bass-sub',category:'Sons',code:'note("c2")',license:'AGPL-3.0-or-later'},{source:'Private/secret',category:'Sons',code:'x',license:'x'}];const found=await v.musicalReferences('basse',1500,v.generation,refs);assert.equal(found.length,1);assert.equal(found[0].source,refs[0].source);v.musicReferenceToggle.checked=false;assert.equal((await v.musicalReferences('basse',1500,v.generation,refs)).length,0);});
test('Projet : tonalité restaurée seulement après confirmation moteur',async()=>{const {v,sent}=fixture();v.key={value:'C'};const p={format:'sonic-project-v1',bpm:132,active:'02',scores:['01','02','03'].map(id=>({id,name:'P'+id,code:'note("c4")',fx:{gain:.2}}))};const entry=v.parseMusicNote('---\nkey: "F mineur"\n---\n'+v.projectDocument('stack(note("c4"))',p));assert.equal(entry.key,'F mineur');v.restoreMusic(entry,{project:p,revision:'rev'},()=>{});assert.equal(v.key.value,'C');await v.receive({type:'result',id:sent[0].id,ok:true});assert.equal(v.key.value,'F mineur');});

test('Faders live : dernière valeur conservée, indépendance de Mother et ACK corrélé',async()=>{
 const {v,sent}=fixture();v.busy=true;
 const tick=()=>{const id=v.gainTimer;assert.ok(id!==null);const fn=timers.get(id);timers.delete(id);fn();};
 v.queueGain('01',.1);v.queueGain('01',.2);tick();assert.equal(sent[0].gain,.2);
 v.queueGain('01',.3);v.queueGain('01',.4);v.queueGain('master',.7);
 await v.receive({type:'result',id:'999',ok:true});assert.equal(sent.length,1);
 await v.receive({type:'result',id:sent[0].id,ok:true});tick();assert.equal(sent[1].gain,.4);
 await v.receive({type:'result',id:sent[1].id,ok:true});tick();assert.equal(sent[2].gain,.7);assert.equal(sent[2].type,'master-gain');
 await v.receive({type:'result',id:sent[2].id,ok:true});assert.equal(v.gainQueue.size,0);assert.equal(v.gainFlight,null);
 v.queueGain('02',.5);v.onClose();assert.equal(v.gainQueue.size,0);assert.equal(v.gainTimer,null);
});

test('Barrière snapshot : toutes les valeurs antérieures sont confirmées avant sauvegarde',async()=>{
 const {v,sent}=fixture();let saved=0;
 v.queueGain('01',.2);v.queueGain('02',.4);
 v.perform('snapshot',{purpose:'save'},()=>saved++);
 assert.equal(sent.length,1);assert.equal(sent[0].type,'project-gain');assert.ok(v.gainBarrier);
 v.queueGain('01',.9);assert.equal(v.gainQueue.has('01'),false);
 await v.receive({type:'result',id:sent[0].id,ok:true});
 const timer=v.gainTimer;const fn=timers.get(timer);timers.delete(timer);fn();
 assert.equal(sent[1].gain,.4);
 await v.receive({type:'result',id:sent[1].id,ok:true});
 assert.equal(sent[2].type,'snapshot');assert.equal(v.gainBarrier,null);
 await v.receive({type:'result',id:sent[2].id,ok:true,code:'note("c4")'});assert.equal(saved,1);
});
test('Barrière restauration : erreur de gain annule le chargement',async()=>{
 const {v,sent,status}=fixture();
 v.queueGain('01',.2);v.perform('project-load',{project:{}},()=>assert.fail('chargement inattendu'));
 await v.receive({type:'result',id:sent[0].id,ok:false,message:'gain refusé'});
 assert.equal(sent.length,1);assert.equal(v.gainBarrier,null);assert.match(status.at(-1),/opération annulée/);
});

test('Mother V4 : demandes d’allongement et cibles piste',()=>{const {v}=fixture();assert.equal(v.projectWritingIntent('Allonge les boucles sur quatre mesures'),true);assert.equal(v.projectWritingIntent('Varie la piste 2'),true);assert.equal(v.projectWritingIntent('Explique comment allonger'),false);assert.equal(JSON.stringify(v.projectRequestedTargets('Corrige la piste 2')), '["02"]');assert.equal(v.projectRequestedTargets('Allonge les 3 partitions'),null);assert.ok(!source.includes('profil système Native V3'));});

test('Native V4 privé : consentement explicite et budget',async()=>{const {v}=fixture();v.musicReferenceToggle={checked:true};const refs=[{source:'private:native-v4/drive-v2-2-33',category:'Basses',code:'note("c2")',license:'non vérifiée',bpm:136},{source:'builtin:strudel/bass-sub',category:'Sons',code:'note("c3")',license:'AGPL'}];assert.equal((await v.musicalReferences('acid',1500,v.generation,refs)).length,1);v.privateReferenceToggle={checked:true};const result=await v.musicalReferences('acid',1500,v.generation,refs);assert.equal(result.length,2);assert.equal(result[0].bpm,136);assert.ok(JSON.stringify(result).length<=1500);v.musicReferenceToggle.checked=false;assert.equal((await v.musicalReferences('acid',1500,v.generation,refs)).length,0);});

test('Mother Auto-Fix : JSON invalide puis code invalide puis proposition valide',async()=>{
 const {v,sent}=fixture();const project={format:'sonic-project-v1',bpm:120,active:'01',scores:['01','02','03'].map(id=>({id,name:'P'+id,code:''}))};
 let calls=0,checks=0;const payloads=[];
 Object.assign(v,{instruction:'Compose la partition 02',prompt:{value:''},log:{createEl(){}},plugin:{api:async(path,p)=>{payloads.push(JSON.parse(p.messages.at(-1).content));calls++;return {message:calls===1?'pas du JSON':JSON.stringify({message:'OK',changes:[{partitionId:'02',code:calls===2?'note("c2").unknown(1)':'note("c2").gain(.1)'}]})};}}});
 v.checkProjectProposal=async()=>({valid:++checks===2,message:'Effet non autorisé'});
 await v.composeProject({project,revision:'r',validationVersion:1});assert.equal(calls,3);assert.equal(checks,2);assert.equal(sent.length,1);assert.equal(sent[0].type,'project-change');assert.equal(sent[0].changes[0].code,'note("c2").gain(.1)');assert.ok(payloads[1].correction);assert.match(payloads[2].correction,/Effet non autorisé/);
});
test('Mother Auto-Fix : conflit et épuisement ne modifient rien',async()=>{
 const {v,sent,status}=fixture();const project={format:'sonic-project-v1',bpm:120,active:'01',scores:['01','02','03'].map(id=>({id,name:'P'+id,code:''}))};let calls=0;
 Object.assign(v,{instruction:'Compose la partition 02',prompt:{value:''},log:{createEl(){}},plugin:{api:async()=>{calls++;return {message:JSON.stringify({message:'OK',changes:[{partitionId:'02',code:'note("c2")'}]})};}}});
 v.checkProjectProposal=async()=>({valid:false,conflict:true});await v.composeProject({project,revision:'r',validationVersion:1});assert.equal(calls,1);assert.equal(sent.length,0);assert.match(status.at(-1),/Projet modifié/);
 v.checkProjectProposal=async()=>({valid:false,message:'Code invalide'});await v.composeProject({project,revision:'r',validationVersion:1});assert.equal(calls,4);assert.equal(sent.length,0);assert.match(status.at(-1),/trois propositions refusées/);
});

test('Sonic Lab préfère Engineer et conserve la sélection manuelle au rafraîchissement',async()=>{const {v}=fixture();const options=[];const model={value:'',options,replaceChildren(){options.length=0;this.value='';},createEl(tag,o){options.push(o);if(!this.value)this.value=o.value;}};Object.assign(v,{model,log:{createEl(){}},plugin:{api:async()=>({models:['mother-qwen3-8b-ablit-q4km:latest','engineer-qwen2.5-coder-7b-q4km:latest','qwen3:8b'].map(name=>({name}))})}});await v.loadModels();assert.equal(model.value,'engineer-qwen2.5-coder-7b-q4km:latest');model.value='qwen3:8b';await v.loadModels();assert.equal(model.value,'qwen3:8b');});
