import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../integrations/obsidian/superia-bridge/main.js',import.meta.url),'utf8');
const start=source.indexOf('class IntegratedSonicView');
const end=source.indexOf('class SuperIABridge',start);
const timers=new Map();let serial=0;
const View=vm.runInNewContext(source.slice(start,end)+'\nIntegratedSonicView',{ItemView:class{},setTimeout:fn=>{timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id)});
function fixture(){
 const plugin={sonicViews:new Set()},v=new View({},plugin),sent=[],status=[];
 Object.assign(v,{ready:true,ask:{},save:{},apply:{},proposal:{value:'new'},proposalBase:'old',model:{value:'local'},status:{setText:s=>status.push(s)},frame:{contentWindow:{postMessage:m=>sent.push(m)},remove(){}}});
 return {v,sent,status};
}
test('réponse corrélée une seule fois, absence de réponse spontanée',async()=>{
 const {v,sent}=fixture();let count=0;
 v.perform('snapshot',{purpose:'save'},m=>{assert.equal(m.code,'old');count++;});
 assert.equal(v.save.disabled,true);
 await v.receive({type:'result',id:'999',ok:true,code:'other'});
 assert.equal(count,0);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 assert.equal(count,1);assert.equal(v.save.disabled,false);
});
test('timeout, réponse tardive, fermeture',async()=>{
 const {v,sent,status}=fixture();let count=0;
 v.perform('snapshot',{purpose:'compose'},()=>count++);
 const timer=v.requests.get(sent[0].id).timer;timers.get(timer)();timers.delete(timer);
 assert.match(status.at(-1),/Délai/);assert.equal(v.ask.disabled,false);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'old'});
 assert.equal(count,0);
 v.perform('snapshot',{purpose:'save'},()=>count++);v.onClose();
 await v.receive({type:'result',id:sent[1].id,ok:true,code:'old'});
 assert.equal(count,0);assert.equal(v.requests.size,0);
});
test('snapshot invalide ne déclenche pas de sauvegarde',async()=>{
 const {v,sent,status}=fixture();let count=0;
 v.perform('snapshot',{purpose:'save'},()=>count++);
 await v.receive({type:'result',id:sent[0].id,ok:true,code:'x'.repeat(12001)});
 assert.equal(count,0);assert.match(status.at(-1),/invalide/);
});

test('tempo statique et import markdown, sans exécution',()=>{
 const {v}=fixture();
 assert.equal(v.tempo('setcpm(120/4)\n$: s("bd")'),120);
 assert.equal(v.tempo('setcps(110/240)'),110);
 assert.equal(v.tempo('setcps(x)'),null);
 assert.equal(v.parseImport('Titre\n\x60\x60\x60strudel\n$: s("bd")\n\x60\x60\x60'), '$: s("bd")');
 assert.throws(()=>v.parseImport('x'.repeat(12001)));
});
