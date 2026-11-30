import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../integrations/obsidian/quant-trading/main.js', import.meta.url), 'utf8');
// Laisse la sonde initiale du plugin (ping passerelle) terminer avant toute interaction :
// le mutex `busy` de la vue ignore sinon le premier clic, ce qui rendait le test flaky.
const settle = () => new Promise(resolve => setImmediate(resolve));

class Element {
  constructor(tag = 'div', options = {}) { this.tag = tag; this.children = []; this.text = options.text || ''; Object.assign(this, options.attr); }
  createEl(tag, options) { const el = new Element(tag, options); this.children.push(el); return el; }
  createDiv(options) { return this.createEl('div', options); }
  setText(text) { this.text = text; }
  empty() { this.children = []; }
  addClass() {}
  getContext(){if(this.tag!=='canvas')return null;const el=this;el.draws=0;return {beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(){},fillRect(){el.draws++;}};}
}

async function fixture(saved, lanSubmit=false) {
  const writes = [], registrations = [], icons = [], commands = [], requests=[];
  const leaf = { setViewState: async value => { leaf.state = value; leaf.view = plugin.factory(leaf); await leaf.view.onOpen(); } };
  const startup = [], revealed = [], existing = []; let created = 0;
  class Plugin {
    constructor() { this.app = { workspace: { getLeavesOfType: () => existing, getLeaf: () => { created++; return leaf; }, revealLeaf: async value => { revealed.push(value); }, onLayoutReady: fn => startup.push(fn) } }; }
    async loadData() { return saved; }
    async saveData(data) { writes.push(data); }
    registerView(type, factory) { registrations.push(type); this.factory = factory; }
    addRibbonIcon(icon) { icons.push(icon); }
    addCommand(command) { commands.push(command.id); }
    addSettingTab(tab) { this.settingTab = tab; }
  }
  class Setting {
    constructor(element) { this.element = element; }
    setName() { return this; }
    setDesc() { return this; }
    addText(callback) {
      const control = { setValue() { return this; }, onChange(fn) { this.change = fn; return this; } };
      callback(control); this.element.textControl = control; return this;
    }
    addButton(callback) {
      const control = { setButtonText() { return this; }, onClick(fn) { this.click = fn; return this; } };
      callback(control); this.element.buttonControl = control; return this;
    }
  }
  class ItemView { constructor() { this.contentEl = new Element(); } }
  const context = { Buffer, URL, URLSearchParams, setTimeout, clearTimeout, module: { exports: {} }, require: name => {
    assert.equal(name, 'obsidian', 'Aucune dépendance au réseau Node, à Electron ou au plugin IA');
    return { requestUrl: async ({url,method,headers,body})=>{requests.push({url,method,headers,body});if(url==='http://127.0.0.1:8790/api/operator/action')return {status:200,json:{accepted:true}};if(url.endsWith('/api/v1/token/login'))return {status:200,json:{access_token:'test-session'}};if(method==='POST')return {status:202,json:{status:'queued'}};const route=url.split('/api/')[1].split('?')[0]; const payload={inventory:[{status:'complete',pair:'BTC',timeframe:'15m'}],experiments:[{status:'completed',id:'a',strategy:'IchiV1Research',timerange:'20261101-20261122'}],indicators:{indicators:[{name:'RSI',supported:true,parameters:{timeperiod:14},parameter_schema:{timeperiod:{type:'integer',min:1,max:500}},outputs:['real']},{name:'EMA',supported:true,parameters:{timeperiod:30},parameter_schema:{timeperiod:{type:'integer',min:1,max:500}},outputs:['real']}],library:'TA-Lib'},strategies:[{name:'IchiV1Research'}],'strategy/detail':{name:'IchiV1Research',code:'class IchiV1Research: pass',sha256:'abc',settings:{timeframe:'15m'},parameters:[],methods:[]},'backtest/status':{enabled:true,status:'idle',lan_submit:lanSubmit},series:{pair:'BTC/USDC:USDC',rows:[{date:'2026-11-01T00:00:00Z',open:1,high:3,low:0.5,close:2,volume:10,rsi:50,adx:25,ema_fast:1.5}]},'indicator-series':{rows:[{date:'2026-11-01',values:{real:1}}],outputs:['real'],audit:[]},'composer/catalog':{functions:['RSI','EMA'],transforms:['return','zscore'],max_nodes:8},'composer/series':{candles_used:2256,rows:[{date:'2026-11-01',values:{'r.real':1}}],outputs:['r.real'],audit:[]},compare:{experiments:[{strategy:'IchiV1Research',curve:[],metrics:{},per_pair:[]}]},'hyperopt/history':[],'v1/ping':{status:'pong'},'v1/show_config':{state:'running',dry_run:true,exchange:'hyperliquid',stake_currency:'USDC',timeframe:'5m',strategy:'QuantCoreSqueezeAggressiveV2',stake_amount:30,max_open_trades:1},'v1/strategies':{strategies:['QuantCoreSqueezeAggressiveV2','IchiV1Research']},'v1/whitelist':{whitelist:['BTC/USDC:USDC']},'v1/balance':{total:55,total_bot:52},'v1/count':{current:0,total_stake:0},'v1/profit':{profit_all_coin:-4},'trading/view':{readOnly:true,dryRun:true,observedAt:'2026-11-27',data:{state:'running',positions:[],daily:[]}},'trading/status':{data:{dry_run:true}},'trading/logs':{data:{messages:['INFO moteur prêt']}}};return {status:200,json:payload[route]};}, Plugin, ItemView, PluginSettingTab: class { constructor() { this.containerEl = new Element(); } }, Setting };
  } };
  vm.runInNewContext(source, context);
  const plugin = new context.module.exports();
  await plugin.onload();
  return { plugin, writes, registrations, icons, commands, requests, leaf, startup, revealed, existing, created: () => created };
}

test('le plugin trading démarre sans IA et sans adresse inventée', async () => {
  const f = await fixture();
  const view = f.plugin.factory({}); await view.onOpen();
  assert.equal(f.plugin.settings.endpoint, '');
  assert.equal(view.frame, null);
  assert.deepEqual(f.registrations, ['quant-trading-view']);
  assert.deepEqual(f.commands, ['open-quant-trading', 'open-quant-research', 'open-quant-indicators']);
  assert.deepEqual(f.icons, ['chart-candlestick']);
  f.plugin.onunload();
});

test('Trading REST autonome : connexion, lecture, session non persistée et déconnexion',async()=>{
 const f=await fixture({endpoint:'http://localhost:8766/',token:'secret'});
 const v=f.plugin.factory({});await v.onOpen();
 v.tab='trading';v.render();
 await settle();
 assert.equal(v.frame,null);
 const controls=v.contentEl.children[1].children[2];
 const fields=controls.children.flatMap(x=>x.children).filter(x=>x.tag==='input');
 fields[0].value='operator';fields[1].value='password-test';
 await controls.children.find(x=>x.text==='Connexion').onclick();
 assert.equal(fields[1].value,'');
 assert.ok(f.requests.some(x=>x.url==='http://localhost:8766/api/v1/token/login'&&x.method==='POST'));
 assert.ok(f.requests.some(x=>x.url==='http://localhost:8766/api/v1/show_config'&&x.headers.Authorization==='Bearer test-session'));
 assert.ok(f.requests.every(x=>!x.url.includes(':8765/')));
 assert.match(v.contentEl.children[1].children[1].text,/Données chargées/);
 assert.equal(f.writes.length,0);
 controls.children.find(x=>x.text==='Déconnexion').onclick();
 assert.equal(f.plugin.tradingSession,null);
 await f.plugin.applyEndpoint('http://pop-os.local:8766/');
 assert.deepEqual(JSON.parse(JSON.stringify(f.writes)),[{endpoint:'http://pop-os.local:8766/'}]);
 f.plugin.onunload();
});
test('Trading refuse les identifiants sur HTTP LAN et utilise le tunnel local',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});
 const v=f.plugin.factory({});await v.onOpen();v.tab='trading';v.render();
 await settle();
 const controls=v.contentEl.children[1].children[2];
 const fields=controls.children.flatMap(x=>x.children).filter(x=>x.tag==='input');
 fields[0].value='operator';fields[1].value='password-test';
 await controls.children.find(x=>x.text==='Connexion').onclick();
 assert.ok(f.requests.some(x=>x.url==='http://127.0.0.1:8766/api/v1/token/login'));
 assert.ok(f.requests.filter(x=>x.headers?.Authorization).every(x=>x.url.startsWith('http://127.0.0.1:8766/')));
 f.plugin.onunload();
});
test('refuse les adresses dangereuses et conserve le réglage',async()=>{
 const f=await fixture({endpoint:'http://localhost:8766/'});
 for(const v of ['javascript:alert(1)','file:///tmp/a','http://user:secret@localhost:8766/','http://localhost:8766/?token=x','http://localhost:8765/ia/'])await assert.rejects(f.plugin.applyEndpoint(v));
 f.plugin.saveData=async()=>{throw Error('Drive indisponible');};
 await assert.rejects(f.plugin.applyEndpoint('http://pop-os.local:8766/'),/Drive/);
 assert.equal(f.plugin.settings.endpoint,'http://localhost:8766/');
 f.plugin.onunload();
});
test('les neuf modules de recherche affichent une vue native sans iframe',async()=>{
 const f=await fixture({endpoint:'http://localhost:8766/'});
 const v=f.plugin.factory({});await v.onOpen();
 for(const label of ['Recherche · Lab','Marché / Mother','Données','Expériences','Comparateur','Stratégies','Backtesting','Hyperopt','Indicateurs','Composer']){
  v.contentEl.children[0].children.find(x=>x.text===label).onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(v.frame,null,label);
  const page=v.contentEl.children[1];
  assert.equal(page.children[0].tag,'h2');
  assert.match(page.children[1].text,/Données chargées/,label);
  assert.ok(page.children[3].children.length>0,label);
 }
 f.plugin.onunload();
});
test('ouverture automatique après restauration du workspace', async () => {
  const f = await fixture();
  assert.equal(f.startup.length, 1);
  assert.equal(f.created(), 0);
  await f.plugin.openAtStartup();
  assert.equal(f.created(), 1);
  assert.equal(f.leaf.state.type, 'quant-trading-view');
  assert.equal(f.revealed.length, 1);
});

test('réutilise un onglet restauré sans créer de doublon', async () => {
  const f = await fixture();
  const restored = {};
  f.existing.push(restored);
  await f.plugin.openAtStartup();
  assert.equal(f.created(), 0);
  assert.equal(f.revealed[0], restored);
});

test('aucune ouverture automatique après désactivation', async () => {
  const f = await fixture();
  f.plugin.onunload();
  f.startup[0]();
  await f.plugin.openAtStartup();
  assert.equal(f.created(), 0);
  assert.equal(f.revealed.length, 0);
});

test('accueil natif au démarrage sans iframe et données API visibles', async () => {
  const f=await fixture();
  await f.plugin.openAtStartup();
  const view=f.leaf.view;
  assert.equal(view.tab,'home');
  assert.equal(view.frame,null);
  await settle();
  const home=view.contentEl.children[1];
  // renderHome : h2 (0), ligne version <small> (1), statut <p role=status> (2), métriques (3), note (4).
  // Le bloc métriques contient la carte catalogue (0) puis les 5 cartes de services.
  const status=home.children.find(x=>x.tag==='p'&&x.role==='status');
  assert.match(status.text,/Laboratoire connecté/);
  const serviceCards=home.children[3].children.slice(1);
  assert.equal(serviceCards.length,5);
  assert.match(serviceCards[0].children[1].text,/1 \/ 1/);
  f.plugin.onunload();
});

test('la vue différée est révélée avant la sélection de l’accueil natif', async () => {
  const f=await fixture();
  const restored={view:{}};f.existing.push(restored);
  f.plugin.app.workspace.revealLeaf=async leaf=>{leaf.view=f.plugin.factory(leaf);await leaf.view.onOpen();};
  await f.plugin.openAtStartup();
  assert.equal(restored.view.tab,'home');
  assert.equal(restored.view.frame,null);
  f.plugin.onunload();
});

test('adresse LAN synchronisée : le laboratoire utilise le même serveur que FreqUI',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});
 const v=f.plugin.factory({});await v.onOpen();await new Promise(r=>setImmediate(r));
 assert.ok(f.requests.length>=5);
 assert.ok(f.requests.every(x=>x.url.startsWith('http://192.168.2.132:8787/api/')));
 v.tab='backtest';v.render();await new Promise(r=>setImmediate(r));
 const controls=v.contentEl.children[1].children[2];
 const launch=controls.children.find(x=>x.text==='Lancer la simulation');
 assert.equal(launch.disabled,true);
 await launch.onclick();
 assert.ok(f.requests.every(x=>x.method==='GET'));
 f.plugin.onunload();
});

test('terminal marché : dessine des chandeliers et répond aux boutons de zoom',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});
 const v=f.plugin.factory({});await v.onOpen();v.tab='market';v.render();await new Promise(r=>setImmediate(r));
 const output=v.contentEl.children[1].children[3],panel=output.children[0];
 const cv=panel.children.find(x=>x.tag==='canvas');assert.ok(cv.draws>=3);
 const before=cv.draws;panel.children[1].children.find(x=>x.text==='+ Zoom').onclick();assert.ok(cv.draws>before);
 assert.match(panel.children[0].children[1].text,/O 1 H 3/);
 f.plugin.onunload();
});

test('Composer : ajout de bloc et envoi du graphe au serveur',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});
 const v=f.plugin.factory({});await v.onOpen();v.tab='composer';v.render();await new Promise(r=>setImmediate(r));
 const controls=v.contentEl.children[1].children[2];
 const editor=controls.children[1];
 editor.children[0].children.find(x=>x.text==='+ Bloc').onclick();
 assert.equal(v.composerNodes.length,3);
 await controls.children.find(x=>x.text==='Calculer la composition').onclick();
 const request=f.requests.filter(x=>x.url.includes('/composer/series?')).at(-1);
 assert.equal(JSON.parse(new URL(request.url).searchParams.get('nodes')).length,3);
 f.plugin.onunload();
});

test('calcul distant opt-in : clé en mémoire uniquement, POST limité à la simulation',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'},true);
 const v=f.plugin.factory({});await v.onOpen();v.tab='backtest';v.render();await new Promise(r=>setImmediate(r));
 const controls=v.contentEl.children[1].children[2];
 const launch=controls.children.find(x=>x.text==='Lancer la simulation');assert.equal(launch.disabled,false);
 const key=controls.children.flatMap(x=>x.children).find(x=>x.type==='password');key.value='x'.repeat(32);
 await launch.onclick();
 const post=f.requests.find(x=>x.method==='POST');assert.equal(post.url,'http://192.168.2.132:8787/api/backtest');assert.equal(post.headers['X-Quant-Key'],'x'.repeat(32));assert.equal(f.writes.length,0);
 f.plugin.onunload();
});

test('aucun raccourci web dans les modules natifs',()=>{assert.doesNotMatch(source,/Interface web complète|Ouvrir FreqUI dans le navigateur/);});

test('paramètres RSI natifs : période numérique transmise sans JSON manuel',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});const v=f.plugin.factory({});await v.onOpen();v.tab='indicators';v.render();await new Promise(r=>setImmediate(r));
 const controls=v.contentEl.children[1].children[2];const walk=e=>[e,...e.children.flatMap(walk)];const field=walk(controls).find(e=>e.tag==='input'&&e['aria-label']==='timeperiod');field.value='21';
 await controls.children.find(x=>x.text==='Calculer').onclick();
 const req=f.requests.filter(x=>x.url.includes('/indicator-series?')).at(-1);assert.equal(JSON.parse(new URL(req.url).searchParams.get('parameters')).timeperiod,21);
 field.value='0';const count=f.requests.length;await controls.children.find(x=>x.text==='Calculer').onclick();assert.equal(f.requests.length,count);
 f.plugin.onunload();
});
test('Composer : sauvegarde nommée sans clé de calcul et conservation lors du changement de serveur',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});const v=f.plugin.factory({});await v.onOpen();v.tab='composer';v.render();await new Promise(r=>setImmediate(r));
 const actions=v.contentEl.children[1].children[2].children[1].children[0];actions.children.find(x=>x['aria-label']==='Nom de composition').value='RSI smooth';
 await actions.children.find(x=>x.text==='Sauvegarder').onclick();
 assert.equal(f.writes.at(-1).compositions['RSI smooth'].length,2);
 await f.plugin.applyEndpoint('http://localhost:8766/');assert.equal(f.writes.at(-1).compositions['RSI smooth'].length,2);
 f.plugin.onunload();
});

test('Strategy Studio conserve un brouillon sans exécuter ni écrire sur le serveur',async()=>{
 const f=await fixture({endpoint:'http://192.168.2.132:8766/'});const v=f.plugin.factory({});await v.onOpen();v.tab='strategies';v.render();await new Promise(r=>setImmediate(r));
 const controls=v.contentEl.children[1].children[2],walk=e=>[e,...e.children.flatMap(walk)];
 const elements=walk(controls),code=elements.find(x=>x['aria-label']==='Code Python du brouillon');assert.equal(code.value,'class IchiV1Research: pass');
 code.value='raise RuntimeError("never execute")';code.oninput();elements.find(x=>x['aria-label']==='Nom du brouillon').value='Test';await elements.find(x=>x.text==='Enregistrer un brouillon').onclick();
 assert.equal(f.writes.at(-1).strategyDrafts.Test.code,code.value);assert.ok(f.requests.every(x=>x.method==='GET'));assert.ok(f.requests.some(x=>x.url.endsWith('/api/strategy/detail?name=IchiV1Research')));f.plugin.onunload();
});

test('Operator : confirmation explicite, jeton mémoire et commande locale',async()=>{
 const f=await fixture({endpoint:'http://localhost:8766/'});
 try {
  const v=f.plugin.factory({});await v.onOpen();v.tab='trading';v.render();
  await settle();
  const controls=v.contentEl.children[1].children[2];
  const walk=e=>[e,...e.children.flatMap(walk)];
  const all=walk(controls);
  const start=all.find(x=>x.text==='START'),confirm=all.find(x=>x['aria-label']==='Confirmation opérateur');
  assert.equal(start.disabled,true);
  const fields=controls.children.flatMap(x=>x.children).filter(x=>x.tag==='input');
  fields[0].value='operator';fields[1].value='password-test';
  await all.find(x=>x.text==='Connexion').onclick();
  assert.equal(start.disabled,false);
  await start.onclick();
  assert.ok(!f.requests.some(x=>x.url.includes('/api/operator/action')));
  confirm.value='CONFIRMER';await start.onclick();
  const calls=f.requests.filter(x=>x.url.includes('/api/operator/action'));
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'http://127.0.0.1:8790/api/operator/action');
  assert.equal(calls[0].method,'POST');
  assert.equal(calls[0].headers.Authorization,'Bearer test-session');
  assert.deepEqual(JSON.parse(calls[0].body),{action:'start',confirmation:'CONFIRMER'});
  assert.equal(confirm.value,'');
  assert.equal(f.writes.length,0);
 }finally{f.plugin.onunload();}
});

test('Configuration Studio : brouillon validé sans écriture moteur ou coffre',async()=>{
 const f=await fixture({endpoint:'http://localhost:8766/'});
 try {
  const v=f.plugin.factory({});await v.onOpen();v.tab='trading';v.render();
  await settle();
  const controls=v.contentEl.children[1].children[2];
  const fields=controls.children.flatMap(x=>x.children).filter(x=>x.tag==='input');
  fields[0].value='operator';fields[1].value='password-test';
  await controls.children.find(x=>x.text==='Connexion').onclick();
  const section=controls.children.flatMap(x=>x.children).find(x=>x.tag==='select'&&x.children.some(o=>o.value==='strategy'));
  section.value='strategy';section.onchange();await new Promise(r=>setImmediate(r));
  const output=v.contentEl.children[1].children[3],walk=e=>[e,...e.children.flatMap(walk)],all=walk(output);
  const validate=all.find(x=>x.text==='Valider le brouillon');
  assert.ok(validate);
  const inputs=all.filter(x=>x.tag==='input');
  inputs[0].value='-1';validate.onclick();assert.equal(f.plugin.configDraft,undefined);
  inputs[0].value='25';validate.onclick();
  assert.equal(f.plugin.configDraft.value.stake_amount,25);
  assert.equal(f.plugin.configDraft.value.max_open_trades,1);
  assert.equal(f.writes.length,0);
  assert.equal(f.requests.filter(x=>x.method==='POST').length,1);
 }finally{f.plugin.onunload();}
});
