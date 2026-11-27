const { ItemView, Plugin, PluginSettingTab, Setting, requestUrl } = require('obsidian');

const VIEW_TYPE = 'quant-trading-view';
const RESEARCH_URL = 'http://127.0.0.1:8787/';
const HOME = 'home';
const READ_ROUTES = ['inventory','experiments','indicators','strategies','backtest/status'];
async function readLocal(route) {
  if (!READ_ROUTES.includes(route)) throw new Error('Route non autorisée');
  let timer;
  try {
    const response = await Promise.race([requestUrl({url: RESEARCH_URL+'api/'+route, method:'GET', throw:false}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Délai dépassé')),8000);})]);
    if (response.status !== 200) throw new Error('HTTP '+response.status);
    return response.json;
  } finally { clearTimeout(timer); }
}
const RESEARCH_SECTIONS = [['research','Recherche · Lab',''],['market','Marché / Mother','market'],['data','Données','data-lab'],['experiments','Expériences','experiments-lab'],['compare','Comparateur','compare'],['strategies','Stratégies','strategies-lab'],['backtest','Backtesting','backtest'],['hyperopt','Hyperopt','hyperopt'],['indicators','Indicateurs','indicators'],['composer','Composer','composer']];
function sectionUrl(tab) {
  const entry = RESEARCH_SECTIONS.find(x => x[0] === tab);
  return entry ? RESEARCH_URL + (entry[2] ? '#section-' + entry[2] : '') : null;
}

function normalizeEndpoint(value) {
  const url = new URL(String(value).trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || url.pathname !== '/') {
    throw new Error('Adresse racine HTTP(S) de FreqUI attendue, sans identifiants.');
  }
  return url.href;
}

class TradingView extends ItemView {
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'QuantCore · Studio'; }
  getIcon() { return 'chart-candlestick'; }
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.tab = 'trading'; }
  async onOpen() { this.plugin.views.add(this); this.render(); }
  render() {
    const generation = this.generation = (this.generation || 0)+1;
    if (this.frame) this.frame.src = 'about:blank';
    this.frame = null;
    this.contentEl.empty();
    this.contentEl.addClass('quant-trading-view');
    const tools = this.contentEl.createDiv({ cls: 'quant-trading-toolbar' });
    tools.createEl('strong', { text: 'AZOTH · QUANTCORE' });
    for (const [id, label] of [[HOME, 'Accueil'], ['trading', 'Trading · FreqUI'], ...RESEARCH_SECTIONS]) {
      const button = tools.createEl('button', { text: label, cls: 'quant-trading-tab', attr: { type: 'button', 'aria-pressed': String(this.tab === id) } });
      button.onclick = () => { if (this.tab !== id) { this.tab = id; this.render(); } };
    }
    const reload = tools.createEl('button', { text: 'Actualiser', type: 'button' });
    reload.onclick = () => this.render();
    if (this.tab === HOME) {
      this.renderHome(generation);
      return;
    }
    const researchUrl = sectionUrl(this.tab);
    if (researchUrl) {
      this.contentEl.createEl('p', { text: 'Laboratoire local · données, indicateurs, audits, expériences et Mother. Simulation uniquement ; lancement de calcul si le Studio local est activé. Aucun ordre réel.', cls: 'quant-trading-hint' });
      this.frame = this.contentEl.createEl('iframe', { attr: {
        src: researchUrl, title: 'QuantCore Research — laboratoire local',
        sandbox: 'allow-scripts allow-same-origin', referrerpolicy: 'no-referrer',
      } });
      return;
    }
    if (!this.plugin.settings.endpoint) {
      this.contentEl.createEl('p', { text: 'Renseigne l’adresse de FreqUI dans Réglages → Quant Trading.' });
      return;
    }
    this.contentEl.createEl('p', {
      text: 'La connexion au bot se fait dans FreqUI. Si la vue reste vide, vérifie cette adresse dans ton navigateur : ' + this.plugin.settings.endpoint,
      cls: 'quant-trading-hint',
    });
    this.frame = this.contentEl.createEl('iframe', { attr: {
      src: this.plugin.settings.endpoint,
      title: 'FreqUI Azoth — suivi du bot de trading',
      sandbox: 'allow-scripts allow-same-origin allow-forms allow-downloads',
      referrerpolicy: 'no-referrer',
    } });
  }
  renderHome(generation) {
    const page = this.contentEl.createDiv({cls:'quant-native-home'});
    page.createEl('h2',{text:'QuantCore · Centre de recherche'});
    const status = page.createEl('p',{text:'Connexion au laboratoire local…',attr:{role:'status'}});
    const metrics = page.createDiv({cls:'quant-native-metrics'});
    const cards = [
      ['inventory','Données',data=>{if(!Array.isArray(data))throw Error('Format invalide');return data.filter(x=>x.status==='complete').length+' / '+data.length+' séries continues';}],
      ['experiments','Expériences',data=>{if(!Array.isArray(data))throw Error('Format invalide');return data.filter(x=>x.status==='completed').length+' terminées';}],
      ['indicators','Indicateurs',data=>data.indicators.length+' fonctions '+data.library],
      ['strategies','Stratégies',data=>data.length+' disponibles'],
      ['backtest/status','Calculs',data=>data.enabled?String(data.status):'Lecture seule']
    ];
    const tasks=cards.map(async ([route,label,format])=>{
      const card=metrics.createDiv({cls:'quant-native-metric'});
      card.createEl('small',{text:label});
      const value=card.createEl('strong',{text:'…'});
      try {
        const data=await readLocal(route);
        if(this.generation!==generation)return false;
        value.setText(format(data));
        return true;
      } catch(error) {
        if(this.generation===generation)value.setText('Indisponible : '+error.message);
        return false;
      }
    });
    Promise.all(tasks).then(results=>{
      if(this.generation===generation)status.setText(results.every(Boolean)?'Laboratoire connecté · simulation uniquement':results.filter(Boolean).length+' / '+results.length+' services répondent. Vérifier le laboratoire sur 127.0.0.1:8787.');
    });
    page.createEl('h3',{text:'Modules'});
    const actions=page.createDiv({cls:'quant-native-actions'});
    for(const [id,label] of [['trading','Trading · FreqUI'],...RESEARCH_SECTIONS]){
      const button=actions.createEl('button',{text:label,attr:{type:'button'}});
      button.onclick=()=>{this.tab=id;this.render();};
    }
    page.createEl('p',{text:'Accueil natif : aucune iframe nécessaire. Les modules avancés utilisent encore leur interface web.',cls:'quant-trading-hint'});
  }
  onClose() {
    this.generation=(this.generation||0)+1;
    if (this.frame) this.frame.src = 'about:blank';
    this.frame = null;
    this.plugin.views.delete(this);
  }
}

class TradingSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    this.containerEl.empty();
    let endpoint = this.plugin.settings.endpoint;
    const feedback = this.containerEl.createEl('p', { attr: { role: 'status' } });
    new Setting(this.containerEl)
      .setName('Adresse de FreqUI Azoth')
      .setDesc('Exemple sur le serveur : http://127.0.0.1:8766/. Sur Windows, utiliser l’adresse LAN effectivement publiée. Les identifiants du bot se saisissent dans FreqUI.')
      .addText(control => control.setValue(endpoint).onChange(value => { endpoint = value; }))
      .addButton(button => button.setButtonText('Enregistrer').onClick(async () => {
        try {
          await this.plugin.applyEndpoint(endpoint);
          feedback.setText('Adresse enregistrée. La vue Trading a été actualisée.');
        } catch (error) { feedback.setText(error.message); }
      }));
  }
}

class QuantTrading extends Plugin {
  async onload() {
    this.views = new Set();
    let saved;
    try { saved = await this.loadData(); } catch(error) { console.warn('[QuantCore] Preferences:',error); }
    this.settings = { endpoint: '' };
    try { if (saved?.endpoint) this.settings.endpoint = normalizeEndpoint(saved.endpoint); } catch {}
    this.registerView(VIEW_TYPE, leaf => new TradingView(leaf, this));
    this.addRibbonIcon('chart-candlestick', 'Ouvrir Trading · FreqUI', () => this.activateView());
    this.addCommand({ id: 'open-quant-trading', name: 'Ouvrir Trading · FreqUI', callback: () => this.activateView() });
    this.addCommand({ id: 'open-quant-research', name: 'Ouvrir QuantCore · Recherche', callback: () => this.activateView('research') });
    this.addCommand({ id: 'open-quant-indicators', name: 'Ouvrir QuantCore · Indicateurs', callback: () => this.activateView('indicators') });
    this.addSettingTab(new TradingSettings(this.app, this));
    this.startupCancelled = false;
    this.app.workspace.onLayoutReady(() => {
      if (!this.startupCancelled) this.openAtStartup().catch(error => console.error('[QuantCore] Startup:', error));
    });
  }
  async applyEndpoint(input) {
    const next = { endpoint: normalizeEndpoint(input) };
    await this.saveData(next);
    this.settings = next;
    for (const view of this.views) view.render();
  }
  async openAtStartup() {
    if (this.startupCancelled) return;
    // Reuse a restored workspace tab rather than creating a duplicate.
    if (this.app.workspace.getLeavesOfType(VIEW_TYPE).length) {
      await this.activateView(HOME);
      return;
    }
    await this.activateView(HOME);
  }
  async activateView(tab) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
    if (this.startupCancelled) return;
    if ((tab === HOME || sectionUrl(tab)) && leaf.view instanceof TradingView) {
      leaf.view.tab = tab;
      leaf.view.render();
    }
  }
  onunload() {
    this.startupCancelled = true;
    for (const view of [...this.views]) view.onClose();
  }
}

module.exports = QuantTrading;
