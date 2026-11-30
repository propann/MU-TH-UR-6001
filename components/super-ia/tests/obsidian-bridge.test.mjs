import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../integrations/obsidian/superia-bridge/main.js', import.meta.url), 'utf8');

class Element {
  constructor(tag = 'div', options = {}) { this.tag = tag; this.children = []; this.text = options.text || ''; this.value = options.value || ''; this.disabled = false; this.options = []; this.controls=[]; this.style={}; this.selectionStart=0; this.selectionEnd=0; }
  createEl(tag, options = {}) { const child = new Element(tag, options); child.parent=this; this.children.push(child); if (tag === 'option') { this.options.push(child); if (!this.value) this.value = child.value; } return child; }
  createDiv(options) { return this.createEl('div', options); }
  empty() { this.children = []; this.options = []; }
  addClass() {}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);}
  appendText(text) { this.text += text; }
  setText(text) { this.text = text; }
  get textContent(){return this.text;}
  focus(){}
  select(){this.selectionStart=0;this.selectionEnd=this.value.length;}
  setRangeText(text,start,end){this.value=this.value.slice(0,start)+text+this.value.slice(end);this.selectionStart=this.selectionEnd=start+text.length;}
}
class Setting {
  constructor(el) { this.el = el; }
  setName() { return this; } setDesc() { return this; }
  addText(callback) { const t = { type:'text', inputEl: {}, setValue(value) { this.value=value; return this; }, onChange(fn) { this.change=fn; return this; } }; this.el.controls.push(t); callback(t); return this; }
  addButton(callback) { const b = { type:'button', setButtonText(text) { this.text=text; return this; }, setCta() { return this; }, onClick(fn) { this.click=fn; return this; } }; this.el.controls.push(b); callback(b); return this; }
}
function fixture(saved = null, browser = undefined, clock = {}, desktopClipboard = undefined) {
  const requests = [], writes = [], opened=[];
  let lastSettingTab,lastModal,lastMenu, historyResponse={status:201,json:{id:'11111111-1111-4111-8111-111111111111',revision:0}}, restoredConversation;
  let respond = () => ({ status: 200, json: { models: [{ name: 'qwen3:8b' }] } });
  class Plugin {
    constructor() { this.app = { workspace: {getLeaf:newLeaf=>{assert.equal(newLeaf,true);return {openFile:async file=>opened.push(file.path)};}},vault:{getAbstractFileByPath:path=>path==='Serveur.md'?{path,extension:'md'}:null} }; }
    async loadData() { return saved; } async saveData(data) { writes.push(data); }
    registerView(type, factory) { const make=leaf=>{const view=factory(leaf);view.app=this.app;return view;};if(type==='superia-bridge-view')this.factory=make;else if(type==='superia-trading-view')this.tradingFactory=make;else if(type==='superia-sonic-lab')this.sonicFactory=make; }
    addRibbonIcon() {} addCommand() {} addSettingTab(tab) {lastSettingTab=tab;}
  }
  class ItemView { constructor() { this.contentEl = new Element(); } }
  class Modal { constructor(app) { lastModal=this; this.app = app; this.contentEl = new Element(); } open(){this.onOpen?.();}close(){this.onClose?.();} }
  class Menu {constructor(){this.items=[];}addItem(callback){const item={setTitle(title){this.title=title;return this;},onClick(fn){this.click=fn;return this;}};callback(item);this.items.push(item);return this;}showAtMouseEvent(){lastMenu=this;}}
  class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl=new Element(); } }
  const fakeHttp={request(url,options,callback){
    const request=new EventEmitter();let response;request.destroyed=false;
    request.setTimeout=()=>request;
    request.destroy=error=>{if(request.destroyed)return;request.destroyed=true;response?.destroy(error);if(error)request.emit('error',error);};
    request.end=body=>{
      const input={url:String(url),method:options.method,headers:options.headers,...(body===undefined?{}:{body})};requests.push(input);
      void (async()=>{
        try {
          const output=input.url.endsWith('/api/conversations') && input.method==='POST'?historyResponse:input.url.includes('/api/conversations/item?')?{status:200,json:restoredConversation}:await respond(input);
          if(request.destroyed)return;
          response=new Readable({read(){}});response.statusCode=output.status;response.headers={'content-type':output.contentType || 'application/json'};
          callback(response);
          if(output.chunks){for await(const chunk of output.chunks){if(request.destroyed)break;response.push(chunk);}}
          else{let raw;try{raw=output.text ?? JSON.stringify(output.json);}catch{raw='<html>erreur</html>';}if(raw)response.push(raw);}
          if(!request.destroyed)response.push(null);
        }catch(error){request.emit('error',error);}
      })();
    };
    return request;
  }};
  const context = { module: { exports: {} }, URL, URLSearchParams, Buffer, TextEncoder, btoa, atob, Blob, setInterval,clearInterval, setTimeout,clearTimeout, ...clock, window: browser, require: name => ['http','https'].includes(name)?fakeHttp:name==='electron'?{clipboard:desktopClipboard}:({ ItemView, Modal, Menu, Plugin, PluginSettingTab, Setting }) };
  vm.runInNewContext(source, context, { filename: 'superia-bridge/main.js' });
  const plugin = new context.module.exports();
  return { plugin, requests, writes, opened, get modal(){return lastModal;},get menu(){return lastMenu;},get settingTab(){return lastSettingTab;}, setHistoryResponse(value){historyResponse=value;}, setRestoredConversation(value){restoredConversation=value;}, setRespond(fn) { respond = fn; } };
}

test('panneau Obsidian natif : modèle, chat local, sources et brouillon dans Inbox', async () => {
  const f = fixture(); await f.plugin.onload();
  const view = f.plugin.factory({}); await view.onOpen();
  assert.equal(f.requests[0].url, 'http://192.168.2.132:8765/ia/api/chat/models');
  assert.equal(view.sendButton.disabled, false);
  assert.equal(view.model.value, 'qwen3:8b');
  f.setRespond(input => input.url.includes('/api/chat?') ? { status: 200, json: { message: 'Réponse avec une source.', sources: ['Serveur.md'] } } : { status: 201, json: { path: 'Inbox/Note.md' } });
  view.prompt.value = 'Retrouve mes notes sur le serveur'; await view.sendMessage();
  const body = JSON.parse(f.requests.find(r => r.url.includes('/api/chat?')).body);
  assert.equal(body.provider, 'ollama'); assert.equal(body.vaultContext, true);
  assert.equal(body.memoryContext, true); assert.equal(body.model, 'qwen3:8b');
  assert.equal(view.messages[1].content, 'Réponse avec une source.');
  assert.match(view.status.text, /1 source/);
  await view.saveDraft();
  f.modal.contentEl.controls.find(control=>control.type==='text').change('Résumé du serveur');
  await f.modal.contentEl.controls.find(control=>control.type==='button').click();
  const draftRequest = f.requests.find(r => r.url.endsWith('/api/vault/draft'));
  assert.equal(draftRequest.url, 'http://192.168.2.132:8765/ia/api/vault/draft');
  assert.deepEqual(JSON.parse(draftRequest.body).sources, ['Serveur.md']);
  assert.equal(JSON.parse(draftRequest.body).title,'Résumé du serveur');
  assert.match(view.status.text, /Inbox\/Note.md/);
  const walk=element=>[element,...element.children.flatMap(walk)];
  assert.ok(walk(view.contentEl).every(element=>element.tag!=='iframe'),'Le chat Mother reste natif');
});

test('migration du port obsolète et message visible en cas de refus HTTP', async () => {
  const f = fixture({ endpoint: 'http://192.168.2.132:3333' });
  f.setRespond(() => ({ status: 401, get json() { throw new Error('HTML'); } }));
  await f.plugin.onload();assert.equal(f.plugin.settings.endpoint, 'http://192.168.2.132:8765/ia/');
  const view = f.plugin.factory({}); await view.onOpen();
  assert.match(view.status.text, /HTTP 401/); assert.equal(view.sendButton.disabled, false);
  view.prompt.value='Première question';await view.sendMessage();assert.equal(view.pendingTurn,'Première question');
  assert.deepEqual(f.writes, []);
});

test('accès direct : aucun ancien identifiant transmis ou enregistré', async () => {
  const f = fixture({ endpoint: 'http://127.0.0.1:3210/', authorization:'Basic ancien-secret' }); await f.plugin.onload();
  await f.plugin.api('api/memory');
  assert.ok(f.requests.some(request=>request.url==='http://127.0.0.1:3210/api/memory'));
  assert.ok(f.requests.every(request=>request.headers.Authorization===undefined));
  await f.plugin.preferenceSave;assert.ok(f.writes.every(settings=>settings.authorization===undefined));
  f.plugin.onunload(); assert.equal(f.plugin.authorization, undefined);
});

test('serveur indisponible ou erreur HTML : diagnostic lisible et message conservé', async () => {
  const f = fixture(); await f.plugin.onload();
  const view = f.plugin.factory({}); await view.onOpen();
  f.setRespond(() => { throw new Error('network'); });
  view.prompt.value = 'Question à conserver'; await view.sendMessage();
  assert.match(view.status.text, /injoignable/);
  assert.equal(view.prompt.value, 'Question à conserver'); assert.equal(view.messages.length, 0);
  f.setRespond(() => ({ status: 502, get json() { throw new Error('HTML'); } }));
  await assert.rejects(f.plugin.api('api/chat/models'), /HTTP 502/);
});

test('une URL contenant des identifiants n’est pas utilisée', async () => {
  const f = fixture({ endpoint: 'http://user:password@192.168.2.132:8765/ia/' });
  await f.plugin.onload(); await f.plugin.api('api/chat/models');
  assert.equal(f.requests[0].url, 'http://192.168.2.132:8765/ia/api/chat/models');
});

test('installation du panneau : refus des modifications inconnues et idempotence', async () => {
  const { mkdtemp, mkdir, writeFile, rm, cp } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { installBridge } = await import('../scripts/installer-panneau-obsidian.mjs');
  const root = await mkdtemp(join(tmpdir(), 'obsidian-installer-'));
  const target = join(root, 'vault', '.obsidian', 'plugins', 'superia-bridge');
  try {
    await mkdir(target, { recursive: true });
    for (const name of ['main.js', 'styles.css', 'manifest.json']) {
      await cp(new URL('../integrations/obsidian/superia-bridge/' + name, import.meta.url), join(target, name));
    }
    assert.equal((await installBridge(join(root, 'vault'), join(root, 'backups'))).changed, false);
    await writeFile(join(target, 'main.js'), '// modification utilisateur');
    await assert.rejects(installBridge(join(root, 'vault'), join(root, 'backups')), /Conflit/);
    assert.equal(await readFile(join(target, 'main.js'), 'utf8'), '// modification utilisateur');
  } finally { await rm(root, { recursive: true, force: true }); }
});

function speechFixture(voices) {
  const spoken = [], listeners = new Map(); let cancelled = 0;
  class Utterance { constructor(text) { this.text = text; } }
  const browser = { SpeechSynthesisUtterance: Utterance, speechSynthesis: {
    getVoices: () => voices, speak: text => spoken.push(text), cancel: () => { cancelled++; },
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name),
  } };
  return { browser, spoken, listeners, get cancelled() { return cancelled; } };
}

test('voix : seules les voix françaises locales peuvent lire une réponse, puis Silence arrête', async () => {
  const local = {name:'Français installé', lang:'fr-FR', localService:true};
  const speech = speechFixture([ {name:'Voix cloud',lang:'fr-FR',localService:false}, {name:'English',lang:'en-US',localService:true}, local ]);
  const f = fixture({voiceEngine:'device'}, speech.browser); await f.plugin.onload();
  const view = f.plugin.factory({}); await view.onOpen();
  assert.equal(view.localVoices.length, 1);
  assert.equal(view.autoVoice.checked, false);
  assert.equal(speech.spoken.length, 0);
  view.speak('Bonjour équipage. ```token exemple``` https://exemple.test/secret');
  assert.equal(speech.spoken.length, 1);
  assert.equal(speech.spoken[0].voice, local);
  assert.equal(speech.spoken[0].rate, 0.9);
  assert.equal(speech.spoken[0].pitch, 0.65);
  assert.doesNotMatch(speech.spoken[0].text, /token|https:/);
  assert.equal(view.stopButton.disabled, false);
  view.stopVoice();
  assert.equal(speech.cancelled, 1);
  assert.equal(view.stopButton.disabled, true);
  view.onClose();
  assert.equal(speech.listeners.size, 0);
});

test('voix distante seule ou API absente : pas de substitution distante et chat utilisable', async () => {
  const speech = speechFixture([{name:'Français cloud',lang:'fr-FR',localService:false}]);
  const f = fixture({voiceEngine:'device'}, speech.browser); await f.plugin.onload();
  const view = f.plugin.factory({}); await view.onOpen();
  assert.equal(view.autoVoice.disabled, true);
  assert.equal(view.readButton.disabled, true);
  assert.match(view.voiceState.text, /Aucune voix/);
  view.speak('Note privée');
  assert.equal(speech.spoken.length, 0);
  assert.equal(view.sendButton.disabled, false);
});

test('lecture automatique opt-in et arrêt de la voix à la fermeture du panneau', async () => {
  const speech = speechFixture([{name:'Français installé',lang:'fr-FR',localService:true}]);
  const f = fixture({voiceEngine:'device'}, speech.browser); await f.plugin.onload();
  const view = f.plugin.factory({}); await view.onOpen();
  f.setRespond(() => ({status:200,json:{message:'Transmission reçue.',sources:[]}}));
  view.prompt.value = 'Bonjour'; await view.sendMessage();
  assert.equal(speech.spoken.length, 0);
  view.autoVoice.checked = true;
  view.prompt.value = 'Lis la prochaine réponse'; await view.sendMessage();
  assert.equal(speech.spoken.length, 1);
  assert.equal(speech.spoken[0].text, 'Transmission reçue.');
  view.onClose();
  assert.equal(speech.cancelled, 1);
  assert.equal(speech.listeners.size, 0);
});

test('réglages dans une fenêtre par catégories et paramètres conservés sans identifiants', async () => {
  const f = fixture({model:'qwen3:8b',useNotes:false}); await f.plugin.onload();
  const view=f.plugin.factory({}); await view.onOpen();
  assert.equal(view.preferences.opened,false);
  view.settingsToggle.onclick();assert.equal(view.preferences.opened,true);
  view.preferences.select('voice');assert.equal(view.preferences.sections.voice.hidden,false);assert.equal(view.preferences.sections.conversation.hidden,true);
  view.preferences.close();assert.equal(view.preferences.opened,false);
  view.settingsToggle.onclick();assert.equal(view.preferences.selected,'voice');
  assert.equal(view.context.checked,false);
  view.context.checked=true; view.context.onchange();
  await f.plugin.preferenceSave;
  assert.equal(f.writes.at(-1).useNotes,true);
  assert.equal(f.writes.at(-1).authorization,undefined);
});

test('Piper serveur : requête via le cockpit, lecture sur le client et arrêt', async () => {
  const players=[];
  const browser={Audio: class {constructor(url){this.url=url;players.push(this);}async play(){this.played=true;}pause(){this.paused=true;}}};
  const f=fixture(null,browser); await f.plugin.onload();
  const view=f.plugin.factory({}); await view.onOpen();
  const wav=Buffer.alloc(48); wav.write('RIFF'); wav.write('WAVE',8);
  f.setRespond(input=>input.url.endsWith('/api/speech/status')?{status:200,json:{available:true}}:{status:200,json:{audio:wav.toString('base64'),mimeType:'audio/wav',engine:'piper'}});
  await view.loadServerVoice();
  assert.equal(view.voiceAvailable(),true);
  await view.speak('Bonjour équipage');
  assert.equal(players.length,1); assert.equal(players[0].played,true);
  const request=f.requests.find(r=>r.url.endsWith('/api/speech'));
  assert.equal(JSON.parse(request.body).text,'Bonjour équipage');
  assert.equal(JSON.parse(request.body).rate,.9);
  assert.equal(view.stopButton.disabled,false);
  view.stopVoice(); assert.equal(players[0].paused,true); assert.equal(view.audioUrl,null);
});

test('Silence pendant la préparation Piper empêche une lecture tardive', async () => {
  let resolveSpeech; let played=0;
  const f=fixture(null,{Audio:class{async play(){played++;}pause(){}}}); await f.plugin.onload();
  const view=f.plugin.factory({}); await view.onOpen();
  f.setRespond(()=>new Promise(resolve=>{resolveSpeech=resolve;}));
  view.serverVoiceAvailable=true;
  const pending=view.speak('Bonjour');
  view.stopVoice();
  const wav=Buffer.alloc(48);wav.write('RIFF');wav.write('WAVE',8);
  resolveSpeech({status:200,json:{audio:wav.toString('base64'),mimeType:'audio/wav'}});
  await pending; assert.equal(played,0);assert.equal(view.stopButton.disabled,true);
});

test('reprise d’une conversation : modèle, sources et ouverture de notes existantes uniquement', async () => {
  const f=fixture(); await f.plugin.onload();
  const view=f.plugin.factory({}); await view.onOpen();
  f.setRestoredConversation({id:'11111111-1111-4111-8111-111111111111',revision:2,model:'qwen3:8b',title:'Serveur',messages:[{role:'user',content:'Où en est le serveur ?'},{role:'assistant',content:'Vérifier la sauvegarde.',sources:['Serveur.md','../secret.md','https://exemple.test/file.md']}]});
  await view.restoreConversation('11111111-1111-4111-8111-111111111111');
  assert.equal(view.conversationRevision,2);assert.equal(view.messages.length,2);
  assert.equal(view.sources.length,1);assert.equal(view.sources[0],'Serveur.md');
  await view.openSource('Serveur.md'); assert.deepEqual(f.opened,['Serveur.md']);
  await view.openSource('../secret.md');await view.openSource('https://exemple.test/file.md');
  assert.equal(f.opened.length,1);
  await view.openSource('Absente.md');assert.match(view.status.text,/absente/);
  assert.equal(f.opened.length,1);
  await view.newConversation();assert.equal(view.messages.length,0);assert.equal(view.conversationId,'');
  assert.equal(f.writes.at(-1).lastConversationId,'');
  assert.equal(f.requests.some(request=>request.url.endsWith('/delete')),false);
});

test('serveur ancien sans historique : le chat continue et annonce l’absence de sauvegarde', async () => {
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  f.setHistoryResponse({status:404,json:{error:'Route inconnue'}});
  f.setRespond(()=>({status:200,json:{message:'Réponse sans historique.',sources:[]}}));
  view.prompt.value='Bonjour';await view.sendMessage();
  assert.equal(view.messages[1].content,'Réponse sans historique.');
  assert.match(view.status.text,/historique non disponible/);
  const request=f.requests.find(request=>request.url.includes('/api/chat?'));
  assert.equal(JSON.parse(request.body).conversationId,undefined);
});

test('suppression d’historique : confirmation explicite avant l’appel au serveur', async () => {
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  const conversation={id:'11111111-1111-4111-8111-111111111111',revision:1,title:'Serveur',updated:new Date().toISOString(),messageCount:2,model:'qwen3:8b'};
  let deleted=0;
  f.setRespond(input=>{
    if(input.url.endsWith('/api/conversations/delete')){deleted++;return {status:200,json:{ok:true}};}
    return {status:200,json:{conversations:deleted?[]:[conversation]}};
  });
  view.historyButton.onclick();await new Promise(setImmediate);
  const item=f.modal.contentEl.children.find(element=>element.tag==='div');
  const remove=item.children.find(element=>element.text==='Supprimer');
  await remove.onclick();assert.equal(deleted,0);assert.equal(remove.text,'Confirmer la suppression');
  await remove.onclick();assert.equal(deleted,1);
});

test('entrée sans code : aucun formulaire de connexion ni accès au stockage de secrets',async()=>{
  const f=fixture();await f.plugin.onload();
  f.plugin.app.secretStorage={getSecret(){throw new Error('Lecture de secret interdite');},setSecret(){throw new Error('Écriture de secret interdite');}};
  assert.equal(f.plugin.restoreConnection,undefined);
  const view=f.plugin.factory({});await view.onOpen();
  const texts=[];const walk=root=>{texts.push(root.text);for(const child of root.children)walk(child);};walk(view.contentEl);walk(view.preferences.contentEl);
  assert.ok(!texts.includes('Se connecter'));assert.ok(!texts.includes('Oublier la connexion'));
  assert.ok(!texts.includes('Reconnecter'));assert.ok(!texts.includes('Connexion directe au serveur SuperIA.'));assert.ok(texts.includes('Actualiser les modèles'));
  assert.ok(f.requests.every(request=>request.headers?.Authorization===undefined));
  assert.equal(f.plugin.setConnection,undefined);assert.equal(f.plugin.canRememberConnection,undefined);
});

test('trading natif : vue redimensionnable, données bornées et journaux filtrés en lecture seule', async()=>{
  const f=fixture();await f.plugin.onload();
  f.setRespond(input=>input.url.includes('/trading/logs')?{status:200,json:{data:{messages:['INFO moteur prêt','ERROR exemple']}}}:{status:200,json:{readOnly:true,dryRun:true,observedAt:new Date().toISOString(),data:{state:'running',positions:[],daily:[]}}});
  const view=f.plugin.tradingFactory({});view.tab='overview';await view.onOpen();
  assert.equal(view.getViewType(),'superia-trading-view');assert.match(view.status.text,/DRY-RUN/);
  view.tab='logs';await view.refresh();view.logSearch.value='exemple';view.logSearch.oninput();assert.equal(view.logOutput.text,'ERROR exemple');
  assert.ok(f.requests.filter(request=>request.url.includes('/trading/')).every(request=>request.method==='GET'));
  f.setRespond(input=>input.url.includes('/trading/view?')?{status:404,json:{error:'Route absente'}}:{status:200,json:{data:{online:true,dry_run:true,engine_status:'running'}}});
  view.tab='overview';await view.refresh();assert.match(view.status.text,/Service ancien/);
  view.onClose();assert.equal(view.closed,true);f.plugin.onunload();
});

test('adresse enregistrée : actualisation immédiate du panneau sans bouton de reconnexion',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  f.settingTab.display();
  f.settingTab.containerEl.controls.find(control=>control.type==='text').change('http://pop-os.local:8765/ia/');
  await f.settingTab.containerEl.controls.find(control=>control.type==='button').click();
  assert.equal(f.plugin.settings.endpoint,'http://pop-os.local:8765/ia/');
  assert.ok(f.requests.some(request=>request.url==='http://pop-os.local:8765/ia/api/chat/models'));
  const previous=f.requests.length;await view.refreshModelsButton.onclick();await new Promise(setImmediate);
  assert.ok(f.requests.length>previous);assert.equal(view.refreshModelsButton.disabled,false);
  view.busy=true;await assert.rejects(f.plugin.applyEndpoint('http://192.168.2.132:8765/ia/'),/fin de la réponse/);view.busy=false;
  f.plugin.saveData=async()=>{throw new Error('Échec de sauvegarde');};
  await assert.rejects(f.plugin.applyEndpoint('http://192.168.2.132:8765/ia/'),/sauvegarde/);
  assert.equal(f.plugin.settings.endpoint,'http://pop-os.local:8765/ia/');
});

test('réponse progressive : activité de réflexion visible avant la réponse, sans affichage du raisonnement brut',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  view.thinking.checked=true;view.thinking.onchange();
  let release;const waiting=new Promise(resolve=>{release=resolve;});
  f.setRespond(input=>input.url.includes('/api/chat?')?{status:200,contentType:'text/event-stream',chunks:(async function*(){
    yield 'data: {"type":"thinking","message":"activité"}\n\n';await waiting;
    const text='data: {"type":"delta","text":"Bonjour été"}\r\n\r\ndata: {"type":"conversation","conversation":{"id":"11111111-1111-4111-8111-111111111111","revision":1}}\n\ndata: {"type":"done"}\n\n';
    for(const byte of Buffer.from(text))yield Buffer.from([byte]);
  })()}:{status:200,json:{models:[{name:'qwen3:8b'}]}});
  view.prompt.value='Bonjour';const pending=view.sendMessage();await new Promise(setImmediate);
  try{assert.equal(view.busy,true);assert.match(view.signal.text,/RÉFLEXION/);assert.match(view.status.text,/réfléchit/);
  assert.equal(view.messages.filter(message=>message.role==='assistant').length,0);}
  finally{release();await pending;}
  assert.equal(view.messages[1].content,'Bonjour été');assert.equal(view.conversationRevision,1);assert.equal(view.busy,false);
  const body=JSON.parse(f.requests.find(request=>request.url.includes('/api/chat?')).body);assert.equal(body.think,true);assert.equal(body.maxTokens,4096);
  assert.equal(f.writes.at(-1).thinking,true);
});

test('flux interrompu : réponse non validée et question conservée pour réessayer',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  f.setRespond(input=>input.url.includes('/api/chat?')?{status:200,contentType:'text/event-stream',chunks:['data: {"type":"delta","text":"Début de réponse"}\n\n']}:{status:200,json:{}});
  view.prompt.value='Question conservée';await view.sendMessage();
  assert.match(view.status.text,/interrompu/);assert.equal(view.prompt.value,'Question conservée');assert.equal(view.messages.length,0);
  assert.equal(view.busy,false);assert.equal(view.sendButton.disabled,false);assert.equal(view.saveButton.disabled,true);
});

test('fermeture du panneau : lecteur de flux et compteur arrêtés sans ajout tardif de réponse',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  let release;const waiting=new Promise(resolve=>{release=resolve;});
  f.setRespond(()=>({status:200,contentType:'text/event-stream',chunks:(async function*(){yield 'data: {"type":"thinking"}\n\n';await waiting;yield 'data: {"type":"done"}\n\n';})()}));
  view.prompt.value='Bonjour';const pending=view.sendMessage();await new Promise(setImmediate);
  const request=view.chatRequest;view.onClose();release();await pending;
  assert.equal(request.destroyed,true);assert.equal(view.messages.filter(message=>message.role==='assistant').length,0);
});

test('onde Piper : PCM WAV réel, lecture synchronisée et libération à l’arrêt',async()=>{
  let next=0,cancelled=[],frame;
  const browser={requestAnimationFrame:callback=>{frame=callback;return ++next;},cancelAnimationFrame:id=>cancelled.push(id),matchMedia:()=>({matches:false})};
  const f=fixture(null,browser);await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  const bytes=new Uint8Array(48),dv=new DataView(bytes.buffer);
  const text=(offset,value)=>[...value].forEach((c,i)=>bytes[offset+i]=c.charCodeAt(0));
  text(0,'RIFF');dv.setUint32(4,40,true);text(8,'WAVE');text(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,22050,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);text(36,'data');dv.setUint32(40,4,true);dv.setInt16(44,16384,true);dv.setInt16(46,-16384,true);
  const pcm=view.readVoicePcm(bytes);assert.equal(pcm.frames,2);assert.equal(pcm.rate,22050);
  assert.equal(view.readVoicePcm(bytes.slice(0,45)),null);
  const points=[];view.waveCanvas.width=240;view.waveCanvas.height=240;
  view.waveCanvas.getContext=()=>({clearRect(){},beginPath(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},stroke(){}});
  view.voicePcm=pcm;view.audio={currentTime:0,paused:false,pause(){this.paused=true;}};
  view.startVoiceWave();assert.match(view.waveState.text,/ONDE AUDIO/);frame(100);
  assert.ok(points.some(([x,y])=>Math.abs(x-120)<1e-8 && Math.abs(y-(120-240*.32-0.5*240*.13))<1e-8),'le signal PCM déplace réellement le rayon');
  assert.ok(points.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=240&&y>=0&&y<=240));
  const last=points.slice(-161);assert.ok(Math.hypot(last[0][0]-last[160][0],last[0][1]-last[160][1])<1e-8,'anneau fermé');
  view.stopVoice();assert.equal(view.voicePcm,null);assert.equal(view.waveState.text,'EN VEILLE');assert.equal(view.waveFrame,undefined);assert.ok(cancelled.length>0);
  view.onClose();
});

test('onde vocale : mouvement réduit respecté et format WAV non pris en charge ignoré',async()=>{
  let scheduled=0;
  const f=fixture(null,{matchMedia:()=>({matches:true}),requestAnimationFrame:()=>{scheduled++;}});await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  view.audio={pause(){}};view.voicePcm={};view.startVoiceWave();
  assert.equal(scheduled,0);assert.match(view.waveState.text,/ANIMATION RÉDUITE/);
  assert.equal(view.readVoicePcm(new Uint8Array(44)),null);view.onClose();
});

test('connexion automatique : serveur démarré après Obsidian, modèle et historique repris sans clic',async()=>{
  const jobs=new Set(),cleared=[];
  const clock={setTimeout(fn,delay){const job={fn,delay,unref(){}};jobs.add(job);return job;},clearTimeout(job){jobs.delete(job);cleared.push(job);}};
  const id='11111111-1111-4111-8111-111111111111';
  const f=fixture({model:'qwen3:8b',lastConversationId:id},undefined,clock);
  f.setRespond(()=>{throw new Error('ECONNREFUSED');});await f.plugin.onload();
  const view=f.plugin.factory({});await view.onOpen();
  assert.equal(view.connected,false);assert.equal(view.sendButton.disabled,false);assert.match(view.status.text,/nouvel essai dans 2 s/);
  const retry=[...jobs].find(job=>job.delay===2000);assert.ok(retry);
  f.setRespond(()=>({status:200,json:{models:[{name:'qwen3:8b'}]}}));
  f.setRestoredConversation({id,revision:2,title:'Reprise',model:'qwen3:8b',messages:[{role:'assistant',content:'Conversation préservée.'}]});
  jobs.delete(retry);retry.fn();await new Promise(setImmediate);await new Promise(setImmediate);
  assert.equal(view.connected,true);assert.equal(view.sendButton.disabled,false);assert.equal(view.model.value,'qwen3:8b');
  assert.equal(view.conversationRevision,2);assert.equal(view.messages[0].content,'Conversation préservée.');
  assert.equal(jobs.size,0);view.onClose();
});

test('réseau revenu : relance automatique, délais bornés et arrêt des relances à la fermeture',async()=>{
  const jobs=new Set(),listeners=new Map();
  const clock={setTimeout(fn,delay){const job={fn,delay,unref(){}};jobs.add(job);return job;},clearTimeout(job){jobs.delete(job);}};
  const browser={addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name){listeners.delete(name);}};
  const f=fixture(null,browser,clock);await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  f.setRespond(()=>{throw new Error('hors ligne');});await view.loadModels(true);
  assert.equal([...jobs][0].delay,2000);
  for(let i=0;i<6;i++){const job=[...jobs][0];jobs.delete(job);job.fn();await new Promise(setImmediate);}
  assert.equal([...jobs][0].delay,30000);assert.equal(view.connectionAttempts,7);
  f.setRespond(()=>({status:200,json:{models:[{name:'qwen3:8b'}]}}));listeners.get('online')();await new Promise(setImmediate);
  assert.equal(view.connected,true);assert.equal(jobs.size,0);assert.equal(view.connectionAttempts,0);
  f.setRespond(()=>{throw new Error('hors ligne');});await view.loadModels(true);assert.equal(jobs.size,1);
  view.onClose();assert.equal(jobs.size,0);f.plugin.onunload();assert.equal(listeners.size,0);
});

test('volume mémorisé et profil de voix de bord : lecture Piper ajustée sur cet appareil',async()=>{
  const players=[];
  const f=fixture({voiceVolume:35},{Audio:class{constructor(){players.push(this);}async play(){}pause(){this.paused=true;}}});
  await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  assert.equal(view.volumeInput.value,'35');assert.equal(view.volumeValue.text,'35 %');
  const bytes=new Uint8Array(44);bytes.set([82,73,70,70]);
  f.setRespond(input=>input.url.endsWith('/api/speech/status')?{status:200,json:{available:true}}:{status:200,json:{mimeType:'audio/wav',audio:btoa(String.fromCharCode(...bytes))}});
  await view.loadServerVoice();
  await view.speak('Bonjour équipage.');assert.equal(players[0].volume,.35);assert.equal(players[0].playbackRate,.92);assert.equal(players[0].preservesPitch,false);
  view.volumeInput.value='12';view.volumeInput.oninput();view.volumeInput.onchange();await f.plugin.preferenceSave;
  assert.equal(players[0].volume,.12);assert.equal(f.writes.at(-1).voiceVolume,12);
  view.voiceTone.value='natural';view.voiceTone.onchange();await view.speak('Voix naturelle.');
  assert.equal(players[1].playbackRate,1);assert.equal(players[1].preservesPitch,true);assert.equal(players[1].volume,.12);
  view.onClose();
});

test('réglages au clavier : onglets isolés, adresse conservée et fermeture avec le panneau',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  view.settingsToggle.onclick();const tabs=view.preferences.tabs;
  tabs[0].button.onkeydown({key:'End',preventDefault(){}});
  assert.equal(view.preferences.selected,'server');assert.equal(view.preferences.sections.server.hidden,false);assert.equal(view.preferences.sections.voice.hidden,true);
  view.serverAddress.value='http://pop-os.local:8765/ia/';await view.serverSave.onclick();
  assert.equal(f.writes.at(-1).endpoint,'http://pop-os.local:8765/ia/');
  tabs[2].button.onkeydown({key:'ArrowRight',preventDefault(){}});assert.equal(view.preferences.selected,'conversation');
  view.onClose();assert.equal(view.preferences.opened,false);
});

test('coupure pendant une question : reprise du serveur sans répéter un envoi et texte conservé',async()=>{
  const jobs=new Set();const clock={setTimeout(fn,delay){const job={fn,delay,unref(){}};jobs.add(job);return job;},clearTimeout(job){jobs.delete(job);}};
  const f=fixture(null,undefined,clock);await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  let submissions=0;
  f.setRespond(input=>{if(input.url.includes('/api/chat?')){submissions++;throw new Error('ECONNRESET');}return {status:200,json:{models:[{name:'qwen3:8b'}]}};});
  view.prompt.value='Une question à conserver';await view.sendMessage();
  assert.equal(view.prompt.value,'Une question à conserver');assert.equal(view.sendButton.disabled,false);assert.equal(view.messages.length,0);
  const retry=[...jobs].find(job=>job.delay===2000);assert.ok(retry);jobs.delete(retry);retry.fn();await new Promise(setImmediate);
  assert.equal(view.connected,true);assert.equal(view.sendButton.disabled,false);assert.equal(submissions,1);
  assert.equal(view.prompt.value,'Une question à conserver');view.onClose();
});

test('copie : texte de la réponse progressive et finale, sans sources ni en-tête',async()=>{
  const copied=[];const f=fixture(null,{navigator:{clipboard:{async writeText(text){copied.push(text);}}}});
  await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  const reply=view.addMessage('assistant','Début',['Serveur.md']);
  reply.content.oncontextmenu({preventDefault(){},stopPropagation(){}});await f.menu.items[0].click();
  reply.content.setText('Réponse finale\navec une seconde ligne.');reply.content.oncontextmenu({preventDefault(){},stopPropagation(){}});await f.menu.items[0].click();
  const buttons=[];const walk=node=>{if(node.tag==='button')buttons.push(node.text);for(const child of node.children)walk(child);};walk(view.contentEl);
  assert.equal(buttons.includes('Copier'),false);assert.equal(buttons.includes('Coller'),false);
  assert.deepEqual(copied,['Début','Réponse finale\navec une seconde ligne.']);assert.equal(view.status.text,'Texte copié.');view.onClose();
});

test('collage explicite : remplace la sélection, conserve les lignes et n’envoie rien au serveur',async()=>{
  let reads=0;const f=fixture(null,{navigator:{clipboard:{async readText(){reads++;return 'texte\nsur deux lignes';}}}});
  await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();assert.equal(reads,0);
  view.prompt.value='Avant ANCIEN après';view.prompt.selectionStart=6;view.prompt.selectionEnd=12;const before=f.requests.length;
  view.prompt.oncontextmenu({preventDefault(){},stopPropagation(){}});await f.menu.items.find(item=>item.title==='Coller').click();assert.equal(view.prompt.value,'Avant texte\nsur deux lignes après');
  assert.equal(view.prompt.selectionStart,27);assert.equal(reads,1);assert.equal(f.requests.length,before);assert.equal(view.pasting,false);view.onClose();
});

test('raccourcis de texte : Ctrl et Cmd restent natifs, sans interception ni envoi',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  let stops=0;for(const key of ['a','c','v','x','z','y'])for(const modifier of ['ctrlKey','metaKey']){
    view.prompt.onkeydown({key,[modifier]:true,stopPropagation(){stops++;},preventDefault(){throw Error('Action native bloquée');}});
  }
  assert.equal(stops,12);assert.equal(view.messages.length,0);
  view.prompt.onkeydown({key:'Enter',shiftKey:true,preventDefault(){throw Error('Nouvelle ligne bloquée');}});
  view.prompt.onkeydown({key:'Enter',isComposing:true,preventDefault(){throw Error('Saisie composée bloquée');}});view.onClose();
});

test('menu contextuel : couper/copier/coller/sélectionner et secours Electron si le navigateur refuse',async()=>{
  let clipboard='Texte du bureau';const desktop={readText(){return clipboard;},writeText(text){clipboard=text;}};
  const browser={navigator:{clipboard:{async readText(){throw Error('refusé');},async writeText(){throw Error('refusé');}}}};
  const f=fixture(null,browser,{},desktop);await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  view.prompt.value='ABC';view.prompt.select();view.prompt.oncontextmenu({preventDefault(){},stopPropagation(){}});
  assert.deepEqual(f.menu.items.map(item=>item.title),['Copier','Couper','Coller','Tout sélectionner']);
  await f.menu.items[1].click();assert.equal(clipboard,'ABC');assert.equal(view.prompt.value,'');
  clipboard='Texte collé';await f.menu.items[2].click();assert.equal(view.prompt.value,'Texte collé');
  f.menu.items[3].click();assert.equal(view.prompt.selectionEnd,11);view.onClose();
});

test('presse-papiers indisponible : texte intact, erreur affichée et collage déverrouillé',async()=>{
  const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();view.prompt.value='À préserver';
  view.prompt.oncontextmenu({preventDefault(){},stopPropagation(){}});await f.menu.items.find(item=>item.title==='Coller').click();assert.equal(view.prompt.value,'À préserver');assert.match(view.status.text,/Presse-papiers inaccessible/);assert.equal(view.pasting,false);view.onClose();
});

test('démarrage : une seule connexion pour deux fenêtres et première question mise en file puis envoyée une fois',async()=>{
  const f=fixture({model:'qwen3.5:9b'});let release;const waiting=new Promise(resolve=>{release=resolve;});
  f.setRespond(async input=>{
    if(input.url.endsWith('/api/chat/models')){await waiting;return {status:200,json:{models:[{name:'qwen3:8b'},{name:'qwen3.5:9b'}]}};}
    if(input.url.includes('/api/chat?'))return {status:200,json:{message:'Bonjour équipage.',sources:[]}};
    return {status:200,json:{available:false}};
  });
  await f.plugin.onload();const first=f.plugin.factory({}),second=f.plugin.factory({});
  const opening=[first.onOpen(),second.onOpen()];first.prompt.value='Bonjour';await first.sendMessage();
  assert.equal(first.pendingTurn,'Bonjour');assert.equal(first.prompt.readOnly,true);assert.equal(first.messages.length,0);
  assert.equal(f.requests.filter(request=>request.url.endsWith('/api/chat/models')).length,1);
  release();await Promise.all(opening);await first.readyTask;
  assert.equal(first.model.value,'qwen3.5:9b');assert.equal(second.model.value,'qwen3.5:9b');
  assert.equal(first.pendingTurn,null);assert.equal(first.prompt.readOnly,false);assert.equal(first.messages.at(-1).content,'Bonjour équipage.');
  assert.equal(f.requests.filter(request=>request.url.includes('/api/chat?')).length,1);f.plugin.onunload();
});

test('serveur tardif : la première question est envoyée après une relance automatique sans saisie supplémentaire',async()=>{
  const jobs=new Set(),clock={setTimeout(fn,delay){const job={fn,delay,unref(){}};jobs.add(job);return job;},clearTimeout(job){jobs.delete(job);}};
  const f=fixture({model:'qwen3:8b'},undefined,clock);let online=false;
  f.setRespond(input=>{
    if(!online)throw Error('ECONNREFUSED');
    return input.url.endsWith('/api/chat/models')?{status:200,json:{models:[{name:'qwen3:8b'}]}}:input.url.includes('/api/chat?')?{status:200,json:{message:'42',sources:[]}}:{status:200,json:{available:false}};
  });
  await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  view.prompt.value='17 + 25 ?';await view.sendMessage();await new Promise(setImmediate);
  assert.equal(view.pendingTurn,'17 + 25 ?');assert.equal(view.messages.length,0);
  online=true;const retry=[...jobs].find(job=>job.delay!==8000);assert.ok(retry);jobs.delete(retry);retry.fn();
  await new Promise(setImmediate);await view.readyTask;
  assert.equal(view.messages.at(-1).content,'42');assert.equal(view.pendingTurn,null);assert.equal(jobs.size,0);f.plugin.onunload();
});

test('modèle manquant ou interdit : bascule autorisée mémorisée et restaurée au redémarrage du plugin',async()=>{
  const modelList=[{name:'embeddinggemma:latest'},{name:'interdit:9b',allowed:false},{name:'qwen3:8b'}];
  const f=fixture({model:'interdit:9b',endpoint:'http://192.168.2.132:8765',authorization:'ancien secret'});
  f.setRespond(()=>({status:200,json:{models:modelList}}));await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  assert.equal(view.model.value,'qwen3:8b');assert.equal(view.model.options.length,1);assert.match(view.status.text,/indisponible/);
  await f.plugin.preferenceSave;const saved=f.writes.at(-1);assert.equal(saved.model,'qwen3:8b');assert.equal(saved.endpoint,'http://192.168.2.132:8765/ia/');assert.equal(saved.authorization,undefined);
  f.plugin.onunload();const next=fixture(saved);await next.plugin.onload();const reopened=next.plugin.factory({});await reopened.onOpen();
  assert.equal(reopened.connected,true);assert.equal(reopened.model.value,'qwen3:8b');
  next.setRespond(input=>input.url.includes('/api/chat?')?{status:200,json:{message:'Prêt sans reconnexion.',sources:[]}}:{status:200,json:{available:false}});
  reopened.prompt.value='Bonjour';await reopened.sendMessage();assert.equal(reopened.messages.at(-1).content,'Prêt sans reconnexion.');next.plugin.onunload();
});

test('annulation : Échap conserve le texte et empêche un envoi différé après le retour du serveur',async()=>{
  const f=fixture();let release;const wait=new Promise(resolve=>{release=resolve;});
  f.setRespond(async()=>{await wait;return {status:200,json:{models:[{name:'qwen3:8b'}]}};});
  await f.plugin.onload();const view=f.plugin.factory({});const opening=view.onOpen();
  view.prompt.value='Ne pas envoyer après annulation';await view.sendMessage();view.prompt.onkeydown({key:'Escape',preventDefault(){}});
  assert.equal(view.pendingTurn,null);assert.equal(view.prompt.readOnly,false);release();await opening;assert.equal(view.messages.length,0);
  assert.equal(view.prompt.value,'Ne pas envoyer après annulation');assert.equal(f.requests.filter(request=>request.url.includes('/api/chat?')).length,0);f.plugin.onunload();
});

test('fermer puis rouvrir la même vue pendant la connexion : aucun verrou ni résultat tardif',async()=>{
  const f=fixture();let release;const waiting=new Promise(resolve=>{release=resolve;});let calls=0;
  f.setRespond(async input=>{
    if(input.url.endsWith('/api/chat/models')){calls++;if(calls===1)await waiting;return {status:200,json:{models:[{name:'qwen3:8b'}]}};}
    return {status:200,json:{available:false}};
  });
  await f.plugin.onload();const view=f.plugin.factory({});const opening=view.onOpen();view.prompt.value='Annuler à la fermeture';await view.sendMessage();view.onClose();
  const reopening=view.onOpen();release();await opening;await reopening;
  assert.equal(view.connected,true);assert.equal(view.model.value,'qwen3:8b');assert.equal(view.pendingTurn,null);assert.equal(view.messages.length,0);assert.equal(calls,2);f.plugin.onunload();
});

test('mise en file : appels répétés et événements réseau concurrents ne doublent ni connexion ni envoi',async()=>{
  const listeners=new Map();const f=fixture(null,{addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)});
  let release;const waiting=new Promise(resolve=>{release=resolve;});
  f.setRespond(async input=>{
    if(input.url.endsWith('/api/chat/models')){await waiting;return {status:200,json:{models:[{name:'qwen3:8b'}]}};}
    return input.url.includes('/api/chat?')?{status:200,json:{message:'Une réponse.',sources:[]}}:{status:200,json:{available:false}};
  });
  await f.plugin.onload();const view=f.plugin.factory({});const opening=view.onOpen();view.prompt.value='Une seule question';
  await view.sendMessage();await view.sendMessage();listeners.get('online')();listeners.get('online')();
  assert.equal(f.requests.filter(request=>request.url.endsWith('/api/chat/models')).length,1);
  release();await opening;await view.readyTask;
  assert.equal(f.requests.filter(request=>request.url.includes('/api/chat?')).length,1);assert.equal(view.messages.length,2);f.plugin.onunload();assert.equal(listeners.size,0);
});

test('voix : préférences persistées, modèle installé transmis, pause/reprise et désactivation immédiate',async()=>{
  const players=[];
  const f=fixture({autoVoice:true,serverVoice:'fr_FR-siwis-medium'},{Audio:class{constructor(){this.paused=false;players.push(this);}async play(){this.paused=false;}pause(){this.paused=true;}}});
  await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();
  const wav=Buffer.alloc(48);wav.write('RIFF');wav.write('WAVE',8);
  f.setRespond(input=>input.url.endsWith('/speech/status')?{status:200,json:{available:true,voice:'fr_FR-siwis-medium',voices:[{id:'fr_FR-siwis-medium',label:'SIWIS'}]}}:{status:200,json:{audio:wav.toString('base64'),mimeType:'audio/wav'}});
  await view.loadServerVoice();assert.equal(view.autoVoice.checked,true);await view.speak('Test audio');
  assert.equal(JSON.parse(f.requests.find(r=>r.url.endsWith('/api/speech')).body).voice,'fr_FR-siwis-medium');
  await view.pauseButton.onclick();assert.equal(players[0].paused,true);await view.pauseButton.onclick();assert.equal(players[0].paused,false);
  view.voiceEnabled.checked=false;view.voiceEnabled.onchange();await f.plugin.preferenceSave;assert.equal(players[0].paused,true);assert.equal(f.writes.at(-1).voiceEnabled,false);assert.equal(f.writes.at(-1).autoVoice,true);
  const count=players.length;await view.speak('Silence');assert.equal(players.length,count);f.plugin.onunload();
});

test('la recherche du panneau Mother utilise le même hôte LAN et ne prétend pas confirmer le dry-run',async()=>{
 const f=fixture({endpoint:'http://192.168.2.132:8765/ia/'});await f.plugin.onload();
 f.setRespond(input=>({status:200,json:input.url.endsWith('/inventory')?[{status:'complete',rows:2256,pair:'BTC'}]:[]}));
 const view=f.plugin.tradingFactory({});await view.onOpen();
 assert.match(view.status.text,/LABORATOIRE/);
 const research=f.requests.filter(r=>new URL(r.url).port==='8787');
 assert.equal(research.length,3);
 assert.ok(research.every(r=>r.method==='GET'&&new URL(r.url).origin==='http://192.168.2.132:8787'));
 assert.deepEqual(research.map(r=>new URL(r.url).pathname).sort(),['/api/experiments','/api/inventory','/api/strategies']);
 const other=f.requests.filter(r=>new URL(r.url).port!=='8787');
 assert.ok(other.every(r=>r.method==='GET'&&new URL(r.url).origin==='http://192.168.2.132:8765'&&new URL(r.url).pathname.startsWith('/ia/api/')));
 await assert.rejects(f.plugin.localQuant('backtest/session'),/interdite/);
 view.onClose();f.plugin.onunload();
});

 test('AI Lab natif : inventaire, mode auto et historique de métriques',async()=>{
 const f=fixture({model:'auto'});
 f.setRespond(input=>input.url.endsWith('/api/ai/nodes')?{status:200,json:{router:'local',rag:'lexical',ragBudgetMs:5000,quantTools:0,nodes:[{name:'Windows',online:false,configured:false,models:[],loaded:[]},{name:'node-002',online:true,configured:true,state:'online',transport:'mother-link',residencyKnown:true,gpus:[{name:'RTX 4060 Ti',usedMiB:6078,totalMiB:16380,utilization:10,temperature:28,powerW:22.37}],models:[{name:'qwen3:8b',size:5225388164,authorized:true}],loaded:[{name:'qwen3:8b',vram:5631482264}]},{name:'node-003',online:true,configured:true,transport:'mother-link',residencyKnown:false,models:[{name:'qwen3:8b',size:5225388164,authorized:true}],loaded:[]}]}}:input.url.endsWith('/api/ai/metrics')?{status:200,json:{capacity:100,summary:[{model:'qwen3:8b',node:'pop-os',profile:'quick',count:1,medianTotalMs:195,medianFirstTextMs:null,medianTokensPerSecond:78.42,truncated:0,ragUnavailable:0}],samples:[{model:'qwen3:8b',node:'pop-os',profile:'quick',totalMs:195,contextMs:0,tokensPerSecond:78.42}]}}:{status:200,json:{automatic:true,models:[{name:'qwen3:8b'}]}});
 await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();assert.equal(view.model.value,'auto');
 const walk=e=>[e,...e.children.flatMap(walk)];walk(view.contentEl).find(e=>e.text==='AI Lab').onclick();
 await f.modal.refresh();const items=walk(f.modal.contentEl);
 assert.ok(items.some(e=>e.text.includes('Windows · HORS LIGNE')));assert.ok(items.some(e=>e.text.includes('node-002 · EN LIGNE')));assert.ok(items.some(e=>e.text==='Nœud configuré'));assert.ok(items.some(e=>e.text.includes('1 modèle(s) chargé(s) · VRAM Ollama 5.24 Gio')));assert.ok(items.some(e=>e.text==='4.87 Gio'));assert.ok(items.some(e=>e.text==='5.24 Gio'));assert.ok(items.some(e=>e.text==='Oui'));assert.ok(items.some(e=>e.text.includes('78.42 tok/s')));assert.ok(items.some(e=>e.text==='Total médian'));assert.ok(items.some(e=>e.text==='—'));assert.ok(items.every(e=>e.tag!=='iframe'));f.modal.close();await view.onClose();f.plugin.onunload();
});

 test('Markdown Mother rendu sans HTML actif et modèle réel affiché',async()=>{const f=fixture();await f.plugin.onload();const view=f.plugin.factory({});await view.onOpen();f.setRespond(input=>({status:200,json:{message:'**Bonjour**\n- Test\n<script>alert(1)</script>',model:'qwen3:8b',node:'windows',toolCompatibilityFallback:true,sources:[]}}));view.prompt.value='Salut';await view.sendMessage();const walk=e=>[e,...e.children.flatMap(walk)];const els=walk(view.log);assert.ok(els.some(e=>e.tag==='strong'&&e.text==='Bonjour'));assert.ok(els.some(e=>e.tag==='li'&&e.text==='Test'));assert.ok(!els.some(e=>e.tag==='script'));assert.match(view.modelSummary.text,/windows/);assert.match(view.status.text,/MCP/);await view.onClose();});
