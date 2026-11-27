import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../integrations/obsidian/quant-trading/main.js', import.meta.url), 'utf8');

class Element {
  constructor(tag = 'div', options = {}) { this.tag = tag; this.children = []; this.text = options.text || ''; Object.assign(this, options.attr); }
  createEl(tag, options) { const el = new Element(tag, options); this.children.push(el); return el; }
  createDiv(options) { return this.createEl('div', options); }
  setText(text) { this.text = text; }
  empty() { this.children = []; }
  addClass() {}
}

async function fixture(saved) {
  const writes = [], registrations = [], icons = [], commands = [];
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
  const context = { URL, setTimeout, clearTimeout, module: { exports: {} }, require: name => {
    assert.equal(name, 'obsidian', 'Aucune dépendance au réseau Node, à Electron ou au plugin IA');
    return { requestUrl: async ({url})=>{const route=url.split('/api/')[1]; const payload={inventory:[{status:'complete'}],experiments:[{status:'completed'}],indicators:{indicators:[{}],library:'TA-Lib'},strategies:[{}],'backtest/status':{enabled:true,status:'idle'}};return {status:200,json:payload[route]};}, Plugin, ItemView, PluginSettingTab: class { constructor() { this.containerEl = new Element(); } }, Setting };
  } };
  vm.runInNewContext(source, context);
  const plugin = new context.module.exports();
  await plugin.onload();
  return { plugin, writes, registrations, icons, commands, leaf, startup, revealed, existing, created: () => created };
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

test('FreqUI dans un onglet autonome ; aucun secret conservé dans les préférences', async () => {
  const f = await fixture({ endpoint: 'http://192.168.2.132:8766', token: 'à ne pas reprendre' });
  const view = f.plugin.factory({}); await view.onOpen();
  assert.equal(view.frame.src, 'http://192.168.2.132:8766/');
  assert.equal(view.frame.referrerpolicy, 'no-referrer');
  assert.doesNotMatch(view.frame.sandbox, /top-navigation|popups/);
  await f.plugin.applyEndpoint('http://pop-os.local:8766/');
  assert.deepEqual(JSON.parse(JSON.stringify(f.writes)), [{ endpoint: 'http://pop-os.local:8766/' }]);
  assert.equal(view.frame.src, 'http://pop-os.local:8766/');
  await f.plugin.activateView();
  assert.equal(f.leaf.state.type, 'quant-trading-view');
  const frame = view.frame;
  f.plugin.onunload();
  assert.equal(frame.src, 'about:blank');
  assert.equal(f.plugin.views.size, 0);
});

test('adresses avec secret, script ou ancien chemin IA refusées', async () => {
  const f = await fixture({ endpoint: 'http://localhost:8766/' });
  for (const endpoint of ['javascript:alert(1)', 'file:///tmp/index.html',
    'http://user:secret@localhost:8766/', 'http://localhost:8766/?token=secret',
    'http://localhost:8765/ia/', 'https://example.com/#secret']) {
    await assert.rejects(f.plugin.applyEndpoint(endpoint));
  }
  assert.equal(f.plugin.settings.endpoint, 'http://localhost:8766/');
  assert.equal(f.writes.length, 0);
});

test('échec de sauvegarde : la vue et son ancienne adresse restent utilisables', async () => {
  const f = await fixture({ endpoint: 'http://localhost:8766/' });
  const view = f.plugin.factory({}); await view.onOpen();
  f.plugin.saveData = async () => { throw new Error('Drive indisponible'); };
  await assert.rejects(f.plugin.applyEndpoint('http://pop-os.local:8766/'), /Drive/);
  assert.equal(view.frame.src, 'http://localhost:8766/');
  assert.equal(f.plugin.settings.endpoint, 'http://localhost:8766/');
  f.plugin.onunload();
});

test('réglages du plugin : adresse saisie, sauvegardée et appliquée à la vue', async () => {
  const f = await fixture();
  const view = f.plugin.factory({}); await view.onOpen();
  f.plugin.settingTab.display();
  const container = f.plugin.settingTab.containerEl;
  container.textControl.change('http://localhost:8766/');
  await container.buttonControl.click();
  assert.equal(view.frame.src, 'http://localhost:8766/');
  assert.equal(f.writes.length, 1);
  assert.match(container.children[0].text, /Adresse enregistrée/);
  f.plugin.onunload();
});

test('Recherche locale et retour FreqUI sans nouvelle préférence ni privilège', async () => {
  const f = await fixture({ endpoint: 'http://localhost:8766/' });
  const view = f.plugin.factory({}); await view.onOpen();
  const first = view.frame;
  view.contentEl.children[0].children.find(el => el.text === 'Recherche · Lab').onclick();
  assert.equal(first.src, 'about:blank');
  assert.equal(view.frame.src, 'http://127.0.0.1:8787/');
  assert.equal(view.frame.sandbox, 'allow-scripts allow-same-origin');
  const research = view.frame;
  view.contentEl.children[0].children.find(el => el.text === 'Trading · FreqUI').onclick();
  assert.equal(research.src, 'about:blank');
  assert.equal(view.frame.src, 'http://localhost:8766/');
  assert.equal(f.writes.length, 0);
  f.plugin.onunload();
});

test('accès directs aux neuf sections du laboratoire sans changement de serveur', async () => {
  const f = await fixture({ endpoint: 'http://localhost:8766/' });
  const view = f.plugin.factory({}); await view.onOpen();
  const sections = [['Marché / Mother','market'],['Données','data-lab'],['Expériences','experiments-lab'],['Comparateur','compare'],['Stratégies','strategies-lab'],['Backtesting','backtest'],['Hyperopt','hyperopt'],['Indicateurs','indicators'],['Composer','composer']];
  for (const [label,id] of sections) {
    const old = view.frame;
    view.contentEl.children[0].children.find(el => el.text === label).onclick();
    assert.equal(old.src,'about:blank');
    assert.equal(view.frame.src,'http://127.0.0.1:8787/#section-'+id);
    assert.equal(view.frame.sandbox,'allow-scripts allow-same-origin');
  }
  view.contentEl.children[0].children.find(el=>el.text==='Trading · FreqUI').onclick();
  assert.equal(view.frame.src,'http://localhost:8766/');
  assert.equal(f.writes.length,0);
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
  await new Promise(resolve=>setImmediate(resolve));
  const home=view.contentEl.children[1];
  assert.match(home.children[1].text,/Laboratoire connecté/);
  assert.equal(home.children[2].children.length,5);
  assert.match(home.children[2].children[0].children[1].text,/1 \/ 1/);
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
