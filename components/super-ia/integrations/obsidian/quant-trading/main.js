const { ItemView, Plugin, PluginSettingTab, Setting } = require('obsidian');

const VIEW_TYPE = 'quant-trading-view';
const RESEARCH_URL = 'http://127.0.0.1:8787/';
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
    if (this.frame) this.frame.src = 'about:blank';
    this.frame = null;
    this.contentEl.empty();
    this.contentEl.addClass('quant-trading-view');
    const tools = this.contentEl.createDiv({ cls: 'quant-trading-toolbar' });
    tools.createEl('strong', { text: 'AZOTH · QUANTCORE' });
    for (const [id, label] of [['trading', 'Trading · FreqUI'], ...RESEARCH_SECTIONS]) {
      const button = tools.createEl('button', { text: label, cls: 'quant-trading-tab', attr: { type: 'button', 'aria-pressed': String(this.tab === id) } });
      button.onclick = () => { if (this.tab !== id) { this.tab = id; this.render(); } };
    }
    const reload = tools.createEl('button', { text: 'Actualiser', type: 'button' });
    reload.onclick = () => this.render();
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
  onClose() {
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
    const saved = await this.loadData();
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
      await this.app.workspace.revealLeaf(this.app.workspace.getLeavesOfType(VIEW_TYPE)[0]);
      return;
    }
    await this.activateView('research');
  }
  async activateView(tab) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    if (tab && sectionUrl(tab) && leaf.view instanceof TradingView) {
      leaf.view.tab = tab;
      leaf.view.render();
    }
    await this.app.workspace.revealLeaf(leaf);
  }
  onunload() {
    this.startupCancelled = true;
    for (const view of [...this.views]) view.onClose();
  }
}

module.exports = QuantTrading;
