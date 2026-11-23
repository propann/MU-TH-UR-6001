import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { syncBuiltinESMExports } from 'node:module';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startWebServer } from '../dist/web/server.js';
import { saveEncryptedApiKey } from '../dist/security/vault.js';
import { renderChatPage } from '../dist/web/chat-page.js';

// Transport HTTP en mémoire : mêmes routes et authentification, sans socket système.
test('chat : mémoire et Obsidian locaux, validation, sources, Inbox et exclusion distante', async () => {
  const home = await mkdtemp(join(tmpdir(), 'knowledge-chat-'));
  const vault = join(home, 'vault'), inbox = join(vault, 'Inbox');
  await mkdir(inbox, { recursive: true });
  await writeFile(join(vault, 'Serveur.md'), 'Le serveur utilise une sauvegarde quotidienne.');
  let handler;
  const speechCalls = [];
  const createServer = http.createServer, nativeFetch = globalThis.fetch;
  http.createServer = listener => {
    handler = listener;
    const transport = new EventEmitter();
    transport.listen = (port, host, ready) => ready();
    transport.address = () => ({ port: 3211 });
    transport.close = done => done();
    return transport;
  };
  syncBuiltinESMExports();
  let server;
  try {
    server = await startWebServer({ controlHome: home, vaultPath: vault, inboxPath: inbox, embedding: null, port: 0, speech: {
      async status() { return { available:true, engine:'piper', voice:'test', message:'prête' }; },
      async synthesize(text, rate) { speechCalls.push({text,rate}); return { audio:'UklGRg==',mimeType:'audio/wav',engine:'piper' }; }
    } });
    const call = (url, body, authenticated = true, headers = {}) => new Promise(resolve => {
      const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]);
      Object.assign(req, { method: body === undefined ? 'GET' : 'POST', url, headers: { ...headers } });
      const res = { statusCode: 200, headersSent: false, body: '', headers: {}, setHeader(key, value) { this.headers[key] = value; }, write(text) { this.headersSent = true; this.body += text; }, end(text = '') { this.body += text; resolve({ status: this.statusCode, text: this.body, json: () => JSON.parse(this.body) }); } };
      handler(req, res);
    });
    assert.equal((await call('/api/memory', undefined, false)).status, 200);
    assert.equal((await call('/api/conversations', undefined, false)).status,200);
    const created=await call('/api/conversations',{model:'qwen3:8b'});
    assert.equal(created.status,201);
    const thread=created.json();
    assert.equal((await call('/api/conversations')).json().conversations[0].messages,undefined);
    assert.equal((await call('/api/speech/status')).json().available, true);
    assert.equal((await call('/api/speech', {text:'Bonjour',rate:.9})).json().engine, 'piper');
    assert.deepEqual(speechCalls,[{text:'Bonjour',rate:.9}]);
    assert.equal((await call('/api/memory', { content: 'injection' }, true, { origin: 'https://autre.example', host: '127.0.0.1:3211' })).status, 403);
    assert.equal((await call('/api/memory')).json().memories.length, 0);
    const tradingCalls=[];
    globalThis.fetch=async(url,options)=>{
      const address=String(url);tradingCalls.push(address);assert.equal(options.method,'GET');
      if(address.endsWith('/api/health'))return Response.json({ok:true});
      if(address.endsWith('/api/bot/control'))return Response.json({dryRun:true,status:'running'});
      return Response.json({messages:['journal de test']});
    };
    const trading=(await call('/api/trading/status')).json();assert.equal(trading.data.dry_run,true);assert.equal(trading.readOnly,true);
    assert.equal((await call('/api/trading/logs?limit=5')).json().data.messages[0],'journal de test');
    assert.equal((await call('/api/trading/logs?limit=999')).status,400);
    assert.equal((await call('/api/trading/status',{action:'start'})).status,404);
    assert.ok(tradingCalls.every(url=>url.startsWith('http://127.0.0.1:3000/quant/api/')));
    assert.equal((await call('/api/watch/articles?query=test')).status,404);
    assert.equal((await call('/login')).status,404);
    assert.equal((await call('/session',{token:'ancien'})).status,404);
    globalThis.fetch = async () => Response.json({ models: [{name:'qwen3:8b'}, {name:'embeddinggemma:latest'}] });
    assert.deepEqual((await call('/api/chat/models')).json().models, [{name:'qwen3:8b'}]);
    assert.equal((await call('/api/memory', { content: 'Repère mémoire privé.' })).status, 201);
    assert.equal((await call('/api/memory')).json().memories[0].status, 'confirmed');
    assert.equal((await call('/api/knowledge/reindex', {})).json().notes, 1);
    assert.equal((await call('/api/vault/search', { query: 'sauvegarde' })).json().matches[0].path, 'Serveur.md');
    let upstreamBodies = [], phase = 0;
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'http://127.0.0.1:11434/api/chat');
      const body = JSON.parse(init.body); upstreamBodies.push(body);
      const calls = [
        { name: 'memory_propose', arguments: { content: 'Le serveur doit être testé.', kind: 'task' } },
        { name: 'inbox_save', arguments: { name: 'reprise', content: 'Tester la restauration.' } },
      ];
      return Response.json({ message: phase++ === 0 ? { role: 'assistant', content: '', tool_calls: calls.map(fn => ({ function: fn })) } : { content: 'Brouillon créé : Inbox/reprise.md. Source : Serveur.md' } });
    };
    const result = await call('/api/chat?stream=1', { model: 'qwen3:8b', vaultContext: true, conversationId:thread.id,conversationRevision:0,messages: [{ role: 'user', content: 'serveur sauvegarde' }] });
    assert.equal(result.status, 200);
    const instructions=upstreamBodies[0].messages.filter(message=>message.role==='system').map(message=>message.content).join('\n');
    assert.match(instructions,/SuperIA Bridge/);assert.match(instructions,/ne dépend pas de Copilot/);
    assert.match(instructions,/Tu es MOTHER, appelée MAMAN/);
    assert.match(instructions,/Azoth est le nom de l’utilisateur, jamais ton propre nom/);
    assert.match(instructions,/lecture seule de Quant Core/);
    assert.match(result.text, /Serveur.md/);
    assert.match(result.text, /"type":"conversation"/);
    const stored=(await call('/api/conversations/item?id='+thread.id)).json();
    assert.equal(stored.revision,1);assert.equal(stored.messages.length,2);
    assert.deepEqual(stored.messages[1].sources,['Serveur.md']);
    assert.equal(stored.messages[1].model,'qwen3:8b');
    const draftNames = await readdir(inbox);
    assert.equal(draftNames.length, 1);
    assert.match(draftNames[0], /reprise\.md$/);
    const note = await readFile(join(inbox, draftNames[0]), 'utf8');
    assert.match(note, /status: brouillon/);
    assert.match(note, /\[\[Serveur\]\]/);
    const memories = (await call('/api/memory')).json().memories;
    const proposal = memories.find(m => m.status === 'proposal');
    assert.ok(proposal);
    assert.equal(proposal.model, 'qwen3:8b');
    assert.deepEqual(proposal.sources, ['Serveur.md']);
    assert.doesNotMatch(JSON.stringify(upstreamBodies[0].messages), /Le serveur doit être testé/);
    await call('/api/memory', { action: 'confirm', id: proposal.id });
    upstreamBodies = [];
    await call('/api/chat', { model: 'qwen3:8b', vaultContext: true, conversationId:thread.id,conversationRevision:1,messages: [{ role: 'user', content: 'serveur' }] });
    assert.match(JSON.stringify(upstreamBodies[0].messages), /Le serveur doit être testé/);
    assert.match(JSON.stringify(upstreamBodies[0].messages),/serveur sauvegarde/);
    assert.equal((await call('/api/chat',{model:'qwen3:8b',conversationId:thread.id,conversationRevision:1,messages:[{role:'user',content:'Ancienne révision'}]})).status,409);
    // Le bouton désactivé doit aussi retirer les outils et l’injection côté serveur.
    upstreamBodies = [];
    await call('/api/chat', { model: 'qwen3:8b', vaultContext: false, memoryContext: false, messages: [{ role: 'user', content: 'serveur' }] });
    assert.ok(upstreamBodies[0].tools.every(t => !['memory_propose','memory_search','vault_search','mother_vault_context','inbox_save'].includes(t.function.name)));
    assert.doesNotMatch(JSON.stringify(upstreamBodies[0].messages), /Le serveur doit être testé|sauvegarde quotidienne/);
    // Deux appareils : ni double réponse ni suppression pendant une génération.
    const active=(await call('/api/conversations',{model:'qwen3:8b'})).json();
    let releaseResponse, started;
    const startedPromise=new Promise(resolve=>{started=resolve;});
    globalThis.fetch=async()=>{started();return await new Promise(resolve=>{releaseResponse=resolve;});};
    const pending=call('/api/chat',{model:'qwen3:8b',conversationId:active.id,conversationRevision:0,messages:[{role:'user',content:'Première question'}]});
    await startedPromise;
    try {
      assert.equal((await call('/api/chat',{model:'qwen3:8b',conversationId:active.id,conversationRevision:0,messages:[{role:'user',content:'Question concurrente'}]})).status,409);
      assert.equal((await call('/api/conversations/delete',{id:active.id,revision:0})).status,409);
    } finally {releaseResponse(Response.json({message:{content:'Réponse enregistrée'}}));}
    assert.equal((await pending).json().conversation.revision,1);
    globalThis.fetch=async()=>Response.json({error:'Erreur simulée'},{status:503});
    assert.equal((await call('/api/chat',{model:'qwen3:8b',conversationId:active.id,conversationRevision:1,messages:[{role:'user',content:'Échec simulé'}]})).status,503);
    assert.equal((await call('/api/conversations/item?id='+active.id)).json().revision,1);
    globalThis.fetch=async()=>Response.json({message:{content:'Nouvelle réponse'}});
    assert.equal((await call('/api/chat',{model:'qwen3:8b',conversationId:active.id,conversationRevision:1,messages:[{role:'user',content:'Réessayer'}]})).json().conversation.revision,2);
    // Un coffre démonté ne doit pas empêcher Ollama de répondre ni réutiliser l'index ancien.
    await rename(vault, vault + '-offline');
    try {
      globalThis.fetch = async (url, init) => {
        assert.equal(url, 'http://127.0.0.1:11434/api/chat');
        const body = JSON.parse(init.body);
        assert.ok(body.tools.every(tool => !['vault_search','inbox_save'].includes(tool.function.name)));
        assert.match(JSON.stringify(body.messages), /Aucun extrait du coffre/);
        assert.doesNotMatch(JSON.stringify(body.messages), /SOURCE: Serveur.md/);
        return Response.json({message:{content:'Réponse sans coffre'}});
      };
      const fallback = await call('/api/chat', { model:'qwen3:8b', vaultContext:true, messages:[{role:'user',content:'sauvegarde'}] });
      assert.equal(fallback.status, 200);
      assert.equal(fallback.json().message, 'Réponse sans coffre');
      assert.deepEqual(fallback.json().sources, []);
      assert.match(fallback.json().warnings[0], /Coffre indisponible/);
      const streamed = await call('/api/chat?stream=1', { model:'qwen3:8b', vaultContext:true, messages:[{role:'user',content:'sauvegarde'}] });
      assert.match(streamed.text, /"type":"warning"/);
      assert.match(streamed.text, /"type":"done"/);
    } finally { await rename(vault + '-offline', vault); }
    await saveEncryptedApiKey('mistral', 'fake-key-only-for-test', { root: home });
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'https://api.mistral.ai/v1/chat/completions');
      const body = JSON.parse(init.body);
      assert.doesNotMatch(JSON.stringify(body), /Repère mémoire privé|Le serveur doit être testé|sauvegarde quotidienne/);
      assert.equal(body.messages.some(m => m.role === 'system'), false);
      assert.equal(body.tools, undefined);
      return Response.json({ choices: [{ message: { content: 'Réponse distante' } }] });
    };
    assert.equal((await call('/api/chat', { provider: 'mistral', vaultContext: true, memoryContext: true, messages: [{ role: 'user', content: 'serveur' }] })).status, 200);
    assert.equal((await call('/api/chat',{provider:'mistral',conversationId:active.id,conversationRevision:2,messages:[{role:'user',content:'Serveur'}]})).status,400);
    assert.equal((await call('/api/conversations/delete',{id:active.id,revision:2})).status,200);
    assert.equal((await call('/api/conversations')).json().conversations.some(item=>item.id===active.id),false);
    await call('/api/memory', { action: 'delete', id: proposal.id });
    assert.equal((await call('/api/memory')).json().memories.length, 1);
    const page = renderChatPage();
    new Function(page.match(/<script>([\s\S]*?)<\/script>/)[1]);
    assert.match(page, /id="memoryDialog"/);
    assert.doesNotMatch(page, /y compris Mistral/);
    await server.close();
    server=await startWebServer({controlHome:home,vaultPath:vault,inboxPath:inbox,embedding:null,port:0});
    globalThis.fetch=async(url)=>{
      assert.equal(url,'http://127.0.0.1:11434/api/tags');
      return Response.json({models:[{name:'qwen3:8b'},{name:'qwen3.5:9b'},{name:'qwen3.5:0.8b'},{name:'huihui_ai/qwen3.5-abliterated:9b'},{name:'embeddinggemma:latest'}]});
    };
    const direct=await call('/api/chat/models',undefined,false);
    assert.equal(direct.status,200);
    assert.deepEqual(direct.json().models.map(model=>model.name),['qwen3:8b','qwen3.5:9b','qwen3.5:0.8b','huihui_ai/qwen3.5-abliterated:9b']);
    assert.equal((await call('/api/memory',undefined,false)).status,200);
    assert.equal((await call('/api/memory',{content:'Ne doit pas être écrit'},false,{origin:'https://autre.example',host:'127.0.0.1:3211'})).status,403);
    // Les appels annoncés et exécutés doivent rester cohérents, avec une réponse finale sans outils.
    const toolBodies=[];
    globalThis.fetch=async(url,options)=>{
      assert.equal(url,'http://127.0.0.1:11434/api/chat');
      const body=JSON.parse(options.body);toolBodies.push(body);
      const previous=body.messages.filter(message=>message.role==='assistant' && message.tool_calls).at(-1);
      if(previous)assert.equal(previous.tool_calls.length,4);
      if(toolBodies.length<=5)return Response.json({message:{content:'',tool_calls:Array.from({length:6},()=>({function:{name:'calc',arguments:{expression:'1+1'}}}))}});
      assert.equal(body.tools,undefined);
      assert.equal(body.messages.filter(message=>message.role==='tool').length,20);
      assert.match(body.messages.at(-1).content,/Aucun outil/);
      return Response.json({message:{content:'Réponse finale après les outils.'}});
    };
    const bounded=await call('/api/chat',{model:'qwen3:8b',think:false,memoryContext:false,vaultContext:false,messages:[{role:'user',content:'Test de la limite des outils'}]});
    assert.equal(bounded.status,200);assert.equal(bounded.json().message,'Réponse finale après les outils.');assert.equal(toolBodies.length,6);


  } finally {
    globalThis.fetch = nativeFetch;
    if (server) await server.close();
    http.createServer = createServer; syncBuiltinESMExports();
    await rm(home, { recursive: true, force: true });
  }
});
