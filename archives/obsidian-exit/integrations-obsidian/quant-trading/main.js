const { ItemView, Plugin, PluginSettingTab, Setting, requestUrl } = require('obsidian');

const VIEW_TYPE = 'quant-trading-view';
const RESEARCH_URL = 'http://127.0.0.1:8787/';
const HOME = 'home';
const READ_ROUTES = ['inventory','experiments','indicators','strategies','strategy/detail','backtest/status','series','indicator-audit','market','indicator-series','composer/catalog','composer/series','compare','hyperopt/history','hyperopt/result','backtest/session'];
function researchBase(endpoint) {
  if (!endpoint) return RESEARCH_URL;
  const url = new URL(endpoint);
  url.port = '8787';
  return url.href;
}
function localStrategyCatalog(app){
  try{
    const fs=require('fs'),os=require('os'),path=require('path');
    const files=[path.join(os.homedir(),'.config','quant-core','strategy-inventory.json')];
    const vault=app?.vault;
    const root=vault?.adapter?.getBasePath?.();
    if(root)files.push(path.join(root,vault.configDir||'.obsidian','plugins','quant-trading','strategy-inventory.json'));
    const file=files.find(f=>fs.existsSync(f));
    if(!file)return null;
    const payload=JSON.parse(fs.readFileSync(file,'utf8'));
    if(payload.schema_version!==1||!Array.isArray(payload.engine)||!Array.isArray(payload.repository))return null;
    return payload;
  }catch{return null;}
}
function isLoopback(base) { return ['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname); }
async function readLocal(route, query, base=RESEARCH_URL) {
  if (!READ_ROUTES.includes(route)) throw new Error('Route non autorisée');
  let timer;
  try {
    const response = await Promise.race([requestUrl({url: base+'api/'+route+(query?'?'+query.toString():''), method:'GET', throw:false}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Délai dépassé')),8000);})]);
    if (response.status !== 200) throw new Error('HTTP '+response.status);
    return response.json;
  } finally { clearTimeout(timer); }
}
const RESEARCH_SECTIONS = [['research','Recherche · Lab',''],['market','Marché / Mother','market'],['data','Données','data-lab'],['experiments','Expériences','experiments-lab'],['compare','Comparateur','compare'],['strategies','Stratégies','strategies-lab'],['backtest','Backtesting','backtest'],['hyperopt','Hyperopt','hyperopt'],['indicators','Indicateurs','indicators'],['composer','Composer','composer']];
function sectionUrl(tab, base=RESEARCH_URL) {
  const entry = RESEARCH_SECTIONS.find(x => x[0] === tab);
  return entry ? base + (entry[2] ? '#section-' + entry[2] : '') : null;
}

function normalizeEndpoint(value) {
  const url = new URL(String(value).trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || url.pathname !== '/') {
    throw new Error('Adresse racine HTTP(S) de FreqUI attendue, sans identifiants.');
  }
  return url.href;
}

// Optional, explicitly enrolled client. No private identity in the shared vault.
function motherLinkPeer(){
  if(typeof process==='undefined'||!process.versions?.node)return null;
  const fs=require('fs'),path=require('path'),os=require('os');
  const dir=path.join(os.homedir(),'.config','quant-core','motherlink');
  const file=path.join(dir,'peer.json');
  if(!fs.existsSync(file))return null;
  const cfg=JSON.parse(fs.readFileSync(file,'utf8'));
  const u=new URL(cfg.url);
  if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!u.port||!require('net').isIP(u.hostname.replace(/^\[|\]$/g,'')))throw Error('Adresse MotherLink invalide');
  return {base:u.href,dir};
}
async function motherLinkRequest(peer,route,query,headers){
  const allowed=['ping','token/login','show_config','balance','status','count','profit','whitelist'];
  if(!allowed.includes(route)||query)throw Error('Route RC5 non disponible');
  const fs=require('fs'),path=require('path'),https=require('https');
  const read=name=>{const p=path.join(peer.dir,name);const st=fs.lstatSync(p);if(!st.isFile()||st.size>65536)throw Error('Identité MotherLink invalide');if(name==='identity.key'&&typeof process.getuid==='function'&&(st.uid!==process.getuid()||(st.mode&0o077)!==0))throw Error('Permissions clé MotherLink invalides');return fs.readFileSync(p);};
  return new Promise((resolve,reject)=>{
    const req=https.request(new URL('v1/quant/'+route,peer.base),{method:route==='token/login'?'POST':'GET',headers,ca:read('peer.crt'),cert:read('identity.crt'),key:read('identity.key'),minVersion:'TLSv1.3',rejectUnauthorized:true,agent:false},res=>{
      const chunks=[];let size=0;
      res.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024){req.destroy(Error('Réponse MotherLink trop grande'));return;}chunks.push(chunk);});
      res.on('error',reject);res.on('end',()=>{try{resolve({status:res.statusCode,json:JSON.parse(Buffer.concat(chunks).toString('utf8'))});}catch{reject(Error('Réponse MotherLink invalide'));}});
    });
    const timer=setTimeout(()=>req.destroy(Error('Délai MotherLink dépassé')),10000);
    req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end();
  });
}

async function tradingRequest(base,route,query,headers){
  const origin=new URL(base);
  if(origin.protocol!=='https:'&&!isLoopback(base))throw Error('Transport REST non sécurisé');
  const login=route==='token/login';
  let timer;
  try {
    return await Promise.race([requestUrl({url:base+'api/v1/'+route+(query?'?'+query.toString():''),method:login?'POST':'GET',headers,throw:false}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai REST dépassé')),10000);})]);
  } finally {clearTimeout(timer);}
}

// Historical market terminal; all rendering and interaction stay on the client.
function marketTerminal(parent, payload, live) {
  const rows=payload.rows.filter(r=>[r.open,r.high,r.low,r.close].every(Number.isFinite));
  if(!rows.length){parent.createEl('p',{text:'Aucune bougie OHLC valide.'});return;}
  const panel=parent.createDiv({cls:'quant-market-terminal'});
  const header=panel.createDiv({cls:'quant-market-header'});
  header.createEl('strong',{text:payload.pair+' · '+(payload.timeframe||'15m')+' · '+(payload.source||'HISTORIQUE UTC')});
  const info=header.createEl('span',{text:''});
  const toolbar=panel.createDiv({cls:'quant-market-tools'});
  let count=Math.min(120,rows.length),end=rows.length,hover=null;
  const colors=['#70d6b3','#e5b96e','#72a8e8','#d49bdc','#b2d881','#d18179','#83d5ae','#f3ad7d'];
  const overlays=['ema_fast','ema_slow','senkou_a','senkou_b','tenkan_sen','kijun_sen','ema50','ema200'].filter(k=>rows.some(r=>Number.isFinite(r[k])));
  const selected=new Set(overlays.slice(0,4));
  const controls=[];
  const btn=(label,fn)=>{const b=toolbar.createEl('button',{text:label,attr:{type:'button'}});b.onclick=()=>{fn();draw();};controls.push(b);return b;};
  btn('− Zoom',()=>{count=Math.min(rows.length,Math.ceil(count*1.5));end=Math.max(count,end);hover=null;});
  btn('+ Zoom',()=>{count=Math.max(Math.min(20,rows.length),Math.floor(count/1.5));hover=null;});
  btn('←',()=>{end=Math.max(count,end-Math.max(1,Math.floor(count/3)));hover=null;});
  btn('→',()=>{end=Math.min(rows.length,end+Math.max(1,Math.floor(count/3)));hover=null;});
  btn('Dernière',()=>{end=rows.length;hover=null;});
  const legend=panel.createDiv({cls:'quant-market-tools'});
  overlays.forEach((k,i)=>{const l=legend.createEl('label',{text:k});const c=l.createEl('input',{attr:{type:'checkbox'}});c.checked=selected.has(k);c.onchange=()=>{if(c.checked)selected.add(k);else selected.delete(k);draw();};});
  const cv=panel.createEl('canvas',{attr:{width:'1100',height:'520','aria-label':'Chandeliers, volume et oscillateurs historiques'}});
  const ctx=cv.getContext?.('2d');
  if(!ctx){panel.createEl('p',{text:'Canvas indisponible sur ce client.'});return;}
  const left=64,right=1080,top=22,bottom=290,volTop=300,volBottom=360,oscTop=380,oscBottom=485;
  const fmt=v=>Number.isFinite(v)?v.toLocaleString('fr-FR',{maximumFractionDigits:4}):'—';
  function draw(){
    if(!live())return;
    const visible=rows.slice(Math.max(0,end-count),end);
    const step=(right-left)/visible.length;
    const x=i=>left+step*(i+.5);
    const scale=visible.flatMap(r=>[r.high,r.low,...[...selected].map(k=>r[k])]).filter(Number.isFinite);
    let lo=Math.min(...scale),hi=Math.max(...scale);
    const pad=(hi-lo||Math.max(Math.abs(hi)*.01,1))*.07;lo-=pad;hi+=pad;
    const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
    const line=(x1,y1,x2,y2,color)=>{ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
    ctx.fillStyle='#090e0b';ctx.fillRect(0,0,1100,520);
    ctx.font='12px monospace';ctx.fillStyle='#9cb6a5';
    for(let i=0;i<6;i++){const v=lo+(hi-lo)*i/5;line(left,y(v),right,y(v),'#25392d');ctx.fillStyle='#9cb6a5';ctx.fillText(fmt(v),2,y(v));}
    const vmax=Math.max(1,...visible.map(r=>Number.isFinite(r.volume)?Math.max(0,r.volume):0));
    visible.forEach((r,i)=>{
      const color=r.close>=r.open?'#78d6a2':'#df8275';
      line(x(i),y(r.high),x(i),y(r.low),color);ctx.fillStyle=color;
      const width=Math.max(1,step*.65);ctx.fillRect(x(i)-width/2,Math.min(y(r.open),y(r.close)),width,Math.max(1,Math.abs(y(r.open)-y(r.close))));
      if(Number.isFinite(r.volume)&&r.volume>=0){const height=r.volume/vmax*(volBottom-volTop);ctx.fillRect(x(i)-width/2,volBottom-height,width,height);}
    });
    function series(k,project,color){ctx.strokeStyle=color;ctx.beginPath();let started=false;visible.forEach((r,i)=>{if(!Number.isFinite(r[k])){started=false;return;}const yy=project(r[k]);if(started)ctx.lineTo(x(i),yy);else ctx.moveTo(x(i),yy);started=true;});ctx.stroke();}
    overlays.forEach((k,i)=>{if(selected.has(k))series(k,y,colors[i]);});
    const oy=v=>oscBottom-v/100*(oscBottom-oscTop);
    if(visible.some(r=>Number.isFinite(r.rsi)||Number.isFinite(r.adx))){
      for(const level of [0,30,70,100]){line(left,oy(level),right,oy(level),'#25392d');ctx.fillStyle='#9cb6a5';ctx.fillText(String(level),25,oy(level));}
      series('rsi',oy,'#78d6b1');series('adx',oy,'#e5b96e');ctx.fillStyle='#a6e89a';ctx.fillText('RSI / ADX',left,oscTop-5);
    }
    ctx.fillStyle='#9cb6a5';ctx.fillText('VOLUME',left,volTop-3);
    const tick=Math.max(1,Math.ceil(visible.length/5));visible.forEach((r,i)=>{if(i%tick===0)ctx.fillText(String(r.date).slice(5,16).replace('T',' '),Math.min(x(i),right-90),510);});
    const r=visible[hover??visible.length-1];
    if(hover!==null)line(x(hover),top,x(hover),oscBottom,'#b5c8bb');
    info.setText(String(r.date).replace('T',' ').slice(0,16)+' UTC · O '+fmt(r.open)+' H '+fmt(r.high)+' L '+fmt(r.low)+' C '+fmt(r.close)+' · '+visible.length+'/'+rows.length);
  }
  cv.onmousemove=e=>{const rect=cv.getBoundingClientRect();const px=(e.clientX-rect.left)*1100/rect.width;const visible=Math.min(count,end);hover=Math.max(0,Math.min(visible-1,Math.floor((px-left)/(right-left)*visible)));draw();};
  cv.onmouseleave=()=>{hover=null;draw();};
  draw();
}

class TradingView extends ItemView {
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'QuantCore · Studio'; }
  getIcon() { return 'chart-candlestick'; }
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.tab = HOME; }
  async onOpen() { this.plugin.views.add(this); this.render(); }
  render() {
    clearTimeout(this.jobPoll);
    clearTimeout(this.tradingPoll);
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
    this.renderModule(generation);
  }
  renderModule(generation) {
    const page=this.contentEl.createDiv({cls:'quant-native-home'});
    const tab=this.tab, live=()=>this.generation===generation;
    const base=researchBase(this.plugin.settings.endpoint);
    const read=(route,query)=>readLocal(route,query,base);
    const local=isLoopback(base);
    const label=RESEARCH_SECTIONS.find(x=>x[0]===tab)?.[1]||'Trading · FreqUI';
    page.createEl('h2',{text:label});
    const status=page.createEl('p',{text:'Prêt',attr:{role:'status'}});
    const controls=page.createDiv({cls:'quant-native-controls'});
    const output=page.createDiv({cls:'quant-native-output'});
    let busy=false;
    const run=async fn=>{
      if(busy||!live())return;
      busy=true;status.setText('Chargement…');output.empty();
      try{await fn();if(live())status.setText('Données chargées');}
      catch(e){if(live())status.setText('Erreur : '+e.message);}
      finally{busy=false;}
    };
    const button=(name,fn)=>{const b=controls.createEl('button',{text:name,attr:{type:'button'}});b.onclick=()=>run(fn);return b;};
    const select=(name,items)=>{
      const l=controls.createEl('label',{text:name+' '});
      const s=l.createEl('select');
      for(const [value,text] of items)s.createEl('option',{text,attr:{value}});
      s.value=items[0]?.[0]||'';return s;
    };
    const input=(name,value,type='text')=>{
      const l=controls.createEl('label',{text:name+' '});const i=l.createEl('input',{attr:{type,value:String(value)}});i.value=String(value);return i;
    };
    const table=(headers,data)=>{
      if(!live())return;
      const wrap=output.createDiv({cls:'quant-native-table'});
      const t=wrap.createEl('table'),h=t.createEl('thead').createEl('tr');
      headers.forEach(x=>h.createEl('th',{text:x}));
      const body=t.createEl('tbody');
      for(const row of data.slice(0,200)){const tr=body.createEl('tr');row.forEach(x=>tr.createEl('td',{text:x==null?'—':String(x)}));}
      if(!data.length)output.createEl('p',{text:'Aucune donnée disponible.'});
    };
    const plot=(rows,keys,read)=>{
      if(!live()||!rows.length)return;
      const cv=output.createEl('canvas',{attr:{width:'900',height:'260','aria-label':'Graphique historique'}});
      const ctx=cv.getContext?.('2d');if(!ctx)return;
      const values=rows.flatMap(r=>keys.map(k=>read(r,k))).filter(Number.isFinite);
      if(!values.length)return;
      const lo=Math.min(...values),hi=Math.max(...values),w=900,h=260,m=45;
      const y=v=>h-m-(v-lo)/(hi-lo||1)*(h-2*m);
      ctx.font='12px monospace';ctx.fillStyle='#8da6af';ctx.strokeStyle='#29404a';
      for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;ctx.beginPath();ctx.moveTo(m,y(v));ctx.lineTo(w-m,y(v));ctx.stroke();ctx.fillText(v.toPrecision(4),2,y(v));}
      keys.forEach((k,i)=>{ctx.strokeStyle=ctx.fillStyle=['#78d6b1','#68cbe8','#e6bd77','#b8a2ef'][i%4];ctx.beginPath();let started=false;rows.forEach((r,j)=>{const v=read(r,k);if(!Number.isFinite(v)){started=false;return;}const x=m+j*(w-2*m)/Math.max(1,rows.length-1);if(started)ctx.lineTo(x,y(v));else ctx.moveTo(x,y(v));started=true;});ctx.stroke();ctx.fillText(k,m+i*150,16);});
    };
    if(tab==='trading'){
      const endpoint=this.plugin.settings.endpoint||'http://127.0.0.1:8766/';
      // Plain HTTP on LAN is not suitable for credentials. Use the local gateway
      // or an SSH tunnel to port 8766; the research endpoint remains unchanged.
      const remoteWindows=typeof process!=='undefined'&&process.platform==='win32';
      let peer=null,peerError=null;
      try{peer=motherLinkPeer();}catch(e){peerError=e.message;}
      const base=peer?.base||(new URL(endpoint).protocol==='https:'||isLoopback(endpoint)?endpoint:(remoteWindows?'http://127.0.0.1:18766/':'http://127.0.0.1:8766/'));
      const transport=(route,query,headers)=>{if(peerError)throw Error('Configuration MotherLink : '+peerError);return peer?motherLinkRequest(peer,route,query,headers):tradingRequest(base,route,query,headers);};
      const operatorPort=isLoopback(base)&&new URL(base).port==='8766'?'8790':null;
      page.createEl('p',{text:'API Trading : '+base+' · consultation uniquement'});
      if(peer||peerError)page.createEl('p',{text:peerError?'MotherLink : '+peerError:'MotherLink RC5 · mTLS · lecture seule'});
      else if(base!==endpoint)page.createEl('p',{text:'Trading : accès local ou tunnel SSH vers '+new URL(endpoint).hostname+' · '+new URL(base).port+(operatorPort?' / '+operatorPort:' · lecture seule')+' · Recherche : adresse LAN conservée.'});
      // Public wallet data is independent of the authenticated Freqtrade session.
      const walletPanel=page.createDiv({cls:'quant-native-metrics'});
      const walletCard=walletPanel.createDiv({cls:'quant-native-metric'});
      walletCard.createEl('small',{text:'HYPERLIQUID · WALLET RÉEL · lecture seule'});
      const walletStatus=walletCard.createEl('p',{text:'Adresse publique locale non configurée'});
      const walletValues=walletCard.createEl('strong',{text:'—'});
      const walletDetails=walletCard.createDiv();
      let walletBusy=false,walletUpdated=0;
      const walletRequest=async(options)=>{let timer;try{return await Promise.race([requestUrl(options),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai API wallet dépassé')),12000);})]);}finally{clearTimeout(timer);}};
      const readWallet=async()=>{
        if(walletBusy)return;
        walletBusy=true;
        try{
          if(typeof require!=='function')return;
          const fs=require('fs'),os=require('os'),path=require('path');
          const file=path.join(os.homedir(),'.config','quant-core','wallet.json');
          if(!fs.existsSync(file)){if(live())walletStatus.setText('Adresse publique absente sur ce poste : '+file);return;}
          const address=JSON.parse(fs.readFileSync(file,'utf8')).address;
          if(typeof address!=='string'||!/^0x[0-9a-fA-F]{40}$/.test(address)||/^0x0{40}$/.test(address))throw Error('Adresse publique invalide');
          const info=async(type)=>{
            const response=await walletRequest({url:'https://api.hyperliquid.xyz/info',method:'POST',contentType:'application/json',body:JSON.stringify({type,user:address,...(['userFunding','userNonFundingLedgerUpdates'].includes(type)?{startTime:Date.now()-30*86400000}:{})}),throw:false});
            if(response.status!==200)throw Error('Hyperliquid HTTP '+response.status);
            return response.json;
          };
          const [perps,spot,vaults]=await Promise.all([info('clearinghouseState'),info('spotClearinghouseState'),info('userVaultEquities')]);
          const number=v=>{if(typeof v!=='string'||!v.trim()||!Number.isFinite(Number(v)))throw Error('Solde indisponible');return Number(v).toLocaleString('fr-FR',{maximumFractionDigits:4});};
          if(!Array.isArray(spot?.balances)||!Array.isArray(perps?.assetPositions))throw Error('Réponse wallet invalide');
          const usdc=spot.balances.find(b=>b.coin==='USDC');
          const values='Perps : '+number(perps.marginSummary?.accountValue)+' USD · Spot USDC : '+(usdc?number(usdc.total):'0')+' USDC';
          if(!Array.isArray(vaults)||vaults.some(v=>typeof v.equity!=='string'||!v.equity.trim()||!Number.isFinite(Number(v.equity))))throw Error('Capital Vaults indisponible');
          const vaultEquity=vaults.reduce((sum,v)=>sum+Number(v.equity),0);
          if(!live())return;
          walletValues.setText(values+' · Vaults : '+number(String(vaultEquity))+' USD');
          walletStatus.setText(address.slice(0,8)+'…'+address.slice(-6)+' · '+new Date().toLocaleTimeString('fr-FR')+' · soldes séparés, non additionnés');
          const evm=async(method,params,decimals)=>{
            const response=await walletRequest({url:'https://rpc.hyperliquid.xyz/evm',method:'POST',contentType:'application/json',body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),throw:false});
            if(response.status!==200||response.json?.error||!/^0x[0-9a-fA-F]+$/.test(response.json?.result||''))throw Error('RPC EVM indisponible');
            const raw=BigInt(response.json.result),scale=10n**BigInt(decimals);
            return String(raw/scale)+'.'+String(raw%scale).padStart(decimals,'0');
          };
          const results=await Promise.allSettled([
            evm('eth_getBalance',[address,'latest'],18),
            evm('eth_call',[{to:'0xb88339CB7199b77E23DB6E890353E22632Ba630f',data:'0x70a08231'+address.slice(2).padStart(64,'0')},'latest'],6)
          ]);
          if(!live())return;
          const amount=(r)=>r.status==='fulfilled'?r.value.replace(/0+$/,'').replace(/\.$/,''):'indisponible';
          walletValues.setText(values+' · Vaults : '+number(String(vaultEquity))+' USD · EVM : '+amount(results[1])+' USDC / '+amount(results[0])+' HYPE');
          if(results.some(r=>r.status==='rejected'))walletStatus.setText('HyperCore connecté · HyperEVM partiellement indisponible');
          const [mids,orders,fills,ledger,funding,portfolio]=await Promise.allSettled(['allMids','frontendOpenOrders','userFills','userNonFundingLedgerUpdates','userFunding','portfolio'].map(info));
          if(!live())return;
          walletDetails.empty();
          const val=r=>r.status==='fulfilled'?r.value:null;
          const price=Number(val(mids)?.['@107']); // HYPE/USDC spot, not perpetual mark
          const evmUsdc=results[1].status==='fulfilled'?Number(results[1].value):NaN;
          const evmHype=results[0].status==='fulfilled'?Number(results[0].value):NaN;
          const history=val(portfolio);
          const all=Array.isArray(history)?history.find(x=>Array.isArray(x)&&x[0]==='allTime')?.[1]:null;
          const last=Array.isArray(all?.accountValueHistory)?all.accountValueHistory.at(-1):null;
          const core=last&&typeof last[1]==='string'&&last[1].trim()?Number(last[1]):NaN;
          if(Number.isFinite(core)&&Number.isFinite(evmUsdc)&&Number.isFinite(evmHype)&&(evmHype===0||Number.isFinite(price)&&price>0)){
            const total=core+evmUsdc+evmHype*(evmHype===0?0:price);
            walletDetails.createEl('strong',{text:'Valorisation indicative Core + USDC/HYPE EVM : '+total.toFixed(2)+' USD'});
            walletDetails.createEl('small',{text:' · Core historique API + EVM actuel · HYPE spot @107 · USDC estimé à 1 USD · autres actifs EVM non inclus'});
          }else walletDetails.createEl('p',{text:'Valorisation globale indisponible'});
          const rows=(label,data,headers,mapper)=>{
            const d=walletDetails.createEl('details');
            d.createEl('summary',{text:label+' · '+(Array.isArray(data)?data.length:'indisponible')});
            if(!Array.isArray(data)||!data.length)return;
            const t=d.createEl('table'),h=t.createEl('thead').createEl('tr'),body=t.createEl('tbody');
            headers.forEach(x=>h.createEl('th',{text:x}));
            for(const item of data.slice(0,30)){const tr=body.createEl('tr');for(const x of mapper(item))tr.createEl('td',{text:String(x??'—')});}
          };
          const date=t=>Number.isFinite(t)?new Date(t).toLocaleString('fr-FR'):'—';
          rows('Positions réelles Core · DEX principal',perps.assetPositions,['Actif','Taille','Entrée','PnL'],x=>[x.position?.coin,x.position?.szi,x.position?.entryPx,x.position?.unrealizedPnl]);
          rows('Ordres ouverts Core · DEX principal',val(orders),['Actif','Sens','Type','Prix','Taille','Reduce only','Trigger'],x=>[x.coin,x.side,x.orderType,x.limitPx,x.sz,x.reduceOnly,x.triggerPx]);
          rows('Exécutions réelles Core',val(fills),['Date','Actif','Sens','Prix','Taille','Frais'],x=>[date(x.time),x.coin,x.dir,x.px,x.sz,x.fee+' '+x.feeToken]);
          rows('Mouvements Core · 30 jours',val(ledger),['Date','Type','Actif','Montant'],x=>[date(x.time),x.delta?.type,x.delta?.token,x.delta?.amount??x.delta?.usdc]);
          rows('Funding Core · 30 jours',val(funding),['Date','Actif','USDC'],x=>[date(x.time),x.delta?.coin,x.delta?.usdc]);
          walletUpdated=Date.now();


        }catch(e){if(live()){walletValues.setText('—');walletDetails.empty();walletStatus.setText('Wallet indisponible : '+e.message);}}finally{walletBusy=false;}
      };
      void readWallet();
      const user=input('Utilisateur REST',''),password=input('Mot de passe REST','','password');
      const section=select('Vue',[['overview','Vue d’ensemble'],['positions','Positions'],['history','Historique / ordres'],['candles','Chandeliers / signaux'],['strategy','Configuration'],['logs','Journaux']]);
      const pair=select('Paire',[]);
      const interval=select('Actualisation',[['0','Manuelle'],['10','10 s'],['30','30 s'],['60','60 s']]);
      interval.value='10';
      let offset=0, session=this.plugin.tradingSession, confirmedMode=null;
      const operatorButtons=[];
      const updateOperator=()=>{for(const b of operatorButtons)b.disabled=confirmedMode!==true||!session||session!==this.plugin.tradingSession||!isLoopback(base)||new URL(base).port!=='8766';};
      const engine=async(route,q)=>{
        if(!['show_config','balance','status','count','profit','trades','whitelist','strategies','pair_candles','logs'].includes(route))throw Error('Route moteur interdite');
        if(!session||session.base!==base||session!==this.plugin.tradingSession)throw Error('Connexion REST requise');
        const result=await transport(route,q,{Authorization:'Bearer '+session.token});
        if(result.status===401||result.status===403){
          if(this.plugin.tradingSession===session)this.plugin.tradingSession=null;
          session=null;confirmedMode=null;updateOperator();throw Error('Session expirée ou accès refusé : reconnecte-toi.');
        }
        if(result.status!==200)throw Error('Moteur HTTP '+result.status);
        return result.json;
      };
      const cards=entries=>{const grid=output.createDiv({cls:'quant-native-metrics'});for(const [k,v] of entries){const card=grid.createDiv({cls:'quant-native-metric'});card.createEl('small',{text:k});card.createEl('strong',{text:v==null?'—':String(v)});}};
      const load=async()=>{
        clearTimeout(this.tradingPoll);
        confirmedMode=null;updateOperator();
        const config=await engine('show_config');
        if(!live())return;
        if(!config||typeof config.dry_run!=='boolean')throw Error('Mode du moteur inconnu');
        confirmedMode=config.dry_run;updateOperator();
        output.createEl('p',{text:(config.dry_run?'DRY-RUN · Simulation':'LIVE · Compte réel, lecture seule')+' · '+new Date().toISOString()});
        let list;try{list=await engine('whitelist');}catch(e){if(!live())return;output.createEl('p',{text:'Whitelist indisponible : '+e.message});}if(!live())return;
        const pairs=Array.isArray(list?.whitelist)?list.whitelist:[];
        const selected=pair.value;pair.empty();for(const p of pairs)pair.createEl('option',{text:p,attr:{value:p}});
        pair.value=pairs.includes(selected)?selected:(pairs[0]||'');
        const mode=section.value;
        if(mode==='overview'){
          const metrics=await Promise.allSettled(['balance','count','profit'].map(x=>engine(x)));if(!live())return;
          const [balance,count,profit]=metrics.map(x=>x.status==='fulfilled'?x.value||{}:{});
          metrics.forEach((x,i)=>{if(x.status==='rejected')output.createEl('p',{text:['Solde','Compteur','PnL'][i]+' indisponible : '+x.reason.message});});
          cards([['État',config.state],['Stratégie',config.strategy],['Exchange',config.exchange],['Période',config.timeframe],[(config.dry_run?'Solde simulé ':'Solde moteur ')+config.stake_currency,balance.total],['Capital bot',balance.total_bot],['Positions',count.current],['Exposition engagée',count.total_stake],['PnL historique global',profit.profit_all_coin]]);
          output.createEl('small',{text:'Le PnL global peut inclure plusieurs exchanges, devises et stratégies.'});
        }else if(mode==='positions'){
          const positions=await engine('status');if(!live())return;
          table(['Paire','Sens','Entrée','Cours','Capital','PnL','PnL %','Stop'],positions.map(x=>[x.pair,x.is_short?'Short':'Long',x.open_rate,x.current_rate,x.stake_amount,x.profit_abs,x.profit_pct,x.stop_loss_abs]));
        }else if(mode==='history'){
          const data=await engine('trades',new URLSearchParams({limit:'50',offset:String(offset)}));if(!live())return;
          const trades=data.trades||[];
          output.createEl('p',{text:'À partir de '+offset+' · total '+(data.total_trades??'—')});
          table(['ID','Exchange','Devise','Stratégie','Paire','Sens','Ouverture','Clôture','PnL','Sortie'],trades.map(x=>[x.trade_id,x.exchange,x.quote_currency,x.strategy,x.pair,x.is_short?'Short':'Long',x.open_date,x.close_date,x.close_profit_abs,x.exit_reason]));
          table(['Paire','ID ordre','État','Sens','Prix','Exécuté'],trades.flatMap(x=>(x.orders||[]).map(o=>[x.pair,o.order_id,o.status,o.ft_order_side,o.price,o.filled])));
        }else if(mode==='strategy'){
          const snapshot=localStrategyCatalog(this.app);
          const installed=(snapshot?.engine||[]).filter(x=>x.is_strategy_candidate&&typeof x.class_name==='string');
          const counts=new Map();for(const x of installed)counts.set(x.class_name,(counts.get(x.class_name)||0)+1);
          let strategies;
          if(snapshot){strategies={strategies:installed.filter(x=>counts.get(x.class_name)===1).map(x=>x.class_name)};output.createEl('p',{text:'Inventaire statique local · '+snapshot.generated_at+' · compatibilité non validée, brouillon uniquement.'});}
          else try{strategies=await engine('strategies');}catch(e){if(!live())return;output.createEl('p',{text:'Catalogue moteur indisponible : '+e.message+' · seule la stratégie active est proposée.'});}if(!live())return;
          table(['Paramètre actif','Valeur'],['strategy','timeframe','exchange','trading_mode','margin_mode','stake_currency','stake_amount','max_open_trades'].map(k=>[k,config[k]]));
          const available=[...new Set([config.strategy,...(Array.isArray(strategies?.strategies)?strategies.strategies:[])].filter(x=>typeof x==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(x)))];
          output.createEl('h3',{text:'Configuration Studio · Brouillon'});
          output.createEl('p',{text:'Préparation uniquement. Aucun changement de configuration, aucun rechargement du moteur. Exchange, devise et mode verrouillés.'});
          const draft=output.createDiv({cls:'quant-native-controls'});
          const field=(label,value,type='text')=>{const l=draft.createEl('label',{text:label+' '});const el=l.createEl('input',{attr:{type,value:String(value??'')}});el.value=String(value??'');return el;};
          const choose=(label,items,value)=>{const l=draft.createEl('label',{text:label+' '});const el=l.createEl('select');for(const x of items)el.createEl('option',{text:x,attr:{value:x}});el.value=value;return el;};
          const baseline={strategy:config.strategy,timeframe:config.timeframe,stake_amount:config.stake_amount,max_open_trades:config.max_open_trades,pairs:[...pairs]};
          const key=base+'|'+String(config.exchange)+'|'+String(config.stake_currency);
          const savedDraft=this.plugin.configDraft?.key===key?this.plugin.configDraft.value:null;
          const previous=savedDraft||baseline;
          const strategy=choose('Stratégie',available,available.includes(previous.strategy)?previous.strategy:config.strategy);
          const timeframes=[...new Set([config.timeframe,'1m','5m','15m','30m','1h','4h'].filter(x=>typeof x==='string'&&/^\d+[mhdw]$/.test(x)))];
          const tf=choose('Timeframe proposé',timeframes,previous.timeframe);
          const stake=field('Capital par position ('+config.stake_currency+')',previous.stake_amount);
          const maximum=field('Positions max.',previous.max_open_trades,'number');
          const markets=field('Paires (virgules)',previous.pairs.join(', '));
          const result=draft.createEl('p',{attr:{role:'status'}});
          const preview=output.createEl('pre');
          const collect=()=>{
            const raw=stake.value.trim(),amount=Number(raw),max=Number(maximum.value);
            const selected=[...new Set(markets.value.split(',').map(x=>x.trim()).filter(Boolean))];
            if(!available.includes(strategy.value)||!timeframes.includes(tf.value))throw Error('Stratégie ou timeframe invalide');
            if(!raw||!Number.isFinite(amount)||amount<=0||amount>1000000)throw Error('Capital numérique strictement positif requis');
            if(!maximum.value||!Number.isInteger(max)||max<1||max>20)throw Error('Positions max. : entier de 1 à 20');
            if(!selected.length||selected.length>30||selected.some(x=>!pairs.includes(x)))throw Error('Choisir uniquement des paires de la whitelist actuelle (30 max.)');
            return {strategy:strategy.value,timeframe:tf.value,stake_amount:amount,max_open_trades:max,pairs:selected};
          };
          const pausePolling=()=>{clearTimeout(this.tradingPoll);interval.value='0';};
          for(const el of [strategy,tf,stake,maximum,markets]){el.oninput=pausePolling;el.onchange=pausePolling;}
          const save=draft.createEl('button',{text:'Valider le brouillon',attr:{type:'button'}});
          save.onclick=()=>{if(!live())return;pausePolling();try{const value=collect();this.plugin.configDraft={key,value};preview.setText(JSON.stringify(value,null,2));result.setText('Brouillon valide localement · compatibilité moteur à vérifier · non appliqué.');}catch(e){result.setText(e.message);}};
          const reset=draft.createEl('button',{text:'Revenir aux valeurs actives',attr:{type:'button'}});
          reset.onclick=()=>{if(!live())return;this.plugin.configDraft=null;void refresh();};
          const exportButton=draft.createEl('button',{text:'Copier le brouillon JSON',attr:{type:'button'}});
          exportButton.onclick=async()=>{if(!live())return;try{const value=collect();await navigator.clipboard.writeText(JSON.stringify(value,null,2));result.setText('Brouillon copié · utiliser scripts/quant_config_stage.py sur le serveur.');}catch(e){result.setText('Copie impossible : '+e.message);}};
          if(savedDraft)preview.setText(JSON.stringify(savedDraft,null,2));
        }else if(mode==='candles'){
          if(!pair.value||!config.timeframe)throw Error('Paire ou timeframe indisponible');
          const data=await engine('pair_candles',new URLSearchParams({pair:pair.value,timeframe:config.timeframe,limit:'200'}));if(!live())return;
          if(!Array.isArray(data.columns)||!Array.isArray(data.data))throw Error('Format chandeliers invalide');
          const rows=data.data.map(values=>Object.fromEntries(data.columns.map((k,i)=>[k,values[i]])));
          marketTerminal(output,{pair:pair.value,timeframe:config.timeframe,rows,source:'MOTEUR · UTC'},live);
          table(['Date','Entrée long','Entrée short','Sortie long','Sortie short'],rows.filter(x=>x.enter_long||x.enter_short||x.exit_long||x.exit_short).slice(-50).map(x=>[x.date,x.enter_long,x.enter_short,x.exit_long,x.exit_short]));
        }else if(mode==='logs'){
          const data=await engine('logs',new URLSearchParams({limit:'100'}));if(!live())return;
          output.createEl('pre',{cls:'quant-engine-logs',text:(data.logs||[]).map(x=>Array.isArray(x)?x.join(' '):String(x)).join('\n')||'Aucune ligne.'});
        }
      };
      const refresh=async()=>{clearTimeout(this.tradingPoll);if(Date.now()-walletUpdated>60000)void readWallet();if(busy)return;await run(load);if(live()&&section.value!=='strategy'&&session&&session===this.plugin.tradingSession&&Number(interval.value)>0)this.tradingPoll=setTimeout(refresh,Number(interval.value)*1000);};
      const localCredentials=()=>{
        if(typeof process==='undefined'||typeof process.getuid!=='function')return null;
        // Only the exact local gateway may receive provisioned credentials.
        if(base!=='http://127.0.0.1:8766/')return null;
        const fs=require('fs'),os=require('os'),path=require('path');
        const file=path.join(os.homedir(),'.config','quant-core','freqtrade-auth.json');
        if(!fs.existsSync(file))return null;
        const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
        try{
          const st=fs.fstatSync(fd);
          if(typeof process.getuid!=='function'||!st.isFile()||(st.mode&0o077)!==0||st.uid!==process.getuid()||st.size>8192)throw Error('Configuration REST locale non sécurisée');
          const auth=JSON.parse(fs.readFileSync(fd,'utf8'));
          if(typeof auth.username!=='string'||!auth.username||auth.username.includes(':')||typeof auth.password!=='string'||!auth.password)throw Error('Configuration REST locale invalide');
          return auth;
        }finally{fs.closeSync(fd);}
      };
      const connect=async(auto=false)=>{
        clearTimeout(this.tradingPoll);
        const attempt=this.plugin.tradingAuthGeneration=(this.plugin.tradingAuthGeneration||0)+1;
        this.plugin.tradingSession=null;session=null;
        const auth=auto?localCredentials():null;
        const username=auth?.username||user.value,secret=auth?.password||password.value;password.value='';
        if(!username||!secret)throw Error('Identifiants REST requis');
        const credentials=Buffer.from(username+':'+secret,'utf8').toString('base64');
        const result=await transport('token/login',null,{Authorization:'Basic '+credentials});
        if(!live()||attempt!==this.plugin.tradingAuthGeneration)return;
        if(result.status!==200||typeof result.json?.access_token!=='string')throw Error('Authentification refusée (HTTP '+result.status+')');
        session={base,token:result.json.access_token};this.plugin.tradingSession=session;
        await load();
        if(live()&&section.value!=='strategy'&&Number(interval.value)>0)this.tradingPoll=setTimeout(refresh,Number(interval.value)*1000);
      };
      button('Connexion',async()=>{this.plugin.tradingManualLogout=false;await connect(!user.value&&!password.value);});
      const logout=controls.createEl('button',{text:'Déconnexion',attr:{type:'button'}});
      logout.onclick=()=>{this.plugin.tradingManualLogout=true;this.plugin.tradingAuthGeneration=(this.plugin.tradingAuthGeneration||0)+1;this.plugin.tradingSession=null;this.plugin.configDraft=null;session=null;password.value='';this.render();};
      const actual=controls.createEl('button',{text:'Actualiser',attr:{type:'button'}});actual.onclick=()=>{void readWallet();void refresh();};
      const prev=controls.createEl('button',{text:'Précédent',attr:{type:'button'}});prev.onclick=()=>{if(section.value==='history'){offset=Math.max(0,offset-50);void refresh();}};
      const next=controls.createEl('button',{text:'Suivant',attr:{type:'button'}});next.onclick=()=>{if(section.value==='history'){offset=Math.min(100000,offset+50);void refresh();}};
      const operator=controls.createDiv({cls:'quant-native-controls'});
      operator.createEl('p',{text:'Pilotage local · simulation uniquement. Suspendre les entrées et attendre la clôture des positions avant STOP / RELOAD.'});
      const confirmation=operator.createEl('input',{attr:{type:'text',placeholder:'CONFIRMER','aria-label':'Confirmation opérateur'}});
      const feedback=operator.createEl('p',{attr:{role:'status'}});
      for(const [action,label] of [['start','START'],['pause','PAUSE entrées'],['stop','STOP'],['reload','RELOAD']]){
        const b=operator.createEl('button',{text:label,attr:{type:'button'}});operatorButtons.push(b);
        b.onclick=async()=>{
          if(busy||b.disabled||!live())return;
          if(confirmation.value!=='CONFIRMER'){feedback.setText('Saisir CONFIRMER avant chaque commande.');return;}
          if(!session||session!==this.plugin.tradingSession||confirmedMode!==true||!isLoopback(base)||new URL(base).port!=='8766')return;
          confirmation.value='';clearTimeout(this.tradingPoll);
          busy=true;for(const x of operatorButtons)x.disabled=true;
          feedback.setText('Commande en cours…');
          let timer;
          try{
            const response=await Promise.race([requestUrl({url:'http://127.0.0.1:8790/api/operator/action',method:'POST',headers:{Authorization:'Bearer '+session.token},contentType:'application/json',body:JSON.stringify({action,confirmation:'CONFIRMER'}),throw:false}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai dépassé')),30000);})]);
            if(!live())return;
            if(response.status!==200||response.json?.accepted!==true)throw Error(response.json?.error||'HTTP '+response.status);
            feedback.setText('Commande acceptée : '+label+' · vérifier le nouvel état.');
          }catch(e){if(live())feedback.setText('Commande non confirmée : '+e.message+' · vérifier avant de réessayer.');}
          finally{clearTimeout(timer);busy=false;if(live())await refresh();}
        };
      }
      updateOperator();
      section.onchange=()=>{offset=0;void refresh();};pair.onchange=refresh;interval.onchange=refresh;
      if(session&&session.base===base)void refresh();
      else if((peer||peerError||isLoopback(base)&&['8766','18766'].includes(new URL(base).port))&&!this.plugin.tradingManualLogout){
        void run(async()=>{const probe=await transport('ping',null,{});if(probe.status!==200||probe.json?.status!=='pong')throw Error('Passerelle Trading indisponible : vérifier le tunnel SSH.');if(!localCredentials()){output.createEl('p',{text:'Passerelle connectée · saisir les identifiants REST dans Connexion.'});return;}await connect(true);});
      }else status.setText('Connexion REST requise.');
      return;
    }
    const audit=p=>table(['Sortie','NaN','Infini','Préfixe'],(p.audit||[]).map(a=>[a.output,a.missing,a.infinite,a.prefix_stable?'OK':'Échec']));
    const pairs=['BTC','ETH','SOL','LINK','AVAX'].map(c=>[c+'/USDC:USDC',c]);
    const strategies=[['IchiV1Research','IchiV1Research'],['QuantCoreBaseline','QuantCoreBaseline']];
    const query=o=>new URLSearchParams(o);
    const loaders={
      data:async()=>table(['Marché','Intervalle','Type','Lignes','Début UTC','Fin UTC','État'],(await read('inventory')).map(x=>[x.pair,x.timeframe,x.kind,x.rows,x.start,x.end,x.status])),
      experiments:async()=>table(['ID','Date','Stratégie','Période','État','Trades','Profit %','Drawdown','Profit factor'],(await read('experiments')).map(x=>[x.id?.slice(0,8),x.created_at,x.strategy,x.timerange,x.status,x.metrics?.total_trades,x.metrics?.profit_total==null?null:(100*x.metrics.profit_total).toFixed(2),x.metrics?.max_drawdown_account,x.metrics?.profit_factor])),
      research:async()=>{const d=await read('inventory');table(['Marché','Intervalle','Type','État'],d.map(x=>[x.pair,x.timeframe,x.kind,x.status]));},
    };
    if(loaders[tab]){button('Actualiser',loaders[tab]);void run(loaders[tab]);return;}
    if(tab==='strategies'){
      const snapshot=localStrategyCatalog(this.app);
      if(snapshot){
        const catalog=page.createDiv({cls:'quant-native-table'});
        catalog.createEl('h3',{text:'Bibliothèque locale · inventaire statique'});
        catalog.createEl('p',{text:'Moteur et dépôt · '+snapshot.generated_at+' · présence du code ≠ compatibilité ni validation financière.'});
        const t=catalog.createEl('table'),h=t.createEl('thead').createEl('tr'),body=t.createEl('tbody');
        ['Classe','Moteur','Dépôt','Timeframe','Short déclaré'].forEach(x=>h.createEl('th',{text:x}));
        const names=[...new Set([...snapshot.engine,...snapshot.repository].filter(x=>x.is_strategy_candidate).map(x=>x.class_name))].sort();
        for(const name of names){
          const a=snapshot.engine.filter(x=>x.class_name===name),b=snapshot.repository.filter(x=>x.class_name===name),x=a[0]||b[0];
          const tr=body.createEl('tr');for(const v of [name,a.map(x=>x.path).join(', ')||'—',b.map(x=>x.path).join(', ')||'—',x.timeframe||'—',x.can_short===true?'Oui':'Non déclaré'])tr.createEl('td',{text:v});
        }
      }
      const registry=controls.createDiv({cls:'quant-strategy-registry'});
      const chosen=registry.createEl('select',{attr:{'aria-label':'Stratégie de recherche'}});
      // Keep persistent controls outside output, which run() clears.
      const editor=controls.createDiv({cls:'quant-strategy-editor'});
      const info=editor.createEl('p',{text:'Sources de recherche uniquement. Aucun brouillon exécuté ni déployé.'});
      const title=editor.createEl('input',{attr:{type:'text','aria-label':'Nom du brouillon',placeholder:'Nom du brouillon'}});
      const drafts=editor.createEl('select',{attr:{'aria-label':'Brouillons sauvegardés'}});
      const draftStatus=editor.createEl('p',{attr:{role:'status'}});
      const code=editor.createEl('textarea',{attr:{rows:'24','aria-label':'Code Python du brouillon',spellcheck:'false'}});
      let original=null, dirty=false;
      let researchNames=new Set();
      const sourceFor=async(name)=>{
        const matches=(snapshot?.repository||[]).filter(x=>x.is_strategy_candidate&&x.class_name===name);
        if(matches.length>1)throw Error('Classe ambiguë dans le dépôt');
        if(matches.length===1){
          const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
          const root=fs.realpathSync(path.join(os.homedir(),'MU-TH-UR-6001-quant','components','freqtrade','strategies'));
          const entry=matches[0];
          if(typeof entry.path!=='string'||!entry.path.endsWith('.py'))throw Error('Chemin source invalide');
          const file=fs.realpathSync(path.resolve(root,entry.path));
          if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()||fs.statSync(file).size>65536)throw Error('Source hors bibliothèque ou trop grande');
          const bytes=fs.readFileSync(file);
          return {name,code:bytes.toString('utf8'),sha256:crypto.createHash('sha256').update(bytes).digest('hex'),documentation:'Source Git locale · '+entry.path+' · analyse statique uniquement.',settings:{timeframe:entry.timeframe,can_short:entry.can_short,INTERFACE_VERSION:entry.interface_version},methods:entry.methods||[],parameters:[],local:true};
        }
        if(!researchNames.has(name))throw Error('Source absente du dépôt et du laboratoire');
        return read('strategy/detail',query({name}));
      };
      code.oninput=()=>{dirty=true;draftStatus.setText('Brouillon modifié, non sauvegardé.');};
      const library=()=>this.plugin.settings.strategyDrafts||{};
      const refreshDrafts=()=>{drafts.empty();drafts.createEl('option',{text:'Brouillons sauvegardés',attr:{value:''}});for(const n of Object.keys(library()).sort())drafts.createEl('option',{text:n,attr:{value:n}});drafts.value='';};
      refreshDrafts();
      const display=(p)=>{
        output.createEl('h3',{text:p.name||chosen.value});
        output.createEl('p',{text:p.documentation||'Aucune documentation déclarée.'});
        output.createEl('small',{text:'SHA256 source : '+p.sha256});
        table(['Configuration déclarée','Valeur'],Object.entries(p.settings||{}).map(([k,v])=>[k,v==null?'Non statique':typeof v==='object'?JSON.stringify(v):v]));
        table(['Paramètre','Type','Plage / choix','Défaut','Espace','Optimisé'],(p.parameters||[]).map(x=>[x.name,x.kind,JSON.stringify(x.args),x.options?.default,x.options?.space,x.options?.optimize]));
        output.createEl('p',{text:'Méthodes : '+(p.methods||[]).join(', ')});
      };
      const load=async()=>{if(dirty)throw Error('Sauvegarde le brouillon ou clique sur Réinitialiser avant de changer de source.');const p=await sourceFor(chosen.value);if(!live())return;if(typeof p.code!=='string'||p.name!==chosen.value)throw Error('Source invalide');original=p;code.value=p.code;dirty=false;info.setText('Source de référence : '+p.name+' · '+p.sha256);draftStatus.setText('Copie de travail, aucune écriture serveur.');display(p);};
      const openSource=registry.createEl('button',{text:'Charger la source',attr:{type:'button'}});openSource.onclick=()=>run(load);
      const reset=editor.createEl('button',{text:'Réinitialiser',attr:{type:'button'}});reset.onclick=()=>{if(!original)return;if(dirty&&!reset.confirm){reset.confirm=true;draftStatus.setText('Cliquer de nouveau pour abandonner les modifications.');return;}reset.confirm=false;code.value=original.code;dirty=false;draftStatus.setText('Copie de travail réinitialisée.');};
      const save=editor.createEl('button',{text:'Enregistrer un brouillon',attr:{type:'button'}});
      save.onclick=async()=>{try{if(!original)throw Error('Charge une source de référence');const n=String(title.value||'').trim();if(!/^[a-zA-Z0-9 _-]{1,60}$/.test(n)||['__proto__','constructor','prototype'].includes(n))throw Error('Nom invalide');const old=library();if(Object.hasOwn(old,n))throw Error('Nom déjà utilisé : choisis un autre nom');if(Object.keys(old).length>=20||!code.value.trim()||code.value.length>65536)throw Error('Limite : 20 brouillons, 65536 caractères chacun');await this.plugin.saveStrategyDrafts({...old,[n]:{strategy:original.name,sha256:original.sha256,code:code.value}});if(live()){dirty=false;refreshDrafts();drafts.value=n;draftStatus.setText('Brouillon sauvegardé · non exécutable.');}}catch(e){if(live())draftStatus.setText(e.message);}};
      const reopen=editor.createEl('button',{text:'Recharger le brouillon',attr:{type:'button'}});
      reopen.onclick=async()=>{try{if(dirty)throw Error('Sauvegarde ou réinitialise d’abord la copie de travail');const d=library()[drafts.value];if(!d)throw Error('Choisir un brouillon');const p=await sourceFor(d.strategy);if(!live())return;original=p;chosen.value=d.strategy;code.value=d.code;title.value=drafts.value;dirty=false;info.setText('Référence : '+p.name+' · '+p.sha256);draftStatus.setText(p.sha256===d.sha256?'Brouillon rechargé.':'Source serveur modifiée depuis la création du brouillon.');output.empty();display(p);}catch(e){if(live())draftStatus.setText(e.message);}};
      let deleteName='';
      const del=editor.createEl('button',{text:'Supprimer le brouillon sauvegardé',attr:{type:'button'}});
      drafts.onchange=()=>{deleteName='';};
      del.onclick=async()=>{const n=drafts.value;if(!n)return;if(deleteName!==n){deleteName=n;draftStatus.setText('Cliquer de nouveau pour confirmer : '+n);return;}try{const next={...library()};delete next[n];await this.plugin.saveStrategyDrafts(next);if(live()){deleteName='';refreshDrafts();draftStatus.setText('Brouillon supprimé.');}}catch(e){if(live())draftStatus.setText(e.message);}};
      const pair=select('Marché pour audit',pairs);
      button('Auditer la référence serveur',async()=>{if(!original)throw Error('Charge une source');if(!researchNames.has(original.name))throw Error('Cette stratégie est inventoriée mais non autorisée dans le laboratoire.');const reference=await read('strategy/detail',query({name:original.name}));if(reference.sha256!==original.sha256)throw Error('Source laboratoire différente de la référence chargée.');const a=await read('indicator-audit',query({pair:pair.value,strategy:original.name}));output.createEl('p',{text:'Audit de la référence installée, jamais du brouillon · OHLCV '+(a.ohlcv_preserved?'préservé':'non confirmé')+' · '+a.rows+' bougies'});table(['Indicateur','NaN','Infini','Préfixe','Formule'],a.indicators.map(x=>[x.name,x.missing_after_warmup,x.infinite_after_warmup,x.prefix_stable?'OK':'Échec',x.formula_check?.status]));for(const note of a.limitations||[])output.createEl('small',{text:note});});
      void run(async()=>{let list=[];try{list=await read('strategies');}catch(e){if(!snapshot)throw e;}if(!live())return;researchNames=new Set(Array.isArray(list)?list.map(x=>x.name):[]);const names=[...new Set([...researchNames,...(snapshot?.repository||[]).filter(x=>x.is_strategy_candidate).map(x=>x.class_name)])].sort();if(!names.length)throw Error('Aucune stratégie disponible');for(const name of names)chosen.createEl('option',{text:name+(researchNames.has(name)?' · Lab':''),attr:{value:name}});chosen.value=names.includes('QuantCoreSqueezeAggressiveV2')?'QuantCoreSqueezeAggressiveV2':names[0];await load();});return;
    }
    if(tab==='market'){
      const pair=select('Marché',pairs),strategy=select('Stratégie',strategies);
      const load=async()=>{const p=await read('series',query({pair:pair.value,strategy:strategy.value}));if(!live())return;marketTerminal(output,p,live);table(['Date UTC','Open','High','Low','Close','RSI'],p.rows.slice(-12).reverse().map(r=>[r.date,r.open,r.high,r.low,r.close,r.rsi]));};
      button('Graphique',load);
      button('Audit',async()=>{const p=await read('indicator-audit',query({pair:pair.value,strategy:strategy.value}));table(['Indicateur','NaN','Infini','Préfixe','Formule'],p.indicators.map(a=>[a.name,a.missing_after_warmup,a.infinite_after_warmup,a.prefix_stable?'OK':'Échec',a.formula_check?.status]));});
      button('Mother',async()=>{const p=await read('market');if(!live())return;output.createEl('p',{text:'Hyperliquid · '+p.observed_at+' · Régime : '+p.diagnostic.regime_24h+' (diagnostic descriptif)'});table(['Marché','Prix','Variation 24h %','Funding horaire %','Volume 24h USDC'],p.markets.map(x=>[x.coin,x.mark_price,x.change_24h_pct,x.funding_hourly_pct,x.volume_24h_usdc]));});
      void run(load);return;
    }
    if(tab==='indicators'){
      const pair=select('Marché',pairs);
      void run(async()=>{
        const c=await read('indicators');if(!live())return;
        const list=c.indicators.filter(x=>x.supported);
        if(!list.length)throw Error('Catalogue vide');
        const groups=[...new Set(list.map(x=>x.group||'Autres'))].sort();
        const group=select('Famille',[['*','Toutes'],...groups.map(x=>[x,x])]);
        const name=select('Indicateur',list.map(x=>[x.name,x.name+' · '+(x.description||x.name)]));
        if(list.some(x=>x.name==='RSI'))name.value='RSI';
        const params=controls.createDiv({cls:'quant-indicator-params'});
        const description=params.createEl('p');
        const fields=params.createDiv({cls:'quant-market-tools'});
        let inputs=[];
        const defaults=()=>{
          fields.empty();inputs=[];
          const item=list.find(x=>x.name===name.value);if(!item)return;
          description.setText((item.description||item.name)+' · Entrées : '+(item.inputs||[]).join(', ')+' · Sorties : '+(item.outputs||[]).join(', ')+' · Chauffe par défaut : '+(item.lookback??'—'));
          for(const [key,spec] of Object.entries(item.parameter_schema||{})){
            const label=fields.createEl('label',{text:key+' '});
            const field=label.createEl('input',{attr:{type:'number',min:String(spec.min),max:String(spec.max),step:spec.type==='integer'?'1':'any','aria-label':key}});
            field.value=String(item.parameters[key]);inputs.push([key,field,spec]);
          }
          if(!inputs.length)fields.createEl('small',{text:'Aucun paramètre modifiable pour cette fonction.'});
        };
        group.onchange=()=>{const old=name.value;const filtered=list.filter(x=>group.value==='*'||(x.group||'Autres')===group.value);name.empty();for(const x of filtered)name.createEl('option',{text:x.name+' · '+(x.description||x.name),attr:{value:x.name}});name.value=filtered.some(x=>x.name===old)?old:filtered[0]?.name||'';defaults();};
        name.onchange=defaults;defaults();
        const calc=async()=>{
          const values={};
          for(const [key,field,spec] of inputs){const v=Number(field.value);if(!field.value.trim()||!Number.isFinite(v)||v<spec.min||v>spec.max||(spec.type==='integer'&&!Number.isInteger(v)))throw Error('Paramètre invalide : '+key);values[key]=v;}
          const p=await read('indicator-series',query({pair:pair.value,name:name.value,parameters:JSON.stringify(values)}));if(!live())return;
          output.createEl('p',{text:c.library+' '+(c.version||'')+' · '+(p.candles_used??'—')+' bougies · chauffe '+(p.lookback??'—')+' · '+p.outputs.length+' sorties'});
          plot(p.rows,p.outputs,(r,k)=>r.values[k]);audit(p);
          table(['Date',...p.outputs],p.rows.slice(-10).reverse().map(r=>[r.date,...p.outputs.map(k=>r.values[k])]));
          for(const note of p.limitations||[])output.createEl('small',{text:note});
        };
        button('Calculer',calc);await calc();
      });return;
    }
    if(tab==='composer'){
      const pair=select('Marché',pairs);
      const editor=controls.createDiv({cls:'quant-composer'});
      const actions=editor.createDiv({cls:'quant-market-tools'});
      const graph=editor.createDiv({cls:'quant-composer-graph'});
      const feedback=editor.createEl('p',{attr:{role:'status'}});
      const json=editor.createEl('textarea',{attr:{rows:'6','aria-label':'Composition JSON'}});
      const nodes=this.composerNodes ||= [{id:'r',op:'RSI',input:'close',parameters:{timeperiod:14}},{id:'e',op:'EMA',input:'r.real',parameters:{timeperiod:9}}];
      let ops={},max=8;
      const fields=['open','high','low','close','volume'];
      const sources=i=>[...fields,...nodes.slice(0,i).flatMap(n=>(ops[n.op]?.outputs||[]).map(k=>n.id+'.'+k))];
      const serialize=()=>{json.value=JSON.stringify(nodes,null,2);};
      const refreshValidity=()=>{try{validate();feedback.setText('Graphe valide · '+nodes.length+'/'+max+' blocs');}catch(e){feedback.setText(e.message);}};
      const makeSelect=(parent,values,value,label)=>{
        const s=parent.createEl('select',{attr:{'aria-label':label}});
        for(const v of values)s.createEl('option',{text:v,attr:{value:v}});
        s.value=value;return s;
      };
      const validate=()=>{
        if(!nodes.length||nodes.length>max)throw Error('Composition : 1 à '+max+' blocs');
        const ids=new Set(fields);
        nodes.forEach((n,i)=>{
          if(!/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(n.id)||ids.has(n.id))throw Error('Identifiant invalide ou dupliqué : '+n.id);
          ids.add(n.id);
          if(!ops[n.op]||!sources(i).includes(n.input))throw Error('Source ou opération invalide dans '+n.id);
          if(!n.parameters||typeof n.parameters!=='object'||Array.isArray(n.parameters))throw Error('Paramètres invalides');
          for(const [k,v] of Object.entries(n.parameters)){const spec=ops[n.op].schema[k];if(!spec||typeof v!=='number'||!Number.isFinite(v)||v<spec.min||v>spec.max||(spec.type==='integer'&&!Number.isInteger(v)))throw Error('Paramètre invalide : '+n.id+'.'+k);}
          if(n.op==='zscore'&&!('period' in n.parameters))throw Error('Période zscore requise');
        });
      };
      const renderGraph=()=>{
        graph.empty();
        nodes.forEach((n,i)=>{
          const card=graph.createDiv({cls:'quant-composer-node'});
          card.createEl('strong',{text:'0'+(i+1)+' // '+n.id});
          const source=makeSelect(card,[...new Set([...sources(i),n.input])],n.input,'Source '+n.id);
          source.onchange=()=>{n.input=source.value;serialize();refreshValidity();};
          const op=makeSelect(card,Object.keys(ops),n.op,'Opération '+n.id);
          op.onchange=()=>{n.op=op.value;n.parameters={...ops[n.op].defaults};renderGraph();};
          const params=card.createDiv({cls:'quant-composer-params'});
          for(const [key,spec] of Object.entries(ops[n.op]?.schema||{})){
            const label=params.createEl('label',{text:key});
            const field=label.createEl('input',{attr:{type:'number',min:String(spec.min),max:String(spec.max),step:spec.type==='integer'?'1':'any'}});
            field.value=String(n.parameters[key]??ops[n.op].defaults[key]??spec.min);
            field.onchange=()=>{n.parameters[key]=field.value===''?null:Number(field.value);serialize();refreshValidity();};
          }
          card.createEl('small',{text:'SORTIES : '+(ops[n.op]?.outputs||[]).map(k=>n.id+'.'+k).join(' · ')});
          const remove=card.createEl('button',{text:'Supprimer',attr:{type:'button'}});
          remove.disabled=nodes.length===1;
          remove.onclick=()=>{if(nodes.length>1){nodes.splice(i,1);renderGraph();}};
        });
        serialize();
        refreshValidity();
      };
      const load=async()=>{validate();const p=await read('composer/series',query({pair:pair.value,nodes:JSON.stringify(nodes)}));if(!live())return;output.createEl('p',{text:p.candles_used+' bougies analysées · '+p.outputs.length+' sorties'});for(const key of p.outputs)plot(p.rows,[key],(r,k)=>r.values[k]);audit(p);};
      void run(async()=>{
        const c=await read('composer/catalog'),catalog=await read('indicators');if(!live())return;
        max=Math.min(8,c.max_nodes);
        for(const name of c.functions){const item=catalog.indicators.find(x=>x.name===name&&x.supported);if(item){const schema=item.parameter_schema||{};ops[name]={schema,outputs:item.outputs,defaults:Object.fromEntries(Object.keys(schema).map(k=>[k,item.parameters[k]]))};}}
        for(const name of c.transforms)ops[name]={schema:name==='zscore'?{period:{type:'integer',min:2,max:500}}:{},defaults:name==='zscore'?{period:20}:{},outputs:['value']};
        const add=actions.createEl('button',{text:'+ Bloc',attr:{type:'button'}});
        add.onclick=()=>{if(nodes.length>=max){feedback.setText('Maximum '+max+' blocs');return;}let i=1;while(nodes.some(n=>n.id==='n'+i))i++;nodes.push({id:'n'+i,op:'EMA',input:sources(nodes.length).at(-1)||'close',parameters:{timeperiod:14}});renderGraph();};
        const apply=actions.createEl('button',{text:'Importer JSON',attr:{type:'button'}});
        apply.onclick=()=>{const old=nodes.slice();try{const next=JSON.parse(json.value);if(!Array.isArray(next)||next.some(n=>!n||Object.keys(n).sort().join(',')!=='id,input,op,parameters'))throw Error('Format de composition invalide');nodes.splice(0,nodes.length,...next);validate();renderGraph();}catch(e){nodes.splice(0,nodes.length,...old);feedback.setText(e.message);}};
        const savedName=actions.createEl('input',{attr:{type:'text',placeholder:'Nom de composition','aria-label':'Nom de composition'}});
        const library=actions.createEl('select',{attr:{'aria-label':'Compositions sauvegardées'}});
        const refreshLibrary=()=>{library.empty();library.createEl('option',{text:'Compositions sauvegardées',attr:{value:''}});for(const n of Object.keys(this.plugin.settings.compositions||{}).sort())library.createEl('option',{text:n,attr:{value:n}});library.value='';};
        refreshLibrary();
        const save=actions.createEl('button',{text:'Sauvegarder',attr:{type:'button'}});
        save.onclick=async()=>{try{validate();const n=String(savedName.value||'').trim();if(!/^[a-zA-Z0-9 _-]{1,60}$/.test(n)||['__proto__','constructor','prototype'].includes(n))throw Error('Nom : 1 à 60 caractères simples');const old=this.plugin.settings.compositions||{};if(Object.hasOwn(old,n))throw Error('Nom déjà utilisé : choisir un autre nom');if(Object.keys(old).length>=50)throw Error('Bibliothèque pleine');await this.plugin.saveCompositions({...old,[n]:JSON.parse(JSON.stringify(nodes))});if(live()){refreshLibrary();library.value=n;feedback.setText('Composition sauvegardée : '+n);}}catch(e){if(live())feedback.setText(e.message);}};
        const open=actions.createEl('button',{text:'Charger',attr:{type:'button'}});
        open.onclick=()=>{const old=nodes.slice();try{const next=this.plugin.settings.compositions?.[library.value];if(!Array.isArray(next))throw Error('Choisir une composition');nodes.splice(0,nodes.length,...JSON.parse(JSON.stringify(next)));validate();renderGraph();}catch(e){nodes.splice(0,nodes.length,...old);feedback.setText(e.message);}};
        const remove=actions.createEl('button',{text:'Supprimer de la bibliothèque',attr:{type:'button'}});
        let confirmName='';
        remove.onclick=async()=>{const n=library.value;if(!n)return;if(confirmName!==n){confirmName=n;feedback.setText('Cliquer de nouveau pour confirmer la suppression : '+n);return;}try{const next={...this.plugin.settings.compositions};delete next[n];await this.plugin.saveCompositions(next);confirmName='';if(live()){refreshLibrary();feedback.setText('Composition supprimée');}}catch(e){if(live())feedback.setText(e.message);}};
        library.onchange=()=>{confirmName='';};
        button('Calculer la composition',load);renderGraph();await load();
      });return;
    }
    if(tab==='compare'){
      void run(async()=>{const history=(await read('experiments')).filter(x=>x.status==='completed');if(!live())return;
        const choices=history.slice(0,20).map(x=>{const l=controls.createEl('label',{text:x.strategy+' '+x.timerange+' · '+String(x.id).slice(0,8)+' '});const i=l.createEl('input',{attr:{type:'checkbox'}});i.checked=false;return [i,x.id];});
        if(choices.length)choices[0][0].checked=true;
        const compare=async()=>{const ids=choices.filter(x=>x[0].checked).map(x=>x[1]);if(ids.length<1||ids.length>4)throw Error('Choisir 1 à 4 expériences');const q=new URLSearchParams();ids.forEach(x=>q.append('id',x));const p=await read('compare',q);output.createEl('p',{text:p.same_conditions?'Conditions de simulation comparables (historiques non figés)':'Attention : conditions de simulation différentes.'});const dates=[...new Set(p.experiments.flatMap(e=>e.curve.map(r=>r.date)))].sort();const keys=p.experiments.map((e,i)=>String(e.id||ids[i]).slice(0,8));const series=p.experiments.map(e=>new Map(e.curve.map(r=>[r.date,r.return_pct])));const last=series.map(()=>0);const aligned=dates.map(date=>{const values={};series.forEach((s,i)=>{if(s.has(date))last[i]=s.get(date);values[keys[i]]=last[i];});return {date,values};});output.createEl('p',{text:'Rendement réalisé cumulé (%) · dates UTC communes, report du dernier PnL connu entre clôtures.'});plot(aligned,keys,(r,k)=>r.values[k]);table(['ID','Stratégie','Période','Trades','Profit %','Drawdown','Profit factor'],p.experiments.map((e,i)=>[keys[i],e.strategy,e.timerange,e.metrics.total_trades,Number.isFinite(e.metrics.profit_total)?(e.metrics.profit_total*100).toFixed(2):null,e.metrics.max_drawdown_account,e.metrics.profit_factor]));for(const [i,e] of p.experiments.entries()){output.createEl('h3',{text:'Résultats par marché · '+keys[i]});table(['Paire','Trades','Profit USDC'],(e.per_pair||[]).map(r=>[r.pair,r.trades,r.profit_abs]));}};
        button('Comparer',compare);if(choices.length)await compare();
      });return;
    }
    if(tab==='backtest'||tab==='hyperopt'){
      const strategy=select('Stratégie',strategies),pair=select('Marché',pairs),start=input('Début','2026-11-01','date'),end=input('Fin exclue','2026-11-22','date'),fee=input('Frais %','0.05','number');
      const chosenPairs=pairs.map(([value,label])=>{const l=controls.createEl('label',{text:label+' '});const c=l.createEl('input',{attr:{type:'checkbox'}});c.checked=false;return [value,c];});
      const secret=local?null:input('Clé de calcul (non enregistrée)','','password');
      const epochs=tab==='hyperopt'?input('Époques',50,'number'):null;
      const workers=tab==='hyperopt'?select('Workers',[['1','1'],['2','2']]):null;
      const loss=tab==='hyperopt'?select('Loss',['MultiMetricHyperOptLoss','SharpeHyperOptLoss','SortinoHyperOptLoss','MaxDrawDownHyperOptLoss'].map(x=>[x,x])):null;
      const seed=tab==='hyperopt'?input('Graine',42,'number'):null;
      const spaces=tab==='hyperopt'?['buy','sell','roi','stoploss','trailing'].map(k=>{const l=controls.createEl('label',{text:k+' '});const c=l.createEl('input',{attr:{type:'checkbox'}});c.checked=['roi','stoploss'].includes(k);return [k,c];}):[];
      let allowed=false;
      const resultSelect=select('Rapport',[['','Sélection automatique']]);
      let resultId='';
      resultSelect.onchange=()=>{resultId=resultSelect.value;};
      const showResult=async(id)=>{
        if(tab==='hyperopt'){
          const r=await read('hyperopt/result',query({id}));if(!live())return;
          output.createEl('h3',{text:'Hyperopt · '+r.strategy+' · '+r.epochs_observed+'/'+r.epochs_requested+' époques enregistrées'});
          plot(r.rows,['loss'],(row,k)=>row[k]);
          if(r.best){table(['Meilleure époque','Loss','Trades','Profit %','Drawdown'],[[r.best.epoch,r.best.loss,r.best.total_trades,Number.isFinite(r.best.profit_total)?100*r.best.profit_total:null,r.best.max_drawdown_account]]);table(['Paramètre','Valeur'],Object.entries(r.best.parameters));}
          for(const note of r.limitations||[])output.createEl('small',{text:note});
        }else{
          const q=new URLSearchParams({id}),r=await read('compare',q);if(!live())return;
          const e=r.experiments[0];output.createEl('h3',{text:e.strategy+' · '+e.timerange});
          plot(e.curve,['return_pct'],(row,k)=>row[k]);
          table(['Métrique','Valeur'],Object.entries(e.metrics).map(([k,v])=>[k,typeof v==='object'?JSON.stringify(v):v]));
          table(['Paire','Trades','Profit USDC'],e.per_pair.map(x=>[x.pair,x.trades,x.profit_abs]));
          for(const note of r.limitations||[])output.createEl('small',{text:note});
        }
      };
      const load=async()=>{
        clearTimeout(this.jobPoll);
        const j=await read('backtest/status');if(!live())return;
        allowed=!!j.enabled&&(local||j.lan_submit===true);
        const active=['queued','running'].includes(j.status);
        launch.disabled=!allowed||active;
        table(['Studio','Calcul','Type','Phase','Durée (s)','Erreur'],[[allowed?'Activé':'Lecture seule',j.status,j.kind,j.phase,j.elapsed_seconds,j.error]]);
        if(active){output.createEl('p',{text:'Calcul en cours · progression exacte non fournie par le moteur.'});this.jobPoll=setTimeout(()=>{if(live())void run(load);},5000);return;}
        const history=await read(tab==='hyperopt'?'hyperopt/history':'experiments');if(!live())return;
        if(tab==='hyperopt')table(['Date','Stratégie','Époques','Workers','Loss','État','Rapport'],history.map(x=>[x.created_at,x.strategy,x.epochs,x.workers,x.loss,x.status,x.report]));
        else table(['ID','Stratégie','Période','État','Trades','Profit %'],history.map(x=>[x.id?.slice(0,8),x.strategy,x.timerange,x.status,x.metrics?.total_trades,Number.isFinite(x.metrics?.profit_total)?100*x.metrics.profit_total:null]));
        const complete=history.filter(x=>x.status==='completed'&&typeof x.id==='string'&&/^[a-f0-9]{32}$/.test(x.id));
        resultSelect.empty();resultSelect.createEl('option',{text:'Choisir un rapport',attr:{value:''}});
        for(const x of complete)resultSelect.createEl('option',{text:x.strategy+' · '+x.timerange+' · '+x.id.slice(0,8),attr:{value:x.id}});
        if(!complete.some(x=>x.id===resultId))resultId=complete.find(x=>x.id===j.experiment_id&&j.kind===tab)?.id||complete[0]?.id||'';
        resultSelect.value=resultId;
        if(resultId)await showResult(resultId);
      };
      button('Actualiser état',load);
      button('Afficher le rapport',async()=>{if(!resultId)throw Error('Choisir un rapport');await showResult(resultId);});
      const launch=button('Lancer la simulation',async()=>{
        if(!allowed)throw Error('Lancement non activé sur le serveur');
        if(!local&&secret.value.length<32)throw Error('Clé de calcul requise');
        const body={strategy:strategy.value,pairs:chosenPairs.some(x=>x[1].checked)?chosenPairs.filter(x=>x[1].checked).map(x=>x[0]):[pair.value],timerange:start.value.replaceAll('-','')+'-'+end.value.replaceAll('-',''),fee:Number(fee.value)/100};
        if(!start.value||!end.value||start.value>=end.value||!fee.value||!Number.isFinite(body.fee)||body.fee<0||body.fee>0.01)throw Error('Paramètres invalides');
        if(tab==='hyperopt'){const n=Number(epochs.value);if(!Number.isInteger(n)||n<1||n>500)throw Error('Époques : 1 à 500');const selected=spaces.filter(x=>x[1].checked).map(x=>x[0]);const random=Number(seed.value);if(!selected.length||!Number.isInteger(random)||random<1||random>2147483647)throw Error('Espaces ou graine invalides');Object.assign(body,{epochs:n,workers:Number(workers.value),spaces:selected,loss:loss.value,seed:random});}
        let headers;
        if(local){const session=await read('backtest/session');if(!session.enabled||!session.token)throw Error('Studio désactivé');headers={Origin:base.slice(0,-1),'X-Quant-Token':session.token};}
        else headers={'X-Quant-Key':secret.value};
        if(!live())return;
        launch.disabled=true;
        let response;try{response=await requestUrl({url:base+'api/'+tab,method:'POST',contentType:'application/json',headers,body:JSON.stringify(body),throw:false});}catch(e){if(live())launch.disabled=!allowed;throw e;}
        if(response.status!==202){if(live())launch.disabled=!allowed;throw Error(response.json?.error||'HTTP '+response.status);}
        await load();
      });
      launch.disabled=true;
      if(!local)page.createEl('p',{text:'Réseau local : lancement disponible si activé sur le serveur avec une clé de calcul. Clé non sauvegardée ; HTTP non chiffré, réseau de confiance uniquement.'});
      page.createEl('p',{text:'Simulation historique uniquement. Un calcul à la fois, 1–2 workers, aucun export automatique de paramètres.'});
      void run(load);return;
    }
    status.setText('Module inconnu');
  }
  renderHome(generation) {
    const page = this.contentEl.createDiv({cls:'quant-native-home'});
    page.createEl('h2',{text:'QuantCore · Tableau de bord'});
    page.createEl('small',{text:'Plugin '+(this.plugin.manifest?.version||'2.6.1')+' · '+(typeof process!=='undefined'?process.platform:'mobile')});
    const base=researchBase(this.plugin.settings.endpoint);
    const status = page.createEl('p',{text:'Connexion à '+base+'…',attr:{role:'status'}});
    const metrics = page.createDiv({cls:'quant-native-metrics'});
    const snapshot=localStrategyCatalog(this.app);
    const catalog=metrics.createDiv({cls:'quant-native-metric'});
    catalog.createEl('small',{text:'Bibliothèque moteur / Git'});
    const count=rows=>new Set(rows.filter(x=>x.is_strategy_candidate).map(x=>x.class_name)).size;
    catalog.createEl('strong',{text:snapshot?count(snapshot.engine)+' / '+count(snapshot.repository)+' classes':'Inventaire non disponible sur ce poste'});
    if(snapshot)catalog.createEl('small',{text:'Inventaire : '+snapshot.generated_at});
    const cards = [
      ['inventory','Données',data=>{if(!Array.isArray(data))throw Error('Format invalide');return data.filter(x=>x.status==='complete').length+' / '+data.length+' séries continues';}],
      ['experiments','Expériences',data=>{if(!Array.isArray(data))throw Error('Format invalide');return data.filter(x=>x.status==='completed').length+' terminées';}],
      ['indicators','Indicateurs',data=>data.indicators.length+' fonctions '+data.library],
      ['strategies','Stratégies autorisées Lab',data=>data.length+' disponibles'],
      ['backtest/status','Calculs',data=>data.enabled&&(isLoopback(base)||data.lan_submit===true)?String(data.status):'Lecture seule · '+String(data.status)]
    ];
    const tasks=cards.map(async ([route,label,format])=>{
      const card=metrics.createDiv({cls:'quant-native-metric'});
      card.createEl('small',{text:label});
      const value=card.createEl('strong',{text:'…'});
      try {
        const data=await readLocal(route,undefined,base);
        if(this.generation!==generation)return false;
        value.setText(format(data));
        return true;
      } catch(error) {
        if(this.generation===generation)value.setText('Indisponible : '+error.message);
        return false;
      }
    });
    Promise.all(tasks).then(results=>{
      if(this.generation===generation)status.setText(results.every(Boolean)?'Laboratoire connecté · '+base:results.filter(Boolean).length+' / '+results.length+' services répondent. Vérifier '+base);
    });
    page.createEl('p',{text:'Trading : connexion sécurisée via la passerelle locale 8766. Le laboratoire reste indépendant.'});
    
  }
  onClose() {
    clearTimeout(this.jobPoll);
    clearTimeout(this.tradingPoll);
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
      .setDesc('Adresse commune à toutes les machines : http://192.168.2.132:8766/ par exemple. QuantCore utilise automatiquement le même hôte sur le port 8787. Aucun identifiant n’est synchronisé.')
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
    if(saved?.compositions&&typeof saved.compositions==='object'&&!Array.isArray(saved.compositions))this.settings.compositions=Object.fromEntries(Object.entries(saved.compositions).filter(([k,v])=>/^[a-zA-Z0-9 _-]{1,60}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&Array.isArray(v)&&v.length>=1&&v.length<=8).slice(0,50));
    if(saved?.strategyDrafts&&typeof saved.strategyDrafts==='object'&&!Array.isArray(saved.strategyDrafts))this.settings.strategyDrafts=Object.fromEntries(Object.entries(saved.strategyDrafts).filter(([k,v])=>/^[a-zA-Z0-9 _-]{1,60}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&v&&typeof v.strategy==='string'&&typeof v.sha256==='string'&&typeof v.code==='string'&&v.code.length<=65536).slice(0,20));
    try { if (saved?.endpoint) this.settings.endpoint = normalizeEndpoint(saved.endpoint); } catch {}
    this.registerView(VIEW_TYPE, leaf => new TradingView(leaf, this));
    this.addRibbonIcon('chart-candlestick', 'Ouvrir Trading · FreqUI', () => this.activateView());
    this.addCommand({ id: 'open-quant-trading', name: 'Ouvrir Trading · FreqUI', callback: () => this.activateView('trading') });
    this.addCommand({ id: 'open-quant-research', name: 'Ouvrir QuantCore · Recherche', callback: () => this.activateView('research') });
    this.addCommand({ id: 'open-quant-indicators', name: 'Ouvrir QuantCore · Indicateurs', callback: () => this.activateView('indicators') });
    this.addSettingTab(new TradingSettings(this.app, this));
    this.startupCancelled = false;
    this.app.workspace.onLayoutReady(() => {
      if (!this.startupCancelled) this.openAtStartup().catch(error => console.error('[QuantCore] Startup:', error));
    });
  }
  async applyEndpoint(input) {
    const next = { ...this.settings, endpoint: normalizeEndpoint(input) };
    await this.saveData(next);
    this.tradingSession=null;
    this.configDraft=null;
    this.tradingAuthGeneration=(this.tradingAuthGeneration||0)+1;
    this.settings = next;
    for (const view of this.views) view.render();
  }
  async saveCompositions(compositions) {
    const next={...this.settings,compositions};
    await this.saveData(next);this.settings=next;
  }
  async saveStrategyDrafts(strategyDrafts) {
    const next={...this.settings,strategyDrafts};
    await this.saveData(next);this.settings=next;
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
    if ((tab === HOME || tab === 'trading' || sectionUrl(tab)) && leaf.view instanceof TradingView) {
      leaf.view.tab = tab;
      leaf.view.render();
    }
  }
  onunload() {
    this.startupCancelled = true;
    this.tradingSession=null;
    this.tradingAuthGeneration=(this.tradingAuthGeneration||0)+1;
    for (const view of [...this.views]) view.onClose();
  }
}

module.exports = QuantTrading;
