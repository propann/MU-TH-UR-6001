import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile,stat,realpath,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {handleSonicSamplesRoute} from '../dist/web/routes/sonic-samples.js';

// WAV minimal (en-tête 44 octets + 100 échantillons).
function wav(){
 const b=Buffer.alloc(44+200);
 b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(200,40);
 for(let i=0;i<100;i++)b.writeInt16LE(Math.round(8000*Math.sin(i/5)),44+i*2);
 return b;
}
async function makeBank(){
 const home=await mkdtemp(join(tmpdir(),'sonic-bank-'));
 const dir=join(home,'sonic-lab');
 await mkdir(join(dir,'samples','KICKS'),{recursive:true});
 const w=wav();
 await writeFile(join(dir,'samples','KICKS','kick.wav'),w);
 const st=await stat(join(dir,'samples','KICKS','kick.wav'));
 const root=await realpath(join(dir,'samples'));
 await writeFile(join(dir,'essential.json'),JSON.stringify({format:'azoth-essential-v1',source:root,active:[{path:'KICKS/kick.wav',name:'Kick test',family:'KICKS',duration:0.02,bpmHint:120,bytes:st.size,mtimeMs:st.mtimeMs}]}));
 const est=await stat(join(dir,'essential.json'));
 return {home,w,stamp:est.mtimeMs};
}
async function call(home,path){
 const url=new URL('http://127.0.0.1'+path);
 const response={statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v;},end(b){this.body=b;}};
 const handled=await handleSonicSamplesRoute({method:'GET',headers:{host:'127.0.0.1'}},url,(r,s,p)=>{response.statusCode=s;response.body=JSON.stringify(p);},response,home);
 return {handled,status:response.statusCode,body:response.body,headers:response.headers};
}

test('route samples : search, read signé, resolve, défenses anti-traversée',async()=>{
 const {home,w,stamp}=await makeBank();
 try{
  let r=await call(home,'/api/sonic/samples/search?q=KICK&family=ALL&offset=0');
  assert.equal(r.status,200);assert.ok(r.body.includes('"total":1'));
  r=await call(home,'/api/sonic/samples/search?q=kick&family=BASS&offset=0');
  assert.ok(r.body.includes('"total":0'));
  r=await call(home,'/api/sonic/samples/search?offset=-1');
  assert.equal(r.status,400);
  r=await call(home,`/api/sonic/samples/read?key=0&stamp=${stamp}`);
  assert.equal(r.status,200);
  assert.equal(r.headers['X-Sonic-Soundid'],'az_'+createHash('sha256').update(w).digest('hex'));
  assert.equal(r.body.length,w.length);
  const id=r.headers['X-Sonic-Soundid'];
  r=await call(home,`/api/sonic/samples/resolve?id=${id}`);
  assert.equal(r.status,200);assert.ok(r.body.includes('"key":0'));
  r=await call(home,'/api/sonic/samples/resolve?id=az_'+'0'.repeat(64));
  assert.equal(r.status,404);
  // entrées catalogues malveillantes : traversée refusée
  await writeFile(join(home,'sonic-lab','samples','evil.wav'),w);
  const c=JSON.parse(await readFile(join(home,'sonic-lab','essential.json'),'utf8'));
  c.active.push({path:'../evil.wav',name:'evil',family:'KICKS',bytes:w.length,mtimeMs:stamp});
  c.active.push({path:'KICKS/../../essential.json',name:'evil2',family:'KICKS',bytes:10,mtimeMs:1});
  await writeFile(join(home,'sonic-lab','essential.json'),JSON.stringify(c));
  const st2=await stat(join(home,'sonic-lab','essential.json'));
  r=await call(home,`/api/sonic/samples/read?key=1&stamp=${st2.mtimeMs}`);
  assert.equal(r.status,400);
  r=await call(home,`/api/sonic/samples/read?key=2&stamp=${st2.mtimeMs}`);
  assert.equal(r.status,400);
  // stamp périmé
  r=await call(home,'/api/sonic/samples/read?key=0&stamp=1');
  assert.equal(r.status,409);
  // sample modifié après indexation
  await writeFile(join(home,'sonic-lab','samples','KICKS','kick.wav'),Buffer.alloc(100));
  r=await call(home,`/api/sonic/samples/read?key=0&stamp=${st2.mtimeMs}`);
  assert.equal(r.status,409);
  // route inconnue / hors périmètre
  r=await call(home,'/api/sonic/samples/nope');
  assert.equal(r.status,404);
  r=await call(home,'/api/autre');
  assert.equal(r.handled,false);
 }finally{await rm(home,{recursive:true,force:true});}
});

 test('alias locaux : empreinte vérifiée, piano qualifié et refus des alias inconnus',async()=>{
 const {home,w}=await makeBank();
 try {
  const file=join(home,'sonic-lab','instrument-aliases.json');
  const id='az_'+createHash('sha256').update(w).digest('hex');
  const entry={id,path:'KICKS/kick.wav'};
  const write=aliases=>writeFile(file,JSON.stringify({format:'sonic-instruments-v1',aliases}));
  await write({bd:entry,piano:{...entry,root:'c3'},sd:{...entry,id:'az_'+'0'.repeat(64)}});
  let r=await call(home,'/api/sonic/samples/resolve-alias?alias=bd');
  assert.equal(r.status,200);assert.equal(r.headers['X-Sonic-Soundid'],id);assert.deepEqual(r.body,w);
  r=await call(home,'/api/sonic/samples/resolve-alias?alias=piano');assert.equal(r.status,200);assert.equal(r.headers['X-Sonic-Root'],'c3');
  assert.equal((await call(home,'/api/sonic/samples/resolve-alias?alias=sd')).status,409);
  assert.equal((await call(home,'/api/sonic/samples/resolve-alias?alias=hh')).status,404);
  assert.equal((await call(home,'/api/sonic/samples/resolve-alias?alias=other')).status,400);
  await write({piano:{...entry,root:'c4'}});assert.equal((await call(home,'/api/sonic/samples/resolve-alias?alias=piano')).status,409);
 }finally{await rm(home,{recursive:true,force:true});}
 });
