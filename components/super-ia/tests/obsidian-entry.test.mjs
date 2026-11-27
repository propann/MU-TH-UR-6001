import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {memoryHttp} from './http-memory.mjs';
import {createObsidianEntry} from '../dist/web/obsidian-entry.js';
import {startWebServer} from '../dist/web/server.js';

test('entrée Obsidian native : mêmes ports, aucune authentification ni ancienne route RSS ou contrôle privé',async()=>{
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
    const models=await transport.request(publicBase+'/ia/api/chat/models');assert.equal(models.status,200);
    assert.deepEqual((await models.json()).models,[{name:'qwen3:8b'}]);assert.equal(models.headers.get('set-cookie'),null);
    await assert.rejects(stat(join(home,'web','access.token')),error=>error.code==='ENOENT');
    for(const [path,method] of [['/login','GET'],['/ia/login','GET'],['/ia/logout','POST'],['/ia/session','POST'],['/api/rack/internal/call','POST'],['/api/feeds','GET'],['/ia/api/watch/articles?query=linux','GET'],['/ia/api/overview','GET'],['/ia/api/credentials/set','POST'],['/ia/api/trading/status','POST'],['/ia/api/trading/view','POST'],['/ia/api/trading/view','DELETE'],['/quant','GET']]){
      assert.equal((await transport.request(publicBase+path,{method})).status,404,path);
    }
    const denied=await transport.request(publicBase+'/ia/api/memory',{method:'POST',headers:{origin:'https://autre.example'},body:JSON.stringify({content:'Injection'})});
    assert.equal(denied.status,403);
    const memory=await transport.request(publicBase+'/ia/api/memory');assert.equal(memory.status,200);assert.deepEqual((await memory.json()).memories,[]);
    const valid=await transport.request(publicBase+'/ia/api/memory',{method:'POST',headers:{origin:publicBase},body:JSON.stringify({content:'Souvenir local'})});assert.equal(valid.status,201);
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

test('requête LAN malformée : erreur HTTP, aucun appel du serveur privé',()=>{
  const entry=createObsidianEntry(()=>{throw new Error('Ne doit pas être appelé');});
  for(const url of ['http://[','//autre/ia/api/memory','file:///etc/passwd']){
    const response={statusCode:200,setHeader(){},end(){}};
    assert.doesNotThrow(()=>entry({url,method:'GET'},response));assert.equal(response.statusCode,400);
  }
});

test('AI Lab LAN : uniquement les deux routes GET explicitement publiées',()=>{
 const called=[];const entry=createObsidianEntry(req=>called.push(req.url));
 for(const path of ['/ia/api/ai/nodes','/ia/api/ai/metrics']){
  const response={statusCode:200,setHeader(){},end(){}};
  entry({url:path,method:'GET'},response);assert.equal(response.statusCode,200);
  for(const method of ['POST','PUT','DELETE']){response.statusCode=200;entry({url:path,method},response);assert.equal(response.statusCode,404);}
 }
 assert.deepEqual(called,['/api/ai/nodes','/api/ai/metrics']);
 const response={statusCode:200,setHeader(){},end(){}};entry({url:'/ia/api/ai/unknown',method:'GET'},response);assert.equal(response.statusCode,404);
});
