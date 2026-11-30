import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {memoryHttp} from './http-memory.mjs';
import {createObsidianEntry} from '../dist/web/obsidian-entry.js';
import {startWebServer} from '../dist/web/server.js';

test('entrée Obsidian native : mêmes ports, Bearer exigé sur le LAN, liste blanche conservée',async()=>{
  const transport=memoryHttp(),originalFetch=globalThis.fetch;
  const home=await mkdtemp(join(tmpdir(),'obsidian-entry-'));let server;
  try {
    await mkdir(join(home,'vault'));
    globalThis.fetch=async(url,options)=>{
      assert.equal(String(url),'http://127.0.0.1:11434/api/tags');
      return Response.json({models:[{name:'qwen3:8b'}]});
    };
    server=await startWebServer({port:0,obsidianPort:8765,controlHome:home,embedding:null,vaultPath:join(home,'vault')});
    const publicBase='http://pop-os.local:8765';
    const health=await transport.request(publicBase+'/healthz');assert.equal((await health.json()).mode,'obsidian');
    // Sans jeton ou avec un mauvais jeton : 401 sur toute route /ia/*.
    assert.equal((await transport.request(publicBase+'/ia/api/chat/models')).status,401);
    assert.equal((await transport.request(publicBase+'/ia/api/chat/models',{headers:{authorization:'Bearer '+'0'.repeat(64)}})).status,401);
    const token=(await readFile(join(home,'lan-token'),'utf8')).trim();
    assert.match(token,/^[a-f0-9]{64}$/);
    const auth={authorization:'Bearer '+token};
    const models=await transport.request(publicBase+'/ia/api/chat/models',{headers:auth});assert.equal(models.status,200);
    assert.deepEqual((await models.json()).models,[{name:'qwen3:8b'}]);assert.equal(models.headers.get('set-cookie'),null);
    await assert.rejects(stat(join(home,'web','access.token')),error=>error.code==='ENOENT');
    for(const [path,method] of [['/login','GET'],['/ia/login','GET'],['/ia/logout','POST'],['/ia/session','POST'],['/api/rack/internal/call','POST'],['/api/feeds','GET'],['/ia/api/watch/articles?query=linux','GET'],['/ia/api/overview','GET'],['/ia/api/credentials/set','POST'],['/ia/api/trading/status','POST'],['/ia/api/trading/view','POST'],['/ia/api/trading/view','DELETE'],['/quant','GET']]){
      assert.equal((await transport.request(publicBase+path,{method,headers:auth})).status,404,path);
    }
    // Route administrative hors liste blanche : refusée même avec un jeton valide.
    assert.equal((await transport.request(publicBase+'/ia/api/console/pi5/input',{method:'POST',headers:auth,body:'{}'})).status,404);
    const denied=await transport.request(publicBase+'/ia/api/memory',{method:'POST',headers:{origin:'https://autre.example',...auth},body:JSON.stringify({content:'Injection'})});
    assert.equal(denied.status,403);
    const memory=await transport.request(publicBase+'/ia/api/memory',{headers:auth});assert.equal(memory.status,200);assert.deepEqual((await memory.json()).memories,[]);
    const valid=await transport.request(publicBase+'/ia/api/memory',{method:'POST',headers:{origin:publicBase,...auth},body:JSON.stringify({content:'Souvenir local'})});assert.equal(valid.status,201);
    // Appairage loopback : le jeton est distribué uniquement en 127.0.0.1.
    const pair=await transport.request(`http://127.0.0.1:${server.port}/api/obsidian/token`);assert.equal(pair.status,200);
    assert.equal((await pair.json()).token,token);
    await server.close();server=undefined;
    await assert.rejects(()=>startWebServer({port:3210,obsidianPort:3210}),/distinct/);
    await assert.rejects(()=>startWebServer({port:3210,obsidianPort:0}),/port Obsidian/);
  } finally {if(server)await server.close();transport.restore();globalThis.fetch=originalFetch;await rm(home,{recursive:true,force:true});}
});

test('échec du port LAN : le serveur privé déjà ouvert est refermé',async()=>{
  const transport=memoryHttp();let occupied;
  try {
    occupied=await startWebServer({port:3210});
    await assert.rejects(()=>startWebServer({port:3211,obsidianPort:3210}),/EADDRINUSE/);
    assert.throws(()=>transport.request('http://127.0.0.1:3211/healthz'),/Port non ouvert/);
  } finally {if(occupied)await occupied.close();transport.restore();}
});

test('requête LAN malformée : erreur HTTP, aucun appel du serveur privé',async ()=>{
  const entry=createObsidianEntry(()=>{throw new Error('Ne doit pas être appelé');},'/tmp');
  for(const url of ['http://[','//autre/ia/api/memory','file:///etc/passwd']){
    const response={statusCode:200,setHeader(){},end(){}};
    await entry({url,method:'GET'},response);assert.equal(response.statusCode,400);
  }
});

test('AI Lab LAN : uniquement les deux routes GET explicitement publiées, Bearer requis',async ()=>{
 const home=await mkdtemp(join(tmpdir(),'obsidian-entry-whitelist-'));
 try {
  const {loadOrCreateLanToken}=await import('../dist/web/lan-auth.js');
  const token=await loadOrCreateLanToken(home);
  const auth={authorization:'Bearer '+token};
  const called=[];const entry=createObsidianEntry(req=>called.push(req.url),home);
  // Sans jeton : 401 même sur une route publiée.
  let response={statusCode:200,setHeader(){},end(){}};
  await entry({url:'/ia/api/ai/nodes',method:'GET',headers:{}},response);assert.equal(response.statusCode,401);
  for(const path of ['/ia/api/ai/nodes','/ia/api/ai/metrics']){
    response={statusCode:200,setHeader(){},end(){}};
    await entry({url:path,method:'GET',headers:auth},response);assert.equal(response.statusCode,200);
    for(const method of ['POST','PUT','DELETE']){response.statusCode=200;await entry({url:path,method,headers:auth},response);assert.equal(response.statusCode,404);}
  }
  assert.deepEqual(called,['/api/ai/nodes','/api/ai/metrics']);
  response={statusCode:200,setHeader(){},end(){}};await entry({url:'/ia/api/ai/unknown',method:'GET',headers:auth},response);assert.equal(response.statusCode,404);
  // Chemins alternatifs : aucun contournement de l'authentification.
  for(const path of ['/ia//api/ai/nodes','/ia/./api/ai/nodes','/ia%2fapi%2fai%2fnodes','/ia/api/ai/nodes/../../memory']){
    response={statusCode:200,setHeader(){},end(){}};
    await entry({url:path,method:'GET',headers:{}},response);assert.notEqual(response.statusCode,200,path);
  }
 } finally {await rm(home,{recursive:true,force:true});}
});
