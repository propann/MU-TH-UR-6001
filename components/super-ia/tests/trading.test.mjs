import test from 'node:test';
import assert from 'node:assert/strict';
import {readTradingStatus,readTradingLogs} from '../dist/web/trading.js';

test('suivi du bot direct : GET uniquement, mode moteur, heartbeat et journaux bornés',async()=>{
  const native=globalThis.fetch,addresses=[];
  try {
    globalThis.fetch=async(url,options)=>{
      const path=new URL(url).pathname;addresses.push(String(url));
      assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
      if(path.endsWith('/health'))return Response.json({ok:true});
      if(path.endsWith('/control'))return Response.json({status:'running',dryRun:true,exchange:'test',profitTotal:4,stakeCurrency:'USDC'});
      return Response.json({messages:["Bot heartbeat. PID=1, version='test', state='STOPPED'","Bot heartbeat. PID=1, version='test', state='RUNNING'",'autre ligne']});
    };
    const data=await readTradingStatus();assert.equal(data.online,true);assert.equal(data.dry_run,true);assert.equal(data.bot_state,'RUNNING');assert.equal(data.profit_total,4);
    assert.equal(data.declared_mode,undefined);
    assert.equal((await readTradingLogs(1)).messages.length,1);
    assert.ok(addresses.every(url=>url.startsWith('http://127.0.0.1:3000/quant/api/')));
    await assert.rejects(()=>readTradingLogs(201),/Limite/);
    globalThis.fetch=async()=>new Response('x'.repeat(256001));
    await assert.rejects(()=>readTradingLogs(),/trop volumineuse/);
  } finally {globalThis.fetch=native;}
});

test('suivi dégradé ou hors ligne : aucun mode de simulation inventé',async()=>{
  const native=globalThis.fetch,previousBase=process.env.QUANT_CORE_URL;
  try {
    globalThis.fetch=async()=>{throw new Error('Hors ligne');};
    const offline=await readTradingStatus();assert.equal(offline.online,false);assert.equal(offline.dry_run,undefined);
    globalThis.fetch=async(url)=>String(url).endsWith('/api/health')?Response.json({ok:true}):Response.json({error:'Indisponible'},{status:503});
    const partial=await readTradingStatus();assert.equal(partial.online,true);assert.equal(partial.degraded,true);assert.equal(partial.dry_run,undefined);
    await assert.rejects(()=>readTradingLogs(),/HTTP 503/);
    process.env.QUANT_CORE_URL='http://192.168.2.99:3000/quant';
    await assert.rejects(()=>readTradingLogs(),/boucle locale/);
  } finally {if(previousBase===undefined)delete process.env.QUANT_CORE_URL;else process.env.QUANT_CORE_URL=previousBase;globalThis.fetch=native;}
});

test('vue détaillée : paramètres stricts, transport GET fixe et dry-run obligatoire',async()=>{
 const {readTradingView}=await import('../dist/web/trading.js');const native=globalThis.fetch;
 try{
  let count=0;globalThis.fetch=async(url,options)=>{count++;assert.equal(options.method,'GET');assert.equal(String(url),'http://127.0.0.1:3000/quant/api/obsidian?section=history&offset=50');return Response.json({readOnly:true,dryRun:true,data:{trades:[]}});};
  assert.equal((await readTradingView(new URLSearchParams({section:'history',offset:'50'}))).dryRun,true);
  for(const params of [{section:'stop'},{section:'history',offset:'-1'},{section:'candles',pair:'../../etc/passwd',timeframe:'5m'}])await assert.rejects(()=>readTradingView(new URLSearchParams(params)));
  assert.equal(count,1);
  globalThis.fetch=async()=>Response.json({readOnly:true,dryRun:false,data:{}});
  await assert.rejects(()=>readTradingView(new URLSearchParams()),/dry-run/);
 }finally{globalThis.fetch=native;}
});
