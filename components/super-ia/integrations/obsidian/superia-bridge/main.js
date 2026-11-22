const { ItemView, Modal, Menu, Plugin, PluginSettingTab, Setting } = require('obsidian');

const VIEW_TYPE = 'superia-bridge-view';
const DEFAULT_ENDPOINT = 'http://192.168.2.132:8765/ia/';

const MODEL_PALETTE = { qwen:'#39ff9e', deepseek:'#00e5ff', llama:'#c084fc', mistral:'#ff7b54', gemma:'#ffd166' };
function getModelColor(modelName = '', customOverrides = {}) {
  if (/^#[0-9a-f]{6}$/i.test(customOverrides?.[modelName] || '')) return customOverrides[modelName];
  if(!modelName)return MODEL_PALETTE.qwen;
  const lower=String(modelName).toLowerCase();
  for(const [family,color] of Object.entries(MODEL_PALETTE))if(lower.includes(family))return color;
  let hash=0;for(const char of String(modelName))hash=(char.charCodeAt(0)+((hash<<5)-hash))|0;
  return `hsl(${Math.abs(hash)%360}, 95%, 65%)`;
}
function setModelColor(element, color) { if(element?.style?.setProperty)element.style.setProperty('--model-color',color); }

function normalizeEndpoint(input) {
  const url = new URL(String(input).trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Adresse HTTP(S) attendue, sans identifiant ni mot de passe.');
  }
  // Ancien panneau : le port 3333 ne correspond plus au service déployé.
  if (url.port === '3333') { url.port = '8765'; url.pathname = '/ia/'; }
  if(url.port==='8765' && ['/', '/ia/api', '/ia/api/'].includes(url.pathname))url.pathname='/ia/';
  url.pathname = url.pathname.replace(/\/+$/, '') + '/';
  return url.href;
}

async function accessClipboard(action, text, ownerWindow) {
  // Accès uniquement lors d’un geste utilisateur ; aucun contenu envoyé au serveur.
  const browserClipboard=ownerWindow?.navigator?.clipboard;
  try {
    if(action==='read' && browserClipboard?.readText)return await browserClipboard.readText();
    if(action==='write' && browserClipboard?.writeText){await browserClipboard.writeText(text);return;}
  }catch { /* Le bureau Electron reste utilisable si l’API du navigateur est refusée. */ }
  let desktopClipboard;
  try{desktopClipboard=require('electron').clipboard;}catch{}
  if(action==='read' && desktopClipboard?.readText)return desktopClipboard.readText();
  if(action==='write' && desktopClipboard?.writeText){desktopClipboard.writeText(text);return;}
  throw new Error('Presse-papiers inaccessible sur cet appareil.');
}
function protectTextShortcut(event) {
  if((event.ctrlKey || event.metaKey) && /^[acvxyz]$/i.test(event.key)){
    event.stopPropagation();return true;
  }
  return false;
}

function permittedChatModels(input) {
  if(!Array.isArray(input))return [];
  const seen=new Set();
  return input.filter(model=>{
    if(!model || typeof model.name!=='string' || !/^[a-zA-Z0-9._:/-]{1,180}$/.test(model.name) || seen.has(model.name))return false;
    if(model.allowed===false || model.chatAllowed===false || model.forbidden===true)return false;
    if(/(?:^|\/)(?:embeddinggemma|nomic-embed[^:]*|mxbai-embed[^:]*|snowflake-arctic-embed[^:]*|all-minilm|bge-m3)(?::|$)/i.test(model.name))return false;
    if(Array.isArray(model.capabilities) && model.capabilities.includes('embedding') && !model.capabilities.includes('completion'))return false;
    seen.add(model.name);return true;
  });
}

class BackendConnection {
  constructor(plugin){this.plugin=plugin;this.state='idle';this.models=[];this.attempts=0;this.revision=0;this.disposed=false;this.notice='';}
  views(){return [...this.plugin.views].filter(view=>!view.closed && view.sendButton);}
  publish(state){this.state=state;for(const view of this.views())view.applyConnectionState(this);}
  retry(error){
    if(this.disposed)return;
    clearTimeout(this.timer);this.timer=undefined;this.error=error;
    if(!this.views().length){this.publish('offline');return;}
    this.delay=[2,5,10,20,30][Math.min(this.attempts,4)];this.attempts++;
    this.publish('offline');
    this.timer=setTimeout(()=>{this.timer=undefined;void this.ensure(true);},this.delay*1000);this.timer?.unref?.();
  }
  async ensure(force=false){
    if(this.disposed)return false;
    if(this.flight)return this.flight;
    if(!force && this.state==='connected' && Date.now()-this.verifiedAt<30000)return true;
    clearTimeout(this.timer);this.timer=undefined;const revision=this.revision;
    this.publish('connecting');
    const flight=Promise.resolve().then(async()=>{
      try {
        const data=await this.plugin.api('api/chat/models',undefined,{timeoutMs:8000,request:request=>{this.request=request;}});
        if(this.disposed || revision!==this.revision)return false;
        const models=permittedChatModels(data.models);
        if(!models.length)throw new Error('Aucun modèle de conversation autorisé disponible.');
        const previous=this.plugin.settings.model;
        const chosen=models.find(model=>model.name===previous)?.name || models.find(model=>model.name==='qwen3:8b')?.name || models[0].name;
        this.models=models;this.notice=previous && previous!==chosen?'Modèle précédent indisponible · '+chosen+' sélectionné.':'';
        if(chosen!==previous){this.plugin.settings.model=chosen;try{await this.plugin.savePreferences();}catch{this.notice+=' Le modèle sélectionné ne sera pas mémorisé.';}}
        if(this.disposed || revision!==this.revision)return false;
        this.attempts=0;this.error=null;this.verifiedAt=Date.now();this.publish('connected');
        for(const view of this.views())void view.resumeAndDrain();
        return true;
      }catch(error){if(!this.disposed && revision===this.revision)this.retry(error);return false;}
      finally{if(this.flight===flight){this.flight=null;this.request=null;}}
    });
    this.flight=flight;return flight;
  }
  reset(){
    this.revision++;clearTimeout(this.timer);this.timer=undefined;
    this.request?.destroy(new Error('Adresse modifiée.'));this.request=null;this.flight=null;
    this.models=[];this.attempts=0;this.notice='';this.publish('idle');
  }
  release(){
    if(this.views().length)return;
    clearTimeout(this.timer);this.timer=undefined;
    if(this.flight){this.revision++;this.request?.destroy(new Error('Panneau fermé.'));this.request=null;this.flight=null;this.state='idle';}
  }
  dispose(){this.disposed=true;this.revision++;clearTimeout(this.timer);this.request?.destroy(new Error('Plugin fermé.'));this.timer=undefined;this.flight=null;}
}

class MemoryModal extends Modal {
  constructor(plugin) { super(plugin.app); this.plugin = plugin; }
  onOpen() { void this.refresh(); }
  async refresh() {
    this.contentEl.empty();
    this.contentEl.addClass('superia-terminal-modal');
    this.contentEl.createEl('h2', { text: 'ARCHIVES // MÉMOIRE COMMUNE' });
    this.contentEl.createEl('p', { text: 'Seuls les souvenirs validés sont réutilisés. Aucun secret ne doit être enregistré ici.' });
    const status = this.contentEl.createEl('p', { attr: { role: 'status' } });
    try {
      const data = await this.plugin.api('api/memory');
      if (!data.memories.length) status.setText('Aucun souvenir. Tu peux demander au chat de proposer une information à retenir.');
      for (const memory of data.memories) {
        const item = this.contentEl.createDiv({ cls: 'superia-memory-item' });
        item.createEl('strong', { text: memory.status === 'confirmed' ? 'Validé' : 'À valider' });
        item.createEl('p', { text: memory.content });
        item.createEl('small', { text: [memory.model, ...(memory.sources || [])].join(' · ') });
        const actions = new Setting(item);
        const act = async action => {
          try { await this.plugin.api('api/memory', { action, id: memory.id }); await this.refresh(); }
          catch (error) { status.setText(error.message); }
        };
        if (memory.status !== 'confirmed') actions.addButton(b => b.setButtonText('Valider').onClick(() => act('confirm')));
        actions.addButton(b => b.setButtonText('Oublier').onClick(() => act('delete')));
      }
    } catch (error) { status.setText(error.message); }
  }
  onClose() { this.contentEl.empty(); }
}

function noteSources(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter(path => typeof path === 'string' && path.length < 500 && path.endsWith('.md') && !/^[\/\\]|[\\:#?\[\]\x00-\x1f]/.test(path) && !path.split('/').some(part => !part || part.startsWith('.') || /^(credentials|secrets?|backups)$/i.test(part))))].slice(0,20);
}

class HistoryModal extends Modal {
  constructor(view) { super(view.app); this.view=view; this.plugin=view.plugin; this.closed=false; }
  onOpen() { void this.refresh(); }
  async refresh() {
    this.contentEl.empty(); this.contentEl.addClass('superia-terminal-modal');
    this.contentEl.createEl('h2',{text:'Conversations'});
    this.contentEl.createEl('p',{text:'Historique privé conservé sur le serveur. Choisis une discussion pour la reprendre.'});
    const status=this.contentEl.createEl('p',{attr:{role:'status'}});
    try {
      const data=await this.plugin.api('api/conversations');
      if(this.closed)return;
      if(!data.conversations?.length)status.setText('Aucune conversation enregistrée.');
      for(const conversation of data.conversations || []) {
        const item=this.contentEl.createDiv({cls:'superia-history-item'});
        const open=item.createEl('button',{text:conversation.title,type:'button'});
        open.onclick=async()=>{try{await this.view.restoreConversation(conversation.id);this.close();}catch(error){status.setText(error.message);}};
        item.createEl('small',{text:new Date(conversation.updated).toLocaleString('fr-FR')+' · '+conversation.messageCount+' messages · '+conversation.model});
        const remove=item.createEl('button',{text:'Supprimer',type:'button'});
        let confirmed=false;
        remove.onclick=async()=>{
          if(!confirmed){confirmed=true;remove.setText('Confirmer la suppression');return;}
          try {
            await this.plugin.api('api/conversations/delete',{id:conversation.id,revision:conversation.revision});
            if(this.view.conversationId===conversation.id)await this.view.newConversation();
            if(!this.closed)await this.refresh();
          } catch(error){status.setText(error.message);}
        };
      }
    } catch(error){if(!this.closed)status.setText(error.status===404?'Historique non activé : le service Super IA doit être redémarré sur le serveur.':error.message);}
  }
  onClose(){this.closed=true;this.contentEl.empty();}
}

let preferencesSequence=0;
class PreferencesModal extends Modal {
  constructor(view) {
    super(view.app);this.view=view;this.opened=false;this.sections={};this.tabs=[];
    this.contentEl.addClass('superia-terminal-modal','superia-preferences');
    this.modalEl?.addClass('superia-preferences-shell');
    this.formContent=this.contentEl.createDiv({cls:'superia-preferences-inner'});
    this.formContent.createEl('small',{text:'MU-TH-UR // CONFIGURATION',cls:'superia-terminal-kicker'});
    this.formContent.createEl('h2',{text:'Réglages du terminal'});
    this.formContent.createEl('p',{text:'Les préférences sont enregistrées automatiquement.',cls:'superia-settings-intro'});
    const nav=this.formContent.createDiv({cls:'superia-preferences-tabs',attr:{role:'tablist','aria-label':'Catégories de réglages'}});
    const body=this.formContent.createDiv({cls:'superia-preferences-body'}),id='superia-preferences-'+(++preferencesSequence);
    for(const [key,label] of [['conversation','Conversation'],['voice','Voix'],['server','Serveur']]){
      const button=nav.createEl('button',{text:label,type:'button',attr:{role:'tab',id:id+'-tab-'+key,'aria-controls':id+'-'+key}});
      const panel=body.createEl('section',{cls:'superia-preferences-section',attr:{role:'tabpanel',id:id+'-'+key,'aria-labelledby':id+'-tab-'+key}});
      this.sections[key]=panel;this.tabs.push({key,button,panel});
      button.onclick=()=>this.select(key);
      button.onkeydown=event=>{
        const current=this.tabs.findIndex(tab=>tab.key===key);let next;
        if(event.key==='ArrowRight')next=(current+1)%this.tabs.length;
        if(event.key==='ArrowLeft')next=(current+this.tabs.length-1)%this.tabs.length;
        if(event.key==='Home')next=0;if(event.key==='End')next=this.tabs.length-1;
        if(next!==undefined){event.preventDefault();this.select(this.tabs[next].key);this.tabs[next].button.focus?.();}
      };
    }
    this.formContent.createDiv({cls:'superia-preferences-footer'}).createEl('button',{text:'Terminer',type:'button'}).onclick=()=>this.close();
    this.select('conversation');
  }
  select(key){for(const tab of this.tabs){const active=tab.key===key;tab.panel.hidden=!active;tab.button.setAttribute?.('aria-selected',String(active));tab.button.tabIndex=active?0:-1;}this.selected=key;}
  onOpen(){this.contentEl.appendChild?.(this.formContent);this.opened=true;}
  onClose(){this.opened=false;this.view.settingsToggle?.focus?.();}
}

class SuperIAView extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.messages = []; this.sources = []; this.busy = false; this.closed = false; this.generation = 0; this.pendingHistoryId='';this.conversationId=''; this.conversationRevision=0; this.historyAvailable=true; }
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'MOTHER · MU-TH-UR 6000'; }
  getIcon() { return 'bot'; }
  async onOpen() {
    this.closed = false;this.lifecycle=(this.lifecycle || 0)+1;this.busy=false;this.resuming=false;this.readyTask=null;this.pendingTurn=null;this.plugin.views.add(this);
    const root = this.contentEl || this.containerEl.children[1];
    root.empty(); root.addClass('superia-bridge');
    root.oncopy=root.oncut=root.onpaste=event=>event.stopPropagation();
    root.onkeydown=event=>{if((event.ctrlKey || event.metaKey) && /^[cvx]$/i.test(event.key))event.stopPropagation();};
    this.root=root;
    const header = root.createDiv({ cls: 'superia-bridge-header' });
    const top=header.createDiv({cls:'superia-header-top'});
    top.createEl('span',{text:'W▾Y',cls:'superia-company-mark',attr:{title:'Nostromo · repère Weyland-Yutani', 'aria-label':'Repère Nostromo'}});
    this.modelDot=top.createEl('span',{text:'●',cls:'superia-model-dot',attr:{'aria-hidden':'true'}});
    this.model = top.createEl('select',{cls:'superia-quick-model',attr:{'aria-label':'Modèle actif',title:'Modèle actif'}});
    this.vaultStatus=top.createEl('small',{text:'COFFRE : NON VÉRIFIÉ',cls:'superia-vault-state',attr:{title:'Le statut sera confirmé lors de la recherche documentaire.'}});
    this.muteButton=top.createEl('button',{text:'🔊',type:'button',attr:{title:'Couper la voix','aria-label':'Couper la voix'}});
    this.muteButton.onclick=()=>{this.plugin.settings.voiceEnabled=!this.plugin.settings.voiceEnabled;this.stopVoice();this.refreshVoices();this.updateMuteButton();void this.plugin.savePreferences().catch(()=>this.status.setText('Réglage non enregistré.'));};
    this.clock=top.createEl('time',{cls:'superia-clock',attr:{'aria-label':'Heure locale'}});
    const tick=()=>this.clock.setText(new Date().toLocaleTimeString('fr-FR',{hour12:false}));tick();
    this.clockTimer=setInterval(tick,1000);this.clockTimer?.unref?.();
    const lower=header.createDiv({cls:'superia-header-bottom'});
    const identity=lower.createDiv({cls:'superia-identity'});
    identity.createEl('strong',{text:'MU-TH-UR 6000'});
    this.signal=identity.createEl('span',{text:'● CONNEXION',cls:'superia-terminal-telemetry',attr:{role:'status'}});
    const actions=lower.createDiv({cls:'superia-bridge-actions superia-main-actions'});
    const action=(icon,label)=>{const button=actions.createEl('button',{type:'button',attr:{title:label,'aria-label':label}});button.createEl('span',{text:icon,attr:{'aria-hidden':'true'}});button.createEl('span',{text:label,cls:'superia-action-label'});return button;};
    this.settingsToggle=action('⚙','Réglages');this.settingsToggle.setAttribute?.('aria-haspopup','dialog');
    this.historyButton=action('▤','Historique');this.historyButton.onclick=()=>new HistoryModal(this).open();
    this.tradingButton=action('◈','Trading');
    this.tradingButton.onclick=async()=>{try{const trader=this.app.plugins?.getPlugin?.('quant-trading');if(!trader?.activateView)throw new Error('Active le plugin Quant Trading pour ouvrir ce poste.');await trader.activateView();}catch(error){this.status.setText(error.message);}};
    this.clearButton=action('+','Nouveau');
    this.preferences=new PreferencesModal(this);
    this.settingsToggle.onclick=()=>this.preferences.open();
    const settings=this.preferences.sections.conversation;
    settings.createEl('h3',{text:'Conversation'});
    settings.createEl('p',{text:'Choisis le modèle et les informations qu’il peut consulter.',cls:'superia-setting-help'});
    this.modelSummary=settings.createEl('small',{cls:'superia-active-model',text:'Le modèle se choisit dans l’en-tête du terminal.'});
    const modelActions=settings.createDiv({cls:'superia-bridge-actions'});
    this.refreshModelsButton=modelActions.createEl('button',{text:'Actualiser les modèles',type:'button'});
    this.refreshModelsButton.onclick=()=>void this.loadModels(true);
    this.model.onchange = async () => {
      if(this.busy)return;
      await this.newConversation();this.updateModelSummary();
      this.plugin.settings.model = this.model.value; void this.plugin.savePreferences().catch(() => this.status.setText('Réglage non enregistré.'));
    };
    const options = settings.createDiv({ cls: 'superia-setting-options' });
    const contextLabel = options.createEl('label');
    this.context = contextLabel.createEl('input', { type: 'checkbox' }); this.context.checked = this.plugin.settings.useNotes !== false;
    contextLabel.createEl('span',{text:'Consulter mes notes'});
    contextLabel.createEl('small',{text:'Chercher des sources dans le coffre Obsidian.'});
    const memoryLabel = options.createEl('label');
    this.memory = memoryLabel.createEl('input', { type: 'checkbox' }); this.memory.checked = this.plugin.settings.useMemory !== false;
    memoryLabel.createEl('span',{text:'Utiliser ma mémoire'});
    memoryLabel.createEl('small',{text:'Retrouver les informations déjà validées.'});
    const thinkingLabel=options.createEl('label');this.thinking=thinkingLabel.createEl('input',{type:'checkbox'});this.thinking.checked=this.plugin.settings.thinking===true;
    thinkingLabel.createEl('span',{text:'Raisonnement du modèle'});
    thinkingLabel.createEl('small',{text:'Si compatible. La réponse peut prendre plus de temps.'});
    const saveContext = () => {
      this.plugin.settings.useNotes = this.context.checked;this.vaultStatus.setText(this.context.checked?'COFFRE : NON VÉRIFIÉ':'COFFRE : DÉSACTIVÉ'); this.plugin.settings.useMemory = this.memory.checked;this.plugin.settings.thinking=this.thinking.checked;
      void this.plugin.savePreferences().catch(() => this.status.setText('Réglage non enregistré.'));
    };
    this.context.onchange = saveContext; this.memory.onchange = saveContext;this.thinking.onchange=saveContext;
    settings.createEl('button',{text:'Gérer la mémoire',type:'button'}).onclick=()=>{this.preferences.close();new MemoryModal(this.plugin).open();};
    this.setupVoiceMonitor(root);
    this.setupVoice(this.preferences.sections.voice,this.voiceMonitorActions);this.updateMuteButton();
    this.setupServerPreferences(this.preferences.sections.server);
    this.status = root.createEl('p', { cls: 'superia-bridge-status', attr: { role: 'status', 'aria-live': 'polite' } });
    this.log = root.createDiv({ cls: 'superia-bridge-messages', attr: { role: 'log', 'aria-label': 'Discussion avec MOTHER' } });
    this.addMessage('assistant', 'MOTHER / MAMAN\nINTERFACE 2037 · EN ATTENTE DE REQUÊTE');
    const form = root.createEl('form', { cls: 'superia-bridge-composer' });
    this.prompt = form.createEl('textarea', { attr: { placeholder: 'MAMAN, …', 'aria-label': 'Message à MAMAN', rows: '2', required: '' } });
    this.prompt.oncontextmenu=event=>this.showTextMenu(event);
    this.prompt.onpaste=event=>event.stopPropagation();
    this.prompt.oninput = () => { this.prompt.style.height = 'auto'; this.prompt.style.height = Math.min(this.prompt.scrollHeight, 170) + 'px'; };
    const buttons = form.createDiv({ cls: 'superia-bridge-actions' });
    this.saveButton = buttons.createEl('button', { text: '📥 Inbox', type: 'button' }); this.saveButton.disabled = true;
    this.saveButton.onclick = () => void this.saveDraft();
    this.sendButton = buttons.createEl('button', { text: 'Envoyer ↵', type: 'submit' }); this.sendButton.disabled = false;
    form.createEl('small', { text: 'Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne', cls: 'superia-composer-hint' });
    this.clearButton.onclick = () => void this.newConversation();
    form.onsubmit = event => { event.preventDefault(); void this.sendMessage(); };
    this.prompt.onkeydown = event => {
      if(event.key==='Escape' && this.pendingTurn){this.cancelPendingTurn();event.preventDefault();return;}
      if(protectTextShortcut(event))return;
      if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing) { event.preventDefault(); void this.sendMessage(); }
    };
    this.applyConnectionState(this.plugin.connection);
    this.pendingHistoryId=this.plugin.settings.lastConversationId || '';
    await this.loadModels();
  }
  async resumeSavedConversation(){
    const id=this.pendingHistoryId,lifecycle=this.lifecycle;
    if(!id || this.closed || this.busy)return;
    try {await this.restoreConversation(id);if(this.closed || lifecycle!==this.lifecycle)return;this.pendingHistoryId='';}
    catch(error){
      if(this.closed || lifecycle!==this.lifecycle)return;
      if(error.network)throw error;
      this.pendingHistoryId='';if(error.status===404)this.historyAvailable=false;
      this.status.setText('Liaison établie · historique précédent indisponible. '+error.message);
    }
  }

  async newConversation() {
    if(this.busy)return;
    this.cancelPendingTurn();this.stopVoice(); this.readButton.disabled=true; this.messages=[]; this.sources=[];
    this.pendingHistoryId='';this.conversationId=''; this.conversationRevision=0; this.log.empty(); this.saveButton.disabled=true;
    this.plugin.settings.lastConversationId='';
    try { await this.plugin.savePreferences(); } catch { this.status.setText('La sélection de conversation n’a pas été enregistrée.'); }
  }
  async restoreConversation(id) {
    if(this.busy)throw new Error('Attends la fin de la réponse avant de changer de conversation.');
    const lifecycle=this.lifecycle;const data=await this.plugin.api('api/conversations/item?id='+encodeURIComponent(id));
    if(this.closed || lifecycle!==this.lifecycle)return;
    if(!Array.isArray(data.messages) || typeof data.id!=='string')throw new Error('Historique invalide.');
    this.stopVoice(); this.conversationId=data.id; this.conversationRevision=data.revision;
    this.messages=data.messages.map(message=>({role:message.role,content:message.content,sources:noteSources(message.sources),model:message.model || data.model || ''}));
    this.log.empty();
    for(const message of this.messages)this.addMessage(message.role,message.content,message.sources,message.model);
    const last=[...this.messages].reverse().find(message=>message.role==='assistant');
    this.sources=last?.sources || []; this.saveButton.disabled=!last; this.readButton.disabled=!last || !this.voiceAvailable();
    if(Array.from(this.model.options).some(option=>option.value===data.model))this.model.value=data.model;
    this.updateModelSummary();this.plugin.settings.model=this.model.value;
    this.plugin.settings.lastConversationId=data.id;
    await this.plugin.savePreferences();
    this.status.setText('Conversation reprise · '+data.title);
  }
  updateModelSummary(){this.modelSummary?.setText(this.model.value || 'Aucun modèle disponible');this.modelColor=getModelColor(this.model.value,this.plugin.settings.modelColors);setModelColor(this.root,this.modelColor);this.drawVoiceWave();}
  updateMuteButton(){if(this.voiceEnabled)this.voiceEnabled.checked=this.plugin.settings.voiceEnabled;this.muteButton?.setText(this.plugin.settings.voiceEnabled?'🔊':'🔇');const label=this.plugin.settings.voiceEnabled?'Couper la voix':'Activer la voix';this.muteButton?.setAttribute?.('title',label);this.muteButton?.setAttribute?.('aria-label',label);this.muteButton?.setAttribute?.('aria-pressed',String(!this.plugin.settings.voiceEnabled));}
  get connectionTimer(){return this.plugin.connection.timer;}
  get connectionAttempts(){return this.plugin.connection.attempts;}
  applyConnectionState(connection){
    if(this.closed || !this.sendButton)return;
    this.connected=connection.state==='connected';
    if(this.busy)return;
    this.refreshModelsButton.disabled=connection.state==='connecting';
    this.refreshModelsButton.setText(this.connected?'Actualiser les modèles':'Réessayer maintenant');
    if(this.connected){
      const previous=this.plugin.settings.model;
      this.model.empty();for(const model of connection.models)this.model.createEl('option',{value:model.name,text:model.name});
      if(Array.from(this.model.options).some(model=>model.value===previous))this.model.value=previous;
      this.updateModelSummary();this.signal.setText('● LIAISON ACTIVE');
      this.status.setText(connection.notice || 'Prêt · '+connection.models.length+' modèles disponibles');
      if(this.voiceEngine.value==='piper')void this.loadServerVoice();
    }else{
      this.signal.setText(connection.state==='offline'?'○ HORS LIGNE · REPRISE AUTOMATIQUE':'● CONNEXION…');
      this.status.setText(this.pendingTurn?'Question conservée · envoi automatique dès que le serveur répond. Échap pour annuler.':connection.state==='offline'?'Serveur indisponible · nouvel essai dans '+(connection.delay || 2)+' s. '+(connection.error?.message || ''):'Connexion au serveur et restauration du modèle…');
    }
    this.sendButton.disabled=!!this.pendingTurn;this.sendButton.setText(this.pendingTurn?'Question en attente…':'Envoyer ↵');
  }
  scheduleConnectionRetry(error){this.plugin.connection.retry(error);}
  async loadModels(force=false){
    if(this.closed || this.busy)return;
    this.applyConnectionState(this.plugin.connection);
    await this.plugin.connection.ensure(force);
    if(!this.closed && this.connected)await this.resumeAndDrain();
  }
  cancelPendingTurn(){
    this.pendingTurn=null;if(this.prompt)this.prompt.readOnly=false;
    if(this.sendButton && !this.closed){this.sendButton.disabled=this.busy;this.sendButton.setText('Envoyer ↵');}
  }
  async resumeAndDrain(){
    if(this.readyTask)return this.readyTask;
    if(this.closed || !this.connected || this.busy)return;
    const lifecycle=this.lifecycle;
    const task=Promise.resolve().then(async()=>{
      this.resuming=true;
      try {
        await this.resumeSavedConversation();
        if(this.closed || lifecycle!==this.lifecycle || !this.connected)return;
        this.resuming=false;
        if(this.pendingTurn && !this.busy){const text=this.pendingTurn;this.cancelPendingTurn();this.prompt.value=text;await this.sendMessage();}
      }catch(error){if(!this.closed && lifecycle===this.lifecycle){if(error.network)this.scheduleConnectionRetry(error);else this.status.setText(error.message);}}
      finally{if(lifecycle===this.lifecycle){this.resuming=false;if(this.readyTask===task)this.readyTask=null;}}
    });
    this.readyTask=task;return task;
  }
  setupServerPreferences(root) {
    root.createEl('h3',{text:'Serveur local'});
    root.createEl('p',{text:'Le terminal se connecte au démarrage et réessaie automatiquement après une coupure.',cls:'superia-setting-help'});
    const label=root.createEl('label',{text:'Adresse du serveur'});
    const input=label.createEl('input',{type:'url',value:this.plugin.settings.endpoint,attr:{spellcheck:'false'}});
    input.onkeydown=protectTextShortcut;input.onpaste=event=>event.stopPropagation();
    const feedback=root.createEl('p',{cls:'superia-setting-help',attr:{role:'status'}});
    const save=root.createEl('button',{text:'Enregistrer l’adresse',type:'button'});
    save.onclick=async()=>{save.disabled=true;try{await this.plugin.applyEndpoint(input.value);input.value=this.plugin.settings.endpoint;feedback.setText('Adresse enregistrée. Reprise automatique activée.');}catch(error){feedback.setText(error.message);}finally{save.disabled=false;}};
    root.createEl('small',{text:'SuperIA Bridge '+(this.plugin.manifest?.version || ''),cls:'superia-setting-help'});
    this.serverAddress=input;this.serverSave=save;
  }
  clipboardWindow(){return this.contentEl.ownerDocument?.defaultView || (typeof window!=='undefined'?window:undefined);}
  async copyText(text) {
    try{await accessClipboard('write',text,this.clipboardWindow());if(!this.closed)this.status.setText('Texte copié.');return true;}
    catch(error){if(!this.closed)this.status.setText(error.message);return false;}
  }
  async pasteText() {
    if(this.pasting || this.closed)return;
    this.pasting=true;
    try {
      const text=await accessClipboard('read',undefined,this.clipboardWindow());
      if(this.closed || !text)return;
      const input=this.prompt,start=input.selectionStart ?? input.value.length,end=input.selectionEnd ?? start;
      input.focus?.();input.setRangeText(text,start,end,'end');input.oninput?.();
    }catch(error){if(!this.closed)this.status.setText(error.message);}
    finally{this.pasting=false;}
  }
  showTextMenu(event, content) {
    if(typeof Menu!=='function')return;
    event.preventDefault();event.stopPropagation();
    const menu=new Menu(),input=this.prompt;
    const selected=()=>input.value.slice(input.selectionStart ?? 0,input.selectionEnd ?? 0);
    if(content){
      const selection=this.clipboardWindow()?.getSelection?.();
      const text=selection?.anchorNode && content.contains?.(selection.anchorNode)?selection.toString():content.textContent;
      menu.addItem(item=>item.setTitle('Copier').onClick(()=>this.copyText(text || '')));
    }else{
      menu.addItem(item=>item.setTitle('Copier').onClick(()=>this.copyText(selected())));
      menu.addItem(item=>item.setTitle('Couper').onClick(async()=>{const original=input.value,start=input.selectionStart,end=input.selectionEnd;if(await this.copyText(selected()) && input.value===original){input.setRangeText('',start,end,'end');input.oninput?.();}}));
      menu.addItem(item=>item.setTitle('Coller').onClick(()=>this.pasteText()));
      menu.addItem(item=>item.setTitle('Tout sélectionner').onClick(()=>{input.focus?.();input.select();}));
    }
    menu.showAtMouseEvent(event);
  }
  addMessage(role, text, sources = [], model = this.model?.value || this.plugin.settings.model) {
    const item=this.log.createDiv({cls:'superia-bridge-message '+role});
    if(role==='assistant')setModelColor(item,getModelColor(model,this.plugin.settings.modelColors));
    item.createEl('strong',{text:role==='user'?'> ÉQUIPAGE':'MOTHER / MAMAN'+(model?' · '+model:'')});
    const content=item.createEl('div',{text,cls:'superia-message-text',attr:{tabindex:'0'}});
    content.oncontextmenu=event=>this.showTextMenu(event,content);
    this.addSources(item,sources);this.log.scrollTop=this.log.scrollHeight;return {item,content};
  }
  addSources(item,sources) {
    const paths=noteSources(sources);
    if(paths.length) {
      const details=item.createEl('details',{cls:'superia-message-sources'});
      details.createEl('summary',{text:paths.length+' source(s) · ouvrir une note'});
      for(const path of paths)details.createEl('button',{text:path,type:'button'}).onclick=()=>void this.openSource(path);
    }
    this.log.scrollTop = this.log.scrollHeight;
  }
  async openSource(path) {
    if(!noteSources([path]).length)return;
    const file=this.app.vault.getAbstractFileByPath(path);
    if(!file || file.extension!=='md'){this.status.setText('Note absente de ce coffre : '+path+'. Vérifie la synchronisation Drive.');return;}
    try {await this.app.workspace.getLeaf(true).openFile(file);}
    catch {this.status.setText('Impossible d’ouvrir cette note : '+path);}
  }
  async sendMessage() {
    const text=this.prompt.value.trim();
    if(!text || this.busy || this.closed || this.pendingTurn)return;
    if(!this.connected || this.resuming || !this.model.value){
      this.pendingTurn=text;this.prompt.readOnly=true;this.sendButton.disabled=true;this.sendButton.setText('Question en attente…');
      this.signal.setText('● CONNEXION…');this.status.setText('Question conservée · envoi automatique dès que le serveur répond. Échap pour annuler.');
      void this.loadModels();return;
    }
    this.stopVoice();this.readButton.disabled=true;
    this.busy=true;this.root.setAttribute?.('aria-busy','true');this.vaultStatus.setText(this.context.checked?'COFFRE : VÉRIFICATION':'COFFRE : DÉSACTIVÉ');this.sendButton.disabled=true;this.saveButton.disabled=true;this.clearButton.disabled=true;this.historyButton.disabled=true;this.model.disabled=true;this.refreshModelsButton.disabled=true;
    this.messages.push({role:'user',content:text});this.addMessage('user',text);this.prompt.value='';
    if(this.prompt.style)this.prompt.style.height='auto';
    const reply=this.addMessage('assistant','Chargement du modèle et préparation de la réponse…');
    let answer='',phase='Chargement du modèle et préparation de la réponse',signal='PRÉPARATION',lastActivity='';const started=Date.now();
    const activity=()=>{
      if(this.closed)return;
      const summary=phase+' · '+Math.floor((Date.now()-started)/1000)+' s';
      if(summary!==lastActivity){this.signal.setText('● '+signal);this.status.setText(summary);lastActivity=summary;}
      if(!answer)reply.content.setText(phase.endsWith('…')?phase:phase+'…');
    };
    activity();this.activityTimer=setInterval(activity,1000);
    try {
      if(!this.conversationId && this.historyAvailable){
        try {
          const conversation=await this.plugin.api('api/conversations',{model:this.model.value});
          if(typeof conversation.id!=='string')throw new Error('Historique invalide renvoyé par le serveur.');
          this.conversationId=conversation.id;this.conversationRevision=conversation.revision;
          this.plugin.settings.lastConversationId=conversation.id;await this.plugin.savePreferences();
        }catch(error){if(error.status===404)this.historyAvailable=false;else throw error;}
      }
      if(this.closed)return;
      const data=await this.plugin.streamChat({provider:'ollama',model:this.model.value,maxTokens:this.thinking.checked?4096:2048,think:this.thinking.checked,vaultContext:this.context.checked,memoryContext:this.memory.checked,messages:this.messages.slice(-12).map(message=>({role:message.role,content:message.content.slice(0,8000)})),conversationId:this.historyAvailable?this.conversationId:undefined,conversationRevision:this.historyAvailable?this.conversationRevision:undefined},event=>{
        if(this.closed)return;
        if(event.type==='thinking'){phase='Le modèle réfléchit';signal='RÉFLEXION';}
        else if(event.type==='status'){phase=event.message || 'Le modèle travaille';signal=event.phase==='tool'?'OUTIL EN COURS':event.phase==='writing'?'RÉDACTION':'PRÉPARATION';}
        else if(event.type==='tool'){phase='Outil '+event.name+' · '+event.status;signal='OUTIL';}
        else if(event.type==='reset'){answer='';phase='Préparation de la suite';signal='PRÉPARATION';}
        else if(event.type==='delta'){answer+=String(event.text || '');reply.content.setText(answer);phase='La réponse s’écrit';signal='RÉDACTION';this.log.scrollTop=this.log.scrollHeight;}
        activity();
      },request=>{this.chatRequest=request;});
      if(data.conversation?.id===this.conversationId)this.conversationRevision=data.conversation.revision;
      if(this.closed)return;
      if(!data.message)throw new Error('Le modèle a répondu sans texte.');
      answer=data.message;reply.content.setText(answer);this.sources=noteSources(data.sources);this.addSources(reply.item,this.sources);
      this.messages.push({role:'assistant',content:answer,sources:this.sources,model:this.model.value});
      this.vaultStatus.setText(data.warnings?.length?'COFFRE : INDISPONIBLE':this.context.checked?'COFFRE : ACTIF':'COFFRE : DÉSACTIVÉ');
      this.status.setText((data.truncated?'Réponse incomplète · limite de génération atteinte':data.conversation?'Conversation enregistrée':'Réponse reçue · historique non disponible sur le serveur')+(this.sources.length?' · '+this.sources.length+' source(s)':'')+' · '+Math.floor((Date.now()-started)/1000)+' s'+(data.warnings?.length?' · '+data.warnings.join(' · '):''));
      this.signal.setText(data.truncated?'○ RÉPONSE INCOMPLÈTE':'● RÉPONSE TERMINÉE');
      this.saveButton.disabled=false;this.readButton.disabled=!this.voiceAvailable();
      if(this.autoVoice.checked)void this.speak(answer);
    }catch(error){
      if(!this.closed){
        if(answer)reply.content.setText(answer+'\n\n[Réponse interrompue : '+error.message+']');else reply.item.remove();
        this.signal.setText('○ RÉPONSE INTERROMPUE');this.vaultStatus.setText(this.context.checked?'COFFRE : NON VÉRIFIÉ':'COFFRE : DÉSACTIVÉ');this.status.setText(error.message);this.messages.pop();this.prompt.value=text;
        if(error.network || error.status===502 || error.status===503){this.connected=false;this.scheduleConnectionRetry(error);}
      }
    }finally{
      clearInterval(this.activityTimer);this.chatRequest=null;this.busy=false;this.root.setAttribute?.('aria-busy','false');
      if(!this.closed){this.sendButton.disabled=false;this.clearButton.disabled=false;this.historyButton.disabled=false;this.model.disabled=false;this.refreshModelsButton.disabled=false;}
    }
  }
  async saveDraft() {
    const answer=[...this.messages].reverse().find(message=>message.role==='assistant');
    if(!answer)return;
    const modal=new Modal(this.app);modal.contentEl.addClass('superia-terminal-modal');
    modal.contentEl.createEl('h2',{text:'Créer une note dans Inbox'});
    let title='Note issue du chat Obsidian';
    new Setting(modal.contentEl).setName('Titre de la note').addText(field=>field.setValue(title).onChange(value=>{title=value;}));
    const status=modal.contentEl.createEl('p',{attr:{role:'status'}});
    let saving=false;
    new Setting(modal.contentEl).addButton(button=>button.setButtonText('Enregistrer dans Inbox').setCta().onClick(async()=>{
      try {
        if(saving)return;
        if(!title.trim()){status.setText('Choisis un titre.');return;}
        saving=true;
        const result=await this.plugin.api('api/vault/draft',{title:title.trim(),content:answer.content,sources:noteSources(answer.sources || this.sources)});
        this.status.setText('Brouillon créé : '+result.path);modal.close();
      } catch(error){saving=false;status.setText(error.message);}
    }));
    modal.open();
  }
  setupVoiceMonitor(root) {
    this.voiceMonitor=root.createDiv({cls:'superia-voice-monitor'});
    this.voiceMonitorActions=this.voiceMonitor.createDiv({cls:'superia-voice-controls'});
    this.waveCanvas=this.voiceMonitor.createEl('canvas',{attr:{width:'640',height:'64','aria-hidden':'true'}});
    this.waveState=this.voiceMonitor.createEl('span',{text:'VEILLE',cls:'superia-wave-state',attr:{role:'status','aria-live':'polite'}});
    const volumeLabel=this.voiceMonitorActions.createEl('label',{cls:'superia-volume',text:'Volume'});
    this.volumeInput=volumeLabel.createEl('input',{type:'range',attr:{min:'0',max:'100',step:'1','aria-label':'Volume de la voix'}});
    this.volumeInput.value=String(this.plugin.settings.voiceVolume);
    this.volumeValue=volumeLabel.createEl('output',{text:this.volumeInput.value+' %'});
    this.volumeInput.oninput=()=>{
      const value=Math.max(0,Math.min(100,Number(this.volumeInput.value)||0));
      this.plugin.settings.voiceVolume=value;this.volumeValue.setText(value+' %');
      if(this.audio)this.audio.volume=value/100;
      if(this.utterance){this.utterance.volume=value/100;if(value===0)this.stopVoice();}
    };
    this.volumeInput.onchange=()=>void this.plugin.savePreferences().catch(()=>this.status.setText('Volume non enregistré.'));
    this.drawVoiceWave();
  }
  drawVoiceWave() {
    const canvas=this.waveCanvas,ctx=canvas?.getContext?.('2d');
    if(!ctx)return;
    const width=canvas.width,height=canvas.height,mid=height/2;
    ctx.clearRect(0,0,width,height);ctx.strokeStyle='#254832';ctx.lineWidth=1;
    ctx.beginPath();for(let x=0;x<=width;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,height);}ctx.moveTo(0,mid);ctx.lineTo(width,mid);ctx.stroke();
    ctx.beginPath();ctx.strokeStyle=this.voiceColor || this.modelColor || '#39ff9e';ctx.lineWidth=2;
    const pcm=this.voicePcm;
    for(let i=0;i<320;i++){
      let value=0;
      if(pcm && this.audio && !this.audio.paused){
        const frame=Math.floor((this.audio.currentTime+i/319*0.08)*pcm.rate);
        if(frame<pcm.frames){
          for(let channel=0;channel<pcm.channels;channel++)value+=pcm.view.getInt16(pcm.offset+frame*pcm.align+channel*2,true)/32768;
          value/=pcm.channels;
        }
      }
      const x=i/319*width,y=mid-value*(height*.44);
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  readVoicePcm(bytes) {
    // Piper produit du WAV PCM 16 bits ; les autres formats gardent la lecture audio.
    if(bytes.length<44 || String.fromCharCode(...bytes.slice(8,12))!=='WAVE')return null;
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let format,data;
    for(let offset=12;offset+8<=bytes.length;){
      const name=String.fromCharCode(...bytes.slice(offset,offset+4)),size=view.getUint32(offset+4,true),start=offset+8;
      if(start+size>bytes.length)return null;
      if(name==='fmt ' && size>=16)format={codec:view.getUint16(start,true),channels:view.getUint16(start+2,true),rate:view.getUint32(start+4,true),align:view.getUint16(start+12,true),bits:view.getUint16(start+14,true)};
      if(name==='data')data={offset:start,size};
      offset=start+size+(size%2);
    }
    if(!format || !data || format.codec!==1 || format.bits!==16 || format.channels<1 || format.channels>8 || format.rate<1 || format.align!==format.channels*2)return null;
    return {...format,offset:data.offset,frames:Math.floor(data.size/format.align),view};
  }
  setVoiceMonitor(state) {
    if(!this.waveState)return;
    this.waveState.setText(state);this.waveState.setAttribute?.('title',state);this.voiceMonitor.setAttribute?.('data-state',['EN VEILLE','VEILLE'].includes(state)?'idle':'active');
  }
  startVoiceWave() {
    if(this.closed || !this.audio || !this.voicePcm)return;
    if(this.waveFrame!==undefined && typeof window?.cancelAnimationFrame==='function')window.cancelAnimationFrame(this.waveFrame);
    this.waveFrame=undefined;
    this.setVoiceMonitor('SYNTHÈSE VOCALE');
    if(typeof window?.requestAnimationFrame!=='function')return;
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(reduced){this.setVoiceMonitor('LECTURE · ANIMATION RÉDUITE');return;}
    const draw=time=>{
      if(this.closed || !this.audio || !this.voicePcm)return;
      if(!this.waveLastFrame || time-this.waveLastFrame>=33){this.drawVoiceWave();this.waveLastFrame=time;}
      this.waveFrame=window.requestAnimationFrame(draw);
    };
    this.waveFrame=window.requestAnimationFrame(draw);
  }
  stopVoiceWave() {
    if(this.waveFrame!==undefined && typeof window?.cancelAnimationFrame==='function')window.cancelAnimationFrame(this.waveFrame);
    this.waveFrame=undefined;this.waveLastFrame=0;this.voicePcm=null;
    this.setVoiceMonitor('VEILLE');this.drawVoiceWave();
  }
  setupVoice(root, actionsRoot) {
    root.createEl('h3',{text:'Voix de bord'});
    root.createEl('p',{text:'La lecture se fait sur cet appareil. Le volume reste accessible sous l’onde.',cls:'superia-setting-help'});
    const panel = root.createDiv({ cls: 'superia-terminal-voice' });
    const enabled=panel.createEl('label',{text:'Activer la voix '});
    this.voiceEnabled=enabled.createEl('input',{type:'checkbox'});this.voiceEnabled.checked=this.plugin.settings.voiceEnabled;
    this.voiceEnabled.onchange=()=>{this.plugin.settings.voiceEnabled=this.voiceEnabled.checked;if(!this.voiceEnabled.checked)this.stopVoice();this.refreshVoices();this.updateMuteButton();void this.plugin.savePreferences().catch(()=>{});};
    const serverLabel=panel.createEl('label',{text:'Voix installée sur le serveur'});
    this.serverVoiceSelect=serverLabel.createEl('select');
    this.serverVoiceSelect.onchange=()=>{this.stopVoice();this.plugin.settings.serverVoice=this.serverVoiceSelect.value;void this.plugin.savePreferences().catch(()=>{});};
    const engineLabel = panel.createEl('label', { text: 'Moteur vocal' });
    this.voiceEngine = engineLabel.createEl('select');
    this.voiceEngine.createEl('option', { value: 'piper', text: 'Piper · voix du serveur' });
    this.voiceEngine.createEl('option', { value: 'device', text: 'Voix locale de cet appareil' });
    this.voiceEngine.value = this.plugin.settings.voiceEngine;
    this.voiceEngine.onchange = () => {
      this.stopVoice(); this.plugin.settings.voiceEngine = this.voiceEngine.value;
      void this.plugin.savePreferences().catch(() => {}); this.refreshVoices(); void this.loadServerVoice();
    };
    const toneLabel=panel.createEl('label',{text:'Ambiance vocale'});
    this.voiceTone=toneLabel.createEl('select');
    this.voiceTone.createEl('option',{value:'terminal',text:'Voix de bord · grave et posée'});
    this.voiceTone.createEl('option',{value:'natural',text:'Naturelle'});
    this.voiceTone.value=this.plugin.settings.voiceTone;
    this.voiceTone.onchange=()=>{this.stopVoice();this.plugin.settings.voiceTone=this.voiceTone.value;void this.plugin.savePreferences().catch(()=>{});};
    const rateLabel = panel.createEl('label', { text: 'Débit de la voix' });
    this.voiceRate = rateLabel.createEl('select');
    for (const [value, text] of [['0.8', 'Lent'], ['0.9', 'Calme'], ['1', 'Normal'], ['1.15', 'Rapide']]) this.voiceRate.createEl('option', { value, text });
    this.voiceRate.value = String(this.plugin.settings.voiceRate);
    this.voiceRate.onchange = () => {
      this.plugin.settings.voiceRate = Number(this.voiceRate.value);
      void this.plugin.savePreferences().catch(() => {});
    };
    const row = panel.createDiv({ cls: 'superia-bridge-actions' });
    const label = row.createEl('label');
    this.autoVoice = label.createEl('input', { type: 'checkbox' }); this.autoVoice.checked = this.plugin.settings.autoVoice;
    label.appendText(' Lecture vocale auto');
    this.autoVoice.onchange = () => {this.plugin.settings.autoVoice=this.autoVoice.checked;if(!this.autoVoice.checked)this.stopVoice();void this.plugin.savePreferences().catch(()=>{});};
    this.readButton = (actionsRoot || row).createEl('button', { text: 'Écouter', type: 'button', attr:{'aria-label':'Lire la dernière réponse'} });
    this.readButton.disabled = true;
    this.readButton.onclick = () => {
      const last = [...this.messages].reverse().find(item => item.role === 'assistant');
      if (last) void this.speak(last.content);
    };
    this.stopButton = (actionsRoot || row).createEl('button', { text: 'Stop', type: 'button' });
    this.stopButton.disabled = true; this.stopButton.hidden=true; this.stopButton.onclick = () => this.stopVoice();
    const test=panel.createEl('button',{text:'Tester la voix',type:'button'});test.onclick=()=>void this.speak('Ordinateur de bord prêt. Canal vocal opérationnel.');
    this.pauseButton=panel.createEl('button',{text:'Pause',type:'button'});this.pauseButton.disabled=true;
    this.pauseButton.onclick=async()=>{
      const audio=this.audio;if(!audio)return;
      try{if(audio.paused){await audio.play();this.pauseButton.setText('Pause');}else{audio.pause();if(this.waveFrame)window.cancelAnimationFrame?.(this.waveFrame);this.waveFrame=undefined;this.pauseButton.setText('Reprendre');this.setVoiceMonitor('PAUSE');}}
      catch{this.stopVoice();this.voiceState.setText('Reprise audio impossible.');}
    };
    // Les identifiants de sortie restent sur ce poste, jamais dans les réglages synchronisés.
    if(typeof window!=='undefined' && window.Audio?.prototype?.setSinkId && window.navigator?.mediaDevices?.enumerateDevices){
      const outputLabel=panel.createEl('label',{text:'Sortie audio de cet appareil'});this.outputSelect=outputLabel.createEl('select');
      this.outputSelect.createEl('option',{value:'',text:'Sortie système par défaut'});
      void window.navigator.mediaDevices.enumerateDevices().then(devices=>{if(this.closed)return;for(const device of devices.filter(d=>d.kind==='audiooutput' && d.deviceId!=='default'))this.outputSelect.createEl('option',{value:device.deviceId,text:device.label || 'Sortie audio'});
        try{const selected=window.localStorage?.getItem('superia.audioOutput');if(devices.some(d=>d.kind==='audiooutput' && d.deviceId===selected))this.outputSelect.value=selected;}catch{}
      }).catch(()=>{});
      this.outputSelect.onchange=async()=>{try{if(this.audio)await this.audio.setSinkId(this.outputSelect.value);window.localStorage?.setItem('superia.audioOutput',this.outputSelect.value);}catch{this.voiceState.setText('Cette sortie audio n’est pas accessible.');}};
    }
    this.voiceSelect = panel.createEl('select', { attr: { 'aria-label': 'Voix française locale' } });
    this.voiceSelect.onchange = () => this.stopVoice();
    this.voiceState = panel.createEl('small', { text: 'Détection des voix locales…', attr: { role: 'status', 'aria-live': 'polite' } });
    this.serverVoiceAvailable = false; this.speechGeneration = 0;
    this.localVoices = [];
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    this.Utterance = typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : undefined;
    this.voiceChanged = () => this.refreshVoices();
    this.synth?.addEventListener?.('voiceschanged', this.voiceChanged);
    this.refreshVoices();
  }
  refreshVoices() {
    if (this.closed) return;
    const previous = this.voiceSelect.value;
    try { this.localVoices = this.synth && this.Utterance ? this.synth.getVoices().filter(voice => voice.localService === true && /^fr(?:[-_]|$)/i.test(voice.lang)) : []; }
    catch { this.localVoices = []; }
    this.voiceSelect.empty();
    this.localVoices.forEach((voice, index) => this.voiceSelect.createEl('option', { value: String(index), text: voice.name + ' · ' + voice.lang }));
    if (previous !== '' && this.localVoices[Number(previous)]) this.voiceSelect.value = previous;
    const available = this.voiceAvailable();
    this.serverVoiceSelect.hidden=this.voiceEngine.value!=='piper';this.serverVoiceSelect.disabled=!available;
    this.voiceSelect.hidden = this.voiceEngine.value !== 'device';
    this.voiceSelect.disabled = !this.localVoices.length; this.autoVoice.disabled = !available;
    this.readButton.disabled = !available || !this.messages.some(item => item.role === 'assistant');
    this.voiceState.setText(this.voiceEngine.value === 'piper' ? (available ? 'Piper · voix française du serveur prête' : 'Piper indisponible sur le serveur · réessaie après installation') : (available ? 'Voix française locale prête' : 'Aucune voix française locale disponible sur cet appareil'));
    if (!available) { this.autoVoice.checked = this.plugin.settings.autoVoice; this.stopVoice(); }
  }
  voiceAvailable() { if(!this.plugin.settings.voiceEnabled)return false;return this.voiceEngine.value === 'piper' ? this.serverVoiceAvailable : this.localVoices.length > 0; }
  async loadServerVoice() {
    try {
      const status = await this.plugin.api('api/speech/status');
      if (this.closed) return;
      this.serverVoiceAvailable = status.available === true;
      const voices=Array.isArray(status.voices)?status.voices.filter(item=>item && typeof item.id==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(item.id)):[];
      this.serverVoiceSelect.empty();for(const voice of voices)this.serverVoiceSelect.createEl('option',{value:voice.id,text:voice.label || voice.id});
      const selected=voices.find(item=>item.id===this.plugin.settings.serverVoice)?.id || voices.find(item=>item.id===status.voice)?.id || voices[0]?.id || '';
      this.serverVoiceSelect.value=selected;if(selected!==this.plugin.settings.serverVoice){this.plugin.settings.serverVoice=selected;void this.plugin.savePreferences().catch(()=>{});}
    } catch { this.serverVoiceAvailable = false; }
    if (!this.closed) this.refreshVoices();
  }
  async speak(text, model = [...this.messages].reverse().find(item=>item.role==='assistant')?.model || this.model?.value) {
    const color=getModelColor(model,this.plugin.settings.modelColors);
    if(!this.voiceAvailable())return;
    if (this.voiceEngine.value === 'piper') { await this.speakServer(text,color); return; }
    const voice = this.localVoices[Number(this.voiceSelect.value) || 0];
    if (!voice || voice.localService !== true || !this.synth || !this.Utterance) return;
    this.stopVoice();this.voiceColor=color;
    // Garder une référence à l’énoncé jusqu’à sa fin ; ne jamais sélectionner une voix distante.
    const clean = text.replace(/```[\s\S]*?```/g, ' [bloc de code omis] ').replace(/https?:\/\/\S+/g, '').replace(/[#*_`]/g, '').slice(0, 4000);
    const utterance = new this.Utterance(clean);
    utterance.voice = voice; utterance.lang = voice.lang; utterance.rate = Number(this.voiceRate.value) || 0.9; utterance.pitch = this.voiceTone.value==='terminal'?0.65:1; utterance.volume = this.plugin.settings.voiceVolume/100;
    this.utterance = utterance; this.stopButton.disabled = false; this.stopButton.hidden=false;
    this.voiceState.setText('TRANSMISSION VOCALE · synthèse locale');
    utterance.onstart=()=>{if(this.utterance===utterance)this.setVoiceMonitor('LECTURE · VOIX SYSTÈME');};
    utterance.onend = () => { if (this.utterance === utterance) { this.utterance = null; this.stopVoiceWave(); this.stopButton.disabled = true; this.stopButton.hidden=true; this.voiceState.setText('TRANSMISSION VOCALE TERMINÉE'); } };
    utterance.onerror = () => { if (this.utterance === utterance) { this.utterance = null; this.stopVoiceWave(); this.stopButton.disabled = true; this.stopButton.hidden=true; this.voiceState.setText('Lecture impossible : vérifie la voix et la sortie audio du poste.'); } };
    try { this.synth.speak(utterance); }
    catch { utterance.onerror(); }
  }
  async speakServer(text, color = this.modelColor) {
    this.stopVoice();this.voiceColor=color;
    const generation = this.speechGeneration;
    this.stopButton.disabled = false; this.stopButton.hidden=false;
    this.voiceState.setText('Piper prépare la voix…');this.setVoiceMonitor('PRÉPARATION AUDIO');
    try {
      const data = await this.plugin.api('api/speech', { text: text.slice(0, 4000), rate: Number(this.voiceRate.value) || 0.9, ...(this.plugin.settings.serverVoice?{voice:this.plugin.settings.serverVoice}:{}) });
      if (this.closed || generation !== this.speechGeneration) return;
      if (data.mimeType !== 'audio/wav' || typeof data.audio !== 'string' || data.audio.length > 12 * 1024 * 1024) throw new Error('Réponse audio invalide.');
      const bytes = Uint8Array.from(atob(data.audio), char => char.charCodeAt(0));
      if (bytes.length < 44 || String.fromCharCode(...bytes.slice(0, 4)) !== 'RIFF') throw new Error('Audio WAV invalide.');
      const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
      this.audioUrl = objectUrl;
      this.audio = new window.Audio(objectUrl);
      this.audio.volume = this.plugin.settings.voiceVolume/100;
      if(this.outputSelect?.value && this.audio.setSinkId)await this.audio.setSinkId(this.outputSelect.value);
      if(this.closed || generation!==this.speechGeneration)return;
      this.pauseButton.disabled=false;this.pauseButton.setText('Pause');
      this.audio.playbackRate=this.voiceTone.value==='terminal'?0.92:1;
      this.audio.preservesPitch=this.voiceTone.value!=='terminal';
      this.voicePcm=this.readVoicePcm(bytes);
      this.audio.onplaying=()=>{if(generation===this.speechGeneration){if(this.voicePcm)this.startVoiceWave();else this.setVoiceMonitor('LECTURE · AUDIO');}};
      const complete = () => {
        if (generation !== this.speechGeneration) return;
        this.stopVoice(); this.voiceState.setText('Lecture terminée');
      };
      this.audio.onended = complete;
      this.audio.onerror = () => { complete(); this.voiceState.setText('Lecture impossible : vérifie la sortie audio.'); };
      await this.audio.play();
      if (!this.closed && generation === this.speechGeneration) this.voiceState.setText('Piper · lecture sur cet appareil');
    } catch (error) {
      if (!this.closed && generation === this.speechGeneration) { this.stopVoice(); this.voiceState.setText(error.message); }
    }
  }
  stopVoice() {
    this.speechGeneration++;this.voiceColor=null;this.stopVoiceWave();
    if(this.pauseButton){this.pauseButton.disabled=true;this.pauseButton.setText('Pause');}
    if (this.audio) { this.audio.onended = null; this.audio.onerror = null; this.audio.onplaying=null; this.audio.pause(); this.audio = null; }
    if (this.audioUrl) { URL.revokeObjectURL(this.audioUrl); this.audioUrl = null; }
    if (this.utterance) { this.utterance = null; this.synth?.cancel(); }
    if (this.stopButton) {this.stopButton.disabled = true;this.stopButton.hidden=true;}
  }
  onClose() {
    this.closed = true; this.generation++;this.lifecycle=(this.lifecycle || 0)+1;this.pendingTurn=null;this.resuming=false;this.readyTask=null;this.stopVoice();
    this.preferences?.close();
    clearInterval(this.clockTimer);clearInterval(this.activityTimer);this.chatRequest?.destroy(new Error('Panneau fermé.'));
    this.synth?.removeEventListener?.('voiceschanged', this.voiceChanged);
    this.plugin.views?.delete(this);this.plugin.connection.release();
  }
}

class SuperIASettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    this.containerEl.empty(); this.containerEl.createEl('h2', { text: 'MOTHER · MU-TH-UR 6000' });
    const feedback = this.containerEl.createEl('p', { attr: { role: 'status' } });
    let endpoint = this.plugin.settings.endpoint;
    new Setting(this.containerEl).setName('Adresse du serveur Super IA').setDesc('Adresse de l’entrée Obsidian suivie de /ia/. Sur le poste serveur, http://127.0.0.1:3210/ fonctionne aussi. Aucun secret dans cette adresse.')
      .addText(t => t.setValue(endpoint).onChange(value => { endpoint = value; }))
      .addButton(b => b.setButtonText('Enregistrer').onClick(async () => {
        try {
          await this.plugin.applyEndpoint(endpoint);
          feedback.setText('Adresse enregistrée. Résultat de la vérification dans le panneau.');
        } catch (error) { feedback.setText(error.message); }
      }));
  }
}

class SuperIABridge extends Plugin {
  async onload() {
    this.views = new Set();
    const data = await this.loadData();
    try { this.settings = { endpoint: normalizeEndpoint(data?.endpoint || DEFAULT_ENDPOINT) }; }
    catch { this.settings = { endpoint: DEFAULT_ENDPOINT }; }
    Object.assign(this.settings, { voiceEnabled: data?.voiceEnabled!==false, autoVoice: data?.autoVoice===true, serverVoice: typeof data?.serverVoice==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(data.serverVoice)?data.serverVoice:'', voiceVolume: Number.isFinite(data?.voiceVolume)?Math.max(0,Math.min(100,data.voiceVolume)):80, voiceTone: data?.voiceTone==='natural'?'natural':'terminal', voiceEngine: data?.voiceEngine === 'device' ? 'device' : 'piper', voiceRate: [0.8,0.9,1,1.15].includes(data?.voiceRate) ? data.voiceRate : 0.9, thinking: data?.thinking===true, useNotes: data?.useNotes !== false, useMemory: data?.useMemory !== false, model: typeof data?.model === 'string' ? data.model.slice(0,180) : '', lastConversationId: typeof data?.lastConversationId==='string' && /^[a-f0-9-]{36}$/.test(data.lastConversationId) ? data.lastConversationId : '' });
    this.settings.modelColors=Object.fromEntries(Object.entries(data?.modelColors || {}).filter(([name,color])=>name.length<=180 && /^#[0-9a-f]{6}$/i.test(color)));
    this.connection=new BackendConnection(this);
    this.networkOnline=()=>{if(![...this.views].some(view=>view.busy))void this.connection.ensure(true);};
    if(typeof window!=='undefined')window.addEventListener?.('online',this.networkOnline);
    this.app.workspace.onLayoutReady?.(()=>void this.connection.ensure());
    void this.connection.ensure();
    this.registerView(VIEW_TYPE, leaf => { const view = new SuperIAView(leaf, this); this.views.add(view); return view; });
    this.addRibbonIcon('bot', 'Ouvrir MOTHER / MAMAN', () => this.activateView());
    this.addCommand({ id: 'open-superia', name: 'Ouvrir MOTHER / MAMAN', callback: () => this.activateView() });
    this.addSettingTab(new SuperIASettingTab(this.app, this));
  }
  async applyEndpoint(input) {
    const endpoint=normalizeEndpoint(input);
    if([...this.views].some(view=>view.busy))throw new Error('Attends la fin de la réponse avant de modifier l’adresse.');
    const previous=this.settings.endpoint;
    this.settings.endpoint=endpoint;
    try{await this.savePreferences();}
    catch(error){this.settings.endpoint=previous;throw error;}
    this.connection.reset();await this.connection.ensure(true);await Promise.all([...this.views].filter(view=>!view.closed).map(view=>view.loadModels()));
  }
  async savePreferences() {const snapshot={...this.settings};const pending=(this.preferenceSave || Promise.resolve()).catch(()=>{}).then(()=>this.saveData(snapshot));this.preferenceSave=pending;await pending;}
  async request(path, body, callbacks = {}) {
    const base=normalizeEndpoint(this.settings.endpoint),url=new URL(path,base);
    return new Promise((resolve,reject)=>{
      let settled=false,text='',size=0,ended=false,deadline;
      const fail=error=>{if(!settled){settled=true;clearTimeout(deadline);reject(error instanceof Error?error:new Error(String(error)));}};
      let request;
      try {
        const http=require(url.protocol==='https:'?'https':'http');
        request=http.request(url.href,{method:body===undefined?'GET':'POST',headers:{Accept:callbacks.chunk?'text/event-stream':'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})}},response=>{
          response.setEncoding('utf8');
          callbacks.headers?.(response);
          response.on('data',chunk=>{
            if(settled)return;
            try {
              size+=new TextEncoder().encode(chunk).byteLength;
              if(size>12*1024*1024)throw new Error('Réponse du serveur trop volumineuse.');
              text+=chunk;callbacks.chunk?.(chunk);
            }catch(error){fail(error);request.destroy();}
          });
          response.on('error',error=>fail(error));
          response.on('aborted',()=>{const error=new Error('Réponse interrompue par le serveur.');error.network=true;fail(error);});
          response.on('close',()=>{if(!ended)fail(new Error('Réponse interrompue avant la fin.'));});
          response.on('end',()=>{ended=true;if(!settled){settled=true;clearTimeout(deadline);resolve({status:response.statusCode,text,headers:response.headers});}});
        });
        request.on('error',error=>{const failure=new Error('Serveur Super IA injoignable ('+(error.code || error.message || 'réseau')+').');failure.network=true;fail(failure);});
        request.setTimeout(callbacks.timeoutMs || 190000,()=>request.destroy(new Error('Le serveur ne répond plus.')));
        if(callbacks.timeoutMs){deadline=setTimeout(()=>request.destroy(new Error('Délai de contact du serveur dépassé.')),callbacks.timeoutMs);deadline?.unref?.();}
        callbacks.request?.(request);
        request.end(body===undefined?undefined:JSON.stringify(body));
      }catch(error){fail(error);request?.destroy();}
    });
  }
  async api(path, body, options={}) {
    const response=await this.request(path,body,options);
    let result;try{result=JSON.parse(response.text);}catch{result={};}
    if(response.status<200 || response.status>=300){const error=new Error(result?.error?.message || result?.error || 'Erreur du serveur HTTP '+response.status);error.status=response.status;throw error;}
    if(!result || typeof result!=='object' || !response.text.trim())throw new Error('Réponse API invalide. Vérifie l’adresse du serveur.');
    return result;
  }
  async streamChat(body, event, onRequest) {
    let buffer='',sse=false,done=false,error='',message='',sources=[],warnings=[],conversation=null,truncated=false;
    const consume=value=>{
      if(value.type==='error')error=String(value.error || 'Erreur du modèle.');
      if(value.type==='reset')message='';
      if(value.type==='delta')message+=String(value.text || '');
      if(value.type==='sources')sources=noteSources(value.sources);
      if(value.type==='warning')warnings.push(String(value.message || 'Coffre indisponible.'));
      if(value.type==='conversation')conversation=value.conversation;
      if(value.type==='truncated')truncated=true;
      if(value.type==='done')done=true;
      event(value);
    };
    const response=await this.request('api/chat?stream=1',body,{
      request:onRequest,
      headers:value=>{sse=value.statusCode===200 && String(value.headers['content-type'] || '').includes('text/event-stream');},
      chunk:chunk=>{
        if(!sse)return;
        buffer=(buffer+chunk).replace(/\r\n/g,'\n');
        let cut;
        while((cut=buffer.indexOf('\n\n'))>=0){
          const block=buffer.slice(0,cut);buffer=buffer.slice(cut+2);
          for(const line of block.split('\n'))if(line.startsWith('data:'))consume(JSON.parse(line.slice(5).trim()));
        }
        if(buffer.length>256000)throw new Error('Événement du flux trop volumineux.');
      },
    });
    if(!sse){
      let data;try{data=JSON.parse(response.text);}catch{throw new Error('Réponse du serveur invalide.');}
      if(response.status<200 || response.status>=300){const failure=new Error(data?.error?.message || data?.error || 'Erreur HTTP '+response.status);failure.status=response.status;throw failure;}
      if(typeof data.message!=='string')throw new Error('Le modèle n’a pas renvoyé de réponse.');
      consume({type:'sources',sources:data.sources || []});consume({type:'delta',text:data.message});
      return data;
    }
    if(error)throw new Error(error);
    if(!done)throw new Error('Flux interrompu avant la fin de la réponse.');
    return {message:message.trim(),sources,warnings,conversation,truncated};
  }
  async activateView() {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) { leaf = this.app.workspace.getRightLeaf(false); if (!leaf) return; await leaf.setViewState({ type: VIEW_TYPE, active: true }); }
    await this.app.workspace.revealLeaf(leaf);
  }
  onunload() {
    for (const view of this.views || []) view.onClose(); this.views?.clear();this.connection?.dispose();if(typeof window!=='undefined')window.removeEventListener?.('online',this.networkOnline); }
}

module.exports = SuperIABridge;

// Export utilitaire sans changer le point d’entrée Obsidian.
module.exports.getModelColor = getModelColor;
